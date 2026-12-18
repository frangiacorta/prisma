from pathlib import Path
import sys
base=Path(__file__).resolve().parent.parent
sys.path.insert(0,str(base/'legion'))
from engine import *
init()
from engine import ctx
rules=json.loads((base/'ultra-rules.js').read_text('utf-8').split('export const RULES=')[1])
d=dict(session='verify',n=65536,mode='curves',fit=True,seed=3,config=rules['Core/Octoswirl'],tick=0,warm=70,
      radius=2.8,length=12,bend=.38,gain=2.15,pitch=-18,sky=.72,power=6,w=512,h=288,samples=2,offline=True)
with open(os.devnull,'w') as f,contextlib.redirect_stdout(f):
    def take(name,**changes):
        rec=frame({**d,**changes});img=Image.open(io.BytesIO(rec.body));img.load()
        print(name,round(np.asarray(img).mean(),3),file=sys.__stdout__,flush=True)
        return np.asarray(img).astype(float)
    ref=take('initial')
    assert ref.std()>10
    for changes in (dict(emit=1.5),dict(length=44),dict(bend=-1.1),dict(material=2),dict(mode='spheres'),dict(stereo='cross'),dict(mode='volume'),dict(tick=8,shutter=.5)):
        test=take(changes,**changes);assert abs(test-ref).mean()>.04
    pick=frame({**d,'pick':[0,0]})
    assert len(json.loads(pick.body))==120
    for n in (250000,500000,1000000,2000000):
        for mode in ('curves','spheres'):
            result=take(str(n)+mode,n=n,mode=mode,bend=.5 if n<=1000000 else 0,warm=24)
            assert result.std()>1
    print('PASS',ctx.error,file=sys.__stdout__)
