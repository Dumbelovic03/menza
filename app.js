'use strict'
const $=id=>document.getElementById(id)
const meals=['Doručak','Ručak','Večera']
const days=['Pon','Uto','Sre','Čet','Pet','Sub','Ned']
const locations=[
['Agronom','Zemun'],['Đušina','Đušina 5','djusina'],['Farmacija','Voždovac'],['Glumac','Novi Beograd'],
['Karaburma','Mije Kovačevića 7b','karaburma'],['Košutnjak','Blagoja Parovića 156','kosutnjak'],
['Lola','Bulevar kralja Aleksandra 75','kralj-aleksandar-prvi'],['Mika Mitrović','Voždovac'],
['Obilićev venac','Obilićev venac 4','obilicev-venac'],['Patris Lumumba','Ljubice Luković 1','patris-lumumba'],
['Rifat Burdžović','Milana Rakića 77','rifat-burdzovic'],['Studentski grad','Tošin bunar 151','studentski-grad'],
['Voždovac','Vojvode Stepe 320','vozdovac'],['Zemun','Cara Dušana 254','zemun']]
const icon=d=>'<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+d+'"/></svg>'
const pin=icon('M20 10q0 5-8 12Q4 15 4 10a8 8 0 1 1 16 0M15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0')
const down=icon('M6 9l6 6 6-6')
const mealIcons=[icon('M3 9h14v5q0 6-7 6t-7-6zM17 10h2a3 3 0 1 1 0 6h-2M7 3v2m5-2v2'),icon('M2 11h20q-1 9-10 9T2 11M6 7l3-4m2 4 3-4m2 4 3-4'),icon('M21 14A9 9 0 0 1 10 3a9 9 0 1 0 11 11Z')]
$('settings').innerHTML=icon('M3 7h5m4 0h9M3 17h10m4 0h4M12 7a2 2 0 1 1-4 0 2 2 0 1 1 4 0M17 17a2 2 0 1 1-4 0 2 2 0 1 1 4 0')
const key='menza.bg.v1',system=matchMedia('(prefers-color-scheme: dark)')
function read(){return JSON.parse(localStorage.getItem(key))||{theme:0,rate:0,months:{},money:0}}
let state=read(),meal=1,offset=0,undo,timer
const now=()=>new Date(new Date().toLocaleString('en-US',{timeZone:'Europe/Belgrade'}))
const month=d=>d.getFullYear()+'-'+(d.getMonth()+1)
const price=()=>[[56,120,90],[190,450,380]][state.rate]
const rsd=n=>n.toLocaleString('sr-Latn-RS')+' RSD'
const format=(date,options)=>date.toLocaleDateString('sr-Latn-RS',options)
const cap=s=>s.charAt(0).toUpperCase()+s.slice(1)
const modal=$('modal')
function dialog(title,html,close=true){
 modal.innerHTML='<div class="row"><h2 id="heading">'+title+'</h2>'+(close?'<button class="close" aria-label="Zatvori" onclick="modal.close()">'+icon('M5 5l14 14M5 19 19 5')+'</button>':'')+'</div>'+html
 if(!modal.open)modal.showModal()
}
modal.oncancel=e=>{if(state.place==null)e.preventDefault()}
function theme(){document.documentElement.classList.toggle('dark',state.theme===2||(!state.theme&&system.matches))}
system.onchange=theme
function notify(message,revert=false){
 if(modal.open && modal.querySelector('#total')){$('total').textContent=message;return}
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
 dialog('Izaberi menzu','<p>Zapamtićemo izbor na ovom uređaju. Možeš ga promeniti u vrhu stranice.</p><div id="picker">'+locations.map(([name],i)=>'<button onclick="state.place='+i+';save()">'+(name==='Lola'?'Lola · Kralj Aleksandar I':name)+'</button>').join('')+'</div>',state.place!=null)
}
function locationDialog(){
 const [name,address,slug]=locations[state.place]
 dialog(name==='Lola'?'Lola · Kralj Aleksandar I':name,'<p>'+address+'</p><p>Prikazan je zajednički plan SC Beograd. Proveri dostupnost obroka i izmene radnog vremena pre polaska.</p><a target="_blank" rel="noopener" href="https://www.sc.rs/restorani'+(slug?'/studentski-restoran-'+slug:'')+'">Podaci SC Beograd ↗</a><button class="wide" onclick="choose()">Promeni menzu</button>')
}
function options(items,current){return items.map((x,i)=>'<option value="'+i+'" '+(i===current?'selected':'')+'>'+x+'</option>').join('')}
function settingsDialog(){
 dialog('Podešavanja','<label>Tema<select id="theme">'+options(['Prema uređaju','Svetla','Tamna'],state.theme)+'</select></label><label>Cene obroka<select id="tariff">'+options(['Budžetske','Ekonomske'],state.rate)+'</select></label><p>Budžetske cene važe za studente na budžetu, a ekonomske za samofinansirajuće.</p><button class="primary wide" onclick="state.rate=+$(\'tariff\').value;state.theme=+$(\'theme\').value;save()">Sačuvaj</button>')
}
let stamp
function render(){
 theme()
 const today=now(),day=(today.getDay()+6)%7,date=new Date(today)
 stamp=today.toDateString()
 date.setDate(today.getDate()+offset)
 const chosen=day+offset,counts=state.months[month(today)],loc=locations[state.place]
 $('place').innerHTML=pin+(loc?.[0]||'Izaberi menzu')+down
 $('date').textContent=format(date,{weekday:'long',day:'numeric',month:'long'})
 $('title').textContent=!offset?'Danas u menzi':offset===1?'Sutra u menzi':'Jelovnik za '+date.getDate()+'. '+format(date,{month:'long'})
 $('locationInfo').innerHTML=(loc?.[1]||'Beograd')+' ↗'
 $('week').innerHTML=days.map((d,i)=>{
  const dt=new Date(today);dt.setDate(today.getDate()+i-day)
  return '<button aria-pressed="'+(i===chosen)+'" class="'+(day===i?'today ':'')+(chosen===i?'on':'')+'" onclick="offset='+(i-day)+';render()">'+(day===i?'Danas':d)+'<b>'+dt.getDate()+'</b></button>'
 }).join('')
 $('tabs').innerHTML=meals.map((m,i)=>'<button aria-pressed="'+(meal===i)+'" class="'+(meal===i?'on':'')+'" onclick="meal='+i+';render()">'+mealIcons[i]+m+'</button>').join('')
 $('action').innerHTML=offset?'<b>'+rsd(price()[meal])+'</b><button onclick="offset=0;render()">Vrati na danas</button>':
 '<span><b>'+rsd(price()[meal])+'</b>'+(counts?' · Ostalo '+counts[meal]:'')+'</span><button class="primary" onclick="useMeal()">'+(!counts?'Unesi stanje':!counts[meal]?'Dodaj obroke':'Iskoristi obrok')+'</button>'
 $('list').innerHTML=menu[chosen][meal].split('|').map((s,i)=>{
  const [dish,extra]=s.replace('+','').split('/')
  return '<div class="dish"><span>'+String(i+1).padStart(2,'0')+'</span><div>'+dish+(extra?'<p>'+extra+'</p>':'')+'</div>'+(s.endsWith('+')?'<em>Posno</em>':'')+'</div>'
 }).join('')
 $('card').innerHTML='<div class="row"><h2>Moja kartica</h2><button onclick="edit(false)">'+(counts?'Izmeni':'Unesi stanje')+'</button></div><div class="counts">'+meals.map((m,i)=>'<div><b>'+(counts?.[i]??'–')+'</b>'+m+'</div>').join('')+'</div><div class="row"><span>Na kartici</span><b id="credit">'+(state.known?rsd(state.money):'– RSD')+'</b></div><p>'+(counts?'Obroci važe do '+format(new Date(today.getFullYear(),today.getMonth()+1,0),{day:'numeric',month:'numeric',year:'numeric'}):'Ručno stanje se čuva samo na ovom uređaju.')+'</p>'
 $('rate').textContent=state.rate?'Ekonomske':'Budžetske'
 $('prices').innerHTML=meals.map((m,i)=>'<div class="row">'+m+'<b>'+rsd(price()[i])+'</b></div>').join('')
 $('notice').textContent=today.getDate()<21?'Do 20. u mesecu obroci se kupuju po 10, 20 ili 30.':today.getDate()<27?'Obroke možeš kupovati pojedinačno. Od 27. možeš kupiti i za sledeći mesec.':'Možeš kupiti obroke i za sledeći mesec.'
}
function useMeal(){
 if(stamp!==now().toDateString()){offset=0;render();return}
 const c=state.months[month(now())]
 if(!c)return edit(false)
 if(!c[meal])return edit(true)
 c[meal]--;save(meals[meal]+' −1 · Ostalo '+c[meal])
}
function edit(buy){
 const d=now(),months=[d,new Date(d.getFullYear(),d.getMonth()+1,1)]
 const names=months.map(dt=>cap(format(dt,{month:'long',year:'numeric'})))
 dialog(buy?'Kalkulator dopune':'Stanje kartice','<p>'+(buy?'Unesi koliko novih obroka želiš. Evidentiraj ih tek posle kupovine na kiosku ili blagajni.':'Prepiši preostale obroke i novac sa infokioska. Aplikacija nema vezu sa čipom kartice.')+'</p><form id="entry"><label>Mesec<select id="period">'+options(names.slice(0,d.getDate()>=27?2:1),0)+'</select></label><div class="counts">'+meals.map((m,i)=>'<label>'+m+'<input id="n'+i+'" type="number" inputmode="numeric" min="0" required></label>').join('')+'</div><label>'+(buy?'Dodato novca na karticu':'Novac na kartici')+' (RSD)<input id="cash" type="number" min="0" step="0.01" inputmode="decimal" required value="'+(buy?0:state.money)+'"></label><p id="total"></p><button class="primary wide">'+(buy?'Evidentiraj kupovinu':'Sačuvaj stanje')+'</button></form>')
 const period=()=>months[+$('period').value],existing=()=>state.months[month(period())]||[0,0,0]
 const inputs=meals.map((_,i)=>$('n'+i)),values=()=>inputs.map(el=>+el.value)
 const cost=()=>values().reduce((sum,n,i)=>sum+n*price()[i],0)
 const balance=()=>Math.round(((buy?state.money:0)+Number($('cash').value)-cost())*100)/100
 function calculate(){
  if(!buy)return
  const b=balance()
  $('total').textContent='Cena '+rsd(cost())+' · '+(b<0?'Nedostaje '+rsd(-b):'Ostaje '+rsd(b))+(d.getDate()<21||+$('period').value?' · Kupovina po 10, 20 ili 30.':'')
 }
 function populate(){
  inputs.forEach((el,i)=>{el.value=buy?0:existing()[i];el.max=new Date(period().getFullYear(),period().getMonth()+1,0).getDate()})
  calculate()
 }
 populate();$('period').onchange=populate;$('entry').oninput=calculate
 $('entry').onsubmit=e=>{
  e.preventDefault()
  if(stamp!==now().toDateString()){modal.close();render();notify('Datum se promenio. Ponovi unos.');return}
  const next=values().map((n,i)=>n+(buy?existing()[i]:0))
  if(buy){
   if((d.getDate()<21||+$('period').value)&&values().some(n=>n%10))return notify('Izaberi 0, 10, 20 ili 30 po obroku.')
   if(next.some(n=>n>+inputs[0].max))return notify('Proveri broj obroka za taj mesec.')
   if(balance()<0)return notify('Unesi i iznos dopune koji nedostaje.')
   if(!cost()&&!+$('cash').value)return notify('Unesi obroke ili iznos dopune.')
  }
  state.months[month(period())]=next
  state.money=buy?balance():+$('cash').value;state.known=true
  save(buy?'Kupovina evidentirana':'Stanje sačuvano')
 }
}
window.onstorage=e=>{if(e.key===key){state=read();modal.close();$('toast').hidden=true;render();if(state.place==null)choose()}}
setInterval(()=>{if(now().toDateString()!==stamp){offset=0;modal.close();render();if(state.place==null)choose()}},15000)
render()
if(state.place==null)choose()
