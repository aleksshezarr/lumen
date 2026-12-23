
function objectControls(row,l){
 const line=row()
 btn(line,'Объекты',()=>runTask(showShelf))
 btn(line,'Выбрать слои',()=>{picking=new Set([l.id]);folderFilter=''})
 if(l.assetId&&!restricted(l))btn(row(),'Вернуть исходник объекта',()=>runTask(async()=>{
 const item=await readKey('objectInfo:'+l.assetId)
 if(!item)throw Error('Исходник не найден в библиотеке этого браузера.')
 if(current()!==l)return
 await insertObject(item,true)
}))
 if(l.areaMask&&!restricted(l))btn(row(),l.areaMask.anchor?'Связать маску со слоем':'Зафиксировать маску на холсте',()=>switchMask(l),!!l.areaMask.anchor)
}
function togglePick(i){
 const id=layers[i].id
 if(picking.has(id))picking.delete(id);else picking.add(id)
}
function pickControls(row){
 const line=row()
 btn(line,'Все',()=>picking=new Set(layers.map(l=>l.id)))
 btn(line,'Сбросить',()=>picking.clear())
 btn(line,'Отмена',()=>picking=null)
 const a=row()
 btn(a,'Объединить ('+picking.size+')',()=>mergePicked(false),true,picking.size<2)
 btn(a,'Копия',()=>mergePicked(true),false,picking.size<2)
 const note=row();note.textContent='«Копия» создаёт объединённый слой сверху и сохраняет исходники.'
}
function renderSubset(list,crop=false){
 const a=surface(c.width,c.height),b=a.getContext('2d')
 composite(list,b)
 if(crop){
 const im=b.getImageData(0,0,a.width,a.height)
 for(let i=0;i<area.length;i++)im.data[4*i+3]*=area[i]/255
 b.putImageData(im,0,0)
 }
 return a
}
function trimObject(a){
 const w=a.width,h=a.height,b=a.getContext('2d')
 let x=w,y=h,r=-1,bottom=-1
 for(let top=0;top<h;top+=128){
 const d=b.getImageData(0,top,w,Math.min(128,h-top)).data
 for(let j=3;j<d.length;j+=4)if(d[j]){
 const i=j>>2,u=i%w,v=top+Math.floor(i/w)
 if(u<x)x=u;if(u>r)r=u;if(v<y)y=v;if(v>bottom)bottom=v
 }
 }
 if(r<0){a.width=0;throw Error('Нет видимых пикселей. Проверьте выделение и видимость слоя.')}
 if(!x&&!y&&r===w-1&&bottom===h-1)return a
 const out=surface(r-x+1,bottom-y+1);out.getContext('2d').drawImage(a,-x,-y);a.width=0;return out
}
function mergePicked(copy){
 const chosen=layers.filter(l=>picking.has(l.id))
 if(chosen.length<2)return
 const start=layers.indexOf(chosen[0]),last=layers.indexOf(chosen.at(-1))
 if(chosen.some(l=>l.hidden))return alert('Покажите скрытые слои или снимите с них отметки.')
 if(!copy&&chosen.some(l=>l.protectedLayer))return alert('Сначала разблокируйте выбранные слои.')
 if(!copy&&last-start+1!==chosen.length)return alert('Выберите соседние слои или нажмите «Копия».')
 if(chosen.some(l=>l.clipBelow&&!chosen.includes(layers[layers.indexOf(l)-1])))return alert('Выберите основу обтравочной маски вместе с верхним слоем.')
 if(chosen[0].adjustment)return alert('Выберите также изображение под коррекцией.')
 if(!copy&&start&&chosen.some(l=>l.adjustment||l.blend&&l.blend!=='source-over'))return alert('Для сохранения наложения включите в выделение все слои снизу или сделайте копию.')
 const a=renderSubset(chosen)
 mark('Объединение слоёв')
 const result={...blankLayer(a),id:++seq,title:'Монтаж · '+chosen.length}
 if(copy){idx=layers.length;layers.push(result)}
 else{layers.splice(start,chosen.length,result);idx=start}
 picking=null;folderFilter=''
}
function asPNG(a){return new Promise((resolve,reject)=>a.toBlob(blob=>blob?resolve(blob):reject(Error('Не удалось создать PNG')),'image/png'))}
async function storeObject(name,folder,cut){
 const l=current()
 if(!db||!l||l.hidden||l.adjustment||cut&&!area)throw Error('Выберите видимый слой с изображением.')
 const a=trimObject(renderSubset([l],cut))
 const ratio=Math.min(1,144/Math.max(a.width,a.height)),mini=surface(a.width*ratio,a.height*ratio)
 mini.getContext('2d').drawImage(a,0,0,mini.width,mini.height)
 const id=uid(),meta={id,name:cleanName(name),folder:folder.trim().slice(0,32),width:a.width,height:a.height,thumb:mini.toDataURL(),updated:Date.now()}
 const blob=await asPNG(a);a.width=mini.width=0
 await writeEntries([['object:'+id,blob],['objectInfo:'+id,meta]])
 collection=meta.folder
 return meta
}
async function insertObject(item,replace=false){
 const original=current(),project=projectId
 const blob=await readKey('object:'+item.id)
 if(!blob)throw Error('Объект недоступен')
 const im=new Image(),src=URL.createObjectURL(blob)
 try{
 im.src=src;await im.decode()
 if(original!==current()||project!==projectId)return
 const a=surface(im.width,im.height)
 a.getContext('2d').drawImage(im,0,0);blobs.set(a,Promise.resolve(blob))
 if(replace){
 const l=current()
 if(restricted(l))throw Error('Выберите незаблокированный слой.')
 if((l.areaMask||l.strokes.length||l.maskFade||l.maskInverse)&&(a.width!==l.a.width||a.height!==l.a.height))throw Error('Для замены слоя с маской нужен объект того же размера.')
 mark('Замена объекта');l.z*=l.a.width/a.width;l.a=a
 }else addRaster(a,c.width/2,c.height/2,100*Math.min(1,c.width/a.width,c.height/a.height))
 current().title=item.name;current().assetId=item.id
 shelf.close();hideLibrary();mode=1;folded=expanded=viewOnly=false;folderFilter='';picking=null;ui();draw()
 }finally{URL.revokeObjectURL(src)}
}
async function saveToShelf(cut){
 const name=prompt('Название объекта',layerLabel(current()))
 if(!name?.trim())return
 const folder=prompt('Коллекция. Можно оставить пустой.',collection)
 if(folder===null)return
 await storeObject(name,folder,cut);await showShelf()
}
function objectCard(item){
 const card=document.createElement('div');card.className='assetCard'
 const pic=new Image();pic.src=item.thumb;pic.alt=''
 const title=document.createElement('strong');title.textContent=item.name
 const size=document.createElement('small');size.textContent=[item.folder,item.width+' × '+item.height].filter(Boolean).join(' · ')
 const info=document.createElement('div');info.append(title,size)
 const line=document.createElement('div');line.className='actions';card.append(pic,info,line)
 if(current())control(line,'Вставить',()=>insertObject(item),true)
 if(current()?.assetId&&!restricted(current()))control(line,'Заменить',()=>insertObject(item,true))
 control(line,'PNG',async()=>{
 const blob=await readKey('object:'+item.id)
 const link=document.createElement('a');link.href=URL.createObjectURL(blob);link.download=item.name+'.png';line.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(link.href),60000)
 })
 control(line,'Изменить',async()=>{
 const name=prompt('Имя объекта',item.name);if(!name?.trim())return
 const folder=prompt('Коллекция',item.folder);if(folder===null)return
 collection=folder.trim().slice(0,32)
 await writeEntries([['objectInfo:'+item.id,{...item,name:cleanName(name),folder:collection}]])
 await showShelf()
 })
 control(line,'Удалить',async()=>{
 if(!confirm('Удалить «'+item.name+'» из библиотеки? Вставленные копии останутся в проектах.'))return
 await writeEntries([['objectInfo:'+item.id,null],['object:'+item.id,null]]);await showShelf()
 })
 shelfList.append(card)
}
async function showShelf(){
 if(!db)throw Error('Браузер не предоставил доступ к хранилищу.')
 
 const epoch=++shelfEpoch
 if(!shelf.open)shelf.showModal()
 shelfList.textContent='Загрузка…'
 const items=await request(db.transaction('draft').objectStore('draft').getAll(IDBKeyRange.bound('objectInfo:','objectInfo:~')))
 if(epoch!==shelfEpoch)return
 const l=current()
 $('#keepLayer').disabled=!l||l.hidden||l.adjustment
 $('#keepPart').disabled=!l||!area||l.hidden||l.adjustment
 $('#assetHint').textContent=!l?'Для вставки откройте фото или создайте холст.':layerLabel(l)+' · Сохраняется видимая часть слоя на холсте. Объекты доступны в этом браузере. Для переноса скачайте PNG.'
 const folders=[...new Set(items.map(a=>a.folder).filter(Boolean))]
 if(!folders.includes(collection))collection=''
 const filter=$('#assetFilter');filter.innerHTML=''
 choose(filter,['Все коллекции',...folders],String(folders.indexOf(collection)+1),v=>{collection=folders[+v-1]||'';runTask(showShelf)})
 shelfList.innerHTML=''
 if(!items.length)shelfList.textContent='Пока пусто. Сохраните слой или выделенный объект.'
 for(const item of items.sort((a,b)=>b.updated-a.updated))if(!collection||item.folder===collection)objectCard(item)
}
$('#keepLayer').onclick=()=>runTask(()=>saveToShelf(false))
$('#keepPart').onclick=()=>runTask(()=>saveToShelf(true))
$('#openShelf').onclick=()=>runTask(showShelf)


