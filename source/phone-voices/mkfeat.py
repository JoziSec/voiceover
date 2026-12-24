import sys;sys.path.insert(0,".")
from trenc import *
import os;os.makedirs(P+"fe",exist_ok=True);torch.set_num_threads(1);t0=time.time()
for i,f in enumerate(F):
    o=P+"fe/"+os.path.basename(f)[:-4]+".pt"
    if os.path.exists(o):continue
    d=np.load(f);z=torch.tensor(d["z"]).reshape(-1,32);x=feats(d["a"].reshape(-1));n=min(len(x),len(z));torch.save((x[:n].clone(),((z[:n]-MU)/SD).clone()),o)
    if i%20==0:print(i,"%.0fs"%(time.time()-t0),flush=True)
print("done",flush=True)
