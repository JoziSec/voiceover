"use strict";
{
const $=i=>document.getElementById(i),V=$("v"),R=48000,clamp=(x,a,b)=>Math.min(b,Math.max(a,x)),r1=x=>Math.round(x*10)/10,r2=x=>Math.round(x*100)/100;
const fmt=t=>`${Math.floor(t/60)}:${(t%60).toFixed(1).padStart(4,"0")}`,el=(t,o={},...k)=>{const e=Object.assign(document.createElement(t),o);e.append(...k);return e};
const btn=(t,fn,o={})=>{const b=el("button",{type:"button",textContent:t,className:"ghost",...o});b.onclick=fn;return b},mem=(k,v)=>{try{return v===undefined?localStorage[k]:(localStorage[k]=v)}catch(e){}};
const SPEED={slow:.9,normal:1,fast:1.1,faster:1.2};
// "Desktop site" makes an Android phone call itself a Linux computer, but it still has a touch screen as its main pointer.
const PHONE=/Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent)||(/Mac/.test(navigator.platform)&&navigator.maxTouchPoints>1)||(/Linux/.test(navigator.userAgent)&&navigator.maxTouchPoints>0&&matchMedia("(pointer:coarse)").matches);
// A phone can't run the Studio voices, so files downloaded for them by mistake (up to 1 GB) are removed.
if("caches" in window)for(const n of[...(PHONE?["jozisec-studio-1"]:[]),"jozisec-ear-1"])caches.delete(n).catch(()=>{});
// Studio voices need a computer. Phones, and the preview page inside Claude, use the small Light voices.
const HOSTED=!!window.claude||/claude/.test(location.hostname),STUDIO=!PHONE&&!HOSTED&&!/light/.test(location.hash),SR=STUDIO?Studio.RATE:24000;
const VOICES=STUDIO?STUDIO_VOICES:[["Maverick","warm, deep narrator"],["Savannah","American woman"],["Rupert","British man"],["Imogen","British woman"],["Jeet","Indian man"],["Ananya","Indian woman"]];
let W=null,ready=false,file=null,dur=0,cuts=[],scan=0,tone=STUDIO&&TONES[mem("vo:tone")]?mem("vo:tone"):"",voice=mem("vo:voice")||VOICES[0][0],text="",L=[],sel=-1,past=[],ac=null,nodes=[],result=null;
const S=$("script"),ctx=()=>ac||(ac=new AudioContext({sampleRate:R}));

// ---- the script ----
// (5.4) starts at 5.4 s, (1:05) at one minute five, (+0.5) half a second after the line before.
// Extras after a comma: a voice, slow / fast / faster, or "me 1" for your own recording.
if(!STUDIO)for(const[n]of VOICES)VOICE_REV[n]="#p2";   // phone lines made by the older engine are made again
const NEWNAME=STUDIO?{jett:"Wilder",arjun:"Jeet"}:{arjun:"Jeet",puck:"Maverick",michael:"Maverick",james:"Maverick",heart:"Savannah",nicole:"Savannah",bella:"Savannah",grace:"Savannah",ruby:"Savannah"};   // scripts saved with the old names keep working
const MARK=/\(\s*(\+?)\s*(?:(\d+):)?(\d+(?:[.,]\d+)?)\s*s?\s*((?:,\s*[A-Za-z][^()]*)?)\)/g;
function parse(t){const out=[],add=(m,at,ta,tb)=>{const x=t.slice(ta,tb).replace(/\s+/g," ").trim(),l={a:at,b:ta,rel:false,t:0,v:"",sp:1,tk:1,tn:"",rec:"",raw:x,text:PLAIN(x),odd:""};
    if(m){l.rel=!!m[1];l.t=(+m[2]||0)*60+parseFloat(m[3].replace(",","."));for(const w of m[4].split(",").map(w=>w.trim()).filter(Boolean)){const v=VOICES.find(v=>v[0].toLowerCase()===(NEWNAME[w.toLowerCase()]||w).toLowerCase()),r=/^me\s*(\d+)$/i.exec(w),k=/^take\s*(\d{1,3})$/i.exec(w);if(v)l.v=v[0];else if(SPEED[w.toLowerCase()])l.sp=SPEED[w.toLowerCase()];else if(r)l.rec="me "+r[1];else if(k)l.tk=Math.max(1,+k[1]);else if(w.toLowerCase()==="plain"||TONES[w.toLowerCase()]&&!TONES[w.toLowerCase()].word)l.tn=w.toLowerCase();else l.odd=w}}
    if(x||l.rec)out.push(l)};
  let p=null,at=0,ta=0;for(const m of t.matchAll(MARK)){add(p,at,ta,m.index);p=m;at=m.index;ta=m.index+m[0].length}add(p,at,ta,t.length);return out}
// Words the user wants said differently: "Gqeberha = Kuh-beh-gah". Only the sound changes; captions keep the spelling.
// Fixed words belong to one voice: a spelling that helps one voice can spoil a word another voice already says right.
let FIXES={};try{const o=JSON.parse(mem("vo:fixes")||"{}");for(const k in o)if(typeof o[k]==="string")FIXES[k]=o[k]}catch(e){}
const FIXL=/^\s*(.+?)\s*=\s*(.+?)\s*$/,RULES=new Map(),rules=who=>{const t=Object.hasOwn(FIXES,who)?FIXES[who]:"";let c=RULES.get(who);if(c?.t!==t)RULES.set(who,c={t,l:t.split("\n").map(l=>FIXL.exec(l)).filter(Boolean).map(m=>[m[1],new RegExp("(?<![\\p{L}\\p{N}])"+m[1].replace(/[.*+?^${}()|[\]\\]/g,"\\$&")+"(?![\\p{L}\\p{N}])","giu"),m[2]])});return c.l};
const keepFixes=()=>{for(const k in FIXES)if(!FIXES[k].trim())delete FIXES[k];mem("vo:fixes",JSON.stringify(FIXES))},showFixes=()=>{const t=FIXES[voice]||"";if($("fixes").value!==t)$("fixes").value=t;$("fixwho").textContent=voice;$("fixm").textContent="";$("fixall").disabled=!rules(voice).length};
const spoken=(t,who=voice)=>{for(const[,re,to]of rules(who))t=t.replace(re,()=>to);return t};
const bufs=new Map(),recs=new Map(),fails=new Map();   // finished voices by what they say, own recordings by name, lines that failed
const toneOf=l=>STUDIO?(l.tn==="plain"?"":l.tn||tone):"";
const guess=l=>Math.max(.5,l.text.length/15/l.sp);
function plan(){let e=0;L=parse(text);for(const l of L){l.key=l.rec?"":[(l.v||voice)+(VOICE_REV[l.v||voice]||""),l.sp,spoken(STUDIO?l.raw:l.text,l.v||voice),...(l.tk>1?[l.tk]:[]),...(STUDIO&&l.raw!==l.text?["~2"]:[]),...(toneOf(l)?["~2"+toneOf(l)]:[])].join("|");l.pcm=l.rec?recs.get(l.rec):bufs.get(l.key);l.dur=l.pcm?l.pcm.length/R:guess(l);l.start=r2(l.rel?e+l.t:l.t);e=l.end=l.start+l.dur}
  const o=[...L].sort((a,b)=>a.start-b.start);o.forEach((l,i)=>{l.next=o[i+1];l.bad=l.start>=dur?"This time is after the end of the video.":l.next&&l.end>l.next.start+.03?`Still talking when the next line starts (${(l.end-l.next.start).toFixed(1)} s too long).`:l.end>dur+.05?`Runs ${(l.end-dur).toFixed(1)} s past the end of the video.`:l.odd?`"${l.odd}" is not a voice or a speed.`:l.rec&&!l.pcm?"This recording is not on this device.":fails.get(l.key)||""})}
const tag=l=>`(${l.rel?"+":""}${r2(l.t)}${l.v?", "+l.v:""}${l.sp!==1?", "+Object.keys(SPEED).find(k=>SPEED[k]===l.sp):""}${l.tn?", "+l.tn:""}${l.tk>1?", take "+l.tk:""}${l.rec?", "+l.rec:""})`;
// Change the bracket of one or more lines, last one first so positions stay right.
function edit(list){let t=text;for(const [l,c] of list.sort((x,y)=>y[0].a-x[0].a)){const s=tag({...l,...c});t=t.slice(0,l.a)+s+(l.a===l.b?" ":"")+t.slice(l.b)}setText(t)}
function setText(t,keep=true){if(keep&&t!==text)remember();text=t;S.value=t;changed()}
const remember=()=>{past.push(text);if(past.length>80)past.shift()};
function shift(l,s){s=r2(clamp(s,0,Math.max(0,dur-.1)));const d=s-l.start,all=[[l,{rel:false,t:s}]];if($("rip").checked)for(const o of L)if(o!==l&&!o.rel&&o.start>l.start)all.push([o,{t:r2(clamp(o.start+d,0,dur-.1))}]);edit(all)}
let typing=0,caret=null,lastKey=0,later=0;const slot=()=>`vs:${file.name}:${file.size}`;
S.oninput=()=>{lastKey=Date.now();if(!typing)remember();clearTimeout(typing);text=S.value;plan();paint();typing=setTimeout(changed,350)};
function changed(){clearTimeout(typing);typing=0;if(file)mem(slot(),JSON.stringify({text,duck:$("duck").value,orig:$("orig").value,cutd:$("cutd").value}));plan();pump();draw();if(!V.paused)sound();if(waiting&&!due(V.currentTime))unhold(true);howMany()}
const howMany=()=>{const a=L.filter(l=>!l.rec&&l.text),n=a.filter(l=>l.pcm).length;$("vready").textContent=!W||!a.length||n===a.length?"":`${n} of ${a.length} lines ready`};
// The sample is our own demo film without its sound: the chosen voice performs it live. The phone voices get lines that are true for them.
$("sample").onclick=async()=>{const b=$("sample");b.disabled=true;try{const f=await(await fetch("sample.mp4")).blob();voice="Maverick";mem("vo:voice",voice);chips();await open(new File([f],"sample.mp4",{type:"video/mp4"}),true);
  if(file&&(!text||text.startsWith("(0.5) Hi. I'm not a real person.")))setText((STUDIO?["(0.5) Hi, I'm Maverick. And I'm not a real person.","(4.5) I'm an AI voice, running entirely on this computer.","(8.5) Write your script, add the times, and press play.","(12.5) Need a different mood? {whisper: I can whisper.} {excited: Or get excited!}","(18) Fifteen voices. Captions. Even your own voice.","(22.5) No account. No uploads. It even works with the internet off.","(27.5) JoziSec Voiceover. Free, and open source."]
    :["(0.5) Hi, I'm Maverick. And I'm not a real person.","(4.5) I'm an AI voice, running on this device.","(8.5) Write your script, add the times, and press play.","(12.5) On a computer, I can whisper, or get excited.","(18) Many voices. Captions. Even your own voice.","(22.5) No account. No uploads. It even works offline.","(27.5) JoziSec Voiceover. Free, and open source."]).join("\n"),false)}finally{b.disabled=false}};
$("undo").onclick=()=>{if(past.length)setText(past.pop(),false)};
function stamp(){pause();const at=document.activeElement===S?S.selectionStart:Math.min(caret??text.length,text.length),a=text.slice(0,at).replace(/[ \t]+$/,""),s=`${a&&!a.endsWith("\n")?"\n":""}(${r1(V.currentTime)}) `,p=a.length+s.length;setText(a+s+text.slice(at));S.focus();S.setSelectionRange(p,p);caret=p}
S.onblur=()=>{caret=S.selectionStart;lastKey=0;if(!typing)pump()};$("stamp").onclick=stamp;S.onkeydown=e=>{if(e.key==="Enter"&&(e.ctrlKey||e.metaKey)){e.preventDefault();stamp()}};S.onscroll=()=>{$("hl").scrollTop=S.scrollTop};
S.onclick=()=>{const i=L.findLastIndex(l=>S.selectionStart>=l.a);if(i!==sel){sel=i;draw()}};

