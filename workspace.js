
// Workspace preferences contain tool IDs only, never project data.
;(()=>{
 const prefs=document.querySelector('#studioPrefs')
 const [height,side,shortcut,hints]=prefs.querySelectorAll('select')
 const controls=[height,side,shortcut,hints]
 const key='lumen.workspace.13'
 const last={}
 let saved={}
 try{saved=JSON.parse(localStorage.getItem(key))||{}}catch{}
 controls.forEach((s,i)=>{if([...s.options].some(o=>o.value===saved[i]))s.value=saved[i]})
 function apply(){
  document.body.dataset.size=height.value
  document.body.dataset.side=side.value
  if(layers.length)ui()
 }
 function save(){
  try{localStorage.setItem(key,JSON.stringify(controls.map(s=>s.value)))}catch{prefs.querySelector('small').textContent='Настройки действуют до закрытия страницы.'}
  apply()
 }
 controls.forEach(s=>s.onchange=save)
 prefs.querySelector('button').onclick=()=>{controls.forEach(s=>s.selectedIndex=0);save()}
 const names=id=>id===1?'Двигать':id===8?'Штамп':id===4?'Оттенки':modes[id]
 const tips=['Выберите слой для работы.','Выберите инструмент и настройте положение объекта.','Выберите кисть, маску или градиент.','Нажмите на ползунок для настройки.','Выберите способ обработки слоя.']
 const original=ui
 ui=function(){
  original()
  if(panel.hidden)return
  const group=groups.findIndex(g=>g[2].includes(mode))
  last[group]=mode
  const strip=document.createElement('div')
  strip.className='studioStrip'
  const title=document.createElement('strong')
  title.textContent=names(mode)
  strip.append(title)
  function action(label,fn){
   const b=document.createElement('button');b.textContent=label;b.onclick=fn;strip.append(b)
  }
  const ids=shortcut.value==='stars'?quickIds:shortcut.value==='recent'?recent:[]
  ids.filter(id=>id!==mode).slice(0,2).forEach(id=>action(names(id),()=>launchQuick(id)))
  action('Скрыть',()=>foldButton.click())
  panel.prepend(strip)
  if(hints.value==='on'){
   const hint=document.createElement('small')
   hint.textContent=panel.querySelector('input[type=range]')?'Кнопка «№» открывает точный ввод.':tips[group]
   strip.after(hint)
  }
  const tab=panel.querySelector('.tabs .on')
  if(tab)tab.parentElement.scrollLeft+=tab.getBoundingClientRect().left-tab.parentElement.getBoundingClientRect().left-4
 }
 const chooseGroup=selectGroup
 selectGroup=function(i){
  if(!touches.size&&!stroke&&!drag&&!groups[i][2].includes(mode)&&last[i]!=null){
   launchQuick(last[i]);return
  }
  chooseGroup(i)
 }
 const dial=$('#exactValue'),field=dial.querySelector('input')
 let slider
 new MutationObserver(()=>{
  for(const v of panel.querySelectorAll('input[type=range]:not([data-precise])')){
   if(!v.oninput&&!v.onchange)continue
   v.dataset.precise='1'
   const b=document.createElement('button')
   b.className='precise';b.textContent='№';b.setAttribute('aria-label','Ввести точное значение')
   b.onclick=()=>{
    slider=v
    field.min=v.min||'0';field.max=v.max||'100';field.step=v.step||'1';field.value=v.value
    dial.querySelector('small').textContent=field.min+' … '+field.max
    dial.showModal();field.focus();field.select()
   }
   v.after(b)
  }
 }).observe(panel,{childList:true,subtree:true})
 dial.querySelector('form').onsubmit=e=>{
  e.preventDefault();dial.close()
  if(!slider.isConnected||slider.disabled||slider.value===field.value)return
  slider.value=field.value
  for(const type of ['input','change'])slider.dispatchEvent(new Event(type,{bubbles:true}))
 }
 apply()
})()
