
const settingsDialog=$('#settings'),statusText=$('#saved'),blobs=new WeakMap()
let db,timer,rev=0,written=0,loading=true,saving=Promise.resolve()
function status(s){statusText.hidden=false;statusText.textContent=s}
function request(req){return new Promise((ok,bad)=>{req.onsuccess=()=>ok(req.result);req.onerror=()=>bad(req.error)})}
const libraryDialog=$('#projects'),cards=$('#cards'),transfer=$('#transfer')
let projectId='',projectName='',busy=false,downloadLink=''
const uid=()=>Date.now().toString(36)+'-'+Math.random().toString(36).slice(2)
const cleanName=name=>String(name||'').trim().slice(0,60)||'Без названия'
function readKey(k){return request(db.transaction('draft').objectStore('draft').get(k))}
function writeEntries(entries){
 return new Promise((ok,bad)=>{
 const tx=db.transaction('draft','readwrite'),store=tx.objectStore('draft')
 tx.oncomplete=ok;tx.onabort=()=>bad(tx.error)
 try{for(const [k,v] of entries)if(v===null)store.delete(k);else store.put(v,k)}
 catch(e){tx.abort();bad(e)}
 })
}
function infoFor(data){
 const {id,name,width,height,thumb,updated}=data
 return {id,name,width,height,thumb,updated,count:data.layers.length}
}
function commit(data,active=true){
 const items=[['work:'+data.id,data],['meta:'+data.id,infoFor(data)]]
 if(active)items.push(['current',{active:data.id}])
 return writeEntries(items)
}
function miniature(){
 const scale=Math.min(1,240/Math.max(c.width,c.height)),a=surface(c.width*scale,c.height*scale)
 a.getContext('2d').drawImage(c,0,0,a.width,a.height)
 return a.toDataURL('image/png')
}
function scheduleSave(){
 if(stroke||loading||!layers.length||touches.size||drag)return
 if(!projectId){projectId=uid();projectName='Проект '+new Date().toLocaleString('ru-RU',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})}
 if(!db){status('Без автосохранения · скачайте .lumen');return}
 rev++;clearTimeout(timer);status('Сохраняем…');timer=setTimeout(flush,450)
}
async function snapshot(){
 if(before)stopBefore()
 const data={id:projectId,name:projectName,updated:Date.now(),thumb:miniature(),selectionState:selectionMemory(),width:c.width,height:c.height,idx,seq,layers:[]}
 for(const {a,...rest} of layers){
 if(!blobs.has(a))blobs.set(a,new Promise((ok,bad)=>a.toBlob(v=>v?ok(v):bad(Error('PNG')),'image/png')))
 try{data.layers.push({...rest,blob:await blobs.get(a)})}catch(e){blobs.delete(a);throw e}
 }
 return data
}
function flush(){
 if(before&&!document.hidden)return saving
 if(before)stopBefore()
 clearTimeout(timer)
 if(stroke||!db||!layers.length||written===rev)return saving
 const n=rev
 saving=saving.then(async()=>{
 if(n!==rev||written===n||stroke)return
 const data=await snapshot()
 if(n!==rev||stroke)return
 await safeCommit(data);written=n
 if(n===rev)status('✓ '+projectName+' · сохранено')
 }).catch(()=>status('Не удалось сохранить · скачайте .lumen'))
 return saving
}
window.addEventListener('pagehide',()=>flush())
document.addEventListener('visibilitychange',()=>{if(document.hidden)flush()})
async function restoreLayers(data){
 const restored=[]
 for(const {blob,...l} of data.layers){
 const src=URL.createObjectURL(blob),im=new Image()
 try{im.src=src;await im.decode()
 if(!im.width||!im.height||im.width>4096||im.height>4096)throw Error('Размер слоя не поддерживается')
 const a=surface(im.width,im.height)
 a.getContext('2d').drawImage(im,0,0);blobs.set(a,Promise.resolve(blob));restored.push({...l,a})
 }finally{URL.revokeObjectURL(src)}
 }
 return restored
}
function displayProject(data,restored){picking=null;
 if(baseline)baseline.width=0;baseline=null;measureId=0
 clearTimeout(timer);rev=written=0
 resetCrop();pipette=false;projectId=data.id;projectName=data.name;restoreMemory(data.selectionState)
 layers=restored;idx=data.idx;seq=data.seq
 c.width=data.width;c.height=data.height;c.hidden=bar.hidden=false;$('#start').hidden=true;$('#out').disabled=false
 mode=0;past=[];future=[];historyTitle='Начало сеанса';selection=[];clip=null;source=null;selecting=true;region=regionOwner=null;lastGrade=null;caption='';folderFilter='';linked=false;folded=expanded=viewOnly=false
 touches.clear();drag=stroke=null;resetView();buttons();ui();draw()
}
async function init(){
 file.disabled=true
 try{
 const open=indexedDB.open('lumen-local',1)
 open.onupgradeneeded=()=>open.result.createObjectStore('draft')
 db=await request(open)
 const latest=await readKey('current')
 if(!latest)return
 const legacy=!!latest.layers
 const data=legacy?{...latest,id:uid(),name:'Черновик 0.6',updated:Date.now()}:await readKey('work:'+latest.active)
 if(!data)return
 let restored
 try{restored=await restoreLayers(data)}catch(error){
 if(legacy)throw error
 const copy=await recoverCopy(data.id)
 displayProject(copy,await restoreLayers(copy));status('Открыта резервная копия');return
 }
 displayProject(data,restored)
 if(legacy){data.thumb=miniature();await commit(data)}
 status('✓ '+projectName+' · восстановлено')
 }catch{db=null;status('Автосохранение недоступно · экспортируйте проект')}
 finally{loading=false;file.disabled=false}
}
async function ensureSaved(){
 if(!layers.length)return
 if(nextDraw)draw()
 await flush()
 if(!db||written!==rev||stroke)throw Error('Сначала сохраните работу в файл .lumen. Для галереи необходимо свободное место в браузере.')
}
function control(parent,label,fn,active=false){
 const b=document.createElement('button');b.type='button';b.textContent=label
 if(active)b.className='on'
 b.onclick=()=>runTask(fn);parent.append(b);return b
}
async function runTask(fn){
 if(busy||loading)return
 busy=true
 try{await fn()}catch(e){alert(e.message||'Не удалось выполнить действие')}finally{busy=false}
}
function hideLibrary(){
 if(libraryDialog.open)libraryDialog.close()
 if(settingsDialog.open)settingsDialog.close()
}
async function openProject(data){
 await ensureSaved()
 const fresh=await restoreLayers(data)
 await writeEntries([['current',{active:data.id}]])
 hideLibrary();displayProject(data,fresh)
}
function makeCard(m){
 const card=document.createElement('article');card.className='workCard'
 const img=new Image();img.src=m.thumb;img.alt=''
 const title=document.createElement('strong');title.textContent=m.name
 const desc=document.createElement('small');desc.textContent=m.width+' × '+m.height+' · слоёв '+m.count+' · '+new Date(m.updated).toLocaleDateString('ru-RU')
 const details=document.createElement('div');details.append(title,desc)
 card.append(img,details)
 const actions=document.createElement('div');actions.className='actions';card.append(actions)
 const read=()=>readKey('work:'+m.id)
 control(actions,m.id===projectId?'Продолжить':'Открыть',async()=>{if(m.id===projectId)hideLibrary();else await openProject(await read())},m.id===projectId)
 control(actions,'Имя',async()=>{
 const name=prompt('Название проекта',m.name);if(!name?.trim())return
 const data=await read();data.name=cleanName(name);data.updated=Date.now()
 await commit(data,false)
 if(data.id===projectId){projectName=data.name;status('✓ '+projectName+' · сохранено')}
 await showProjects()
 })
 control(actions,'Копия',async()=>{
 const data=await read();await commit({...data,id:uid(),name:cleanName('Копия · '+data.name),updated:Date.now()},false);await showProjects()
 })
 control(actions,'Восстановить',async()=>{
 const copy=await recoverCopy(m.id);await openProject(copy)
 })
 control(actions,'Удалить',async()=>{
 if(m.id===projectId)return alert('Сначала закройте проект через меню «Люмен».')
 if(!confirm('Удалить проект «'+m.name+'» с устройства? Это нельзя отменить.'))return
 await writeEntries([['work:'+m.id,null],['meta:'+m.id,null],['recovery:'+m.id,null]]);await showProjects()
 })
 cards.append(card)
}
async function showProjects(){
 if(!libraryDialog.open)libraryDialog.showModal()
 cards.textContent='Загружаем…'
 try{await ensureSaved()}catch(e){cards.textContent=e.message;return}
 if(!db){cards.textContent='Хранилище недоступно';return}
 const items=await request(db.transaction('draft').objectStore('draft').getAll(IDBKeyRange.bound('meta:','meta:~')))
 cards.textContent=items.length?'':'Здесь появятся сохранённые работы'
 items.sort((a,b)=>b.updated-a.updated).forEach(makeCard)
}
function canvasData(width,height,name){
 return {id:uid(),name:cleanName(name),width,height,idx:0,seq:1,updated:Date.now()}
}
function blankLayer(a){
 return {id:1,a,x:a.width/2,y:a.height/2,z:100,angle:0,opacity:100,light:0,contrast:0,sat:0,temp:0,hue:0,strokes:[]}
}
$('#createCanvas').onclick=()=>runTask(async()=>{
 const w=Number($('#workWidth').value),h=Number($('#workHeight').value)
 if(![w,h].every(n=>Number.isInteger(n)&&n>0&&n<=4096))throw Error('Укажите целые размеры от 1 до 4096 пикселей.')
 await ensureSaved()
 const a=surface(w,h)
 if($('#whiteCanvas').checked){const b=a.getContext('2d');b.fillStyle='white';b.fillRect(0,0,w,h)}
 hideLibrary();displayProject(canvasData(w,h,$('#workName').value),[blankLayer(a)])
})
$('#menuPhoto').onchange=$('#newPhoto').onchange=async e=>{
 const photo=e.target.files[0];e.target.value=''
 if(!photo)return
 await runTask(async()=>{
 await ensureSaved()
 const im=new Image(),src=URL.createObjectURL(photo)
 try{im.src=src;await im.decode()
 const scale=Math.min(1,limit/Math.max(im.width,im.height)),a=surface(Math.round(im.width*scale),Math.round(im.height*scale))
 a.getContext('2d').drawImage(im,0,0,a.width,a.height)
 hideLibrary();displayProject(canvasData(a.width,a.height,photo.name.replace(/\.[^.]+$/,'')),[blankLayer(a)])
 }finally{URL.revokeObjectURL(src)}
 })
}

