# Learn one voice prompt (125 x 512) per voice with the engine itself frozen
import sys;sys.path.insert(0,".")
from ph import *;from lines import L;import random,time,os
torch.set_num_threads(2);v,start,N=sys.argv[1],sys.argv[2],int(sys.argv[3]);random.seed(0);torch.manual_seed(0)
Z=torch.load(P+"Z.pt");C=json.load(open(P+"chk.json"));T=[i for i in range(60) if C[f"{v}_{i:02d}"][0]>=.75]
m=model();m.requires_grad_(False);m.eval()
p0=prompt(start);p=torch.nn.Parameter(p0.clone());o=torch.optim.Adam([p],p0.std().item()*float(sys.argv[4]) if len(sys.argv)>4 else p0.std().item()*.03)
def loss(I):
    S=[];
    for i in I:S.append(([5]*125+tok(L[i]).input_ids+[4],Z[v,i]))
    n=max(len(a)+len(z) for a,z in S);t=max(len(z) for _,z in S);x=torch.zeros(len(S),n,dtype=torch.long);at=torch.zeros(len(S),n,dtype=torch.long);lb=torch.zeros(len(S),t,32);lm=torch.zeros(len(S),t,dtype=torch.long)
    for k,(a,z) in enumerate(S):x[k,:len(a)]=torch.tensor(a);x[k,len(a):len(a)+len(z)]=6;at[k,:len(a)+len(z)]=1;lb[k,:len(z)]=z;lm[k,:len(z)]=1
    return m(input_ids=x,attention_mask=at,audio_prompt_latents=p[None].expand(len(S),-1,-1),labels=lb,labels_mask=lm).loss
def test():
    s=torch.random.get_rng_state();torch.manual_seed(5)
    with torch.no_grad():r=loss(range(60,70)).item()
    torch.random.set_rng_state(s);return r
if __name__=="__main__":
    t0=time.time();print("start",start,"%.4f"%test(),"%.1fs"%(time.time()-t0),flush=True);best=9
    for k in range(1,N+1):
        l=loss(random.sample(T,6));o.zero_grad();l.backward();o.step()
        for g in o.param_groups:g["lr"]*=.995
        if k%20==0:
            e=test();print(k,"%.4f test %.4f"%(l.item(),e),"%.0fs"%(time.time()-t0),flush=True)
            if e<best:best=e;torch.save(p.detach().clone(),P+f"p_{v}.pt")
