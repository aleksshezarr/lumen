
function photoSample(){
 const ratio=Math.min(1,1536/Math.max(c.width,c.height))
 const w=Math.max(1,Math.round(c.width*ratio)),h=Math.max(1,Math.round(c.height*ratio))
 const a=surface(w,h),ctx=a.getContext('2d')
 ctx.drawImage(c,0,0,w,h)
 const data=ctx.getImageData(0,0,w,h).data
 a.width=0
 return {data,w,h,ratio}
}
function snapEdge(p,img,r){
 const {data:d,w,h,ratio:k}=img
 let best=38,result=p
 const cx=p.x*k,cy=p.y*k,R=Math.min(36,Math.max(2,r*k))
 for(let y=Math.max(1,Math.floor(cy-R));y<=Math.min(h-2,cy+R);y++)
 for(let x=Math.max(1,Math.floor(cx-R));x<=Math.min(w-2,cx+R);x++){
 const dist=((x-cx)**2+(y-cy)**2)/(R*R)
 if(dist>1)continue
 const j=(y*w+x)*4
 let grad=0
 for(let ch=j;ch<j+4;ch++)grad+=Math.abs(d[ch-4]-d[ch+4])+Math.abs(d[ch-w*4]-d[ch+w*4])
 const score=grad*(1-.85*dist)-dist*40
 if(score>best){best=score;result={x:x/k,y:y/k}}
 }
 return result
}
function followEdge(s,p){
 const a=s.last,dx=p.x-a.x,dy=p.y-a.y,len=Math.hypot(dx,dy)
 if(len<s.step)return
 const count=Math.min(240,Math.ceil(len/s.step))
 for(let i=1;i<=count&&selection.length<10000;i++){
 const q=snapEdge({x:a.x+dx*i/count,y:a.y+dy*i/count},s.img,s.step*3)
 const last=selection[selection.length-1]
 if(q.x!==last.x||q.y!==last.y)selection.push(q)
 }
 s.last=p
}
function refineBorder(bits,w,h,r,img){
 const avg=adjustArea(bits,w,h,r,'soft'),out=bits.slice()
 const {data:d,w:iw,h:ih}=img
 const color=(x,y)=>4*(Math.floor(y*ih/h)*iw+Math.floor(x*iw/w))
 for(let y=0,i=0;y<h;y++)for(let x=0;x<w;x++,i++){
 if(avg[i]===0||avg[i]===255)continue
 let fg=-1,bg=-1,hi=127,lo=128
 for(let dy=-r;dy<=r;dy+=r)for(let dx=-r;dx<=r;dx+=r){
 const u=Math.max(0,Math.min(w-1,x+dx)),v=Math.max(0,Math.min(h-1,y+dy)),m=avg[v*w+u]
 if(m>hi){hi=m;fg=color(u,v)}
 if(m<lo){lo=m;bg=color(u,v)}
 }
 if(fg<0||bg<0)continue
 let dot=0,norm=0
 const j=color(x,y)
 for(let t=0;t<4;t++){
 const diff=d[fg+t]-d[bg+t]
 dot+=(d[j+t]-d[bg+t])*diff;norm+=diff*diff
 }
 const weight=Math.min(.95,norm/6400)
 out[i]=Math.round(bits[i]*(1-weight)+255*weight*Math.max(0,Math.min(1,dot/(norm||1))))
 }
 return out
}
function selectionDab(s,p){
 const a=s.last,r=s.radius,dx=p.x-a.x,dy=p.y-a.y
 const count=Math.min(500,Math.max(1,Math.ceil(Math.hypot(dx,dy)/Math.max(.5,r*.45))))
 const w=c.width,h=c.height
 pen.save();pen.fillStyle=s.erase?'#49ceff99':'#ff304e99'
 for(let j=1;j<=count;j++){
 const x=a.x+dx*j/count,y=a.y+dy*j/count
 for(let v=Math.max(0,Math.ceil(y-r));v<=Math.min(h-1,Math.floor(y+r));v++){
 const half=Math.sqrt(Math.max(0,r*r-(v-y)**2)),left=Math.max(0,Math.ceil(x-half)),right=Math.min(w-1,Math.floor(x+half))
 if(left<=right)s.bits.fill(s.erase?0:255,v*w+left,v*w+right+1)
 }
 pen.beginPath();pen.arc(x,y,r,0,Math.PI*2);pen.fill()
 }
 pen.restore();s.last=p
}
function startSelection(e){
 const p=point(e),scale=c.width/Math.max(1,c.getBoundingClientRect().width)
 const s=stroke={id:e.pointerId,last:p,prior:selection.length}
 if(shape==='poly'){selection.push(p);guides();return}
 selection=[]
 if(shape==='paint'){
 s.bits=area?area.slice():new Uint8Array(c.width*c.height)
 s.radius=Math.max(1,selDiameter*scale/2);s.erase=subtractBrush
 guides();selectionDab(s,p);return
 }
 if(shape==='magnet'){
 s.img=photoSample();s.step=Math.max(1,scale*2.5)
 selection=[snapEdge(p,s.img,s.step*3)]
 }else selection=[p]
 guides()
}
function endSelection(e){
 const cancel=e.type==='pointercancel'||e.type==='lostpointercapture'
 if(shape==='poly'){
 if(cancel)selection.length=stroke.prior
 return
 }
 if(!cancel){
 if(shape==='paint'){replaceArea(stroke.bits,stroke.erase?'Кисть · вычесть':'Кисть · добавить')}
 else fromPolygon()
 }
 selection=[]
}
function toggleRed(){redPreview=!redPreview;outlineCache=null}
function openShape(id){
 shape=id;mode=5;selection=[];folded=viewOnly=expanded=false
 if(id==='paint'){redPreview=true;subtractBrush=false}
 selBox.close()
}


