// Keeps JoziSec Voiceover working without internet. It only stores this site's own files.
// The voices are kept separately by the app and are never touched here.
"use strict";
// Every file of this version with the start of its SHA-256 fingerprint. CORE is needed to open the app; the rest is stored the first time it is used.
const PRE="jozisec-voiceover-",NAME=PRE+"__V__",CORE=__CORE__,REST=__REST__;
const at=p=>new URL(p,self.registration.scope).href,HOME=at("index.html");
const print=async b=>[...new Uint8Array(await crypto.subtle.digest("SHA-256",b))].slice(0,16).map(x=>x.toString(16).padStart(2,"0")).join("");
// An update copies the files that did not change from the version already here and downloads only the others. A file that does not match its
// fingerprint (half published, or damaged on the way) stops the update: the old version keeps working and the browser tries again later.
async function install(){const c=await caches.open(NAME),old=[c];for(const n of await caches.keys())if(n.startsWith(PRE)&&n!==NAME)old.push(await caches.open(n));
  const one=async(p,sum,core)=>{let had=false;for(const o of old){const r=await o.match(at(p));if(!r)continue;had=true;const b=await r.clone().arrayBuffer();if(await print(b)===sum){if(o!==c)await c.put(at(p),r);return}}
    if(!core&&!had)return;const r=await fetch(new Request(at(p),{cache:"reload"}));if(!r.ok)throw new Error(p+" "+r.status);if(await print(await r.clone().arrayBuffer())!==sum)throw new Error(p+" does not match");await c.put(at(p),r)};
  const jobs=[...Object.entries(CORE).map(([p,s])=>[p,s,true]),...Object.entries(REST).map(([p,s])=>[p,s,false])];
  await Promise.all(Array.from({length:6},async()=>{for(let j;j=jobs.shift();)await one(...j)}));await self.skipWaiting()}
self.addEventListener("install",e=>e.waitUntil(install()));
// Only Voiceover's own old copies are removed. Other JoziSec apps share this web address and keep their files here too.
self.addEventListener("activate",e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n.startsWith(PRE)&&n!==NAME).map(n=>caches.delete(n)))).then(()=>self.clients.claim())));
// Sound and video players ask for a piece of a file at a time.
const part=async(q,r)=>{const m=/bytes=(\d+)-(\d*)/.exec(q.headers.get("range")||"");if(!m||r.status!==200)return r;const b=await r.blob(),a=+m[1],z=Math.min(m[2]?+m[2]:b.size-1,b.size-1);return new Response(b.slice(a,z+1),{status:206,headers:{"content-type":r.headers.get("content-type")||"","content-range":`bytes ${a}-${z}/${b.size}`,"content-length":String(z-a+1),"accept-ranges":"bytes"}})};
// GitHub's website can't send these two headers, so they are added here. Only on Android phones: computers use the graphics card, and iPhones run short of memory with it.
const CORES=/Android/i.test(navigator.userAgent),more=r=>{if(!CORES||!r.ok)return r;const h=new Headers(r.headers);h.set("Cross-Origin-Opener-Policy","same-origin");h.set("Cross-Origin-Embedder-Policy","require-corp");h.set("Cross-Origin-Resource-Policy","same-origin");return new Response(r.body,{status:r.status,statusText:r.statusText,headers:h})};
// A second lock beside the page's own rules, which don't reach background workers: nothing may be sent anywhere, and only the official voice pages may be read.
const VOICE_PAGES=/^https:\/\/([a-z0-9.-]+\.)?(huggingface\.co|hf\.co)$/;
self.addEventListener("fetch",e=>{const q=e.request,u=new URL(q.url);
  if(/^https?:$/.test(u.protocol)&&(u.origin!==location.origin?q.method!=="GET"&&q.method!=="HEAD"||!VOICE_PAGES.test(u.origin):q.method!=="GET"&&q.method!=="HEAD"))return e.respondWith(Response.error());
  if(q.method!=="GET"||u.origin!==location.origin||!u.href.startsWith(self.registration.scope)||/\/model\/.*\.bin$/.test(u.pathname))return;
  e.respondWith((async()=>{const c=await caches.open(NAME),key=q.mode==="navigate"?HOME:u.origin+u.pathname,h=await c.match(key);if(h)return more(await part(q,h));
    const r=await fetch(q.headers.has("range")?new Request(u.href):q);if(r.ok&&r.status===200)c.put(key,r.clone()).catch(()=>{});return more(await part(q,r))})())});
