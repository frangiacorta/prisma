"""Capture reference buffers from the published Regia-AB.tox in TouchDesigner.

Run in the Textport of a scratch project:
  script = r'.../checks/mixer-cross-native.py'
  space = dict(globals())
  exec(compile(open(script, 'rb').read(), script, 'exec'), space)
  space['capture'](r'.../web/studio/integrations/touchdesigner/Regia-AB.tox',
                   r'.../checks/fixtures/td-cross.rgba.gz')

For the two live deck scenes, run mixer-cross-scenes.mjs and pass its output
to compare_scenes(tox, buffers, report, proof_npz). To make the visual plate:
  python mixer-cross-native.py --board proof.npz confronto-scene-mixer.png

Only the temporary component created by this function is removed.
"""
import gzip
import hashlib
import json
from pathlib import Path
import struct
import numpy as np


def capture(tox_path, output_path):
    width, height = 64, 32
    network = op('/project1').create(baseCOMP, 'cross_parity_probe')
    try:
        mixer = network.loadTox(str(Path(tox_path).resolve()))
        buffers, indices, scenarios = [], {}, []

        def capture_frame(top):
            top.cook(force=True)
            samples = top.numpyArray(delayed=False)
            assert samples.shape == (height, width, 4), (top.path, samples.shape)
            assert np.isfinite(samples).all(), top.path
            data = samples.astype('<f4', copy=False).tobytes(order='C')
            key = hashlib.sha256(data).hexdigest()
            if key not in indices:
                indices[key] = len(buffers)
                buffers.append(data)
            return indices[key]

        def pattern(name, expression):
            source = network.create(textDAT, name + '_source')
            top = network.create(glslTOP, name)
            top.par.pixeldat = source.path
            top.par.outputresolution = 'custom'
            top.par.resolutionw, top.par.resolutionh = width, height
            top.par.format = 'rgba32float'
            source.text = (
                'layout(location=0) out vec4 result; void main(){'
                'vec2 q=floor(gl_FragCoord.xy); vec2 p=q/vec2(64.,32.);'
                'result=TDOutputSwizzle(' + expression + '); }'
            )
            return top

        textures = [
            pattern('a', 'vec4(p.x*1.5-.125,p.y,.25+p.x*p.y,min(1.,mod(q.x,9.)/8.))'),
            pattern('b', 'vec4(1.-p.y,p.x+.125,p.y*p.y,min(1.,mod(q.x+4.,9.)/8.))'),
            pattern('replacement', 'vec4(p.y,p.x*p.y-.0625,1.5-p.x,1.-p.y)'),
        ]
        inputs = [capture_frame(image) for image in textures]
        mixer.inputConnectors[0].connect(textures[0])
        outputs = [network.create(nullTOP, name) for name in ('program', 'preview_b')]
        for i, out in enumerate(outputs):
            out.inputConnectors[0].connect(mixer.outputConnectors[i])

        def sample(label, b, mix, dose, signal):
            mixer.inputConnectors[1].connect(textures[b])
            mixer.par.Mix = mix
            mixer.par.Dose = dose
            mixer.par.Segnale = signal
            scenarios.append(dict(label=label, b=b, mix=mix, dose=dose, signal=signal,
                                  program=capture_frame(outputs[0]), cue=capture_frame(outputs[1])))

        for i in range(9):
            sample('cross', 1, i / 8, 0, 1)
        for signal in (-1, -.5, 0, .5, 1):
            sample('modulation', 1, .375, .8, signal)
        sample('offAirBefore', 1, 0, .8, .25)
        sample('offAirAfter', 2, 0, .8, .25)
        assert not mixer.errors(recurse=True), mixer.errors(recurse=True)
        assert scenarios[0]['program'] == inputs[0]
        assert scenarios[8]['program'] == inputs[1]
        assert scenarios[-1]['program'] == scenarios[-2]['program']
        assert scenarios[-1]['cue'] != scenarios[-2]['cue']
        header = json.dumps(dict(
            touchDesigner=str(app.build), componentSHA256=hashlib.sha256(Path(tox_path).read_bytes()).hexdigest(),
            width=width, height=height, format='rgba32f', inputs=inputs, frames=len(buffers),
            cases=scenarios
        ), separators=(',', ':')).encode('utf-8')
        destination = Path(output_path)
        destination.parent.mkdir(parents=True, exist_ok=True)
        with destination.open('wb') as file:
            with gzip.GzipFile(filename='', fileobj=file, mode='wb', mtime=0) as archive:
                archive.write(struct.pack('<I', len(header)) + header)
                for data in buffers:
                    archive.write(data)
        return len(scenarios), len(buffers)
    finally:
        network.destroy()


