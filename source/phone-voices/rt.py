import sys;sys.path[:0]=[".","."]
from ph import *;from trenc import Enc,MU,SD,feats;import librosa,soundfile as sf,os
torch.set_num_threads(2);e=Enc();e.load_state_dict(torch.load(P+"enc2.pt"));e.eval();d=decoder();os.makedirs(P+"rt",exist_ok=True)
def dec(z):
    with torch.no_grad():a=d.decode(z[None]);a=a[0] if isinstance(a,tuple) else list(a.values())[0]
    return a.reshape(-1).numpy()
def enc(a):
    with torch.no_grad():return e(feats(a)[None])[0]*SD+MU
if __name__=="__main__":
    for v in("Maverick","Savannah","Cillian","Orla","Jeet","Ananya"):
        for i in(3,40):
            a=librosa.load(P+f"d/{v}_{i:02d}.wav",sr=24000)[0];a=a/np.sqrt(np.mean(a**2))*.07;a=np.pad(a,(0,-len(a)%1920));b=dec(enc(a));sf.write(P+f"rt/{v}_{i:02d}_in.wav",a,24000);sf.write(P+f"rt/{v}_{i:02d}_out.wav",b,24000);print(v,i,len(a)/24000,np.sqrt(np.mean(b**2)))
