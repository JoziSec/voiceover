from buzz import *;from acc import accent
from ref import S
lib.S=I8;T=np.mean([emb(load(f"ref/Maverick{i}.wav",24000)) for i in range(6)],0);T/=np.linalg.norm(T);P=[ph(S[2]),ph(S[3]),ph("Thank you for watching. I'll see you in the next video, very soon.")]
On,Mi,Er=VB["am_onyx"],VB["am_michael"],VB["am_eric"];M1=np.load("Maverick.npy")
def two(t,p):r=t.copy();r[...,128:]=p[...,128:];return r
C={"onyx":On,"onyx90+mich10":.9*On+.1*Mi,"onyx85+eric15":.85*On+.15*Er,"oldtone+onyx":two(.6*On+.4*M1,On)}
def low(p,st,k):
    a=tts(p,st,1/k*1.0);return librosa.resample(a,orig_sr=24000*k,target_sr=24000,res_type="soxr_hq") if k!=1 else a
if __name__=="__main__":
    for n,st in C.items():
        for k in(1,.94,.90):
            A=[low(p,st,k) for p in P];a=np.concatenate(A);r=q(a,24000);z=[accent(librosa.resample(x,orig_sr=24000,target_sr=16000))[1] for x in A];print(n.ljust(14),k,"clean",r["HNR"],r["CPPS"],"pitch",r["pitch"],"us %.2f"%np.mean([x["us"] for x in z]),[max(x,key=x.get) for x in z],"sim %.2f"%np.mean([emb(x)@T for x in A]),"sec %.1f"%(len(a)/24000),flush=True)
