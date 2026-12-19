const cacheName='localpdf-'+self.registration.scope+'-VERSION'
const files=ASSETS
self.addEventListener('install',e=>e.waitUntil(caches.open(cacheName).then(c=>c.addAll(files))))
self.addEventListener('activate',e=>e.waitUntil((async()=>{
  for(const key of await caches.keys())
    if(key.startsWith('localpdf-'+self.registration.scope+'-')&&key!==cacheName)await caches.delete(key)
  await self.clients.claim()
})()))
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET'||!e.request.url.startsWith(self.registration.scope))return
  e.respondWith(caches.open(cacheName).then(async c=>(await c.match(e.request))||fetch(e.request)))
})