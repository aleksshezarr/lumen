
const touches=new Map(),thumbs=new WeakMap()
const stage=$('main')
const groups=[
 ['Слои','▱',[0]],['Монтаж','✥',[1,5,7,18,19,21,22]],['Кисти','✎',[6,2,20]],['Цвет','◉',[3,4,9,10,11,12,23,24,25]],['Ретушь','✧',[8,13,14,15,16,17]]
]
const viewport={zoom:1,x:0,y:0},hud=$('#hud'),viewButton=$('#view'),fitButton=$('#fit'),foldButton=$('#fold'),expandButton=$('#expand')
let caption='',folded=false,expanded=false,viewOnly=false
function applyView(){
 const r=stage.getBoundingClientRect()
 const maxX=Math.max(0,(c.offsetWidth*viewport.zoom-r.width)/2)
 const maxY=Math.max(0,(c.offsetHeight*viewport.zoom-r.height)/2)
 viewport.x=Math.min(maxX,Math.max(-maxX,viewport.x))
 viewport.y=Math.min(maxY,Math.max(-maxY,viewport.y))
 c.style.transform=guide.style.transform='translate('+viewport.x+'px,'+viewport.y+'px) scale('+viewport.zoom+')'
 fitButton.textContent=Math.round(100*viewport.zoom)+'%'
}
function resetView(){
 Object.assign(viewport,{zoom:1,x:0,y:0});applyView()
}

const quickLogo=$('#quickLogo'),quickBox=$('#quickBox'),quickGrid=$('#quickGrid'),quickEdit=$('#quickEdit'),quickReset=$('#quickReset'),quickHelp=$('#quickHelp')
const quickKey='lumen.favorites.v1',quickDefaults=[0,5,6,2,3,22]
function readQuick(){
 try{
 const ids=JSON.parse(localStorage.getItem(quickKey))
 if(Array.isArray(ids)&&ids.length&&ids.length<=8&&ids.every(id=>Number.isInteger(id)&&id>=0&&id<modes.length))return [...new Set(ids)]
 }catch{}
 return quickDefaults.slice()
}
let quickIds=readQuick(),quickDraft=null

