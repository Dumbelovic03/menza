// Unesi HTTPS adresu tek nakon postavljanja Worker-a. Bez nje nema zahteva za push.
const pushServer=''
const subscriptionKey='menzza.push.enabled'
function mountPush(selected){
 if(!pushServer)return
 const node=document.createElement('div')
 $('delivery').before(node)
 node.innerHTML='<button class="wide" id="pushToggle"></button><p id="pushHint">Za obaveštenja na telefonu server dobija pretplatu i izbor podsetnika. Stanje na kartici ostaje na uređaju.</p>'
 const button=$('pushToggle')
 const enabled=()=>localStorage.getItem(subscriptionKey)==='yes'
 button.textContent=enabled()?'Isključi push':'Uključi push na telefonu'
 button.onclick=async()=>{
  if(!('serviceWorker' in navigator)||!('PushManager' in window)||!('Notification' in window))return notify('Otvori Menzzu sa početnog ekrana na podržanom uređaju.')
  const ids=selected().map(x=>x.id)
  if(!enabled()&&!ids.length)return notify('Izaberi bar jedan podsetnik.')
  button.disabled=true
  try{
   if(!enabled()&&(await Notification.requestPermission())!=='granted')return notify('Obaveštenja nisu dozvoljena.')
   await navigator.serviceWorker.register('./sw.js')
   const reg=await navigator.serviceWorker.ready
   let sub=await reg.pushManager.getSubscription()
   if(enabled()){
    if(sub){await postChoices(sub,[]);await sub.unsubscribe()}
    localStorage.removeItem(subscriptionKey)
    button.textContent='Uključi push na telefonu'
   }else{
    const res=await fetch(pushServer+'/key')
    if(!res.ok)throw Error()
    const key=await res.text()
    sub??=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:key})
    await postChoices(sub,ids)
    const opt=prefs()
    reminders.forEach(r=>opt[r.id]=ids.includes(r.id))
    localStorage.setItem(remindersKey,JSON.stringify(opt))
    localStorage.setItem(subscriptionKey,'yes')
    renderReminders();button.textContent='Isključi push'
   }
   $('error').textContent=''
  }catch{notify('Promena push obaveštenja nije uspela. Proveri vezu i pokušaj ponovo.')}
  finally{button.disabled=false}
 }
}
async function postChoices(subscription,ids){
 const r=await fetch(pushServer+'/subscription',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({subscription,ids})})
 if(!r.ok)throw Error()
}
async function syncPushChoices(){
 if(!pushServer||localStorage.getItem(subscriptionKey)!=='yes')return
 try{
  const reg=await navigator.serviceWorker.getRegistration('./')
  const sub=await reg?.pushManager.getSubscription()
  if(!sub)throw Error()
  const ids=reminders.filter(r=>prefs()[r.id]).map(r=>r.id)
  await postChoices(sub,ids)
  if(!ids.length){await sub.unsubscribe();localStorage.removeItem(subscriptionKey)}
 }catch{notify('Sačuvano na uređaju. Push nije ažuriran.')}
}
