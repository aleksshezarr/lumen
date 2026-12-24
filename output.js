
function fitSize(w,h,max){
 const k=Math.min(1,max/Math.max(w,h))
 return [Math.max(1,Math.round(w*k)),Math.max(1,Math.round(h*k))]
}
function outputLabel(){
 const [w,h]=fitSize(c.width,c.height,+exportSize.value||4096)
 $('#outputSize').textContent=w+' × '+h+' px'
 $('#percent').textContent=quality.value+'%'
}
quality.oninput=exportSize.onchange=()=>{$('#link').textContent='';outputLabel()}
function showExport(){
 stopBefore()
 if(nextDraw)draw()
 $('#link').textContent='';outputLabel();box.showModal()
}
async function save(ext){
 const link=$('#link'),[w,h]=fitSize(c.width,c.height,+exportSize.value||4096)
 let a=c
 link.textContent='Подготовка…'
 try{
 if(ext==='jpeg'||w!==c.width||h!==c.height){
 a=surface(w,h);const b=a.getContext('2d')
 if(ext==='jpeg'){b.fillStyle='white';b.fillRect(0,0,w,h)}
 b.imageSmoothingQuality='high';b.drawImage(c,0,0,w,h)
 }
 const blob=await new Promise(ok=>a.toBlob(ok,'image/'+ext,+quality.value/100))
 if(!blob||blob.type!=='image/'+ext)throw Error()
 const f=new File([blob],'Lumen-'+w+'x'+h+'.'+ext,{type:blob.type})
 if(url)URL.revokeObjectURL(url)
 url=URL.createObjectURL(blob)
 const direct=document.createElement('a');direct.download=f.name;direct.href=url
 direct.textContent='Скачать '+f.name+' · '+(blob.size/1048576).toFixed(2)+' МБ'
 link.textContent='';link.append(direct)
 if(navigator.canShare?.({files:[f]})){
 const share=()=>navigator.share({files:[f]}).catch(()=>{})
 const button=document.createElement('button');button.textContent='Поделиться';button.onclick=share;link.append(button)
 await share()
 }else direct.click()
 }catch{link.textContent=ext==='webp'?'Браузер не смог сохранить WebP. Выберите PNG или JPEG.':'Ошибка экспорта. Попробуйте меньший размер.'}
 finally{if(a!==c)a.width=0}
}
let before=false
const compare=$('#compare')
function stopBefore(){
 if(!before)return
 before=false;compare.classList.remove('on');guides();draw()
}
compare.onpointerdown=e=>{
 if(stroke||drag||touches.size)return
 e.preventDefault();compare.setPointerCapture(e.pointerId);before=true;compare.classList.add('on');guide.hidden=true;draw()
}
compare.onlostpointercapture=compare.onpointercancel=compare.onpointerup=stopBefore
window.addEventListener('blur',stopBefore)
function reduceNoise(d,w,h,level){
 const ring=new Uint8ClampedArray(w*12)
 for(let y=0;y<h;y++){
 const line=w*4
 ring.set(d.subarray(y*line,(y+1)*line),(y%3)*line)
 if(y<2)continue
 for(let x=1;x<w-1;x++){
 const j=((y-1)*w+x)*4
 if(!d[j+3])continue
 let r=0,g=0,b=0,n=0
 for(let row=0;row<3;row++)for(let a=-1;a<=1;a++){
 const k=(row*w+x+a)*4
 if(!ring[k+3])continue
 const dist=Math.abs(ring[k]-d[j])+Math.abs(ring[k+1]-d[j+1])+Math.abs(ring[k+2]-d[j+2])
 const weight=Math.max(0,1-dist/(30+level))*(a===0||row===(y-1)%3?1:.7071)
 n+=weight;r+=ring[k]*weight;g+=ring[k+1]*weight;b+=ring[k+2]*weight
 }
 if(n){d[j]+=(r/n-d[j])*level/100;d[j+1]+=(g/n-d[j+1])*level/100;d[j+2]+=(b/n-d[j+2])*level/100}
 }
 }
}
function histData(d){
 const bins=Array.from({length:4},()=>new Uint32Array(256))
 for(let i=0;i<d.length;i+=4)if(d[i+3]){
 bins[0][Math.round(.299*d[i]+.587*d[i+1]+.114*d[i+2])]++
 for(let k=0;k<3;k++)bins[k+1][d[i+k]]++
 }
 return bins
}
let histogramChannel=0,pipette=false,brushEV=45,brushSat=0,brushWarm=0
function histogram(){
 const graph=$('#histogram')
 if(mode!==25||!graph)return
 const [w,h]=fitSize(c.width,c.height,512),sample=surface(w,h),b=sample.getContext('2d')
 b.drawImage(c,0,0,w,h)
 const bins=histData(b.getImageData(0,0,w,h).data)[histogramChannel],peak=Math.max(1,...bins)
 sample.width=0
 const stats=$('#histStats')
 const total=bins.reduce((a,b)=>a+b,0)||1
 if(stats)stats.textContent='Среднее '+Math.round(bins.reduce((a,b,i)=>a+b*i,0)/total)+' · 0: '+(100*bins[0]/total).toFixed(1)+'% · 255: '+(100*bins[255]/total).toFixed(1)+'% (выборка)'
 const path=Array.from(bins,(v,i)=>i+','+(100-98*Math.sqrt(v/peak))).join(' ')
 const color=['#ddf2e4','#ff797c','#81df99','#8fbaff'][histogramChannel]
 graph.innerHTML='<svg width="100%" height="100%" viewBox="0 0 256 100" preserveAspectRatio="none"><polygon points="0,100 '+path+' 256,100" fill="'+color+'"/></svg>'
}
function whiteGains(r,g,b){
 const mean=(r+g+b)/3
 return [r,g,b].map(v=>Math.max(.35,Math.min(3,mean/Math.max(1,v))))
}
function pickNeutral(e){
 const l=current(),p=localPoint(point(e)),x=Math.floor(p.x),y=Math.floor(p.y)
 if(x<0||y<0||x>=l.a.width||y>=l.a.height||l.hidden)return
 const [r,g,b,a]=l.a.getContext('2d').getImageData(x,y,1,1).data
 if(!a||Math.min(r,g,b)<6)return alert('Выберите светлый серый участок без прозрачности.')
 mark('Пипетка баланса белого');l.wb=whiteGains(r,g,b);l.temp=l.tint=0;pipette=false;ui();draw()
}
function brushColor(d,i,amount,ev,sat,warm){
 const y=.299*d[i]+.587*d[i+1]+.114*d[i+2],gain=2**(ev/100)
 for(let k=0;k<3;k++){
 const v=d[i+k],result=(y+(v-y)*(1+sat/100))*gain+(1-k)*warm*.5
 d[i+k]=v+(result-v)*amount
 }
}
function localDab(s,p){
 const r=s.radius,w0=s.original.width,h0=s.original.height
 const x=Math.max(0,Math.floor(p.x-r)),y=Math.max(0,Math.floor(p.y-r))
 const w=Math.min(w0-x,Math.ceil(p.x+r)-x),h=Math.min(h0-y,Math.ceil(p.y+r)-y)
 if(w<=0||h<=0)return
 const image=s.ctx.getImageData(x,y,w,h),base=s.original.getContext('2d').getImageData(x,y,w,h).data
 for(let v=0,j=0;v<h;v++)for(let u=0;u<w;u++,j+=4){
 const i=(v+y)*w0+x+u
 const amount=Math.round(255*Math.min(1,Math.max(0,1-((u+x-p.x)**2+(v+y-p.y)**2)/(r*r))*1.6)*(s.boundary?s.boundary[i]/255:1))
 if(amount<=s.coverage[i])continue
 s.coverage[i]=amount
 brushColor(base,j,amount/255,brushEV,brushSat,brushWarm)
 image.data[j]=base[j];image.data[j+1]=base[j+1];image.data[j+2]=base[j+2]
 }
 s.ctx.putImageData(image,x,y)
}
const ratios={'free':'Свободно','1:1':'1:1','4:3':'4:3','3:4':'3:4','16:9':'16:9','9:16':'9:16','3:2':'3:2','2:3':'2:3'}
let cropRatio='free',cropW=100,cropH=100,cropX=.5,cropY=.5,cropDrag=null
function resetCrop(){cropRatio='free';cropW=cropH=100;cropX=cropY=.5;cropDrag=null}
function cropRect(){
 let w=c.width,h=c.height
 if(cropRatio!=='free'){
 const [x,y]=cropRatio.split(':').map(Number)
 const unit=Math.floor(Math.min(w/x,h/y)*cropW/100)
 w=Math.min(c.width,Math.max(1,unit)*x);h=Math.min(c.height,Math.max(1,unit)*y)
 }else{w=Math.max(1,Math.round(w*cropW/100));h=Math.max(1,Math.round(h*cropH/100))}
 return {x:Math.round((c.width-w)*cropX),y:Math.round((c.height-h)*cropY),w,h}
}
function cropGuide(){
 const r=cropRect(),k=c.width/Math.max(1,c.getBoundingClientRect().width)
 pen.save();pen.fillStyle='#0009';pen.fillRect(0,0,c.width,c.height);pen.clearRect(r.x,r.y,r.w,r.h)
 pen.strokeStyle='#ebffcf';pen.lineWidth=1.5*k;pen.strokeRect(r.x,r.y,r.w,r.h)
 pen.strokeStyle='#ffffff75';pen.lineWidth=k*.65;pen.beginPath()
 for(const f of [1/3,2/3]){
 pen.moveTo(r.x+r.w*f,r.y);pen.lineTo(r.x+r.w*f,r.y+r.h)
 pen.moveTo(r.x,r.y+r.h*f);pen.lineTo(r.x+r.w,r.y+r.h*f)
 }
 pen.stroke();pen.restore()
 $('#info').textContent=r.w+' × '+r.h+' · перетащите рамку'
}
function cropBits(bits,r,width){
 if(!bits)return null
 const out=new Uint8Array(r.w*r.h)
 for(let i=0;i<r.h;i++){const j=(r.y+i)*width+r.x;out.set(bits.subarray(j,j+r.w),i*r.w)}
 return out
}
function applyCrop(){
 const r=cropRect()
 if(r.w===c.width&&r.h===c.height)return
 mark('Кадрирование')
 area=cropBits(area,r,c.width);slots=slots.map(s=>({...s,bits:cropBits(s.bits,r,c.width)}))
 if(area&&!area.some(v=>v)){area=null;locked=false}
 for(const l of layers){l.x-=r.x;l.y-=r.y
 const m=l.areaMask,a=m?.anchor
 if(a)l.areaMask={...m,anchor:{...a,x:a.x-r.x,y:a.y-r.y}}
 }
 c.width=r.w;c.height=r.h;resetCrop();resetView();resetTemp();mode=1
}
function dragCrop(e){
 if(!cropDrag||e.pointerId!==cropDrag.id)return
 const r=cropDrag.rect,p=point(e)
 const clamp=v=>Math.max(0,Math.min(1,v))
 if(c.width>r.w)cropX=clamp((r.x+p.x-cropDrag.p.x)/(c.width-r.w))
 if(c.height>r.h)cropY=clamp((r.y+p.y-cropDrag.p.y)/(c.height-r.h))
 guides()
}
function proUI(n,row,l,slider){
 const hint=s=>$('#info').textContent=s
 const param=(name,value,min,max,change)=>{
 const p=row(),v=document.createElement('input'),o=document.createElement('span')
 p.className='adjust';v.type='range';v.min=min;v.max=max;v.value=value;v.setAttribute('aria-label',name)
 o.textContent=value;p.append(name,v,o);v.oninput=()=>{o.textContent=v.value;change(+v.value)}
 }
 if(mode===22){
 choose(n,ratios,cropRatio,v=>{resetCrop();cropRatio=v;ui()})
 btn(n,'Сброс',resetCrop);btn(n,'Обрезать',applyCrop,true)
 param(cropRatio==='free'?'Ширина %':'Размер %',cropW,5,100,v=>{cropW=v;guides()})
 if(cropRatio==='free')param('Высота %',cropH,5,100,v=>{cropH=v;guides()})
 }else if(mode===23){
 hint(pipette?'Коснитесь нейтрального участка слоя':'Баланс белого · слой №'+l.id)
 btn(n,'Пипетка',()=>pipette=!pipette,pipette)
 btn(n,'Сброс',()=>{mark('Баланс белого');l.wb=null;l.temp=l.tint=0;pipette=false})
 rangeControl(row,'Теплота',l.temp||0,-100,100,v=>l.temp=v)
 rangeControl(row,'Тон',l.tint||0,-100,100,v=>l.tint=v)
 }else if(mode===24){
 hint(area?'Кисть действует внутри выделения':'Проведите кистью по слою №'+l.id)
 n.remove();slider('Кисть',null,2,125)
 param('Свет ×100',brushEV,-150,150,v=>brushEV=v)
 param('Насыщенность',brushSat,-100,100,v=>brushSat=v)
 param('Теплота',brushWarm,-100,100,v=>brushWarm=v)
 }else{
 hint('Тени слева · света справа · весь холст')
 choose(n,['Яркость','Красный','Зелёный','Синий'],String(histogramChannel),v=>{histogramChannel=+v;histogram()})
 const graph=document.createElement('div');graph.id='histogram';const stats=document.createElement('small');stats.id='histStats';panel.append(graph,stats);histogram()
 }
}