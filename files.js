// Opens subtitles, text and Word files, all on this device. Nothing here goes online.
"use strict";
const FILES=(()=>{
async function words(blob){const b=new Uint8Array(await blob.arrayBuffer());if(b[0]===255&&b[1]===254)return new TextDecoder("utf-16le").decode(b);if(b[0]===254&&b[1]===255)return new TextDecoder("utf-16be").decode(b);
  try{return new TextDecoder("utf-8",{fatal:true}).decode(b)}catch(e){return new TextDecoder("windows-1252").decode(b)}}
// A subtitle's text as plain words: no colours, no [music], no notes of who is off screen.
const plain=t=>t.replace(/<[^>]*>/g,"").replace(/\{[^}]*\}/g,"").replace(/&amp;/g,"&").replace(/&lt;/g,"<").replace(/&gt;/g,">").replace(/&(?:nbsp|lrm|rlm);/g," ").replace(/\[[^\]]*\]|\([^)]*\)|[\u266a\u266b]/g," ").replace(/(^|\n)\s*[-\u2013\u2014]\s+/g,"$1").replace(/\s+/g," ").trim();
const at=s=>{const m=/(?:(\d+):)?(\d+):(\d+)[.,](\d+)/.exec(s);return m?(+m[1]||0)*3600+ +m[2]*60+ +m[3]+ +("0."+m[4]):NaN};
/** SRT or VTT: [{s,e,t}], in order. A sentence that was cut over several subtitles becomes one line again, so it is spoken in one go. */
function subs(raw){const out=[];for(const b of raw.replace(/^\ufeff/,"").replace(/\r\n?/g,"\n").split(/\n\s*\n/)){const l=b.split("\n"),i=l.findIndex(x=>x.includes("-->"));if(i<0)continue;const[a,z]=l[i].split("-->"),s=at(a),e=at(z),t=plain(l.slice(i+1).join("\n"));if(t&&Number.isFinite(s)&&Number.isFinite(e)&&e>=s)out.push({s,e,t})}
  out.sort((a,b)=>a.s-b.s);const m=[];for(const c of out){const p=m.at(-1);if(p&&p.t===c.t&&c.s-p.e<.2){p.e=c.e;continue}if(p&&!/[.!?\u2026:;]["')\u201d]*$/.test(p.t)&&c.s-p.e<.6&&p.t.length+c.t.length<240){p.t+=" "+c.t;p.e=c.e}else m.push({...c})}return m}
// The words of a Word file. A .docx is a zip; only the one part with the text is unpacked.
async function docx(blob){const b=new Uint8Array(await blob.arrayBuffer()),d=new DataView(b.buffer);let e=b.length-22;while(e>=0&&d.getUint32(e,true)!==0x06054b50)e--;if(e<0)throw 0;
  let p=d.getUint32(e+16,true);for(let n=d.getUint16(e+10,true);n--;){if(d.getUint32(p,true)!==0x02014b50)throw 0;const how=d.getUint16(p+10,true),size=d.getUint32(p+20,true),nl=d.getUint16(p+28,true),name=new TextDecoder().decode(b.subarray(p+46,p+46+nl)),o=d.getUint32(p+42,true);
    if(name==="word/document.xml"){const s=o+30+d.getUint16(o+26,true)+d.getUint16(o+28,true),raw=b.subarray(s,s+size);let x=raw;
      if(how===8){const r=new Blob([raw]).stream().pipeThrough(new DecompressionStream("deflate-raw")).getReader(),k=[];let t=0;for(;;){const{done,value}=await r.read();if(done)break;t+=value.length;if(t>6e7)throw 0;k.push(value)}x=new Uint8Array(await new Blob(k).arrayBuffer())}else if(how!==0)throw 0;
      const X=new DOMParser().parseFromString(new TextDecoder().decode(x),"application/xml"),W="http://schemas.openxmlformats.org/wordprocessingml/2006/main";if(X.querySelector("parsererror"))throw 0;const out=[];
      for(const g of X.getElementsByTagNameNS(W,"p")){let t="";const go=n=>{for(const c of n.childNodes){if(c.nodeType!==1)continue;if(c.localName==="t")t+=c.textContent;else if(c.localName==="tab"&&c.parentNode.localName==="r")t+=" ";else if(c.localName==="br"||c.localName==="cr")t+="\n";else if(!/^(del|moveFrom|txbxContent|Fallback|p|pPr|rPr)$/.test(c.localName))go(c)}};go(g);out.push(t.trim())}return out.join("\n")}
    p+=46+nl+d.getUint16(p+30,true)+d.getUint16(p+32,true)}throw 0}
/** Any supported file as text to speak, up to LONG characters: very long speech needs more memory than a phone has. */
async function read(f,LONG=20000){const n=f.name.toLowerCase();if(f.size>5e7)throw new Error("That file is too big. Use one under 50 MB.");let t="";
  if(/\.docx$/.test(n)){try{t=await docx(f)}catch(e){throw new Error("That Word file could not be read. Save it again as .docx, or copy and paste the words.")}}
  else if(/\.(srt|vtt)$/.test(n))t=subs(await words(f)).map(c=>c.t).join(" ");
  else if(/\.(txt|md|text)$/.test(n)||/^text\/plain/.test(f.type)){t=await words(f);if(/\.md$/.test(n))t=t.replace(/^#{1,6}\s+/gm,"").replace(/^\s*[-*+]\s+/gm,"").replace(/(\*\*|__|`)/g,"").replace(/!?\[([^\]]*)\]\([^)]*\)/g,"$1")}
  else throw new Error(/\.(pdf|doc|odt|rtf|pages)$/.test(n)?"This kind of file can't be opened. Save it as Word (.docx) or text (.txt), or copy and paste the words.":"Open a Word (.docx), text (.txt) or subtitle (.srt, .vtt) file.");
  t=t.replace(/\r\n?/g,"\n").replace(/[ \t\u00a0]+/g," ").replace(/ *\n */g,"\n").replace(/\n{3,}/g,"\n\n").trim();if(!/[\p{L}\p{N}]/u.test(t))throw new Error("There are no words in that file.");
  let cut=false;if(t.length>LONG){cut=true;const k=t.slice(0,LONG),i=Math.max(k.lastIndexOf("\n"),k.lastIndexOf(". "));t=k.slice(0,i>LONG*.8?i+1:LONG).trim()}return{t,cut}}
return{read,subs,words}})();
if(typeof module!=="undefined")module.exports=FILES;