function drawOutline(){
 if(!area||(!showOutline&&!redPreview))return
 const w=c.width,h=c.height,px=Math.max(1,Math.round(w/Math.max(1,c.getBoundingClientRect().width)))
 if(!outlineCache||outlineCache.src!==area||outlineCache.px!==px||outlineCache.red!==redPreview){
 const a=surface(w,h),ctx=a.getContext('2d'),im=ctx.createImageData(w,h),d=im.data
 for(let y=0,i=0;y<h;y++)for(let x=0;x<w;x++,i++){
 const v=area[i];if(!v)continue
 if(redPreview){d[i*4]=255;d[i*4+1]=32;d[i*4+2]=60;d[i*4+3]=Math.round(v*.47);if(!showOutline)continue}
 const threshold=100;if(v<threshold)continue
 const edge=x<px||y<px||x>=w-px||y>=h-px||area[i-px]<threshold||area[i+px]<threshold||area[i-w*px]<threshold||area[i+w*px]<threshold
 if(edge){const color=(Math.floor((x+y)/(px*5))%2)?255:15
 d[i*4]=d[i*4+1]=d[i*4+2]=color;d[i*4+3]=255}
 }
 ctx.putImageData(im,0,0);outlineCache={src:area,px,a,red:redPreview}
 }
 pen.drawImage(outlineCache.a,0,0)
}
function maskAmount(v,kind,strength){return Math.round((kind==='keep'?255-v:v)*strength/100)}
function applyAreaMask(ctx,l,w,h,left,top){
 const m=l.areaMask
 if(!m||!m.strength)return
 const values=maskBits(l)
 const img=ctx.getImageData(0,0,w,h),d=img.data
 for(let y=0,i=3;y<h;y++)for(let x=0;x<w;x++,i+=4)d[i]*=1-maskAmount(values[(top+y)*l.a.width+x+left],m.kind,m.strength)/255
 ctx.putImageData(img,0,0)
}
function mirrorArea(l,hor){
 if(!l.areaMask||l.areaMask.anchor)return
 const w=l.a.width,h=l.a.height,old=l.areaMask.bits,bits=new Uint8Array(old.length)
 for(let i=0;i<bits.length;i++)bits[i]=old[hor?i+w-1-2*(i%w):(h-1-Math.floor(i/w))*w+i%w]
 l.areaMask={...l.areaMask,bits}
}
function selectionPixels(l){
 const bits=toLayer(l),w=l.a.width,h=l.a.height
 let x=w,y=h,right=-1,bottom=-1
 for(let j=0,i=0;j<h;j++)for(let k=0;k<w;k++,i++)if(bits[i]){
 x=Math.min(x,k);y=Math.min(y,j);right=Math.max(right,k);bottom=Math.max(bottom,j)
 }
 if(right<0){alert('Выделение не пересекает выбранный слой');return null}
 return {bits,x,y,w:right-x+1,h:bottom-y+1}
}
function extract(cut,direct=false){
 const l=current();if(!area)return
 const box=selectionPixels(l);if(!box)return
 const {x,y,w,h,bits}=box,a=surface(w,h),b=a.getContext('2d')
 b.drawImage(l.a,-x,-y);applyMask(b,l,w,h,x,y)
 const im=b.getImageData(0,0,w,h)
 for(let j=0,i=3;j<h;j++)for(let k=0;k<w;k++,i+=4)im.data[i]*=bits[(j+y)*l.a.width+k+x]/255
 b.putImageData(im,0,0)
 const pos=globalPoint({x:x+w/2,y:y+h/2})
 clip={a,pos,z:l.z,angle:l.angle,...settingsFor(l),opacity:l.opacity}
 if(cut)filterArea(l,bits,'delete',100,0)
 if(direct)pasteClip()
}
function filterArea(l,bits,kind,strength,tone){
 const a=duplicate(l.a),ctx=a.getContext('2d'),im=ctx.getImageData(0,0,a.width,a.height),d=im.data
 const blur=kind==='blur'?smoothPixels(d,a.width,a.height,Math.max(1,Math.round(strength*.4))):null
 for(let i=0,j=0;i<d.length;i+=4,j++){
 if(!bits[j])continue
 const f=bits[j]/255
 if(kind==='delete'){d[i+3]*=1-f;continue}
 const y=.299*d[i]+.587*d[i+1]+.114*d[i+2]
 for(let k=0;k<3;k++){
 const v=d[i+k],next=blur?blur[i+k]:y+(v-y)*(1+tone/100)+strength*1.5
 d[i+k]=v+(next-v)*f
 }}
 ctx.putImageData(im,0,0)
 mark(kind==='delete'?'Удаление области':blur?'Размытие области':'Цвет области');l.a=a
}
function resetTemp(){region=regionOwner=brushBase=null;selection=[];outlineCache=null}
function clearArea(){
 if(locked)return
 mark('Снять выделение');redPreview=false;area=null;combine='replace';resetTemp()
}
function syncBadge(){
 selButton.textContent=locked?'🔒 Область':area?'◌ Область':'◌ Выделить'
 selButton.classList.toggle('on',!!area)
}
selButton.onclick=()=>{
 if(!layers.length||stroke||drag||pendingAI)return
 renderAreaBox();selBox.showModal()
}
function renderAreaBox(){
 const body=$('#areaBody');body.innerHTML=''
 const row=()=>body.appendChild(document.createElement('nav'))
 const l=current()
 function act(parent,label,fn,on=false,off=false){
 const b=document.createElement('button');b.textContent=label;b.className=on?'on':'';b.disabled=off
 b.onclick=()=>{fn();ui();draw();renderAreaBox()};parent.append(b);return b
 }
 function note(text){const el=document.createElement('small');el.textContent=text;body.append(el)}
 const target=row();target.append('Цель')
 choose(target,layers.map(a=>'Слой №'+a.id+(a.folder?' · '+a.folder:'')+(a.hidden?' · скрыт':'')),String(idx),v=>{idx=+v;folderFilter='';resetTemp();ui();draw();renderAreaBox()})
 const strip=row();strip.className='targets'
 for(let i=layers.length-1;i>=0;i--){
 const item=layers[i],b=act(strip,'№'+item.id,()=>{idx=i;folderFilter='';resetTemp()},i===idx)
 if(!thumbs.has(item.a)){
 const thumb=surface(76,76),scale=76/Math.max(item.a.width,item.a.height)
 const w=item.a.width*scale,h=item.a.height*scale
 thumb.getContext('2d').drawImage(item.a,(76-w)/2,(76-h)/2,w,h)
 thumbs.set(item.a,thumb.toDataURL())
 }
 const icon=new Image();icon.src=thumbs.get(item.a);icon.alt='Слой '+item.id;b.prepend(icon)
 if(item.hidden)b.style.opacity='.55'
 }
 if(restricted(l)){note('Для работы с выделением выберите незаблокированный слой с изображением.');return}
 const tool=row()
 act(tool,'Лассо',()=>openShape('free'),false,locked)
 act(tool,'Человек / фон',()=>{mode=13;folded=viewOnly=expanded=false;selBox.close()},false,locked)
 act(tool,'По слою',()=>{const a=maskedCopy(l);replaceArea(toWorld(a,l),'По прозрачности',area,combine);a.width=0;resetTemp()},false,locked)
 const more=row()
 for(const [id,title] of [['magnet','Магнитное лассо'],['poly','Многоугольник'],['paint','Кисть']])act(more,title,()=>openShape(id),mode===5&&shape===id,locked)
 if(area){
 const previewRow=row()
 act(previewRow,'Быстрая маска',toggleRed,redPreview)
 act(previewRow,showOutline?'Скрыть контур':'Показать контур',()=>showOutline=!showOutline)
 if(!locked){
 const adj=row(),rad=document.createElement('input'),out=document.createElement('span')
 rad.type='range';rad.min=1;rad.max=60;rad.value=selRadius;out.textContent=selRadius+' px'
 rad.oninput=()=>{selRadius=+rad.value;out.textContent=selRadius+' px'};adj.append('Радиус',rad,out)
 const ops=row()
 for(const [op,title] of [['edge','Уточнить край'],['soft','Растушёвка'],['grow','Расширить'],['shrink','Сжать']])act(ops,title,()=>{
 const next=op==='edge'?refineBorder(area,c.width,c.height,selRadius,photoSample()):adjustArea(area,c.width,c.height,selRadius,op)
 replaceArea(next,title);resetTemp();selBox.close()
 })
 }
 }
 const modesRow=row()
 choose(modesRow,{replace:'Новое выделение',add:'Добавить область',minus:'Вычесть область',cross:'Пересечение'},combine,v=>{combine=v;resetTemp();guides()})
 if(area){
 act(modesRow,locked?'🔒 Открепить':'Закрепить',()=>{locked=!locked;resetTemp()},locked)
 const primary=row()
 act(primary,'Скрыть маской',()=>mask('hide'),true,l.hidden)
 act(primary,'Оставить маской',()=>mask('keep'),false,l.hidden)
 }else note('Обведите объект лассо или выберите «Человек / фон». Для вырезанного слоя с прозрачностью нажмите «По слою».')
 let strength=100
 function mask(kind){
 const bits=toLayer(l)
 if(!bits.some(v=>v))return alert('Выделение не пересекает слой')
 mark('Маска · №'+l.id);l.areaMask={bits,kind,strength};showOutline=false;redPreview=false;resetTemp()
 }
 if(area||l.areaMask){
 strength=l.areaMask?.strength??100
 const p=row(),v=document.createElement('input'),o=document.createElement('span')
 v.type='range';v.min=0;v.max=100;v.value=strength;o.textContent=strength+'%'
 p.append('Маска',v,o);let moving=false
 v.oninput=()=>{strength=+v.value;o.textContent=strength+'%';if(l.areaMask){if(!moving)mark('Сила маски');moving=true;l.areaMask={...l.areaMask,strength};preview()}}
 v.onchange=()=>{moving=false;draw()}
 if(l.areaMask){
 note('На слое №'+l.id+' есть маска области. Новая заменит её.')
 act(p,'Снять маску',()=>{mark('Снять маску');delete l.areaMask})
 }
 }
 const bank=row()
 if(slots.length){
 const menu=choose(bank,slots.map(s=>s.name),'0',()=>{})
 act(bank,'Загрузить',()=>{replaceArea(slots[+menu.value].bits,'Загрузить область',area,combine);resetTemp()},false,locked)
 act(bank,'×',()=>{if(confirm('Удалить сохранённую область?')){mark('Удаление области');slots=slots.filter((_,i)=>i!==+menu.value)}})
 }
 act(bank,'Сохранить',()=>{
 const name=prompt('Название области','Область '+(slots.length+1))
 if(!name?.trim())return
 mark('Сохранение области');slots=[{name:cleanName(name),bits:area},...slots]
 },false,!area||slots.length>=6)
 if(!area)return
 const r=row()
 act(r,'Чёткая маска',()=>{replaceArea(area.map(v=>v>=128?255:0),'Чёткая маска');resetTemp()},false,locked)
 act(r,'Инверсия',()=>{replaceArea(area.map(v=>255-v),'Инверсия');resetTemp()},false,locked)
 act(r,'Снять выделение',clearArea,false,locked)
 const copy=row()
 act(copy,'На новый слой',()=>{extract(false,true);selBox.close()},false,l.hidden)
 act(copy,'Удалить пиксели',()=>{if(confirm('Удалить выделенные пиксели слоя №'+l.id+'?')){const part=selectionPixels(l);if(part)filterArea(l,part.bits,'delete',100,0)}},false,l.hidden)
 function param(name,min,max,val){
 const p=row(),v=document.createElement('input'),o=document.createElement('span')
 v.type='range';v.min=min;v.max=max;v.value=val;o.textContent=val
 v.oninput=()=>o.textContent=v.value;p.append(name,v,o);return v
 }
 const light=param('Яркость',-100,100,0),sat=param('Насыщенность',-100,100,0),blur=param('Размытие',1,100,25)
 const fx=row()
 for(const [title,kind] of [['Применить цвет','color'],['Размыть','blur']])act(fx,title,()=>{
 const part=selectionPixels(l);if(!part)return
 filterArea(l,part.bits,kind,kind==='blur'?+blur.value:+light.value,+sat.value);selBox.close()
 },false,l.hidden)
}
function selectionMemory(){
 return {area,slots,locked,showOutline}
}
function restoreMemory(saved){
 redPreview=false
 area=saved?.area||null;slots=saved?.slots||[];locked=!!area&&!!saved?.locked;showOutline=saved?.showOutline!==false;combine='replace';resetTemp()
}
function packMasks(data,meta,chunks){
 const records=[]
 function pack(bits){
 if(!bits)return null
 let i=records.indexOf(bits)
 if(i<0){i=records.length;records.push(bits);chunks.push(bits)}
 return i
 }
 const m=data.selectionState||{}
 meta.selectionState={area:pack(m.area),locked:!!m.locked,showOutline:m.showOutline!==false,slots:(m.slots||[]).map(s=>({name:s.name,ref:pack(s.bits)}))}
 for(const l of meta.layers)if(l.areaMask)l.areaMask={...l.areaMask,bits:pack(l.areaMask.bits)}
 meta.alphaSizes=records.map(v=>v.length)
 if(records.length)meta.version=2
}
async function unpackMasks(data,f,off,invalid){
 if(data.version===1){
 if(data.layers.some(l=>l.areaMask))invalid()
 return null
 }
 const sizes=data.alphaSizes,mem=data.selectionState
 if(!Array.isArray(sizes)||sizes.length>107||!Array.isArray(mem?.slots)||mem.slots.length>6)invalid()
 const arrays=[]
 for(const size of sizes){
 if(!Number.isInteger(size)||size<1||size>16777216||off+size>f.size)invalid()
 arrays.push(new Uint8Array(await f.slice(off,off+size).arrayBuffer()));off+=size
 }
 if(off!==f.size)invalid()
 function bits(i,size=data.width*data.height){
 if(!Number.isInteger(i)||arrays[i]?.length!==size)invalid()
 return arrays[i]
 }
 for(const l of data.layers)if(l.areaMask){
 const m=l.areaMask
 if(m.anchor&&(!['x','y','z','angle'].every(k=>Number.isFinite(m.anchor[k]))||m.anchor.z<=0))invalid()
 if(!['hide','keep'].includes(m.kind)||!Number.isInteger(m.strength)||m.strength<0||m.strength>100)invalid()
 const h=new DataView(await l.blob.slice(0,24).arrayBuffer())
 m.bits=bits(m.bits,h.getUint32(16)*h.getUint32(20))
 }
 return {area:mem.area===null?null:bits(mem.area),locked:!!mem.locked,showOutline:mem.showOutline!==false,slots:mem.slots.map(v=>({name:cleanName(v.name),bits:bits(v.ref)}))}
}
function pasteClip(){
 const {a,pos,z,angle,...settings}=clip
 addRaster(a,pos.x,pos.y,z,angle);Object.assign(current(),settings)
}
function toolsUI(n,row,slider,l){
 if(selLayer!==l.id){selLayer=l.id;selection=[];source=null;selecting=true}
 if(mode!==5)selection=[]
 if(mode!==8){source=null;selecting=true}
 guides()
 const hint=s=>$('#info').textContent=l.hidden?'Слой скрыт · включите его в разделе «Слои»':s
 if(mode===5){
 hint(locked?'Выделение закреплено':shape==='poly'?'Ставьте точки · затем «Замкнуть»':shape==='magnet'?'Ведите вдоль контрастного края':shape==='paint'?'Красный — выделение · голубой — вычитание':area?'Цель №'+l.id+' · нажмите «Область» для маски':'Обведите объект · затем нажмите «Область»')
 choose(n,{free:'Лассо',rect:'Прямоугольник',poly:'Многоугольник',magnet:'Магнитное лассо',paint:'Кисть выделения'},shape,id=>{openShape(id);ui();draw()})
 btn(n,'Быстрая маска',toggleRed,redPreview)
 btn(n,'Снять',clearArea,false,locked||!area)
 if(shape==='poly'){
 n=row()
 btn(n,'Замкнуть',fromPolygon,true,locked||selection.length<3)
 btn(n,'↶ Точка',()=>selection.pop(),false,!selection.length)
 btn(n,'Сброс',()=>selection=[],false,!selection.length)
 }
 if(shape==='paint'){
 n=row()
 btn(n,'＋',()=>subtractBrush=false,!subtractBrush)
 btn(n,'−',()=>subtractBrush=true,subtractBrush)
 const size=document.createElement('input'),label=document.createElement('span')
 size.type='range';size.min=2;size.max=120;size.value=selDiameter;label.textContent=selDiameter
 size.oninput=()=>{selDiameter=+size.value;label.textContent=selDiameter}
 n.append('Кисть',size,label)
 }
 n=row()
 btn(n,'Копировать',()=>extract(false),false,!area||l.hidden)
 btn(n,'Вырезать',()=>extract(true),false,!area||l.hidden)
 btn(n,'Вставить',pasteClip,!!clip,!clip)
 }else if(mode===6){
 hint('Слой №'+l.id+' · '+(erase?'Ластик':tips[tip])+' · ниже настройки кисти')
 brushPanel(n,row)
 }else if(mode===7){
 hint('Текст станет изображением на новом слое')
 const input=document.createElement('input');input.type='text';input.value=caption;input.oninput=()=>caption=input.value;input.maxLength=120;input.placeholder='Введите текст';n.append(input)
 const p=row();colorControl(p)
 const font=choose(p,{'system-ui':'Гротеск',Georgia:'С засечками',monospace:'Моноширинный','Arial Black':'Жирный'},'system-ui',()=>{})
 const add=()=>{
 const text=input.value.trim();if(!text)return;caption=''
 const style='bold 120px '+font.value
 const m=surface(1,1).getContext('2d');m.font=style
 const width=m.measureText(text).width+40,k=Math.min(1,2048/width),a=surface(width*k,180*k),b=a.getContext('2d')
 b.scale(k,k);b.font=style;b.fillStyle=paint;b.fillText(text,20,130)
 addRaster(a,c.width/2,c.height/2,Math.min(c.width*.8/a.width,c.height*.3/a.height)*100)
 }
 btn(p,'Добавить',add,true)
 input.onkeydown=e=>{if(e.key==='Enter'){add();ui();draw()}}
 }else if(mode===8){
 hint(selecting?'Коснитесь образца на фото':'Проведите по участку для замены')
 btn(n,'Штамп',()=>heal=false,!heal)
 btn(n,'Лечение',()=>heal=true,heal)
 if(heal)choose(row(),{'25':'Лечение 25%','50':'Лечение 50%','75':'Лечение 75%','100':'Лечение 100%'},String(healPower),v=>healPower=+v)
 btn(n,'Образец',()=>{source=null;selecting=true},selecting)
 slider('Размер',null,3,110)
 }
}
let paintSize=22
const tips={round:'Круглая',smoke:'Дым',fog:'Туман',spark:'Искры',light:'Свет',pen:'Перо',chalk:'Мел',dry:'Сухая кисть',spray:'Аэрозоль',bokeh:'Боке',star:'Звёзды'}
let tip='round',hardness=100,spacing=16,stampCache=null