function layerActions(row,l){
 const names=row()
 btn(names,'Имя',()=>{const name=prompt('Имя слоя',layerLabel(l));if(name?.trim()){mark('Имя слоя');l.title=cleanName(name)}})
 btn(names,l.protectedLayer?'Разблокировать':'Блокировка',()=>{mark('Блокировка');l.protectedLayer=!l.protectedLayer},l.protectedLayer)
 btn(names,'＋ Коррекция',addCorrection)
 if(l.protectedLayer)return
 const actions=row()
 if(l.adjustment)btn(actions,'Настроить цвет',()=>mode=3,true)
 else{
 btn(actions,'Обтравка',()=>{mark('Обтравочная маска');l.clipBelow=!l.clipBelow},l.clipBelow,!l.clipBelow&&(!idx||layers[idx-1].adjustment))
 btn(actions,'Копировать стиль',()=>{copiedStyle=Object.fromEntries(styleKeys.map(k=>[k,l[k]]))})
 btn(actions,'Вставить стиль',()=>{mark('Стиль слоя');Object.assign(l,copiedStyle)},false,!copiedStyle)
 }
}
function tintInside(l,w,h){
 const im=t.getImageData(0,0,w,h),d=im.data,alpha=new Uint8Array(w*h)
 for(let i=0;i<alpha.length;i++)alpha[i]=d[i*4+3]
 const r=l.glowRadius||16,blur=adjustArea(alpha,w,h,r,'soft'),rgb=parseInt((l.glowColor||'#bc8cff').slice(1),16)
 for(let i=0;i<alpha.length;i++)if(alpha[i]){
 const x=i%w,y=Math.floor(i/w),edge=Math.min(x,y,w-1-x,h-1-y)
 const amount=l.inner/100*Math.max(0,1-edge/r,1-blur[i]/255)
 for(let ch=0;ch<3;ch++){const k=i*4+ch;d[k]+=amount*(((rgb>>((2-ch)*8))&255)-d[k])}
 }
 t.putImageData(im,0,0)
}
function paintObject(l,w,h,plain,g){
 const lower=layers[layers.indexOf(l)-1]
 if(l.clipBelow&&(!lower||lower.hidden||lower.adjustment))return
 const buffer=l.clipBelow?surface(c.width,c.height):null,b=buffer?buffer.getContext('2d'):g
 b.save();b.translate(l.x,l.y);b.rotate(l.angle*Math.PI/180);b.scale(l.z/100,l.z/100)
 if(!buffer){b.globalAlpha=l.opacity/100;b.globalCompositeOperation=l.blend||'source-over'}
 if(plain)b.drawImage(l.a,-w/2,-h/2);else drawLayer(l,w,h,b)
 b.restore()
 if(buffer){
 const m=lower.areaMask||lower.strokes.length||lower.maskFade||lower.maskInverse?maskedCopy(lower):lower.a
 b.save();b.globalCompositeOperation='destination-in';b.globalAlpha=lower.opacity/100;b.translate(lower.x,lower.y);b.rotate(lower.angle*Math.PI/180);b.scale(lower.z/100,lower.z/100);b.drawImage(m,-m.width/2,-m.height/2);b.restore();if(m!==lower.a)m.width=0
 g.save();g.globalAlpha=l.opacity/100;g.globalCompositeOperation=l.blend||'source-over';g.drawImage(buffer,0,0);g.restore();buffer.width=0
 }
}
function gradeComposite(l,g){
 if(!Object.keys(neutral).some(k=>k==='curves'||k==='hsl'?Object.keys(l[k]||{}).length:l[k]))return
 const w=c.width,full=c.height
 const rows=l.vignette||l.grain||l.denoise||l.sharp?full:Math.max(1,Math.floor(524288/w))
 for(let y=0;y<full;y+=rows){
 const h=Math.min(rows,full-y),im=g.getImageData(0,y,w,h),d=im.data
 const original=l.opacity<100?d.slice():null
 applyGrade(d,w,h,l)
 if(original)for(let j=0;j<d.length;j++)d[j]=original[j]+(d[j]-original[j])*l.opacity/100
 g.putImageData(im,0,y)
 }
}
function grabBaseline(){
 const scale=Math.min(1,2048/Math.max(c.width,c.height))
 baseline=surface(Math.round(c.width*scale),Math.round(c.height*scale))
 baseline.getContext('2d').drawImage(c,0,0,baseline.width,baseline.height)
}
function boundsOf(l){
 const r=l.angle*Math.PI/180,co=Math.abs(Math.cos(r)),si=Math.abs(Math.sin(r))
 return {x:(co*l.a.width+si*l.a.height)*l.z/200,y:(si*l.a.width+co*l.a.height)*l.z/200}
}
function snapLayer(l){
 const radius=boundsOf(l),threshold=6*c.width/Math.max(1,c.getBoundingClientRect().width)
 for(const key of ['x','y']){
 const size=key==='x'?c.width:c.height
 const candidates=[size/2,radius[key],size-radius[key]]
 let diff=threshold
 for(const pos of candidates)if(Math.abs(pos-l[key])<Math.abs(diff))diff=pos-l[key]
 if(Math.abs(diff)<threshold)l[key]+=diff
 }
}
function rulerLines(k){
 pen.save();pen.lineWidth=k;pen.strokeStyle='#d7b4ffbb';pen.fillStyle='#fff';pen.font=11*k+'px system-ui'
 function line(x,y,u,v){pen.beginPath();pen.moveTo(x,y);pen.lineTo(u,v);pen.stroke()}
 line(c.width/2,0,c.width/2,c.height);line(0,c.height/2,c.width,c.height/2)
 const step=Math.max(1,Math.pow(2,Math.ceil(Math.log2(65*k))))
 for(let x=0;x<c.width;x+=step){line(x,0,x,7*k);pen.fillText(x,x+2*k,16*k)}
 for(let y=step;y<c.height;y+=step){line(0,y,7*k,y);pen.fillText(y,9*k,y-2*k)}
 pen.restore()
}
function distances(l){
 const other=layers.find(a=>a.id===measureId&&a!==l&&!a.adjustment)
 if(!other)return ''
 const a=boundsOf(l),b=boundsOf(other)
 const gap=k=>Math.round(Math.max(0,Math.abs(l[k]-other[k])-a[k]-b[k]))
 return 'Зазор по X '+gap('x')+' · Y '+gap('y')+' px'
}
function geometryUI(row,l){
 const tools=row()
 btn(tools,'Линейки',()=>gridOn=!gridOn,gridOn)
 btn(tools,'Привязка',()=>snapOn=!snapOn,snapOn)
 const others=layers.filter(a=>a!==l&&!a.adjustment)
 if(others.length){
 const line=row();line.append('Зазор до')
 choose(line,Object.fromEntries([[0,'Выберите слой'],...others.map(a=>[a.id,layerLabel(a)])]),String(measureId),v=>{measureId=+v;ui();draw()})
 }
}
function colorStats(a){
 const k=Math.min(1,256/Math.max(a.width,a.height)),b=surface(a.width*k,a.height*k),ctx=b.getContext('2d')
 ctx.drawImage(a,0,0,b.width,b.height)
 const d=ctx.getImageData(0,0,b.width,b.height).data,mean=[0,0,0],dev=[0,0,0]
 let count=0
 for(let j=0;j<d.length;j+=4)if(d[j+3]>32){
 count++
 for(let ch=0;ch<3;ch++){const v=d[j+ch];mean[ch]+=v;dev[ch]+=v*v}
 }
 b.width=0
 if(!count)return null
 for(let i=0;i<3;i++){mean[i]/=count;dev[i]=Math.sqrt(Math.max(0,dev[i]/count-mean[i]**2))}
 return {mean,dev}
}
function harmonize(l,other){
 const src=colorStats(l.a),target=other&&colorStats(other.a)
 if(!src||other&&!target)return alert('Для обработки нужен непустой слой')
 const avg=src.mean.reduce((a,b)=>a+b)/3
 const gains=src.mean.map((m,i)=>target?Math.min(1.8,Math.max(.6,target.dev[i]/Math.max(1,src.dev[i]))):Math.min(1.35,Math.max(.8,54/Math.max(1,src.dev[i]))))
 const dest=target?.mean||src.mean.map(v=>v*.45+avg*.2+128*.35)
 const a=duplicate(l.a),ctx=a.getContext('2d'),im=ctx.getImageData(0,0,a.width,a.height),d=im.data
 for(let j=0;j<d.length;j+=4)for(let k=0;k<3;k++)d[j+k]+=.75*((d[j+k]-src.mean[k])*gains[k]+dest[k]-d[j+k])
 ctx.putImageData(im,0,0);mark(other?'Согласовать цвет':'Автокоррекция');l.a=a
}
const optics={motion:'В движении',radial:'Радиальное размытие',fringe:'Хроматическая аберрация',lens:'Искажение объектива',flare:'Солнечный блик'}
let optical='motion',intensity=38,axis=0,focusX=50,focusY=50
function lensEffect(l){
 const src=l.a,w=src.width,h=src.height,a=surface(w,h),ctx=a.getContext('2d'),x=w*focusX/100,y=h*focusY/100,v=intensity/100
 if(optical==='flare'){
 ctx.drawImage(src,0,0);ctx.globalCompositeOperation='screen'
 for(const [dist,size,color] of [[0,.48,'#ff9d4e'],[0,.11,'#fff6cc'],[.48,.055,'#82aaff'],[.86,.15,'#a05aff'],[1.32,.08,'#7af1d0']]){
 const X=x+(w/2-x)*dist,Y=y+(h/2-y)*dist,r=size*Math.max(w,h)
 const glow=ctx.createRadialGradient(X,Y,0,X,Y,r)
 glow.addColorStop(0,dist?'#00000000':'#ffffff');glow.addColorStop(dist?.78:.16,color);glow.addColorStop(1,color+'00')
 ctx.globalAlpha=v*(dist?.34:1);ctx.fillStyle=glow;ctx.fillRect(0,0,w,h)
 }
 }else if(optical==='fringe'||optical==='lens'){
 const original=src.getContext('2d').getImageData(0,0,w,h).data,im=ctx.createImageData(w,h),d=im.data
 for(let i=0;i<w*h;i++){
 const u=i%w,t=Math.floor(i/w),dx=u-x,dy=t-y
 const f=1-v*.65*((dx/w)**2+(dy/h)**2)
 if(optical==='lens'){
 const j=4*(Math.min(h-1,Math.max(0,Math.round(y+dy*f)))*w+Math.min(w-1,Math.max(0,Math.round(x+dx*f))))
 for(let k=0;k<4;k++)d[4*i+k]=original[j+k]
 }else{
 const offset=Math.round(v*dx*.035)
 d[i*4]=original[4*(i+Math.min(w-1-u,Math.max(-u,offset)))]
 d[4*i+1]=original[4*i+1];d[4*i+2]=original[4*(i+Math.min(w-1-u,Math.max(-u,-offset)))+2];d[4*i+3]=original[4*i+3]
 }
 }
 ctx.putImageData(im,0,0)
 }else{
 const count=Math.min(48,Math.max(9,Math.ceil(v*Math.max(w,h)*.06))),theta=axis*Math.PI/180
 ctx.globalCompositeOperation='lighter';ctx.globalAlpha=1/count
 for(let j=0;j<count;j++){
 const t=(j/(count-1)-.5)*v
 ctx.save()
 if(optical==='motion')ctx.translate(Math.cos(theta)*t*w*.055,Math.sin(theta)*t*w*.055)
 else{ctx.translate(x,y);ctx.scale(1+t*.17,1+t*.17);ctx.translate(-x,-y)}
 ctx.drawImage(src,0,0);ctx.restore()
 }
 }
 mark(optics[optical]);l.a=a
}
function opticsUI(row,l){
 const tools=row()
 choose(tools,optics,optical,v=>{optical=v;ui()})
 btn(tools,'Применить',()=>lensEffect(l),true)
 function parameter(name,value,min,max,set){
 const p=row(),input=document.createElement('input'),out=document.createElement('span')
 p.className='adjust';input.type='range';input.min=min;input.max=max;input.value=value;out.textContent=value
 input.oninput=()=>{set(+input.value);out.textContent=input.value};p.append(name,input,out)
 }
 parameter('Сила',intensity,1,100,v=>intensity=v)
 if(optical==='motion')parameter('Угол',axis,-180,180,v=>axis=v)
 else{parameter('Центр X, %',focusX,0,100,v=>focusX=v);if(optical!=='fringe')parameter('Центр Y, %',focusY,0,100,v=>focusY=v)}
}
function matchUI(n,row,l){
 btn(n,'Авто',()=>harmonize(l))
 const others=layers.filter(a=>a!==l&&!a.adjustment)
 if(!others.length)return
 const p=row(),target=choose(p,others.map(layerLabel),'0',()=>{})
 btn(p,'Согласовать цвет',()=>harmonize(l,others[+target.value]))
}
const dockKey='lumen.dock.v1'
let dockOrder=[0,1,2,3,4]
try{const order=JSON.parse(localStorage.getItem(dockKey));if(Array.isArray(order)&&order.slice().sort().join()==='0,1,2,3,4'&&order.every(Number.isInteger))dockOrder=order}catch{}
const aliases={0:'объекты библиотека объединить слой блокировка обтравка имя коррекция',1:'двигать привязка линейка зазор направляющие',3:'авто автокоррекция согласовать цвет',5:'лассо магнитное выделение маска',6:'дым туман искры свет',8:'штамп',11:'оптика блик объектив аберрация движение радиальное размытие',13:'ии человек объект',19:'свечение тень обводка'}
function findTools(q){
 const text=String(q||'').trim().toLowerCase().replaceAll('ё','е')
 return groups.flatMap(group=>group[2]).filter(i=>(modes[i]+' '+(aliases[i]||'')).toLowerCase().replaceAll('ё','е').includes(text))
}
function shiftDock(index,delta){
 const at=dockOrder.indexOf(index),to=at+delta
 if(at<0||to<0||to>=dockOrder.length)return
 ;[dockOrder[at],dockOrder[to]]=[dockOrder[to],dockOrder[at]]
 try{localStorage.setItem(dockKey,JSON.stringify(dockOrder))}catch{}
 ui();showDock(index)
}
function showDock(selected=dockOrder[0]){
 const line=$('#dockLine');line.innerHTML=''
 if(!quickDraft){line.hidden=true;return}
 line.hidden=false
 const list=document.createElement('select')
 list.setAttribute('aria-label','Раздел нижней панели')
 for(const i of dockOrder)list.add(new Option(groups[i][0],i))
 list.value=String(selected);line.append(list)
 for(const sign of [-1,1]){
 const b=document.createElement('button');b.textContent=sign<0?'←':'→'
 b.onclick=()=>shiftDock(+list.value,sign);line.append(b)
 }
}
function polishRegion(l,mask,w,h){
 const scale=Math.min(1,1280/Math.max(l.a.width,l.a.height))
 const W=Math.ceil(l.a.width*scale),H=Math.ceil(l.a.height*scale)
 const sample=surface(W,H),s=sample.getContext('2d')
 s.drawImage(l.a,0,0,W,H)
 const colors=s.getImageData(0,0,W,H).data
 if(colors.length!==4*W*H)return setRegion(l,mask,w,h)
 const alpha=new Uint8Array(W*H)
 for(let y=0,i=0;y<H;y++)for(let x=0;x<W;x++,i++){
 const u=Math.max(0,(x+.5)*w/W-.5),v=Math.max(0,(y+.5)*h/H-.5),left=Math.floor(u),top=Math.floor(v)
 const dx=u-left,dy=v-top,right=Math.min(w-1,left+1),bottom=Math.min(h-1,top+1)
 alpha[i]=(1-dy)*(mask[top*w+left]*(1-dx)+mask[top*w+right]*dx)+dy*(mask[bottom*w+left]*(1-dx)+mask[bottom*w+right]*dx)
 }
 sample.width=0
 const enhanced=refineBorder(alpha,W,H,Math.max(2,Math.round(Math.max(W,H)/160)),{data:colors,w:W,h:H})
 setRegion(l,enhanced,W,H)
}
function smoothPatch(data,queue,count,w,h){
 for(let pass=0;pass<3;pass++)for(let n=count-1;n>=0;n--){
 const i=queue[n],x=i%w
 if(!x||x===w-1||i<w||i+w>=w*h)continue
 for(let ch=0;ch<3;ch++){
 const j=i*4+ch,lr=Math.abs(data[j-4]-data[j+4]),ud=Math.abs(data[j-w*4]-data[j+w*4])
 const k=(ud+6)/(lr+ud+12)
 data[j]=.5*(k*(data[j-4]+data[j+4])+(1-k)*(data[j-w*4]+data[j+w*4]))
 }
 }
}
const checkpointTimes=new Map()
async function safeCommit(data){
 const now=Date.now(),key='recovery:'+data.id
 if(now-(checkpointTimes.get(data.id)||0)>60000){
 const prev=await readKey('work:'+data.id)
 if(prev){
 try{
 await writeEntries([[key,prev],['work:'+data.id,data],['meta:'+data.id,infoFor(data)],['current',{active:data.id}]])
 checkpointTimes.set(data.id,now);return
 }catch{}
 }
 }
 await commit(data)
}
async function recoverCopy(id){
 const prev=await readKey('recovery:'+id)
 if(!prev)throw Error('Предыдущего сохранения пока нет.')
 const data={...prev,id:uid(),name:cleanName('Восстановлено · '+prev.name),updated:Date.now()}
 await commit(data,false);return data
}


