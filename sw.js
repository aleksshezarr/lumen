const key='lumen-studio-1.5.0'
const assets=["./smart.js","./batch.js","./workspace.js","./editor.css","./core.js","./objects.js","./selection.js","./brushes.js","./color.js","./editor.js","./navigation.js","./output.js","./projects.js","./updates.js",'./index.html','./manifest.json','./icon180.png','./icon192.png','./icon512.png']
self.addEventListener('install',e=>e.waitUntil(caches.open(key).then(c=>c.addAll(assets.map(x=>new Request(x,{cache:'reload'}))))))
self.addEventListener('message',e=>{if(e.data==='activate')e.waitUntil(self.skipWaiting())})
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 for(const k of await caches.keys())if(k.startsWith('lumen-studio-')&&k!==key)await caches.delete(k)
 await self.clients.claim()
})()))
self.addEventListener('fetch',e=>{
 if(e.request.method!=='GET'||!e.request.url.startsWith(self.registration.scope))return
 const url=e.request.mode==='navigate'?'./index.html':e.request
 e.respondWith(caches.open(key).then(async c=>(await c.match(url))||fetch(e.request)))
})
