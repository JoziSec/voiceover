import sys;sys.path.insert(0,".")
from ph import *
for x in sys.argv[1:]:
    v,s=x.split("=");a=prompt(s);b=torch.load(P+f"p_{v}.pt")
    for t in(3,4,5,6):torch.save((a+(b-a)*t/10).contiguous(),P+f"q_{v}_{t}.pt")
