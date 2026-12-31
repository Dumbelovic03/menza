'use strict'
const $=id=>document.getElementById(id)
const icon=d=>'<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+d+'"/></svg>'
const pin=icon('M20 10q0 5-8 12Q4 15 4 10a8 8 0 1 1 16 0M15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0')
const down=icon('M6 9l6 6 6-6')
const moon=icon('M21 14A9 9 0 0 1 10 3a9 9 0 1 0 11 11Z')
function showGuide(){
 dialog('Kako radi Menzza?', $('guideBody').innerHTML)
 const p=$('guidePurchase')
 if(p)p.innerHTML='<b>Kupovina ('+currentCity().name+')</b> '+currentCity().guidePurchase
 window.renderGuideNfcSection?.($('guideNfcSlot'))
}
function showCardProfile(){
 if(window._openCardProfile)return window._openCardProfile()
 dialog('Profil','<p>Prisloni studentsku karticu u Android aplikaciji da vidiš podatke profila i kartice.</p>')
}
const sun=icon('M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0')
const mealIcons=[
 icon('M2 17h20M5 21h14M6 17a6 6 0 0 1 12 0M12 7V3m-3 3 3-3 3 3M4 9l2 2m14-2-2 2M2 14h1m18 0h1'),
 sun,
 icon('M19.5 16A9 9 0 0 1 8 4.5 9 9 0 1 0 19.5 16ZM17 2l1.2 3.8L22 7l-3.8 1.2L17 12l-1.2-3.8L12 7l3.8-1.2Z')
]
const key='menza.bg.v1',system=matchMedia('(prefers-color-scheme: dark)')
function read(){
 let data=null
 try{data=JSON.parse(localStorage.getItem(key))}catch{}
 data=data&&typeof data==='object'?data:{theme:0,rate:0,months:{},money:0}
 if(!data.months||typeof data.months!=='object')data.months={}
 if(!CITIES[data.city])data.city='bg'
 if(!data.places||typeof data.places!=='object')data.places=data.place!=null?{[data.city]:data.place}:{}
 return data
}
let state=read(),manual=null,timer,stamp,lastScheduleHtml=''
const bgClock=new Intl.DateTimeFormat('en-US',{timeZone:'Europe/Belgrade',hourCycle:'h23',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit'})
function now(){
 const p={}
 for(const x of bgClock.formatToParts(new Date()))if(x.type!=='literal')p[x.type]=Number(x.value)
 return new Date(p.year,p.month-1,p.day,p.hour%24,p.minute,p.second)
}
const month=d=>d.getFullYear()+'-'+(d.getMonth()+1)
const dateKey=d=>month(d)+'-'+d.getDate()
const monthIndex=ym=>{const [y,m]=String(ym).split('-').map(Number);return Number.isFinite(y)&&Number.isFinite(m)?y*12+m-1:-1}
function pruneMonths(d){
 if(!state.months)return
 const curIdx=d.getFullYear()*12+d.getMonth()
 for(const k of Object.keys(state.months)){
  const idx=monthIndex(k)
  if(idx<0||idx<curIdx-2||idx>curIdx+2)delete state.months[k]
 }
}
function resolveMonthCounts(d){
 const curKey=month(d)
 if(Array.isArray(state.months?.[curKey]))return state.months[curKey]
 if(!state.known)return null
 if(currentCity().carriesOver&&(!state.cardCity||state.cardCity===currentCityKey())){
  const curIdx=d.getFullYear()*12+d.getMonth()
  let bestIdx=-1,best=null
  for(const [k,v] of Object.entries(state.months||{})){
   const idx=monthIndex(k)
   if(Array.isArray(v)&&idx>=0&&idx<curIdx&&idx>bestIdx){bestIdx=idx;best=v}
  }
  if(best)return best
 }
 return [0,0,0]
}

const rsdIntFmt=new Intl.NumberFormat('sr-Latn-RS',{maximumFractionDigits:0})
const rsdDecFmt=new Intl.NumberFormat('sr-Latn-RS',{minimumFractionDigits:2,maximumFractionDigits:2})
const menuDateFmt=new Intl.DateTimeFormat('sr-Latn-RS',{day:'numeric',month:'short'})
const rsd=n=>(Number.isInteger(n)?rsdIntFmt:rsdDecFmt).format(n)+' RSD'
const format=date=>menuDateFmt.format(date)
const modal=$('modal')
let closeTimer=null,weekTimer=null,toastHideTimer=null
function closeModal(onDone){
 if(!modal.open){onDone?.();return}
 if(matchMedia('(prefers-reduced-motion: reduce)').matches){
  modal.classList.remove('closing');modal.close();onDone?.();return
 }
 if(closeTimer)return
 modal.classList.add('closing')
 closeTimer=setTimeout(()=>{
  closeTimer=null
  modal.classList.remove('closing')
  if(modal.open)modal.close()
  onDone?.()
 },210)
}
window.closeModal=closeModal
function dialog(title,html,close=true){
 if(closeTimer){clearTimeout(closeTimer);closeTimer=null}
 const wasOpen=modal.open
 modal.classList.remove('closing')
 modal.innerHTML='<div class="row"><h2 id="heading">'+title+'</h2>'+(close?'<button class="close" aria-label="Zatvori" onclick="closeModal()">'+icon('M5 5l14 14M5 19 19 5')+'</button>':'')+'</div>'+html+'<p role="alert" id="error"></p>'
 modal.scrollTop=0
 if(!wasOpen){
  modal.showModal()
 }else{
  modal.classList.remove('modal-swap')
  void modal.offsetWidth
  modal.classList.add('modal-swap')
 }
}
modal.oncancel=e=>{
 e.preventDefault()
 if(state.place!=null && !$('nfcOnboard'))closeModal()
}
modal.addEventListener('click',e=>{
 if(e.target===modal && state.place!=null && !$('nfcOnboard'))closeModal()
})
function theme(){
 const isDark=state.theme===2||(!state.theme&&system.matches)
 document.documentElement.classList.toggle('dark',isDark)
 $('settings').innerHTML=isDark?sun:moon
 window.MenzzaNFC?.syncSystemBars?.(isDark)
}
system.onchange=theme
function hideToast(){
 const t=$('toast')
 if(t.hidden||t.classList.contains('closing'))return
 t.classList.add('closing')
 clearTimeout(toastHideTimer)
 toastHideTimer=setTimeout(()=>{t.hidden=true;t.classList.remove('closing')},190)
}
function notify(message){
 if(modal.open && !closeTimer && $('error')){$('error').textContent=message;return}
 clearTimeout(timer);clearTimeout(toastHideTimer)
 const t=$('toast')
 t.classList.remove('closing')
 t.hidden=false
 t.textContent=message
 t.classList.remove('toast-in')
 void t.offsetWidth
 t.classList.add('toast-in')
 timer=setTimeout(hideToast,5000)
}
function save(message){
 try{localStorage.setItem(key,JSON.stringify(state))}
 catch{state=read();notify('Čuvanje nije uspelo. Proveri prostor u pregledaču.');return}
 closeModal();render()
 if(message)notify(message)
 else hideToast()
 return true
}
function switchCity(cityKey,preserveUnpicked=false){
 if(!CITIES[cityKey])return false
 const changed=currentCityKey()!==cityKey
 state.places??={}
 if(state.place!=null)state.places[currentCityKey()]=state.place
 state.city=cityKey
 if(!(preserveUnpicked&&state.place==null)){
  const locs=cityLocations(cityKey)
  const savedPlace=state.places[cityKey]
  state.place=Number.isInteger(savedPlace)&&locs[savedPlace]?savedPlace:0
  state.places[cityKey]=state.place
 }
 manual=null
 lastMenu=''
 return changed
}
function choose(){showMap(true)}
function pick(id,cityKey=currentCityKey()){
 if(CITIES[cityKey]){
  state.places??={}
  if(state.place!=null)state.places[currentCityKey()]=state.place
  state.city=cityKey
 }
 state.place=id
 state.places??={}
 state.places[currentCityKey()]=id
 manual=null
 lastMenu=''
 if(window._onboardPickPlace){
  try{localStorage.setItem(key,JSON.stringify(state))}catch{}
  render()
  window._onboardPickPlace()
  return
 }
 save()
}
function settingsDialog(){
 const hasNotif=typeof window.MenzzaNFC?.areNotificationsEnabled==='function'
 const notifOn=hasNotif?window.MenzzaNFC.areNotificationsEnabled():false
 const notifBlock=hasNotif
  ?'<div class="notif-toggle-row"><div><b>Podsetnici</b><span>Kupovina, kraj meseca, nisko stanje i istek kartice</span></div><input type="checkbox" id="notifToggle" '+(notifOn?'checked':'')+'></div>'
  :''
 dialog('Izgled i podešavanja','<div id="themes">'+['Prema uređaju','Svetla','Tamna'].map((t,i)=>'<button aria-pressed="'+(state.theme===i)+'" onclick="state.theme='+i+';save()">'+[icon('M3 4h18v13H3zM9 21h6m-3-4v4'),sun,moon][i]+t+(state.theme===i?' ✓':'')+'</button>').join('')+'</div>'+notifBlock)
 if($('notifToggle')){
  $('notifToggle').onchange=e=>{
   window.MenzzaNFC.setNotificationsEnabled(!!e.target.checked)
   notify(e.target.checked?'Podsetnici uključeni':'Podsetnici isključeni')
  }
 }
}
const hoursKey=(id=state.place,cityKey=currentCityKey())=>cityKey+':'+id
function customHours(id=state.place,cityKey=currentCityKey()){
 return state.hours?.[hoursKey(id,cityKey)]||(cityKey==='bg'?state.hours?.[id]:null)
}
const timetable=()=>customHours()||regular(state.place)
const range=s=>s?time(s[0])+'–'+time(s[1]):'Nema podele'
const dayLabels=['Ponedeljak – petak','Subota','Nedelja']

function editMealHours(mealIndex){
 const id=state.place,ck=currentCityKey(),[name,, , ,phone]=cityLocations()[id]
 const slots=timetable()
 const mealName=meals[mealIndex]
 dialog(
  name+' · '+mealName,
  '<p>Izmeni termine samo za <b>'+mealName.toLowerCase()+'</b> na ovom uređaju.'+(phone?' <a href="tel:'+phone+'">Pozovi '+phone+'</a>':'')+'</p>'+
  '<form id="mealHoursForm">'+dayLabels.map((day,j)=>{
   const slot=slots[j][mealIndex],tag=j+'-'+mealIndex
   return '<div class="slot"><label><input type="checkbox" id="on'+tag+'" '+(slot?'checked':'')+'>'+day+'</label>'+
    [0,1].map(k=>'<input aria-label="'+day+' '+mealName+(k?' do':' od')+'" type="time" id="t'+tag+k+'" value="'+time((slot||regular(0)[0][mealIndex])[k])+'">').join('')+
    '</div>'
  }).join('')+
  '<button class="primary wide">Sačuvaj '+mealName.toLowerCase().replace('večera','večeru')+'</button></form>'+
  '<button class="wide" id="resetMealHours">Vrati okvirno za '+mealName.toLowerCase().replace('večera','večeru')+'</button>',
 )
 const minutes=v=>{const [h,m]=v.split(':').map(Number);return h*60+m}
 $('resetMealHours').onclick=()=>{
  const def=regular(id)
  const copy=timetable().map((dayArr,j)=>dayArr.map((s,i)=>i===mealIndex?def[j][i]:s))
  state.hours??={};state.hours[hoursKey(id,ck)]=copy;manual=null;save('Vraćeni okvirni termini za '+mealName.toLowerCase().replace('večera','večeru'))
 }
 $('mealHoursForm').onsubmit=e=>{
  e.preventDefault()
  const next=timetable().map(dayArr=>dayArr.map(s=>s?[...s]:null))
  for(let j=0;j<3;j++){
   const tag=j+'-'+mealIndex
   if(!$('on'+tag).checked){next[j][mealIndex]=null;continue}
   const [a,b]=[0,1].map(k=>minutes($('t'+tag+k).value))
   if(!(b>a))return notify('Kraj termina za '+dayLabels[j].toLowerCase()+' mora biti posle početka.')
   for(let i=0;i<mealIndex;i++){
    if(next[j][i]&&a<next[j][i][1])return notify(dayLabels[j]+': početak se preklapa sa '+meals[i].toLowerCase()+'.')
   }
   for(let i=mealIndex+1;i<3;i++){
    if(next[j][i]&&b>next[j][i][0])return notify(dayLabels[j]+': kraj se preklapa sa '+meals[i].toLowerCase()+'.')
   }
   next[j][mealIndex]=[a,b]
  }
  state.hours??={};state.hours[hoursKey(id,ck)]=next;manual=null;save(mealName+' · satnica sačuvana')
 }
}

function editHours(){
 const id=state.place,ck=currentCityKey(),[name,, , ,phone]=cityLocations()[id]
 const slots=timetable()
 dialog(name+' · Satnica','<p>Početni termini su okvirni. Proveri ih u menzi pa ih prilagodi na ovom uređaju.'+(phone?' <a href="tel:'+phone+'">Pozovi '+phone+'</a>':'')+'</p><form id="hoursForm">'+dayLabels.map((day,j)=>'<h3>'+day+'</h3>'+meals.map((m,i)=>{
  const slot=slots[j][i],tag=j+'-'+i
  return '<div class="slot"><label><input type="checkbox" id="on'+tag+'" '+(slot?'checked':'')+'>'+m+'</label>'+[0,1].map(k=>'<input aria-label="'+day+' '+m+(k?' do':' od')+'" type="time" id="t'+tag+k+'" value="'+time((slot||regular(0)[0][i])[k])+'">').join('')+'</div>'
 }).join('')).join('')+'<p>Isključi obrok ako ga menza ne služi. Za vikend se suva večera obično preuzima uz ručak.</p><button class="primary wide">Sačuvaj satnicu</button></form><button class="wide" id="resetHours">Vrati okvirne termine</button>')
 const minutes=v=>{const [h,m]=v.split(':').map(Number);return h*60+m}
 $('resetHours').onclick=()=>{if(state.hours){delete state.hours[hoursKey(id,ck)];if(ck==='bg')delete state.hours[id]}manual=null;save('Vraćeni okvirni termini')}
 $('hoursForm').onsubmit=e=>{
  e.preventDefault()
  const result=[]
  for(let j=0;j<3;j++){
   let end=0
   result[j]=[]
   for(let i=0;i<3;i++){
    const tag=j+'-'+i
    if(!$('on'+tag).checked){result[j].push(null);continue}
    const [a,b]=[0,1].map(k=>minutes($('t'+tag+k).value))
    if(!(a>=end&&b>a))return notify('Proveri redosled i trajanje termina za '+meals[i].toLowerCase()+'.')
    end=b;result[j].push([a,b])
   }
  }
  state.hours??={};state.hours[hoursKey(id,ck)]=result;manual=null;save('Satnica sačuvana')
 }
}
function showHours(d,next){
 const [name]=cityLocations()[state.place]
 const headText=!next?'Nema termina':(next.active?'U toku · ':next.n===0?'Sledi · ':next.n===1?'Sutra · ':week[next.date.getDay()]+' · ')+meals[next.i].toLowerCase()
 const subText=!next?name:next.active?'Još '+(next.slot[1]-next.minutes)+' min · do '+time(next.slot[1]):'u '+time(next.slot[0])
 if($('headline').textContent!==headText)$('headline').textContent=headText
 if($('sub').textContent!==subText)$('sub').textContent=subText
 const schedHtml=slotsFor(d).map((s,i)=>'<button type="button" class="slot-card'+(next?.i===i&&!next.n?' current':'')+'" onclick="editMealHours('+i+')" aria-label="Izmeni satnicu za '+meals[i]+'"><span>'+mealIcons[i]+meals[i]+'</span><b>'+(!s&&i===2&&packFor(d)?'Uz ručak':s?time(s[0])+'–'+time(s[1]):'—')+'</b></button>').join('')
 if(schedHtml!==lastScheduleHtml){
  lastScheduleHtml=schedHtml
  $('schedule').innerHTML=schedHtml
 }
}
function showCard(d){
 const counts=resolveMonthCounts(d)
 const countersEl=$('counters')
 if(countersEl.children.length===meals.length){
  for(let i=0;i<meals.length;i++){
   const b=countersEl.children[i].querySelector('b')
   const txt=String(counts?.[i]??'–')
   if(b&&b.textContent!==txt)b.textContent=txt
  }
 }else{
  countersEl.innerHTML=meals.map((m,i)=>'<div><span>'+mealIcons[i]+m+'</span><b>'+(counts?.[i]??'–')+'</b></div>').join('')
 }
 $('cashLeft').textContent=state.known?rsd(state.money):'– RSD'
}
let lastMenu=''
function showMenu(d,next){
 const {n,i}=manual||next||{n:0,i:1}
 const dt=at(d,n)
 const auto=!manual&&next
 $('auto').textContent=next?'Vrati na '+meals[next.i].toLowerCase().replace('večera','večeru'):'Prati vreme'
 $('menuTitle').textContent=auto?(next.active?'U toku':'Sledi')+' · '+meals[i].toLowerCase():meals[i]
 $('auto').hidden=!manual
 $('tabs').style.setProperty('--index',i)
 $('menuDate').textContent=(n===0?'Danas':n===1?'Sutra':week[dt.getDay()])+' · '+format(dt,{day:'numeric',month:'short'})
 const selection=currentCityKey()+'/'+dateKey(dt)+'/'+i+'/'+n
 if($('tabs').dataset.selection!==selection){
  $('tabs').dataset.selection=selection
  $('week').innerHTML=Array.from({length:7},(_,j)=>{const day=at(d,j)
   return '<button class="'+(j===n?'on':'')+'" onclick="browse('+j+','+i+')">'+(j?week[day.getDay()]:'Danas')+'<b>'+day.getDate()+'</b></button>'
  }).join('')
  $('tabs').innerHTML=meals.map((m,j)=>'<button aria-pressed="'+(i===j)+'" class="'+(i===j?'on':'')+'" onclick="browse('+n+','+j+')">'+mealIcons[j]+m+'</button>').join('')
 }
 const slots=slotsFor(dt)
 $('availability').textContent=slots[i]?(periodFor(dt)||customHours()?'':'oko ')+range(slots[i]):i===2&&packFor(dt)?'Suva večera uz ručak':'Bez termina · opšti plan'
 const notice=currentCity().menuNotice
 const noticeEl=$('cityMenuNote')
 if(noticeEl){
  if(notice){
   noticeEl.hidden=false
   noticeEl.innerHTML='<span>'+notice.text+'</span><a target="_blank" rel="noopener" href="'+notice.url+'">'+notice.label+'</a>'
  }else noticeEl.hidden=true
 }
 const data=dayMenu(dt)[i],current=currentCityKey()+'/'+dateKey(dt)+'/'+i+'/'+data
 if(lastMenu===current)return
 lastMenu=current
 const listEl=$('list')
 listEl.innerHTML=data.split('|').map((s,j)=>{
  const [dish,extra]=s.replace('+','').split('/')
  return '<div class="dish"><span>'+String(j+1)+'</span><div>'+dish+(extra?'<p>'+extra+'</p>':'')+'</div>'+(s.endsWith('+')?'<em>Posno</em>':'')+'</div>'
 }).join('')
 listEl.classList.remove('menu-swap')
 void listEl.offsetWidth
 listEl.classList.add('menu-swap')
}
function toggleWeek(){
 const w=$('week'),toggle=$('dateToggle')
 clearTimeout(weekTimer)
 if(w.hidden){
  w.classList.remove('closing')
  w.hidden=false
  toggle.setAttribute('aria-expanded','true')
 }else{
  w.classList.add('closing')
  toggle.setAttribute('aria-expanded','false')
  weekTimer=setTimeout(()=>{w.hidden=true;w.classList.remove('closing')},170)
 }
}
function followTime(){manual=null;refresh()}
function browse(n,i){
 manual={n,i}
 if(!$('week').hidden)toggleWeek()
 showMenu(now())
}
function refresh(){
 const d=now()
 if(stamp!==dateKey(d)){manual=null;stamp=dateKey(d);showCard(d)}
 if(state.place==null)return
 const locs=cityLocations()
 if(!locs[state.place])state.place=0
 const next=schedule(timetable(),d,slotsFor)
 showHours(d,next);showMenu(d,next)
}
function render(){
 theme()
 const city=currentCity()
 document.title='Menzza • '+city.name
 const loc=city.locations[state.place]
 $('place').innerHTML='<span class="place-main">'+pin+'<b>'+(loc?.[0]||'Izaberi menzu')+'</b></span><span class="place-hint">'+city.name+' · Mapa'+down+'</span>'
 stamp=dateKey(now());showCard(now());refresh()
}
window.onstorage=e=>{if(e.key===key){state=read();modal.close();$('toast').hidden=true;render();if(state.place==null)choose()}}
setInterval(()=>{if(!document.hidden)refresh()},15000)
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh()})
render()
if(state.place==null&&!window.MenzzaNFC)choose()
