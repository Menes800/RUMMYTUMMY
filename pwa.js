(function(){
"use strict";
const status=document.getElementById("offlineStatus"),btn=document.getElementById("installApp"),help=document.getElementById("installHelp"),update=document.getElementById("refreshAppBtn"),note=document.getElementById("refreshAppStatus");
let installPrompt=null,reg=null,busy=false,applying=false,reloadTimer=null;
const standalone=window.matchMedia("(display-mode: standalone)").matches||navigator.standalone===true;
const apple=/iPad|iPhone|iPod/.test(navigator.userAgent)||(navigator.platform==="MacIntel"&&navigator.maxTouchPoints>1);
if(help&&apple&&!standalone)help.hidden=false;
if(standalone)status.textContent="Appen kjører fra hjemskjermen.";
window.addEventListener("beforeinstallprompt",e=>{e.preventDefault();installPrompt=e;btn.hidden=false});
window.addEventListener("appinstalled",()=>{btn.hidden=true;if(help)help.hidden=true;installPrompt=null;status.textContent="Spillet er installert."});
btn.addEventListener("click",async()=>{if(!installPrompt)return;try{await installPrompt.prompt();await installPrompt.userChoice}catch{}installPrompt=null;btn.hidden=true});
function ready(){if(applying)return;update.textContent="Oppdater nå";note.textContent="Ny versjon er klar. Trykk for å installere.";update.disabled=false}
function reset(message){busy=false;applying=false;clearTimeout(reloadTimer);update.disabled=false;update.textContent="Søk etter oppdatering";note.textContent=message}
function watch(worker){if(!worker)return;const changed=()=>{if(worker.state==="installed"&&reg.waiting&&navigator.serviceWorker.controller)ready()};worker.addEventListener("statechange",changed);changed()}
function waitForInstall(worker){return new Promise(resolve=>{if(!worker||["installed","activated","redundant"].includes(worker.state)){resolve();return}const done=()=>{clearTimeout(timeout);worker.removeEventListener("statechange",check);resolve()};const check=()=>{if(["installed","activated","redundant"].includes(worker.state))done()};const timeout=setTimeout(done,15000);worker.addEventListener("statechange",check);check()})}
if(!("serviceWorker" in navigator)){status.textContent="Offline-støtte er ikke tilgjengelig.";update.disabled=true;note.textContent="Nettleseren støtter ikke appoppdatering.";return}
navigator.serviceWorker.addEventListener("controllerchange",()=>{if(!applying)return;clearTimeout(reloadTimer);window.location.reload()});
navigator.serviceWorker.register("./sw.js",{updateViaCache:"none"}).then(async r=>{
 reg=r;r.addEventListener("updatefound",()=>watch(r.installing));watch(r.installing);
 await navigator.serviceWorker.ready;
 status.textContent=standalone?"Installert · offlinefiler er lagret.":"Offlinefiler er lagret. "+(apple?"Installer via Del-menyen i Safari.":"Installer via nettlesermenyen.");
 update.disabled=false;if(r.waiting&&navigator.serviceWorker.controller)ready();
}).catch(()=>{status.textContent="Offline-støtte kunne ikke aktiveres. Spillet kan fortsatt brukes på nett.";note.textContent="Oppdatering ikke tilgjengelig. Åpne appen på nytt.";update.disabled=true});
update.addEventListener("click",async()=>{
 if(!reg||busy||applying)return;
 if(!navigator.onLine){note.textContent="Ingen nettforbindelse. Koble til nett og prøv igjen.";return}
 if(reg.waiting&&navigator.serviceWorker.controller){
  const warning=document.getElementById("saveWarning");
  if(warning&&!warning.hidden){note.textContent="Lagring mislyktes. Eksporter en sikkerhetskopi før du oppdaterer.";return}
  applying=true;update.disabled=true;note.textContent="Installerer oppdatering …";
  reloadTimer=setTimeout(()=>reset("Oppdateringen kunne ikke fullføres. Lukk appen og åpne den på nytt."),20000);
  try{reg.waiting.postMessage({type:"SKIP_WAITING"})}catch{reset("Kunne ikke installere. Prøv igjen.")}return
 }
 busy=true;update.disabled=true;note.textContent="Sjekker etter oppdatering …";
 try{
  await reg.update();
  if(reg.installing)await waitForInstall(reg.installing);
  busy=false;
  if(reg.waiting&&navigator.serviceWorker.controller){ready();return}
  if(reg.installing){reset("Oppdateringen er ikke ferdig lastet ned. Sjekk på nytt.");return}
  if(!navigator.serviceWorker.controller){reset("Appen klargjøres. Sjekk igjen etter at den er åpnet på nytt.");return}
  reset("Ingen ny appversjon funnet. Du har nyeste tilgjengelige versjon.");
 }catch{reset("Kunne ikke sjekke etter oppdatering. Kontroller nettet og prøv igjen.")}
});
})();
