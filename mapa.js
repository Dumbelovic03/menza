let map,markers,position,userMarker,mapCityKey
let stopFix=()=>{}

const coords=(id,cityKey=mapCityKey)=>cityLocations(cityKey)[id].slice(2,4)
function directions(id,cityKey=mapCityKey){
 return 'https://www.google.com/maps/dir/?api=1&destination='+coords(id,cityKey).join(',')
}
function distance(a,b){
 const rad=Math.PI/180
 const h=Math.sin((a[0]-b[0])*rad/2)**2+Math.cos(a[0]*rad)*Math.cos(b[0]*rad)*Math.sin((a[1]-b[1])*rad/2)**2
 return 12742*Math.asin(Math.sqrt(h))
}

function cleanupMap(){
 stopFix()
 map?.remove()
 map=null
 markers=null
 userMarker=null
 position=null
 modal.onclose=null
}
window.cleanupMap=cleanupMap

function showMap(locate=true,cityOverride=null,onboardOpts=null){
 cleanupMap()
 mapCityKey=CITIES[cityOverride]?cityOverride:currentCityKey()
 const initial=state.place==null
 const isWizard=!!onboardOpts
 const citySwitch='<div class="city-switch" role="tablist" aria-label="Grad">'+
  Object.entries(CITIES).map(([k,c])=>
   '<button type="button" role="tab" aria-selected="'+(k===mapCityKey)+'" class="'+(k===mapCityKey?'on':'')+'" onclick="switchMapCity(\''+k+'\')">'+c.name+'</button>'
  ).join('')+
 '</div>'
 const bodyHtml=
  (isWizard?onboardOpts.headerHtml:'')+
  citySwitch+
  '<div class="map-top"><button class="locate" id="near" onclick="nearest()">Pronađi najbližu menzu</button><p id="geo"></p></div>'+
  '<div id="map"></div>'+
  '<div id="info"></div>'+
  '<div id="places"></div>'
 dialog(
  isWizard?onboardOpts.title:(initial?'Izaberi menzu':'Menze i mapa'),
  isWizard?'<div id="nfcOnboard" class="nfc-onboard is-map-step">'+bodyHtml+'</div>':bodyHtml,
  !initial&&!isWizard,
 )
 mountMap(locate)
}

function switchMapCity(cityKey){
 if(!CITIES[cityKey]||cityKey===mapCityKey)return
 stopFix()
 map?.remove();map=null;markers=null;userMarker=null
 mapCityKey=cityKey
 modal.querySelectorAll('.city-switch button').forEach((b,i)=>{
  const k=Object.keys(CITIES)[i]
  b.classList.toggle('on',k===cityKey)
  b.setAttribute('aria-selected',String(k===cityKey))
 })
 const mapEl=$('map')
 if(mapEl)mapEl.innerHTML=''
 $('info').innerHTML=''
 mountMap(false)
 if(position)applyNearestForCity()
}

function mountMap(locate){
 const locs=cityLocations(mapCityKey)
 const box=$('map')
 if(window.L&&box){
  map=L.map(box,{scrollWheelZoom:false}).fitBounds(locs.map((_,id)=>coords(id,mapCityKey)),{padding:[24,24],maxZoom:15})
  box.setAttribute('aria-busy','true')
  const tiles=L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'})
  const ready=()=>box.removeAttribute('aria-busy')
  const fallback=setTimeout(ready,10000)
  tiles.once('load',()=>{clearTimeout(fallback);ready()}).addTo(map)
  markers=locs.map(([name],id)=>L.marker(coords(id,mapCityKey),{title:name,icon:L.divIcon({className:'marker',html:String(id+1),iconSize:[28,28]})}).addTo(map).on('click',()=>mapInfo(id,true)))
 }else if(box){
  box.outerHTML='<p>Mapa nije učitana. Izaberi menzu sa liste ispod.</p>'
 }
 modal.onclose=()=>{
  cleanupMap()
 }
 mapList()
 if(state.place!=null && mapCityKey===currentCityKey() && locs[state.place])mapInfo(state.place)
 if(locate)nearest()
}

