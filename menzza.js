'use strict'
const $=id=>document.getElementById(id)
const icon=d=>'<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+d+'"/></svg>'
const pin=icon('M20 10q0 5-8 12Q4 15 4 10a8 8 0 1 1 16 0M15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0')
const down=icon('M6 9l6 6 6-6')
const mealIcons=[icon('M3 9h14v5q0 6-7 6t-7-6zM17 10h2a3 3 0 1 1 0 6h-2M7 3v2m5-2v2'),icon('M2 11h20q-1 9-10 9T2 11M6 7l3-4m2 4 3-4m2 4 3-4'),icon('M21 14A9 9 0 0 1 10 3a9 9 0 1 0 11 11Z')]
$('settings').innerHTML=icon('M3 7h5m4 0h9M3 17h10m4 0h4M12 7a2 2 0 1 1-4 0 2 2 0 1 1 4 0M17 17a2 2 0 1 1-4 0 2 2 0 1 1 4 0')
const key='menza.bg.v1',system=matchMedia('(prefers-color-scheme: dark)')
function read(){return JSON.parse(localStorage.getItem(key))||{theme:0,rate:0,months:{},money:0}}
let state=read(),manual=null,undo,timer,stamp
const now=()=>new Date(new Date().toLocaleString('en-US',{timeZone:'Europe/Belgrade'}))
const month=d=>d.getFullYear()+'-'+(d.getMonth()+1)

