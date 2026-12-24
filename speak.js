// Turns text into speech on this phone. The Light voices. Engine: Phonon 31M by Gradium (Apache-2.0 model, MIT or Apache-2.0 engine).
// Everything runs here, on the processor. The text and the sound never leave the device.
const RATE=24000,BOX="voice-light-2",VOICES=["maverick","savannah","rupert","imogen","jeet","ananya"];
let M=null,cores=1,SUMS={};const idx={},stopped=new Set();
async function grab(url,on=()=>{}){   // kept in the browser after the first time
  let c=null;try{c=await caches.open(BOX);const h=await c.match(url);if(h){const b=await h.arrayBuffer();on(b.byteLength);return b}}catch(e){}
  const r=await fetch(url);if(!r.ok)throw new Error("The voice could not be downloaded. Check your connection and try again.");
  const rd=r.body.getReader(),bits=[];for(;;){const{done,value}=await rd.read();if(done)break;bits.push(value);on(value.length)}
  const b=await new Blob(bits).arrayBuffer(),sum=[...new Uint8Array(await crypto.subtle.digest("SHA-256",b))].map(x=>x.toString(16).padStart(2,"0")).join("");
  if(sum!==SUMS[url])throw new Error("The voice download is incomplete. Try again.");   // cut off, damaged or not ours: never used
  try{await c.put(url,new Response(b))}catch(e){}return b}
const unzip=b=>new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
// Newer phones have a faster instruction for this kind of sum. Asking the browser to check a tiny program that uses it is the only sure way to know.
const FAST=WebAssembly.validate(new Uint8Array([0,97,115,109,1,0,0,0,1,5,1,96,0,1,123,3,2,1,0,10,61,1,59,0,253,12,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,253,12,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,253,12,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,253,133,2,11]));
async function load(want){
  const I=await(await fetch("model/voice.json")).json(),all=new Uint8Array(I.size);SUMS=I.sums;let got=0,i=0,n=0;const seen=k=>{got+=k;postMessage({type:"progress",v:Math.min(1,got/I.packed),mb:I.packed/1e6})};
  cores=self.crossOriginIsolated?Math.max(1,Math.min(want||1,navigator.hardwareConcurrency||1)):1;
  const kind=cores>1?"t":"s",lib=await import(`./eng/phonon/${kind}/phonon_tts.js`);await lib.default({module_or_path:await unzip(await grab(`eng/phonon/${kind}/${FAST?"fast":"plain"}.bin`,seen))});
  if(cores>1){await lib.initThreadPool(cores-1);lib.start_cpu_pool(cores-1)}
  // The model comes in parts, joined and unpacked as they arrive.
  const rd=new ReadableStream({async pull(c){if(i===I.parts)return c.close();c.enqueue(new Uint8Array(await grab(`model/phone-${String(i++).padStart(2,"0")}.bin`,seen)))}},{highWaterMark:0}).pipeThrough(new DecompressionStream("gzip")).getReader();
  for(;;){const{done,value}=await rd.read();if(done)break;if(n+value.length>I.size)throw new Error("The voice download is incomplete. Try again.");all.set(value,n);n+=value.length}
  if(n!==I.size)throw new Error("The voice download is incomplete. Try again.");
  const words=new Uint8Array(await grab("model/words.bin",seen)),conf=new Uint8Array(await grab("model/config.bin",seen));postMessage({type:"starting"});
  M=await lib.Model.load(all,words,conf,"q8","en",undefined,undefined,"cpu");
  // A voice that is new in this version and can't be fetched right now (no internet) must not stop the others.
  let bad=null;for(const v of VOICES)await voice(v).catch(e=>{bad=e});if(!Object.keys(idx).length)throw bad;
  caches.delete("voice-light-1").catch(()=>{})}   // the older, slower voices
