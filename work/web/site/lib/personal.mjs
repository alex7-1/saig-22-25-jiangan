// 一台本人确认的电脑，只接受其本机核对过的一部手机签名的画图请求。
import {readFileSync,existsSync} from 'node:fs'
import {join} from 'node:path'
import {DatabaseSync} from 'node:sqlite'
import {createPublicKey,verify} from 'node:crypto'
import express from 'express'
import sharp from 'sharp'
import {production,scope,owner,device,fail} from './context.mjs'
import {modeNames,publicText} from './model.mjs'
import {markPair,validCode} from '../public/ink-format.mjs'
import {digest,deskMark,attest,pictureOK} from './ink-proof.mjs'

const limit=30*86400000
const stateNames=['ready','login','install','limit','access','error','network','image','format','changed','full']
const checkState=value=>stateNames.includes(value)?value:'error'
const running=j=>j&&['queued','drawing'].includes(j.stage)
export function personal(app,{root,clock,shelves}){
 const pinned=production?'/opt/jianganshiguang/studio-public.der':join(root,'studio-public.der')
 let deskKey=null
 if(existsSync(pinned)){
  deskKey=createPublicKey({type:'spki',format:'der',key:readFileSync(pinned)})
  if(deskKey.asymmetricKeyType!=='ed25519')throw Error('wrong pairing identity')
 }
 const db=new DatabaseSync(join(root,'phone-draw.sqlite'))
 db.exec("PRAGMA journal_mode=WAL;PRAGMA secure_delete=ON;PRAGMA busy_timeout=5000;"+
  "CREATE TABLE IF NOT EXISTS paired (slot INTEGER PRIMARY KEY, id TEXT NOT NULL, dev TEXT NOT NULL, shelf TEXT NOT NULL, pub TEXT NOT NULL, until INTEGER NOT NULL);"+
  "CREATE TABLE IF NOT EXISTS demand (id TEXT PRIMARY KEY, pair TEXT NOT NULL, born INTEGER NOT NULL, theme TEXT NOT NULL, style INTEGER NOT NULL, stage TEXT NOT NULL, art TEXT, reason TEXT);"+
  "CREATE INDEX IF NOT EXISTS demandOrder ON demand(born);"+
  "UPDATE demand SET stage='error',reason='network' WHERE stage='queued';")
 const run=(s,...a)=>db.prepare(s).run(...a)
 const one=(s,...a)=>db.prepare(s).get(...a)
 let binding=one('SELECT * FROM paired WHERE slot=1')
 let offer=null,candidate=null,brief=null,lastSeen=0,mode='network',sleeper=null,closed=false,receiving=false,pollId=0
 const nonces=new Map()
 const wake=()=>sleeper?.()
 const active=()=>one("SELECT * FROM demand WHERE stage IN ('queued','drawing') ORDER BY born DESC LIMIT 1")
 function drop(){
  binding=null;offer=candidate=brief=null
  db.exec('BEGIN IMMEDIATE;DELETE FROM paired;DELETE FROM demand;COMMIT;')
  wake()
 }
 function sweep(){
  const now=clock()
  if(binding&&binding.until<=now)drop()
  if(offer&&offer.until<=now)offer=null
  if(candidate&&candidate.until<=now)candidate=null
  if(brief&&now-brief.accepted>65000)brief=null
  for(const [id,until] of nonces)if(until<now)nonces.delete(id)
  run("UPDATE demand SET stage='error',reason='network' WHERE (stage='queued' AND born<?) OR (stage='drawing' AND born<?)",now-65000,now-900000)
  run('DELETE FROM demand WHERE born<?',now-7200000)
 }
 const tid=setInterval(sweep,25000);tid.unref()
 function mine(){return !!(binding&&binding.until>clock()&&binding.dev===device()&&binding.shelf===owner())}
 shelves.onExit(()=>{if(mine())drop()})
 const online=()=>lastSeen>0&&clock()-lastSeen<50000
 function view(j){
  if(!j)return null
  return {id:j.id,stage:j.stage,theme:j.theme,style:j.style,at:j.born,reason:j.reason,
   art:j.stage==='done'?{id:j.art,style:j.style,theme:j.theme,provider:modeNames.art}:undefined}
 }
 function status(){
  if(!mine())return {paired:false}
  const job=one('SELECT * FROM demand WHERE pair=? ORDER BY born DESC,rowid DESC LIMIT 1',binding.id)
  return {paired:true,pair:binding.id,until:binding.until,online:online(),state:online()?mode:'network',now:clock(),job:view(job)}
 }
 function requirePhone(q,r,next){
  if(!q.hasShelfCookie||!q.hasDevice||!mine())fail('请用已配对的手机浏览器。',403)
  next()
 }
 app.get('/api/studio/status',(q,r)=>r.json(status()))
 app.post('/api/studio/join',(q,r)=>{
  if(!q.hasShelfCookie||!q.hasDevice)fail('请在浏览器打开，允许保存书案。',403)
  const {ticket,pub,proof}=q.body||{}
  if(!validCode(ticket)||!deskKey||!online())fail('配对码已失效，请重新扫码。',403)
  const id=digest(ticket)
  if(candidate?.id===id&&candidate.until>clock()&&candidate.dev===device()&&candidate.pub===pub)return r.json({ok:true})
  if(binding||!offer||offer.id!==id||offer.until<=clock()||candidate)fail('配对码已失效，请重新扫码。',403)
  if(!attest(pub,markPair(id,pub),proof))fail('本机验证失败，请在系统浏览器重试。',403)
  candidate={id,pub,dev:device(),shelf:owner(),until:clock()+180000}
  q.rememberDevice(limit+86400000)
  offer=null;wake()
  r.json({ok:true})
 })
 app.post('/api/studio/paired',(q,r)=>{
  const id=q.body?.id
  if(mine()&&id===binding.id)return r.json(status())
  if(candidate&&candidate.until>clock()&&candidate.dev===device()&&candidate.id===id)return r.json({waiting:true})
  fail('配对未完成，请重新扫码。',410)
 })
 app.post('/api/studio/forget',requirePhone,(q,r)=>{
  if(q.body?.confirm!==true||q.body?.id!==binding.id)fail('请先确认解除配对。')
  drop();r.json({ok:true})
 })
 app.post('/api/studio/paint',requirePhone,(q,r)=>{
  const x=q.body,now=clock()
  if(x?.pair!==binding.id||!x?.id||!validCode(x.id))fail('请检查这台手机的配对。',403)
  if(x.space!==shelves.artSpace())fail('书案已切换，请刷新页面。',409)
  const old=one('SELECT * FROM demand WHERE id=? AND pair=?',x.id,binding.id)
  if(old)return r.json(view(old))
  if(!pictureOK(x,binding.pub,now))fail('请确认手机时间和画图内容，再点一次。',403)
  if(!publicText(x.theme,20)||(x.brief&&!publicText(x.brief,1400)))fail('请用不含私人信息的主题与画图要求。')
  if(!online())fail('电脑暂时离线，请检查配对窗口。',503,'network')
  if(mode!=='ready')fail('这台电脑暂时不能画图。',503,mode)
  if(active())fail('上一张还在画，画好后即可再画。',409,'busy')
  shelves.roomForArt()
  run("INSERT INTO demand(id,pair,born,theme,style,stage) VALUES(?,?,?,?,?,'queued')",x.id,x.pair,now,x.theme,x.style)
  const {id,pair,issued,theme,style,proof}=x
  brief={accepted:now,body:{id,pair,issued,theme,style,brief:x.brief,proof}}
  wake();r.json(view(active()))
 })
 // 出站长轮询由电脑发起。签名包含地址、时间、随机数、任务和正文指纹。
 function signed(name){
  return (q,r,next)=>{
   const at=q.get('x-studio-time')||'',nonce=q.get('x-studio-nonce'),job=q.get('x-job')||'',proof=q.get('x-studio-proof')||'',hash=q.get('x-studio-body')
   if(!deskKey||!/^\d{13}$/.test(at)||Math.abs(clock()-Number(at))>120000||
     !validCode(nonce)||!validCode(hash)||nonces.has(nonce)||!/^[a-zA-Z0-9_-]{86}$/.test(proof)||job&&!validCode(job))fail('未授权。',403)
   const stamp=deskMark(name,at,nonce,job,hash)
   if(!verify(null,Buffer.from(stamp),deskKey,Buffer.from(proof,'base64url')))fail('未授权。',403)
   nonces.set(nonce,clock()+250000)
   if(name!=='return'&&(!q.is('application/json')||digest(JSON.stringify(q.body))!==hash))fail('内容未通过校验。',400)
   q.studio={hash,job};next()
  }
 }
 const desk=(name,...fn)=>app.post('/connect/studio/'+name,signed(name),...fn)
 desk('invite',(q,r)=>{
  const {id}=q.body
  if(binding||!validCode(id))fail('请先解除原配对。',409)
  if(candidate&&candidate.until>clock())fail('请先核对申请。',409)
  offer={id,until:clock()+300000}
  lastSeen=clock();r.json({until:offer.until})
 })
 desk('approve',(q,r)=>{
  const {id,pub}=q.body
  if(binding&&id===binding.id&&pub===binding.pub)return r.json({until:binding.until})
  if(binding||!candidate||candidate.id!==id||candidate.pub!==pub||candidate.until<=clock())fail('请重新扫码。',409)
  const until=clock()+limit
  run('INSERT INTO paired VALUES(1,?,?,?,?,?)',id,candidate.dev,candidate.shelf,pub,until)
  binding={...candidate,until};candidate=offer=null;lastSeen=clock();wake();r.json({until})
 })
 desk('cancel',(q,r)=>{
  if(q.body.id===candidate?.id)candidate=null
  if(q.body.id===offer?.id)offer=null
  if(binding&&binding.id===q.body.id)drop()
  wake();r.json({ok:true})
 })
 desk('pause',(q,r)=>{
  ++pollId;lastSeen=0;mode='network';offer=candidate=brief=null
  run("UPDATE demand SET stage='error',reason='network' WHERE stage IN ('drawing','queued')")
  wake();r.json({ok:true})
 })
 desk('heartbeat',(q,r)=>{
  const j=active()
  const current=!!binding&&binding.until>clock()&&!!j&&binding.id===q.body.pair&&j.id===q.body.id
  if(current){
   if(j.stage==='queued'){
    run("UPDATE demand SET stage='drawing' WHERE id=?",j.id)
    brief=null
   }
   lastSeen=clock();mode=checkState(q.body.state)
  }
  r.json({current})
 })
 function information(id){
  const pair=binding?.id||'',pending=candidate&&candidate.until>clock()?{id:candidate.id,pub:candidate.pub,until:candidate.until}:null
  const info={pair,pending,until:binding?.until||0}
  if(!pair||id!==pair||!brief||mode!=='ready')return info
  const j=active()
  if(j&&j.stage==='queued'&&j.id===brief.body.id&&clock()-j.born<65000){
   // 收到电脑的首次确认，才算已交付。连接中断允许重送同一请求。
   info.job=brief.body
  }
  return info
 }
 desk('poll',async(q,r)=>{
  const seq=++pollId
  mode=checkState(q.body.state)
  lastSeen=clock()
  if(sleeper)wake()
  const id=q.body.pair||''
  if(!q.body.quick&&!brief&&(binding?.id||'')===id&&(candidate?.id||'')===(q.body.candidate||'')){
   await new Promise(resolve=>{
    const timer=setTimeout(done,15000)
    function done(){clearTimeout(timer);if(sleeper===done)sleeper=null;r.off('close',done);resolve()}
    sleeper=done;r.on('close',done)
   })
  }
  if(r.destroyed||closed)return
  if(seq!==pollId)return r.json({pair:binding?.id||''})
  lastSeen=clock();r.json(information(id))
 })
 desk('return',express.raw({type:'application/octet-stream',limit:'16mb',inflate:false}),async(q,r)=>{
  const raw=Buffer.isBuffer(q.body)
  const j=one('SELECT * FROM demand WHERE id=?',q.studio.job)
  if(!binding||!j||binding.id!==j.pair||binding.until<=clock())fail('本次创作已结束。',409)
  if(digest(raw?q.body:JSON.stringify(q.body||{}))!==q.studio.hash)fail('画稿未通过校验。',400)
  if(j.stage==='done'||j.stage==='error')return r.json({ok:true})
  if((j.stage!=='drawing'&&(raw||j.stage!=='queued'))||receiving)fail('本次创作已结束。',409)
  receiving=true;lastSeen=clock()
  const error=reason=>run("UPDATE demand SET stage='error',reason=? WHERE id=?",reason,j.id)
  try{
   if(!raw){
    if(brief?.body?.id===j.id)brief=null
    const reason=checkState(q.body?.reason)
    error(reason==='ready'?'error':reason)
    if(['limit','access','install','login','changed'].includes(reason))mode=reason
   }else{
    try{
     const input=sharp(q.body,{limitInputPixels:16000000,failOn:'warning'})
     const m=await input.metadata()
     if(!['png','jpeg','webp'].includes(m.format)||!m.width||!m.height||Math.min(m.width,m.height)<750||Math.max(m.width,m.height)>5400||m.pages>1||m.delay?.length)throw Error('not a picture')
     await input.rotate().resize(256,256,{fit:'inside'}).png().toBuffer()
    }catch{error('image');return r.json({ok:true})}
    if(closed||!binding||binding.id!==j.pair||binding.until<=clock()||active()?.id!==j.id)fail('本次创作已结束。',409)
    const b=binding
    try{
     const art=scope.run({owner:b.shelf,device:b.dev,viewer:b.shelf},()=>{
      shelves.roomForArt()
      return shelves.store.importArt(j.theme,j.style,q.body,modeNames.art)
     })
     run("UPDATE demand SET stage='done',art=? WHERE id=?",art,j.id)
    }catch(e){error(e.http===409||e.http===507?'full':'error')}
   }
   r.json({ok:true})
  }finally{receiving=false}
 })
 return {status,close(){closed=true;clearInterval(tid);wake();db.close()}}
}
