let healPower=100

function cloudStamp(kind,color,hard){
 const key=kind+color+hard
 if(stampCache?.key===key)return stampCache.a
 const n=144,a=surface(n,n),b=a.getContext('2d'),im=b.createImageData(n,n),d=im.data
 let seed=251
 const grid=Float32Array.from({length:65536},()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296))
 function noise(x,y){
 const i=Math.floor(x),j=Math.floor(y),u=x-i,v=y-j,t=u*u*(3-2*u),s=v*v*(3-2*v)
 const k=(i&255)+256*(j&255)
 return (1-s)*((1-t)*grid[k]+t*grid[(k+1)&65535])+s*((1-t)*grid[(k+256)&65535]+t*grid[(k+257)&65535])
 }
 const rgb=parseInt(color.slice(1),16)
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
 const u=2*x/n-1,v=2*y/n-1,r=Math.hypot(u,v)
 if(r>=1)continue
 const X=12+u*2.8+noise(u*2+10,v*2+10)*2,Y=12+v*2.8+noise(u*2+20,v*2+20)*2
 const f=.55*noise(X,Y)+.25*noise(X*2,Y*2)+.14*noise(X*4,Y*4)+.06*noise(X*9,Y*9)
 const k=(y*n+x)*4,fall=Math.pow(1-r*r,3-hard*.021)
 const density=kind==='smoke'?Math.min(1,.12*f+.85*Math.exp(-Math.abs(f-.51)*17)):.35+.65*f
 d[k]=rgb>>16;d[k+1]=(rgb>>8)&255;d[k+2]=rgb&255;d[k+3]=255*fall*density
 }
 b.putImageData(im,0,0);stampCache={key,a};return a
}
function impression(b,r,random){
 b.globalCompositeOperation=erase?'destination-out':'source-over'
 b.globalAlpha=ink
 function halo(rad,opacity,bright){
 b.globalAlpha=ink*opacity
 const g=b.createRadialGradient(0,0,0,0,0,rad)
 g.addColorStop(0,bright?'#ffffff':paint)
 g.addColorStop(bright ? .06+hardness*.001 : hardness/100,paint)
 if(bright)g.addColorStop(.45,paint+'48')
 g.addColorStop(1,paint+'00');b.fillStyle=g
 b.fillRect(-rad,-rad,rad*2,rad*2)
 }
 if(erase||tip==='round'){
 if(hardness<100)halo(r,1,false)
 else{b.fillStyle=paint;b.beginPath();b.arc(0,0,r,0,Math.PI*2);b.fill()}
 }else if(tip==='light')halo(r,.65,true)
 else if(tip==='pen'){
 b.rotate(-.65);b.scale(1,.12+hardness*.0015);halo(r,1,false)
 }else if(tip==='dry'){
 b.rotate(-.4);b.fillStyle=paint
 for(let i=0;i<24;i++){
 const y=Math.sin(i*239.11)*.92
 b.globalAlpha=ink*(.15+random()*.85)
 b.fillRect(-r*.22,y*r,r*.44,Math.max(.45,r*(.018+hardness*.00032)))
 }
 }else if(tip==='spray'||tip==='chalk'){
 const fine=tip==='spray'
 b.fillStyle=paint
 for(let i=0;i<(fine?48:74);i++){
 const a=random()*Math.PI*2,d=r*random()**(1-hardness*.005)
 const size=Math.max(.45,r*(fine?.009:.035)*(.4+random()))
 b.globalAlpha=ink*(.2+.8*random())
 b.beginPath();b.arc(d*Math.cos(a),d*Math.sin(a),size,0,Math.PI*2);b.fill()
 }
 }else if(tip==='bokeh'){
 const rad=r*(.23+.44*random())
 b.translate((random()-.5)*r,(random()-.5)*r)
 b.beginPath();b.arc(0,0,rad,0,Math.PI*2)
 b.fillStyle=b.strokeStyle=paint;b.globalAlpha=ink*.35;b.fill()
 b.globalAlpha=ink*(.25+.007*hardness);b.lineWidth=Math.max(.6,rad*.055);b.stroke()
 }else if(tip==='star'){
 b.rotate(random()*.6-.3);halo(r,.36,true)
 b.globalAlpha=ink;b.fillStyle=paint;b.beginPath()
 for(let i=0;i<8;i++){
 const a=i*Math.PI/4,d=i%2?r*(.08+.0015*hardness):r
 b.lineTo(d*Math.cos(a),d*Math.sin(a))
 }
 b.closePath();b.fill();halo(r*.26,1,true)
 }else if(tip==='spark'){
 for(let i=0;i<7;i++){
 const angle=random()*6.283,dist=r*Math.sqrt(random())*.9,size=Math.max(.9,r*(.018+.08*random()**3))
 b.save();b.translate(Math.cos(angle)*dist,Math.sin(angle)*dist)
 b.rotate(-.6+random()*.45);b.scale(.6,1+random()*1.6);halo(size*2,.95,true);b.restore()
 }
 }else{
 b.rotate(random()*Math.PI*2);b.globalAlpha=ink*(tip==='fog'?.38:.8)
 b.drawImage(cloudStamp(tip,paint,hardness),-r,-r,2*r,2*r)
 }
}
function spacedStroke(s,p){
 const a=s.last,dx=p.x-a.x,dy=p.y-a.y,len=Math.hypot(dx,dy)
 const gap=Math.max(.5,2*s.radius*spacing/100,len/500)
 if(s.until==null){dab(s,a);s.until=gap}
 let t=s.until
 for(;t<=len;t+=gap)dab(s,{x:a.x+dx*t/len,y:a.y+dy*t/len})
 s.until=t-len;s.last=p
}
const tipKey='lumen.brushes.v1'
function savedTips(){
 try{return JSON.parse(localStorage.getItem(tipKey)||'[]').filter(o=>Object.hasOwn(tips,o.tip)&&/^#[0-9a-f]{6}$/i.test(o.paint)&&[o.paintSize,o.ink,o.spacing,o.hardness].every(Number.isFinite)).slice(0,12)}catch{return []}
}
function brushPanel(n,row){
 const saved=savedTips()
 const options={...tips};saved.forEach((o,i)=>options['user'+i]='★ '+o.name)
 const color=document.createElement('input');color.type='color';color.value=paint;color.setAttribute('aria-label','Цвет кисти')
 n.append(color)
 const active=saved.findIndex(o=>o.tip===tip&&o.paint===paint&&o.paintSize===paintSize&&o.ink===ink&&o.spacing===spacing&&o.hardness===hardness)
 const picker=choose(n,options,active<0?tip:'user'+active,id=>{
 erase=false
 if(id.startsWith('user')){
 const o=saved[+id.slice(4)]
 ;({tip,paint,paintSize,ink,spacing,hardness}=o)
 }else{
 tip=id
 ;[paintSize,ink,spacing,hardness,paint]=({round:[22,1,16,100,paint],smoke:[110,.75,28,40,'#dce2ef'],fog:[150,.6,25,10,'#e5eafa'],spark:[82,1,42,65,'#ffac47'],light:[104,.6,24,10,'#ffcc84'],pen:[20,1,5,95,paint],chalk:[30,.62,15,55,paint],dry:[45,.8,7,76,paint],spray:[80,.65,18,35,paint],bokeh:[98,.48,75,60,'#ffd49e'],star:[44,.95,110,70,'#ffe8ad']})[id]
 }
 ui()
 })
 btn(n,'Ластик',()=>erase=!erase,erase)
 btn(n,'＋ Слой',()=>{addRaster(surface(c.width,c.height));mode=6;erase=false})
 const preview=row(),sample=surface(520,84)
 sample.style.cssText='position:static;pointer-events:none;width:100%;height:42px;flex:1;min-width:0;background:#101017;border-radius:10px'
 preview.append(sample)
 function refresh(){
 const b=sample.getContext('2d');b.clearRect(0,0,520,84)
 let seed=73
 const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 if(erase){b.fillStyle='#bda0f7';b.fillRect(0,0,520,84)}
 const r=Math.min(36,Math.max(1,Math.sqrt(paintSize)*2.55))
 for(let x=42;x<480;x+=Math.max(3,2*r*spacing/100)){
 b.save();b.translate(x,42+6*Math.sin(x/70));impression(b,r,random);b.restore()
 }
 }
 color.oninput=()=>{paint=color.value;picker.value=tip;refresh()}
 refresh()
 function control(title,min,max,value,set,suffix='%'){
 const line=row(),input=document.createElement('input'),out=document.createElement('span')
 input.type='range';input.min=min;input.max=max;input.value=value;input.setAttribute('aria-label',title)
 out.textContent=value+suffix;input.oninput=()=>{set(+input.value);picker.value=tip;out.textContent=input.value+suffix;refresh()}
 line.append(title,input,out)
 }
 control('Размер',1,200,paintSize,x=>paintSize=x,'')
 control('Плотность',1,100,Math.round(ink*100),x=>ink=x/100)
 control('Жёсткость',0,100,hardness,x=>hardness=x)
 control('Интервал',1,150,spacing,x=>spacing=x)
 const bank=row()
 function storeTips(list){try{localStorage.setItem(tipKey,JSON.stringify(list))}catch{alert('Не удалось сохранить кисть на устройстве')}}
 btn(bank,'Сохранить кисть',()=>{
 const name=prompt('Название кисти',tips[tip])?.trim().slice(0,28)
 if(!name)return
 const others=saved.filter(o=>o.name!==name)
 if(others.length>=12)return alert('Сохранено 12 кистей. Удалите одну, чтобы добавить новую.')
 if(others.length!==saved.length&&!confirm('Заменить кисть «'+name+'»?'))return
 storeTips([{name,tip,paint,paintSize,ink,spacing,hardness},...others])
 },false,erase)
 if(saved.length){
 const sel=choose(bank,saved.map(o=>o.name),'0',()=>{})
 btn(bank,'Удалить',()=>{if(confirm('Удалить кисть «'+saved[+sel.value].name+'»?'))storeTips(saved.filter((_,i)=>i!==+sel.value))})
 }
}


function dab(s,p){
 const b=s.ctx,r=s.radius
 b.save();b.translate(p.x,p.y)
 if(mode===6){
 impression(b,r,Math.random)
 }else{
 const sx=source.x+p.x-s.start.x,sy=source.y+p.y-s.start.y
 if(heal){
 const a=s.original,x=Math.max(0,Math.floor(p.x-r)),y=Math.max(0,Math.floor(p.y-r))
 const w=Math.min(a.width-x,Math.ceil(p.x+r)-x),h=Math.min(a.height-y,Math.ceil(p.y+r)-y)
 if(w>0&&h>0){
 const ox=Math.round(sx-p.x),oy=Math.round(sy-p.y)
 const src=a.getContext('2d'),patch=src.getImageData(x+ox,y+oy,w,h).data,base=src.getImageData(x,y,w,h).data,out=b.getImageData(x,y,w,h)
 const delta=[0,0,0];let count=0
 for(let i=0;i<base.length;i+=4)if(patch[i+3]&&base[i+3]){for(let j=0;j<3;j++)delta[j]+=base[i+j]-patch[i+j];count++}
 for(let i=0;i<w*h;i++){
 const f=healPower/100*Math.min(1,Math.max(0,(1-Math.hypot(x+i%w-p.x,y+Math.floor(i/w)-p.y)/r)*2))*patch[i*4+3]/255
 if(f)for(let j=0;j<3;j++){let k=i*4+j;out.data[k]=out.data[k]*(1-f)+(patch[k]+delta[j]/Math.max(1,count))*f}
 }
 b.putImageData(out,x,y)
 }
 }else{
 b.beginPath();b.arc(0,0,r,0,Math.PI*2);b.clip()
 b.drawImage(s.original,-sx,-sy)
 }
 }
 b.restore()
}

let region=null,regionOwner=null,action='wand',tolerance=36,power=55,models={},pendingAI=false
function flood(d,w,h,start,tol){
 const mask=new Uint8Array(w*h),q=new Int32Array(w*h)
 let head=0,tail=0
 const s=start*4
 function visit(i){
 if(mask[i])return
 const j=i*4
 const ok=(d[j]-d[s])**2+(d[j+1]-d[s+1])**2+(d[j+2]-d[s+2])**2+(d[j+3]-d[s+3])**2<=3*tol*tol
 if(ok){mask[i]=255;q[tail++]=i}
 }
 visit(start)
 while(head<tail){
 const i=q[head++]
 if(i%w)visit(i-1)
 if(i%w!==w-1)visit(i+1)
 if(i>=w)visit(i-w)
 if(i+w<w*h)visit(i+w)
 }
 return mask
}
function fillHole(data,mask,w,h){
 const queue=new Int32Array(w*h)
 let head=0,tail=0
 function edge(i){if(mask[i]===1){queue[tail++]=i;mask[i]=2}}
 for(let i=0;i<mask.length;i++)mask[i]=mask[i]>32?1:0
 for(let i=0;i<mask.length;i++)if(mask[i]&&((i%w&&!mask[i-1])||(i%w!==w-1&&!mask[i+1])||(i>=w&&!mask[i-w])||(i+w<w*h&&!mask[i+w])))edge(i)
 if(!tail)return false
 while(head<tail){
 const i=queue[head++],x=i%w,y=Math.floor(i/w)
 let r=0,g=0,b=0,a=0,n=0
 for(let yy=Math.max(0,y-1);yy<=Math.min(h-1,y+1);yy++)for(let xx=Math.max(0,x-1);xx<=Math.min(w-1,x+1);xx++){
 const k=yy*w+xx,j=k*4
 if(mask[k]){edge(k);continue}
 r+=data[j];g+=data[j+1];b+=data[j+2];a+=data[j+3];n++
 }
 if(n){const j=i*4;data[j]=r/n;data[j+1]=g/n;data[j+2]=b/n;data[j+3]=a/n;mask[i]=0}
 }
 smoothPatch(data,queue,tail,w,h)
 return true
}
function smoothPixels(src,w,h,r){
 const dest=new Uint8ClampedArray(src.length),tmp=new Uint8ClampedArray(src.length)
 function pass(input,output,lines,len,step,stride){
 for(let l=0;l<lines;l++)for(let ch=0;ch<4;ch++){
 const p=l*stride+ch
 let sum=0
 for(let i=0;i<Math.min(r,len);i++)sum+=input[p+i*step]
 for(let i=0;i<len;i++){
 if(i+r<len)sum+=input[p+(i+r)*step]
 if(i>r)sum-=input[p+(i-r-1)*step]
 output[p+i*step]=sum/(Math.min(len-1,i+r)-Math.max(0,i-r)+1)
 }
 }}
 pass(src,tmp,h,w,4,w*4);pass(tmp,dest,w,h,w*4,4);return dest
}
function liquify(d,w,h,p,dx,dy,r){
 const src=d.slice()
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
 const t=1-((x-p.x)**2+(y-p.y)**2)/(r*r)
 if(t<=0)continue
 const a=Math.min(w-1,Math.max(0,x-dx*t*t)),b=Math.min(h-1,Math.max(0,y-dy*t*t))
 const X=Math.floor(a),Y=Math.floor(b),u=a-X,v=b-Y
 const j=(Y*w+X)*4,k=X+1<w?4:0,m=Y+1<h?w*4:0
 for(let ch=0;ch<4;ch++)d[(y*w+x)*4+ch]=(1-v)*((1-u)*src[j+ch]+u*src[j+k+ch])+v*((1-u)*src[j+m+ch]+u*src[j+m+k+ch])
 }
}
function paintEffect(s,p,prev){
 const r=s.radius,l=current(),ctx=s.ctx
 if(mode===13||mode===14){
 ctx.save();ctx.globalCompositeOperation=action==='minus'?'destination-out':'source-over'
 ctx.fillStyle='#5affbd';ctx.beginPath();ctx.arc(p.x,p.y,r,0,Math.PI*2);ctx.fill();ctx.restore();return
 }
 const x=Math.max(0,Math.floor(p.x-r)),y=Math.max(0,Math.floor(p.y-r))
 const w=Math.min(l.a.width-x,Math.ceil(p.x+r)-x),h=Math.min(l.a.height-y,Math.ceil(p.y+r)-y)
 if(w<=0||h<=0)return
 const im=ctx.getImageData(x,y,w,h),d=im.data
 if(mode===16)liquify(d,w,h,{x:p.x-x,y:p.y-y},(p.x-prev.x)*power/100,(p.y-prev.y)*power/100,r)
 else{
 for(let v=0;v<h;v++)for(let u=0;u<w;u++){
 const i=(v*w+u)*4,j=((y+v)*l.a.width+x+u)*4
 let f=Math.min(1,Math.max(0,2*(1-((x+u-p.x)**2+(y+v-p.y)**2)/(r*r))))*power/100
 if(!f)continue
 if(mode===15){
 const diff=(Math.abs(d[i]-s.filtered[j])+Math.abs(d[i+1]-s.filtered[j+1])+Math.abs(d[i+2]-s.filtered[j+2]))/3
 f*=.72/(1+(diff/16)**2)
 }
 for(let k=0;k<3;k++)d[i+k]+=(s.filtered[j+k]-d[i+k])*f
 }}
 ctx.putImageData(im,x,y)
}
function maskSurface(l){
 if(!region||regionOwner!==l.a){region=surface(l.a.width,l.a.height);regionOwner=l.a}
 return region
}
function setRegion(l,mask,w,h){
 const a=surface(w,h),b=a.getContext('2d'),im=b.createImageData(w,h)
 for(let i=0;i<mask.length;i++){im.data[i*4]=90;im.data[i*4+1]=255;im.data[i*4+2]=189;im.data[i*4+3]=mask[i]}
 b.putImageData(im,0,0)
 region=null;maskSurface(l).getContext('2d').drawImage(a,0,0,l.a.width,l.a.height)
 a.width=0;action='plus';brushBase=area;captureRegion();ui();draw()
}
function applyRegion(operation){
 const l=current()
 if(!region||l.a!==regionOwner||l.hidden)return
 const w=l.a.width,h=l.a.height,b=region.getContext('2d'),mask=b.getImageData(0,0,w,h)
 let present=false;for(let i=3;i<mask.data.length;i+=4)if(mask.data[i]){present=true;break}
 if(!present)return alert('Сначала выделите область')
 const a=duplicate(l.a),ctx=a.getContext('2d')
 if(operation==='fill'){
 const data=ctx.getImageData(0,0,w,h),bits=new Uint8Array(w*h)
 for(let i=0;i<bits.length;i++)bits[i]=mask.data[i*4+3]
 if(!fillHole(data.data,bits,w,h))return alert('Закрасьте только объект, оставив фон вокруг него.')
 ctx.putImageData(data,0,0)
 }else if(operation==='background'){
 const image=ctx.getImageData(0,0,w,h),d=image.data,filtered=smoothPixels(d,w,h,Math.max(1,Math.round(power*Math.min(w,h)/3500)))
 for(let i=0;i<d.length;i+=4)for(let k=0;k<3;k++)d[i+k]+=(filtered[i+k]-d[i+k])*(1-mask.data[i+3]/255)
 ctx.putImageData(image,0,0)
 }else{
 ctx.globalCompositeOperation=operation==='keep'?'destination-in':'destination-out'
 ctx.drawImage(region,0,0);ctx.globalCompositeOperation='source-over'
 }
 mark();l.a=a;region=null;regionOwner=null;action=mode===14?'plus':'wand'
}
async function aiSelect(p){
 const l=current(),original=l.a,id=p?'magic_touch':'selfie_segmenter'
 if(pendingAI||locked)return
 pendingAI=true
 const trigger=$('#aiProgress');trigger.showModal()
 let timeout
 const limit=new Promise((_,fail)=>{timeout=setTimeout(()=>fail(Error('timeout')),45000)})
 try{
 if(!models[id]){
 const cdn='https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14'
 const api=await Promise.race([import(cdn+'/vision_bundle.mjs'),limit])
 if(!trigger.open)return
 const files=await Promise.race([api.FilesetResolver.forVisionTasks(cdn+'/wasm'),limit])
 if(!trigger.open)return
 const task=p?api.InteractiveSegmenter:api.ImageSegmenter
 const path='https://storage.googleapis.com/mediapipe-models/'+(p?'interactive_segmenter/':'image_segmenter/')+id+(p?'/float32/1/':'/float16/latest/')+id+'.tflite'
 models[id]=await Promise.race([task.createFromOptions(files,{baseOptions:{modelAssetPath:path},outputConfidenceMasks:true,outputCategoryMask:false}),limit])
 }
 if(current()!==l||original!==l.a||mode!==13||!trigger.open)return
 const ratio=Math.min(1,768/Math.max(original.width,original.height)),input=surface(original.width*ratio,original.height*ratio)
 input.getContext('2d').drawImage(original,0,0,input.width,input.height)
 const result=p?models[id].segment(input,{keypoint:{x:p.x/original.width,y:p.y/original.height}}):models[id].segment(input)
 try{
 const mask=result.confidenceMasks.at(-1),values=mask.getAsFloat32Array()
 const at=p?Math.floor(p.y*mask.height/original.height)*mask.width+Math.floor(p.x*mask.width/original.width):0
 const flip=!!p&&values[at]<.5&&result.confidenceMasks.length>1
 const bytes=Uint8ClampedArray.from(values,v=>255*Math.max(0,Math.min(1,((flip?1-v:v)-.32)/.36)))
 if(!bytes.some(v=>v>128)||!bytes.some(v=>v<128))throw Error('empty')
 polishRegion(l,bytes,mask.width,mask.height)
 }finally{result.close?.();input.width=0}
 }catch{if(trigger.open)alert('Не удалось выделить объект. Проверьте интернет или используйте «Палочку» и кисть.')}
 finally{clearTimeout(timeout);pendingAI=false;trigger.close()}
}

function beginEffect(e){
 const l=current(),p=localPoint(point(e)),original=l.a
 if(p.x<0||p.y<0||p.x>=original.width||p.y>=original.height)return
 if(mode===13&&(!region||regionOwner!==l.a))brushBase=area
 if(mode===13&&action==='ai'){aiSelect(p);return}
 if(mode===13&&action==='wand'){
 const w=original.width,h=original.height
 const bits=flood(original.getContext('2d').getImageData(0,0,w,h).data,w,h,Math.floor(p.y)*w+Math.floor(p.x),tolerance)
 setRegion(l,bits,w,h);return
 }
 c.setPointerCapture(e.pointerId)
 let filtered,ctx
 if(mode<=14)ctx=maskSurface(l).getContext('2d')
 else{
 if(mode!==16){
 const w=original.width,h=original.height
 filtered=smoothPixels(original.getContext('2d').getImageData(0,0,w,h).data,w,h,Math.max(1,Math.round(Math.min(w,h)/(mode===15?160:55))))
 }
 mark();l.a=duplicate(original);ctx=l.a.getContext('2d')
 }
 const radius=Math.min(brush*c.width/c.getBoundingClientRect().width*50/l.z,mode===16?280:650)
 stroke={id:e.pointerId,last:p,original,ctx,filtered,radius,frame:0}
 advance(e)
}
function advanceEffect(s,e){
 const p=localPoint(point(e)),a=s.last
 if(p.x===a.x&&p.y===a.y&&mode===16)return
 const count=Math.min(80,Math.max(1,Math.ceil(Math.hypot(p.x-a.x,p.y-a.y)/Math.max(1,s.radius*.35))))
 let prev=a
 for(let i=1;i<=count;i++){
 const next={x:a.x+(p.x-a.x)*i/count,y:a.y+(p.y-a.y)*i/count}
 paintEffect(s,next,prev);prev=next
 }
 s.last=p
 if(!s.frame)s.frame=requestAnimationFrame(()=>{s.frame=0;if(mode<=14)guides();else draw()})
}
function effectUI(n,row,l,slider){
 if(regionOwner!==l.a){region=null;regionOwner=null}
 if(mode!==regionMode){
 if(!(mode===14&&regionMode===13))region=regionOwner=null
 regionMode=mode;action=mode===13?'wand':'plus'
 }
 guides()
 const hint=text=>$('#info').textContent=l.hidden?'Включите слой в разделе «Слои»':text
 function range(name,val,min,max,set){
 const p=row(),v=document.createElement('input'),o=document.createElement('span')
 p.className='adjust';v.type='range';v.min=min;v.max=max;v.value=val;o.textContent=val
 v.oninput=()=>{o.textContent=v.value;set(+v.value)};p.append(name,v,o)
 }
 if(mode===13||mode===14){
 if(mode===13&&locked){hint('Область закреплена · выберите целевой слой');btn(n,'Открыть область',()=>selButton.onclick());return}
 if(mode===13){
 hint(action==='wand'?'Коснитесь области похожего цвета':action==='ai'?'Коснитесь объекта · для модели нужен интернет':'Зелёным отмечено выделение')
 btn(n,'Человек · ИИ',()=>aiSelect(null),false,l.hidden||pendingAI)
 btn(n,'Объект · ИИ',()=>action='ai',action==='ai')
 btn(n,'Палочка',()=>action='wand',action==='wand')
 n=row()
 }else hint('Закрасьте лишнее и нажмите «Заполнить»')
 btn(n,'＋ Кисть',()=>action='plus',action==='plus')
 btn(n,'− Кисть',()=>action='minus',action==='minus')
 btn(n,'Снять',()=>{if(mode===13)clearArea();region=null;regionOwner=null;action=mode===13?'wand':'plus'},false,mode===13&&locked)
 if(mode===14)btn(n,'Заполнить',()=>applyRegion('fill'),!!region,!region)
 if(mode===13){
 const p=row()
 btn(p,'Оставить',()=>applyRegion('keep'),!!region,!region)
 btn(p,'Вычесть',()=>applyRegion('remove'),false,!region)
 btn(p,'Размыть фон',()=>applyRegion('background'),false,!region)
 }
 if(action==='wand')range('Допуск',tolerance,1,140,v=>tolerance=v)
 else if(action!=='ai')slider('Кисть',null,2,120)
 }else{
 hint(mode===16?'Тяните участок короткими движениями':mode===15?'Проведите по коже, избегая глаз и губ':'Проведите по области для размытия')
 n.remove();slider('Кисть',null,4,150)
 range('Сила',power,1,100,v=>power=v)
 }
}
let regionMode=-1

function advance(e){
 const s=stroke;if(!s||e.pointerId!==s.id)return
 if(mode===24){const p=localPoint(point(e)),start=s.last,count=Math.min(100,Math.max(1,Math.ceil(Math.hypot(p.x-start.x,p.y-start.y)/Math.max(1,s.radius*.35))));for(let i=1;i<=count;i++)localDab(s,{x:start.x+(p.x-start.x)*i/count,y:start.y+(p.y-start.y)*i/count});s.last=p;if(!s.frame)s.frame=requestAnimationFrame(()=>{s.frame=0;draw()});return}
 if(mode>=13)return advanceEffect(s,e)
 if(mode===5){
 const p=point(e),a=selection[0]
 if(shape==='poly')return
 if(shape==='paint')return selectionDab(s,p)
 if(shape==='magnet'){followEdge(s,p);guides();return}
 if(shape==='rect')selection=[a,{x:p.x,y:a.y},p,{x:a.x,y:p.y}]
 else if(selection.length<10000)selection.push(p)
 guides();return
 }
 const p=localPoint(point(e)),last=s.last
 if(mode===6){spacedStroke(s,p);if(!s.frame)s.frame=requestAnimationFrame(()=>{s.frame=0;draw()});return}
 const steps=Math.min(200,Math.max(1,Math.ceil(Math.hypot(last.x-p.x,last.y-p.y)/Math.max(.5,s.radius*(heal&&mode===8?.65:.32)))))
 for(let i=1;i<=steps;i++)dab(s,{x:last.x+(p.x-last.x)*i/steps,y:last.y+(p.y-last.y)*i/steps})
 s.last=p
 if(!s.frame)s.frame=requestAnimationFrame(()=>{s.frame=0;draw()})
}
function beginTool(e){
 if(stroke||current().hidden||mode===7||e.button>0)return
 if(locked&&(mode===5||mode===13)){quiet(false);$('#info').textContent='Сначала открепите выделение в «Область»';return}
 if(mode>=13&&mode!==24)return beginEffect(e)
 const l=current(),p=localPoint(point(e))
 if(mode===8&&selecting){
 if(p.x<0||p.x>=l.a.width||p.y<0||p.y>=l.a.height)return
 source=p;selecting=false;ui();return
 }
 c.setPointerCapture(e.pointerId)
 if(mode===5)return startSelection(e)
 mark()
 const original=l.a
 l.a=duplicate(original)
 const radius=Math.min((mode===6?paintSize:brush)*c.width/c.getBoundingClientRect().width*50/l.z,mode===8&&heal?128:1024)
 stroke={id:e.pointerId,original,start:p,last:p,radius,ctx:l.a.getContext('2d'),frame:0}
 if(mode===24){stroke.coverage=new Uint8Array(original.width*original.height);stroke.boundary=area?toLayer(l):null}
 advance(e)
}
function endTool(e){
 if(!stroke||stroke.id!==e.pointerId)return
 quiet(false)
 if(stroke.frame)cancelAnimationFrame(stroke.frame)
 if(mode===5)endSelection(e)
 if(mode===13)captureRegion()
 stroke=null;ui();draw()
}

const flat=[0,64,128,192,255], bands=['Красный','Оранжевый','Жёлтый','Зелёный','Бирюзовый','Синий','Фиолетовый','Пурпурный']
const centers=[0,30,60,120,180,240,275,315,360]
const neutral={wb:null,tint:0,denoise:0,light:0,contrast:0,sat:0,temp:0,hue:0,shadows:0,highlights:0,sharp:0,grain:0,vignette:0,curves:{},hsl:{}}
function settingsFor(l){return Object.fromEntries(Object.keys(neutral).map(k=>[k,l[k]??neutral[k]]))}