// ---- AI voices ----
let trying=0,times={},busy=null,slow=0,useGpu=false,jobs=0;const KINDV=STUDIO?"Studio":"Light",SIZE=STUDIO?920:60;
// "Offline" is only said once the voices are on this device, because the first download needs the internet.
const badge=on=>{$("chipt").textContent=(on?"OFFLINE \u00b7 ":"")+"ON THIS DEVICE";$("first").hidden=on};badge(mem("voices")==="1");
const note=(t,s,p)=>{$("vt").textContent=t;$("vs").textContent=s;$("vp").hidden=p===undefined;if(p!==undefined)$("vp").value=p};
const heard=async({data:m})=>{
  if(m.type==="progress")saved?note(`Starting the ${KINDV} voices`,"Already on this device",m.v):note(`Getting the ${KINDV} voices`,`${Math.round(m.v*m.mb)} of ${Math.round(m.mb)} MB`,m.v);
  else if(m.type==="starting"){note(`Starting the ${KINDV} voices`,"This can take a minute. Keep this page open.");if(!STUDIO&&useGpu&&navigator.gpu)slow=setTimeout(()=>{useGpu=false;begin()},60000)}
  else if(m.type==="ready"&&trying&&m.cores===trying){
    // Many phones have two fast cores and several slow ones, and then two are quicker than four. Each phone is timed once, and the best is remembered.
    times[trying]=m.ms;const more=[2,3].find(n=>!times[n]);if(more&&(more===2||times[2]<times[4])){trying=more;note("Finding the fastest setting for this phone","Only the first time",undefined);return begin()}
    const best=+Object.keys(times).sort((a,b)=>times[a]-times[b])[0],now=trying;mem("vo:cores",String(best));trying=0;if(best!==now){return begin()}heard({data:m})}
  else if(m.type==="ready"){trying=0;clearTimeout(slow);ready=true;document.body.classList.add("ai");bar();mem("voices","1");mem("vo:tries","0");document.body.dataset.voice=m.where;document.body.dataset.cores=m.cores||"";badge(true);if(file)changed();draftState();ahead()}
  else if(m.type==="audio"){const j=busy;if(j?.id!==m.id)return;if(j.tts){busy=null;j.tts(m.a);if(file)pump();return}if(m.a.length<100)fails.set(j.key,"There is nothing to say here.");else{const p=await polish(m.a,SR);keep(j.key,p);stash("a:"+j.key,Int16Array.from(p,v=>clamp(v,-1,1)*32767))}busy=null;$("job1").textContent="";changed()}
  else if(m.type==="error"){if(busy&&busy.id===m.id&&busy.tts){const j=busy;busy=null;j.no(new Error(m.m))}else if(busy&&busy.id===m.id){fails.set(busy.key,"This line could not be spoken. Try changing the words.");busy=null;$("job1").textContent="";changed()}else if(m.id===undefined){
    // More than one core did not work on this phone: use one from now on.
    if(!STUDIO&&crossOriginIsolated&&mem("vo:one")!=="1"&&!/could not be downloaded/.test(m.m)){mem("vo:one","1");trying=0;return begin()}broke(m.m)}}};
// The voices could not start, or stopped. Nothing may keep waiting for them, and the box to start them again comes back.
const CARD=/GPU|VK_|Vulkan|D3D|DXGI|dawn|device (was )?lost|out of memory|allocat/i;
function broke(why){const was=ready,j=busy,card=STUDIO&&CARD.test(why)&&!/^(This browser|No graphics)/.test(why);clearTimeout(slow);ready=false;busy=null;W?.terminate();W=null;delete document.body.dataset.voice;if(j?.tts)j.no(new Error(why));if(waiting)unhold(false);$("job1").textContent="";const g=$("get");g.hidden=false;
  if(card||was&&STUDIO){console.warn(why);note(was?"The voices stopped":"The voices could not start",was?"The graphics card stopped answering. Refresh the app to start them again. Your words are kept.":"The graphics card could not run the Studio voices. Close other tabs and games, then refresh. If it keeps happening, this device isn't strong enough for them.");g.textContent="Refresh";g.onclick=()=>location.reload()}else{note("The voices could not start",why);g.textContent="Try again"}bar();draftState();if(file)draw()}
function begin(){W?.terminate();if(busy?.tts)busy.no(new Error("restart"));busy=null;W=STUDIO?new Studio():new Worker("speak.js",{type:"module"});if(!STUDIO){const w=W;w.cancel=id=>w.postMessage({type:"cancel",id})}W.onmessage=heard;W.onerror=e=>broke(e.message||"Refresh the app to try again.");W.postMessage({type:"load",gpu:useGpu,cores:mem("vo:one")==="1"?1:trying||+mem("vo:cores")||4,time:!STUDIO&&!!trying})}
const getVoices=()=>{if(!STUDIO&&typeof crossOriginIsolated!=="undefined"&&crossOriginIsolated&&!mem("vo:cores")&&mem("vo:one")!=="1"&&navigator.hardwareConcurrency>2){trying=4;times={}}$("get").hidden=true;setTimeout(()=>draftState());navigator.storage?.persist?.().catch(()=>{});note(`${saved?"Starting":"Getting"} the ${KINDV} voices`,saved?"Already on this device":"Starting",0);begin()};// The very first visit of a phone can only use one core. Loading the page once more, before the voices, gives it all of them.
const again=()=>{try{if(!/Android/i.test(navigator.userAgent)||crossOriginIsolated||!navigator.serviceWorker?.controller||file||made||sessionStorage["vo:again"])return false;sessionStorage["vo:again"]="1";location.reload();return true}catch(e){return false}};
$("get").onclick=()=>{mem("vo:tries","0");if(!again())getVoices()};
try{if(sessionStorage["vo:again"]==="1"){sessionStorage["vo:again"]="2";setTimeout(()=>{if(!W&&!ready)getVoices()},50)}}catch(e){}
// Voices that are already on this device start by themselves. This only happens when every file is still there, so a big download never starts
// without asking, and not after two starts in a row that never finished (a phone short of memory closes the page).
let saved=false;
const onDevice=async()=>{try{if(STUDIO){const c=await caches.open("jozisec-studio-1"),k=(await c.keys()).map(q=>q.url),want=Object.keys(await(await fetch("eng/studio/sums.json")).json());return want.every(n=>k.some(u=>u.endsWith("/"+n)))}
  const c=await caches.open("voice-light-2"),n=(await(await fetch("model/voice.json")).json()).parts,u=["model/words.bin","model/config.bin"];for(let i=0;i<n;i++)u.push(`model/phone-${String(i).padStart(2,"0")}.bin`);for(const x of u)if(!await c.match(x))return false;return true}catch(e){return false}};
async function wake(){if(ready||W||mem("voices")!=="1")return;
  if(!await onDevice()){const old=!STUDIO&&await caches.has("voice-light-1").catch(()=>false);if(!W&&!ready){badge(false);old?note("New voices are here","Faster and better than the ones on your phone. One download of about "+SIZE+" MB, and the old ones are removed."):note(`Get the ${KINDV} voices again`,`Your browser removed the saved voices, which it can do when storage is low. One download of about ${SIZE} MB.`)}return}
  if(ready||W)return;saved=true;const n=+mem("vo:tries")||0;if(n>1){note(`Start the ${KINDV} voices`,"They are saved on this device. No download needed.");$("get").textContent="Start voices";return}
  mem("vo:tries",String(n+1));getVoices()}
note(`Start here: get the ${KINDV} voices`,STUDIO?"The app can't speak until you do this. It is one download of 920 MB, and after that it works without internet.":`The app can't speak until you do this. About ${SIZE} MB, once. `+(PHONE?"Your phone uses the Light voices. For Studio quality, open JoziSec Voiceover on a computer.":"This preview uses the Light voices. The computer version has Studio quality."));$("get").textContent=`Get ${KINDV} voices`;document.body.classList.add(STUDIO?"studio":"light");
$("exv").textContent=VOICES[1][0];if(PHONE)document.body.classList.add("ph");
function keep(k,p){bufs.delete(k);bufs.set(k,p);if(bufs.size>250)bufs.delete(bufs.keys().next().value)}
// One line at a time, the selected one first. Lines spoken before come back from this browser at once.
async function pump(){if(typing)return;
  if(busy){if(!busy.tts&&busy.key&&W?.cancel&&!L.some(l=>l.key===busy.key)){W.cancel(busy.id);busy=null}else return}   // the script changed: stop making a line nobody needs
const wait=lastKey+1100-Date.now(),held=wait>0&&document.activeElement===S?L.findLast(l=>S.selectionStart>l.a):null;if(held){clearTimeout(later);later=setTimeout(pump,wait+20)}
  const at=V.currentTime-.2,l=[waiting&&L.find(l=>l.start===waiting.start),...L.filter(l=>l.end>at),...L].find(l=>l&&l!==held&&!l.rec&&l.text&&!bufs.has(l.key)&&!fails.has(l.key)&&(ready||!missing.has(l.key)));if(!l)return;const j=busy={id:++jobs,key:l.key};
  const old=missing.has(l.key)?null:await box("get","a:"+l.key);if(busy!==j)return;if(old){keep(l.key,Float32Array.from(old,v=>v/32767));busy=null;return changed()}missing.add(l.key);
  if(!ready){busy=null;return pump()}const left=new Set(L.filter(l=>!l.rec&&!l.pcm).map(l=>l.key)).size;$("job1").textContent=left>1?`Making the voice, ${left} lines to go`:"Making the voice";
  W.postMessage({type:"speak",id:j.id,text:ended(spoken(STUDIO?l.raw:l.text,l.v||voice)),voice:l.v||voice,speed:l.sp,take:l.tk,tone:toneOf(l)})}