function drawLayer(l,w,h,g){
 if(l.inner)tintInside(l,w,h)
 if(l.outer){
 g.save();g.shadowColor=(l.glowColor||'#bc8cff')+Math.round(l.outer*2.55).toString(16).padStart(2,'0')
 g.shadowBlur=(l.glowRadius||16)*l.z/100;g.shadowOffsetX=0;g.shadowOffsetY=0
 if(!l.shadow&&!l.outline){g.drawImage(tmp,-w/2,-h/2);g.restore();return}
 g.drawImage(tmp,-w/2,-h/2);g.restore()
 }
 const thickness=l.outline||0
 if(!thickness&&!l.shadow){g.drawImage(tmp,-w/2,-h/2);return}
 const pad=Math.ceil(thickness),obj=surface(w+pad*2,h+pad*2),b=obj.getContext('2d')
 if(thickness){
 b.drawImage(tmp,pad,pad)
 // Dilate the silhouette in successively larger steps.
 const scratch=surface(obj.width,obj.height),copy=scratch.getContext('2d')
 for(let remaining=thickness,step=1;remaining>0;step*=2){
 const distance=Math.min(remaining,step)
 copy.clearRect(0,0,scratch.width,scratch.height);copy.drawImage(obj,0,0)
 for(let i=0;i<8;i++){
 const angle=i*Math.PI/4
 b.drawImage(scratch,Math.cos(angle)*distance,Math.sin(angle)*distance)
 }
 remaining-=distance
 }
 scratch.width=0
 b.globalCompositeOperation='source-in';b.fillStyle=l.lineColor||'#ffffff';b.fillRect(0,0,obj.width,obj.height)
 b.globalCompositeOperation='destination-out';b.drawImage(tmp,pad,pad);b.globalCompositeOperation='source-over'
 }
 b.drawImage(tmp,pad,pad)
 if(l.shadow){
 const k=l.z/100
 g.shadowColor=(l.shadowColor||'#000000')+Math.round(l.shadow*2.55).toString(16).padStart(2,'0')
 g.shadowBlur=(l.shadowBlur??16)*k;g.shadowOffsetX=(l.shadowX??8)*k;g.shadowOffsetY=(l.shadowY??10)*k
 }
 g.drawImage(obj,-w/2-pad,-h/2-pad);obj.width=0
}
const grad={start:'#8439ef',end:'#ffb147',angle:90,radial:false,fade:false}
function picker(parent,title,value,change){
 const v=document.createElement('input');v.type='color';v.value=value;v.setAttribute('aria-label',title)
 v.onchange=()=>change(v.value);parent.append(title,v)
}
function extraUI(n,row,l){
 const hint=s=>$('#info').textContent=s
 if(mode===18){
 hint('Отражение и выравнивание по границам холста')
 btn(n,'↔ Отразить',()=>flipLayer(l,'x'));btn(n,'↕ Отразить',()=>flipLayer(l,'y'))
 const x=row(),y=row()
 for(let i=0;i<3;i++){
 btn(x,['Влево','Центр X','Вправо'][i],()=>alignLayer(l,'x',i-1))
 btn(y,['Вверх','Центр Y','Вниз'][i],()=>alignLayer(l,'y',i-1))
 }
 }else if(mode===19){
 const gl=row()
 picker(gl,'Свечение',l.glowColor||'#bc8cff',v=>{mark('Свечение');l.glowColor=v;draw()})
 for(const [key,title] of [['outer','Внешнее'],['inner','Внутреннее'],['glowRadius','Радиус']])rangeControl(row,title,l[key]??(key==='glowRadius'?16:0),key==='glowRadius'?1:0,100,v=>l[key]=v)
 hint('Тень и обводка по непрозрачным краям слоя')
 picker(n,'Контур',l.lineColor||'#ffffff',v=>{mark();l.lineColor=v;draw()})
 picker(n,'Тень',l.shadowColor||'#000000',v=>{mark();l.shadowColor=v;draw()})
 btn(n,'Сброс',()=>{mark();Object.assign(l,{inner:0,outer:0,glowRadius:16,outline:0,shadow:0,lineColor:'#ffffff',shadowColor:'#000000',shadowX:8,shadowY:10,shadowBlur:16})})
 for(const [key,title,min,max,def] of [['outline','Обводка',0,24,0],['shadow','Тень, %',0,100,0],['shadowBlur','Размытие',0,80,16],['shadowX','Сдвиг X',-120,120,8],['shadowY','Сдвиг Y',-120,120,10]])
 rangeControl(row,title,l[key]??def,min,max,v=>l[key]=v)
 }else if(mode===20){
 hint('Градиент появится на новом слое')
 const swatch=document.createElement('div');swatch.className='gradientSample';n.append(swatch)
 const update=()=>swatch.style.background=(grad.radial?'radial-gradient(circle,':'linear-gradient('+(grad.angle+90)+'deg,')+grad.start+','+(grad.fade?grad.start+'00':grad.end)+')'
 picker(n,'От',grad.start,v=>{grad.start=v;update()});picker(n,'До',grad.end,v=>{grad.end=v;grad.fade=false;ui()});update()
 const p=row()
 btn(p,grad.radial?'Радиальный':'Линейный',()=>grad.radial=!grad.radial)
 btn(p,'В прозрачный',()=>grad.fade=!grad.fade,grad.fade)
 btn(p,'Создать',()=>{
 const a=surface(c.width,c.height),b=a.getContext('2d')
 b.fillStyle=gradientFor(b,a.width,a.height,grad.angle,grad.radial,grad.start,grad.fade?grad.start+'00':grad.end)
 b.fillRect(0,0,a.width,a.height);addRaster(a);mode=0
 },true)
 if(!grad.radial){
 const v=document.createElement('input');v.type='range';v.min=-180;v.max=180;v.value=grad.angle
 const label=document.createElement('span');label.textContent=grad.angle+'°'
 v.oninput=()=>{grad.angle=+v.value;label.textContent=v.value+'°';update()};row().append('Угол',v,label)
 }
 }
}
function advancedMask(l,row){
 const n=row()
 btn(n,'Инверсия',()=>{mark('Инверсия маски');l.maskInverse=!l.maskInverse},!!l.maskInverse)
 for(const [name,radial] of [['Переход',false],['Радиус',true]]){
 const active=l.maskFade?.radial===radial
 btn(n,name,()=>{mark();l.maskFade=active?null:{angle:90,radial}},active)
 }
 if(l.maskFade&&!l.maskFade.radial)rangeControl(row,'Угол маски',l.maskFade.angle,-180,180,v=>l.maskFade={...l.maskFade,angle:v})
}

