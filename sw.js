const cacheKey='yc-ocr-exp-v1:'+self.registration.scope;
const assets=['./','./index.html','./stock.js','./parser.js','./samples.js','./manifest.json','./screens.js','./order-import.js'];
self.addEventListener('install',e=>e.waitUntil(caches.open(cacheKey).then(c=>c.addAll(assets))));
self.addEventListener('fetch',e=>{
 if(e.request.method!=='GET'||!e.request.url.startsWith(self.registration.scope))return;
 e.respondWith((async()=>{
   const c=await caches.open(cacheKey);
   if(e.request.url.startsWith(self.registration.scope+'vendor/')){
     const hit=await c.match(e.request);if(hit)return hit;
     const r=await fetch(e.request);if(r.ok)try{await c.put(e.request,r.clone())}catch{}return r;
   }
   try{return await fetch(e.request)}catch{return await c.match(e.request)||(e.request.mode==='navigate'?await c.match('./index.html'):null)||Response.error()}
 })());
});
