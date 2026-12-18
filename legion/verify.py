"""Run against the local v2 light service, without changing its configuration."""
import json, time, urllib.request, numpy as np
from statistics import median

def call(path, body=None):
    req=urllib.request.Request('http://127.0.0.1:8247/'+path,data=body,
        headers={'Origin':'http://127.0.0.1:8242','Content-Type':'application/octet-stream'})
    with urllib.request.urlopen(req,timeout=45) as response:
        return response.read()

def sample(n,seed,curves):
    rng=np.random.default_rng(seed)
    data=rng.uniform(-.55,.55,(n,8)).astype('<f4')
    data[:,3:6]*=.01
    data[:,6]+=.55
    data[:,7]=.0004
    meta=json.dumps(dict(mode='curves' if curves else 'spheres',radius=3,denoise=True,
                         power=3+(seed%7),light=[1,seed%4+1,2],length=3)).encode()
    return len(meta).to_bytes(4,'little')+meta+data.tobytes()

if __name__=='__main__':
    health=json.loads(call('health'))
    assert health['version']==2
    print(health)
    times=[]
    for i in range(24):
        packet=sample(65000 if i%2 else 250000,i,bool(i%3))
        t=time.monotonic()
        result=call('light',packet)
        times.append(round((time.monotonic()-t)*1000))
        assert len(result)==640*640*3 and any(result),i
    print('24 probes, median ms',median(times),'max',max(times))
