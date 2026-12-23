from lib import *;import soundfile as sf,cma,time,sys
from ref import S;from acc import accent
P=ph("Do you ever just stop, and wonder where all that data goes? Nothing ever leaves your computer.");T=np.mean([emb(load(f"ref/Maverick{i}.wav",24000)) for i in range(6)],0);T/=np.linalg.norm(T)
A=["am_onyx","am_michael","am_fenrir","am_adam","am_eric","am_liam","am_echo","am_puck"];K=len(A);GOAL=76
def mix(x):
    a,b=x[:K],x[K:];a=a+(1-a.sum())/K;b=b+(1-b.sum())/K;st=np.zeros((510,1,256),np.float32)
    for w,v in zip(a,A):st[...,:128]+=w*VB[v][...,:128]
    for w,v in zip(b,A):st[...,128:]+=w*VB[v][...,128:]
    return st
def info(st,p=P):
    a=tts(p,st);f,sd=f0(a,24000);q=accent(librosa.resample(a,orig_sr=24000,target_sr=16000))[1];us=q["us"];o=max(v for k,v in q.items() if k not in("us","canada","starting_index"));return dict(us=round(us,2),best=max(q,key=q.get),other=round(o,2),pitch=round(f),spread=round(sd,1),sim=round(float(emb(a)@T),3),sec=round(len(a)/24000,1)),a
def cost(i):return (1-i["us"])*1.2+max(0,i["other"]-i["us"]+.15)+abs(12*np.log2(i["pitch"]/GOAL))*.12+(1-i["sim"])*2.2+max(0,2.2-i["spread"])*.1
if __name__=="__main__":
    for v in A+["PC"]:
        if v=="PC":
            for j in(0,2,4):a=load(f"ref/Maverick{j}.wav",24000);q=accent(librosa.resample(a,orig_sr=24000,target_sr=16000))[1];print("PC",j,round(q["us"],2),round(f0(a,24000)[0]))
        else:print(v,info(VB[v])[0],flush=True)
    print("old phone",info(np.load("Maverick.npy"))[0],flush=True)
    x0=np.zeros(2*K);x0[0]=.8;x0[K]=.9;es=cma.CMAEvolutionStrategy(x0,.2,{"popsize":10,"verbose":-9,"bounds":[-.7,1.6]});best=(9,);t0=time.time();k=0
    while time.time()-t0<float(sys.argv[1])*60:
        X=es.ask();F=[]
        for x in X:
            try:i=info(mix(x))[0];f=cost(i)+.12*max(0,np.abs(x).sum()-2.8)
            except Exception as e:f=9
            F.append(f)
            if f<best[0]:best=(f,x.copy(),i);np.save("Maverick2.npy",mix(x))
        es.tell(X,F);k+=10
        if k%50==0:print(k,"%.0fs"%(time.time()-t0),round(best[0],3),best[2],flush=True)
    print({v:round(float(w),2) for v,w in zip(A,best[1])},{v:round(float(w),2) for v,w in zip(A,best[1][K:])})
