/* V4 offline shell; only same-origin requests inside the game scope. */
const CACHE="rummytummy-v6.0";
const SHELL=["./","./index.html","./styles.css?v=6.0","./rules.js?v=6.0","./ai.js?v=6.0","./career.js?v=6.0","./competition.js?v=6.0","./experience.js?v=6.0","./game.js?v=6.0","./pwa.js?v=4.0","./manifest.webmanifest","./icon.svg"];
self.addEventListener("install",event=>event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(SHELL))));
self.addEventListener("activate",event=>event.waitUntil((async()=>{for(const key of await caches.keys())if(key.startsWith("rummytummy-")&&key!==CACHE)await caches.delete(key);await self.clients.claim()})()));
self.addEventListener("fetch",event=>{const req=event.request,url=new URL(req.url);if(req.method!=="GET"||url.origin!==self.location.origin||!url.href.startsWith(self.registration.scope))return;
if(req.mode==="navigate"){event.respondWith((async()=>{try{const response=await fetch(req);if(response.ok)return response;throw Error("Network unavailable")}catch{return await caches.match(new URL("./index.html",self.registration.scope).href)||Response.error()}})());return}
event.respondWith((async()=>{const hit=await caches.match(req);if(hit)return hit;return fetch(req)})())});
