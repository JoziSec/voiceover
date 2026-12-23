// Website only: works without internet, can be installed, and says when a newer version is ready.
"use strict";
{
const $=i=>document.getElementById(i),app=matchMedia("(display-mode: standalone)").matches||navigator.standalone===true,ua=navigator.userAgent;
if("serviceWorker" in navigator){let had=!!navigator.serviceWorker.controller,reg=null,last=Date.now();
  navigator.serviceWorker.register("sw.js",{updateViaCache:"none"}).then(r=>{reg=r;
    // An update that was refused (its files were still being published) is tried again after a minute, then after longer and longer waits.
    let wait=6e4;const mind=w=>w?.addEventListener("statechange",()=>{if(w.state==="activated")w.fine=true;else if(w.state==="redundant"&&!w.fine){setTimeout(()=>r.update().catch(()=>{}),wait);wait=Math.min(wait*2,18e5)}});
    mind(r.installing);r.addEventListener("updatefound",()=>mind(r.installing))}).catch(()=>{});
  // An installed app can stay open for days, so it also looks for a new version when you come back to it, at most every half hour.
  const look=()=>{if(!reg||document.hidden||!navigator.onLine||Date.now()-last<18e5)return;last=Date.now();reg.update().catch(()=>{})};
  document.addEventListener("visibilitychange",look);addEventListener("online",look);setInterval(look,6e5);
  // The new version is already on this device when this shows. Nothing changes until you press Update.
  navigator.serviceWorker.addEventListener("controllerchange",()=>{if(!had){had=true;return}if($("fresh")||$("reload").disabled)return;
    const d=document.createElement("div"),t=document.createElement("span"),b=document.createElement("button"),x=document.createElement("button");d.id="fresh";d.setAttribute("role","status");
    t.textContent=$("ed").hidden?"A new version is ready.":"A new version is ready. Your script is kept, but the video closes.";
    b.type=x.type="button";b.className="primary";b.textContent="Update";b.onclick=()=>location.reload();x.className="ghost";x.textContent="Later";x.onclick=()=>d.remove();d.append(t,b,x);document.body.append(d)})}
// The button is always there until the app is installed. If the browser can't do it for us, it says where to find it.
let ask=null;addEventListener("beforeinstallprompt",e=>{e.preventDefault();ask=e});
addEventListener("appinstalled",()=>{ask=null;$("instb").hidden=true;$("insts").textContent="Installed. Open it from your apps or home screen."});
$("inst").hidden=app;
$("instb").onclick=async()=>{const m=$("insts");if(ask){const a=ask;ask=null;a.prompt();const r=await a.userChoice.catch(()=>null);if(r?.outcome!=="accepted")m.textContent="Not installed. You can also install it from your browser's menu.";return}
  m.textContent=/iPhone|iPad|iPod/.test(ua)||(/Mac/.test(navigator.platform)&&navigator.maxTouchPoints>1)?"Tap Share, then Add to Home Screen.":
    /Android/.test(ua)?"Open the browser menu (three dots), then tap Add to Home screen or Install app.":
    /Firefox/.test(ua)?"Firefox can't install apps on a computer. Open this page in Chrome or Edge to install it.":
    /Edg\//.test(ua)?"Open the menu (three dots), then Apps, then Install this site as an app.":
    /Chrome\//.test(ua)?"Click the install icon at the right of the address bar, or open the menu (three dots), then Cast, save and share, then Install page as app.":
    /Safari/.test(ua)?"Open the File menu, then click Add to Dock.":"Look for Install in your browser's menu."};
}
