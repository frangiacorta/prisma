"""Convert TensorFlow YAMNet (Apache 2) for the Prisma CPU worker.
python convert.py /path/to/yamnet.h5  (requires numpy and h5py).
Batch-normalization is folded into each kernel. Retain the first 264
AudioSet outputs, including instruments, singing and styles of music.
"""
from pathlib import Path
import hashlib,sys,h5py,numpy as np
path=Path(sys.argv[1])
assert hashlib.sha256(path.read_bytes()).hexdigest()=='13c3308955bbfaef262f175ac9c40e47b134573a93984f009220dd7cc12a1744'
h=h5py.File(path,'r')
def layers():
    for layer in range(1,15):
        for kind in (['conv'] if layer==1 else ['depthwise_conv','pointwise_conv']):
            prefix=f'layer{layer}/{kind}'
            group=h[prefix]
            k='depthwise_kernel:0' if kind=='depthwise_conv' else 'kernel:0'
            w=np.array(group[prefix+'/'+k]).squeeze()
            bn=group['bn/'+prefix+'/bn']
            scale=1/np.sqrt(np.array(bn['moving_variance:0'])+1e-4)
            bias=np.array(bn['beta:0'])-np.array(bn['moving_mean:0'])*scale
            yield w.reshape(-1,len(scale))*scale,bias
    yield np.array(h['logits/logits/kernel:0'])[:,:264],np.array(h['logits/logits/bias:0'])[:264]
with Path(__file__).with_name('music-v1.bin').open('wb') as f:
    for w,b in layers():
        step=np.maximum(1e-9,np.abs(w).max(axis=0)/127)
        f.write(b.astype('<f4').tobytes())
        f.write(step.astype('<f4').tobytes())
        f.write(np.rint(w/step).clip(-127,127).astype('int8').tobytes())
