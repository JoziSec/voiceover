// Studio voices: ZONOS3-Mini by Zyphra (model Apache-2.0, engine MIT), running on this computer's graphics card.
// The voice files come once from the model's official page, pinned to one version, and each is checked against its fingerprint.
"use strict";
const MODELS="https://huggingface.co/Zyphra/ZONOS3-Mini/resolve/8843977b1f3340c2bd8d7082692809ad5189e33c/web/";
class Studio{
  constructor(){this.off=false;this.q=Promise.resolve();this.ac=null}
  send(d){if(!this.off)this.onmessage?.({data:d})}
  cancel(id){this.drop=id;if(this.now===id)this.ac?.abort()}
  terminate(){this.off=true;this.ac?.abort()}
  postMessage(m){if(m.type==="load")this.load().catch(e=>this.send({type:"error",m:String(e?.message||e)}));
    else this.q=this.q.then(async()=>{if(this.off||this.drop===m.id)return;this.now=m.id;try{const a=await this.speak(m);if(this.drop!==m.id)this.send({type:"audio",id:m.id,a})}catch(e){if(this.drop!==m.id)this.send({type:"error",id:m.id,m:String(e?.message||e)})}})}
  async load(){
    if(!navigator.gpu)throw new Error("This browser can't use the graphics card. Open the app in the newest Chrome or Edge.");
    const a=await navigator.gpu.requestAdapter({powerPreference:"high-performance"});if(!a)throw new Error("No graphics card was found. Studio voices need one. Check that hardware acceleration is on in your browser's settings.");
    this.voices=await(await fetch("eng/studio/voices.json")).json();navigator.storage?.persist?.().catch(()=>{});
    this.lib=await import("./eng/studio/engine.js");let done=false;
    this.lib.engine.onFatal(m=>this.send({type:"error",m}));
    await this.lib.engine.init(p=>{if(p.loaded<p.total)this.send({type:"progress",v:p.loaded/p.total,mb:p.total/1e6});else if(!done){done=true;this.send({type:"starting"})}},{base:/^(localhost|127\.0\.0\.1)$/.test(location.hostname)&&new URLSearchParams(location.search).get("models")||MODELS});
    this.send({type:"ready",where:"graphics card"})}
  // The words of a part, and which of them have a tone: [start, end, tone].
  async one(text,voice,speed,seed,tones=[]){this.ac=new AbortController();const v=this.voices[voice]||Studio.mine[voice];if(!v)throw new Error("This voice is not on this computer.");const c={...(v.controls||{}),...(TEMPO[speed]?{"delivery.tempo":TEMPO[speed]}:{})},whole=tones.length===1&&tones[0][0]===0&&tones[0][1]>=text.length?tones[0][2]:"";if(whole)for(const[k,x]of Object.entries(TONES[whole].on))c[k]=(c[k]||0)+x;const spans=whole?[]:tones.map(([a,b,t])=>({start:a,end:b,controls:TONES[t].on}));
    const r=await this.lib.localFetch("/v2/generate",{method:"POST",signal:this.ac.signal,headers:{"content-type":"application/json"},body:JSON.stringify({text,format:"pcm",stream:true,seed,laci:true,language:"en_us",...(v.emb?{speaker_mode:"embedding",speaker_embedding_base64:v.emb,steer_hold:1}:{speaker_mode:"reference",speaker_reference_codes:v}),...(Object.keys(c).length?{controls:c}:{}),...(spans.length?{control_spans:spans,control_span_follow:"reading"}:{})})});
    const b=await r.arrayBuffer();if(!r.ok)throw new Error("The voice engine said: "+new TextDecoder().decode(b).slice(0,200));
    return new Float32Array(b)}
  // "[0.5]" in the text is a half-second pause. Long text is spoken in parts of a few sentences.
  async speak({text,voice,speed,take=1,tone=""}){const bits=[],R=Studio.RATE,quiet=s=>new Float32Array(Math.round(s*R));let last=false;
    const seg=text.split(/\[(\d+(?:\.\d+)?)\s*s?\]/);
    for(let i=0;i<seg.length;i++){if(i%2){bits.push(quiet(Math.min(30,+seg[i])));last=false;continue}
      const[whole,marks]=Studio.runs(seg[i],tone);let from=0;for(const p of Studio.cut(whole)){const at=whole.indexOf(p,from);from=at+p.length;const tn=marks.filter(([a,b])=>b>at&&a<from).map(([a,b,t])=>[Math.max(a,at)-at,Math.min(b,from)-at,t]);if(!/[\p{L}\p{N}]/u.test(p))continue;let best=null;
        // A take that is far too short or too long for its words went wrong: do it again.
        for(let k=0;k<3;k++){const a=Studio.trim(await this.one(p,voice,speed,take*10+k,tn)),s=a.length/R,n=p.length/14/(speed||1);if(!best||Math.abs(Math.log(s/n))<Math.abs(Math.log(best.length/R/n)))best=a;if(s>n*.5&&s<n*(tn.length?2.8:2.2)+1)break}
        if(last)bits.push(quiet(.28));bits.push(tn.some(x=>x[2]==="whisper")&&!(tn.length===1&&tn[0][0]===0&&tn[0][1]>=p.length)?best:Studio.wake(best));last=true}}
    let n=0;for(const b of bits)n+=b.length;const a=new Float32Array(n);n=0;for(const b of bits){a.set(b,n);n+=b.length}return a}
  // "{happy: Hello} there" becomes the plain words to say and the places where the tone applies.
  static runs(t,tone){let s="";const m=[];const add=(x,k)=>{x=SAY(x);if(!x)return;if(s&&!/^[,.!?;:]/.test(x))s+=" ";const a=s.length;s+=x;if(TONES[k])m.push([a,s.length,k])};let at=0;for(const q of t.matchAll(TAG)){add(t.slice(at,q.index),tone);add(q[2],q[1].toLowerCase());at=q.index+q[0].length}add(t.slice(at),tone);
    for(let i=m.length-1;i>0;i--)if(m[i][2]===m[i-1][2]&&m[i][0]-m[i-1][1]<=1){m[i-1][1]=m[i][1];m.splice(i,1)}return[s,m]}
  // The 192 numbers that describe a voice. Runs on this computer; the clip itself is not kept.
  async describe(pcm,on){this.lib.engine.onEncoderProgress(p=>on?.(p.loaded/p.total));const f=new Float32Array(pcm),w=new ArrayBuffer(44+f.length*2),d=new DataView(w),q=(o,t)=>[...t].forEach((c,i)=>d.setUint8(o+i,c.charCodeAt(0)));q(0,"RIFF");d.setUint32(4,36+f.length*2,true);q(8,"WAVEfmt ");d.setUint32(16,16,true);d.setUint16(20,1,true);d.setUint16(22,1,true);d.setUint32(24,44100,true);d.setUint32(28,88200,true);d.setUint16(32,2,true);d.setUint16(34,16,true);q(36,"data");d.setUint32(40,f.length*2,true);for(let i=0;i<f.length;i++)d.setInt16(44+i*2,Math.max(-1,Math.min(1,f[i]))*32767,true);
    let b="";const u=new Uint8Array(w);for(let i=0;i<u.length;i+=32768)b+=String.fromCharCode(...u.subarray(i,i+32768));const h={"content-type":"application/json","x-tts-session-id":"jozisec-clone"},r=await this.lib.localFetch("/v2/speakers",{method:"POST",headers:h,body:JSON.stringify({speaker_audio_base64:btoa(b),speaker_audio_name:"clip.wav"})}),j=await r.json();if(!r.ok)throw new Error(String(j.detail||"The clip could not be used."));
    const id=j.id||j.speaker?.id,e=await this.lib.localFetch(`/v2/speakers/${id}/embedding`,{headers:h});const v=(await e.json()).embedding;if(!e.ok||v?.length!==192||!v.every(Number.isFinite))throw new Error("The clip could not be used.");return Float32Array.from(v)}
  // The same numbers as a small .npy file, the form the engine reads back.
  static file(v){const h="{'descr': '<f4', 'fortran_order': False, 'shape': (192,), }".padEnd(117)+"\n",u=new Uint8Array(128+768);u.set([0x93,78,85,77,80,89,1,0,118,0]);for(let i=0;i<118;i++)u[10+i]=h.charCodeAt(i);u.set(new Uint8Array(v.buffer,v.byteOffset,768),128);return btoa(String.fromCharCode(...u))}
  static cut(t){const o=[];let c="";for(const s of t.match(/[^.!?]+(?:[.!?]+["')]*\s*|$)/g)||[]){if(c&&c.length+s.length>420){o.push(c.trim());c=""}c+=s;while(c.length>600){let i=c.lastIndexOf(", ",560);if(i<200)i=c.lastIndexOf(" ",560);if(i<1)i=560;o.push(c.slice(0,i+1).trim());c=c.slice(i+1)}}if(c.trim())o.push(c.trim());return o}
  // The engine warms up: the first words of a part can be much quieter than the rest, most of all with a tone. This finds a weak start and lifts it to the level
  // the voice reaches by itself. From there on nothing is touched, so loud and soft words keep their difference.
  static wake(a){const R=Studio.RATE,k=Math.round(R*.02),n=Math.floor(a.length/k);if(n<25)return a;const e=new Float64Array(n);let top=0;for(let i=0;i<n;i++){let s=0;for(let j=i*k;j<(i+1)*k;j++)s+=a[j]*a[j];e[i]=s/k;if(e[i]>top)top=e[i]}
    // How loud the talking is around each moment; pauses don't count.
    const W=20,L=new Float64Array(n).fill(NaN),dB=x=>10*Math.log10(x+1e-12);for(let i=0;i<n;i++){let s=0,w=0;for(let j=Math.max(0,i-W);j<=Math.min(n-1,i+W);j++)if(e[j]>top*.0012){const h=1+Math.cos(Math.PI*(j-i)/(W+1));s+=e[j]*h;w+=h}if(w>3)L[i]=dB(s/w)}
    const said=[...L].filter(x=>!Number.isNaN(x)).sort((x,y)=>x-y);if(said.length<15)return a;const goal=said[Math.floor(said.length*.6)]-1;
    let end=0,run=0;const most=Math.min(n,250);for(;end<most;end++){if(L[end]>=goal){if(++run>=12)break}else if(!Number.isNaN(L[end]))run=0}end-=run>=12?11:0;if(end<3)return a;
    const g=new Float64Array(n);let last=0;for(let i=end-1;i>=0;i--){if(!Number.isNaN(L[i]))last=Math.max(0,Math.min(12,goal-L[i]));g[i]=last}
    const m=g.map((_,i)=>{let s=0,c=0;for(let j=Math.max(0,i-6);j<=Math.min(n-1,i+6);j++){s+=g[j];c++}return s/c}),o=new Float32Array(a);for(let i=0;i<Math.min(o.length,(end+8)*k);i++){const x=i/k-.5,j=Math.max(0,Math.floor(x)),f=Math.max(0,x-j),v=o[i]*10**((m[Math.min(n-1,j)]*(1-f)+m[Math.min(n-1,j+1)]*f)/20),q=Math.abs(v);o[i]=q<.8?v:Math.sign(v)*(.8+.18*Math.tanh((q-.8)/.18))}return o}
  static trim(a){const R=Studio.RATE;let s=0,e=a.length;while(s<e&&Math.abs(a[s])<.004)s++;while(e>s&&Math.abs(a[e-1])<.004)e--;s=Math.max(0,s-Math.round(R*.02));e=Math.min(a.length,e+Math.round(R*.06));const o=a.slice(s,e),f=Math.round(R*.01);for(let i=0;i<f&&i<o.length;i++){o[i]*=i/f;o[o.length-1-i]*=i/f}return o}
}
Studio.RATE=44100;Studio.mine={};
const TEMPO={0.85:-1.4,0.9:-1,0.92:-.7,1.1:1,1.2:2};
// Every tone also slows the voice down, so each one carries its own pace correction (measured: within about 10% of normal).
const TONES={happy:{label:"Happy",on:{"emotions.happy":2,"delivery.tempo":.4}},excited:{label:"Excited",on:{"emotions.happy":2,"delivery.tempo":.7,"expressive.expressive":3}},calm:{label:"Calm",on:{"emotions.serene":2.5,"delivery.tempo":1.2}},serious:{label:"Serious",on:{"mood.dominance":2.5,"delivery.conversational":-1,"delivery.tempo":1.2}},chatty:{label:"Chatty",on:{"delivery.conversational":2,"expressive.expressive":2,"delivery.tempo":.6}},sad:{label:"Sad",on:{"emotions.sad":3.5,"delivery.tempo":1}},angry:{label:"Angry",on:{"emotions.angry":2,"delivery.tempo":.3}},whisper:{label:"Whisper",on:{"delivery.whisper":4,"delivery.tempo":1.2}},stress:{label:"Stress",on:{"emphasis_nv_nodur.emphasis":9,"mood.arousal":2.2},word:true}};
const TAG=new RegExp(`\\{\\s*(${Object.keys(TONES).join("|")})\\s*:\\s*([^{}]*)\\}`,"gi"),PLAIN=t=>t.replace(TAG,"$2");
if(typeof module!=="undefined")module.exports={Studio,TONES,TAG,PLAIN};