$('#fresh').onclick=$('#startProjects').onclick=()=>{
 $('#blankOptions').open=false;runTask(showProjects)
}
$('#openPhoto').onclick=()=>{if(!loading&&!busy)$('#menuPhoto').click()}
$('#openBlank').onclick=()=>runTask(async()=>{
 $('#blankOptions').open=true
 $('#workName').value=''
 await showProjects()
 libraryDialog.scrollTop=0
})
async function closeWork(){picking=null;
 if(!layers.length)return
 if(stroke||drag||pendingAI||touches.size)throw Error('Сначала завершите текущее действие.')
 stopBefore()
 await ensureSaved()
 if(!projectId||!(await readKey('meta:'+projectId)))throw Error('Не удалось подтвердить сохранение проекта. Работа остаётся открытой.')
 await writeEntries([['current',null]])
 clearTimeout(timer);rev=written=0
 if(nextDraw)cancelAnimationFrame(nextDraw)
 if(frame)cancelAnimationFrame(frame)
 frame=nextDraw=0;changed=false;base=null
 projectId=projectName='';layers=[];past=[];future=[];seq=idx=mode=0
 historyTitle='Начало сеанса';lastGrade=clip=source=null;selecting=true
 folderFilter=caption='';linked=folded=expanded=viewOnly=pipette=false
 measureId=0;resetCrop();restoreMemory(null);resetView()
 if(baseline)baseline.width=0
 baseline=null;tmp.width=guide.width=c.width=0
 c.hidden=guide.hidden=panel.hidden=bar.hidden=hud.hidden=quickLogo.hidden=statusText.hidden=true
 panel.innerHTML=bar.innerHTML=''
 $('#out').disabled=$('#closeWork').disabled=true
 $('#workLink').hidden=true;$('#info').textContent='Слои · Маски · Цветокоррекция'
 stage.classList.remove('editing');document.body.classList.remove('expanded','quiet')
 $('#start').hidden=false;buttons();hideLibrary()
}
$('#closeWork').onclick=()=>runTask(closeWork)


