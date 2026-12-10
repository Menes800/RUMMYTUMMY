/* V4 offline shell; only same-origin requests inside the game scope. */
const CACHE="rummytummy-v10.2.2";
const SHELL=["./","./index.html","./styles.css?v=10.2.2","./rules.js?v=10.2.2","./ai.js?v=10.2.2","./career.js?v=10.2.2","./competition.js?v=10.2.2","./experience.js?v=10.2.2","./premium.js?v=10.2.2","./game.js?v=10.2.2","./pwa.js?v=10.2.2","./manifest.webmanifest","./icon.svg","./icon-192.png","./icon-512.png"];
self.addEventListener("install",event=>event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(SHELL.map(url=>new Request(url,{cache:"reload"}))))));
self.addEventListener("activate",event=>event.waitUntil((async()=>{for(const key of await caches.keys())if(key.startsWith("rummytummy-")&&key!==CACHE)await caches.delete(key);await self.clients.claim()})()));
self.addEventListener("fetch",event=>{const req=event.request,url=new URL(req.url);if(req.method!=="GET"||url.origin!==self.location.origin||!url.href.startsWith(self.registration.scope))return;
if(req.mode==="navigate"){event.respondWith((async()=>{try{const response=await fetch(req);if(response.ok)return response;throw Error("Network unavailable")}catch{return await caches.match(new URL("./index.html",self.registration.scope).href)||Response.error()}})());return}
event.respondWith((async()=>{const hit=await caches.match(req);if(hit)return hit;return fetch(req)})())});

self.addEventListener("message",event=>{if(event.data?.type==="SKIP_WAITING")event.waitUntil(self.skipWaiting())});
