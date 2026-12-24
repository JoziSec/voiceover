import sys;sys.path.insert(0,".")
from ph import *;from trenc import Enc,MU,SD,feats;import librosa,glob,random,time,os
torch.set_num_threads(2);random.seed(0);t0=time.time();d=decoder();d.requires_grad_(False)
V=("Maverick","Savannah","Cillian","Orla","Jeet","Ananya")
if not os.path.exists(P+"S.pt"):
    S={}
    for v in V:
        for i in range(70):
            a=librosa.load(P+f"d/{v}_{i:02d}.wav",sr=24000)[0];a=a/np.sqrt(np.mean(a**2))*.07;a=np.clip(np.pad(a,(0,-len(a)%1920)),-1,1);x=feats(a);S[v,i]=(x[:len(a)//1920],torch.tensor(a,dtype=torch.float32))
    torch.save(S,P+"S.pt");print("features","%.0fs"%(time.time()-t0),flush=True)
S=torch.load(P+"S.pt");D=[torch.load(f) for f in sorted(glob.glob(P+"fe/*.pt"))];random.seed(1);random.shuffle(D);te,tr=D[:20],D[20:]
e=Enc();e.load_state_dict(torch.load(P+"enc.pt"));o=torch.optim.AdamW(e.parameters(),4e-4,weight_decay=.03)
M=[(n,n//4,torch.tensor(librosa.filters.mel(sr=24000,n_fft=n,n_mels=m),dtype=torch.float32),torch.hann_window(n)) for n,m in((512,40),(1024,80),(2048,128))]
def ml(a,b):
    l=0
    for n,h,fb,w in M:
        A,B=[(fb@(torch.stft(x,n,h,n,w,return_complex=True).abs()+1e-7)).clamp_min(1e-4) for x in(a,b)];l=l+(A.log()-B.log()).abs().mean()+(A-B).abs().mean()*.5
    return l/3
def dec(z):a=d.decode(z);return (a[0] if isinstance(a,tuple) else list(a.values())[0]).reshape(len(z),-1)
def test():
    e.eval()
    with torch.no_grad():
        a=np.mean([ml(dec(e(S[v,i][0][None])*SD+MU),S[v,i][1][None]).item() for v in V for i in(62,)]);b=np.mean([(e(x[None])[0]-z).pow(2).mean().item() for x,z in te])
    e.train();return "sound %.3f pairs %.3f"%(a,b)
print(0,test(),flush=True);N=int(sys.argv[1]);C=26
for k in range(1,N+1):
    for g in o.param_groups:g["lr"]=4e-4*min(1,k/20)*(1-k/(N+1))**.7+5e-6
    X=[];A=[]
    for v in random.sample(V,4):
        x,a=S[v,random.randrange(60)];j=random.randint(0,max(0,len(x)-C));x=x[j:j+C];a=a[j*1920:(j+C)*1920];X.append(torch.nn.functional.pad(x,(0,0,0,C-len(x))));A.append(torch.nn.functional.pad(a,(0,C*1920-len(a))))
    z=e(torch.stack(X));l=ml(dec(z*SD+MU)[:,1920*3:],torch.stack(A)[:,1920*3:])+.02*torch.relu(z.abs()-3.5).mean()
    X=[];Z=[]
    for x,y in random.sample(tr,8):j=random.randint(0,max(0,len(x)-C));X.append(torch.nn.functional.pad(x[j:j+C],(0,0,0,max(0,C-len(x)))));Z.append(torch.nn.functional.pad(y[j:j+C],(0,0,0,max(0,C-len(y)))))
    l=l+.5*(e(torch.stack(X))-torch.stack(Z)).pow(2).mean()
    o.zero_grad();l.backward();torch.nn.utils.clip_grad_norm_(e.parameters(),1);o.step()
    if k%50==0 or k==5:
        print(k,test(),"%.0fs"%(time.time()-t0),flush=True);torch.save(e.state_dict(),P+"enc2.pt")