const catalog=[
 ['Слои и объекты',[0,7,21]],['Геометрия',[1,18,22]],['Выделение и маски',[5,2]],
 ['Рисование',[6,20]],['Коррекция',[3,4,9,10,23,24,25]],['Эффекты',[11,12,19]],['Ретушь',[8,13,14,15,16,17]]
]
const sections=$('#sections')
let page=0,recent=[]
try{const ids=JSON.parse(localStorage.getItem('lumen.recent'));if(Array.isArray(ids))recent=[...new Set(ids.filter(id=>Number.isInteger(id)&&modes[id]))].slice(0,8)}catch{}
function rememberTool(id){
 recent=[id,...recent.filter(x=>x!==id)].slice(0,8)
 try{localStorage.setItem('lumen.recent',JSON.stringify(recent))}catch{}
}
Array.from(sections.children).forEach((b,i)=>b.onclick=()=>{page=i;$('#toolSearch').value='';paintQuick()})
function launchQuick(id){
 if(!layers.length||touches.size||stroke||drag)return
 rememberTool(id);quickBox.close();mode=id;viewOnly=expanded=folded=false;ui();draw()
 const active=panel.querySelector?.('.tabs .on')
 if(active)active.parentNode.scrollLeft=Math.max(0,active.offsetLeft-12)
}
function paintQuick(){
 const editing=!!quickDraft
 quickEdit.textContent=editing?'Сохранить':'Настроить избранное'
 quickReset.hidden=!editing
 $('#quickExit').textContent=editing?'Отмена':'Закрыть'
 quickHelp.textContent=editing?'Стрелки меняют порядок разделов. Избранное · '+quickDraft.length+' из 8':'Нажмите на инструмент, чтобы открыть его.'
 quickGrid.innerHTML=''
 const q=$('#toolSearch').value||''
 showDock()
 sections.hidden=editing
 Array.from(sections.children).forEach((b,i)=>b.setAttribute('aria-pressed',String(i===page&&!q)))
 const results=editing||q?findTools(q):page===1?quickIds:page===2?recent:catalog.flatMap(g=>g[1])
 if(!results.length)quickHelp.textContent=q?'Инструменты не найдены':'Здесь появятся последние 8 инструментов.'
 for(const id of results){
 if(!editing&&!q&&!page){
 const group=catalog.find(g=>g[1][0]===id)
 if(group)quickGrid.appendChild(document.createElement('b')).textContent=group[0]
 }
 const item=document.createElement('button')
 const title=id===1?'Двигать':id===8?'Штамп':modes[id]
 item.textContent=title
 if(editing){
 const sync=()=>{const on=quickDraft.includes(id);item.setAttribute('aria-pressed',String(on));item.textContent=(on?'✓ ':'')+title}
 sync()
 item.onclick=()=>{
 if(quickDraft.includes(id))quickDraft=quickDraft.filter(x=>x!==id)
 else if(quickDraft.length<8)quickDraft.push(id)
 else{quickHelp.textContent='Уже выбрано 8. Снимите одну отметку.';return}
 sync();quickHelp.textContent='Выбрано '+quickDraft.length+' из 8'
 }
 }else{item.onclick=()=>launchQuick(id);if(mode===id&&!viewOnly)item.className='on'}
 quickGrid.append(item)
 }
 quickGrid.scrollTop=0
}
quickLogo.onclick=()=>{
 if(!layers.length||touches.size||stroke||drag)return
 $('#toolSearch').value='';quickDraft=null;paintQuick();quickBox.showModal()
}
$('#toolSearch').oninput=paintQuick
quickEdit.onclick=()=>{
 $('#toolSearch').value=''
 if(!quickDraft){quickDraft=quickIds.slice();paintQuick();return}
 if(!quickDraft.length){quickHelp.textContent='Выберите хотя бы один инструмент.';return}
 quickIds=quickDraft;quickDraft=null;paintQuick()
 try{localStorage.setItem(quickKey,JSON.stringify(quickIds))}catch{quickHelp.textContent='Список сохранён только до закрытия страницы.'}
}
quickReset.onclick=()=>{quickDraft=quickDefaults.slice();paintQuick()}
$('#quickExit').onclick=()=>quickBox.close()
function layout(){
 $('#closeWork').disabled=!layers.length
 quickLogo.hidden=false

 hud.hidden=false
 panel.classList.toggle("drawer",mode===0)
 document.body.classList.toggle('expanded',expanded)
 panel.hidden=folded||viewOnly||expanded
 foldButton.hidden=expanded||viewOnly
 foldButton.textContent=folded?'⌃':'⌄'
 foldButton.setAttribute('aria-label',folded?'Развернуть настройки':'Свернуть настройки')
 expandButton.textContent=expanded?'↙':'⛶'
 expandButton.setAttribute('aria-label',expanded?'Вернуть панели':'Фокус — на весь экран')
 viewButton.classList.toggle('on',viewOnly)
 viewButton.textContent=viewOnly?'Холст ✓':'Холст'
 viewButton.setAttribute('aria-pressed',String(viewOnly))
 if(viewOnly)$('#info').textContent='1 палец — сдвиг холста · 2 — масштаб'
 applyView()
}
function toolbarHighlight(){for(const b of bar.children)b.classList.remove('on')}
function selectGroup(i){
 if(touches.size||stroke||drag)return
 const list=groups[i][2]
 if(list.includes(mode)&&!viewOnly)folded=!folded
 else{folded=false;if(!list.includes(mode))mode=list[0]}
 if(!folded)rememberTool(mode);viewOnly=false;ui()
}
function toolbar(){
 dockOrder.forEach(i=>{const [title,icon,list]=groups[i]
 const b=document.createElement('button')
 b.dataset.icon=icon;b.textContent=title
 b.className=list.includes(mode)&&!viewOnly?'on':''
 b.onclick=()=>selectGroup(i);bar.append(b)
 })
 const list=groups.find(g=>g[2].includes(mode))[2]
 if(list.length>1){
 const tabs=panel.appendChild(document.createElement('nav'));tabs.className=list.length>3?'tabs colorTabs':'tabs'
 for(const id of list)btn(tabs,id===1?'Двигать':id===4?'Оттенки':id===8?'Штамп':modes[id],()=>{rememberTool(id);mode=id;folded=false},mode===id)
 }
 panel.scrollTop=0
}
function toggleView(){
 if(stroke||drag||touches.size)return
 viewOnly=!viewOnly
 if(viewOnly){layout();toolbarHighlight()}
 else {layout();ui()}
}
viewButton.onclick=toggleView
fitButton.onclick=resetView
foldButton.onclick=()=>{folded=!folded;layout()}
expandButton.onclick=()=>{expanded=!expanded;layout()}
window.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&expanded){expanded=false;layout()}
})
window.addEventListener('resize',()=>{if(layers.length)applyView()})
if(typeof ResizeObserver==='function')new ResizeObserver(()=>{if(layers.length)applyView()}).observe(stage)
function viewPoint(e){
 if(!viewOnly)return point(e)
 const r=stage.getBoundingClientRect()
 return {x:e.clientX-r.left-r.width/2,y:e.clientY-r.top-r.height/2}
}
function moveView(){
 const p=base.p,q=measure(),v=base.viewport
 const zoom=Math.min(8,Math.max(1,v.zoom*(p.d?q.d/p.d:1)))
 viewport.x=q.x-(p.x-v.x)*zoom/v.zoom
 viewport.y=q.y-(p.y-v.y)*zoom/v.zoom
 viewport.zoom=zoom;applyView()
}
function quiet(value){document.body.classList.toggle('quiet',value)}
stage.addEventListener('pointerdown',e=>{
 if(layers.length&&!viewOnly&&!current().hidden&&mode!==7)quiet(true)
})
for(const type of ['pointerup','pointercancel','lostpointercapture','blur'])window.addEventListener(type,()=>{if(!touches.size&&!stroke&&!drag)quiet(false)})

