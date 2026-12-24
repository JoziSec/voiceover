import sys;sys.path.insert(0,".")
import torch,numpy as np,librosa
from transformers import MimiModel
_m=None
MB=torch.tensor(librosa.filters.mel(sr=24000,n_fft=1024,n_mels=80),dtype=torch.float32)
def feats(a):   # sound (samples,) at 24 kHz, a multiple of 1920 -> one row per 80 ms
    global _m
    if _m is None:_m=MimiModel.from_pretrained("./kmimi",dtype=torch.float32).eval()
    x=torch.tensor(np.asarray(a,np.float32));T=len(x)//1920;x=x[:T*1920]
    with torch.no_grad():
        h=_m.encoder(x[None,None]).latents[0].T[:T]
        s=torch.stft(torch.nn.functional.pad(x,(512,512)),1024,240,1024,torch.hann_window(1024),center=False,return_complex=True).abs();l=(MB@s).clamp_min(1e-5).log().T[:T*8].reshape(T,640)
    return torch.cat([h,l*.3],1)
