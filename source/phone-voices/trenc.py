import sys;sys.path.insert(0,".")
from feat import *;import glob,time,random,torch.nn as nn
from safetensors import safe_open
P="./";torch.manual_seed(0)
F=sorted(glob.glob(P+"pairs/*.npz"));s=safe_open(P+"m/model.safetensors","pt");MU,SD=s.get_tensor("flow_lm.emb_mean").float(),s.get_tensor("flow_lm.emb_std").float()
class Enc(nn.Module):
    def __init__(s,d=384):
        super().__init__();s.n=nn.LayerNorm(1152);s.i=nn.Conv1d(1152,d,3,padding=1);s.b=nn.ModuleList(nn.Sequential(nn.GroupNorm(1,d),nn.Conv1d(d,d*2,5,padding=2),nn.GELU(),nn.Dropout(.1),nn.Conv1d(d*2,d,1)) for _ in range(5));s.o=nn.Conv1d(d,32,1)
    def forward(s,x):
        h=s.i(s.n(x).transpose(1,2))
        for b in s.b:h=h+b(h)
        return s.o(torch.nn.functional.gelu(h)).transpose(1,2)
if __name__=="__main__":
    torch.set_num_threads(2);t0=time.time();D=[]
    D=[torch.load(f) for f in sorted(glob.glob(P+"fe/*.pt"))]
    print(len(D),sum(len(x) for x,_ in D),"frames %.0fs"%(time.time()-t0),"target std",torch.cat([z for _,z in D]).std().item(),flush=True);torch.save(D,P+"D.pt")
    random.seed(1);random.shuffle(D);te,tr=D[:20],D[20:];e=Enc();o=torch.optim.AdamW(e.parameters(),1e-3,weight_decay=.03);N=1500;sch=torch.optim.lr_scheduler.OneCycleLR(o,2e-3,N,pct_start=.1)
    for k in range(N):
        B=random.sample(tr,16);C=32;X=[];Z=[]
        for x,z in B:j=random.randint(0,max(0,len(x)-C));X.append(x[j:j+C]);Z.append(z[j:j+C])
        X=torch.stack([torch.nn.functional.pad(x,(0,0,0,C-len(x))) for x in X]);Z=torch.stack([torch.nn.functional.pad(z,(0,0,0,C-len(z))) for z in Z])
        l=(e(X)-Z).pow(2).mean();o.zero_grad();l.backward();torch.nn.utils.clip_grad_norm_(e.parameters(),1);o.step();sch.step()
        if k%150==0 or k==N-1:
            e.eval()
            with torch.no_grad():v=np.mean([(e(x[None])[0]-z).pow(2).mean().item() for x,z in te])
            e.train();print(k,"train %.3f test %.3f"%(l.item(),v),"%.0fs"%(time.time()-t0),flush=True)
    torch.save(e.state_dict(),P+"enc.pt")
