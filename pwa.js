(function(){
"use strict";const status=document.getElementById("offlineStatus"),btn=document.getElementById("installApp"),help=document.getElementById("installHelp");let installPrompt=null;
const standalone=window.matchMedia("(display-mode: standalone)").matches||navigator.standalone===true;
const apple=/iPad|iPhone|iPod/.test(navigator.userAgent)||(navigator.platform==="MacIntel"&&navigator.maxTouchPoints>1);
if(apple&&!standalone)help.hidden=false;
if(standalone)status.textContent="Appen kjører fra hjemskjermen.";
window.addEventListener("beforeinstallprompt",event=>{event.preventDefault();installPrompt=event;btn.hidden=false});
window.addEventListener("appinstalled",()=>{btn.hidden=true;help.hidden=true;installPrompt=null;status.textContent="Spillet er installert."});
btn.addEventListener("click",async()=>{if(!installPrompt)return;try{await installPrompt.prompt();await installPrompt.userChoice}catch{}installPrompt=null;btn.hidden=true});
if(!("serviceWorker" in navigator)){status.textContent="Offline-støtte er ikke tilgjengelig i denne nettleseren.";return}
navigator.serviceWorker.register("./sw.js").then(async reg=>{
 await navigator.serviceWorker.ready;
 status.textContent=standalone?"Installert · offlinefiler er lagret.":"Offlinefiler er lagret. "+(apple?"Installer via Del-menyen i Safari.":"Installer via nettlesermenyen.");
 function showUpdate(){status.textContent="Ny versjon klar. Lukk alle RummyTummy-vinduer og åpne appen igjen etter at spillet er lagret."}
 if(reg.waiting)showUpdate();reg.addEventListener("updatefound",()=>{const worker=reg.installing;worker?.addEventListener("statechange",()=>{if(worker.state==="installed"&&navigator.serviceWorker.controller)showUpdate()})})
}).catch(()=>{status.textContent="Offline-støtte kunne ikke aktiveres. Spillet kan fortsatt brukes på nett."});
})();
