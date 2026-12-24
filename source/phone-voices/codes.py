import sys;sys.path.insert(0,".")
from rt import *
S=torch.load(P+"S.pt");Z={}
with torch.no_grad():
    for k,(x,a) in S.items():Z[k]=(e(x[None])[0]*SD+MU).clone()
torch.save(Z,P+"Z.pt");print(len(Z),sum(len(z) for z in Z.values())/12.5,"seconds")
import soundfile as sf
for v in("Maverick","Savannah","Cillian","Orla","Jeet","Ananya"):
    for i in(62,65,67):sf.write(P+f"rt/{v}_{i}_out2.wav",dec(Z[v,i]),24000)
