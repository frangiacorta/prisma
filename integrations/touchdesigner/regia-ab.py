"""Costruisce un mixer TOP con uscita programma e anteprima indipendente di B.

Nel Textport di TouchDesigner eseguire install(op('/project1')) dopo aver
caricato il sorgente. Entrambi gli ingressi accettano qualsiasi immagine TOP.
"""

def install(network):
    if network.op('regia_ab'):
        raise ValueError('Esiste già un componente regia_ab in questa rete.')
    node = network.create(baseCOMP, 'regia_ab')
    try:
        page = node.appendCustomPage('Regia')
        for key, label, low, default in [
                ('Mix', 'Mix A → B', 0, 0),
                ('Dose', 'Desaturazione massima di B', 0, 0),
                ('Segnale', 'Segnale di modulazione', -1, 1)]:
            p = page.appendFloat(key, label=label)[0]
            p.min = p.normMin = low
            p.max = p.normMax = 1
            p.clampMin = p.clampMax = True
            p.default = p.val = default

        def place(kind, name, x, y):
            part = node.create(kind, name)
            part.nodeX, part.nodeY = x, y
            return part

        a = place(inTOP, 'in1_a', 0, 0)
        b = place(inTOP, 'in2_b', 0, -180)
        a.par.connectorder, b.par.connectorder = 0, 1
        gray = place(monochromeTOP, 'desatura', 180, -300)
        gray.inputConnectors[0].connect(b)

        signal = place(constantCHOP, 'segnale', 0, -480)
        signal.par.const0name = 'dose'
        signal.par.const0value.expr = 'parent().par.Segnale'
        remap = place(mathCHOP, 'intervallo', 180, -480)
        remap.inputConnectors[0].connect(signal)
        remap.par.fromrange1, remap.par.fromrange2 = -1, 1
        remap.par.torange1 = 0
        remap.par.torange2.expr = 'parent().par.Dose'

        preview = place(crossTOP, 'colore_b', 370, -180)
        preview.inputConnectors[0].connect(b)
        preview.inputConnectors[1].connect(gray)
        preview.par.cross.expr = "op('intervallo')['dose'][0]"
        mix = place(crossTOP, 'mix_ab', 570, 0)
        mix.inputConnectors[0].connect(a)
        mix.inputConnectors[1].connect(preview)
        mix.par.cross.expr = 'parent().par.Mix'

        program = place(outTOP, 'out1_programma', 770, 0)
        cue = place(outTOP, 'out2_anteprima_b', 770, -180)
        program.par.connectorder, cue.par.connectorder = 0, 1
        program.inputConnectors[0].connect(mix)
        cue.inputConnectors[0].connect(preview)
        return node
    except Exception:
        node.destroy()
        raise
