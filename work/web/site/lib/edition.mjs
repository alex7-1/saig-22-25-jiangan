// 公众点画在服务器上的书案内完成。给电脑的出站响应只有服务端随机单号和本地画册的两个序号。
import {existsSync,readFileSync} from 'node:fs'
import {join} from 'node:path'
import {DatabaseSync} from 'node:sqlite'
import {createPublicKey,randomBytes,verify} from 'node:crypto'
import express from 'express'
import sharp from 'sharp'
import {production,scope,owner,device,fail} from './context.mjs'
import {publicText} from './model.mjs'
import {deskMark,digest,pictureOK} from './ink-proof.mjs'
import {validCode} from '../public/ink-format.mjs'
import {validPick,pick,sourceOf} from '../public/prints.mjs'
import {albums,available} from '../public/albums.mjs'
import {overprint} from './overprint.mjs'
import {invitations,invitationReason} from './invitations.mjs'
const fresh=()=>randomBytes(32).toString('base64url')
const jobLife=2*3600000
export function openStudio(app,{root,clock,shelves}){
 const pinned=production?'/opt/jianganshiguang/studio-public.der':join(root,'studio-public.der')
 const key=existsSync(pinned)?createPublicKey({type:'spki',format:'der',key:readFileSync(pinned)}):null
 if(key&&key.asymmetricKeyType!=='ed25519')throw Error('wrong studio identity')
 const db=new DatabaseSync(join(root,'editions.sqlite'))
 db.exec(`PRAGMA journal_mode=WAL;PRAGMA secure_delete=ON;PRAGMA busy_timeout=5000;
  CREATE TABLE IF NOT EXISTS jobs(ticket TEXT PRIMARY KEY,id TEXT NOT NULL,shelf TEXT NOT NULL,born INTEGER NOT NULL,
    plate INTEGER NOT NULL,season INTEGER NOT NULL,theme TEXT NOT NULL,stage TEXT NOT NULL,beat INTEGER NOT NULL,
    live INTEGER NOT NULL,art TEXT,reason TEXT,custom INTEGER NOT NULL DEFAULT 0,UNIQUE(shelf,id));
  CREATE INDEX IF NOT EXISTS byShelf ON jobs(shelf,born);
  CREATE INDEX IF NOT EXISTS byTime ON jobs(born);
  CREATE INDEX IF NOT EXISTS byStage ON jobs(stage);
  CREATE UNIQUE INDEX IF NOT EXISTS oneTurn ON jobs(live) WHERE live=1 AND stage IN ('queued','drawing');
  UPDATE jobs SET stage='print',live=0 WHERE stage='printing';
  UPDATE jobs SET stage='error',reason='network' WHERE custom=1 AND stage IN ('queued','drawing');`)
 const run=(s,...a)=>db.prepare(s).run(...a)
 const one=(s,...a)=>db.prepare(s).get(...a)
 const active=()=>one("SELECT * FROM jobs WHERE stage IN ('queued','drawing') AND live=1 LIMIT 1")
 const recent=()=>one("SELECT * FROM jobs WHERE shelf=? ORDER BY born DESC,rowid DESC LIMIT 1",owner())
 const current=()=>one("SELECT * FROM jobs WHERE shelf=? AND stage NOT IN ('done','error') LIMIT 1",owner())
 const lookup=id=>one("SELECT * FROM jobs WHERE id=? AND shelf=?",id,owner())
 const find=t=>one("SELECT * FROM jobs WHERE ticket=?",t)
 const nonces=new Map()
 // 旧版已核验过的本人手机继续能额外写创作意向。不向任何新浏览器签发这个权限。
 const previous=join(root,'phone-draw.sqlite')
 const legacy=existsSync(previous)?new DatabaseSync(previous):null
 const handset=()=>legacy?.prepare('SELECT * FROM paired WHERE slot=1 AND until>?').get(clock())
 const mine=()=>{const p=handset();return p&&p.shelf===owner()&&p.dev===device()?p:null}
 const notes=new Map()
 function retire(){
  const p=handset()
  if(!p)return
  for(const [t,n] of notes)if(n.pair===p.id){markError(t,'network');notes.delete(t)}
  legacy.prepare('DELETE FROM paired WHERE slot=1 AND id=?').run(p.id)
 }
 shelves.onExit(()=>{if(mine())retire()})
 let seen=0,available=false,closed=false,sleep=null,serial=0,processing=false,receiving=false,canInvite=false,studioState='network'
 // 邀请文字的开关：新版画室用 Claude 拟邀请，单独上报；旧版画室不报，仍跟绘图同开同关（D-032）。
 let wordsOpen=false,wordsState='network'
 const awake=()=>sleep?.()
 const connected=()=>!!key&&seen>0&&clock()-seen<46000
 const invitation=invitations(app,{clock,shelves,wake:awake,ready:()=>
  !connected()||!canInvite?'network':active()||receiving?'busy':wordsOpen?'ready':wordsState})
 const live=()=>connected()&&available&&!receiving&&!active()&&!invitation.active()
 const view=j=>{
  if(!j)return null
  const p=pick(j.plate,j.season)
  return {id:j.id,stage:j.stage,theme:j.theme,style:p.style,plate:j.plate,season:j.season,at:j.born,live:!!j.live,reason:j.reason||'',
   art:j.stage==='done'?{id:j.art,style:p.style,theme:j.theme,provider:sourceOf(p,!!j.live)}:undefined}
 }
 const status=(id='')=>{
  const p=mine(),fresh=live()
  return {open:true,fresh,job:view(id?lookup(id):current()||(p&&recent())),
   ...p?{paired:true,pair:p.id,until:p.until,now:clock(),online:true,state:fresh?'ready':'limit'}:{}}
 }
 function fallback(t){
  if(closed)return
  if(notes.delete(t)||find(t)?.custom){markError(t,'limit');return}
  run("UPDATE jobs SET stage='print',live=0,beat=? WHERE ticket=? AND stage IN ('queued','drawing')",clock(),t)
  void pump()
 }
 function sweep(){
  if(closed)return
  invitation.sweep()
  const time=clock()
  for(const [n,end] of nonces)if(end<=time)nonces.delete(n)
  for(const [t,n] of notes)if(n.pair!==handset()?.id){markError(t,'network');notes.delete(t)}
  const lost=active()
  if(lost&&(lost.stage==='queued'&&time-lost.born>=40000||lost.stage==='drawing'&&(time-lost.born>=900000||time-lost.beat>=115000))&&!receiving){
   available=false;fallback(lost.ticket)
  }
  run("DELETE FROM jobs WHERE born<? AND stage IN ('done','error')",time-jobLife)
  void pump()
 }
 function markError(t,reason){
  if(!closed)run("UPDATE jobs SET stage='error',reason=? WHERE ticket=? AND stage NOT IN ('done','error')",reason,t)
 }
 function save(j,bytes){
  if(closed)return
  const p=pick(j.plate,j.season)
  try{
   const art=scope.run({owner:j.shelf,viewer:j.shelf},()=>{
    shelves.roomForArt()
    return shelves.store.importArt(j.theme,p.style,bytes,sourceOf(p,!!j.live))
   })
   run("UPDATE jobs SET stage='done',art=? WHERE ticket=?",art,j.ticket)
  }catch(e){markError(j.ticket,e.http===409||e.http===507?'full':'error')}
 }
 async function pump(){
  if(closed||processing)return
  const j=one("SELECT * FROM jobs WHERE stage='print' ORDER BY born LIMIT 1")
  if(!j)return
  processing=true
  run("UPDATE jobs SET stage='printing' WHERE ticket=?",j.ticket)
  try{
   const bytes=await overprint({plate:j.plate,season:j.season,id:j.ticket})
   save(j,bytes)
  }catch{markError(j.ticket,'error')}
  finally{processing=false;setImmediate(pump)}
 }
 const timer=setInterval(sweep,8000);timer.unref();sweep()
 app.get('/api/studio/status',(q,r)=>{
  if('id' in q.query&&!validCode(q.query.id))fail('请检查画稿编号。')
  r.json(status(q.query.id))
 })
 app.post('/api/studio/forget',(q,r)=>{
  const p=mine()
  if(!p||q.body?.id!==p.id||q.body?.confirm!==true)fail('请在原浏览器确认。',403)
  retire();r.json({ok:true})
 })
 app.post('/api/studio/paint',(q,r)=>{
  if(!q.hasShelfCookie)fail('请允许浏览器保存当前书案，再试一次。',403)
  let b=q.body||{}
  const now=clock()
  if(b.proof&&validCode(b.pair)){
   const index=available.findIndex(k=>b.theme===albums[k][0])
   b={theme:b.theme,space:b.space,id:b.id,plate:Math.max(index,0)*3+b.style,season:0,fast:false,auth:b}
  }
  const auth=b.auth
  if(Object.hasOwn(b,'auth')){
   const link=mine()
   if(!link||!auth||b.fast||auth.id!==b.id||auth.pair!==link.id||auth.theme!==b.theme||auth.style!==b.plate%3||
       !pictureOK(auth,link.pub,now)||!publicText(auth.brief,1400))fail('本人画稿未通过核验。仍可直接选景画图。',403)
   delete b.auth
  }
  if(Object.keys(b).sort().join(',')!=='fast,id,plate,season,space,theme'||!validCode(b.id)||
    !validPick(b.plate,b.season)||typeof b.fast!=='boolean')fail('请重新选择画法。')
  if(b.space!==shelves.artSpace())fail('书案已切换，请刷新页面。',409)
  const title=publicText(b.theme,20)
  if(!title||!/[A-Za-z0-9\u3400-\u9fff]/.test(title))fail('请填写公开主题，不含私人信息。')
  const old=lookup(b.id)
  if(old){
   if(old.theme!==title||old.season!==b.season||old.plate!==b.plate)fail('同一张画稿不能改题，请重新作画。',409)
   return r.json(view(old))
  }
  const last=current()||recent()
  if(last&&(now-last.born<950&&last.stage==='done'&&last.season===b.season&&!auth&&!last.custom||!['done','error'].includes(last.stage))){
   if(last.plate===b.plate&&last.theme===title&&last.season===b.season&&!!last.custom===!!auth)return r.json(view(last))
   fail('上一张还在画，画好后就能继续。',409,'busy')
  }
  if(one("SELECT COUNT(*) AS n FROM jobs WHERE stage IN ('print','printing')").n>=12)fail('正在排版，稍后再试。',429)
  shelves.roomForArt()
  const real=!b.fast&&live()
  if(auth&&!real)fail('画室暂时不能新绘，请稍后再试或直接套印。',409,'limit')
  const ticket=fresh()
  run('INSERT INTO jobs(ticket,id,shelf,born,plate,season,theme,stage,beat,live,custom) VALUES(?,?,?,?,?,?,?,?,?,?,?)',
   ticket,b.id,owner(),now,b.plate,b.season,title,real?'queued':'print',now,+real,+!!auth)
  const j=find(ticket)
  if(auth){
   const {id,pair,issued,theme,style,brief,proof}=auth
   notes.set(ticket,{id,pair,issued,theme,style,brief,proof})
  }
  if(real)awake()
  else setImmediate(pump)
  r.json(view(j))
 })
 // 本机公钥签名保护画稿回传。浏览器不获得接单、心跳或回传的权限。
 function signed(name){
  return (q,r,next)=>{
   const at=q.get('x-studio-time')||'',nonce=q.get('x-studio-nonce'),ticket=q.get('x-job')||'',proof=q.get('x-studio-proof')||'',hash=q.get('x-studio-body')
   if(!key||!/^\d{13}$/.test(at)||Math.abs(clock()-Number(at))>120000||
     !validCode(nonce)||!validCode(hash)||nonces.has(nonce)||!/^[a-zA-Z0-9_-]{86}$/.test(proof)||
     (name==='deliver'?!validCode(ticket):ticket!==''))fail('未授权。',403)
   if(!verify(null,Buffer.from(deskMark(name,at,nonce,ticket,hash)),key,Buffer.from(proof,'base64url')))fail('未授权。',403)
   nonces.set(nonce,clock()+250000)
   if(name!=='deliver'&&(!q.is('application/json')||digest(JSON.stringify(q.body))!==hash))fail('内容未通过校验。')
   q.work={hash,ticket};next()
  }
 }
 const desk=(name,...fn)=>app.post('/connect/studio/'+name,signed(name),...fn)
 desk('retire',(q,r)=>{
  if(!handset()||q.body?.id!==handset().id)fail('未找到本人手机。',409)
  retire();r.json({ok:true})
 })
 desk('rest',(q,r)=>{
  serial++;seen=0;available=false;wordsOpen=false;awake()
  invitation.rest()
  const j=active()
  if(j&&!receiving)fallback(j.ticket)
  r.json({ok:true})
 })
 desk('keep',(q,r)=>{
  if(invitation.keep(q.body.id)){seen=clock();available=false;wordsOpen=false;return r.json({current:true})}
  const j=active(),ok=!!j&&j.ticket===q.body.id
  if(ok){
   seen=clock();available=false
   run("UPDATE jobs SET stage='drawing',beat=? WHERE ticket=?",seen,j.ticket)
  }
  r.json({current:ok})
 })
 desk('edition',async(q,r)=>{
  const seq=++serial
  available=q.body.open===true;seen=clock()
  canInvite=q.body.invitations===1
  studioState=available?'ready':invitationReason(q.body.state)
  const own=typeof q.body.words==='boolean'
  wordsOpen=own?q.body.words:available
  wordsState=own?(wordsOpen?'ready':invitationReason(q.body.wordsState)):studioState
  awake()
  const j=active()
  if(j&&!available&&j.stage==='queued')fallback(j.ticket)
  if(!q.body.quick&&(!j||j.stage!=='queued')&&!(canInvite&&invitation.active())){
   await new Promise(resolve=>{
    const timer=setTimeout(done,15000)
    function done(){clearTimeout(timer);if(sleep===done)sleep=null;r.off('close',done);resolve()}
    sleep=done;r.on('close',done)
   })
  }
  if(closed||r.destroyed)return
  if(seq!==serial)return r.json({})
  const next=active()
  seen=clock()
  const phone=handset()?.id||''
  if(!next&&canInvite&&wordsOpen){
   const job=invitation.take()
   if(job)return r.json({phone,job})
  }
  if(!next||next.stage!=='queued'||!available)return r.json({phone})
  const auth=notes.get(next.ticket)
  if(next.custom&&!auth){markError(next.ticket,'network');return r.json({phone})}
  return r.json({phone,job:{id:next.ticket,plate:next.plate,season:next.season,...auth?{auth}:{}}})
 })
 desk('invitation', (q,r)=>{
  const b=q.body||{}
  if(!validCode(b.id)||Object.keys(b).sort().join(',')!=='id,result')fail('文案未通过校验。')
  const result=invitation.deliver(b.id,b.result)
  seen=clock();available=false;wordsOpen=false;r.json(result)
 })
 desk('deliver',express.raw({type:'application/octet-stream',limit:'16mb',inflate:false}),async(q,r)=>{
  const {ticket,hash}=q.work
  const raw=Buffer.isBuffer(q.body)
  if(digest(raw?q.body:JSON.stringify(q.body||{}))!==hash)fail('画稿未通过校验。')
  const j=find(ticket)
  if(!j)fail('本次创作已结束。',409)
  if(j.stage==='done'||!j.live)return r.json({ok:true,live:j.stage==='done'&&!!j.live})
  if(j.stage!=='drawing'||receiving)fail('本次创作已结束。',409)
  receiving=true;seen=clock();available=false
  try{
   if(raw){
    try{
     const input=sharp(q.body,{limitInputPixels:16000000,failOn:'warning'})
     const m=await input.metadata()
     if(!['png','jpeg','webp'].includes(m.format)||!m.width||!m.height||Math.min(m.width,m.height)<750||
        Math.max(m.width,m.height)>5400||m.pages>1||m.delay?.length)throw Error('bad art')
     await input.rotate().resize(256,256,{fit:'inside'}).png().toBuffer()
     if(!closed&&active()?.ticket===ticket)save(j,q.body)
    }catch{fallback(ticket)}
   }else fallback(ticket)
   if(!closed)r.json({ok:true,live:find(ticket)?.stage==='done'&&!!find(ticket)?.live})
  }finally{notes.delete(ticket);receiving=false}
 })
 return {status,close(){closed=true;clearInterval(timer);awake();invitation.close();legacy?.close();db.close()}}
}