def draw_comparison(buffers_path, image_path):
    """Render the measured RGBA buffers at their native size over black."""
    from PIL import Image, ImageDraw, ImageFont
    import os
    with np.load(buffers_path) as data:
        pixel_h, pixel_w = data['prisma_0'].shape[:2]
        left, gap, pad, head = 149, 10, 23, 106
        canvas = Image.new('RGB', (left + 3*pixel_w + 2*gap + pad, head + 2*pixel_h + gap + 45), '#14171b')
        draw = ImageDraw.Draw(canvas)
        def font(size, bold=False):
            folder = Path(os.environ.get('WINDIR', ''))/'Fonts'
            try:
                return ImageFont.truetype(str(folder/('segoeuib.ttf' if bold else 'segoeui.ttf')), size)
            except OSError:
                return ImageFont.truetype('DejaVuSans-Bold.ttf' if bold else 'DejaVuSans.ttf', size)
        draw.text((pad,21), 'Dissolvenza A/B', font=font(25,True), fill='#f1f3f5')
        draw.text((pad,56), 'Cobalto e oro  →  Corrente di granelli', font=font(14), fill='#bac2c8')
        for col, (fader, title) in enumerate([(0,'A'),(50,'A 50%  ·  B 50%'),(100,'B')]):
            x = left + col*(pixel_w+gap)
            draw.text((x+pixel_w/2,head-15),title,font=font(12,True),fill='#e4e9e9',anchor='mm')
            for row, name in enumerate(['prisma','touchdesigner']):
                y = head + row*(pixel_h+gap)
                rgb = data[name+'_'+str(fader)]
                display = np.clip(np.flipud(rgb[:,:,:3]*rgb[:,:,3:4]),0,1)
                canvas.paste(Image.fromarray(np.rint(display*255).astype('uint8')), (x,y))
                if col==0:
                    draw.text((pad,y+pixel_h/2), ['Prisma','TouchDesigner'][row], font=font(15,True), fill='#eef1f3', anchor='lm')
        draw.text((pad,canvas.height-28), str(pixel_w)+' × '+str(pixel_h)+' px per fotogramma   ·   Campioni RGBA su fondo nero',
                  font=font(12),fill='#adb6bd')
        canvas.save(image_path)


def compare_scenes(tox_path, capture_path, report_path, proof_buffers=None):
    """Compare actual Playground frames from mixer-cross-scenes.mjs against Cross TOP."""
    data = gzip.decompress(Path(capture_path).read_bytes())
    header_size = struct.unpack_from('<I', data)[0]
    header = json.loads(data[4:4 + header_size])
    w, h = header['width'], header['height']
    frames = np.frombuffer(data, dtype='<f4', offset=4 + header_size).reshape((-1, h, w, 4))
    network = op('/project1').create(baseCOMP, 'cross_scene_probe')
    try:
        mixer = network.loadTox(str(Path(tox_path).resolve()))
        for i, index in enumerate(header['inputs']):
            image = network.create(scriptTOP, 'captured_' + str(i))
            callback = network.create(textDAT, 'feed_' + str(i))
            callback.text = "def onCook(scriptOp):\n    scriptOp.copyNumpyArray(scriptOp.fetch('frame'))\n"
            image.par.callbacks = callback.path
            image.par.format = 'rgba32float'
            image.store('frame', np.ascontiguousarray(frames[index]))
            image.cook(force=True)
            injected = image.numpyArray(delayed=False)
            assert np.array_equal(injected, frames[index]), (image.path, injected.shape, frames[index].shape)
            mixer.inputConnectors[i].connect(image)
        out = network.create(nullTOP, 'program')
        out.inputConnectors[0].connect(mixer.outputConnectors[0])
        errors, total, squared, worst = [], 0, 0., 0.
        proof = {}
        for case in header['cases']:
            mixer.par.Mix = case['mix']
            out.cook(force=True)
            native = out.numpyArray(delayed=False)
            prisma = frames[case['index']]
            if proof_buffers and case['mix'] in (0, .5, 1):
                tag = str(int(case['mix']*100))
                proof['touchdesigner_' + tag] = native.copy()
                proof['prisma_' + tag] = prisma
            diff = np.abs(native.astype(np.float64) - prisma)
            maximum = float(diff.max())
            total += diff.size
            squared += float(np.sum(diff**2))
            worst = max(worst, maximum)
            errors.append(dict(fader=case['mix'], different=int(np.count_nonzero(diff)), maxAbsoluteError=maximum))
        report = dict(touchDesigner=str(app.build), componentSHA256=hashlib.sha256(Path(tox_path).read_bytes()).hexdigest(),
                      sceneNames=header['scenes'], sceneFiles=header['files'], dimensions=[w, h],
                      bankFormats=header['sourceFormats'], programFormat=header['outputFormat'],
                      rgbaCompared=total, maxAbsoluteError=worst, rmse=(squared / total)**.5, samples=errors)
        Path(report_path).write_text(json.dumps(report,indent=2)+'\n', encoding='utf8')
        assert worst < 2e-6, 'Real Playground frames differ from native Cross TOP: '+str(worst)
        if proof_buffers:
            np.savez_compressed(proof_buffers, **proof)
        return report
    finally:
        network.destroy()


if __name__ == '__main__':
    import sys
    if len(sys.argv) == 4 and sys.argv[1] == '--board':
        draw_comparison(sys.argv[2], sys.argv[3])