let base,frame,changed=false
function point(e){
 const b=c.getBoundingClientRect()
 return {x:(e.clientX-b.left)*c.width/b.width,y:(e.clientY-b.top)*c.height/b.height}
}
function measure(){
 const [a,b=a]=touches.values(),dx=b.x-a.x,dy=b.y-a.y
 return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.hypot(dx,dy),r:Math.atan2(dy,dx)}
}
function anchor(){base={p:measure(),layer:{...current()},viewport:{...viewport},others:linked&&current().folder?layers.filter(a=>a!==current()&&!restricted(a)&&a.folder===current().folder).map(a=>[a,{...a}]):[]}}
function transform(){
 if(viewOnly)return moveView()
 if(restricted(current()))return
 if(touches.size===1&&mode!==1)return
 if(!changed){mark(base.others.length?'Монтаж папки':'Движение слоя');changed=true}
 const {p,layer:l}=base,q=measure(),k=p.d?q.d/p.d:1,r=p.d?q.r-p.r:0
 const z=Math.max(1,Math.min(Math.max(1600,l.z),l.z*k)),s=z/l.z
 const x=l.x-p.x,y=l.y-p.y
 Object.assign(current(),{x:q.x+s*(x*Math.cos(r)-y*Math.sin(r)),y:q.y+s*(x*Math.sin(r)+y*Math.cos(r)),z,angle:((l.angle+r*180/Math.PI+900)%360)-180})
 if(snapOn&&mode===1&&!base.others.length)snapLayer(current())
 for(const [item,start] of base.others){
 const dx=start.x-p.x,dy=start.y-p.y
 Object.assign(item,{x:q.x+s*(dx*Math.cos(r)-dy*Math.sin(r)),y:q.y+s*(dx*Math.sin(r)+dy*Math.cos(r)),z:start.z*s,angle:((start.angle+r*180/Math.PI+900)%360)-180})
 }
 $('#info').textContent='Слой '+current().id+' · '+Math.round(z)+'% · '+Math.round(current().angle)+'°'
 if(!frame)frame=requestAnimationFrame(()=>{frame=0;draw()})
}

c.onpointermove=e=>cropDrag?dragCrop(e):stroke?advance(e):move(e)
c.onlostpointercapture=c.onpointercancel=c.onpointerup=e=>{if(cropDrag?.id===e.pointerId)cropDrag=null;endTool(e);if(drag?.id===e.pointerId){drag=null;quiet(false);scheduleSave()}}
function allowed(){return !before&&layers.length&&(viewOnly||(!restricted(current())&&![22,23,24].includes(mode)&&((mode<5||(mode>=9&&mode<=12)||mode>=18)&&mode!==2&&!current().hidden)))}
function finishGesture(){
 quiet(false)
 touches.clear()
 if(changed){cancelAnimationFrame(frame);frame=0;changed=false;ui();draw()}
}
function syncFingers(e){
 if(!allowed())return
 if(e.cancelable)e.preventDefault()
 const list=Array.from(e.targetTouches).slice(0,2)
 if(!list.length){finishGesture();return}
 const reset=list.length!==touches.size||list.some(t=>!touches.has(t.identifier))
 if(reset)touches.clear()
 for(const t of list)touches.set(t.identifier,viewPoint(t))
 if(reset)anchor()
 else if(e.type==='touchmove')transform()
}
const nativeTouch='ontouchstart' in window || typeof TouchEvent!=='undefined' && navigator.maxTouchPoints>0
if(nativeTouch){
 for(const type of ['touchstart','touchmove','touchend','touchcancel'])
 stage.addEventListener(type,syncFingers,{passive:false})
}
stage.addEventListener('gesturestart',e=>{if(allowed())e.preventDefault()},{passive:false})
stage.onpointerdown=e=>{
 if(!allowed()||touches.size>=2||(nativeTouch&&e.pointerType==='touch'))return
 stage.setPointerCapture(e.pointerId)
 touches.set(e.pointerId,viewPoint(e));anchor()
}
stage.onpointermove=e=>{
 if((nativeTouch&&e.pointerType==='touch')||!touches.has(e.pointerId))return
 touches.set(e.pointerId,viewPoint(e));transform()
}
stage.onlostpointercapture=stage.onpointercancel=stage.onpointerup=e=>{
 if((nativeTouch&&e.pointerType==='touch')||!touches.delete(e.pointerId))return
 if(touches.size)anchor();else finishGesture()
}
window.addEventListener('blur',()=>{drag=null;finishGesture()})
const importSize=$('#importSize'),quality=$('#quality'),exportSize=$('#exportSize')
let limit=2048
try{if(localStorage.getItem('lumen-resolution')==='4096')limit=4096}catch{}
importSize.value=String(limit)
importSize.onchange=()=>{
 limit=+importSize.value
 try{localStorage.setItem('lumen-resolution',String(limit))}catch{}
}