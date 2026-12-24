// Voice cloning, all on this computer. Whoever uses it ticks, every time, that they have permission.
"use strict";
const CLONE=(()=>{
async function audio(blob,rate){const p=new OfflineAudioContext(1,1,rate),d=await p.decodeAudioData(await blob.arrayBuffer());if(!(d.duration>0))throw new Error("empty");const o=new OfflineAudioContext(1,Math.ceil(Math.min(d.duration,60)*rate),rate),s=o.createBufferSource();s.buffer=d;s.connect(o.destination);s.start();return(await o.startRendering()).getChannelData(0).slice()}
// Cut the silence off both ends and bring the clip to an even level.
function tidy(a,rate){const w=Math.round(rate*.02),E=[];for(let i=0;i+w<=a.length;i+=w){let s=0;for(let j=0;j<w;j++)s+=a[i+j]**2;E.push(Math.sqrt(s/w))}const top=[...E].sort((x,y)=>y-x)[Math.floor(E.length*.05)]||0;if(top<.003)throw new Error("Nothing was heard in that clip.");const th=Math.max(.0015,top*.06),i=Math.max(0,E.findIndex(e=>e>th)-5);let j=E.length-1;while(j>i&&E[j]<th)j--;const o=a.slice(i*w,Math.min(a.length,(j+8)*w)),g=Math.min(8,.16/top);let talk=0;for(let k=i;k<=j;k++)if(E[k]>th)talk+=.02;for(let k=0;k<o.length;k++)o[k]=Math.max(-.98,Math.min(.98,o[k]*g));return{a:o,talk}}
async function make(studio,clip,on){on("Opening the clip");let a;try{a=await audio(clip,44100)}catch(e){throw new Error("That clip could not be opened. Try an MP3, WAV or M4A file.")}
  const main=tidy(a,44100);if(main.talk<6)throw new Error(`There are only ${Math.round(main.talk)} seconds of talking. Use at least 10 seconds.`);
  on("Getting the voice reader (45 MB, once)");return{emb:Studio.file(await studio.describe(main.a,v=>on(v<.9?`Getting the voice reader, ${Math.round(v*100)}%`:"Reading the voice")))}}
return{make}})();
