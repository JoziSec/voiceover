import sys;sys.path.insert(0,".")
from ph import *;from lines import L;import os,time,random
torch.set_num_threads(1);m=model().eval();d=decoder();V=sorted(f[:-12] for f in os.listdir(P+"v"));random.seed(3);t0=time.time();n=0
for r in range(8):
    for v in V:
        f=P+f"pairs/{v}_{r}.npz"
        if os.path.exists(f):continue
        T=random.choice(L);torch.manual_seed(n)
        with torch.no_grad():
            z=m.generate(input_ids=ids(T,125),audio_prompt_latents=prompt(v)[None],return_dict_in_generate=True,frames_after_eos=3).audio_latents;a=d.decode(z)
            a=a[0] if isinstance(a,tuple) else getattr(a,"audio_values",None) if hasattr(a,"audio_values") else list(a.values())[0]
        np.savez(f,z=z[0].numpy(),a=a.reshape(-1).numpy());n+=1
        if n%20==1:print(n,z.shape,a.shape,"%.0fs"%(time.time()-t0),flush=True)
