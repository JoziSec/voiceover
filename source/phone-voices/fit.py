import sys;from lib import *;import cma,time
from ref import S
n=sys.argv[1];MAXT=float(sys.argv[2])*60
torch.set_num_threads(1)
so.intra_op_num_threads=1
R=[load(f"ref/{n}{i}.wav",24000) for i in range(6)];e=[emb(a) for a in R];Tg=np.mean(e,0);Tg/=np.linalg.norm(Tg);print("self",[round(float(x@Tg),3) for x in e]);PI=np.median([f0(a,24000)[0] for a in R]);PS=np.median([f0(a,24000)[1] for a in R]);TL=np.mean([tilt(a,24000) for a in R],0);print("pitch",PI,PS)
IND=[("tʃ","ʧ"),("dʒ","ʤ"),("oʊ","oː"),("eɪ","eː"),("ɾ","ʈ"),("t","ʈ"),("d","ɖ"),("θ","t"),("ð","d"),("v","ʋ"),("w","ʋ")]
def indian(p):
    for a,b in IND:p=p.replace(a,b)
    return p
P=ph("Do you ever just stop, and wonder where all that data goes? Nothing ever leaves your device.");PH=ph(S[2])
if n=="Jeet":P,PH=indian(P),indian(PH)
A=dict(Maverick=["am_onyx","im_nicola","jm_kumo","bm_lewis","zm_yunjian","am_puck","am_michael","am_echo","am_fenrir","bm_george","am_adam","em_alex"],Jeet=["hm_omega","hm_psi","am_puck","am_echo","jm_kumo","zm_yunjian","zm_yunyang","bm_fable","am_onyx","am_michael","am_eric","am_liam"])[n]
B=dict(Maverick=["am_onyx","am_michael","am_puck","bm_george","am_fenrir","bm_lewis"],Jeet=["hm_omega","hm_psi","am_puck","am_michael","bm_fable","am_echo"])[n]
def mix(x):
    a=x[:len(A)];b=x[len(A):];a=a+(1-a.sum())/len(a);b=b+(1-b.sum())/len(b);st=np.zeros((510,1,256),np.float32)
    for w,v in zip(a,A):st[...,:128]+=w*VB[v][...,:128]
    for w,v in zip(b,B):st[...,128:]+=w*VB[v][...,128:]
    return st
def score(st,p=P):
    a=tts(p,st);
    if len(a)<24000 or not np.isfinite(a).all() or abs(a).max()<.02:return 9,{}
    s=float(emb(a)@Tg);f,sd=f0(a,24000);t=np.abs(tilt(a,24000)-TL).mean()
    return (1-s)*4+abs(12*np.log2(f/PI))*.06+abs(sd-PS)*.02+t*.03,dict(sim=round(s,3),pitch=round(f),spread=round(sd,1),tilt=round(float(t),1),sec=round(len(a)/24000,1))
x0=np.zeros(len(A)+len(B));x0[0]=.6;x0[1]=.2;x0[len(A)]=.7;x0[len(A)+1]=.3
print("start",score(mix(x0)),flush=True);es=cma.CMAEvolutionStrategy(x0,.18,{"popsize":12,"verbose":-9,"bounds":[-.5,1.3]});best=(9,None);t0=time.time();k=0
while time.time()-t0<MAXT:
    X=es.ask();F=[]
    for x in X:
        f,i=score(mix(x));f+=.15*max(0,np.abs(x).sum()-2.6);F.append(f)   # stay near real voices
        if f<best[0]:best=(f,x.copy(),i);np.save(f"{n}.npy",mix(x))
    es.tell(X,F);k+=12
    if k%60==0:print(k,"%.0fs"%(time.time()-t0),round(best[0],3),best[2],flush=True)
print("held-out sentence",score(np.load(f"{n}.npy"),PH));print({v:round(float(w),2) for v,w in zip(A,best[1])},{v:round(float(w),2) for v,w in zip(B,best[1][len(A):])})