const missing=new Set(),ended=t=>/[.!?,;:\u2026"')\]]\s*\}?$/.test(t)?t:t+".";
// For the phone voices and your own recordings: cut rumble, add a little clarity, even out loud and quiet words, then bring every line to the same loudness.
async function polish(a,sr,plain=STUDIO){const n=Math.ceil(a.length*R/sr),o=new OfflineAudioContext(1,n+400,R),b=o.createBuffer(1,a.length,sr);b.copyToChannel(a,0);const s=o.createBufferSource();s.buffer=b;
  const hp=o.createBiquadFilter();hp.type="highpass";hp.frequency.value=45;const pk=o.createBiquadFilter();pk.type="peaking";pk.frequency.value=4000;pk.Q.value=.7;pk.gain.value=1.5;
  const c=o.createDynamicsCompressor();c.threshold.value=-24;c.ratio.value=2;c.knee.value=14;c.attack.value=.02;c.release.value=.3;plain?s.connect(o.destination):s.connect(hp).connect(pk).connect(c).connect(o.destination);s.start();
  const x=(await o.startRendering()).getChannelData(0),g=10**((-16-await loud(x))/20),y=new Float32Array(n);for(let i=0;i<n;i++){const v=(x[i+(plain?0:288)]||0)*g,m=Math.abs(v);y[i]=m<.7?v:Math.sign(v)*(.7+.17*Math.tanh((m-.7)/.17))}return y}
async function loud(x){const o=new OfflineAudioContext(1,x.length,R),b=o.createBuffer(1,x.length,R);b.copyToChannel(x,0);const s=o.createBufferSource();s.buffer=b;
  const f1=o.createIIRFilter([1.53512485958697,-2.69169618940638,1.19839281085285],[1,-1.69065929318241,.73248077421585]),f2=o.createIIRFilter([1,-2,1],[1,-1.99004745483398,.99007225036621]);s.connect(f1).connect(f2).connect(o.destination);s.start();
  const k=(await o.startRendering()).getChannelData(0),B=[],w=Math.min(19200,k.length);for(let i=0;i+w<=k.length;i+=4800){let e=0;for(let j=0;j<w;j++)e+=k[i+j]**2;B.push(e/w)}
  const D=e=>-.691+10*Math.log10(e+1e-12),avg=q=>q.reduce((a,b)=>a+b,0)/(q.length||1),g1=B.filter(e=>D(e)>-70),t=D(avg(g1))-10;return D(avg(g1.filter(e=>D(e)>t)))}
let dbp=null;const db=()=>dbp||(dbp=new Promise(ok=>{try{const q=indexedDB.open("voiceover",1);q.onupgradeneeded=()=>q.result.createObjectStore("rec");q.onerror=()=>ok(null);q.onsuccess=()=>ok(q.result)}catch(e){ok(null)}}));
async function box(op,key,val){const d=await db();if(!d)return null;return new Promise(ok=>{try{const s=d.transaction("rec",/^get/.test(op)?"readonly":"readwrite").objectStore("rec"),x=op==="get"?s.get(key):op==="getAllKeys"?s.getAllKeys():op==="delete"?s.delete(key):s.put(val,key);x.onsuccess=()=>ok(x.result??null);x.onerror=()=>ok(null)}catch(e){ok(null)}})}
// Finished lines are kept so they come back at once, up to a limit; the oldest go first.
const ROOM=PHONE?6e7:3e8;let kept=null;
const keptLines=()=>kept||=(async()=>{const m=new Map(await box("get","kept")||[]);for(const k of await box("getAllKeys")||[])if(String(k).startsWith("a:")&&!m.has(k))m.set(k,4e5);return m})();
async function stash(key,a){const K=await keptLines();K.delete(key);K.set(key,a.byteLength);await box("put",key,a);
  let n=0;for(const v of K.values())n+=v;for(const[k,v]of[...K]){if(n<=ROOM)break;K.delete(k);n-=v;await box("delete",k)}await box("put","kept",[...K])}
// Everything whose name starts with this is deleted: a recording of your voice, or lines spoken by a cloned voice.
async function forget(start){const K=await keptLines();for(const k of await box("getAllKeys")||[])if(String(k).startsWith(start)){K.delete(k);await box("delete",k)}await box("put","kept",[...K])}
const demo=new Audio();
// Voices you cloned live in this browser: a name and the 192 numbers that describe the voice.
let MINE=[];try{MINE=STUDIO?JSON.parse(mem("vo:mine")||"[]"):[]}catch(e){}
// A cloned voice carries a mark of its own, so a new voice with an old name never brings back the old voice's lines.
const markOf=t=>{let h=5381;for(let i=0;i<t.length;i++)h=(h*33^t.charCodeAt(i))>>>0;return"#"+h.toString(36)};
for(const m of MINE){Studio.mine[m.n]={emb:m.emb};VOICE_REV[m.n]=markOf(m.emb);VOICES.push([m.n,"your voice"])}
const keepMine=()=>mem("vo:mine",JSON.stringify(MINE)),hearVoice=async n=>{if(!Studio.mine?.[n]){demo.src=`ui/${STUDIO?"":"phone-"}${n.toLowerCase()}.mp3`;return demo.play().catch(()=>{})}if(!ready)return;const p=await polish(await ask("Hi. This is how your next video could sound.",1,1,n),SR);URL.revokeObjectURL(demo.src);demo.src=URL.createObjectURL(new Blob([wavOf(p)],{type:"audio/wav"}));demo.play().catch(()=>{})};
function grid(){for(const p of document.querySelectorAll(".voices"))p.replaceChildren(...VOICES.map(([n,d])=>{const b=btn("",()=>{voice=n;mem("vo:voice",n);pause();hearVoice(n).catch?.(()=>{});chips();ahead();if(file)changed()},{className:"vc"});b.dataset.v=n;b.append(el("b",{textContent:n}),el("span",{textContent:d}));if(!MINE.some(m=>m.n===n))return b;
    const x=btn("\u00d7",()=>{if(x.dataset.sure!=="1"){x.dataset.sure="1";x.textContent="Delete?";x.style.cssText="width:auto;padding:0 10px;border-radius:15px;font-size:13px";setTimeout(()=>grid(),4000);return}MINE=MINE.filter(m=>m.n!==n);delete Studio.mine[n];delete FIXES[n];keepFixes();forget("a:"+n+"#").then(()=>forget("a:"+n+"|"));VOICES.splice(VOICES.findIndex(v=>v[0]===n),1);keepMine();if(voice===n){voice=VOICES[0][0];mem("vo:voice",voice)}grid();if(file)changed()},{className:"ghost vx",title:"Delete this voice"});x.setAttribute("aria-label",`Delete the voice ${n}`);return el("div",{className:"vw"},b,x)}),...(STUDIO?[btn("+ Clone a voice",()=>openClone(),{className:"ghost cv"})]:[]));chips()}
const chips=()=>{document.querySelectorAll(".vc").forEach(b=>b.setAttribute("aria-pressed",b.dataset.v===voice));document.querySelectorAll(".cur").forEach(c=>c.textContent=voice);showFixes();if(typeof pvHook==="function")pvHook()};voice=NEWNAME[voice.toLowerCase()]||voice;if(!VOICES.some(v=>v[0]===voice))voice=VOICES[0][0];grid();

setTimeout(wake,300);

// ---- open a video ----
$("pick").onclick=$("other").onclick=()=>$("file").click();$("file").onchange=e=>{const f=e.target.files[0];e.target.value="";if(f)open(f)};
for(const t of["dragover","dragleave","drop"])addEventListener(t,e=>{if(!e.dataTransfer?.types.includes("Files"))return;e.preventDefault();$("drop").classList.toggle("over",t==="dragover");if(t==="drop"&&e.dataTransfer.files[0]&&/^(video|)$/.test(e.dataTransfer.files[0].type.split("/")[0]))open(e.dataTransfer.files[0])});
async function open(f,sample=false){if(view!=="narrate")go("narrate");pause();const my=++scan,url=URL.createObjectURL(f);if(V.src)URL.revokeObjectURL(V.src);
  try{await new Promise((ok,no)=>{V.onloadedmetadata=ok;V.onerror=no;V.src=url});if(!V.videoWidth)throw 0}catch(e){if(my!==scan)return;URL.revokeObjectURL(url);file=null;$("drop").hidden=false;$("ed").hidden=$("other").hidden=true;$("dropp").textContent="This browser can't play that video. Try an MP4, or open it in Chrome or Edge.";return}
  if(V.duration===Infinity){V.currentTime=1e7;await new Promise(r=>V.onseeked=r);V.onseeked=null;V.currentTime=0}
  if(my!==scan)return;
  file=f;dur=V.duration;cuts=[];sel=-1;past=[];caret=null;recs.clear();fails.clear();let d={};try{d=JSON.parse(mem(slot())||"{}")}catch(e){}text=S.value=d.text||"";$("duck").value=d.duck??20;$("orig").value=d.orig??100;$("cutd").value=d.cutd??.3;levels();
  for(const l of parse(text))if(l.rec){const p=await box("get",slot()+":"+l.rec);if(my!==scan)return;if(p)recs.set(l.rec,p)}
  $("view").style.setProperty("--ar",V.videoWidth/V.videoHeight);$("drop").hidden=true;$("ed").hidden=$("other").hidden=false;bar();$("job1").textContent="";scrollTo(0,0);
  ccStart(!sample);wake();changed();film(url,my)}
// Small pictures along the timeline, and the moments where the scene changes.
async function film(url,my){const v=document.createElement("video");v.muted=true;v.playsInline=true;v.preload="auto";v.src=url;const shut=()=>{v.removeAttribute("src");v.load()};await new Promise(r=>{v.onloadeddata=r;setTimeout(r,8000)});
  const N=Math.round(clamp(dur*4,24,PHONE?72:240)),st=dur/N,w=32,h=32,c=el("canvas",{width:w,height:h}),x=c.getContext("2d",{willReadFrequently:true}),sheet=el("canvas",{width:1600,height:92}),sx=sheet.getContext("2d"),tw=40,nt=40;sheet.style.width="100%";$("fs").replaceChildren(sheet);$("cuts").textContent="Looking for scene changes";
  const at=t=>new Promise(r=>{const done=()=>{clearTimeout(k);v.onseeked=null;x.drawImage(v,0,0,w,h);r(x.getImageData(0,0,w,h).data)},k=setTimeout(done,3000);v.onseeked=done;v.currentTime=Math.min(t,dur-.02)}),
    diff=(a,b)=>{let s=0;for(let i=0;i<a.length;i+=4)s+=Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2]);return s/(w*h*3)};
  let prev=null,pt=0,n=0;const D=[];
  for(let i=0;i<N;i++){while(PHONE&&busy&&my===scan)await new Promise(r=>setTimeout(r,250));/* the voice comes first */const t=i*st,f=await at(t);if(my!==scan)return shut();while(n<nt&&n*tw/1600*dur<=t+st/2){const vh=v.videoHeight,cw=Math.min(v.videoWidth,vh*tw/92*1.6);sx.drawImage(v,(v.videoWidth-cw)/2,0,cw,vh,n*tw,0,tw,92);n++}if(prev)D.push([diff(prev,f),pt,t,prev,f]);prev=f;pt=t}
  const med=D.map(d=>d[0]).sort((a,b)=>a-b)[D.length>>1]||0;
  for(const [d,a0,b0,A,B] of D){if(d<Math.max(14,med*5))continue;let a=a0,b=b0,fa=A,fb=B;while(b-a>.03){const m=(a+b)/2,f=await at(m);if(my!==scan)return shut();if(diff(A,f)<diff(f,B)){a=m;fa=f}else{b=m;fb=f}}if(diff(fa,fb)<d*.6)continue;/* movement, not a cut */if(!cuts.length||b-cuts.at(-1)>.3)cuts.push(r2(b))}
  $("cuts").textContent=cuts.length?`${cuts.length} scene change${cuts.length>1?"s":""}`:"No scene changes";shut();draw()}

// ---- play it together ----
const quiet=t=>{let k=0;for(const l of L)if(l.pcm)k=Math.max(k,clamp(Math.min((t-l.start+.3)/.3,(l.end+.4-t)/.4),0,1));return $("orig").value/100*(1-(1-$("duck").value/100)*k)};
function hush(){for(const n of nodes)try{n.stop()}catch(e){}nodes=[]}
function say(p,when,from){const c=ctx(),b=c.createBuffer(1,p.length,R);b.copyToChannel(p,0);const s=c.createBufferSource();s.buffer=b;s.connect(c.destination);s.start(when,from);nodes.push(s)}
const spansOf=ls=>{const sp=[];for(const l of ls){const e=Math.min(dur,l.end),z=sp.at(-1);if(z&&l.start-z[1]<.7)z[1]=Math.max(z[1],e);else sp.push([l.start,e])}return sp};
let loopNow=null;   // the music, ready to play under the video
function sound(){hush();const c=ctx(),t=V.currentTime,n=c.currentTime+.02;for(const l of L)if(l.pcm&&l.end>t)say(l.pcm,n+Math.max(0,l.start-t),Math.max(0,t-l.start));if(mus&&loopNow&&dur-t>.2){const b=loopNow.b||=(()=>{const b=c.createBuffer(1,loopNow.length,R);b.copyToChannel(loopNow,0);return b})(),s=c.createBufferSource(),g=c.createGain(),k=MUSIC.curve(spansOf(L.filter(l=>l.pcm).sort((a,b)=>a.start-b.start)),dur,+$("musv").value).slice(Math.floor(t/MUSIC.STEP));s.buffer=b;s.loop=true;s.connect(g).connect(c.destination);if(k.length>1)g.gain.setValueCurveAtTime(k,n,(k.length-1)*MUSIC.STEP);s.start(n,t%(loopNow.length/R));s.stop(n+dur-t);nodes.push(s)}}
function pause(){unhold(false);V.pause();hush();demo.pause()}
let stopAt=0,live=null,waiting=null;
// Playback never runs over a line that is still being made: it waits there, then carries on by itself.
const due=t=>W&&L.find(l=>!l.pcm&&!l.rec&&l.text&&!fails.has(l.key)&&l.start<=t+.12&&l.end>t);
function hold(l){waiting={start:l.start};V.pause();hush();$("hold").hidden=false;$("holdt").textContent=ready?`Making line ${L.indexOf(l)+1}. It plays as soon as it is ready.`:"Starting the voices. It plays as soon as they are ready.";tick();pump()}
function unhold(play){if(!waiting)return;waiting=null;$("hold").hidden=true;if(play){ctx().resume();V.play().catch(()=>{})}else tick()}
$("holdx").onclick=()=>unhold(false);
$("play").onclick=()=>{if(waiting)return pause();if(V.paused){demo.pause();ctx().resume();if(V.currentTime>dur-.05)V.currentTime=0;const l=due(V.currentTime);if(l)hold(l);else V.play().catch(()=>{})}else pause()};V.onclick=()=>$("play").click();
const run=()=>{tick();if(!V.paused)requestAnimationFrame(run)};
V.addEventListener("playing",()=>{sound();run()});for(const e of["pause","waiting","ended"])V.addEventListener(e,()=>{hush();if(e!=="waiting")stopAt=0;tick()});V.addEventListener("seeked",()=>{if(!V.paused)sound();tick()});
function tick(){if(!file)return;const t=V.currentTime;$("now").textContent=fmt(t);$("len").textContent=fmt(dur);$("ph").style.left=t/dur*100+"%";V.volume=clamp(quiet(t),0,1);$("play").classList.toggle("on",!V.paused||!!waiting);$("play").setAttribute("aria-label",V.paused&&!waiting?"Play":"Pause");$("stampt").textContent=`(${r1(t)})`;
  const l=L.find(l=>t>=l.start&&t<l.end);caption(t,l);if(l!==live){live=l;[...$("rows").children].forEach((r,i)=>r.classList.toggle("live",L[i]===l))}
  if(stopAt&&t>=stopAt)pause();if(!V.paused){const l=due(t);if(l)hold(l)}if(!V.paused){const x=t/dur*$("tk").offsetWidth,s=$("sc");if(x<s.scrollLeft||x>s.scrollLeft+s.clientWidth-30)s.scrollLeft=x-40}}
