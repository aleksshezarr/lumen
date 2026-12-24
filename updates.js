
function offer(){
 if(!reg.waiting)return
 versionLabel.textContent='Новая версия готова. Сохраните результат перед перезапуском.'
 check.textContent='Обновить и перезапустить'
 $('#release').textContent='1.4.1 ↑'
}
function watch(){
 const worker=reg.installing
 if(worker)worker.addEventListener('statechange',()=>{
 if(worker.state==='installed')setTimeout(offer,50)
 if(worker.state==='redundant')versionLabel.textContent='Не удалось загрузить обновление.'
 })
}
check.onclick=async()=>{
 if(!reg){versionLabel.textContent='Откройте редактор по HTTPS при включённом интернете.';return}
 if(reg.waiting){
 await flush()
 if(layers.length&&(!db||written!==rev)){alert('Сначала сохраните результат и начните новый проект.');return}
 navigator.serviceWorker.addEventListener('controllerchange',()=>location.reload(),{once:true})
 reg.waiting.postMessage('activate');return
 }
 try{
 versionLabel.textContent='Проверяем…';await reg.update()
 versionLabel.textContent=reg.installing?'Загружаем обновление…':'Установлена актуальная версия 1.4.1'
 offer()
 }catch{versionLabel.textContent='Проверка не удалась. Проверьте интернет.'}
}
if(isSecureContext&&location.protocol!=='file:'&&'serviceWorker' in navigator){
 offline.textContent='Сохраняем редактор для работы без сети…'
 navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'}).then(r=>{
 reg=r;reg.addEventListener('updatefound',watch);watch();offer()
 return navigator.serviceWorker.ready
 }).then(()=>offline.textContent='✓ Редактор доступен без сети').catch(()=>offline.textContent='Офлайн-режим недоступен')
}

if(typeof document.getElementById==='function' && location.hostname.endsWith('.netlify.app')){
 const root=document.documentElement
 let badge,queued=false
 function reserveSpace(){
   queued=false
   const found=document.getElementById('nl-badge-frame') || document.querySelector('iframe[title*="Powered by Netlify" i]')
   if(found!==badge){
     if(badge)observer?.unobserve(badge)
     badge=found
     if(badge)observer?.observe(badge)
   }
   const box=badge?.getBoundingClientRect()
   const inset=box && box.height>0 && box.height<125 ? Math.ceil(innerHeight-box.top)+8 : 0
   root.style.setProperty('--badge-space',inset>0&&inset<160?Math.max(68,inset)+'px':'calc(70px + env(safe-area-inset-bottom,0px))')
 }
 function requestSpace(){if(!queued){queued=true;requestAnimationFrame(reserveSpace)}}
 const observer=typeof ResizeObserver==='function'?new ResizeObserver(requestSpace):null
 new MutationObserver(requestSpace).observe(document.body,{childList:true,subtree:true})
 window.addEventListener('resize',requestSpace)
 window.visualViewport?.addEventListener('resize',requestSpace)
 reserveSpace()
}