async function voice(v){if(idx[v]===undefined){const k=M.add_voice(new Uint8Array(await grab(`model/${v}.bin`)));await M.flush();idx[v]=k}return idx[v]}
// The engine makes 0.08 seconds of sound at a time. Between two of them it looks for a stop message.
const line=new MessageChannel(),wait=[];line.port1.onmessage=()=>wait.shift()?.();const breath=()=>new Promise(r=>{wait.push(r);line.port2.postMessage(0)});
async function say(text,v,seed,id){const bits=[];M.start_generation(v,text,.3,BigInt(seed));
  try{while(M.next_chunk()!==undefined)for(;;){if(stopped.has(id))return new Float32Array(0);const a=await M.generation_step();if(a===undefined)break;bits.push(a);await breath()}}finally{try{M.stop_generation()}catch(e){}}
  return join(bits)}
const join=b=>{let n=0;for(const x of b)n+=x.length;const a=new Float32Array(n);n=0;for(const x of b){a.set(x,n);n+=x.length}return a};
async function speak({text,voice:who,speed=1,take=1,id}){const v=await voice(who.toLowerCase()),bits=[],seg=text.split(/\[(\d+(?:\.\d+)?)\s*s?\]/);   // "[0.5]" in the text is a half-second pause
  for(let i=0;i<seg.length;i++){if(i%2)bits.push(new Float32Array(Math.round(Math.min(30,+seg[i])*RATE)));else if(/[\p{L}\p{N}]/u.test(seg[i])){const t=seg[i].replace(/[\u2018\u2019]/g,"'").replace(/\s+/g," ").replace(/^[\s.,;:!?]+/,"").trim();bits.push(pace(trim(await say(t,v,take,id)),speed))}}
  return join(bits)}
function trim(a){let s=0,e=a.length;while(s<e&&Math.abs(a[s])<.004)s++;while(e>s&&Math.abs(a[e-1])<.004)e--;s=Math.max(0,s-480);e=Math.min(a.length,e+1200);const o=a.slice(s,e);for(let i=0;i<240&&i<o.length;i++){o[i]*=i/240;o[o.length-1-i]*=i/240}return o}
// Faster or slower without changing how high the voice is: short overlapping pieces, each moved a little to where the waves line up.
function pace(a,k){if(Math.abs(k-1)<.01||a.length<4096)return a;const W=960,H=W/2,R=240,n=Math.floor(a.length/k),o=new Float32Array(n+W);let p=0;
  for(let y=0;y+W<=o.length;y+=H){let x=Math.round(y*k),b=0,best=-1e9;if(y){for(let d=-R;d<=R;d+=2){const s=x+d;if(s<0||s+W>a.length)continue;let c=0,e=1e-6;for(let i=0;i<H;i+=2){c+=a[s+i]*(a[p+H+i]||0);e+=a[s+i]**2}c/=Math.sqrt(e);if(c>best){best=c;b=d}}x=Math.max(0,x+b)}
    for(let i=0;i<W;i++){const w=y===0&&i<H?1:.5-.5*Math.cos(2*Math.PI*(i+.5)/W);o[y+i]+=(a[x+i]||0)*w}p=x}return o.slice(0,n)}
let q=Promise.resolve();
onmessage=({data:m})=>{if(m.type==="cancel"){stopped.add(m.id);return}q=q.then(async()=>{try{
  if(m.type==="load"){try{await load(m.cores)}catch(e){if(/incomplete|decod|decompress|gzip|deflate/i.test(e?.message))await caches.delete(BOX).catch(()=>{});throw e}   // damaged files are not used again
    // How long a short phrase takes with this many cores. The second try counts: the first one is still warming up.
    let ms=0;if(m.time)for(let i=0;i<2;i++){const t=performance.now();await say("One more time.",Object.values(idx)[0],1);ms=performance.now()-t}
    postMessage({type:"ready",where:"processor",cores,ms})}
  else{const t=performance.now(),a=stopped.delete(m.id)?new Float32Array(0):await speak(m);if(!stopped.delete(m.id))postMessage({type:"audio",id:m.id,a,ms:performance.now()-t},[a.buffer])}
}catch(e){postMessage({type:"error",id:m.id,m:String(e?.message||e)})}})};
