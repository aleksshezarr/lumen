
function lut(values=flat){
 const table=new Uint8ClampedArray(256)
 for(let i=0;i<4;i++)for(let x=flat[i];x<=flat[i+1];x++)table[x]=values[i]+(values[i+1]-values[i])*(x-flat[i])/(flat[i+1]-flat[i])
 return table
}
function hueBand(hsl){
 const table=new Float32Array(360*3)
 for(let h=0,i=0;h<360;h++){
 while(h>=centers[i+1])i++
 const w=(h-centers[i])/(centers[i+1]-centers[i])
 for(let j=0;j<3;j++)table[3*h+j]=(1-w)*(hsl[i]?.[j]||0)+w*(hsl[(i+1)%8]?.[j]||0)
 }
 return table
}
function selective(d,j,b){
 const r=d[j]/255,g=d[j+1]/255,blue=d[j+2]/255
 const hi=Math.max(r,g,blue),lo=Math.min(r,g,blue),range=hi-lo
 if(range<.002)return
 let h=((hi===r?(g-blue)/range:hi===g?2+(blue-r)/range:4+(r-g)/range)*60+360)%360
 const k=3*Math.floor(h)
 if(!b[k]&&!b[k+1]&&!b[k+2])return
 let L=(hi+lo)/2,S=range/(1-Math.abs(2*L-1))
 h=((h+b[k]+360)%360)/60
 L=Math.min(1,Math.max(0,L+b[k+2]*.005*Math.min(1,S*3)))
 S=Math.min(1,S*(1+b[k+1]/100))
 const C=(1-Math.abs(2*L-1))*S,X=C*(1-Math.abs(h%2-1)),m=L-C/2
 d[j]=255*(m+(h<1||h>=5?C:h<2||h>=4?X:0))
 d[j+1]=255*(m+(h<1?X:h<3?C:h<4?X:0))
 d[j+2]=255*(m+(h<2?0:h<3?X:h<5?C:X))
}
function finishPixels(d,w,h,l){
 const {shadows,highlights,sharp,grain,vignette,hsl,curves,wb,tint,denoise}=settingsFor(l)
 if(wb||tint)for(let j=0;j<d.length;j+=4){
 d[j]=d[j]*(wb?.[0]??1)+tint*.2;d[j+1]=d[j+1]*(wb?.[1]??1)-tint*.4;d[j+2]=d[j+2]*(wb?.[2]??1)+tint*.2
 }
 if(denoise)reduceNoise(d,w,h,denoise)
 const bandsTable=Object.keys(hsl).length?hueBand(hsl):null
 const maps=Object.keys(curves).length?['r','g','b'].map(key=>{
 const main=lut(curves.rgb),channel=lut(curves[key]);return main.map(v=>channel[v])
 }):null
 if(!maps&&!bandsTable&&!shadows&&!highlights&&!sharp&&!grain&&!vignette)return
 let seed=937
 const original=sharp?new Uint8ClampedArray(w*8):null
 for(let y=0,j=0;y<h;y++){
 const offset=(y%2)*w*4
 if(sharp)original.set(d.subarray(j,j+w*4),offset)
 const dy=((y+.5)*2/h-1)**2
 for(let x=0;x<w;x++,j+=4){
 if(!d[j+3])continue
 if(sharp&&x&&y&&x<w-1&&y<h-1){
 for(let i=j;i<j+3;i++){
 const k=offset+i-y*w*4
 const avg=(original[k-4]+original[k+4]+original[w*4-offset+i-y*w*4]+d[i+w*4])*.25
 const delta=original[k]-avg
 if(!denoise||Math.abs(delta)>denoise*.045)d[i]+=sharp*.018*delta
 }}
 if(shadows||highlights){
 const v=(.299*d[j]+.587*d[j+1]+.114*d[j+2])/255
 const adjust=(shadows*(1-v)**2+highlights*v*v)*.95
 for(let i=j;i<j+3;i++)d[i]+=adjust
 }
 if(bandsTable)selective(d,j,bandsTable)
 if(maps)for(let i=0;i<3;i++)d[j+i]=maps[i][d[j+i]]
 if(grain||vignette){
 seed=(Math.imul(seed,1664525)+1013904223)>>>0
 const noise=(seed/4294967296-.5)*grain*.9
 const edge=Math.max(0,(dy+((x+.5)*2/w-1)**2-.16)/1.84)
 const shade=edge*vignette*.01
 for(let i=j;i<j+3;i++)d[i]+=noise-(shade>0?d[i]:255-d[i])*shade
 }
 }}
}
let band=0,channel='rgb',nextDraw=0
function preview(){
 if(!nextDraw)nextDraw=requestAnimationFrame(()=>{nextDraw=0;draw()})
}
function rangeControl(row,label,value,min,max,change){
 const p=row(),v=document.createElement('input'),out=document.createElement('span')
 p.className='adjust';v.type='range';v.min=min;v.max=max;v.value=value;v.setAttribute('aria-label',label)
 out.textContent=value;p.append(label,v,out)
 let active=false
 v.oninput=()=>{if(!active)mark(label);active=true;out.textContent=v.value;change(+v.value);preview()}
 v.onchange=()=>{active=false;draw()}
}
const presetKey='lumen-personal-looks-04'
function savedLooks(){try{return JSON.parse(localStorage.getItem(presetKey)||'[]')}catch{return []}}
function storeLooks(items){
 try{localStorage.setItem(presetKey,JSON.stringify(items));return true}
 catch{alert('Не удалось записать пресет. Проверьте доступ к хранилищу браузера.');return false}
}
function colorPanel(n,row,l){
 const reset=(keys)=>{mark();keys.forEach(k=>l[k]=neutral[k])}
 const sliders=items=>{
 btn(n,'Сбросить',()=>reset(items.map(a=>a[0])))
 for(const [key,title,min=-100,max=100] of items)rangeControl(row,title,l[key]??0,min,max,v=>l[key]=v)
 }
 if(mode===3)sliders([['light','Свет ×100',-200,200],['contrast','Контраст'],['shadows','Тени'],['highlights','Света']])
 if(mode===4)sliders([['sat','Насыщенность'],['temp','Теплота'],['hue','Оттенок',-180,180]])
 if(mode===11){if(!l.adjustment)n=row();sliders([['sharp','Резкость',0],['denoise','Шумоподавление',0],['grain','Зерно',0],['vignette','Виньетка']])}
 if(mode===9){
 const presets=row()
 for(const [title,values] of [['Контраст',[0,48,128,209,255]],['Матовый',[22,73,133,188,241]],['Тени +',[0,88,145,201,255]]])btn(presets,title,()=>{mark(title);l.curves={...l.curves,[channel]:values}})
 choose(n,{rgb:'RGB',r:'Красный',g:'Зелёный',b:'Синий'},channel,v=>{channel=v;ui()})
 btn(n,'Сброс канала',()=>{mark();const next={...l.curves};delete next[channel];l.curves=next})
 const graph=document.createElement('div');graph.className='curve';panel.append(graph)
 const read=()=>l.curves?.[channel]||flat
 const plot=()=>{
 const points=read().map((v,i)=>flat[i]+','+(255-v)).join(' ')
 graph.innerHTML='<svg viewBox="0 0 255 255" preserveAspectRatio="none" width="100%" height="100%"><path d="M0 255L255 0" stroke="#66717e" stroke-dasharray="4 5"/><polyline points="'+points+'" fill="none" stroke="'+({rgb:'#bd9bff',r:'#ff8888',g:'#6de6a6',b:'#88baff'})[channel]+'" stroke-width="3" vector-effect="non-scaling-stroke"/>'+read().map((v,i)=>'<circle cx="'+flat[i]+'" cy="'+(255-v)+'" r="5" fill="white"/>').join('')+'</svg>'
 }
 let selected=-1,id
 function edit(e){
 const b=graph.getBoundingClientRect(),values=read().slice()
 values[selected]=Math.max(0,Math.min(255,Math.round(255*(1-(e.clientY-b.top)/b.height))))
 l.curves={...l.curves,[channel]:values};plot();preview()
 }
 graph.onpointerdown=e=>{
 if(selected!==-1)return
 const b=graph.getBoundingClientRect();selected=Math.max(0,Math.min(4,Math.round(4*(e.clientX-b.left)/b.width)))
 id=e.pointerId;graph.setPointerCapture(id);mark();edit(e)
 }
 graph.onpointermove=e=>{if(selected>=0&&id===e.pointerId)edit(e)}
 graph.onpointerup=graph.onpointercancel=graph.onlostpointercapture=e=>{if(selected>=0&&id===e.pointerId){selected=-1;draw()}}
 plot();$('#info').textContent='Тяните одну из пяти точек вверх или вниз'
 }
 if(mode===10){
 btn(row(),'Оставить выбранный цвет',()=>{mark('Акцент цвета');l.hsl=Object.fromEntries(Array.from({length:8},(_,i)=>[i,i===+band?[0,0,0]:[0,-100,0]]))})
 btn(n,'Сброс HSL',()=>{mark('Сброс HSL');l.hsl={}})
 choose(n,bands,String(band),v=>{band=+v;ui()})
 btn(n,'Сброс цвета',()=>{mark();const next={...l.hsl};delete next[band];l.hsl=next})
 ;['Оттенок','Насыщенность','Светлота'].forEach((name,i)=>{
 rangeControl(row,name,l.hsl?.[band]?.[i]||0,i?-100:-60,i?100:60,v=>{
 const next=(l.hsl?.[band]||[0,0,0]).slice();next[i]=v;l.hsl={...l.hsl,[band]:next}
 })
 })
 }
 if(mode===12){
 const looks=savedLooks()
 const collection=[
 ['Рассвет',{temp:25,light:12,shadows:18,highlights:-24,sat:9}],
 ['Янтарь',{temp:38,contrast:17,sat:-15,vignette:24,curves:{b:[3,46,116,180,247]}}],
 ['Север',{temp:-24,tint:5,contrast:10,sat:-22,highlights:-18}],
 ['Лес',{temp:-7,shadows:16,contrast:18,hsl:{2:[-9,26,-12],3:[-12,14,-9]},vignette:20}],
 ['Лагуна',{temp:-12,sat:20,contrast:12,hsl:{4:[-12,18,7],5:[-16,11,4]}}],
 ['Пастель',{light:18,sat:-23,contrast:-15,tint:8,shadows:15}],
 ['Кино',{contrast:16,sat:-13,curves:{r:[0,51,130,211,255],b:[21,84,129,180,240]},vignette:22}],
 ['Ретро 80',{grain:32,temp:15,tint:12,sat:-16,curves:{rgb:[24,74,134,191,240]}}],
 ['Неон',{contrast:29,tint:23,temp:-21,sat:32,shadows:-12,vignette:30}],
 ['Серебро',{sat:-100,contrast:9,shadows:20,grain:11,highlights:-12}],
 ['Нуар',{sat:-100,contrast:40,shadows:-18,grain:23,vignette:42}],
 ['Сепия',{sat:-100,curves:{r:[18,89,154,216,255],g:[8,69,136,195,249],b:[0,49,98,155,213]}}]
 ]
 const apply=fx=>{mark();Object.assign(l,neutral,fx)}
 btn(n,'Оригинал',()=>apply({}))
 btn(n,'Плёнка',()=>apply({contrast:12,sat:-16,temp:14,grain:22,shadows:18,highlights:-19,vignette:19}))
 btn(n,'Ч/б',()=>apply({sat:-100,contrast:20,sharp:12}))
 const gallery=document.createElement('div');gallery.className='lookGallery';panel.append(gallery)
 const sourceImage=l.adjustment?c:l.a
 const tile=surface(108,72),ctx=tile.getContext('2d')
 const scale=Math.max(108/sourceImage.width,72/sourceImage.height)
 const w=sourceImage.width*scale,h=sourceImage.height*scale
 ctx.drawImage(sourceImage,(108-w)/2,(72-h)/2,w,h)
 const base=ctx.getImageData(0,0,108,72)
 for(const [name,fx] of collection){
 const button=document.createElement('button'),thumb=surface(108,72)
 const frame=new ImageData(new Uint8ClampedArray(base.data),108,72)
 applyGrade(frame.data,108,72,fx)
 thumb.getContext('2d').putImageData(frame,0,0)
 button.append(thumb,name);button.onclick=()=>{apply(fx);ui();draw()};gallery.append(button)
 }
 const p=row(),input=document.createElement('input');input.type='text';input.placeholder='Название пресета';input.maxLength=36;p.append(input)
 btn(p,'Сохранить',()=>{
 const name=input.value.trim()
 if(!name)return alert('Введите название пресета')
 if(looks.some(a=>a.name===name)&&!confirm('Заменить этот пресет?'))return
 storeLooks([{name,fx:settingsFor(l)},...looks.filter(a=>a.name!==name)])
 },true)
 for(const look of looks){
 const q=row();btn(q,look.name,()=>apply(look.fx));btn(q,'Удалить',()=>{if(confirm('Удалить пресет «'+look.name+'»?'))storeLooks(looks.filter(a=>a!==look))})
 }
 $('#info').textContent='Пресеты хранятся в этом браузере'
 }
}

let lastGrade=null
function applyGrade(d,w,h,l){const basic=l.light||l.contrast||l.sat||l.temp||l.hue,ex=2**(l.light/100),co=1+l.contrast/100,s=1+l.sat/100,ang=l.hue*Math.PI/180,C=Math.cos(ang),S=Math.sin(ang)/Math.sqrt(3)
if(basic)for(let j=0;j<d.length;j+=4){
let R=d[j],G=d[j+1],B=d[j+2],y=.299*R+.587*G+.114*B,m=(R+G+B)/3
let base=(ex*(y+s*(m-y))-128)*co+128,F=s*co*ex
d[j]=base+F*((R-m)*C+(B-G)*S)+l.temp*.5
d[j+1]=base+F*((G-m)*C+(R-B)*S)
d[j+2]=base+F*((B-m)*C+(G-R)*S)-l.temp*.5}
finishPixels(d,w,h,l)}