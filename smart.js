// Analyse the ungraded raster, so repeated clicks never compound the effect.
function smartStats(image){
 const [w,h]=fitSize(image.width,image.height,384)
 const a=surface(w,h),ctx=a.getContext('2d')
 ctx.drawImage(image,0,0,w,h)
 const d=ctx.getImageData(0,0,w,h).data
 a.width=0
 const bins=new Uint32Array(256),sum=[0,0,0]
 let count=0,neutralCount=0,chroma=0,edges=0,pairs=0
 for(let i=0;i<d.length;i+=4){
  if(d[i+3]<128)continue
  const r=d[i],g=d[i+1],b=d[i+2],y=Math.round(.299*r+.587*g+.114*b)
  const hi=Math.max(r,g,b),lo=Math.min(r,g,b)
  bins[y]++;count++;chroma+=(hi-lo)/Math.max(hi,32)
  if(lo>22&&hi<249&&hi-lo<.36*y){
   neutralCount++;sum[0]+=r;sum[1]+=g;sum[2]+=b
  }
  if(i%(w*4)&&d[i-1]>=128){
   edges+=Math.abs(y-(.299*d[i-4]+.587*d[i-3]+.114*d[i-2]));pairs++
  }
 }
 if(!count)return null
 function percentile(q){
  let n=0
  for(let i=0;i<256;i++)if((n+=bins[i])>=count*q)return i
 }
 const clamp=(x,min,max)=>Math.max(min,Math.min(max,x))
 const mid=percentile(.5),low=percentile(.03),high=percentile(.97)
 const mean=(sum[0]+sum[1]+sum[2])/3
 const wb=neutralCount>=count*.025?sum.map(v=>clamp(1+.78*(mean/v-1),.82,1.2)):null
 const light=Math.round(clamp(48*Math.log2(125/Math.max(12,mid)),-35,high>240?8:45))
 const tone={light,contrast:Math.round(clamp((206-high+low)*.14,-4,20)),
 shadows:Math.round(clamp((58-low)*.32,0,18)),highlights:-Math.round(clamp((high-210)*.46,0,22))}
 const saturation=chroma/count
 const color={sat:saturation<.015?0:Math.round(clamp((.36-saturation)*55,-15,18))}
 const edge=edges/Math.max(1,pairs)
 const detail={sharp:Math.round(clamp(36-edge*.85,9,36)),denoise:edge>18?18:edge>10?9:0}
 return {tone,color,detail,wb}
}
function smartPanel(before,l){
 const grid=document.createElement('div')
 grid.className='smartGrid';before.before(grid)
 for(const [label,key] of [['Автокоррекция','all'],['Баланс белого','wb'],['Детализация','detail'],['Автоцвет','color']]){
  btn(grid,label,()=>{
   const result=smartStats(l.a)
   if(!result)return alert('На слое нет достаточно непрозрачных пикселей.')
   const {tone,color,detail,wb}=result
   if(key==='wb'&&!wb)return alert('Не удалось найти нейтральный участок. Используйте пипетку в разделе «Баланс».')
   const change=key==='all'?{...tone,...color,...detail,...(wb?{wb}:{})}:key==='wb'?{wb}:result[key]
   if(Object.entries(change).every(([k,v])=>JSON.stringify(l[k])===JSON.stringify(v)))return
   mark(label);Object.assign(l,change)
  },key==='all')
 }
}
