(function(){
"use strict";const status=document.getElementById("offlineStatus"),btn=document.getElementById("installApp");let installPrompt=null;
window.addEventListener("beforeinstallprompt",event=>{event.preventDefault();installPrompt=event;btn.hidden=false});
window.addEventListener("appinstalled",()=>{btn.hidden=true;installPrompt=null;status.textContent="Spillet er installert."});
btn.addEventListener("click",async()=>{if(!installPrompt)return;try{await installPrompt.prompt();await installPrompt.userChoice}catch{}installPrompt=null;btn.hidden=true});
if(!("serviceWorker" in navigator)){status.textContent="Nettleseren støtter ikke offline-installasjon.";return}
navigator.serviceWorker.register("./sw.js").then(()=>navigator.serviceWorker.ready).then(()=>{status.textContent="Offlinefiler er lagret. Installer via nettlesermenyen hvis installasjonsknappen ikke vises."}).catch(()=>{status.textContent="Offline-støtte kunne ikke aktiveres. Spillet kan fortsatt brukes på nett."});
})();