function mapList(){
 const locs=cityLocations(mapCityKey)
 const items=locs.map(([name,address],id)=>({name,address,id,km:position?distance(position,coords(id,mapCityKey)):0}))
 if(position)items.sort((a,b)=>a.km-b.km)
 $('places').innerHTML=items.map(({name,id,km})=>{
  const selected=mapCityKey===currentCityKey()&&state.place===id
  const dist=position?'<small>'+km.toFixed(1).replace('.',',')+' km</small>':''
  return '<div class="place-item'+(selected?' is-selected':'')+'">'+
   '<button type="button" class="place-focus" onclick="mapInfo('+id+',true)"><span>'+(id+1)+'. '+name+'</span>'+dist+'</button>'+
   '<button type="button" class="place-pick'+(selected?' on':'')+'" onclick="pick('+id+',\''+mapCityKey+'\')">'+(selected?'Aktivna ✓':'Izaberi')+'</button>'+
  '</div>'
 }).join('')
}

function mapInfo(id,pan=false){
 const locs=cityLocations(mapCityKey)
 if(!locs[id])return
 const [name,address]=locs[id]
 if(map&&markers){
  markers.forEach((m,i)=>m.getElement()?.classList.toggle('selected',i===id))
  if(pan)map.setView(coords(id,mapCityKey),15)
 }
 const isCurrent=mapCityKey===currentCityKey()&&state.place===id
 $('info').innerHTML=
  '<div class="map-info-head"><div><h3>'+name+'</h3><p>'+address+'</p></div>'+
  '<a class="nav-link" target="_blank" rel="noopener" href="'+directions(id,mapCityKey)+'">Navigacija ↗</a></div>'+
  '<button type="button" class="primary wide" onclick="pick('+id+',\''+mapCityKey+'\')">'+(isCurrent?'Zadrži ovu menzu':'Izaberi '+name)+'</button>'
 if(pan){modal.scrollTop=0}
}

function applyNearestForCity(){
 const node=$('geo')
 if(!position||!node)return
 const locs=cityLocations(mapCityKey)
 const sorted=locs.map((_,id)=>({id,km:distance(position,coords(id,mapCityKey))})).sort((a,b)=>a.km-b.km)
 const [{id,km},second]=sorted
 const ambiguous=second&&(second.km-km)*1000<=80
 if(map){
  userMarker?.remove()
  userMarker=L.layerGroup([
   L.circleMarker(position,{radius:6,fillOpacity:1,color:'#2677dc'}),
  ]).addTo(map)
  if(km<35){
   map.fitBounds([position,coords(id,mapCityKey),...(ambiguous?[coords(second.id,mapCityKey)]:[])],{padding:[32,32],maxZoom:16})
  }
 }
 mapInfo(id)
 mapList()
 node.textContent=(ambiguous?'Najbliže: '+locs[id][0]+' i '+locs[second.id][0]:'Najbliža menza ('+CITIES[mapCityKey].name+'): '+locs[id][0])+' · oko '+km.toFixed(2).replace('.',',')+' km'
}

function nearest(){
 stopFix()
 const node=$('geo'),btn=$('near')
 if(!node||!btn)return
 position=null;userMarker?.remove();userMarker=null;mapList()
 if(!navigator.geolocation||!window.isSecureContext){
  node.textContent='Lokacija nije dostupna. Izaberi menzu na mapi ili sa liste.'
  return
 }
 let best,watch,timeout,done=false
 btn.innerHTML='<img class="loading-bowl" src="bowl.svg?v=3" alt="">Lociram najbližu menzu…'
 btn.disabled=true
 node.textContent=''
 stopFix=()=>{
  if(done)return
  done=true;clearTimeout(timeout)
  if(watch!=null)navigator.geolocation.clearWatch(watch)
  btn.disabled=false
  btn.textContent='Osveži moju lokaciju'
 }
 function finish(error){
  if(done)return
  stopFix()
  if(!modal.open||!node.isConnected)return
  if(!best||best.coords.accuracy>1500){
   node.textContent=error?.code===1?'Dozvoli lokaciju za automatski pronalazak ili izaberi menzu ispod.':'Lokacija nije dovoljno precizna — izaberi menzu sa mape ili liste.'
   return
  }
  const {latitude,longitude}=best.coords
  position=[latitude,longitude]
  applyNearestForCity()
 }
 timeout=setTimeout(finish,14000)
 watch=navigator.geolocation.watchPosition(p=>{
  if(done||Date.now()-p.timestamp>30000||!Number.isFinite(p.coords.accuracy))return
  if(!best||p.coords.accuracy<best.coords.accuracy)best=p
  if(best.coords.accuracy<=35)finish()
 },finish,{enableHighAccuracy:true,maximumAge:0,timeout:13000})
}
