"""Run with the same Python environment as engine.py. Leaves the live server alone."""
import pathlib
rules=pathlib.Path(__file__).parent.parent/'ultra-rules.js'
from engine import *
def verify():
    init()
    from engine import ctx
    configs=json.loads(rules.read_text('utf-8').split('export const RULES=')[1])
    bad=[]
    for i,(name,config) in enumerate(configs.items()):
        try:
            with open(os.devnull,'w') as f,contextlib.redirect_stdout(f):
                result=frame(dict(session='test',seed=i,config=config,mode='points',fit=True,w=192,h=108,warm=5,tick=3))
                assert result.status==200
                a=np.frombuffer(scenes['test'].sim.entities.read(),np.float32)
                assert np.isfinite(a).all() and np.ptp(a[::8])>0
        except Exception as e:bad.append([name,str(e)])
    print('Rules',len(configs),'errors',bad)
    for res in (128,256):
        for n in (250000,500000,1000000,2000000,4000000):
            d=dict(session='test',config=configs['Core/Octoswirl'],mode='points',fit=True,w=640,h=360,warm=3,tick=0,n=n,res=res)
            with open(os.devnull,'w') as f,contextlib.redirect_stdout(f):
                frame(d);ctx.finish();start=time.perf_counter()
                for i in range(10):frame({**d,'tick':i+1})
                ctx.finish();ms=(time.perf_counter()-start)*100
            print('volume',res,'particles',n,'ms incl. JPEG',round(ms,2))
    if bad:raise SystemExit(1)
if __name__=='__main__':verify()
