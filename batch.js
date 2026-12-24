// Keep browser I/O separate from the image transform.
function batchFrame(image,grade,max){
 const [w,h]=fitSize(image.width,image.height,max)
 const canvas=surface(w,h),ctx=canvas.getContext('2d')
 ctx.fillStyle='#fff';ctx.fillRect(0,0,w,h)
 ctx.imageSmoothingQuality='high';ctx.drawImage(image,0,0,w,h)
 const frame=ctx.getImageData(0,0,w,h)
 applyGrade(frame.data,w,h,grade)
 ctx.putImageData(frame,0,0)
 return canvas
}
;(()=>{
 const input=$('#batchFiles'),list=$('#batchList'),status=$('#batchStatus'),stop=$('#stopBatch')
 let generation=0
 function clear(){
  generation++
  for(const a of list.querySelectorAll('a'))URL.revokeObjectURL(a.href)
  list.replaceChildren();status.textContent='';input.disabled=false;stop.hidden=true
 }
 box.addEventListener('close',clear)
 stop.onclick=()=>{generation++;stop.hidden=true;input.disabled=false;status.textContent='Остановлено'}
 input.onchange=async()=>{
  const files=Array.from(input.files)
  if(!files.length)return
  clear()
  const id=generation,grade=settingsFor(current()),max=+exportSize.value||4096,q=+quality.value/100
  input.value='';input.disabled=true;stop.hidden=false
  let count=0
  for(const [i,file] of files.entries()){
   status.textContent=(i+1)+' / '+files.length
   let image,canvas
   try{
    image=await createImageBitmap(file)
    if(id!==generation)return
    canvas=batchFrame(image,grade,max)
    const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',q))
    if(id!==generation)return
    if(!blob)throw Error()
    const a=document.createElement('a')
    a.download=(i+1)+'-'+file.name.replace(/\.[^.]+$/,'')+'-Lumen.jpg'
    a.textContent='Скачать '+a.download;a.href=URL.createObjectURL(blob);list.append(a);count++
   }catch{
    if(id!==generation)return
    const error=document.createElement('small');error.textContent='Ошибка: '+file.name;list.append(error)
   }finally{image?.close();if(canvas)canvas.width=0}
  }
  input.disabled=false;stop.hidden=true;status.textContent='Готово '+count+' из '+files.length+' · скачайте до закрытия окна'
 }
})()
