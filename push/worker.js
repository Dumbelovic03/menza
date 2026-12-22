import {buildPushPayload} from '@block65/webcrypto-web-push'
const messages={
 expiry:'Još tri dana do kraja meseca. Proveri preostale obroke.',
 single:'Od danas možeš kupovati obroke pojedinačno.',
 next:'Od danas možeš kupiti obroke za sledeći mesec.'
}
const validEndpoint=endpoint=>{
 try{
  const u=new URL(endpoint)
  const allowed=['fcm.googleapis.com','updates.push.services.mozilla.com','push.services.mozilla.com','web.push.apple.com']
  return u.protocol==='https:'&&!u.port&&!u.username&&!u.password&&u.pathname.length>1&&
   (allowed.includes(u.hostname)||u.hostname.endsWith('.notify.windows.com')||u.hostname.endsWith('.push.apple.com'))
 }catch{return false}
}
export function due(date){
 const fmt=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Belgrade',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',hourCycle:'h23'})
 const {year,month,day,hour}=Object.fromEntries(fmt.formatToParts(date).map(p=>[p.type,p.value]))
 if(+hour!==9)return
 const last=new Date(Date.UTC(+year,+month,0)).getUTCDate()
 const list=[]
 if(+day===21)list.push('single')
 if(+day===27)list.push('next')
 if(+day===last-3)list.push('expiry')
 if(list.length)return {list,tag:[year,month,day].join('-')}
}
export default {
 async fetch(req,env){
  if(req.headers.get('Origin')!==env.ORIGIN)return new Response(null,{status:403})
  const headers={'Access-Control-Allow-Origin':env.ORIGIN,'Access-Control-Allow-Headers':'Content-Type','Access-Control-Allow-Methods':'GET, POST, OPTIONS','Cache-Control':'no-store','Vary':'Origin'}
  const response=(status=204,body=null)=>new Response(body,{status,headers})
  if(req.method==='OPTIONS')return response()
  const path=new URL(req.url).pathname
  if(path==='/key'&&req.method==='GET')return response(200,env.VAPID_PUBLIC_KEY)
  if(path!=='/subscription'||req.method!=='POST')return response(404)
  if(!req.headers.get('content-type')?.startsWith('application/json')||Number(req.headers.get('content-length')||Infinity)>4096)return response(400)
  const {subscription:s,ids}=await req.json().catch(()=>null)||{}
  if(!Array.isArray(ids)||ids.length>3||!ids.every(id=>Object.hasOwn(messages,id))||!validEndpoint(s?.endpoint)||
    !/^[\w-]{22}$/.test(s?.keys?.auth)||!/^[\w-]{87}$/.test(s?.keys?.p256dh))return response(400)
  if(!ids.length){
   await env.DB.prepare('DELETE FROM subscriptions WHERE endpoint=? AND auth=?').bind(s.endpoint,s.keys.auth).run()
  }else{
   const result=await env.DB.prepare('INSERT INTO subscriptions(endpoint,auth,p256dh,choices) VALUES (?,?,?,?) ON CONFLICT(endpoint) DO UPDATE SET choices=excluded.choices WHERE subscriptions.auth=excluded.auth')
    .bind(s.endpoint,s.keys.auth,s.keys.p256dh,JSON.stringify(ids)).run()
   if(!result.meta.changes)return response(409)
  }
  return response()
 },
 async scheduled(event,env){
  const job=due(new Date(event.scheduledTime))
  if(!job)return
  const vapid={subject:env.VAPID_SUBJECT,publicKey:env.VAPID_PUBLIC_KEY,privateKey:env.VAPID_PRIVATE_KEY}
  let after=0
  for(;;){
   const {results}=await env.DB.prepare('SELECT * FROM subscriptions WHERE id>? AND last_sent<>? ORDER BY id LIMIT 20').bind(after,job.tag).all()
   if(!results.length)break
   after=results.at(-1).id
   for(let k=0;k<results.length;k+=4){
    await Promise.all(results.slice(k,k+4).map(async row=>{
     const body=job.list.filter(id=>JSON.parse(row.choices).includes(id)).map(id=>messages[id]).join(' ')
     if(!body||!validEndpoint(row.endpoint))return
     try{
      const sub={endpoint:row.endpoint,expirationTime:null,keys:{auth:row.auth,p256dh:row.p256dh}}
      const payload=await buildPushPayload({data:JSON.stringify({body,tag:job.tag}),options:{ttl:21600}},sub,vapid)
      const res=await fetch(row.endpoint,{...payload,redirect:'error'})
      await res.body?.cancel()
      if(res.ok)await env.DB.prepare('UPDATE subscriptions SET last_sent=? WHERE id=? AND endpoint=?').bind(job.tag,row.id,row.endpoint).run()
      else if([404,410].includes(res.status))await env.DB.prepare('DELETE FROM subscriptions WHERE id=? AND endpoint=?').bind(row.id,row.endpoint).run()
      else console.warn('Push status',res.status)
     }catch{console.warn('Slanje nije uspelo')}
    }))
   }
  }
 }
}