const seek=t=>{if(waiting)unhold(false);V.currentTime=clamp(t,0,dur-.01);tick()};$("b1").onclick=()=>seek(V.currentTime-.1);$("f1").onclick=()=>seek(V.currentTime+.1);
const scenes=()=>[0,...cuts].map(c=>c?r2(c+(+$("cutd").value||0)):0);$("ps").onclick=()=>seek(scenes().filter(t=>t<V.currentTime-.05).pop()??0);$("ns").onclick=()=>{const t=scenes().find(t=>t>V.currentTime+.05);if(t!==undefined)seek(t)};
addEventListener("keydown",e=>{if(!file||/^(TEXTAREA|INPUT|SELECT|BUTTON|SUMMARY)$/.test(e.target.tagName)||!$("job").hidden||!$("recbox").hidden)return;if(e.code==="Space"){e.preventDefault();$("play").click()}else if(/^Arrow(Left|Right)$/.test(e.key)&&!e.target.classList?.contains("bl")){e.preventDefault();seek(V.currentTime+(e.key==="ArrowLeft"?-1:1)*(e.shiftKey?1:.1))}});

// ---- closed captions ----
const C={on:true,x:.5,y:.9,size:1,burn:false};try{Object.assign(C,JSON.parse(mem("vo:cc")||"{}"))}catch(e){}
let capKey="",capBox=null,capK=1;
function caption(t,l){const g=C.on&&l?.text?CC.timed(l,dur).find(g=>t>=g.s&&t<g.e):null,K=$("cap");K.hidden=!g;if(!g){capKey="";return}
  const bw=V.clientWidth,bh=V.clientHeight,ar=V.videoWidth/V.videoHeight,w=Math.min(bw,bh*ar),h=w/ar,d=Math.min(2,devicePixelRatio||1),k=[g.t,w,h,C.x,C.y,C.size].join();if(k===capKey)return;capKey=k;K.dataset.t=g.t;K.style.width=w+"px";K.style.height=h+"px";K.width=Math.round(w*d);K.height=Math.round(h*d);capK=d;capBox=CC.draw(K.getContext("2d"),K.width,K.height,g.t,C)}
function ccState(){$("cc").setAttribute("aria-pressed",C.on);$("ccon").checked=C.on;$("ccopt").hidden=!C.on;$("burn").checked=C.burn;$("ccsize").value=C.size;for(const [id,y] of [["cctop",.1],["ccmid",.5],["ccbot",.9]])$(id).setAttribute("aria-pressed",C.x===.5&&C.y===y);capKey="";tick()}
// The sample starts without captions. Your own videos start the way you last left them.
const ccStart=own=>{let on=true;try{on=JSON.parse(mem("vo:cc")||"{}").on??true}catch(e){}C.on=own&&on;ccState()};
const ccSet=o=>{Object.assign(C,o);mem("vo:cc",JSON.stringify(C));ccState()};
$("cc").onclick=()=>ccSet({on:!C.on});$("ccon").onchange=()=>ccSet({on:$("ccon").checked});$("burn").onchange=()=>ccSet({burn:$("burn").checked});$("ccsize").onchange=()=>ccSet({size:+$("ccsize").value});$("cctop").onclick=()=>ccSet({x:.5,y:.1});$("ccmid").onclick=()=>ccSet({x:.5,y:.5});$("ccbot").onclick=()=>ccSet({x:.5,y:.9});
{const K=$("cap");let d=null;const at=e=>{const q=K.getBoundingClientRect();return[(e.clientX-q.left)*K.width/q.width,(e.clientY-q.top)*K.height/q.height]},over=([x,y])=>capBox&&x>=capBox.x&&x<=capBox.x+capBox.w&&y>=capBox.y&&y<=capBox.y+capBox.h;
 K.onpointerdown=e=>{const p=at(e);if(over(p)){d=[p[0]-capBox.x-capBox.w/2,p[1]-capBox.y-capBox.h/2,false];K.setPointerCapture(e.pointerId)}};K.onpointermove=e=>{const p=at(e);K.style.cursor=d||over(p)?"move":"pointer";if(!d)return;d[2]=true;let x=clamp((p[0]-d[0])/K.width,0,1),y=clamp((p[1]-d[1])/K.height,0,1);if(Math.abs(x-.5)<.03)x=.5;Object.assign(C,{x:r2(x),y:r2(y)});capKey="";tick()};
 K.onpointerup=()=>{const was=d;d=null;if(was?.[2])ccSet({});else if(!was)$("play").click()};K.onpointercancel=()=>{d=null}}

// ---- draw ----
function paint(){const h=$("hl"),k=[];let p=0;for(const m of[...text.matchAll(MARK),...text.matchAll(TAG)].sort((a,b)=>a.index-b.index)){if(m.index<p)continue;k.push(text.slice(p,m.index),el("mark",{textContent:m[0],className:m[0][0]==="{"?"tn":""}));p=m.index+m[0].length}h.replaceChildren(...k,text.slice(p)+"\n ");h.scrollTop=S.scrollTop}
function draw(){if(!file)return;paint();const foc=document.activeElement?.id;live=null;
  $("tk").style.width=$("zoom").value*100+"%";const px=($("tk").offsetWidth||600)/dur,step=[.5,1,2,5,10,30,60,120].find(s=>s*px>54)||300;
  $("ru").replaceChildren(...Array.from({length:Math.ceil(dur/step)},(_,i)=>{const e=el("i",{textContent:step<1?(i*step).toFixed(1):fmt(i*step).replace(/\.0$/,"")});e.style.left=i*step*px+"px";return e}));
  $("bs").replaceChildren(...cuts.map(c=>{const e=el("div",{className:"cut",title:"Scene change at "+fmt(c)});e.style.left=c*px+"px";return e}),...L.map((l,i)=>{const b=el("div",{className:`bl ${l.pcm?"":"wait"} ${i===sel?"on":""} ${l.bad?"bad":""}`,textContent:l.text||"My voice",tabIndex:0,id:"bl-"+i});b.setAttribute("role","slider");b.setAttribute("aria-label",`Line ${i+1}. Arrow keys move it.`);b.setAttribute("aria-valuenow",l.start);b.setAttribute("aria-valuetext",fmt(l.start));b.style.left=l.start*px+"px";b.style.width=Math.max(14,l.dur*px-2)+"px";drag(b,l,i,px);return b}));
  $("rows").replaceChildren(...L.map(row));$("rowsh").hidden=!L.length;$("undo").disabled=!past.length;$("ns").disabled=$("ps").disabled=!cuts.length;
  if(foc&&foc!==document.activeElement?.id)$(foc)?.focus({preventScroll:true});tick()}
function row(l,i){const on=i===sel,r=el("div",{className:`row ${on?"on":""} ${l.bad?"bad":""}`});
  const play=btn(l.start<60?l.start.toFixed(1)+" s":fmt(l.start),()=>{sel=i;pause();seek(l.start);draw();if(l.pcm){ctx().resume();V.play().then(()=>{stopAt=l.end+.3}).catch(()=>{})}},{className:"t",id:"rt-"+i,title:"Play this line"});
  const body=el("button",{type:"button",className:"tx",id:"rx-"+i},el("span",{textContent:l.text||"My voice"}),el("small",{textContent:l.bad||(l.rec?`Your voice, ${l.dur.toFixed(1)} s`:l.pcm?`${l.v||voice}, ${l.dur.toFixed(1)} s`:busy?.key===l.key&&ready?"Being made now":ready?"Waiting its turn":STUDIO?"Needs the Studio voices or a recording":"Needs the Light voices or a recording")}));body.onclick=()=>{sel=on?-1:i;seek(l.start);draw()};
  r.append(play,body);
  if(on){const pick=(id,name,opts,val,fn)=>{const s=el("select",{id},...opts.map(([v,t])=>el("option",{value:v,textContent:t,selected:v===val})));s.setAttribute("aria-label",name);s.onchange=()=>fn(s.value);return s},sc=scenes(),a=sc.filter(t=>t<l.start-.01).pop(),b=sc.find(t=>t>l.start+.01),x=el("div",{className:"rx"});
    x.append(btn("Earlier",()=>shift(l,l.start-.1),{id:"ea-"+i,title:"0.1 s earlier"}),btn("Later",()=>shift(l,l.start+.1),{id:"la-"+i,title:"0.1 s later"}));if(cuts.length)x.append(btn("To previous scene",()=>{shift(l,a);seek(a)},{disabled:a===undefined,id:"sp-"+i}),btn("To next scene",()=>{shift(l,b);seek(b)},{disabled:b===undefined,id:"sn-"+i}));
    if(l.rec)x.append(btn("Record again",()=>record(l)),btn("Use the AI voice",()=>edit([[l,{rec:""}]]),{disabled:!l.text}));else x.append(pick("vo-"+i,"Voice for this line",[["",`Voice: ${voice}`],...VOICES.filter(v=>v[0]!==voice).map(v=>[v[0],v[0]])],l.v,v=>edit([[l,{v}]])),pick("sd-"+i,"Speed",[["0.9","Slow"],["1","Normal speed"],["1.1","Fast"],["1.2","Faster"]],String(l.sp),v=>edit([[l,{sp:+v}]])),...(STUDIO?[pick("tn-"+i,"Tone for this line",[["",tone?`Tone: ${TONES[tone].label}`:"No tone"],...(tone?[["plain","No tone"]]:[]),...Object.entries(TONES).filter(([,t])=>!t.word).map(([k,t])=>[k,t.label])],l.tn,v=>edit([[l,{tn:v}]]))]:[]),...(STUDIO?[btn("Another take",()=>edit([[l,{tk:l.tk+1}]]),{id:"tk-"+i,title:"Say this line again, a little differently"})]:[]),btn("Record it myself",()=>record(l),{id:"me-"+i}));
    x.append(btn("Delete",()=>{const e=L[i+1]?.a??text.length;sel=-1;setText((text.slice(0,l.a)+text.slice(e)).trim())},{id:"de-"+i}));r.append(x)}
  if(l.bad&&l.pcm){const x=el("div",{className:"rx"}),room=(l.next?.start<l.end?l.next.start:dur)-l.start-.05,f=[1.1,1.2].find(f=>f>l.sp&&l.dur*l.sp/f<=room);if(f&&!l.rec)x.append(btn("Speak faster",()=>edit([[l,{sp:f}]])));if(l.next&&l.end>l.next.start)x.append(btn("Start the next line later",()=>shift(l.next,l.end+.2)));if(x.children.length)r.append(x)}
  return r}
function drag(b,l,i,px){let x0=0,on=false,to=null;b.onpointerdown=e=>{e.stopPropagation();x0=e.clientX;on=true;to=null;b.setPointerCapture(e.pointerId)};
  b.onpointermove=e=>{if(!on||Math.abs(e.clientX-x0)<4&&to===null)return;let t=l.start+(e.clientX-x0)/$("tk").getBoundingClientRect().width*dur;for(const s of[V.currentTime,...scenes().slice(1)])if(Math.abs(s-t)*px<7){t=s;break}to=r2(clamp(t,0,dur-.1));b.style.left=to*px+"px";$("now").textContent=fmt(to)};
  b.onpointerup=()=>{if(!on)return;on=false;sel=i;if(to!==null){shift(l,to);seek(to)}else{seek(l.start);draw();$("rx-"+i)?.scrollIntoView({block:"nearest"})}};b.onpointercancel=()=>{on=false;draw()};b.onclick=e=>e.stopPropagation();
  b.onkeydown=e=>{const k={ArrowLeft:-1,ArrowRight:1}[e.key];if(!k)return;e.preventDefault();sel=i;shift(l,l.start+k*(e.shiftKey?1:.1))}}
$("tk").onclick=e=>seek((e.clientX-$("tk").getBoundingClientRect().left)/$("tk").getBoundingClientRect().width*dur);$("zoom").oninput=()=>{draw();$("sc").scrollLeft=V.currentTime/dur*$("tk").offsetWidth-$("sc").clientWidth/2};
const levels=()=>{$("duckv").textContent=$("duck").value+"%";$("origv").textContent=$("orig").value+"%"};$("duck").oninput=$("orig").oninput=()=>{levels();tick()};$("duck").onchange=$("orig").onchange=$("cutd").onchange=()=>changed();let ro=0;new ResizeObserver(()=>{cancelAnimationFrame(ro);ro=requestAnimationFrame(draw)}).observe($("sc"));

