self.addEventListener('push',e=>{
 const {body,tag}=e.data.json()
 e.waitUntil(self.registration.showNotification('Menzza',{body,tag,icon:'./bowl.svg'}))
})
self.addEventListener('notificationclick',e=>{
 e.notification.close()
 e.waitUntil((async()=>{
  const url=self.registration.scope
  const client=(await self.clients.matchAll({type:'window',includeUncontrolled:true})).find(c=>c.url.startsWith(url))
  return client?client.focus():self.clients.openWindow(url)
 })())
})
