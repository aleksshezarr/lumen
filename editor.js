
function composite(list,g){
for(let l of list){
if(l.adjustment){if(!l.hidden&&l.opacity)gradeComposite(l,g);continue}
if(l.hidden)continue
let w=l.a.width,h=l.a.height
const basic=l.light||l.contrast||l.sat||l.temp||l.hue
const grade=!(before&&current()===l)&&(basic||l.tint||l.wb||l.denoise||l.shadows||l.highlights||l.sharp||l.grain||l.vignette||Object.keys(l.hsl||{}).length||Object.keys(l.curves||{}).length)
const plain=!grade&&!l.areaMask&&!l.maskFade&&!l.maskInverse&&!l.strokes.length&&!l.shadow&&!l.outline&&!l.outer&&!l.inner
if(!plain){if(tmp.width!==w||tmp.height!==h){tmp.width=w;tmp.height=h}else t.clearRect(0,0,w,h);t.drawImage(l.a,0,0)}
if(grade){
const cacheable=w*h<=4300000&&(lastGrade?.source===l.a||!stroke&&(l===current()||!lastGrade))
const gradeKey=cacheable?JSON.stringify(settingsFor(l)):''
if(cacheable&&lastGrade?.source===l.a&&lastGrade.key===gradeKey){
 t.putImageData(lastGrade.image,0,0)
}else{
 if(cacheable)lastGrade=null
let im=t.getImageData(0,0,w,h),d=im.data;applyGrade(d,w,h,l);t.putImageData(im,0,0);if(cacheable)lastGrade={source:l.a,key:gradeKey,image:im}}}
if(!plain)applyMask(t,l,w,h)
paintObject(l,w,h,plain,g)}
if(tmp.width*tmp.height>4300000)tmp.width=0
}
function draw(){
if(nextDraw){cancelAnimationFrame(nextDraw);nextDraw=0}
if(lastGrade&&!layers.some(l=>l.a===lastGrade.source))lastGrade=null
if(!before)scheduleSave()
if(before&&baseline){
 g.clearRect(0,0,c.width,c.height)
 const k=Math.min(c.width/baseline.width,c.height/baseline.height)
 g.drawImage(baseline,(c.width-baseline.width*k)/2,(c.height-baseline.height*k)/2,baseline.width*k,baseline.height*k);return
}
g.clearRect(0,0,c.width,c.height)
composite(layers,g)
if(!baseline&&layers.length)grabBaseline()
if(!before)guides()
if(mode===1&&distances(current()))$('#info').textContent=distances(current())
histogram()
}
function btn(parent,name,fn,on=false,off=false){let b=document.createElement('button');b.textContent=name;b.className=on?'on':'';b.disabled=off;b.onclick=()=>{fn();ui();draw()};parent.append(b);return b}
function ui(){if(mode!==0||folded||viewOnly)picking=null;if(mode!==5&&shape==='poly')selection=[];syncBadge();if($('#workLink'))$('#workLink').hidden=true;try{renderTools()}finally{layout()}}
function renderTools(){
if(mode!==23)pipette=false
stage.classList.add('editing');panel.hidden=false;let l=current();panel.innerHTML=bar.innerHTML=''
$('#info').textContent=c.width+' × '+c.height+' · №'+l.id+(l.hidden?' скрыт':mode===1?' · 1 — сдвиг · 2 — размер и поворот':mode===2?' · Проведите по фото':' · Два пальца — размер и поворот')
toolbar()
let row=()=>panel.appendChild(document.createElement('nav')),n=row()
function slider(title,key,min,max){let p=row(),v=document.createElement('input'),o=document.createElement('span');v.type='range';v.min=min;v.max=max;v.value=key?l[key]:brush;o.textContent=Math.round(+v.value);p.append(title,v,o);let changed=false;v.oninput=()=>{if(key){if(!changed)mark(title);changed=true;l[key]=+v.value;draw()}else brush=+v.value;o.textContent=v.value};v.onchange=()=>changed=false}
if(mode!==0&&(l.protectedLayer||l.adjustment&&![3,4,9,10,11,12,25].includes(mode))){
 $('#info').textContent=layerLabel(l)
 if(l.protectedLayer)btn(n,'Разблокировать слой',()=>{mark('Разблокировать');l.protectedLayer=false})
 else btn(n,'Настроить коррекцию',()=>mode=3)
 btn(n,'К слоям',()=>mode=0)
 return
}
if(!l.adjustment&&mode===3){smartPanel(n,l);matchUI(n,row,l)}
if(!l.adjustment&&mode===11){n.remove();opticsUI(row,l)}
toolsUI(n,row,slider,l)
if(mode>=18){region=regionOwner=null;regionMode=-1}
if(mode>=22)return proUI(n,row,l,slider)
if(mode===21){$('#info').textContent='Перспектива · наклон · изгиб';btn(n,'Открыть предпросмотр',()=>openWarp(l),true);return}
if(mode>=18)return extraUI(n,row,l)
if(mode>=13)return effectUI(n,row,l,slider)
if(regionMode!==-1){region=regionOwner=null;regionMode=-1}
if(mode===3||mode===4||mode>=9)return colorPanel(n,row,l)
if(mode>=5)return
if(!mode){
const head=document.createElement("div");head.className="drawerHead";head.textContent="Слои · "+layers.length;btn(head,"Готово",()=>folded=true,true);panel.prepend(head);n.className="tiles"
if(!picking){groupPanel(row,l)
btn(n,'＋ Фото',()=>file.click());btn(n,'＋ Слой',()=>{addRaster(surface(c.width,c.height));mode=6;erase=false})}

layers.forEach((a,i)=>{
 if(folderFilter&&a.folder!==folderFilter)return
 const b=btn(n,(picking?(picking.has(a.id)?'✓ ':'○ '):'')+(a.areaMask?'◐ ':'')+(a.folder?'▱ ':'')+(a.protectedLayer?'🔒 ':'')+(a.clipBelow?'↳ ':'')+(a.title||'№'+a.id)+(a.hidden?' ◌':''),()=>picking?togglePick(i):idx=i,picking?picking.has(a.id):i===idx)
 b.classList.add('tile')
 if(!thumbs.has(a.a)){
 const mini=document.createElement('canvas');mini.width=mini.height=90
 const scale=90/Math.min(a.a.width,a.a.height),w=a.a.width*scale,h=a.a.height*scale
 mini.getContext('2d').drawImage(a.a,(90-w)/2,(90-h)/2,w,h)
 thumbs.set(a.a,mini.toDataURL())
 }
 const pic=new Image();pic.src=thumbs.get(a.a);pic.alt='Слой '+a.id;b.prepend(pic)
 if(i===idx)n.scrollTop=Math.max(0,b.offsetTop-n.clientHeight+60)
})
if(picking){pickControls(row);return}
objectControls(row,l)
layerActions(row,l)
if(l.protectedLayer)return
n=row();btn(n,l.hidden?'Показать':'Скрыть',()=>{mark('Видимость слоя');l.hidden=!l.hidden})
for(let d of [1,-1])btn(n,d>0?'Выше':'Ниже',()=>{mark('Порядок слоёв');layers.splice(idx,1);idx+=d;layers.splice(idx,0,l)},false,!layers[idx+d])
btn(n,'Удалить',()=>{mark('Удаление слоя');layers.splice(idx,1);idx=Math.max(0,idx-1)},false,layers.length===1)
if(!l.adjustment){const mix=row();mix.append('Наложение');choose(mix,blends,l.blend||'source-over',v=>{mark('Наложение');l.blend=v;draw()})}
slider('Непрозрачность','opacity',0,100)
}else if(mode===1){geometryUI(row,l);btn(n,'По центру',()=>{mark();l.x=c.width/2;l.y=c.height/2});slider('Размер, %','z',1,Math.max(400,Math.ceil(l.z)));slider('Поворот','angle',-180,180)}
else if(mode===2){btn(n,'Стереть',()=>restore=false,!restore);btn(n,'Вернуть',()=>restore=true,restore);btn(n,'Сбросить',()=>{mark();l.strokes=[];l.maskFade=null;l.maskInverse=false;delete l.areaMask});slider('Кисть',null,3,100);advancedMask(l,row)}
}
function move(e){if(!drag||drag.id!==e.pointerId)return
let l=current(),a=-l.angle*Math.PI/180,k=100/l.z,x=(e.clientX-drag.left)*drag.f,y=(e.clientY-drag.top)*drag.f
if(mode===1){l.x=drag.x+x;l.y=drag.y+y}
else{let X=x-l.x,Y=y-l.y,p=l.strokes.at(-1).points;p.push([l.a.width/2+k*(X*Math.cos(a)-Y*Math.sin(a)),l.a.height/2+k*(X*Math.sin(a)+Y*Math.cos(a))]);if(p.length===1)p.push([p[0][0]+.01,p[0][1]])}
draw()}
c.onpointerdown=e=>{if(viewOnly||before||restricted(current()))return
 if(mode===22){if(!cropDrag){c.setPointerCapture(e.pointerId);cropDrag={id:e.pointerId,p:point(e),rect:cropRect()}}return}
 if(mode===23&&pipette){pickNeutral(e);return}
 if(mode===24)return beginTool(e)
 if((mode>=5&&mode<=8)||(mode>=13&&mode<=17))return beginTool(e);if(mode!==2||drag||current().hidden)return
c.setPointerCapture(e.pointerId);mark();let l=current(),b=c.getBoundingClientRect(),f=c.width/b.width
drag={id:e.pointerId,left:b.left,top:b.top,f,x:l.x-(e.clientX-b.left)*f,y:l.y-(e.clientY-b.top)*f}
if(mode===2)l.strokes=[...l.strokes,{restore,size:brush*f*100/l.z,points:[]}]
move(e)}