// ---- your own voice: talk while the video plays silently, so the timing comes from you ----
let take=null,recLine=null;const tell=(t,s)=>{$("rt").textContent=t;$("rs").textContent=s};
if(STUDIO)$("rec").textContent="Record or clone my voice";$("rec").onclick=()=>STUDIO?$("whose").showModal():record(null);
$("wrec").onclick=()=>{$("whose").close();record(null)};$("wclone").onclick=()=>{$("whose").close();openClone()};
for(const b of document.querySelectorAll("[data-shut]"))b.onclick=()=>b.closest("dialog").close();
// Cloning: a clip, a tick, then the voice.
let clip=null,which="",tape=null,making=false;
const cloneState=()=>{$("cgo").disabled=making||!clip||!$("cok").checked};
function openClone(){pause();clip=null;$("cgot").textContent=$("cmsg").textContent="";$("cplay").hidden=true;$("cok").checked=false;$("cname").value="";if(!ready)$("cmsg").textContent="Get the Studio voices first. Cloning uses them.";cloneState();$("clone").showModal()}
const gotClip=(k,b,t)=>{clip=b;$("cgot").textContent=t;URL.revokeObjectURL($("cplay").src);$("cplay").src=URL.createObjectURL(b);$("cplay").hidden=false;$("cmsg").textContent="";cloneState()};
$("cfile").onclick=()=>{which="c";$("cin").click()};$("cin").onchange=e=>{const f=e.target.files[0];e.target.value="";if(f)gotClip(which,f,f.name.slice(0,40))};$("cok").onchange=cloneState;
async function tapeIt(k,b,label){if(tape){tape.stop();return}let st;try{st=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:false,noiseSuppression:true,autoGainControl:true}})}catch(e){$("cmsg").textContent="The microphone isn't available. Allow it, or upload a clip.";return}
  const bits=[],mr=tape=new MediaRecorder(st),t0=performance.now(),iv=setInterval(()=>{const s=(performance.now()-t0)/1000;b.textContent=`Stop (${s.toFixed(0)} s)`;if(s>=60)mr.state==="recording"&&mr.stop()},200);b.textContent="Stop (0 s)";mr.ondataavailable=e=>e.data.size&&bits.push(e.data);
  mr.onstop=()=>{clearInterval(iv);st.getTracks().forEach(t=>t.stop());tape=null;b.textContent=label;if($("clone").open)gotClip(k,new Blob(bits,{type:mr.mimeType}),"Recorded")};mr.start()}
$("crec").onclick=()=>tapeIt("c",$("crec"),"Record again");$("clone").onclose=()=>{tape?.stop();$("cplay").pause()};
$("cgo").onclick=async()=>{const m=$("cmsg"),n=($("cname").value.trim()||"My voice").replace(/\s+/g," ");if(!/^[A-Za-z][A-Za-z0-9 ]{0,19}$/.test(n))return void(m.textContent="Use letters and numbers for the name, starting with a letter.");if(VOICES.some(v=>v[0].toLowerCase()===n.toLowerCase())||SPEED[n.toLowerCase()]||TONES[n.toLowerCase()]||/^(me|take) ?\d+$|^plain$/i.test(n))return void(m.textContent="That name is taken. Choose another one.");
  if(!ready)return void(m.textContent="Get the Studio voices first. Cloning uses them.");making=true;cloneState();try{const v=await CLONE.make(W,clip,t=>{m.textContent=t});MINE.push({n,emb:v.emb});VOICE_REV[n]=markOf(v.emb);keepMine();Studio.mine[n]=v;VOICES.push([n,"your voice"]);voice=n;mem("vo:voice",n);grid();$("clone").close();if(file)changed();hearVoice(n).catch(()=>{})}
  catch(e){m.textContent=e.message;}making=false;cloneState()};
async function record(l){if(take)return;recLine=l;pause();ctx().resume();const t0=l?l.start:r2(V.currentTime);let st=null;$("recbox").hidden=false;$("rstop").disabled=true;$("rtext").textContent=l?.text||"";$("rtext").hidden=!l?.text;$("rcancel").textContent="Cancel";tell("Allow the microphone","Your recording stays on this device.");
  const T=take={stop:false},close=()=>{st?.getTracks().forEach(t=>t.stop());V.pause();V.muted=false;if(take===T)take=null};
  $("rcancel").onclick=()=>{T.stop=true;if(T.mr?.state==="recording")T.mr.stop();$("recbox").hidden=true;close()};
  try{if(!navigator.mediaDevices?.getUserMedia)throw 0;st=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:false,noiseSuppression:true,autoGainControl:false}})}catch(e){if(!T.stop){take=null;tell("The microphone isn't available here","Open this page in your browser and allow the microphone. Or record with your phone's voice recorder and choose that file here.");$("rcancel").textContent="Close"}return}
  if(T.stop){st.getTracks().forEach(t=>t.stop());return}
  V.muted=true;V.currentTime=t0;for(let i=3;i;i--){tell(String(i),"Get ready. The video plays silently while you talk.");await new Promise(r=>setTimeout(r,700));if(T.stop)return}
  const bits=[],mr=T.mr=new MediaRecorder(st);mr.ondataavailable=e=>e.data.size&&bits.push(e.data);const over=new Promise(r=>mr.onstop=r);mr.start();const at=performance.now();V.play().catch(()=>{});$("rstop").disabled=false;$("rstop").focus();$("rstop").onclick=()=>mr.state==="recording"&&mr.stop();
  const lim=Math.max(1,dur-t0);while(mr.state==="recording"){const t=(performance.now()-at)/1000;tell(`Recording ${t.toFixed(1)} s`,"Talk now. Press Stop when you are done.");if(t>=lim){mr.stop();break}await new Promise(r=>setTimeout(r,100))}
  await over;if(T.stop)return;$("rstop").disabled=true;st.getTracks().forEach(t=>t.stop());V.pause();await store(l,new Blob(bits,{type:mr.mimeType}),t0,true,T);close();$("rcancel").textContent="Close"}
// Trim the silence, finish the sound and put it in the script. The silence before the first word is part of the timing.
async function store(l,blob,t0,lead,T={}){tell("Cleaning up your recording","");try{const b=await ctx().decodeAudioData(await blob.arrayBuffer()),a=b.getChannelData(0),sr=b.sampleRate,w=Math.round(sr*.02),E=[];for(let i=0;i+w<=a.length;i+=w){let s=0;for(let j=0;j<w;j++)s+=a[i+j]**2;E.push(Math.sqrt(s/w))}
    const top=[...E].sort((x,y)=>y-x)[Math.floor(E.length*.03)]||0;if(top<.0025)throw new Error("quiet");const th=Math.max(top*.08,.0015);let i=E.findIndex(e=>e>th),j=E.length-1;while(j>i&&E[j]<th)j--;i=Math.max(0,i-5);j=Math.min(E.length,j+11);
    const c=a.slice(i*w,j*w),f=Math.min(c.length>>1,Math.round(sr*.02));for(let k=0;k<f;k++){c[k]*=k/f;c[c.length-1-k]*=k/f}
    const p=await polish(c,sr,false);if(T.stop)return;let n=1;while(recs.has("me "+n)||L.some(o=>o.rec==="me "+n))n++;const id="me "+n,t=r2(t0+(lead?i*w/sr:0));recs.set(id,p);await box("put",slot()+":"+id,p);$("recbox").hidden=true;V.pause();
    if(l)edit([[l,{rec:id,rel:false,t}]]);else{const q=L.find(o=>o.start>t),s=`(${t}, ${id})`;setText(q?text.slice(0,q.a)+s+"\n"+text.slice(q.a):(text.trim()?text.trimEnd()+"\n":"")+s)}sel=L.findIndex(o=>o.rec===id);seek(t);draw()}
  catch(e){e.message==="quiet"?tell("Nothing was heard","Check the microphone, move closer, and try again."):tell("That recording didn't work","Please try again, or use another file.")}}
$("raf").onclick=()=>$("afile").click();$("afile").onchange=async e=>{const f=e.target.files[0];e.target.value="";if(!f)return;if(take){take.stop=true;if(take.mr?.state==="recording")take.mr.stop();take=null}V.muted=false;$("rcancel").textContent="Close";$("rcancel").onclick=()=>{$("recbox").hidden=true};await store(recLine,f,recLine?recLine.start:r2(V.currentTime),false)};

function wavHead(n){const w=new ArrayBuffer(44+n*2),d=new DataView(w),s=(o,t)=>[...t].forEach((c,i)=>d.setUint8(o+i,c.charCodeAt(0)));s(0,"RIFF");d.setUint32(4,36+n*2,true);s(8,"WAVEfmt ");d.setUint32(16,16,true);d.setUint16(20,1,true);d.setUint16(22,1,true);d.setUint32(24,R,true);d.setUint32(28,R*2,true);d.setUint16(32,2,true);d.setUint16(34,16,true);s(36,"data");d.setUint32(40,n*2,true);return w}

// ---- save ----
addEventListener("keydown",e=>{if(e.key==="Escape"){if(!$("recbox").hidden)$("rcancel").click();else if(!$("job").hidden)$("jclose").click()}});
let M=null;$("clean").checked=mem("vo:clean")!=="0";$("clean").onchange=()=>mem("vo:clean",$("clean").checked?"1":"0");
$("save").onclick=async()=>{pause();changed();const clean=$("clean").checked,J=$("job");J.hidden=false;$("jv").hidden=$("jsave").hidden=$("jsub").hidden=true;$("jp").hidden=false;$("jp").removeAttribute("value");$("jl").replaceChildren();$("jclose").textContent="Cancel";const head=(a,b)=>{$("jt").textContent=a;$("js").textContent=b},fail=m=>{head("The video was not saved",m);$("jp").hidden=true;$("jclose").textContent="Close"},sleep=t=>new Promise(r=>setTimeout(r,t));
  const u=()=>L.filter(l=>l.start<dur);if(file.size>1.5e9)return fail("This version handles videos up to 1.5 GB.");if(u().some(l=>l.rec&&!l.pcm))return fail("One of your recordings is missing. Record that line again.");
  if(!ready&&u().some(l=>!l.pcm)){await sleep(500);if(u().some(l=>!l.pcm))return fail(W?"The voices are still loading. Try again in a moment.":"Get the voices first, or record those lines yourself.")}
  const all=u().length;while(u().some(l=>!l.pcm)){if(u().some(l=>fails.has(l.key)))return fail("One line could not be spoken. It is marked in the list.");head("Making the voices",`${u().filter(l=>l.pcm).length} of ${all} lines ready`);await sleep(200);if(J.hidden)return}
  head("Putting it together","The file is copied as it is, so it keeps its full quality.");const use=u().sort((a,b)=>a.start-b.start),sp=[];let w=null,loop=null;if(mus){try{loop=await musicLoop()}catch(e){}if(!loop)return fail("The music could not be opened. Choose another track, or No music.")}
  if(use.length||loop){const n=Math.ceil(dur*R);w=wavHead(n);
    const q=new Int16Array(w,44);for(const l of use){const o=Math.round(l.start*R),p=l.pcm;for(let i=0;i<p.length&&o+i<n;i++)q[o+i]=clamp(q[o+i]+p[i]*32767,-32440,32440);const e=Math.min(dur,l.end),z=sp.at(-1);if(z&&l.start-z[1]<.7)z[1]=Math.max(z[1],e);else sp.push([l.start,e])}if(loop)MUSIC.under(q,loop,MUSIC.curve(sp,dur,+$("musv").value),R)}
  const segs=C.on?use.filter(l=>l.text).flatMap(l=>CC.timed(l,l.next?Math.min(dur,l.next.start):dur)):[];let pic=null,sorry=false;
  if(C.burn&&segs.length){head("Adding the captions to the video","The video has to be made again for this, so it takes longer.");const shut=()=>J.hidden;try{pic=await CC.burn(file,segs,C,p=>{$("jp").value=p;if(shut())CC.stop?.()})}catch(e){sorry=true;window.BURNERR=String(e?.message||e)}if(shut())return;$("jp").removeAttribute("value");head("Putting it together",pic?"Adding the sound.":"The file is copied as it is.")}
  M?.terminate();M=new Worker("mix.js");M.onerror=e=>fail(e.message||"Something went wrong.");
  M.onmessage=({data:m})=>{if(m.type==="progress"){if(m.v>0)$("jp").value=m.v}else if(m.type==="error")fail(m.m);else{const base=file.name.replace(/\.[^.]*$/,"").replace(/[^\p{L}\p{N} ._-]/gu,"")||"video";result={blob:m.blob,base,name:`${base} ${use.length?"narrated":loop?"with music":"clean"}.${m.ext}`,had:m.had,left:m.left};window.RESULT=result;head("Your video is ready",`${result.name}, ${(m.blob.size/1e6).toFixed(1)} MB. Watch it, then save it.`);
      const li=t=>el("li",{textContent:t});if(pic)$("jl").append(li("Captions are in the video"));const gone=m.had.filter(h=>!m.left.includes(h)),warn=t=>el("li",{textContent:t,className:"no"});if(clean)$("jl").append(...gone.map(h=>li(h+" removed")),...(m.left.length?[warn("Could not remove: "+m.left.join(", "))]:gone.length?[]:[li("No hidden details were found")]));else if(m.had.length)$("jl").append(warn("Still in the file: "+m.had.join(", ")));
      if(sorry)$("jl").append(warn("This browser could not add the captions to the video. Save them as a file instead."));
      if(segs.length){const T=t=>new Date(Math.round(t*1000)).toISOString().slice(11,23).replace(".",",");result.srt=segs.map((g,i)=>`${i+1}\n${T(g.s)} --> ${T(g.e)}\n${g.t}\n`).join("\n");$("jsub").hidden=false}
      $("jp").hidden=true;$("jv").src=URL.createObjectURL(m.blob);$("jv").hidden=$("jsave").hidden=false;$("jclose").textContent="Close";$("jsave").focus();M.terminate();M=null}};
  M.postMessage({file,wav:w,duck:$("duck").value/100,level:$("orig").value/100,spans:sp,dur,clean,pic},w?[w]:[])};
