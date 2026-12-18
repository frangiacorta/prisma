"""Check the projection and response of the optional light probe."""
from verify import sample,call,np
import json
assert json.loads(call('health'))['version']==2
for kind in (False,True):
    packet=sample(65000,2,kind)
    a=np.frombuffer(call('light',packet),np.uint8).reshape((640,640,3))
    b=np.frombuffer(call('light',packet.replace(b'"power": 5',b'"power": 0')),np.uint8).reshape(a.shape)
    delta=np.abs(a.astype(float)-b)
    print('curves',kind,'max',a.max(),'lit pixels',np.count_nonzero(a.max(2)),'central light delta',delta[230:410,230:410].mean())
    assert delta.max()>0
