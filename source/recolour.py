#!/usr/bin/env python3
"""Turns the blue and cyan of the first design into Voiceover's own violet and pink. Gold, white and red stay."""
import re,colorsys,sys
def conv(r,g,b):
    h,l,s=colorsys.rgb_to_hls(r/255,g/255,b/255);d=h*360
    if not(165<=d<=262) or s<.12 or max(r,g,b)-min(r,g,b)<6:return r,g,b
    n=308-(d-188)*(308-268)/(228-188);n=min(312,max(262,n))
    if s>.8 and .5<l<.72:l=min(.8,l+.1)          # bright accents: lighter, so text in them stays easy to read
    if l<.2:s=min(1,s*1.05)
    r,g,b=colorsys.hls_to_rgb(n/360,l,s);return round(r*255),round(g*255),round(b*255)
def fix(t):
    def hx(m):
        x=m[1];f=len(x) in(3,4);q=[int(c*2,16) for c in x] if f else [int(x[i:i+2],16) for i in range(0,len(x),2)]
        n=conv(*q[:3]);return m[0] if n==tuple(q[:3]) else "#"+"".join(f"{v:02x}" for v in n)+("".join(f"{v:02x}" for v in q[3:]))
    def rg(m):
        q=[int(m[i]) for i in(2,3,4)];n=conv(*q);return f"{m[1]}({n[0]},{n[1]},{n[2]}"
    t=re.sub(r"(?<![\w&/])#([0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})(?![\w-])",hx,t)
    return re.sub(r"\b(rgba?)\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)",rg,t)
for f in sys.argv[1:]:
    s=open(f).read();n=fix(s);open(f,"w").write(n);print(f,sum(a!=b for a,b in zip(re.findall(r"#[0-9a-fA-F]{3,8}|rgba?\([^)]*",s),re.findall(r"#[0-9a-fA-F]{3,8}|rgba?\([^)]*",n))),"colours changed")