function applyMask(ctx,l,w,h,left=0,top=0){
applyAreaMask(ctx,l,w,h,left,top)
if(l.strokes.length||l.maskFade||l.maskInverse){
let mask=surface(w,h);let b=mask.getContext('2d');b.translate(-left,-top)
if(l.maskFade)b.fillStyle=gradientFor(b,l.a.width,l.a.height,l.maskFade.angle,l.maskFade.radial,'#000000','#00000000')
b.fillRect(left,top,w,h);b.fillStyle='#000';b.lineCap=b.lineJoin='round'
for(let a of l.strokes){b.globalCompositeOperation=a.restore?'source-over':'destination-out';b.lineWidth=a.size;b.beginPath();for(let [x,y] of a.points)b.lineTo(x,y);b.stroke()}
ctx.save();ctx.globalCompositeOperation=l.maskInverse?'destination-out':'destination-in';ctx.drawImage(mask,0,0);ctx.restore();mask.width=0}
}
let area=null,slots=[],locked=false,combine='replace',showOutline=true,outlineCache=null,brushBase=null
const selBox=$('#selBox'),selButton=$('#selButton')
function mapAlpha(src,w,h,W,H,l,toCanvas){
 const out=new Uint8Array(W*H),angle=l.angle*Math.PI/180,z=l.z/100
 const A=Math.cos(angle)*(toCanvas?1/z:z),B=Math.sin(angle)*(toCanvas?-1/z:z)
 const ox=toCanvas?l.x:W/2,oy=toCanvas?l.y:H/2,tx=toCanvas?w/2:l.x,ty=toCanvas?h/2:l.y
 for(let y=0,k=0;y<H;y++){
 const Y=y+.5-oy
 for(let x=0;x<W;x++,k++){
 const X=x+.5-ox,a=X*A-Y*B+tx-.5,b=X*B+Y*A+ty-.5
 if(a<-.5||b<-.5||a>=w-.5||b>=h-.5)continue
 const u=Math.max(0,Math.floor(a)),v=Math.max(0,Math.floor(b)),i=v*w+u,r=u+1<w?1:0,t=v+1<h?w:0
 const f=Math.max(0,a-u),g=Math.max(0,b-v)
 out[k]=Math.round((src[i]*(1-f)+src[i+r]*f)*(1-g)+(src[i+t]*(1-f)+src[i+t+r]*f)*g)
 }}
 return out
}
function toLayer(l){return mapAlpha(area,c.width,c.height,l.a.width,l.a.height,l,false)}
function alphaOf(a){
 const pixels=a.getContext('2d').getImageData(0,0,a.width,a.height).data
 const values=new Uint8Array(a.width*a.height)
 for(let i=0;i<values.length;i++)values[i]=pixels[i*4+3]
 return values
}
function toWorld(a,l){return mapAlpha(alphaOf(a),a.width,a.height,c.width,c.height,l,true)}
function mergeAreas(old,next,op){
 if(!old||op==='replace')return next
 const out=new Uint8Array(next.length)
 for(let i=0;i<out.length;i++)out[i]=op==='add'?Math.max(old[i],next[i]):op==='minus'?Math.max(0,old[i]-next[i]):Math.min(old[i],next[i])
 return out
}
function adjustArea(input,w,h,r,op){
 const tmp=new Uint8Array(input.length),out=new Uint8Array(input.length)
 function pass(src,dst,len,lines,step,stride){
 const q=new Int32Array(len)
 for(let i=0;i<lines;i++){
 let start=0,end=0,sum=0,off=i*stride
 for(let j=0;j<len+r;j++){
 if(j<len){
 const val=src[off+j*step];sum+=val
 while(end>start&&(op==='grow'?src[off+q[end-1]*step]<=val:src[off+q[end-1]*step]>=val))end--
 q[end++]=j
 }
 const left=j-2*r
 if(left>0)sum-=src[off+(left-1)*step]
 while(start<end&&q[start]<left)start++
 if(j>=r)dst[off+(j-r)*step]=op==='soft'?Math.round(sum/(Math.min(j,len-1)-Math.max(left,0)+1)):src[off+q[start]*step]
 }
 }}
 pass(input,tmp,w,h,1,w);pass(tmp,out,h,w,w,1);return out
}
function replaceArea(next,title,old=area,op='replace'){
 if(locked)return false
 const result=mergeAreas(old,next,op)
 mark(title);area=result.some(v=>v)?result:null;showOutline=true;outlineCache=null;selection=[];scheduleSave();return true
}
function fromPolygon(){
 if(selection.length<3||locked)return
 const a=surface(c.width,c.height),b=a.getContext('2d')
 trace(b,selection);b.fill()
 replaceArea(alphaOf(a),'Выделение · '+(shape==='rect'?'прямоугольник':'лассо'),area,combine);a.width=0
}
function captureRegion(){
 if(locked||!region||regionOwner!==current().a)return
 replaceArea(toWorld(region,current()),'Выделение объекта',brushBase,combine)
}
let redPreview=false,selRadius=5,selDiameter=24,subtractBrush=false