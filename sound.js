// Clean up sound: a video or a recording goes in, the same one comes out with less noise and an even volume. The picture is copied, never re-made.
"use strict";
function makeSound({$,PHONE,R,give,clamp,home}){
const TARGET=-14,MOST=PHONE?20:60,SEG=45*R,KEEP={light:10**(-12/20),medium:10**(-20/20),strong:0,volume:1},
  SAYS={light:"Takes the edge off the noise. The room can still be heard a little.",medium:"Right for most videos. Most of the noise goes and the voice stays natural.",strong:"Takes out all the noise it can. Very noisy recordings can start to sound robotic.",volume:"Leaves the noise and any music alone. Only the volume is evened out."};
const B=$("sa0"),A=$("sa1"),P=$("spicv"),mem=(k,v)=>{try{return v===undefined?localStorage[k]:(localStorage[k]=v)}catch(e){}};
let run=0,S=null,how=KEEP[mem("vo:clean")]!==undefined?mem("vo:clean"):"medium",after=true,crew=[],M=null,working=false,saving=false,engine=null;
const mmss=s=>Math.floor(s/60)+":"+String(Math.floor(s%60)).padStart(2,"0"),dead=id=>id!==run;
const say=(t,v)=>{$("sprog").hidden=!t;if(t){$("smsg").textContent=t;v===undefined?$("sbar").removeAttribute("value"):$("sbar").value=v}};
const note=(t,bad)=>{$("snote").textContent=t||"";$("snote").classList.toggle("bad",!!bad)};
const stop=()=>{run++;for(const w of crew)w.terminate();crew=[];M?.terminate();M=null;working=saving=false;say("")};
const helper=()=>{const w=new Worker("cleanw.js");crew.push(w);return w},letGo=w=>{w.terminate();crew=crew.filter(x=>x!==w)};
// Sends one job to a helper and waits for the answer of that kind.
const job=(w,msg,want,on,give)=>new Promise((ok,no)=>{w.onerror=e=>no(new Error(e.message||"helper"));w.onmessage=({data:d})=>d.type===want?ok(d):d.type==="error"?no(new Error(d.m)):on?.(d);w.postMessage(msg,give||[])});
const mix=(msg,on)=>new Promise((ok,no)=>{M?.terminate();M=new Worker("mix.js");M.onerror=()=>no(new Error("The file could not be opened."));M.onmessage=({data:d})=>d.type==="progress"?on?.(d.v):d.type==="error"?no(new Error(d.m)):(M.terminate(),M=null,ok(d));M.postMessage(msg)});
const wav=b=>{const w=new ArrayBuffer(44),d=new DataView(w),s=(o,t)=>[...t].forEach((c,i)=>d.setUint8(o+i,c.charCodeAt(0)));s(0,"RIFF");d.setUint32(4,36+b.size,true);s(8,"WAVEfmt ");d.setUint32(16,16,true);d.setUint16(20,1,true);d.setUint16(22,2,true);d.setUint32(24,R,true);d.setUint32(28,R*4,true);d.setUint16(32,4,true);d.setUint16(34,16,true);s(36,"data");d.setUint32(40,b.size,true);return new Blob([w,b],{type:"audio/wav"})};
const load=(a,b)=>{if(a.src)URL.revokeObjectURL(a.src);if(b)a.src=URL.createObjectURL(b);else{a.removeAttribute("src");a.load()}};

// ---- the player: one position, two sounds, so Before and After can be compared in the middle of a word ----
const on=()=>after&&S?.out?A:B,len=()=>S?S.secs||(isFinite(B.duration)?B.duration:0)||0:0;let drag=null;
const draw=()=>{const d=len(),t=drag?.on?drag.to*d:on().currentTime;$("sfill").style.width=(d?Math.min(1,t/d)*100:0)+"%";$("snow").textContent=mmss(t);$("slen").textContent=mmss(d);const p=on().paused;$("splay").setAttribute("aria-label",p?"Play":"Pause");$("splay").querySelector("path").setAttribute("d",p?"M7 4v16l13-8z":"M6 4h4.5v16H6zM13.5 4H18v16h-4.5z");const s=$("spos");s.setAttribute("aria-valuemax",Math.round(d));s.setAttribute("aria-valuenow",Math.round(t));s.setAttribute("aria-valuetext",mmss(t));
  for(const[b,v]of[["sbefore",false],["safter",true]])$(b).setAttribute("aria-pressed",String((on()===A)===v));$("safter").disabled=!S?.out};
const follow=()=>{if(!S?.video||P.hidden)return;const a=on();if(Math.abs(P.currentTime-a.currentTime)>(a.paused?.03:.15))P.currentTime=a.currentTime;if(a.paused!==P.paused)a.paused?P.pause():P.play().catch(()=>{})};
const hush=()=>{A.pause();B.pause();P.pause()},seek=t=>{on().currentTime=clamp(t,0,len());follow();draw()};
const pickSide=v=>{const from=on(),t=from.currentTime,play=!from.paused;after=v;const to=on();if(to!==from){from.pause();to.currentTime=t;if(play)to.play().catch(()=>{})}follow();draw()};
for(const a of[A,B])for(const e of["timeupdate","play","pause","ended","loadedmetadata","seeked"])a.addEventListener(e,()=>{if(a===on()){follow();draw()}});
$("splay").onclick=()=>{const a=on();a.paused?a.play().catch(()=>{}):a.pause()};$("sbefore").onclick=()=>pickSide(false);$("safter").onclick=()=>pickSide(true);P.onclick=()=>$("splay").click();
{const T=$("spos"),at=e=>{const r=T.getBoundingClientRect();return clamp((e.clientX-r.left)/r.width,0,1)};   // scrolling the page with a finger on the bar changes nothing
T.onpointerdown=e=>{drag={x:e.clientX,on:false,to:at(e)}};T.onpointermove=e=>{if(!drag)return;if(!drag.on&&Math.abs(e.clientX-drag.x)>8){drag.on=true;T.setPointerCapture(e.pointerId)}if(drag.on){drag.to=at(e);draw()}};
T.onpointerup=e=>{if(drag)seek(at(e)*len());drag=null;draw()};T.onpointercancel=()=>{drag=null;draw()};T.onpointerleave=()=>{if(drag&&!drag.on)drag=null};
T.onkeydown=e=>{const k={ArrowLeft:-5,ArrowDown:-5,ArrowRight:5,ArrowUp:5}[e.key];if(k){e.preventDefault();seek(on().currentTime+k)}}}
B.onerror=()=>{if(S&&B.src){if(S.pcm)load(B,wav(S.pcm));else S.badB=true}};
P.onerror=()=>{if(S)$("spic").hidden=P.hidden=true};   // some browsers can't show some videos; the sound still works

// ---- the work ----
const told=e=>/^[A-Z].* .*\.$/.test(e.message||"");   // our own messages are sentences
function shut(){stop();hush();S=null;load(A);load(B);load(P);$("sed").hidden=true;$("sdrop").hidden=false;note("");$("sdropm").textContent=""}
const tooLong=len=>{const m=Math.ceil(len/60-.05);shut();$("sdropm").textContent=`This one is ${m} minutes long. ${PHONE?"A phone":"The app"} can handle up to ${MOST} minutes.${PHONE?" Use a computer for longer ones.":""}`};
// Opening only shows the file, so it is quick. Nothing is cleaned until you ask.
async function open(f){shut();if(f.size>1.5e9){$("sdropm").textContent="This version handles files up to 1.5 GB.";return}const id=run;$("sdrop").hidden=true;$("sed").hidden=false;$("sname").textContent=f.name;$("sdone").hidden=true;
  S={file:f,video:!/^audio\//.test(f.type),secs:0,pcm:null,clean:null,out:null,made:""};after=true;$("sab").hidden=$("show").hidden=false;$("spic").hidden=P.hidden=!S.video;P.muted=true;load(B,f);if(S.video)load(P,f);labels();ready();draw();scrollTo(0,0);
  const w=helper();let i=null;try{i=await job(w,{type:"info",file:f},"info")}catch(e){}if(dead(id))return;letGo(w);if(!i)return;   // a file this reader doesn't know is tried again with FFmpeg when you clean it
  if(!i.audio){shut();$("sdropm").textContent=i.video?"This video has no sound.":"There is no sound in this file.";return}if(i.len>MOST*60)return tooLong(i.len);S.video=i.video;S.secs=i.len;if(!i.video)$("spic").hidden=P.hidden=true;labels();draw()}
const labels=()=>{$("smeta").hidden=!S.video;$("ssave").textContent=S.video?"Save video":"Download MP3";$("swav").hidden=S.video};
// Takes the sound out of the file, once.
async function sound(id){const s=S;if(s.pcm)return true;say("Reading the sound",0);let d=null;const w=helper();try{d=await job(w,{type:"read",file:s.file,most:MOST*60},"read",d=>d.type==="part"&&say("Reading the sound",d.v))}catch(e){window.READERR=e.message}if(dead(id))return false;letGo(w);
  if(d?.none)throw new Error(d.video?"This video has no sound.":"There is no sound in this file.");
  if(!d){d=await mix({file:s.file,pcm:MOST*60},v=>say("Reading the sound",v));if(dead(id))return false;if(d.type==="long")d.long=true}
  if(d.long){tooLong(d.len);return false}
  const total=d.blob.size/4|0;if(total<R/2)throw new Error("There is almost no sound in this file.");
  const h=helper(),i=await job(h,{type:"scan",pcm:d.blob,total},"scan");if(dead(id))return false;letGo(h);if(i.loud<=-69)throw new Error("This file is silent.");
  // The engine hears best at a normal talking level, so a very quiet recording is turned up for it first.
  Object.assign(s,{total,secs:total/R,video:d.video,len:Math.max(d.len,total/R),mix:i.mix,gain:Math.min(10**(clamp(-24-i.loud,-12,30)/20),.95/i.peak),pcm:d.blob});if(s.badB){load(B,wav(s.pcm));s.badB=false}labels();draw();return true}
async function getEngine(id){if(engine)return engine;const w=helper();try{const d=await job(w,{type:"fetch"},"ready",d=>d.type==="get"&&say("Getting the noise cleaner (11 MB, only the first time)",Math.min(1,d.v)));engine={mod:d.mod,model:d.model};return engine}catch(e){throw new Error("The noise cleaner could not be downloaded. Check your connection and try again, or use Volume only.")}finally{if(!dead(id))letGo(w)}}
// Several helpers each take 45 second stretches of the voice, whoever is free takes the next one.
async function denoise(id){const e=await getEngine(id);if(dead(id))return;const T=S.total,cuts=[];for(let a=0;a<T;a+=SEG)cuts.push([a,Math.min(T,a+SEG)]);if(cuts.length>1&&cuts.at(-1)[1]-cuts.at(-1)[0]<5*R){cuts.pop();cuts.at(-1)[1]=T}
  const n=Math.min(cuts.length,PHONE?4:6,Math.max(1,(navigator.hardwareConcurrency||4)>>(PHONE?1:0))-(PHONE?0:1)||1),got=new Map(),at=new Map(),t0=performance.now();let next=0;
  const show=()=>{let s=0;for(const v of at.values())s+=v;const p=Math.min(1,s/T),el=(performance.now()-t0)/1000,left=el/p-el;say("Cleaning the sound"+(el>4&&p>.03&&left>3?left<55?`, about ${Math.ceil(left/5)*5} seconds left`:`, about ${Math.ceil(left/60)} minute${Math.ceil(left/60)===1?"":"s"} left`:""),p)};
  say("Cleaning the sound",0);await Promise.all(Array.from({length:n},async()=>{const w=helper();await job(w,{type:"boot",mod:e.mod,model:e.model},"up");while(next<cuts.length&&!dead(id)){const[from,to]=cuts[next++],d=await job(w,{type:"noise",pcm:S.pcm,total:T,from,to,gain:S.gain,mix:S.mix},"piece",d=>{if(d.type==="at"){at.set(from,Math.min(to-from,d.v));show()}});at.set(from,to-from);got.set(from,new Int16Array(d.o))}if(!dead(id))letGo(w)}));if(dead(id))return;
  const parts=[];let tail=null;for(const[a,z]of cuts){const p=got.get(a);if(tail)for(let i=0;i<tail.length;i++){const k=i/tail.length;p[i]=Math.round(p[i]*k+tail[i]*(1-k))}parts.push(new Blob([p.subarray(0,z-a)]));tail=p.slice(z-a)}S.clean=new Blob(parts)}
async function make(){if(!S||working)return;const id=run,s=S,key=how;working=true;$("sdone").hidden=true;note("");ready();
  try{if(!await sound(id)||dead(id))return;if(KEEP[key]<1&&!s.clean)await denoise(id);if(dead(id))return;say("Evening out the volume",0);const w=helper(),d=await job(w,{type:"finish",pcm:s.pcm,clean:s.clean,total:s.total,keep:KEEP[key],gain:s.gain,mix:s.mix,target:TARGET},"finish",d=>d.type==="part"&&say("Evening out the volume",d.v));if(dead(id))return;letGo(w);
    if(d.quiet)throw new Error("No voice was left after cleaning. Try Light, or Volume only.");const was=on(),t=was.currentTime,play=!was.paused,first=!s.out;was.pause();s.out=wav(d.pcm);s.saved=null;s.made=key;load(A,s.out);if(first)after=true;A.currentTime=t;if(play)on().play().catch(()=>{});window.SOUNDINFO={loud:d.loud,before:d.before,range:d.range,how:key}}
  catch(e){if(dead(id))return;note(told(e)?e.message:"The sound could not be cleaned on this device. Close other apps and try again.",true);window.SOUNDERR=e.message}
  finally{if(!dead(id)){say("");working=false;ready();draw()}}}
// Choose first, then clean. The button goes away when the result is what is chosen.
const lit=()=>{for(const b of $("show").querySelectorAll("[data-how]"))b.setAttribute("aria-pressed",String(b.dataset.how===how));$("ssays").textContent=SAYS[how]};
const ready=()=>{const d=!!S?.out&&S.made===how;$("sgo").hidden=working||d;$("smus").hidden=working||d||how==="volume";$("sgo").textContent=how==="volume"?"Even out the volume":S?.out?"Clean again on "+how[0].toUpperCase()+how.slice(1):"Clean the sound";$("sdone").hidden=working||!d;for(const b of $("show").querySelectorAll("[data-how]"))b.disabled=working};
for(const b of $("show").querySelectorAll("[data-how]"))b.onclick=()=>{how=b.dataset.how;mem("vo:clean",how);note("");lit();ready()};lit();$("sgo").onclick=make;
// ---- saving ----
const base=()=>S.file.name.replace(/\.[^.]*$/,"").replace(/[^\p{L}\p{N} ._-]/gu,"")||"sound";
async function result(){const s=S,meta=$("sclean").checked,key=s.video+"|"+meta;if(s.saved?.key===key)return s.saved;const id=run;saving=true;for(const b of["ssave","sshare","swav"])$(b).disabled=true;const t=s.video?"Putting the sound back in the video":"Making the MP3";say(t);
  try{const d=await mix(s.video?{file:s.file,wav:s.out,duck:1,level:0,spans:[],dur:s.len,clean:meta}:{mp3:s.out,dur:s.total/R},v=>say(t,v));if(dead(id))return null;s.saved={key,blob:d.blob,name:`${base()} clean sound.${s.video?d.ext:"mp3"}`,left:d.left};window.SOUNDOUT=s.saved;if(d.left?.length)note("Could not remove: "+d.left.join(", "),true);return s.saved}
  catch(e){if(!dead(id))note(told(e)?e.message:"The file could not be saved. Try again.",true);return null}finally{if(!dead(id)){saving=false;say("")}for(const b of["ssave","sshare","swav"])$(b).disabled=false}}
$("ssave").onclick=async()=>{hush();const r=await result();if(r)await give(r.name,r.blob)};$("swav").onclick=()=>give(base()+" clean sound.wav",S.out);
const asFile=r=>new File([r.blob],r.name,{type:r.blob.type});try{$("sshare").hidden=!PHONE||!navigator.canShare?.({files:[new File(["a"],"a.mp4",{type:"video/mp4"})]})}catch(e){}
$("sshare").onclick=async()=>{hush();const b=$("sshare"),r=await result();b.textContent="Share";if(r)try{await navigator.share({files:[asFile(r)]})}catch(e){if(e.name==="NotAllowedError")b.textContent="Ready. Tap to share"}};
$("spick").onclick=$("sother").onclick=()=>{hush();$("sfile").click()};$("sfile").onchange=e=>{const f=e.target.files[0];e.target.value="";if(f)open(f)};$("sstop").onclick=()=>{stop();ready();draw()};
const D=$("t-sound");D.addEventListener("dragover",e=>{e.preventDefault();$("sdrop").classList.add("over")});D.addEventListener("dragleave",()=>$("sdrop").classList.remove("over"));D.addEventListener("drop",e=>{e.preventDefault();$("sdrop").classList.remove("over");const f=e.dataTransfer.files[0];if(f)open(f)});
return{hush,busy:()=>working||saving,open:()=>!!S||working}}
