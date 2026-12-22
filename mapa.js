const coords=id=>locations[id].slice(2,4)
function directions(id){
 return 'https://www.google.com/maps/dir/?api=1&destination='+coords(id).join(',')
}
function distance(a,b){
 const rad=Math.PI/180
 const h=Math.sin((a[0]-b[0])*rad/2)**2+Math.cos(a[0]*rad)*Math.cos(b[0]*rad)*Math.sin((a[1]-b[1])*rad/2)**2
 return 12742*Math.asin(Math.sqrt(h))
}
let map,markers,position,userMarker
let stopFix=()=>{}
function showMap(locate=false){
 position=null
 userMarker=null
 const initial=state.place==null
 dialog('Mapa menzi','<button class="locate" id="near" onclick="nearest()">Gde mi je najbliža menza?</button><p id="geo"></p><div id="info"></div><div id="map"></div><div id="places"></div>')
 const box=$('map')
 if(window.L){
  map=L.map(box,{scrollWheelZoom:false}).fitBounds(locations.map((_,id)=>coords(id)),{padding:[18,18]})
  box.setAttribute('aria-busy','true')
  const tiles=L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'})
  const ready=()=>box.removeAttribute('aria-busy')
  const fallback=setTimeout(ready,10000)
  tiles.once('load',()=>{clearTimeout(fallback);ready()}).addTo(map)
  markers=locations.map(([name],id)=>L.marker(coords(id),{title:name,icon:L.divIcon({className:'marker',html:String(id+1),iconSize:[28,28]})}).addTo(map).on('click',()=>mapInfo(id)))

 }else box.outerHTML='<p>Mapa nije učitana. Izaberi menzu ispod za navigaciju.</p>'
 modal.onclose=()=>{
  stopFix();map?.remove();map=null;position=null;modal.onclose=null
  if(initial&&state.place==null)choose()
 }
 mapList()
 if(locate)nearest()
 else if(!initial)mapInfo(state.place)
}
function mapList(){
 const items=locations.map(([name],id)=>({name,id,km:position?distance(position,coords(id)):0}))
 $('places').innerHTML=items.sort((a,b)=>a.km-b.km).map(({name,id,km})=>'<button class="row wide" onclick="mapInfo('+id+',true)"><span>'+(id+1)+'. '+name+'</span>'+(position?km.toFixed(1)+' km':'↗')+'</button>').join('')
}
function mapInfo(id,pan=false){
 if(!position){stopFix();$("geo").textContent=""}
 const [name,address]=locations[id]
 if(map){
  markers.forEach((m,i)=>m.getElement().classList.toggle('selected',i===id))
  if(pan)map.setView(coords(id),15)
 }
 $('info').innerHTML='<h2>'+name+'</h2><p>'+address+'</p><div class="row"><a target="_blank" rel="noopener" href="'+directions(id)+'">Navigacija ↗</a><button class="primary" onclick="pick('+id+')">'+(state.place===id?'Nazad na pregled':'Izaberi menzu')+'</button></div>'
 if(pan){stopFix();modal.scrollTop=0}
}
function nearest(){
 stopFix()
 const node=$('geo'),btn=$('near')
 position=null;userMarker?.remove();userMarker=null;mapList()
 $('info').replaceChildren()
 markers?.forEach(m=>m.getElement()?.classList.remove('selected'))
 if(!navigator.geolocation||!window.isSecureContext){
  node.textContent='Lokacija nije dostupna. Izaberi menzu na mapi ili sa liste.'
  return
 }
 let best,watch,timeout,done=false
 btn.innerHTML='<img class="loading-bowl" src="bowl.svg?v=3" alt="">Tražim lokaciju…';btn.disabled=true
 node.textContent=''
 stopFix=()=>{
  if(done)return
  done=true;clearTimeout(timeout)
  if(watch!=null)navigator.geolocation.clearWatch(watch)
  btn.disabled=false;btn.textContent='Ponovo pronađi najbližu menzu'
 }
 function finish(error){
  if(done)return
  stopFix()
  if(!modal.open||!node.isConnected)return
  if(!best||best.coords.accuracy>1500){
   node.textContent=error?.code===1?'Lokacija nije dostupna. Izaberi menzu sa liste.':'Lokacija nije dovoljno precizna. Pokušaj ponovo napolju ili izaberi menzu sa liste.'
   return
  }
  const {latitude,longitude,accuracy}=best.coords
  position=[latitude,longitude]
  const sorted=locations.map((_,id)=>({id,km:distance(position,coords(id))})).sort((a,b)=>a.km-b.km)
  const [{id,km},second]=sorted
  const ambiguous=(second.km-km)*1000<=2*accuracy+50
  if(map){
   userMarker=L.layerGroup([L.circle(position,{radius:accuracy,weight:1}),L.circleMarker(position,{radius:6,fillOpacity:1,color:'#2677dc'})]).addTo(map)
   map.fitBounds([position,coords(id),...(ambiguous?[coords(second.id)]:[])],{padding:[32,32],maxZoom:16})
  }
  mapInfo(id);mapList();modal.scrollTop=0
  node.textContent=(ambiguous?'Moguće najbliže menze su '+locations[id][0]+' i '+locations[second.id][0]+'.':'Najbliža je '+locations[id][0]+'.')+' Oko '+km.toFixed(2).replace('.',',')+' km do '+locations[id][0]+' vazdušnom linijom. Preciznost ±'+Math.ceil(accuracy)+' m. Proveri satnicu pre polaska.'
 }
 timeout=setTimeout(finish,16000)
 watch=navigator.geolocation.watchPosition(p=>{
  if(done||Date.now()-p.timestamp>30000||!Number.isFinite(p.coords.accuracy))return
  if(!best||p.coords.accuracy<best.coords.accuracy)best=p
  if(best.coords.accuracy<=35)finish()
 },finish,{enableHighAccuracy:true,maximumAge:0,timeout:15000})
}