function bundle(data){
 const chunks=[],meta={format:'Lumen',version:1,name:data.name,width:data.width,height:data.height,idx:data.idx,seq:data.seq,layers:[]}
 for(const {blob,...props} of data.layers){meta.layers.push({...props,bytes:blob.size});chunks.push(blob)}
 packMasks(data,meta,chunks)
 const header=new TextEncoder().encode(JSON.stringify(meta)),len=new DataView(new ArrayBuffer(4))
 len.setUint32(0,header.length)
 return new Blob(['LUMEN07\n',len.buffer,header,...chunks],{type:'application/octet-stream'})
}
async function unpack(f){
 const invalid=()=>{throw Error('Повреждённый или неподдерживаемый файл .lumen')}
 if(f.size<12||f.size>300*1024*1024||await f.slice(0,8).text()!=='LUMEN07\n')invalid()
 const n=new DataView(await f.slice(8,12).arrayBuffer()).getUint32(0)
 if(!n||n>16*1024*1024||n+12>f.size)invalid()
 let data
 try{data=JSON.parse(await f.slice(12,12+n).text())}catch{invalid()}
 if(data?.format!=='Lumen'||![1,2].includes(data.version)||!Array.isArray(data.layers)||!data.layers.length||data.layers.length>100)invalid()
 if(![data.width,data.height].every(v=>Number.isInteger(v)&&v>0&&v<=4096)||!Number.isInteger(data.idx)||!data.layers[data.idx])invalid()
 let off=12+n,pixels=0
 const ids=new Set()
 for(const l of data.layers){
 if(!l||!Number.isSafeInteger(l.bytes)||l.bytes<24||off+l.bytes>f.size)invalid()
 if(!Number.isSafeInteger(l.id)||l.id<1||l.id>1e8||ids.has(l.id))invalid()
 ids.add(l.id)
 if(!['x','y','z','opacity','angle','light','contrast','sat','temp','hue'].every(k=>Number.isFinite(l[k])&&Math.abs(l[k])<1e8)||l.z<=0)invalid()
 if(l.title!=null&&typeof l.title!=='string')invalid()
 for(const k of ['outer','inner','glowRadius'])if(l[k]!=null&&(!Number.isFinite(l[k])||l[k]<0||l[k]>100))invalid()
 if(l.folder!=null&&typeof l.folder!=='string'||l.blend&&!Object.prototype.hasOwnProperty.call(blends,l.blend))invalid()
 if(!Array.isArray(l.strokes)||l.strokes.some(s=>!s||!Number.isFinite(s.size)||!Array.isArray(s.points)||s.points.some(p=>!Array.isArray(p)||p.length!==2||!p.every(Number.isFinite))))invalid()
 if(l.wb!=null&&(!Array.isArray(l.wb)||l.wb.length!==3||!l.wb.every(Number.isFinite)))invalid()
 if(l.outline!=null&&(!Number.isInteger(l.outline)||l.outline<0||l.outline>24))invalid()
 for(const prop of ['curves','hsl'])if(l[prop]!=null){
 if(typeof l[prop]!=='object'||Object.values(l[prop]).some(a=>!Array.isArray(a)||a.length!==(prop==='curves'?5:3)||!a.every(Number.isFinite)))invalid()
 }
 const png=f.slice(off,off+l.bytes,'image/png'),header=new DataView(await png.slice(0,24).arrayBuffer())
 const w=header.getUint32(16),h=header.getUint32(20)
 if(header.getUint32(0)!==0x89504e47||header.getUint32(4)!==0x0d0a1a0a||!w||!h||w>4096||h>4096)invalid()
 pixels+=w*h;if(pixels>64000000)throw Error('Проект слишком велик для импорта на телефоне.')
 off+=l.bytes;delete l.bytes;delete l.a;l.blob=png
 }
 if(data.version===1&&off!==f.size)invalid()
 const selectionState=await unpackMasks(data,f,off,invalid)
 return {selectionState,id:uid(),name:cleanName(data.name),width:data.width,height:data.height,idx:data.idx,seq:Math.max(...ids),layers:data.layers,updated:Date.now()}
}
$('#saveWork').onclick=()=>runTask(async()=>{
 if(!layers.length)return alert('Сначала откройте фото или создайте холст.')
 if(nextDraw)draw()
 const blob=bundle(await snapshot())
 await unpack(blob)
 if(downloadLink)URL.revokeObjectURL(downloadLink)
 const link=$('#workLink')
 link.href=downloadLink=URL.createObjectURL(blob)
 link.download=projectName.replace(/[^а-яёa-z0-9 _.-]/gi,'_')+'.lumen'
 link.textContent='Скачать '+link.download;link.hidden=false;link.click()
})
transfer.onchange=e=>{
 const f=transfer.files[0];transfer.value=''
 if(!f)return
 runTask(async()=>{
 await ensureSaved()
 const data=await unpack(f),restored=await restoreLayers(data)
 hideLibrary();displayProject(data,restored);await flush()
 })
}
function goHistory(pos){
 const all=[...past,state(),...future.slice().reverse()]
 const target=all[pos]
 past=all.slice(0,pos);future=all.slice(pos+1).reverse()
 load(target)
}
$('#timeTravel').onclick=()=>{
 if(!layers.length)return alert('Откройте проект')
 const list=$('#timeline');list.innerHTML=''
 const entries=[...past,state(),...future.slice().reverse()]
 for(let i=entries.length-1;i>=0;i--){
 const s=entries[i]
 control(list,(i===past.length?'✓ ':'')+i+' · '+s[2]+' · №'+s[1][s[0]].id,()=>{$('#historyBox').close();settingsDialog.close();goHistory(i)},i===past.length)
 }
 $('#historyBox').showModal()
}
let folderFilter='',linked=false,historyTitle='Начало сеанса'
function groupPanel(row,l){
 const names=[...new Set(layers.map(v=>v.folder).filter(Boolean))]
 if(!names.includes(folderFilter)||folderFilter!==l.folder)folderFilter=''
 const p=row()
 choose(p,['Все слои',...names],String(names.indexOf(folderFilter)+1),v=>{
 folderFilter=names[+v-1]||''
 if(folderFilter)idx=layers.findIndex(a=>a.folder===folderFilter)
 ui();draw()
 })
 if(l.protectedLayer)return
 btn(p,l.folder?'Папка · '+l.folder:'＋ Папка',()=>{
 const name=prompt('Папка слоя №'+l.id+'. Введите существующее имя для объединения. Пустое поле — убрать из папки.',l.folder||'')
 if(name===null)return
 mark('Папка слоя');l.folder=name.trim().slice(0,32);folderFilter=''
 })
 if(l.folder){
 const group=layers.filter(a=>a.folder===l.folder),visible=group.some(a=>!a.hidden)
 const q=row()
 btn(q,visible?'Скрыть папку':'Показать папку',()=>{mark('Видимость папки');group.forEach(a=>{if(!a.protectedLayer)a.hidden=visible})})
 btn(q,'Связать жесты',()=>linked=!linked,linked)
 }
}
init()
const versionLabel=$('#version'),check=$('#check'),offline=$('#offline')
let reg