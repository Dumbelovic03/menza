import worker,{due} from './worker.js'
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
const sql=new DatabaseSync(':memory:')
const env={ORIGIN:'https://menzza.pages.dev',DB:{prepare(q){
 const stmt=sql.prepare(q)
 let args=[]
 return {bind(...a){args=a;return this},first(){return stmt.get(...args)},all(){return {results:stmt.all(...args)}},run(){return {meta:stmt.run(...args)}}}
}}}
const key=async(w)=> (await w.fetch(new Request('https://example.org/key',{headers:{Origin:env.ORIGIN}}),env)).text()
const pub=await key(worker)
assert.equal(pub.length,87)
assert.equal(await key((await import('./worker.js?restart')).default),pub)
const subscription={endpoint:'https://fcm.googleapis.com/fcm/send/test',keys:{auth:Buffer.alloc(16,1).toString('base64url'),p256dh:pub}}
const save=ids=>worker.fetch(new Request('https://example.org/subscription',{method:'POST',headers:{Origin:env.ORIGIN,'content-type':'application/json','content-length':'500'},body:JSON.stringify({subscription,ids})}),env)
assert.equal((await save(['next','expiry','single'])).status,204)
let sent=0
global.fetch=async(url,payload)=>{assert(payload.body);sent++;return new Response(null,{status:201})}
for(const scheduledTime of [Date.UTC(2027,0,21,8),Date.UTC(2027,0,21,8),Date.UTC(2027,3,27,7),Date.UTC(2028,1,26,8)])await worker.scheduled({scheduledTime},env)
assert.equal(sent,3)
assert.equal(due(new Date(Date.UTC(2027,3,27,7))).list.length,2)
assert.equal((await save([])).status,204)
assert.equal(sql.prepare('SELECT COUNT(*) n FROM subscriptions').get().n,0)
console.log('OK')
