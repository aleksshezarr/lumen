
const $=s=>document.querySelector(s),c=$('canvas'),g=c.getContext('2d'),panel=$('section'),bar=$('footer'),file=$('#file'),box=$('dialog'),modes=['Слои','Монтаж','Маска','Свет','Цвет','Выделить','Кисть','Текст','Ретушь','Кривые','HSL','Эффекты','Пресеты','Фон','Удаление','Кожа','Пластика','Размытие','Выравнивание','Стиль','Градиент','Форма','Обрезка','Баланс','Локально','Гистограмма']
let layers=[],idx=0,mode=0,past=[],future=[],brush=22,restore=false,drag,seq=0,url
const current=()=>layers[idx],state=()=>[idx,layers.map(l=>({...l})),historyTitle,selectionMemory(),c.width,c.height],buttons=()=>{$('#u').disabled=!past.length;$('#r').disabled=!future.length}
function mark(title){past.push(state());historyTitle=title||modes[mode];if(past.length>60)past.shift()
const unique=new Set(layers.map(l=>l.a));let total=0
for(let i=past.length-1;i>=0;i--){
 for(const l of past[i][1])if(!unique.has(l.a)){unique.add(l.a);total+=l.a.width*l.a.height*4}
 for(const bits of [past[i][3]?.area,...(past[i][3]?.slots||[]).map(x=>x.bits),...past[i][1].map(l=>l.areaMask?.bits)])if(bits&&!unique.has(bits)){total+=bits.byteLength;unique.add(bits)}
 if(total>(navigator.deviceMemory<=4?24000000:48000000)&&i<past.length-1){past.splice(0,i+1);break}
};future=[];buttons()}
function load(s){picking=null;selection=[];source=null;selecting=true;[idx,layers,historyTitle]=s;restoreMemory(s[3]);if(c.width!==s[4]||c.height!==s[5]){c.width=s[4];c.height=s[5];resetCrop();resetView()}ui();draw();buttons()}
function back(){future.push(state());load(past.pop())}
function forward(){past.push(state());load(future.pop())}
file.onchange=async()=>{
let f=file.files[0];if(!f)return;file.disabled=true
file.value=''
let img=new Image(),src=URL.createObjectURL(f)
try{img.src=src;await img.decode()
let k=Math.min(1,limit/Math.max(img.width,img.height)),a=document.createElement('canvas')
a.width=Math.max(1,Math.round(img.width*k));a.height=Math.max(1,Math.round(img.height*k));a.getContext('2d').drawImage(img,0,0,a.width,a.height)
if(!layers.length){c.width=a.width;c.height=a.height;c.hidden=bar.hidden=false;$('#start').hidden=true;$('#out').disabled=false}else mark("Добавлено фото")
idx=layers.length;layers.push({a,id:++seq,x:c.width/2,y:c.height/2,z:Math.min(c.width/a.width,c.height/a.height)*100,angle:0,opacity:100,light:0,contrast:0,sat:0,temp:0,hue:0,strokes:[]});mode=0;if(layers.length===1)folded=true;ui();draw()
}catch(e){alert('Не удалось открыть фото. Попробуйте JPEG или PNG.')}finally{file.disabled=false;URL.revokeObjectURL(src)}}
const tmp=document.createElement('canvas'),t=tmp.getContext('2d')
const blends={'source-over':'Обычный',multiply:'Умножение',screen:'Экран',overlay:'Перекрытие','soft-light':'Мягкий свет',darken:'Затемнение',lighten:'Осветление',difference:'Разница',color:'Цветность',hue:'Тон',saturation:'Насыщенность',luminosity:'Яркость',exclusion:'Исключение','color-dodge':'Осветление основы','color-burn':'Затемнение основы','hard-light':'Жёсткий свет'}
let paint='#b4ff94',erase=false,heal=false,source=null,selecting=true,stroke=null,selection=[],clip=null,selLayer,shape='free',ink=1,soft=false
const guide=$('#guide'),pen=guide.getContext('2d')
function surface(w,h){
 const a=document.createElement('canvas')
 a.width=Math.max(1,Math.ceil(w));a.height=Math.max(1,Math.ceil(h));return a
}
function duplicate(a){
 const b=surface(a.width,a.height);b.getContext('2d').drawImage(a,0,0);return b
}
function addRaster(a,x=c.width/2,y=c.height/2,z=100,angle=0){
 mark('Новый слой · '+modes[mode]);idx=layers.length
 layers.push({id:++seq,a,x,y,z,angle,opacity:100,light:0,contrast:0,sat:0,temp:0,hue:0,strokes:[]})
 mode=1
}
function choose(parent,options,value,change){
 const el=document.createElement('select')
 for(const [key,text] of Object.entries(options))el.add(new Option(text,key))
 el.value=value;el.onchange=()=>change(el.value);parent.append(el);return el
}
function colorControl(parent){
 const el=document.createElement('input');el.type='color';el.value=paint
 el.oninput=()=>paint=el.value;parent.append(el)
}
function localPoint(p,l=current()){
 const a=-l.angle*Math.PI/180,X=p.x-l.x,Y=p.y-l.y
 return {x:l.a.width/2+(X*Math.cos(a)-Y*Math.sin(a))*100/l.z,y:l.a.height/2+(X*Math.sin(a)+Y*Math.cos(a))*100/l.z}
}
function globalPoint(p,l=current()){
 const a=l.angle*Math.PI/180,X=p.x-l.a.width/2,Y=p.y-l.a.height/2
 return {x:l.x+(X*Math.cos(a)-Y*Math.sin(a))*l.z/100,y:l.y+(X*Math.sin(a)+Y*Math.cos(a))*l.z/100}
}
function trace(ctx,points){
 ctx.beginPath();points.forEach(({x,y},i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath()
}
function guides(){
 guide.hidden=true
 if(!(mode===1&&gridOn)&&mode!==22&&!area&&mode!==5&&mode!==8&&mode!==13&&mode!==14)return
 if(guide.width!==c.width||guide.height!==c.height){guide.width=c.width;guide.height=c.height}
 guide.hidden=false;pen.clearRect(0,0,c.width,c.height);if(mode===22){cropGuide();return}drawOutline()
 const scale=c.width/Math.max(1,c.getBoundingClientRect().width)
 if(mode===1&&gridOn)rulerLines(scale)
 pen.save();pen.lineWidth=scale*1.6;pen.strokeStyle='#bd9bff'
 if((mode===13||mode===14)&&region&&regionOwner===current().a){
 const l=current()
 pen.translate(l.x,l.y);pen.rotate(l.angle*Math.PI/180);pen.scale(l.z/100,l.z/100)
 pen.globalAlpha=.46;pen.drawImage(region,-l.a.width/2,-l.a.height/2)
 }
 if(mode===5&&selection.length){
 if(shape==='poly'){
 pen.fillStyle='#bd9bff'
 for(const p of selection){pen.beginPath();pen.arc(p.x,p.y,3*scale,0,Math.PI*2);pen.fill()}
 }
 trace(pen,selection);pen.fillStyle='#bd9bff29';pen.fill()
 pen.strokeStyle='#111';pen.stroke();pen.strokeStyle='#fff';pen.setLineDash([5*scale,5*scale]);pen.stroke()
 }
 if(mode===8&&source){
 const {x,y}=globalPoint(source)
 pen.beginPath();pen.arc(x,y,9*scale,0,Math.PI*2);pen.moveTo(x-13*scale,y);pen.lineTo(x+13*scale,y);pen.moveTo(x,y-13*scale);pen.lineTo(x,y+13*scale);pen.stroke()
 }
 pen.restore()
}
function matrixFor(p){
 const a=p.px/200,b=p.py/200,k=p.skew/100,bend=p.bend/100
 const shrink=(1-Math.abs(a)-Math.abs(b))/(1+Math.abs(k))
 return {a,b,k,bend,shrink}
}
function warpPixels(src,out,w,h,p){
 const {a,b,k,bend,shrink}=matrixFor(p)
 for(let y=0,j=0;y<h;y++){
 const vy=(2*(y+.5)/h-1)*(1+Math.abs(bend))
 for(let x=0;x<w;x++,j+=4){
 const X=2*(x+.5)/w-1,Y=(vy-bend*(1-X*X))/shrink,U=X/shrink-k*Y
 const det=1-a*U-b*Y
 if(det<=0)continue
 const u=U/det,v=Y/det
 if(Math.abs(u)>1||Math.abs(v)>1)continue
 const sx=Math.min(w-1,Math.max(0,(u+1)*w/2-.5)),sy=Math.min(h-1,Math.max(0,(v+1)*h/2-.5))
 const ix=Math.floor(sx),iy=Math.floor(sy),i=4*(iy*w+ix),dx=ix+1<w?4:0,dy=iy+1<h?4*w:0
 const f=sx-ix,g=sy-iy
 const A=(1-f)*(1-g)*src[i+3],B=f*(1-g)*src[i+dx+3],C=(1-f)*g*src[i+dy+3],D=f*g*src[i+dx+dy+3],alpha=A+B+C+D
 out[j+3]=alpha
 if(alpha)for(let q=0;q<3;q++)out[j+q]=(A*src[i+q]+B*src[i+dx+q]+C*src[i+dy+q]+D*src[i+dx+dy+q])/alpha
 }
 }
}
const warpBox=$('#warpBox'),warpPreview=$('#warpPreview')
function maskedCopy(l){
 const a=duplicate(l.a);applyMask(a.getContext('2d'),l,a.width,a.height);return a
}
function openWarp(l){
 const p={px:0,py:0,skew:0,bend:0},controls=$('#warpControls')
 controls.innerHTML=''
 const k=Math.min(1,480/Math.max(l.a.width,l.a.height))
 const w=warpPreview.width=Math.max(1,Math.round(l.a.width*k)),h=warpPreview.height=Math.max(1,Math.round(l.a.height*k))
 const ctx=warpPreview.getContext('2d'),a=maskedCopy(l)
 ctx.drawImage(a,0,0,w,h);a.width=0
 const src=ctx.getImageData(0,0,w,h)
 const render=()=>{
 const dest=ctx.createImageData(w,h);warpPixels(src.data,dest.data,w,h,p);ctx.putImageData(dest,0,0)
 }
 for(const [key,title,max] of [['px','Глубина X',55],['py','Глубина Y',55],['skew','Сдвиг',65],['bend','Изгиб',60]]){
 const n=controls.appendChild(document.createElement('nav'));n.className='adjust'
 const el=document.createElement('input'),label=document.createElement('span')
 el.type='range';el.min=-max;el.max=max;el.value=0;label.textContent='0';el.setAttribute('aria-label',title)
 el.oninput=()=>{p[key]=+el.value;label.textContent=el.value;render()}
 n.append(title,el,label)
 }
 $('#warpApply').onclick=()=>{
 if(Object.values(p).some(Boolean)){
 const full=maskedCopy(l),b=full.getContext('2d'),W=full.width,H=full.height
 const result=b.createImageData(W,H)
 warpPixels(b.getImageData(0,0,W,H).data,result.data,W,H,p)
 b.putImageData(result,0,0)
 mark('Деформация');l.a=full;delete l.areaMask;l.strokes=[];l.maskFade=null;l.maskInverse=false
 ui();draw()
 }
 warpBox.close()
 }
 warpBox.showModal()
}
function flipLayer(l,axis){
 const a=surface(l.a.width,l.a.height),b=a.getContext('2d')
 const hor=axis==='x'
 b.translate(hor?a.width:0,hor?0:a.height);b.scale(hor?-1:1,hor?1:-1);b.drawImage(l.a,0,0)
 mark('Отражение');mirrorArea(l,hor);l.a=a
 l.strokes=l.strokes.map(s=>({...s,points:s.points.map(([x,y])=>hor?[a.width-x,y]:[x,a.height-y])}))
 if(l.maskFade)l.maskFade={...l.maskFade,angle:hor?180-l.maskFade.angle:-l.maskFade.angle}
}
function alignLayer(l,axis,side){
 const r=l.angle*Math.PI/180,A=Math.abs(Math.cos(r)),B=Math.abs(Math.sin(r)),X=axis==='x'
 const size=X?c.width:c.height,span=(X?A*l.a.width+B*l.a.height:B*l.a.width+A*l.a.height)*l.z/100
 mark();l[axis]=size/2+side*(size-span)/2
}
function gradientFor(ctx,w,h,angle,radial,from,to){
 const r=angle*Math.PI/180,x=Math.cos(r),y=Math.sin(r),len=(Math.abs(x)*w+Math.abs(y)*h)/2
 const gradient=radial?ctx.createRadialGradient(w/2,h/2,0,w/2,h/2,Math.hypot(w,h)/2):ctx.createLinearGradient(w/2-x*len,h/2-y*len,w/2+x*len,h/2+y*len)
 gradient.addColorStop(0,from);gradient.addColorStop(1,to);return gradient
}
let copiedStyle=null,baseline=null,gridOn=false,snapOn=false,measureId=0
const styleKeys=['outline','lineColor','shadow','shadowColor','shadowBlur','shadowX','shadowY','inner','outer','glowColor','glowRadius']
const layerLabel=l=>l.title||'Слой №'+l.id
const restricted=l=>l?.protectedLayer||l?.adjustment
function addCorrection(){
 let pos=idx+1;while(layers[pos]?.clipBelow)pos++
 addRaster(surface(1,1))
 const l=layers.pop()
 l.adjustment=true;l.title='Коррекция №'+l.id
 layers.splice(pos,0,l);idx=pos;mode=3;folderFilter=''
}
let picking=null,collection='',shelfEpoch=0
const shelf=$('#objects'),shelfList=$('#objectList')
function maskBits(l){
 const m=l.areaMask,anchor=m.anchor
 if(!anchor)return m.bits
 const dx=(l.x-anchor.x)*100/anchor.z,dy=(l.y-anchor.y)*100/anchor.z,r=anchor.angle*Math.PI/180
 const w=l.a.width,h=l.a.height
 return mapAlpha(m.bits,w,h,w,h,{x:w/2+dx*Math.cos(r)+dy*Math.sin(r),y:h/2+dy*Math.cos(r)-dx*Math.sin(r),angle:l.angle-anchor.angle,z:l.z*100/anchor.z},false)
}
function switchMask(l){
 const {x,y,z,angle,areaMask:m}=l
 mark('Связь маски')
 l.areaMask=m.anchor?{...m,bits:maskBits(l),anchor:null}:{...m,anchor:{x,y,z,angle}}
}