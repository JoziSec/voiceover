// Website only: works without internet, can be installed, and says when a newer version is ready.
"use strict";
{
const $=i=>document.getElementById(i),app=matchMedia("(display-mode: standalone)").matches||navigator.standalone===true,ua=navigator.userAgent;
if("serviceWorker" in navigator){const had=!!navigator.serviceWorker.controller;
  navigator.serviceWorker.register("sw.js").catch(()=>{});
  navigator.serviceWorker.addEventListener("controllerchange",()=>{if(!had||$("fresh"))return;const d=document.createElement("div"),b=document.createElement("button");d.id="fresh";d.setAttribute("role","status");d.append("A new version is ready.");b.type="button";b.className="primary";b.textContent="Reload";b.onclick=()=>location.reload();d.append(b);document.body.append(d)})}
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
