'use strict'
const $=id=>document.getElementById(id)
const icon=d=>'<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+d+'"/></svg>'
const pin=icon('M20 10q0 5-8 12Q4 15 4 10a8 8 0 1 1 16 0M15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0')
const down=icon('M6 9l6 6 6-6')
const moon=icon('M21 14A9 9 0 0 1 10 3a9 9 0 1 0 11 11Z')
function showGuide(){dialog('Kako radi Menzza?', $('guideBody').innerHTML)}
const sun=icon('M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0')
const mealIcons=[
 icon('M2 17h20M5 21h14M6 17a6 6 0 0 1 12 0M12 7V3m-3 3 3-3 3 3M4 9l2 2m14-2-2 2M2 14h1m18 0h1'),
 sun,
 icon('M19.5 16A9 9 0 0 1 8 4.5 9 9 0 1 0 19.5 16ZM17 2l1.2 3.8L22 7l-3.8 1.2L17 12l-1.2-3.8L12 7l3.8-1.2Z')
]
const key='menza.bg.v1',system=matchMedia('(prefers-color-scheme: dark)')
function read(){return JSON.parse(localStorage.getItem(key))||{theme:0,rate:0,months:{},money:0}}
let state=read(),manual=null,undo,timer,stamp
const now=()=>new Date(new Date().toLocaleString('en-US',{timeZone:'Europe/Belgrade'}))
const month=d=>d.getFullYear()+'-'+(d.getMonth()+1)

