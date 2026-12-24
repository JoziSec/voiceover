// Music under the voice. It gets quieter while someone talks. The tracks are CC0 (public domain) from FreePD, see music/list.json.
"use strict";
const MUSIC=(()=>{
const R=48000,STEP=.05,X=2;let list=null,rate=R;const kept=new Map();
const all=async()=>list||=await(await fetch("music/list.json")).json();
/** One track as a loop without a seam: the end melts into the start. Same loudness for every track. */
async function load(id,own,r,loud){rate=r;const k=own?own:id;if(kept.has(k))return kept.get(k);const p=(async()=>{const b=own?await own.arrayBuffer():await fetch(`music/${id}.mp3`).then(x=>{if(!x.ok)throw 0;return x.arrayBuffer()});const d=await new OfflineAudioContext(1,1,r).decodeAudioData(b);if(!(d.duration>=5))throw 0;
  const n=Math.min(d.length,r*600),a=new Float32Array(n),C=d.numberOfChannels;for(let c=0;c<C;c++){const s=d.getChannelData(c);for(let i=0;i<n;i++)a[i]+=s[i]/C}
  const x=Math.round(Math.min(X,d.duration/5)*r),o=a.slice(0,n-x);for(let i=0;i<x;i++){const t=i/x;o[i]=o[i]*Math.sqrt(t)+a[n-x+i]*Math.sqrt(1-t)}const g=10**((-23-await loud(o))/20);if(!Number.isFinite(g)||g>50)throw 0;for(let i=0;i<o.length;i++)o[i]*=g;return o})();
  kept.clear();kept.set(k,p);p.catch(()=>kept.delete(k));return p}
/** How loud the music is every 0.05 s: soft while the voice talks (spans), a fade at the start and at the end. */
function curve(spans,dur,vol){const n=Math.max(2,Math.ceil(dur/STEP)+1),c=new Float32Array(n),top=(vol/50)**1.6;let j=0;const S=[...spans].sort((a,b)=>a[0]-b[0]);
  for(let i=0;i<n;i++){const t=i*STEP;while(j<S.length&&S[j][1]+.6<t)j++;let q=0;for(let k=j;k<S.length&&S[k][0]-.4<t;k++)q=Math.max(q,Math.min((t-(S[k][0]-.4))/.4,(S[k][1]+.6-t)/.6,1));c[i]=top*(1-.62*Math.max(0,q))*Math.min(1,t/.6)*Math.min(1,Math.max(0,(dur-t)/2))}return c}
/** Adds the music to a finished voice track (numbers from -1 to 1, or 16-bit). */
function under(v,loop,c,r){const big=v instanceof Int16Array?32767:1,lim=.985*big;for(let i=0;i<v.length;i++){const t=i/r/STEP,k=Math.min(c.length-1,t|0),f=t-k,g=c[k]+((c[k+1]??c[k])-c[k])*f,x=v[i]+loop[i%loop.length]*g*big;v[i]=x>lim?lim:x<-lim?-lim:x}return v}
return{all,load,curve,under,STEP}})();
if(typeof module!=="undefined")module.exports=MUSIC;