$("jclose").onclick=()=>{$("job").hidden=true;CC.stop?.();$("jv").pause();if($("jv").src)URL.revokeObjectURL($("jv").src);$("jv").removeAttribute("src");M?.terminate();M=null};
async function give(name,data){try{const d=window.claude?.use&&await window.claude.use("downloads");if(d){await d.save({filename:name,data});return}}catch(e){$("js").textContent="The save was cancelled or refused. You can try again.";return}const a=el("a",{href:URL.createObjectURL(data),download:name});document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),60000)}
$("jsave").onclick=()=>give(result.name,result.blob);$("jsub").onclick=()=>give(result.base+" subtitles.srt",new Blob([result.srt],{type:"text/plain"}));
// ---- text to speech ----
const X=$("say"),A=$("tplay");let made=null,takes=1,job9=0;X.value=mem("vo:tts")||"";
const count=(n,w)=>`${n} ${w}${n===1?"":"s"}`;
// What would be made now. When it differs from what is being made, or was made, the button says so.
let jobSpec="";const spec=()=>[...paras().map(p=>p.who+":"+spoken(p.t,p.who)),$("tspeed").value,voice,tone].join("|");
const draftState=()=>{const n=PLAIN(X.value).trim().length,s=n/15;$("tlen").textContent=n?`${n.toLocaleString("en")} character${n===1?"":"s"}, about ${s<60?count(Math.max(1,Math.round(s)),"second"):count(Math.round(s/60),"minute")} of speech`:"";const now=spec(),stale=job9>0&&now!==jobSpec,same=!!made&&now===made.spec;$("make").hidden=job9>0&&!stale;$("make").disabled=!n||!ready||job9>0&&!stale;$("make").textContent=!ready?W?"Getting the voices ready":"Get the voices first":stale?"Start again with your changes":same&&n?"Make another version":"Make speech";
  if(made)$("tinfo").textContent=made.info+(same?"":". Made before your changes")};