const rsd=n=>n.toLocaleString('sr-Latn-RS',{minimumFractionDigits:Number.isInteger(n)?0:2})+' RSD'
const format=(date,options)=>date.toLocaleDateString('sr-Latn-RS',options)
const cap=s=>s.charAt(0).toUpperCase()+s.slice(1)
const modal=$('modal')
function dialog(title,html,close=true){
 modal.innerHTML='<div class="row"><h2 id="heading">'+title+'</h2>'+(close?'<button class="close" aria-label="Zatvori" onclick="modal.close()">'+icon('M5 5l14 14M5 19 19 5')+'</button>':'')+'</div>'+html+'<p role="alert" id="error"></p>'
 if(!modal.open)modal.showModal()
}
modal.oncancel=e=>{if(state.place==null && !$('geo'))e.preventDefault()}
function theme(){document.documentElement.classList.toggle('dark',state.theme===2||(!state.theme&&system.matches));$('settings').innerHTML=document.documentElement.classList.contains('dark')?sun:moon}
system.onchange=theme
function notify(message,revert=false){
 if(modal.open){$('error').textContent=message;return}
 clearTimeout(timer)
 $('toast').hidden=false
 $('toast').innerHTML=message+(revert?' <button onclick="restore()">Poništi</button>':'')
 timer=setTimeout(()=>$('toast').hidden=true,8000)
}
function save(message){
 if(message)undo=read()
 try{localStorage.setItem(key,JSON.stringify(state))}
 catch{state=read();notify('Čuvanje nije uspelo. Proveri prostor u pregledaču.');return}
 modal.close();render()
 if(message)notify(message,true)
 else $('toast').hidden=true
 return true
}
function restore(){state=undo;save();notify('Promena je poništena.')}
function choose(){
 dialog('Izaberi menzu','<img class="welcome" src="bowl.svg?v=3" alt=""><button class="wide locate"  onclick="showMap(true)">Gde mi je najbliža menza?</button><p>Zapamtićemo izbor na ovom uređaju. Možeš ga promeniti u vrhu stranice.</p><div id="picker">'+locations.map(([name],i)=>'<button onclick="pick('+i+')">'+name+'</button>').join('')+'</div>',state.place!=null)
}
function pick(id){state.place=id;manual=null;save()}
function settingsDialog(){
 dialog('Izgled aplikacije','<div id="themes">'+['Prema uređaju','Svetla','Tamna'].map((t,i)=>'<button aria-pressed="'+(state.theme===i)+'" onclick="state.theme='+i+';save()">'+[icon('M3 4h18v13H3zM9 21h6m-3-4v4'),sun,moon][i]+t+(state.theme===i?' ✓':'')+'</button>').join('')+'</div>')
}
function edit(){
 const d=now(),dates=[d]
 if(d.getDate()>=27)dates.push(new Date(d.getFullYear(),d.getMonth()+1,1))
 const drafts=dates.map(dt=>[...(state.months[month(dt)]||[0,0,0])])
 let period=0
 dialog('Izmeni stanje','<p>Koliko obroka ti je ostalo?</p>'+
  (dates.length>1?'<select id="period" aria-label="Mesec">'+dates.map((dt,i)=>'<option value="'+i+'">'+cap(format(dt,{month:'long',year:'numeric'}))+'</option>').join('')+'</select>':'')+
  meals.map((m,i)=>'<div class="step"><span>'+m+'</span><button aria-label="Oduzmi · '+m+'" data-step="-1" data-id="'+i+'">−</button><output id="v'+i+'"></output><button aria-label="Dodaj · '+m+'" data-step="1" data-id="'+i+'">+</button><button data-step="10" data-id="'+i+'" aria-label="Dodaj 10 · '+m+'">+10</button></div>').join('')+
  '<label class="money">Na kartici (RSD)<input id="amount" inputmode="decimal" maxlength="12" placeholder="0" value="'+(state.known?String(state.money).replace('.',','):'')+'"></label><button class="wide primary" id="apply">Sačuvaj stanje</button>')
 $('amount').onfocus=()=> $('amount').select()
 $('amount').onkeydown=e=>{if(e.key==='Enter')$('apply').click()}
 const buttons=modal.querySelectorAll('[data-step]')
 function paint(){
  drafts[period].forEach((n,i)=>$('v'+i).textContent=n)

  buttons.forEach(b=>{
   const i=+b.dataset.id,n=+b.dataset.step
   b.disabled=drafts[period][i]+n<0||drafts[period][i]+n>lastDay(dates[period])
  })
 }
 buttons.forEach(b=>b.onclick=()=>{
  const i=+b.dataset.id,n=+b.dataset.step
  drafts[period][i]+=n
  paint()
 })
 if($('period'))$('period').onchange=()=>{period=+$('period').value;paint()}
 paint()
 $('apply').onclick=()=>{
  if(month(d)!==month(now())){modal.close();render();return}
  const raw=$('amount').value.trim()
  if(raw&&!/^\d{1,9}([.,]\d{1,2})?$/.test(raw)){
   notify('Unesi iznos bez razmaka, npr. 1250 ili 1250,50.');$('amount').focus();return
  }
  dates.forEach((dt,i)=>{if(i===period||drafts[i].some(Boolean)||state.months[month(dt)])state.months[month(dt)]=drafts[i]})
  state.money=Number(raw.replace(',','.'));state.known=!!raw
  save('Stanje sačuvano')
 }
}
const lastDay=d=>new Date(d.getFullYear(),d.getMonth()+1,0).getDate()
const dateKey=d=>month(d)+'-'+d.getDate()
let mealAudio
function mealPop(){
 const Context=window.AudioContext||window.webkitAudioContext
 if(!Context)return
 try{
  if(!mealAudio||mealAudio.state==='closed')mealAudio=new Context()
  const ctx=mealAudio
  const play=()=>{
   const at=ctx.currentTime, tone=ctx.createOscillator(), volume=ctx.createGain()
   tone.frequency.setValueAtTime(730,at)
   tone.frequency.exponentialRampToValueAtTime(295,at+.09)
   volume.gain.setValueAtTime(0,at)
   volume.gain.linearRampToValueAtTime(.105,at+.006)
   volume.gain.exponentialRampToValueAtTime(.0001,at+.13)
   tone.connect(volume).connect(ctx.destination)
   tone.start(at)
   tone.stop(at+.14)
  }
  if(ctx.state==='running')play()
  else ctx.resume().then(play).catch(()=>{})
 }catch{ /* Audio is optional. */ }
}
function useMeal(i){
 const d=now(),c=state.months[month(d)]
 if(stamp!==dateKey(d)){render();return}
 if(!c)return edit()
 if(!c[i])return
 c[i]--
 if(!save(meals[i]+' −1 · Ostalo '+c[i]))return
 mealPop()
 $('counters').children[i].querySelector('b').classList.add('pop')
}
const timetable=()=>state.hours?.[state.place]||regular(state.place)
const range=s=>s?time(s[0])+'–'+time(s[1]):'Nema podele'
function editHours(){
 const id=state.place,[name,, , ,phone]=locations[id]
 const slots=timetable()
 dialog(name+' · Satnica','<p>Početni termini su okvirni. Objavljene izmene SC imaju prednost. Proveri ih u menzi pa ih prilagodi na ovom uređaju.'+(phone?' <a href="tel:'+phone+'">Pozovi '+phone+'</a>':'')+'</p><form id="hoursForm">'+['Ponedeljak – petak','Subota','Nedelja'].map((day,j)=>'<h3>'+day+'</h3>'+meals.map((m,i)=>{
  const slot=slots[j][i],tag=j+'-'+i
  return '<div class="slot"><label><input type="checkbox" id="on'+tag+'" '+(slot?'checked':'')+'>'+m+'</label>'+[0,1].map(k=>'<input aria-label="'+day+' '+m+(k?' do':' od')+'" type="time" id="t'+tag+k+'" value="'+time((slot||regular(11)[0][i])[k])+'">').join('')+'</div>'
 }).join('')).join('')+'<p>Isključi obrok ako ga menza ne služi. Za vikend se suva večera obično preuzima uz ručak.</p><button class="primary wide">Sačuvaj satnicu</button></form><button class="wide" id="resetHours">Vrati okvirne termine</button>')
 const minutes=v=>{const [h,m]=v.split(':').map(Number);return h*60+m}
 $('resetHours').onclick=()=>{if(state.hours)delete state.hours[id];manual=null;save('Vraćeni okvirni termini')}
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
  state.hours??={};state.hours[id]=result;manual=null;save('Satnica sačuvana')
 }
}
function showHours(d,next){
 const [name,address]=locations[state.place]

 $('address').textContent=address+' ↗'
 $('headline').textContent=!next?'Nema termina':(next.active?'U toku · ':next.n===0?'Sledi · ':next.n===1?'Sutra · ':week[next.date.getDay()]+' · ')+meals[next.i].toLowerCase()
 $('sub').textContent=!next?name:next.active?'Još '+(next.slot[1]-next.minutes)+' min · do '+time(next.slot[1]):'Počinje u '+time(next.slot[0])
 $('schedule').innerHTML=slotsFor(d).map((s,i)=>'<div class="row '+(next?.i===i&&!next.n?'current':'')+'"><span>'+mealIcons[i]+meals[i]+'</span><b>'+(!s&&i===2&&packFor(d)?'Paket uz ručak':range(s))+'</b></div>').join('')
}
function showCard(d){
 const counts=state.months[month(d)]
 $('counters').innerHTML=meals.map((m,i)=>'<div><span>'+mealIcons[i]+m+'</span><b>'+(counts?.[i]??'–')+'</b><button aria-label="Skini jedan obrok · '+m+'" '+(counts?.[i]?'':'disabled')+' onclick="useMeal('+i+')">−1</button></div>').join('')
 $('cashLeft').textContent=state.known?rsd(state.money):'– RSD'
 $('edit').innerHTML=icon('M4 16 16 4q2-2 4 0t0 4L8 20l-5 1zM14 6l4 4')+(counts?'Izmeni stanje':'Unesi stanje')

}
function showMenu(d,next){
 
 const {n,i}=manual||next||{n:0,i:1}
 const dt=at(d,n)
 const auto=!manual&&next
 $('auto').textContent=next?'Vrati na '+meals[next.i].toLowerCase().replace('večera','večeru'):'Prati vreme'
 $('menuTitle').textContent=auto?(next.active?'U toku':'Sledi')+' · '+meals[i].toLowerCase():meals[i]
 $('auto').hidden=!manual
 $('tabs').style.setProperty('--index',i)
 
 $('menuDate').textContent=(n===0?'Danas':n===1?'Sutra':week[dt.getDay()])+' · '+format(dt,{day:'numeric',month:'short'})
 const selection=dateKey(dt)+'/'+i+'/'+n
 if($('tabs').dataset.selection!==selection){
 $('tabs').dataset.selection=selection
 $('week').innerHTML=Array.from({length:7},(_,j)=>{const day=at(d,j)
 return '<button class="'+(j===n?'on':'')+'" onclick="browse('+j+','+i+')">'+(j?week[day.getDay()]:'Danas')+'<b>'+day.getDate()+'</b></button>'
 }).join('')
 $('tabs').innerHTML=meals.map((m,j)=>'<button aria-pressed="'+(i===j)+'" class="'+(i===j?'on':'')+'" onclick="browse('+n+','+j+')">'+mealIcons[j]+m+'</button>').join('')
 }
 const slots=slotsFor(dt)
 $('availability').textContent=slots[i]?(periodFor(dt)||state.hours?.[state.place]?'':'oko ')+range(slots[i]):i===2&&packFor(dt)?'Suva večera uz ručak':'Bez termina · opšti plan'
 const data=dayMenu(dt)[i],current=dateKey(dt)+'/'+i+'/'+data
 if(lastMenu===current)return
 lastMenu=current
 $('list').classList.remove('expanded')
 $('list').innerHTML=data.split('|').map((s,j)=>{
  const [dish,extra]=s.replace('+','').split('/')
  return '<div class="dish"><span>'+String(j+1)+'</span><div>'+dish+(extra?'<p>'+extra+'</p>':'')+'</div>'+(s.endsWith('+')?'<em>Posno</em>':'')+'</div>'
 }).join('')
 updateMore()
}
let lastMenu=''
function updateMore(){
 const open=$('list').classList.contains('expanded')
 $('more').hidden=$('list').children.length<=3
 $('more').setAttribute('aria-expanded',open)
 $('more').innerHTML=(open?'Prikaži manje':'Sva jela ('+$('list').children.length+')')+down
}
function expandMenu(){$('list').classList.toggle('expanded');updateMore()}
function toggleWeek(){$('week').hidden=!$('week').hidden;$('dateToggle').setAttribute('aria-expanded',!$('week').hidden)}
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
 const next=schedule(timetable(),d,slotsFor)
 showHours(d,next);showMenu(d,next)
}
function render(){
 theme()
 $('place').innerHTML=pin+'<span>'+(locations[state.place]?.[0]||'Izaberi menzu')+'</span>'+down
 $('mapBtn').innerHTML=pin+'Mapa'
 stamp=dateKey(now());showCard(now());refresh()
}
window.onstorage=e=>{if(e.key===key){state=read();modal.close();$('toast').hidden=true;render();if(state.place==null)choose()}}
setInterval(refresh,15000)
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh()})
render()
if(state.place==null)choose()
