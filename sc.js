const MENUS_CACHE_KEY='menzza.menus.v2'
const MENUS_CHECKED_KEY='menzza.menus.checkedAt'
const REMOTE_MENUS_URL='https://dumbelovic03.github.io/menza/menus.json'
const MENU_SYNC_INTERVAL_MS=24*60*60*1000

const periodFor=()=>null
const slotsFor=d=>timetable()[dayType(d)]
const packFor=d=>dayType(d)>0&&!!slotsFor(d)[1]&&currentCity().hasWeekendPack(state.place)

const isoDay=d=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')

function validDayTriple(t){
 return Array.isArray(t)&&t.length===3&&t.every(v=>typeof v==='string'&&v.trim()&&!/[<>]/.test(v))
}

function validMenusPayload(data){
 if(!data||typeof data!=='object'||!data.cities||typeof data.cities!=='object')return false
 for(const c of Object.values(data.cities)){
  if(!c||typeof c!=='object')return false
  if(c.days&&(!Array.isArray(c.days)||c.days.length!==7||!c.days.every(validDayTriple)))return false
  if(c.byDate&&(typeof c.byDate!=='object'||!Object.values(c.byDate).every(validDayTriple)))return false
 }
 return true
}

let dynamicMenus=null
try{
 const cached=JSON.parse(localStorage.getItem(MENUS_CACHE_KEY))
 if(validMenusPayload(cached))dynamicMenus=cached
}catch{}

function dayMenu(dt){
 const ck=currentCityKey()
 const wd=(dt.getDay()+6)%7
 const cityData=dynamicMenus?.cities?.[ck]
 if(cityData&&!cityData.useBundled){
  const exact=cityData.byDate?.[isoDay(dt)]
  if(validDayTriple(exact))return exact
  if(cityData.days&&validDayTriple(cityData.days[wd]))return cityData.days[wd]
 }
 return (MENUS_BY_CITY[ck]||menu)[wd]
}

async function fetchMenusJson(url){
 const ctrl=typeof AbortController!=='undefined'?new AbortController():null
 const tid=ctrl?setTimeout(()=>ctrl.abort(),10000):null
 try{
  const res=await fetch(url,{cache:'no-cache',credentials:'omit',signal:ctrl?.signal})
  if(!res.ok)throw Error(res.status)
  const data=await res.json()
  if(!validMenusPayload(data))throw Error('invalid')
  return data
 }finally{
  if(tid)clearTimeout(tid)
 }
}

async function seedAndQuietSyncMenus(){
 // 1) Always check bundled local menus.json first so fresh installs & offline APK upgrades pick up newer bundled menus
 try{
  const localData=await fetchMenusJson('./menus.json')
  if(!dynamicMenus||(localData.updated||'')>(dynamicMenus.updated||'')){
   dynamicMenus=localData
   try{localStorage.setItem(MENUS_CACHE_KEY,JSON.stringify(localData))}catch{}
   if(typeof lastMenu!=='undefined')lastMenu=''
   if(typeof refresh==='function')refresh()
  }
 }catch{}

 // 2) Quietly check remote GitHub Pages menus.json at most once every 24h (no spinner, no UI noise)
 const lastCheck=Number(localStorage.getItem(MENUS_CHECKED_KEY)||0)
 if(Date.now()-lastCheck<MENU_SYNC_INTERVAL_MS)return
 try{localStorage.setItem(MENUS_CHECKED_KEY,String(Date.now()))}catch{}
 try{
  const remote=await fetchMenusJson(REMOTE_MENUS_URL)
  if(!dynamicMenus||(remote.updated||'')>=(dynamicMenus.updated||'')){
   dynamicMenus=remote
   try{localStorage.setItem(MENUS_CACHE_KEY,JSON.stringify(remote))}catch{}
   if(typeof lastMenu!=='undefined')lastMenu=''
   if(typeof refresh==='function')refresh()
  }
 }catch{
  // Offline or unreachable: keep bundled/cached menus silently.
 }
}

setTimeout(seedAndQuietSyncMenus,300)
