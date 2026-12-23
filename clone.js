// Voice cloning, all on this computer. The person must say out loud that they agree, in the clip itself or in a second clip.
// The words are checked with Whisper tiny (OpenAI, Apache-2.0) through Transformers.js, and both clips must be the same person.
"use strict";
const CLONE=(()=>{
const SR=16000,SAYIT="I agree that JoziSec Voiceover may copy my voice.",MATCH=.45;
const READ=SAYIT+" The morning was cold and clear, and the streets were still quiet. I made some coffee, opened the window, and listened to the birds. Do you ever just stop and listen? It really is a good way to start the day.";
const REPO="https://huggingface.co/onnx-community/whisper-tiny.en/resolve/";
let ear=null;
// Same rule as the Studio voices: one fixed version, checked against its fingerprint, then kept in the browser.
async function getEar(on){return ear||=(async()=>{const I=await(await fetch("eng/ear/sums.json")).json(),base=REPO+I.rev+"/",{pipeline,env}=await import("./eng/ear/ear.js");
  env.allowLocalModels=false;env.useBrowserCache=false;env.useCustomCache=true;env.useWasmCache=false;env.backends.onnx.wasm.numThreads=1;env.backends.onnx.wasm.wasmPaths=new URL("eng/ear/",location.href).href;
  const store=await caches.open("jozisec-ear-1").catch(()=>null);
  // The only way in: the listed files, checked. Anything else the library asks for gets "not found".
  const one=async n=>{const u=base+n,h=await store?.match(u);if(h)return h.arrayBuffer();let b=null;for(let k=0;k<4&&!b;k++){if(k)await new Promise(r=>setTimeout(r,800*k));try{const r=await fetch(u);if(r.ok)b=await r.arrayBuffer()}catch(e){}}if(!b)throw new Error("The word checker could not be downloaded. Check your internet connection.");
    if([...new Uint8Array(await crypto.subtle.digest("SHA-256",b))].map(x=>x.toString(16).padStart(2,"0")).join("")!==I.sums[n])throw new Error("A file did not match its fingerprint, so it was not used.");await store?.put(u,new Response(b.slice(0))).catch(()=>{});return b};
  on?.("Getting the word checker (about 45 MB, once)");const F=new Map();for(const n of Object.keys(I.sums))F.set(n,await one(n));
  const give=k=>{const n=[...F.keys()].find(n=>String(k?.url||k).split("?")[0].endsWith("/"+n));return n&&new Response(F.get(n).slice(0),{headers:{"content-length":String(F.get(n).byteLength)}})};
  env.customCache={async match(k){return give(k)},async put(){}};env.fetch=async k=>/^(blob:|data:)/.test(String(k))||new URL(String(k?.url||k),location.href).origin===location.origin?fetch(k):give(k)||new Response("",{status:404});
  const p=await pipeline("automatic-speech-recognition","onnx-community/whisper-tiny.en",{dtype:"q8",device:"wasm",revision:I.rev});F.clear();return p})().catch(e=>{ear=null;throw e})}
const norm=s=>s.toLowerCase().replace(/\bagreed\b/g,"agree").replace(/[^a-z' ]/g," ").split(/\s+/).filter(Boolean);
// How much of the sentence was said, in order. The app's name is left out: people and checkers spell it many ways.
function agreed(heard){const want=norm("i agree that may copy my voice"),h=norm(heard),D=Array.from({length:want.length+1},()=>new Uint8Array(h.length+1));for(let i=1;i<=want.length;i++)for(let j=1;j<=h.length;j++)D[i][j]=want[i-1]===h[j-1]?D[i-1][j-1]+1:Math.max(D[i-1][j],D[i][j-1]);
  const no=/\b(not|don't|dont|never|disagree|didn't|won't|cannot|can't)\b/.test(h.slice(0,18).join(" "));return !no&&D[want.length][h.length]>=6&&h.includes("agree")&&h.includes("voice")}
async function audio(blob,rate){const p=new OfflineAudioContext(1,1,rate),d=await p.decodeAudioData(await blob.arrayBuffer());if(!(d.duration>0))throw new Error("empty");const o=new OfflineAudioContext(1,Math.ceil(Math.min(d.duration,60)*rate),rate),s=o.createBufferSource();s.buffer=d;s.connect(o.destination);s.start();return(await o.startRendering()).getChannelData(0).slice()}
// Cut the silence off both ends and bring the clip to an even level.
function tidy(a,rate){const w=Math.round(rate*.02),E=[];for(let i=0;i+w<=a.length;i+=w){let s=0;for(let j=0;j<w;j++)s+=a[i+j]**2;E.push(Math.sqrt(s/w))}const top=[...E].sort((x,y)=>y-x)[Math.floor(E.length*.05)]||0;if(top<.003)throw new Error("Nothing was heard in that clip.");const th=Math.max(.0015,top*.06),i=Math.max(0,E.findIndex(e=>e>th)-5);let j=E.length-1;while(j>i&&E[j]<th)j--;const o=a.slice(i*w,Math.min(a.length,(j+8)*w)),g=Math.min(8,.16/top);let talk=0;for(let k=i;k<=j;k++)if(E[k]>th)talk+=.02;for(let k=0;k<o.length;k++)o[k]=Math.max(-.98,Math.min(.98,o[k]*g));return{a:o,talk}}
const like=(x,y)=>{let a=0,b=0,c=0;for(let i=0;i<x.length;i++){a+=x[i]*y[i];b+=x[i]**2;c+=y[i]**2}return a/Math.sqrt(b*c)};
async function hear(a,on){const e=await getEar(on);on?.("Checking the words");const r=await e(a,{return_timestamps:true,chunk_length_s:30});return{text:r.text||"",chunks:r.chunks||[]}}
/** Checks permission and returns the voice. `need:"permission"` asks for the second clip. */
async function make(studio,clip,permit,on){
  on("Opening the clip");let raw16,raw44;try{raw16=await audio(clip,SR);raw44=await audio(clip,44100)}catch(e){throw new Error("That clip could not be opened. Try an MP3, WAV or M4A file.")}
  const main=tidy(raw44,44100),m16=tidy(raw16,SR);if(main.talk<6)throw new Error(`There are only ${Math.round(main.talk)} seconds of talking. Use at least 10 seconds.`);
  let said=null,rest=main.a;
  if(permit){let p;try{p=tidy(await audio(permit,SR),SR);const t=await hear(p.a,on);if(!agreed(t.text))throw Object.assign(new Error(`The permission sentence was not heard. The app heard: "${t.text.trim().slice(0,120)}"`),{need:"permission"});said=tidy(await audio(permit,44100),44100).a}catch(e){if(e.need||/heard|download|fingerprint/.test(e.message))throw e;throw new Error("The permission clip could not be opened.")}}
  else{const t=await hear(m16.a.slice(0,SR*29),on);if(!agreed(t.text.split(/\s+/).slice(0,26).join(" ")))throw Object.assign(new Error("This clip doesn't start with the permission sentence, so a second clip is needed."),{need:"permission"});
    // The voice that agrees must be the voice that gets copied, so the start is compared with the rest.
    const cut=Math.round(Math.min(main.a.length*.45,44100*4.2));said=main.a.slice(0,cut);rest=main.a.slice(cut)}
  on("Getting the voice reader (45 MB, once)");const step=v=>{on(v<.9?`Getting the voice reader, ${Math.round(v*100)}%`:"Reading the voice")};
  const A=await studio.describe(said,step);on("Comparing the voices");const B=await studio.describe(rest,step),s=like(A,B);CLONE.last=s;
  if(!(s>=MATCH))throw new Error("The person giving permission doesn't sound like the person in the clip. Both must be the same person, recorded clearly.");
  return{emb:Studio.file(await studio.describe(main.a,step))}}
return{make,agreed,like,SAYIT,READ,last:0}})();
if(typeof module!=="undefined")module.exports=CLONE;
