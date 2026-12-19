import path from 'node:path'
import {mkdirSync,statfsSync} from 'node:fs'
import {createHash,randomBytes,createHmac,timingSafeEqual} from 'node:crypto'
import {DatabaseSync} from 'node:sqlite'
import {eventsDB} from './activities.mjs'
import {records} from './records.mjs'
import {scope,owner,production,cookie,fail} from './context.mjs'
const digest=t=>createHash('sha256').update(t).digest('hex')
const ink=()=>randomBytes(32).toString('base64url')
const keyName=production?'__Host-JiangAn':'JADevelopment'
const pairingName=production?'__Host-JAClient':'JAClientDevelopment'
const settings={httpOnly:true,sameSite:'lax',secure:production,path:'/',maxAge:180*86400000}
const hex=/^[a-f0-9]{64}$/
export function library(app,root,clock){
 mkdirSync(root,{recursive:true,mode:0o700})
 const db=new DatabaseSync(path.join(root,'catalog.sqlite'))
 db.exec(`PRAGMA journal_mode=WAL; PRAGMA secure_delete=ON; PRAGMA busy_timeout=5000;
 CREATE TABLE IF NOT EXISTS secret(id INTEGER PRIMARY KEY,seed TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS shelf(id TEXT PRIMARY KEY,active INTEGER,last INTEGER);
 CREATE TABLE IF NOT EXISTS board(id TEXT PRIMARY KEY,owner TEXT NOT NULL,enabled INTEGER,until INTEGER);
 CREATE INDEX IF NOT EXISTS duty ON board(until);
 CREATE TABLE IF NOT EXISTS recovery(owner TEXT PRIMARY KEY,hash TEXT NOT NULL UNIQUE);
 CREATE INDEX IF NOT EXISTS byOwner ON board(owner);`)
 const run=(s,...a)=>db.prepare(s).run(...a)
 const one=(s,...a)=>db.prepare(s).get(...a)
 run('INSERT OR IGNORE INTO secret VALUES(1,?)',ink())
 const seed=one('SELECT seed FROM secret').seed
 const sign=t=>createHmac('sha256',seed).update(t).digest('base64url')
 function browser(q,r,renew=false){
  const raw=cookie(q,keyName)||'',t=raw.slice(0,43)
  if(/^[a-zA-Z0-9_-]{43}\.[a-zA-Z0-9_-]{43}$/.test(raw)&&timingSafeEqual(Buffer.from(raw.slice(44)),Buffer.from(sign(t)))){
   q.hasShelfCookie=true
   if(renew)r.cookie(keyName,raw,settings)
   return Buffer.from(t,'base64url').toString('hex')
  }
  const browserId=ink()
  r.cookie(keyName,browserId+'.'+sign(browserId),settings)
  return Buffer.from(browserId,'base64url').toString('hex')
 }
 const open=new Map()
 const exits=new Set()
 const exitDevice=()=>{for(const fn of exits)fn()}
 const available=()=>{
  const free=statfsSync(root)
  if(free.bavail*free.bsize<1536*1024*1024)fail('暂时无法保存，请稍后再试。',507)
 }
 function release(id){
  const v=open.get(id)
  if(!v)return
  v.store.close();open.delete(id)
 }
 function has(id){return open.has(id)||!!one('SELECT 1 FROM shelf WHERE id=?',id)}
 function retrieve(id){
  if(!hex.test(id))fail('请重新打开工作台。',403)
  let v=open.get(id)
  if(!v){
   if(!has(id)){
    available()
    if(one('SELECT count(*) n FROM shelf').n>=10000)fail('暂时不能新建，请稍后再试。',507)
   }
   const folder=path.join(root,'shelves',id)
   const store=records(folder)
   store.db.exec('PRAGMA cache_size=-512;PRAGMA max_page_count=16384;PRAGMA wal_autocheckpoint=32')
   const events=eventsDB(store.db,clock)
   v={store,events,last:0,stamp:clock()}
   run('INSERT OR IGNORE INTO shelf VALUES(?,?,?)',id,clock(),clock())
   open.set(id,v)
   if(open.size>18)release(open.keys().next().value)
  }
  v.last=clock()
  if(v.last-v.stamp>60000){v.stamp=v.last;run('UPDATE shelf SET last=? WHERE id=?',clock(),id)}
  return v
 }
 const lazy=kind=>new Proxy({}, {get:(_,key)=>(...args)=>retrieve(owner())[kind][key](...args)})
 const store=lazy('store'),events=lazy('events')
 const board=(key,id=owner())=>one('SELECT * FROM board WHERE id=? AND owner=?',key,id)
 function note(e,shared){
  const until=Math.min(e.closed||e.end,e.end)+7*86400000
  run('INSERT INTO board VALUES(?,?,?,?) ON CONFLICT(id) DO UPDATE SET enabled=excluded.enabled,until=excluded.until WHERE board.owner=excluded.owner',e.id,owner(),+(shared??board(e.id)?.enabled??0),until)
 }
 function forget(key){run('DELETE FROM board WHERE owner=? AND id=?',owner(),key)}
 function show(key){const v=board(key);return !!v?.enabled&&v.until>clock()}
 app.use((q,r,next)=>{
  if(q.path==='/'||q.path==='/index.html'){browser(q,r,true);return next()}
  if(!/^\/(?:api|join|e)(?:\/|$)/i.test(q.path))return next()
  const mine=browser(q,r,q.path==='/api/status')
  const match=/^\/(join|e)\/([a-f0-9-]{36})(?:\/|$)/i.exec(q.path)
  let id=mine
  if(match){
   const found=one('SELECT * FROM board WHERE id=?',match[2])
   if(!found||found.owner!==mine&&(!found.enabled||found.until<=clock())){
    if(match[1]==='e')return r.status(404).sendFile(path.resolve(import.meta.dirname,'../public/closed.html'))
    fail('本场报名页未开放或已关闭。',404)
   }
   id=found.owner
  }else if(/^\/(join|e)\//i.test(q.path))fail('没有找到本场活动。',404)
  if(q.path==='/api/desk'&&!has(id))return r.json({works:[],arts:[],credits:[],events:[]})
  if(q.path.startsWith('/api/events/')&&!has(id))fail('未找到活动。',404)
  let device=cookie(q,pairingName)||''
  q.hasDevice=/^[a-zA-Z0-9_-]{43}$/.test(device)
  q.rememberDevice=maxAge=>r.cookie(pairingName,device,{...settings,maxAge})
  if(!/^[a-zA-Z0-9_-]{43}$/.test(device)){
   device=ink()
   if(q.path==='/api/status'||q.path==='/api/connect/pair')r.cookie(pairingName,device,{...settings,maxAge:86400000})
  }
  scope.run({owner:id,viewer:mine,device:sign('device-'+mine+'-'+device)},()=>{
   if(q.method==='POST'&&/^\/api\/(events|print\/save|credits|paint)/.test(q.path)){
    available()
    if(has(id)){
     const {db}=retrieve(id).store
     const counts=db.prepare('SELECT (SELECT count(*) FROM events) e,(SELECT count(*) FROM works) w,(SELECT count(*) FROM credit) c,(SELECT sum(length(bytes)) FROM paints) b').get()
     const full=(q.path==='/api/events'&&counts.e>=120)||(q.path==='/api/print/save'&&!q.body?.id&&counts.w>=300)||(q.path==='/api/credits'&&counts.c>=6000)||(q.path==='/api/paint'&&counts.b>48*1024*1024)
     if(full)fail('作品架已满，请先整理旧记录。',409)
    }
   }
   if((match||/^\/api\/(events|desk)/.test(q.path))&&has(id))retrieve(id).events.tick()
   next()
  })
 })
 app.post('/api/desk/key',(q,r)=>{
  if(!q.body?.confirm)fail('请确认保管取回码。')
  if(!has(owner()))fail('书案还是空的，请先保存作品。')
  const code=randomBytes(15).toString('hex').toUpperCase()
  run('INSERT INTO recovery VALUES(?,?) ON CONFLICT(owner) DO UPDATE SET hash=excluded.hash',owner(),digest(code))
  r.json({code:code.match(/.{5}/g).join('-')})
 })
 app.post('/api/desk/restore',(q,r)=>{
  const code=String(q.body?.code||'').trim().toUpperCase().replace(/[\s-]/g,'')
  if(!/^[A-F0-9]{30}$/.test(code))fail('请核对取回码。')
  const row=one('SELECT owner FROM recovery WHERE hash=?',digest(code))
  if(!row||!hex.test(row.owner)||!has(row.owner))fail('取回码无效，或已换新。',403)
  const t=Buffer.from(row.owner,'hex').toString('base64url')
  if(row.owner!==owner())exitDevice()
  r.cookie(keyName,t+'.'+sign(t),settings)
  r.json({ok:true})
 })
 app.post('/api/desk/leave',(q,r)=>{
  if(!q.body?.confirm)fail('请确认退出书案。')
  exitDevice()
  r.clearCookie(pairingName,{httpOnly:true,sameSite:'lax',secure:production,path:'/'})
  r.clearCookie(keyName,{httpOnly:true,sameSite:'lax',secure:production,path:'/'})
  r.json({ok:true})
 })
 function duty(){
  try{
   for(const [k,v] of open)if(v.last+60000<clock())release(k)
   for(const v of db.prepare('SELECT DISTINCT owner FROM board WHERE until>0 AND until<=? LIMIT 20').all(clock())){
    retrieve(v.owner).events.tick()
    run('UPDATE board SET enabled=0,until=0 WHERE owner=? AND until<=?',v.owner,clock())
   }
   for(const v of db.prepare('SELECT DISTINCT owner FROM board WHERE until>? AND until<?').all(clock()+7*86400000,clock()+9*86400000)){
    retrieve(v.owner).events.tick()
   }
  }catch{console.error('活动提醒更新失败。')}
 }
 const timer=setInterval(duty,30000);timer.unref();duty()
 const artSpace=()=>sign('art-space-'+owner()).slice(0,22)
 function roomForArt(){
  available()
  if(!has(owner()))return
  const {db}=retrieve(owner()).store
  const v=db.prepare('SELECT count(*) n,coalesce(sum(length(bytes)),0) size FROM paints').get()
  if(v.n>=150||v.size>45*1024*1024)fail('请在书案整理旧画稿，为新图留出空间。',409,'full')
 }
 return {store,events,show,note,forget,artSpace,roomForArt,onExit(fn){exits.add(fn)},has:()=>has(owner()),close(){clearInterval(timer);for(const k of open.keys())release(k);db.close()}}
}
