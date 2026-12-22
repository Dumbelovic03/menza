'use strict'
// Datumi su po lokalnom vremenu u Beogradu. Ni jedan podsetnik ne menja stanje kartice.
const reminders=[
 {id:'expiry',title:'Istek obroka',when:'3 dana pre kraja meseca',day:d=>lastDay(d)-3,by:-4,
 message:'Iskoristi preostale obroke do kraja meseca. Ne prenose se u sledeći mesec.'},
 {id:'single',title:'Pojedinačna kupovina',when:'21. u mesecu',day:()=>21,by:21,
 message:'Od danas možeš kupovati obroke pojedinačno.'},
 {id:'next',title:'Obroci za sledeći mesec',when:'27. u mesecu',day:()=>27,by:27,
 message:'Od danas možeš kupiti obroke za sledeći mesec.'}
]
const remindersKey='menzza.reminders.v1'
const prefs=()=>JSON.parse(localStorage.getItem(remindersKey)||'{}')
function dueReminders(d,counts,options){
 return reminders.filter(r=>{
  if(!options[r.id]||options.seen?.[r.id]===month(d))return false
  if(r.id==='expiry')return d.getDate()>=r.day(d)&&(!counts||counts.some(n=>n>0))
  return d.getDate()===r.day(d)
 })
}
function expiryText(d,counts){
 if(!counts)return reminders[0].message
 return counts.map((v,i)=>v?meals[i]+' × '+v:'').filter(Boolean).join(' · ')+'. '+(d.getDate()===lastDay(d)?'Danas je poslednji dan.':'Važe do '+lastDay(d)+'. u mesecu.')
}
function renderReminders(){
 const d=now(),counts=state.months[month(d)],active=dueReminders(d,counts,prefs())
 $('bell').classList.toggle('unread',active.length>0)
 $('bell').setAttribute('aria-label','Podsetnici'+(active.length?', novih '+active.length:''))
 $('alerts').hidden=!active.length
 $('alerts').innerHTML=active.map(r=>'<div class="alert"><div><b>'+r.title+'</b><p>'+(r.id==='expiry'?expiryText(d,counts):r.message)+'</p></div><button aria-label="Sakrij · '+r.title+'" onclick="dismissReminder(\''+r.id+'\')">×</button></div>').join('')
}
function dismissReminder(id){
 const opt=prefs()
 opt.seen??={}
 opt.seen[id]=month(now())
 localStorage.setItem(remindersKey,JSON.stringify(opt));renderReminders()
}
function reminderDialog(){
 const opt=prefs()
 dialog('Podsetnici','<p>Izaberi šta želiš da vidiš u Menzzi.</p>'+reminders.map(r=>'<label class="reminder"><span><b>'+r.title+'</b><small>'+r.when+'</small></span><input type="checkbox" role="switch" id="r-'+r.id+'" '+(opt[r.id]?'checked':'')+'></label>').join('')+
 '<button id="confirmReminders" class="wide primary">Sačuvaj</button><section id="delivery"></section>')
 const selected=()=>reminders.filter(r=>$('r-'+r.id).checked)
 const update=()=>{
  $('delivery').innerHTML='<button id="calendar" class="wide" '+(!selected().length?'disabled':'')+'>Dodaj u kalendar</button><p>Za upozorenja dok je Menzza zatvorena uvezi izabrane događaje u kalendar. Ponavljaju se mesečno u 09:00. Kalendar ne zna stanje kartice. Izmene i brisanje unetih događaja radiš u kalendaru.</p>'
  $('calendar').onclick=()=>downloadReminders(selected())
 }
 reminders.forEach(r=>$('r-'+r.id).onchange=update)
 $('confirmReminders').onclick=()=>{
  for(const r of reminders){
   const on=$('r-'+r.id).checked
   if(on&&!opt[r.id]&&opt.seen)delete opt.seen[r.id]
   opt[r.id]=on
  }
  localStorage.setItem(remindersKey,JSON.stringify(opt))
  modal.close();renderReminders();notify('Podsetnici su sačuvani');syncPushChoices()
 }
 update();mountPush(selected)
}
function firstDate(r,d){
 const start=new Date(d.getFullYear(),d.getMonth(),1)
 if(d.getDate()>r.day(d)||(d.getDate()===r.day(d)&&d.getHours()>=9))start.setMonth(start.getMonth()+1)
 start.setDate(r.day(start))
 return dayISO(start).replaceAll('-','')
}
function calendarFile(items,d){
 const stampUTC=new Date().toISOString().replace(/[-:]/g,'').slice(0,15)+'Z'
 const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Menzza//Beograd//SR','CALSCALE:GREGORIAN',
 'BEGIN:VTIMEZONE','TZID:Europe/Belgrade','BEGIN:DAYLIGHT','DTSTART:19960331T020000','TZOFFSETFROM:+0100','TZOFFSETTO:+0200','RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU','END:DAYLIGHT','BEGIN:STANDARD','DTSTART:19961027T030000','TZOFFSETFROM:+0200','TZOFFSETTO:+0100','RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU','END:STANDARD','END:VTIMEZONE']
 for(const r of items){
  const date=firstDate(r,d),title='Menzza · '+r.title
  lines.push('BEGIN:VEVENT','UID:menzza-'+r.id+'@dumbelovic03.github.io','DTSTAMP:'+stampUTC,
  'DTSTART;TZID=Europe/Belgrade:'+date+'T090000','DURATION:PT5M','RRULE:FREQ=MONTHLY;BYMONTHDAY='+r.by,
  'SUMMARY:'+title,'DESCRIPTION:'+r.message,'URL:https://dumbelovic03.github.io/menza/','TRANSP:TRANSPARENT',
  'BEGIN:VALARM','TRIGGER:PT0S','ACTION:DISPLAY','DESCRIPTION:'+title,'END:VALARM','END:VEVENT')
 }
 lines.push('END:VCALENDAR')
 return lines.map(line=>{
  let out='',n=0
  for(const char of line){
   const size=new TextEncoder().encode(char).length
   if(n+size>75){out+='\r\n ';n=1}
   n+=size;out+=char
  }
  return out
 }).join('\r\n')+'\r\n'
}
function downloadReminders(items){
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob([calendarFile(items,now())],{type:'text/calendar;charset=utf-8'}))
 a.download='Menzza.ics';document.body.append(a);a.click();a.remove()
 setTimeout(()=>URL.revokeObjectURL(a.href),60000)
}
window.addEventListener('storage',e=>{if(e.key===remindersKey)renderReminders()})
