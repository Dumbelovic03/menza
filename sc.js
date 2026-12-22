// Ručno provereni sadržaj SC i aktuelna upozorenja iz zvaničnog javnog API-ja.
let feed,online=false,notice,newsOK=false,pending=false
const dayISO=d=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')
const validDate=s=>typeof s==='string'&&/^\d{4}-\d\d-\d\d$/.test(s)&&Number.isFinite(Date.parse(s))
const safeLink=s=>typeof s==='string'&&/^https:\/\/(www\.sc\.rs|sc-api\.lav-djuric\.me)\//.test(s)
const triple=x=>Array.isArray(x)&&x.length===3
function validFeed(f){
 return validDate(f?.checked)&&Array.isArray(f.menus)&&f.menus.length>0&&f.menus.every(m=>
  validDate(m.from)&&safeLink(m.url)&&Array.isArray(m.days)&&m.days.length===7&&m.days.every(d=>triple(d)&&d.every(v=>typeof v==='string'&&v.trim()&&!/[<>]/.test(v))))&&
  Array.isArray(f.periods)&&f.periods.every(p=>validDate(p.from)&&validDate(p.to)&&p.to>=p.from&&safeLink(p.url)&&
  Array.isArray(p.ids)&&p.ids.every(n=>Number.isInteger(n)&&n>=0&&n<14)&&Array.isArray(p.weekdays)&&p.weekdays.every(n=>Number.isInteger(n)&&n>=0&&n<7)&&
  triple(p.slots)&&p.slots.every(s=>s===null||Array.isArray(s)&&s.length===2&&s.every(Number.isInteger)&&s[0]>=0&&s[1]<=1440&&s[0]<s[1]))
}
const periodFor=d=>feed?.periods.findLast(p=>p.ids.includes(state.place)&&p.from<=dayISO(d)&&p.to>=dayISO(d)&&p.weekdays.includes(d.getDay()))
const slotsFor=d=>periodFor(d)?.slots||timetable()[dayType(d)]
const packFor=d=>periodFor(d)?periodFor(d).pack===true:dayType(d)>0&&!!slotsFor(d)[1]&&![0,2,3].includes(state.place)
function dayMenu(dt){
 const m=feed?.menus.filter(x=>x.from<=dayISO(dt)).sort((a,b)=>b.from.localeCompare(a.from))[0]
 const pdf=$('pdf')
 pdf.href=m?.url||'https://www.sc.rs/restorani'
 pdf.textContent=m?'Otvori PDF ↗':'Proveri na sajtu SC ↗'
 $('menuSource').textContent=m?'Plan od '+m.from.split('-').reverse().join('.')+'.':'Rezervni plan od 11.06.2026.'
 return (m?.days||menu)[(dt.getDay()+6)%7]
}
function sources(d,next){
 const p=periodFor(d),n=periodFor(next?.date||d)
 const local=state.hours?.[state.place]
 $('badge').textContent=n?'Objava SC':local?'Moja satnica':'Okvirna satnica'
 $('verification').textContent=p?'Termini prema objavi SC.':local?'Koristiš svoje termine.':'Procena · SC nije potvrdio ove termine.'
 $('sourceLink').href=p?.url||n?.url||'https://www.sc.rs/restorani'
 $('syncState').textContent=(feed?'Provera rasporeda i jelovnika • '+feed.checked.split('-').reverse().join('.')+'.':'Učitani su rezervni podaci.')+(!online?' Bez nove provere.':'')+(!newsOK?' Obaveštenja nisu učitana.':'')
 $('note').hidden=!notice
 if(notice){
  $('note').textContent='SC · '+notice.title+' ↗'
  $('note').href='https://www.sc.rs/obavestenja/'+notice.slug
 }
}
async function jsonFrom(url){
 const res=await fetch(url,{cache:'no-store',credentials:'omit',signal:AbortSignal.timeout(12000)})
 if(!res.ok)throw Error(res.status)
 return res.json()
}
async function syncSC(){
 if(pending)return
 pending=true
 const btn=$('sync')
 btn.disabled=true;btn.textContent='Proveravam…'
 await Promise.allSettled([
  (async()=>{
   online=false
   const f=await jsonFrom('./sc.json')
   if(!validFeed(f)||feed&&feed.checked>f.checked)return
   feed=f;online=true;refresh()
   localStorage.setItem('menzza.sc',JSON.stringify(f))
  })(),
  (async()=>{
   newsOK=false
   const result=await jsonFrom('https://sc-api.lav-djuric.me/api/notifications?sort=publishedAt:desc&pagination%5BpageSize%5D=30')
   notice=result.data.map(r=>r.attributes).find(a=>/ресторан|исхран|оброк|менз|restoran|ishran|obrok/i.test(a.title)&&/^[a-z0-9-]+$/.test(a.slug)&&Date.now()-Date.parse(a.publishedAt)<30*86400000)
   newsOK=true
  })()
 ])
 pending=false;btn.disabled=false;btn.textContent='Osveži'
 refresh()
}
try{
 const cached=JSON.parse(localStorage.getItem('menzza.sc'))
 if(validFeed(cached))feed=cached
}catch{}
window.addEventListener('online',syncSC)
window.addEventListener('pageshow',syncSC)
document.addEventListener('visibilitychange',()=>{if(!document.hidden)syncSC()})
setInterval(()=>{if(!document.hidden)syncSC()},30*60*1000)