X.oninput=()=>{mem("vo:tts",X.value);draftState();ahead()};$("tspeed").onchange=()=>ahead();// Start new: a second click confirms. In Text to speech that includes the fixed words. Voices and cloned voices are kept.
const twice=(id,ask,fn,need)=>{let k=0;const b=$(id),t=b.textContent;b.onclick=()=>{if(k||!need()){clearTimeout(k);k=0;b.textContent=t;return fn()}b.textContent=ask;k=setTimeout(()=>{k=0;b.textContent=t},5000)}};
const noTone=()=>{tone="";mem("vo:tone","");document.querySelectorAll(".alltone").forEach(x=>x.value="")};
twice("tclear","Clear everything?",()=>{halt();A.pause();made=gone=null;$("tout").hidden=$("tgone").hidden=true;$("tmsg").textContent="";X.value="";$("tspeed").value="1";noTone();pickMusic("");$("topenm").hidden=true;if(Object.keys(FIXES).length){FIXES={};keepFixes();showFixes();if(file)changed()}X.oninput();tidy();X.focus()},()=>!!(X.value.trim()||made||mus||Object.keys(FIXES).length));
twice("nclear","Clear the script and close the video?",()=>{pause();scan++;if(file){forget(slot()+":");try{localStorage.removeItem(slot())}catch(e){}}if(result)result=null;text=S.value="";L=[];cuts=[];past=[];sel=-1;recs.clear();fails.clear();file=null;if(V.src)URL.revokeObjectURL(V.src);V.onerror=null;V.removeAttribute("src");V.load();$("rows").replaceChildren();$("rowsh").hidden=true;$("ed").hidden=true;$("drop").hidden=false;$("other").hidden=true;$("cap").hidden=true;$("vready").textContent="";noTone();pickMusic("");$("sopenm").hidden=true;bar();pump();scrollTo(0,0)},()=>!!(text.trim()||mus));
const ask=(text,speed,take,who=voice,mood="",live=()=>true)=>new Promise((ok,no)=>{const go=()=>{if(!ready||!live())return no(new Error("stopped"));if(busy)return setTimeout(go,60);busy={id:++jobs,tts:ok,no};W.postMessage({type:"speak",id:busy.id,text,voice:who,speed,take,tone:mood})};go()});
// Light voices: a few sentences at a time. A finished piece is kept, so after a small change only that piece is made again.
const PIECES=new Map(),DONE=new Set(),TAKE=new Map(),pkey=(t,speed,who)=>{const k=[t,speed,who].join("|");return k+"|"+(TAKE.get(k)||1)};
const piece=(t,speed,who,live)=>{const k=pkey(t,speed,who);let p=PIECES.get(k);PIECES.delete(k);if(!p)p=ask(t,speed,TAKE.get([t,speed,who].join("|"))||1,who,"",live).then(a=>{DONE.add(k);return a},e=>{PIECES.delete(k);throw e});PIECES.set(k,p);if(PIECES.size>60){const o=PIECES.keys().next().value;PIECES.delete(o);DONE.delete(o)}return p};
// A paragraph that starts with the name of a voice and a colon is spoken by that voice.
const VTAG=/^((?:\s*\[[\d.]+\]\s*)*)\s*([A-Za-z][A-Za-z0-9 ]{0,19}?)\s*:\s*(?=\S)/,named=t=>{const m=VTAG.exec(t),v=m&&VOICES.find(v=>v[0].toLowerCase()===m[2].toLowerCase());return v?{t:m[1]+t.slice(m[0].length),who:v[0]}:{t,who:voice}};
const paras=()=>X.value.replace(MARK,(m,p,a,b)=>p?` [${((+a||0)*60+parseFloat(b.replace(",",".")))}] `:m).split(/\n+/).map(t=>t.trim()).filter(Boolean).map(named);
function cutUp(){const out=[];for(const{t,who}of paras()){let c="";const add=last=>{if(c.trim())out.push([ended(spoken(PLAIN(c.trim()),who)),last?.5:.3,who]);c=""};
  for(const q of t.match(/[^.!?\u2026]+(?:[.!?\u2026]+["')\u201d]*(?=\s|$)\s*|[.!?\u2026]+|$)/g)||[t]){if(/\s$/.test(c)&&(c.length>(out.length>2?90:45)&&!/\b(?:Mr|Mrs|Ms|Dr|St|vs|No|e\.g|i\.e)\.\s+$/.test(c)||c.length+q.length>300))add();c+=q}add(true)}return out}
// While you pause typing, the first pieces are made already, so Make speech has little left to do.
let early=0,earlyNo=0;function ahead(){clearTimeout(early);if(STUDIO||view!=="speech"||!ready)return;const no=++earlyNo;early=setTimeout(async()=>{const speed=+$("tspeed").value,n0=0;let n=n0;for(const[t,,who]of cutUp()){if(n>500||no!==earlyNo||job9||document.hidden)return;n+=t.length;try{await piece(t,speed,who,()=>no===earlyNo||job9>0)}catch(e){return}}},1200)}
// Whole paragraphs are spoken in one go by the Studio voices, which flows better than sentence by sentence.
$("make").onclick=async()=>{if(job9){if(spec()===jobSpec)return;halt();await new Promise(r=>setTimeout(r))}const parts=STUDIO?paras().map(p=>[ended(spoken(p.t,p.who)),.5,p.who]):cutUp(),my=job9=Date.now(),speed=+$("tspeed").value,cast=[...new Set(parts.map(p=>p[2]))],what=jobSpec=spec();takes=made&&what===made.spec?takes+1:1;const take=takes;
  // The same words again: every part is spoken anew. Changed words: only the changed parts are.
  if(!STUDIO&&take>1)for(const[t,,who]of parts){const k=[t,speed,who].join("|");TAKE.set(k,(TAKE.get(k)||1)+1)}const todo=STUDIO?parts.length:parts.filter(([t,,who])=>!DONE.has(pkey(t,speed,who))).length,upd=todo<parts.length&&!!made;let nth=0;A.pause();pause();$("tout").hidden=$("tgone").hidden=true;gone=null;$("tprog").hidden=false;$("tprog").classList.add("on");$("tbar").value=0;liveNew(parts);$("tstop").hidden=false;draftState();const bits=[];
  try{for(let i=0;i<parts.length;i++){const[t,gap,who]=parts[i];if(STUDIO||!DONE.has(pkey(t,speed,who)))nth++;$("tmsg").textContent=todo>1?`${upd?"Updating":"Creating"} part ${Math.max(1,nth)} of ${todo}`:upd?"Updating your speech":"Creating your speech";const t0=performance.now(),a=STUDIO?await ask(t,speed,take,who,tone,()=>job9===my):await piece(t,speed,who,()=>job9===my);if(job9!==my)return;bits.push(a);liveAdd(a,gap,t,performance.now()-t0);if(i<parts.length-1)bits.push(new Float32Array(Math.round(SR*gap)));$("tbar").value=todo?Math.min(1,nth/todo):1;}
    // Every paragraph gets the same loudness, so one voice or tone isn't quieter than the next. A whisper stays a little softer.
    if(STUDIO&&parts.length>1)for(let i=0;i<parts.length;i++){const a=bits[i*2];if(a.length<SR*.3)continue;const l=await loud(a);if(l>-60){const q=10**(Math.max(-12,Math.min(12,-20-(/\{\s*whisper/i.test(parts[i][0])||tone==="whisper"?4:0)-l))/20);bits[i*2]=a.map(v=>v*q)}}
    let n=0;for(const b of bits)n+=b.length;if(n<100)throw new Error("empty");const all=new Float32Array(n);n=0;for(const b of bits){all.set(b,n);n+=b.length}const p=await polish(all,SR);if(job9!==my)return;const by=cast.length>2?cast.length+" voices":cast.join(" and ");
    const name=(PLAIN(X.value).trim().split(/\s+/).slice(0,5).join(" ").replace(/[^\p{L}\p{N} _-]/gu,"").trim()||"speech")+" - "+by;const v16=new Int16Array(p.length);for(let i=0;i<p.length;i++)v16[i]=clamp(p[i],-.99,.99)*32767;made={voice:v16,by,name,mp3:null,spec:what,info:""};await withMusic(made);if(job9!==my)return;$("tout").hidden=false;$("tmsg").textContent="";liveDone()}
  catch(e){if(job9===my){$("tmsg").textContent=e.message==="empty"?"There is nothing to say in that text.":"That text could not be spoken. Try again, or change the words."}}
  finally{if(job9===my){job9=0;tidy()}}};
const tidy=()=>{$("tprog").classList.toggle("on",!!job9);if(!job9)$("tlive").hidden=true;$("tprog").hidden=!$("tmsg").textContent;$("tbar").hidden=!job9;$("tstop").hidden=true;draftState()};new MutationObserver(()=>{$("tbar").hidden=!job9}).observe($("tprog"),{attributes:true});
// Stop also stops the voice that is being made, so the next one starts at once.
const halt=()=>{job9=0;liveOff();if(busy?.tts&&W?.cancel){const j=busy;busy=null;W.cancel(j.id);j.no(new Error("stopped"));if(file)pump()}};
$("tstop").onclick=()=>{halt();$("tmsg").textContent="";tidy()};
let gone=null;$("tdel").onclick=()=>{liveOff();A.pause();gone=made;made=null;$("tout").hidden=true;$("tgone").hidden=false};
$("tundo").onclick=()=>{made=gone;gone=null;$("tgone").hidden=true;$("tout").hidden=!made};
// The finished speech, with or without music. The voice is kept apart, so another track needs no new speech.
let mixNo=0;async function withMusic(m){const no=++mixNo,p=m.voice;let out=p;const b=await musicLoop();if(no!==mixNo)return;if(b){const lead=Math.round(1.2*R),n=p.length+lead+Math.round(2.6*R);out=new Int16Array(n);out.set(p,lead);MUSIC.under(out,b,MUSIC.curve([[1.2,1.2+p.length/R]],n/R,+$("musv").value),R)}
  const w=wavHead(out.length),q=new Int16Array(w,44);q.set(out);m.wav=new Blob([w],{type:"audio/wav"});m.mp3=null;m.info=`${m.by}, ${fmt(out.length/R)}${b?", with music":""}`;if(A.src)URL.revokeObjectURL(A.src);A.src=URL.createObjectURL(m.wav);draftState()}
$("twav").onclick=()=>give(made.name+".wav",made.wav);
const mp3=async(m,b)=>{const label=b.textContent,wav=m.wav;if(!m.mp3){b.disabled=true;b.textContent="Making the MP3";try{const w=new Worker("mix.js"),buf=await wav.arrayBuffer();try{const x=await new Promise((ok,no)=>{w.onerror=()=>no(new Error("worker"));w.onmessage=({data:d})=>d.type==="done"?ok(d.blob):d.type==="error"&&no(new Error(d.m));w.postMessage({mp3:buf},[buf])});if(m.wav===wav)m.mp3=x}finally{w.terminate()}}catch(e){$("tmsg").textContent="The MP3 could not be made. Download the WAV instead.";$("tprog").hidden=false}b.disabled=false;b.textContent=label}return m.mp3};
$("tmp3").onclick=async()=>{const m=made,d=await mp3(m,$("tmp3"));if(d){window.MP3=d;give(m.name+".mp3",d)}};
// Share: hands the MP3 to the phone's own share sheet. The app you pick there gets it, nobody else.
const asFile=(n,d)=>new File([d],n+".mp3",{type:"audio/mpeg"});try{$("tshare").hidden=!PHONE||!navigator.canShare?.({files:[asFile("a",new Blob(["a"]))]})}catch(e){}
$("tshare").onclick=async()=>{const m=made,b=$("tshare"),d=await mp3(m,b);b.textContent="Share";if(d)try{await navigator.share({files:[asFile(m.name,d)]})}catch(e){if(e.name==="NotAllowedError")b.textContent="Ready. Tap to share"}};   // making a long MP3 can outlast the first tap
A.onplay=()=>{pause();liveOff()};
// A voice, a speed or a fixed word changed: the button follows.
for(const e of["click","change","input"])$("t-speech").addEventListener(e,()=>setTimeout(draftState));
// ---- phone: our own player. In the browser's player, scrolling with a finger on the timeline throws you back to the start. ----
if(PHONE){A.controls=false;A.hidden=true;$("pl").hidden=false;const B=$("pls"),I=B.querySelector("i"),mmss=s=>Math.floor(s/60)+":"+String(Math.floor(s%60)).padStart(2,"0");let drag=null;   // drag: where the finger is, once it is clear that it moves sideways
  const draw=()=>{const d=A.duration||0,t=drag?.on?drag.to*d:A.currentTime;I.style.width=(d?Math.min(1,t/d)*100:0)+"%";$("pln").textContent=mmss(t);$("plt").textContent=mmss(d);B.setAttribute("aria-valuemax",Math.round(d));B.setAttribute("aria-valuenow",Math.round(t));B.setAttribute("aria-valuetext",mmss(t));$("plb").setAttribute("aria-label",A.paused?"Play":"Pause");$("plb").querySelector("path").setAttribute("d",A.paused?"M7 4v16l13-8z":"M6 4h4.5v16H6zM13.5 4H18v16h-4.5z")};
  for(const e of["timeupdate","play","pause","ended","loadedmetadata","durationchange","seeked","emptied"])A.addEventListener(e,draw);draw();
  $("plb").onclick=()=>A.paused?A.play().catch(()=>{}):A.pause();const at=e=>{const r=B.getBoundingClientRect();return clamp((e.clientX-r.left)/r.width,0,1)};
  B.onpointerdown=e=>{drag={x:e.clientX,on:false,to:at(e)}};B.onpointermove=e=>{if(!drag)return;if(!drag.on&&Math.abs(e.clientX-drag.x)>8){drag.on=true;B.setPointerCapture(e.pointerId)}if(drag.on){drag.to=at(e);draw()}};
  B.onpointerup=e=>{if(drag&&A.duration)A.currentTime=at(e)*A.duration;drag=null;draw()};B.onpointercancel=()=>{drag=null;draw()};B.onpointerleave=()=>{if(drag&&!drag.on)drag=null};   // the page scrolls: nothing changes
  B.onkeydown=e=>{const k={ArrowLeft:-5,ArrowDown:-5,ArrowRight:5,ArrowUp:5}[e.key];if(k){e.preventDefault();A.currentTime=clamp(A.currentTime+k,0,A.duration||0)}}}
// ---- phone: listen while the rest is still being made. Never starts by itself. ----
let LV=null,rate9=+mem("vo:rate")||0;   // rate9: seconds of speech this phone makes in a second
const liveNew=parts=>{liveOff();$("tlive").hidden=true;if(!STUDIO)LV={P:[],q:[],i:0,next:0,secs:0,chars:0,len:parts.map(p=>p[0].length),all:parts.reduce((n,p)=>n+p[0].length,0),off:0,want:false,on:false}};
const liveOff=()=>{const l=LV;LV=null;if(l){l.ctx?.close().catch(()=>{})}};
const liveText=()=>{const l=LV;if(l)$("tlive").textContent=l.on?(l.ctx.state==="suspended"?"Play":"Pause"):l.want?"Starting soon":"Listen now"};
function liveAdd(a,gap,t,ms){const l=LV;if(!l)return;const s=a.length/SR;l.P.push({a,gap,off:l.off});l.off+=s+gap;l.secs+=s;l.chars+=t.length;if(ms>150){rate9=rate9?rate9*.6+.4*s/(ms/1e3):s/(ms/1e3);mem("vo:rate",rate9.toFixed(2))}$("tlive").hidden=l.chars>=l.all;l.on?feed():liveTry();liveText()}
// A phone that makes speech slower than it plays gets a head start, so it doesn't run dry halfway.
function liveTry(){const l=LV;if(!l?.want||l.on||!l.P.length)return;let play=l.off,work=0;for(const n of l.len.slice(l.P.length)){const s=n*l.secs/l.chars;work+=s/(rate9||.5)*1.25;if(work>play)return;play+=s+.3}l.on=true;feed();liveText()}
async function feed(){const l=LV;if(!l?.on||l.feeding)return;l.feeding=true;try{while(l===LV&&!l.last&&l.i<l.P.length&&l.q.filter(x=>x.end>l.ctx.currentTime).length<3){const p=l.P[l.i++],y=await polish(p.a,SR);if(l!==LV||l.last)return;const b=l.ctx.createBuffer(1,y.length,R),s=l.ctx.createBufferSource();b.copyToChannel(y,0);s.buffer=b;s.connect(l.vol);
  const at=Math.max(l.next,l.ctx.currentTime+.06);s.start(at);s.onended=feed;l.q.push({s,at,off:p.off,end:at+y.length/R});l.next=at+y.length/R+p.gap}}finally{l.feeding=false}}
// Everything is made: listening stops, and the finished speech waits in the player.
function liveDone(){const l=LV;if(!l?.on)return liveOff();l.last=true;LV=null;const c=l.ctx;l.vol.gain.setTargetAtTime(0,c.currentTime,.03);setTimeout(()=>c.close().catch(()=>{}),c.state==="running"?200:0)}
$("tlive").onclick=()=>{const l=LV;if(!l)return;if(!l.want){l.want=true;l.ctx=new AudioContext();l.vol=l.ctx.createGain();l.vol.connect(l.ctx.destination);pause();liveTry()}else if(l.on)l.ctx.state==="suspended"?l.ctx.resume().then(liveText):l.ctx.suspend().then(liveText);liveText()};
// ---- phone: the screen stays on while something is being made or saved, and only then ----
let lock=null;if(PHONE&&navigator.wakeLock)setInterval(async()=>{const need=!document.hidden&&!!(job9||M||busy||SOUND?.busy()||W&&!ready);if(need&&!lock)try{lock=await navigator.wakeLock.request("screen");lock.onrelease=()=>{lock=null}}catch(e){lock=null}else if(!need&&lock){const k=lock;lock=null;k.release().catch(()=>{})}},1500);

// ---- the home screen and its tools ----
let view="home",SOUND=null;
// ---- tones: for everything, for a line, or for the words you select ----
const L9=/[\p{L}\p{N}]/u,W9=/[\p{L}\p{N}'\u2019-]/u;let lastTone=null;   // the words that got the last tone, so a second choice changes the same words
function toneAt(box,word){const v=box.value;let a=box.selectionStart,b=box.selectionEnd;const T=[...v.matchAll(TAG)].map(m=>[m.index,m.index+m[0].length,m[1].toLowerCase()]);
  if(a===b){if(lastTone&&lastTone.box===box&&lastTone.v===v&&lastTone.at===a)return[lastTone.a,lastTone.b,T];
    const t=T.find(([s,e])=>a>s&&a<=e)||T.find(([s])=>a===s);if(t)return[t[0],t[1],T];   // in a tone, or right behind it: that one
    if(!L9.test(v.slice(a).split("\n")[0])){while(a>0&&/[\s.!?,;:"\u201d]/.test(v[a-1]))a--;const t=T.find(([,e])=>a===e);if(t)return[t[0],t[1],T];b=a}   // nothing after the cursor: the words before it
    if(word){while(a>0&&W9.test(v[a-1]))a--;while(b<v.length&&W9.test(v[b]))b++}else{while(a>0&&!/[.!?\n)}]/.test(v[a-1]))a--;while(b<v.length&&!/[.!?\n({]/.test(v[b]))b++;while(/[.!?]/.test(v[b]||""))b++}}
  else{while(a>0&&L9.test(v[a-1])&&L9.test(v[a]))a--;while(b<v.length&&L9.test(v[b-1])&&L9.test(v[b]))b++}
  for(const[s,e]of T)if(s<b&&e>a){a=Math.min(a,s);b=Math.max(b,e)}   // a tone already there is replaced
  return[a,b,T]}
// The tone that covers all of these words, or "".
const toneIn=(box,[a,b,T])=>{const t=T.filter(([s,e])=>s>=a&&e<=b);let x=box.value.slice(a,b);for(const[s,e]of[...t].reverse())x=x.slice(0,s-a)+x.slice(e-a);return t.length&&!L9.test(x.replace(/\([^()]*\)/g,""))&&t.every(q=>q[2]===t[0][2])?t[0][2]:""};
const STRAY=new RegExp(`\\{\\s*(?:${Object.keys(TONES).join("|")})\\s*(?::\\s*|\\}\\s*)|[{}]`,"gi");
function putTone(box,k){let v=box.value;const at=toneAt(box,k&&TONES[k].word),[a,b]=at;if(k&&toneIn(box,at)===k)k="";   // the same tone again takes it off
  const bits=PLAIN(v.slice(a,b)).replace(STRAY,"").split(/(\([^()]*\)|\n)/).map((t,i)=>{if(i%2||!k||!L9.test(t))return t;const[,l,x,r]=/^(\s*)([\s\S]*?)(\s*)$/.exec(t);return`${l}{${k}: ${x}}${r}`}).join("");
  if(!L9.test(bits))return false;v=v.slice(0,a)+bits+v.slice(b);if(box===S)setText(v);else{box.value=v;box.oninput()}const e=a+bits.length;box.focus();box.setSelectionRange(e,e);lastTone={box,v,at:e,a,b:e};return true}
if(STUDIO)for(const t of document.querySelectorAll(".tones")){const box=$(t.dataset.for),all=t.querySelector(".alltone"),tip=t.querySelector("span.s"),say=tip.textContent;
  // The button of the tone at the cursor is lit, so it is clear what is on and what a click will change.
  const lit=()=>{const k=box.value&&document.activeElement===box?toneIn(box,toneAt(box,false)):"";for(const b of t.querySelectorAll(".seg button"))if(b.dataset.tone)b.setAttribute("aria-pressed",String(b.dataset.tone===k))};
  t.querySelector(".seg").append(...[...Object.entries(TONES).map(([k,o])=>[k,o.label]),["","Remove tone"]].map(([k,l])=>{const b=btn(l,()=>{const ok=putTone(box,k);if(!ok)box.focus();tip.textContent=ok?say:"Write some words first, then choose a tone";lit()});b.onpointerdown=e=>e.preventDefault();b.dataset.tone=k;return b}));
  for(const e of["keyup","click","focus","input"])box.addEventListener(e,()=>setTimeout(lit));lit();
  all.append(...[["","No tone"],...Object.entries(TONES).filter(([,o])=>!o.word).map(([k,o])=>[k,o.label])].map(([value,textContent])=>el("option",{value,textContent})));all.value=tone;all.onchange=()=>{tone=all.value;mem("vo:tone",tone);document.querySelectorAll(".alltone").forEach(x=>x.value=tone);if(file)changed()}}
for(const b of document.querySelectorAll(".hearit"))b.onclick=e=>{e.preventDefault();e.stopPropagation();pause();hearVoice(voice).catch(()=>{})};
// Refresh: gets the newest version if there is one. Scripts, voices and settings are kept; an open video or finished speech is not.
let sureR=0;$("reload").onclick=async()=>{const t=$("reloadt"),b=$("reload");if((file||made||making||SOUND?.open())&&!sureR){t.textContent=SOUND?.open()&&!file&&!made?"Close the sound and refresh?":file?"Close the video and refresh?":"Lose the speech and refresh?";t.className="ask";sureR=setTimeout(()=>{sureR=0;t.textContent="Refresh";t.className=""},5000);return}
  b.disabled=true;b.classList.add("busy");try{const r=await navigator.serviceWorker?.getRegistration();if(r&&navigator.onLine){const now=new Promise(k=>navigator.serviceWorker.addEventListener("controllerchange",k,{once:true}));await Promise.race([r.update().then(()=>r.installing||r.waiting?now:0),new Promise(k=>setTimeout(k,15000))])}}catch(e){}location.reload()};
// Fixes from before each voice had its own were used by every voice, so every voice keeps them.
{const o=mem("vo:fix");if(o){for(const[n]of VOICES)FIXES[n]??=o;keepFixes();mem("vo:fix","")}showFixes()}
let fixWait=0;$("fixes").oninput=()=>{const v=$("fixes").value;FIXES[voice]=v;keepFixes();$("fixm").textContent="";$("fixall").disabled=!rules(voice).length;clearTimeout(fixWait);fixWait=setTimeout(()=>{if(file)changed()},900)};
// Adds this voice's words to all the others. Their own other words stay; the same word is replaced.
$("fixall").onclick=()=>{const mine=(FIXES[voice]||"").split("\n").filter(l=>FIXL.test(l)),word=l=>FIXL.exec(l)?.[1].toLowerCase(),W=new Set(mine.map(word));for(const[n]of VOICES)if(n!==voice)FIXES[n]=[...(FIXES[n]||"").split("\n").filter(l=>l.trim()&&!W.has(word(l))),...mine].join("\n");keepFixes();if(file)changed();$("fixm").textContent="Every voice uses these now."};
$("fixtry").onclick=async()=>{const f=rules(voice).at(-1),m=$("fixm");if(!f)return void(m.textContent="Add a word first.");if(!ready)return void(m.textContent="Get the voices first.");m.textContent="Making it";$("fixtry").disabled=true;try{const p=await polish(await ask(`This is how I say ${f[2]}.`,1,1),SR);pause();URL.revokeObjectURL(demo.src);demo.src=URL.createObjectURL(new Blob([wavOf(p)],{type:"audio/wav"}));demo.play().catch(()=>{});m.textContent=""}catch(e){m.textContent="That could not be spoken."}$("fixtry").disabled=false};
const wavOf=p=>{const w=wavHead(p.length),q=new Int16Array(w,44);for(let i=0;i<p.length;i++)q[i]=clamp(p[i],-.99,.99)*32767;return w};
const bar=()=>{for(const[b,k]of[["fixbox","fix-"],["musbox","mus-"]]){$(k+view)?.append($(b));$(b).hidden=!$(k+view)}demo.pause();const slot=$("slot-"+(view==="narrate"&&!file?"drop":view));if(slot)slot.append($("voicebar"));$("voicebar").hidden=ready||!slot};
function go(v){view=v;for(const k of["home","narrate","speech","sound","help"])$("t-"+k).hidden=k!==v;document.body.classList.toggle("in",v!=="home");$("back").hidden=v==="home";$("other").hidden=!file;if(v!=="narrate")pause();if(v!=="sound")SOUND?.hush();if(v!=="speech"){A.pause();if(LV?.on)LV.ctx.suspend().then(liveText)}demo.pause();if(location.hash.slice(1).split("-")[0]!==v)v==="home"?history.replaceState(null,"","#home"):history.pushState({tool:1},"","#"+v);bar();draftState();if(v==="narrate"&&file)draw();scrollTo(0,0)}
const route=()=>{const h=location.hash.slice(1).split("-")[0];const v=["narrate","speech","sound","help"].includes(h)?h:"home";if(v!==view||v==="home")go(v)};$("go-help").onclick=()=>go("help");for(const b of document.querySelectorAll("#t-help [data-go]"))b.onclick=()=>go(b.dataset.go);
addEventListener("hashchange",route);addEventListener("popstate",route);
// The phone's Back button: from a tool to the home screen, and only from there out of the app. Opened straight into a tool: home is put behind it.
if(/^#(narrate|speech|sound|help)/.test(location.hash)&&!history.state?.tool){const h=location.hash;history.replaceState(null,"","#home");history.pushState({tool:1},"",h)}
const home=()=>history.state?.tool?history.back():go("home");
// Back closes an open box first. A video that is still being saved is not thrown away by it.
if(PHONE&&window.CloseWatcher)for(const[id,no]of[["job",()=>$("jclose").textContent==="Cancel"?false:($("jclose").click(),true)],["recbox",()=>($("rcancel").click(),true)]]){let w=null;const arm=()=>{const open=!$(id).hidden;if(open&&!w){w=new CloseWatcher();w.onclose=()=>{w=null;if(!no()){$("js").textContent="Still saving. Tap Cancel if you want to stop it.";arm()}}}else if(!open&&w){const k=w;w=null;k.onclose=null;k.destroy()}};new MutationObserver(arm).observe($(id),{attributes:true,attributeFilter:["hidden"]})}
SOUND=makeSound({$,PHONE,R,give,wavHead,clamp,home:()=>view});
$("go-narrate").onclick=()=>go("narrate");$("go-speech").onclick=()=>go("speech");$("go-sound").onclick=()=>go("sound");$("back").onclick=$("brand").onclick=()=>home();
// ---- background music, for both tools ----
let mus="",own=null;$("musv").value=mem("vo:musv")||50;const musNote=t=>{$("musm").textContent=t||"It gets quieter by itself while the voice talks."};
async function musicLoop(){if(!mus)return null;try{return await MUSIC.load(mus,mus==="own"?own:null,R,loud)}catch(e){const was=mus;pickMusic("");musNote(was==="own"?"That music file could not be opened. Try an MP3, M4A or WAV of at least 5 seconds.":"The music could not be downloaded. Check your connection and try again.");return null}}
async function pickMusic(v){mus=v;$("mus").value=v;$("mush").disabled=!v;demo.pause();const o=$("mus").selectedOptions[0];$("musn").textContent=v?(v==="own"?own.name.slice(0,28):o?.textContent||""):"";musNote(v&&v!=="own"?"Free to use, no credit needed. YouTube may still flag free music by mistake.":"");loopNow=null;if(v){musNote("Getting the music");loopNow=await musicLoop();if(mus!==v||!loopNow)return;musNote(v!=="own"?"Free to use, no credit needed. YouTube may still flag free music by mistake.":"Only use music you are allowed to use.")}remix()}
let mixT=0;const remix=()=>{clearTimeout(mixT);mixT=setTimeout(async()=>{if(file&&!V.paused)sound();if(made&&!job9){const play=!A.paused;A.pause();await withMusic(made);if(play)A.play().catch(()=>{})}},250)};
const vols=()=>{$("musvt").textContent=$("musv").value+"%"};vols();$("musv").oninput=()=>{vols();mem("vo:musv",$("musv").value);if(mus)remix()};
$("mus").append(el("option",{value:"",textContent:"No music"}));$("mush").disabled=true;
MUSIC.all().then(l=>{for(const k of new Set(l.map(x=>x.kind)))$("mus").append(el("optgroup",{label:k},...l.filter(x=>x.kind===k).map(x=>el("option",{value:x.id,textContent:x.name}))));$("mus").append(el("option",{value:"own",textContent:"Your own file"}));$("mus").value=mus}).catch(()=>$("mus").append(el("option",{value:"own",textContent:"Your own file"})));
$("mus").onchange=()=>{const v=$("mus").value;if(v==="own"){$("mus").value=mus;$("mfile").click()}else pickMusic(v)};$("mfile").onchange=e=>{const f=e.target.files[0];e.target.value="";if(!f)return;if(f.size>1e8)return musNote("That music file is too big. Use one under 100 MB.");own=f;pickMusic("own")};
$("mush").onclick=()=>{if(!demo.paused&&demo.dataset.m===demo.src)return demo.pause();A.pause();pause();if(demo.src.startsWith("blob:"))URL.revokeObjectURL(demo.src);demo.src=mus==="own"?URL.createObjectURL(own):`music/${mus}.mp3`;demo.dataset.m=demo.src;demo.play().catch(()=>{})};
for(const e of["play","pause","ended"])demo.addEventListener(e,()=>{$("mush").textContent=!demo.paused&&demo.dataset.m===demo.src?"Stop":"Hear it"});
// ---- open a file: words for Text to speech, subtitles with their times for a video ----
let openFor="",before=null;const say9=(k,t,undo)=>{const m=$(k);m.hidden=!t;m.replaceChildren(t);if(undo)m.append(" ",btn("Undo",()=>{undo();m.hidden=true}))};
for(const[b,k]of[["topen","speech"],["sopen","narrate"]])$(b).onclick=()=>{openFor=k;$("ofile").accept=PHONE?"":k==="speech"?".docx,.txt,.md,.srt,.vtt":".srt,.vtt";$("ofile").click()};
$("ofile").onchange=async e=>{const f=e.target.files[0];e.target.value="";if(!f)return;if(openFor==="speech"){try{const{t,cut}=await FILES.read(f,PHONE?10000:20000),was=X.value;X.value=t;X.oninput();X.scrollTop=0;say9("topenm",cut?`Opened the first part of ${f.name.slice(0,40)}, about ${PHONE?11:22} minutes of speech. Do long texts in parts.`:`Opened ${f.name.slice(0,40)}.`,was.trim()?()=>{X.value=was;X.oninput()}:null)}catch(x){say9("topenm",x.message||"That file could not be opened.")}return}
  if(!/\.(srt|vtt)$/i.test(f.name)||f.size>5e6)return say9("sopenm","Open a subtitle file that ends in .srt or .vtt.");const c=FILES.subs(await FILES.words(f)),k=c.filter(x=>x.s<dur);if(!k.length)return say9("sopenm",c.length?"All of these subtitles come after the end of this video.":"No subtitles were found in that file.");
  const T=t=>t>=60?`${Math.floor(t/60)}:${String(r2(t%60)).padStart(t%60<10?2:1,"0")}`:String(r2(t));setText(k.map(x=>`(${T(x.s)}) ${x.t}`).join("\n"));say9("sopenm",`${k.length} ${k.length===1?"line":"lines"} from ${f.name.slice(0,40)}.${c.length>k.length?` ${c.length-k.length} came after the end of the video.`:""} Undo brings your old script back.`)};
// ---- a voice for one paragraph ----
const paraAt=()=>{const v=X.value,p=X.selectionStart,a=v.lastIndexOf("\n",p-1)+1,z=v.indexOf("\n",p);return[a,z<0?v.length:z]};
const pvShow=()=>{const s=$("pvoice"),[a,z]=paraAt(),l=X.value.slice(a,z),n=named(l),has=n.t!==l;if(s.options.length!==VOICES.length+1||s.dataset.v!==voice+VOICES.at(-1)[0]){s.dataset.v=voice+VOICES.at(-1)[0];s.replaceChildren(el("option",{value:"",textContent:`The chosen voice (${voice})`}),...VOICES.map(v=>el("option",{value:v[0],textContent:v[0]})))}s.value=has?n.who:""};
for(const e of["click","keyup","input","focus","select"])X.addEventListener(e,()=>setTimeout(pvShow));$("pvoice").onfocus=pvShow;X.addEventListener("input",e=>{if(e.isTrusted)$("topenm").hidden=true});S.addEventListener("input",()=>{$("sopenm").hidden=true});
$("pvoice").onchange=()=>{const w=$("pvoice").value,[a,z]=paraAt(),l=X.value.slice(a,z),n=named(l),t=(w?w+": ":"")+(n.t!==l?n.t:l).trimStart(),p=a+t.length;X.setRangeText(t,a,z,"end");X.oninput();X.focus();X.setSelectionRange(p,p);pvShow()};
pvShow();window.pvHook=pvShow;
ccState();route();
window.APP={get busy(){return !!busy},get cc(){return C},get lines(){return L},get cuts(){return cuts},get text(){return text},set:t=>setText(t),parse};
}
