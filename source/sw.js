// Keeps JoziSec Voiceover working without internet. It only stores this site's own files.
// The voices are kept separately by the app and are never touched here.
"use strict";
const NAME="jozisec-voiceover-__V__",CORE=__CORE__;
self.addEventListener("install",e=>e.waitUntil(caches.open(NAME).then(c=>c.addAll(CORE.map(u=>new Request(u,{cache:"reload"})))).then(()=>self.skipWaiting())));
self.addEventListener("activate",e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n.startsWith("jozisec-voiceover-")&&n!==NAME).map(n=>caches.delete(n)))).then(()=>self.clients.claim())));
const part=async(q,r)=>{const m=/bytes=(\d+)-(\d*)/.exec(q.headers.get("range")||"");if(!m||r.status!==200)return r;const b=await r.blob(),a=+m[1],z=Math.min(m[2]?+m[2]:b.size-1,b.size-1);return new Response(b.slice(a,z+1),{status:206,headers:{"content-type":r.headers.get("content-type")||"","content-range":`bytes ${a}-${z}/${b.size}`,"content-length":String(z-a+1),"accept-ranges":"bytes"}})};
self.addEventListener("fetch",e=>{const q=e.request,u=new URL(q.url);if(q.method!=="GET"||u.origin!==location.origin||!u.href.startsWith(self.registration.scope)||/\/model\/.*\.bin$/.test(u.pathname))return;
  e.respondWith((async()=>{const c=await caches.open(NAME),key=q.mode==="navigate"?new URL("./index.html",self.registration.scope).href:u.origin+u.pathname,h=await c.match(key);if(h)return part(q,h);
    const r=await fetch(q.headers.has("range")?new Request(u.href):q);if(r.ok&&r.status===200)c.put(key,r.clone()).catch(()=>{});return part(q,r)})())});