const rsd=n=>n.toLocaleString('sr-Latn-RS')+' RSD'
const format=(date,options)=>date.toLocaleDateString('sr-Latn-RS',options)
const cap=s=>s.charAt(0).toUpperCase()+s.slice(1)
const modal=$('modal')
function dialog(title,html,close=true){
 modal.innerHTML='<div class="row"><h2 id="heading">'+title+'</h2>'+(close?'<button class="close" aria-label="Zatvori" onclick="modal.close()">'+icon('M5 5l14 14M5 19 19 5')+'</button>':'')+'</div>'+html+'<p role="alert" id="error"></p>'
 if(!modal.open)modal.showModal()
}
modal.oncancel=e=>{if(state.place==null)e.preventDefault()}
function theme(){document.documentElement.classList.toggle('dark',state.theme===2||(!state.theme&&system.matches))}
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
}
function restore(){state=undo;save();notify('Promena je poništena.')}
function choose(){
 dialog('Izaberi menzu','<p>Zapamtićemo izbor na ovom uređaju. Možeš ga promeniti u vrhu stranice.</p><div id="picker">'+locations.map(([name],i)=>'<button onclick="pick('+i+')">'+(name==='Lola'?'Lola · Kralj Aleksandar I':name)+'</button>').join('')+'</div>',state.place!=null)
}
function pick(id){state.place=id;manual=null;save()}
function settingsDialog(){
 dialog('Tema','<label>Izgled aplikacije<select id="theme">'+['Prema uređaju','Svetla','Tamna'].map((x,i)=>'<option value="'+i+'" '+(i===state.theme?'selected':'')+'>'+x+'</option>').join('')+'</select></label><button class="primary wide" id="apply">Sačuvaj</button>')
 $('apply').onclick=()=>{state.theme=+$('theme').value;save()}
}
function edit(){
 const d=now(),dates=[d]
 if(d.getDate()>=27)dates.push(new Date(d.getFullYear(),d.getMonth()+1,1))
 dialog('Izmeni stanje','<p>Unesi koliko ti je ostalo na kartici. Podaci se čuvaju u ovom pregledaču.</p><form id="entry"><label>Mesec<select id="period">'+dates.map((dt,i)=>'<option value="'+i+'">'+cap(format(dt,{month:'long',year:'numeric'}))+'</option>').join('')+'</select></label><div class="counts">'+meals.map((m,i)=>'<label>'+m+'<input id="n'+i+'" type="number" inputmode="numeric" min="0" required></label>').join('')+'</div><label>Novac na kartici (RSD)<input id="cash" type="number" min="0" max="9999999" step="0.01" inputmode="decimal" required value="'+state.money+'"></label><button class="primary wide">Sačuvaj stanje</button></form>')
 const selected=()=>dates[+$('period').value]
 const inputs=meals.map((_,i)=>$('n'+i))
 function populate(){
  const dt=selected(),c=state.months[month(dt)]
  inputs.forEach((el,i)=>{el.value=c?.[i]??0;el.max=lastDay(dt)})
 }
 populate();$('period').onchange=populate
 $('entry').onsubmit=e=>{
  e.preventDefault()
  if(month(d)!==month(now())){modal.close();render();return}
  state.months[month(selected())]=inputs.map(el=>+el.value)
  state.money=+$('cash').value;state.known=true
  save('Stanje sačuvano')
 }
}
const lastDay=d=>new Date(d.getFullYear(),d.getMonth()+1,0).getDate()
const dateKey=d=>month(d)+'-'+d.getDate()
function useMeal(i){
 const d=now(),c=state.months[month(d)]
 if(stamp!==dateKey(d)){render();return}
 if(!c)return edit()
 if(!c[i])return
 c[i]--
 if(state.used?.day!==stamp)state.used={day:stamp,items:[0,0,0]}
 state.used.items[i]++
 save(meals[i]+' −1 · Ostalo '+c[i])
}
const timetable=()=>state.hours?.[state.place]||regular(state.place)
const range=s=>s?time(s[0])+'–'+time(s[1]):'Nema podele'
function editHours(){
 const id=state.place,[name,, , ,phone]=locations[id]
 const slots=timetable()
 dialog(name+' · Satnica','<p>Početni termini su okvirni. Proveri ih u menzi pa ih prilagodi na ovom uređaju.'+(phone?' <a href="tel:'+phone+'">Pozovi '+phone+'</a>':'')+'</p><form id="hoursForm">'+['Ponedeljak – petak','Subota','Nedelja'].map((day,j)=>'<h3>'+day+'</h3>'+meals.map((m,i)=>{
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
 const custom=state.hours?.[state.place]
 $('address').textContent=address+' ↗'
 $('badge').textContent=custom?'Moja satnica':'Okvirna satnica'
 $('headline').textContent=!next?'Nema termina':(next.active?'U toku · ':next.n===0?'Sledi · ':next.n===1?'Sutra · ':week[next.date.getDay()]+' · ')+meals[next.i].toLowerCase()
 $('sub').textContent=!next?name:next.active?'Još '+(next.slot[1]-next.minutes)+' min · do '+time(next.slot[1]):'Počinje u '+time(next.slot[0])
 $('schedule').innerHTML=timetable()[dayType(d)].map((s,i)=>'<div class="row '+(next?.i===i&&!next.n?'current':'')+'"><span>'+mealIcons[i]+meals[i]+'</span><b>'+(!s&&i===2&&dayType(d)&&timetable()[dayType(d)][1]?'Paket uz ručak':range(s))+'</b></div>').join('')
}
function showCard(d){
 const counts=state.months[month(d)],left=lastDay(d)-d.getDate()+1
 const used=state.used?.day===stamp?state.used.items:[0,0,0]
 $('counters').innerHTML=meals.map((m,i)=>'<div>'+mealIcons[i]+m+'<b>'+(counts?.[i]??'–')+'</b><button aria-label="Skini jedan obrok · '+m+'" '+(counts?.[i]?'':'disabled')+' onclick="useMeal('+i+')">−1</button></div>').join('')
 $('cashLeft').textContent=state.known?rsd(state.money):'– RSD'
 $('edit').textContent=counts?'Izmeni stanje':'Unesi stanje'
 $('plan').innerHTML=counts?'<div class="row"><h2>Do kraja meseca</h2><b>'+left+(left===1?' dan':' dana')+'</b></div><p>Za po jedan obrok dnevno, uključujući danas. Već skinuti današnji obroci su uračunati.</p>'+counts.map((c,i)=>{
  const delta=c-left+(used[i]?1:0)
  return '<div class="row forecast"><span>'+meals[i]+'</span><b>'+(delta===0?'Tačno dovoljno':delta>0?'Višak '+delta:'Nedostaje '+(-delta))+'</b></div>'
 }).join(''):'<h2>Pametna potrošnja</h2><p>Unesi stanje kartice da vidiš koliko će ti obroka nedostajati ili ostati do kraja meseca.</p>'
}
function showMenu(d,next){
 if(!manual)manual=null
 const {n,i}=manual||next||{n:0,i:1}
 const dt=at(d,n)
 $('menuTitle').textContent='Jelovnik · '+meals[i].toLowerCase()
 $('menuDate').textContent=(n===0?'Danas':n===1?'Sutra':week[dt.getDay()])+' · '+format(dt,{day:'numeric',month:'short'})
 $('week').innerHTML=Array.from({length:7},(_,j)=>{const day=at(d,j)
 return '<button class="'+(j===n?'on':'')+'" onclick="browse('+j+','+i+')">'+(j?week[day.getDay()]:'Danas')+'<b>'+day.getDate()+'</b></button>'
 }).join('')
 $('tabs').innerHTML=meals.map((m,j)=>'<button class="'+(i===j?'on':'')+'" onclick="browse('+n+','+j+')">'+m+'</button>').join('')
 const slots=timetable()[dayType(dt)]
 $('availability').textContent=slots[i]?range(slots[i]):i===2&&dayType(dt)&&slots[1]?'Suva večera uz ručak':'Nema termina u izabranoj menzi. Prikazan je opšti plan.'
 $('list').innerHTML=menu[(dt.getDay()+6)%7][i].split('|').map((s,j)=>{
  const [dish,extra]=s.replace('+','').split('/')
  return '<div class="dish"><span>'+String(j+1).padStart(2,'0')+'</span><div>'+dish+(extra?'<p>'+extra+'</p>':'')+'</div>'+(s.endsWith('+')?'<em>Posno</em>':'')+'</div>'
 }).join('')
}
function browse(n,i){manual={n,i};showMenu(now())}
$('food').ontoggle=()=>{if(!$('food').open){manual=null;refresh()}}
function refresh(){
 const d=now()
 if(stamp!==dateKey(d)){manual=null;stamp=dateKey(d);showCard(d)}
 if(state.place==null)return
 const next=schedule(timetable(),d)
 showHours(d,next);showMenu(d,next)
}
function render(){
 theme()
 $('place').innerHTML=pin+(locations[state.place]?.[0]||'Izaberi menzu')+down
 $('mapBtn').innerHTML=pin+'Mapa'
 stamp=dateKey(now());showCard(now());refresh()
}
window.onstorage=e=>{if(e.key===key){state=read();modal.close();$('toast').hidden=true;render();if(state.place==null)choose()}}
setInterval(refresh,15000)
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh()})
render()
if(state.place==null)choose()
