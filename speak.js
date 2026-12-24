// Turns text into speech on this device. The Light voices, for phones. Model: Kokoro-82M, 8-bit (Apache-2.0), run with ONNX Runtime Web (MIT);
// text to sounds: phonemizer.js (Apache-2.0) with eSpeak NG (GPL-3.0). Nothing is sent anywhere.
importScripts("eng/ort.webgpu.min.js");
var module={exports:{}},exports=module.exports;
importScripts("eng/phonemizer.js");
{
const phonemize=module.exports.phonemize||exports.phonemize,VOCAB={";":1,":":2,",":3,".":4,"!":5,"?":6,"—":9,"…":10,"\"":11,"(":12,")":13,"“":14,"”":15," ":16,"̃":17,"ʣ":18,"ʥ":19,"ʦ":20,"ʨ":21,"ᵝ":22,"ꭧ":23,"A":24,"I":25,"O":31,"Q":33,"S":35,"T":36,"W":39,"Y":41,"ᵊ":42,"a":43,"b":44,"c":45,"d":46,"e":47,"f":48,"h":50,"i":51,"j":52,"k":53,"l":54,"m":55,"n":56,"o":57,"p":58,"q":59,"r":60,"s":61,"t":62,"u":63,"v":64,"w":65,"x":66,"y":67,"z":68,"ɑ":69,"ɐ":70,"ɒ":71,"æ":72,"β":75,"ɔ":76,"ɕ":77,"ç":78,"ɖ":80,"ð":81,"ʤ":82,"ə":83,"ɚ":85,"ɛ":86,"ɜ":87,"ɟ":90,"ɡ":92,"ɥ":99,"ɨ":101,"ɪ":102,"ʝ":103,"ɯ":110,"ɰ":111,"ŋ":112,"ɳ":113,"ɲ":114,"ɴ":115,"ø":116,"ɸ":118,"θ":119,"œ":120,"ɹ":123,"ɾ":125,"ɻ":126,"ʁ":128,"ɽ":129,"ʂ":130,"ʃ":131,"ʈ":132,"ʧ":133,"ʊ":135,"ʋ":136,"ʌ":138,"ɣ":139,"ɤ":140,"χ":142,"ʎ":143,"ʒ":147,"ʔ":148,"ˈ":156,"ˌ":157,"ː":158,"ʰ":162,"ʲ":164,"↓":169,"→":171,"↗":172,"↘":173,"ᵻ":177},RATE=24000,VOICES={Maverick:"maverick",Jeet:"jeet",Heart:"heart",Nicole:"nicole",James:"james"};
let S=null,where="",styles={};
ort.env.wasm.wasmPaths=new URL("eng/",self.location.href).href;ort.env.logLevel="error";
async function grab(url,on){   // kept in the browser after the first time
  let c=null;try{c=await caches.open("voice-light-1");const h=await c.match(url);if(h){const b=await h.arrayBuffer();on(b.byteLength);return b}}catch(e){}
  const r=await fetch(url);if(!r.ok)throw new Error("The voice could not be downloaded. Check your connection and try again.");
  const rd=r.body.getReader(),bits=[];for(;;){const{done,value}=await rd.read();if(done)break;bits.push(value);on(value.length)}
  const b=await new Blob(bits).arrayBuffer();try{await c.put(url,new Response(b))}catch(e){}return b}
async function load(gpu){
  const I=await(await fetch("model/voice.json")).json();let got=0,i=0;
  // The model is stored packed: the bytes of its numbers are sorted into rows so they compress well, then gzipped.
  const src=new ReadableStream({async pull(c){if(i===I.parts)return c.close();c.enqueue(new Uint8Array(await grab(`model/light-${String(i++).padStart(2,"0")}.bin`,n=>{got+=n;postMessage({type:"progress",v:got/I.packed,mb:I.packed/1e6})})))}},{highWaterMark:0});
  const rd=src.pipeThrough(new DecompressionStream("gzip")).getReader(),all=new Uint8Array(I.size),seg=[];let at=0,n=0,k=0,p=0;
  for(const[o,l]of I.regions){seg.push([at,o-at,1]);at=o+l}seg.push([at,I.size-at,1]);for(const b of[1,2,3])for(const[o,l]of I.regions)seg.push([o+b,l/4,4]);
  for(;;){const{done,value}=await rd.read();if(done)break;let v=0;while(v<value.length){while(p===seg[k][1]){k++;p=0}const[o,l,st]=seg[k],m=Math.min(l-p,value.length-v);if(st===1)all.set(value.subarray(v,v+m),o+p);else for(let x=0,y=o+p*4;x<m;x++,y+=4)all[y]=value[v+x];p+=m;v+=m;n+=m}}
  if(n!==seg.reduce((a,b)=>a+b[1],0))throw new Error("The voice download is incomplete. Try again.");
  ort.env.wasm.wasmBinary=await new Response(new Blob([await grab("eng/ort.bin",()=>{})]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
  // A voice that is new in this version and can't be fetched right now (no internet) must not stop the others.
  for(const k in VOICES)await style(k).catch(()=>{});if(!Object.keys(styles).length)throw new Error("The voice could not be downloaded. Check your connection and try again.");
  caches.open("voice-light-1").then(async c=>{for(const n of["bella","grace","ruby","michael","puck"])await c.delete(`model/${n}.bin`)}).catch(()=>{});
  postMessage({type:"starting"});
  if(gpu&&navigator.gpu){try{if(await navigator.gpu.requestAdapter()){S=await ort.InferenceSession.create(all,{executionProviders:["webgpu"]});where="graphics card";if(await sane())return}}catch(e){}
    try{await S?.release()}catch(e){}S=null}   // wrong or unsupported: use the processor, which always gives the right sound
  S=await ort.InferenceSession.create(all,{executionProviders:["wasm"]});where="processor"}
const style=async k=>styles[k]||=new Float32Array(await grab(`model/${VOICES[k]}.bin`,()=>{}));
const ids=p=>[...p].map(c=>VOCAB[c]).filter(v=>v!==undefined);
async function run(tok,voice,speed){const st=(await style(voice)).slice(Math.min(tok.length,509)*256,Math.min(tok.length,509)*256+256);
  const r=await S.run({tokens:new ort.Tensor("int64",BigInt64Array.from([0,...tok,0].map(BigInt)),[1,tok.length+2]),style:new ort.Tensor("float32",st,[1,256]),speed:new ort.Tensor("float32",new Float32Array([speed]),[1])});
  const o=r[S.outputNames[0]],a=new Float32Array(await o.getData());for(const k in r)r[k].dispose?.();return a}
// Some graphics cards get the maths wrong. Say a known phrase and compare it with the right answer.
async function sane(){const a=await run(ids(CHECK.p),"Heart",1);if(a.length!==CHECK.n)return false;const e=env(a);let ab=0,aa=0,bb=0;for(let i=0;i<e.length;i++){ab+=e[i]*CHECK.e[i];aa+=e[i]**2;bb+=CHECK.e[i]**2}return ab/Math.sqrt(aa*bb)>.97&&Math.abs(aa/bb-1)<.2}
const env=a=>{const n=Math.floor(a.length/600),o=[];for(let i=0;i<n;i++){let s=0;for(let j=0;j<600;j++)s+=a[i*600+j]**2;o.push(Math.sqrt(s/600))}return o};
// Text to sounds, keeping the punctuation: it decides where the voice pauses and rises.
const PUNCT=/(\s*[;:,.!?\u2014\u2026"\u201c\u201d()]+\s*)+/g;
// Jeet's accent: the same words with the sounds of Indian English. An r is tapped only before a vowel, and "to" is said in full.
const INDIAN=[["tʃ","ʧ"],["dʒ","ʤ"],["oʊ","oː"],["eɪ","eː"],["ɾ","ʈ"],["ɚ","əɹ"],["ɜːɹ","ɜː"],["ɜː","ɜːɹ"],[/ɹ(?=[aeiouæɑɐəɛɜɪʊʌɔᵻˈˌ])/g,"ɾ"],["ʌ","ə"],["ɐ","ə"],["ᵻ","ɪ"],["ɑː","aː"],["æ","ɛː"],["t","ʈ"],["d","ɖ"],["θ","tʰ"],["ð","d"],["v","ʋ"],["w","ʋ"],[/(^|\s)ʈə(?=\s)/g,"$1ʈuː"],[/([^\s]{3})ə(?=[\s.,;:!?]|$)/g,"$1aː"],["ɔː","oː"],["ʊɹ","oːɹ"],["ʊɾ","oːɾ"]];
async function sounds(t,voice){t=t.replace(/[\u2018\u2019]/g,"'").replace(/\s+/g," ").trim();let out="",at=0;
  const say=async s=>s.trim()?(await phonemize(s,"en-us")).join(" "):"";
  for(const m of t.matchAll(PUNCT)){if(/^[.,:]$/.test(m[0])&&/\d/.test(t[m.index-1]||"")&&/\d/.test(t[m.index+1]||""))continue;out+=await say(t.slice(at,m.index))+m[0];at=m.index+m[0].length}
  out+=await say(t.slice(at));if(voice==="Jeet")for(const[a,b]of INDIAN)out=out.replaceAll(a,b);
  return[...out].filter(c=>c in VOCAB).join("").trim()}
function cut(p){const o=[];while(p.length>380){let i=-1;for(const c of[". ","! ","? ","; ",", "," "]){i=p.lastIndexOf(c,380);if(i>120)break}if(i<1)i=380;o.push(p.slice(0,i+1).trim());p=p.slice(i+1).trim()}if(p)o.push(p);return o}
async function speak({text,voice,speed}){const bits=[];   // "[0.5]" in the text is a half-second pause
  const seg=text.split(/\[(\d+(?:\.\d+)?)\s*s?\]/);
  for(let i=0;i<seg.length;i++){if(i%2){bits.push(new Float32Array(Math.round(Math.min(30,+seg[i])*RATE)));continue}for(const p of cut(await sounds(seg[i],voice)))if(ids(p).length){const k=DEEP[voice]||1,a=trim(await run(ids(p),voice,speed/k));bits.push(k===1?a:lower(a,k))}}
  let n=0;for(const b of bits)n+=b.length;const a=new Float32Array(n);n=0;for(const b of bits){a.set(b,n);n+=b.length}return a}
// A deeper voice without strain: spoken a little faster, then played slower, so the words keep their pace and the whole voice sounds bigger.
const DEEP={Maverick:.94};
function lower(a,k){const n=Math.floor(a.length/k),o=new Float32Array(n),W=16;for(let i=0;i<n;i++){const x=i*k,c=Math.floor(x);let s=0;for(let j=c-W+1;j<=c+W;j++){if(j<0||j>=a.length)continue;const d=x-j;s+=a[j]*(d===0?1:Math.sin(Math.PI*d)/(Math.PI*d)*(.5+.5*Math.cos(Math.PI*d/W)))}o[i]=s}return o}
function trim(a){let s=0,e=a.length;while(s<e&&Math.abs(a[s])<.004)s++;while(e>s&&Math.abs(a[e-1])<.004)e--;s=Math.max(0,s-480);e=Math.min(a.length,e+1200);const o=a.slice(s,e);for(let i=0;i<240&&i<o.length;i++){o[i]*=i/240;o[o.length-1-i]*=i/240}return o}
let q=Promise.resolve();
onmessage=({data:m})=>{q=q.then(async()=>{try{
  if(m.type==="load"){ort.env.wasm.numThreads=self.crossOriginIsolated?Math.max(1,Math.min(m.cores||1,navigator.hardwareConcurrency||1)):1;try{await load(m.gpu!==false)}catch(e){if(/incomplete|decod|decompress|gzip|deflate/i.test(e?.message))await caches.delete("voice-light-1").catch(()=>{});throw e}   // damaged files are not used again
    // How long a short phrase takes with this many cores. The second try counts: the first one is still warming up.
    let ms=0;if(m.time){const k=ids("wˈʌn mˈoːɹ tˈaɪm.");for(let i=0;i<2;i++){const t=performance.now();await run(k,Object.keys(styles)[0],1);ms=performance.now()-t}}
    postMessage({type:"ready",where,cores:ort.env.wasm.numThreads,ms})}
  else if(m.type==="sounds")postMessage({type:"sounds",id:m.id,p:await sounds(m.text)});
  else{const t=performance.now(),a=await speak(m);postMessage({type:"audio",id:m.id,a,ms:performance.now()-t},[a.buffer])}
}catch(e){postMessage({type:"error",id:m.id,m:String(e?.message||e)})}})};
const CHECK={"p":"ˈɛvɚ sˈɛnt ɐ fˈoʊɾoʊ, ænd wˈʌndɚd wʌt ˈɛls juː wɜː sˈɛndɪŋ wɪð ɪt?","n":95400,"e":[0.0,0.0,0.0,0.0,0.0,0.0,0.0,0.0,0.0,0.0,0.0001,0.0001,0.0444,0.1219,0.1402,0.1274,0.0347,0.0327,0.0926,0.1126,0.0957,0.062,0.069,0.0847,0.0737,0.0581,0.0681,0.0887,0.1205,0.1116,0.1031,0.0758,0.0207,0.051,0.0823,0.0227,0.0105,0.0102,0.0085,0.0137,0.1,0.0839,0.0679,0.0549,0.0511,0.0535,0.0153,0.0479,0.0359,0.0367,0.0369,0.0349,0.0345,0.0343,0.0456,0.0151,0.0011,0.0005,0.0007,0.0009,0.0009,0.0007,0.0006,0.0005,0.0004,0.0004,0.0004,0.0005,0.0011,0.0908,0.145,0.1766,0.1522,0.1442,0.1149,0.1261,0.1605,0.145,0.1391,0.1623,0.119,0.0641,0.1299,0.1347,0.1394,0.0928,0.0329,0.0429,0.0285,0.0529,0.1284,0.1236,0.0599,0.0135,0.0199,0.0889,0.1121,0.1186,0.1087,0.0999,0.0564,0.0502,0.0481,0.0612,0.0429,0.0667,0.0986,0.0496,0.0413,0.0728,0.0571,0.0507,0.0649,0.0499,0.0673,0.0742,0.083,0.0886,0.1038,0.1133,0.0867,0.0652,0.0791,0.0501,0.056,0.0599,0.0532,0.0492,0.0508,0.0098,0.0015,0.015,0.0346,0.036,0.0226,0.0085,0.0013,0.0004,0.0249,0.0163,0.0021,0.0004,0.0002,0.0001,0.0,0.0,0.0,0.0,0.0,0.0,0.0,0.0,0.0,0.0,0.0,0.0,0.0,0.0,0.0]};
}
