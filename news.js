// What is new. Opens once after an update, only for people who used the app before. "What's new" at the bottom opens it again.
// For an update worth telling about: put a new entry on top, its id is the build number. A fix that people would notice can have one too. Small ones get no entry, so nothing opens.
"use strict";
{const NEWS=[
{id:22,items:[
["Fixed: quiet starts","On computers, the first words of a paragraph could be too quiet, as if the voice faded in. Now they start at full strength. Paragraphs with different voices or tones also match in loudness. Speech you already made needs to be made again."],
["Fixed: Clean up sound","Big videos open much faster, and nothing starts until you choose how much to clean."]]},
{id:19,items:[
["Clean up sound","A new tool on the first screen. It takes the noise out of a video or recording and evens out the volume. Compare before and after, then save."]]},
{id:16,items:[
["Open a document","Text to speech can read a Word, text or subtitle file. No more copy and paste."],
["More than one voice","Give each paragraph its own voice. Good for stories and podcasts."],
["Background music","Choose from 12 free tracks or use your own. The music gets quieter while the voice talks."],
["Subtitles for videos","Narrate a video can open a subtitle file and speak every line at the right time."],
["What can this app do?","A new page on the first screen explains every feature, step by step."]]}];
const KEY="vo:news",box=document.getElementById("news"),list=document.getElementById("newsl");let old=false,seen=0;
// Cloak shares this browser storage, so only Voiceover's own entries count as "used before".
try{old=Object.keys(localStorage).some(k=>k==="voices"||k.startsWith("vo:"));seen=+localStorage.getItem(KEY)||0}catch(e){}
const show=l=>{list.replaceChildren(...l.flatMap(n=>n.items).map(([t,d])=>{const li=document.createElement("li"),b=document.createElement("b"),p=document.createElement("p");b.textContent=t;p.className="s";p.textContent=d;li.append(b,p);return li}));box.showModal()};
const fresh=NEWS.filter(n=>n.id>seen);
if(fresh.length){let kept=false;try{localStorage.setItem(KEY,NEWS[0].id);kept=+localStorage.getItem(KEY)===NEWS[0].id}catch(e){}   // noted before it opens, so it can never come back by itself
  if(old&&kept)addEventListener("load",()=>setTimeout(()=>{if(!document.querySelector("dialog[open]"))show(fresh)},400))}
document.getElementById("newsgo").onclick=()=>show(NEWS.slice(0,3));document.getElementById("newsok").onclick=()=>box.close()}
