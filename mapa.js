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
function showMap(){
 dialog('Mapa menzi','<div id="map"></div><div id="info"></div><button class="wide" id="near" onclick="nearest()">Pronađi najbližu menzu</button><p id="geo">Udaljenost se računa vazdušnom linijom. Lokacija se ne čuva.</p><div id="places"></div>')
 const box=$('map')
 if(window.L){
  map=L.map(box,{scrollWheelZoom:false}).fitBounds(locations.map((_,id)=>coords(id)),{padding:[18,18]})
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'}).addTo(map)
  markers=locations.map(([name],id)=>L.marker(coords(id),{title:name,icon:L.divIcon({className:'marker',html:String(id+1),iconSize:[28,28]})}).addTo(map).on('click',()=>mapInfo(id)))
  modal.onclose=()=>{map?.remove();map=null;modal.onclose=null}
 }else box.outerHTML='<p>Mapa nije učitana. Izaberi menzu ispod za navigaciju.</p>'
 mapList()
 mapInfo(state.place)
}
function mapList(){
 const items=locations.map(([name],id)=>({name,id,km:position?distance(position,coords(id)):0}))
 $('places').innerHTML=items.sort((a,b)=>a.km-b.km).map(({name,id,km})=>'<button class="row wide" onclick="mapInfo('+id+',true)"><span>'+(id+1)+'. '+name+'</span>'+(position?km.toFixed(1)+' km':'↗')+'</button>').join('')
}
function mapInfo(id,pan=false){
 const [name,address]=locations[id]
 if(map){
  markers.forEach((m,i)=>m.getElement().classList.toggle('selected',i===id))
  if(pan)map.setView(coords(id),15)
 }
 $('info').innerHTML='<h2>'+name+'</h2><p>'+address+'</p><div class="row"><a target="_blank" rel="noopener" href="'+directions(id)+'">Navigacija ↗</a><button class="primary" onclick="pick('+id+')">'+(state.place===id?'Nazad na pregled':'Izaberi menzu')+'</button></div>'
 if(pan)modal.scrollTop=0
}
function nearest(){
 const node=$('geo')
 const fail=()=>node.textContent='Lokacija nije dostupna. Proveri dozvolu ili izaberi menzu sa liste.'
 if(!navigator.geolocation)return fail()
 node.textContent='Tražim lokaciju…'
 navigator.geolocation.getCurrentPosition(({coords:c})=>{
  if(!node.isConnected||!modal.open)return
  position=[c.latitude,c.longitude]
  const id=locations.map((_,i)=>i).sort((i,j)=>distance(position,coords(i))-distance(position,coords(j)))[0]
  if(map){
   userMarker?.remove()
   userMarker=L.circleMarker(position,{radius:7,fillOpacity:1,color:'#2677dc'}).addTo(map)
   map.fitBounds([position,coords(id)],{padding:[40,40],maxZoom:16})
  }
  mapInfo(id);mapList();modal.scrollTop=0
  node.textContent='Najbliža je '+locations[id][0]+' · '+distance(position,coords(id)).toFixed(1)+' km vazdušnom linijom.'
 },fail,{timeout:10000})
}
