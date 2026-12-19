// 画图与固定选项的同桌邀请共用签名传输。电脑不接收远程工具、路径、文件、网址或可执行命令。
import {randomBytes} from 'node:crypto'
import {setTimeout as delay} from 'node:timers/promises'
import {digest,deskMark,compare,pictureOK} from '../site/lib/ink-proof.mjs'
import {inspectAccount,requestModel,closeConnections,identity as model} from '../../app/lib/chatgpt.mjs'
export const site='https://jiangan.jidingding.cn'
export const fresh=()=>randomBytes(32).toString('base64url')
export const task='请直接调用一次 ChatGPT 内置绘图工具完成这幅原创插画。生成一张图片即可，无需附加说明。'
export const looks=['朱砂与墨绿，手刻木版画的刀味','青绿工笔，细金线勾勒，疏朗留白','浅赭设色，没骨花鸟小品的笔意']
export function subject(x){
 return {创作目的:'武汉汉口的原创文创插画',画题:x.theme,画风:looks[x.style],创作意向:x.brief,
  构图:'只画独立原画，方形、干净背景，四边自然留白。以美术主编的眼光选择可收藏的细节，尊重建筑原貌。无人物肖像、第三方作品、商标。用最高可用清晰度，供印刷。图中不要出现文字、题款或商品样机。'}
}
export function line(identity,url=site){
 if(url!==site&&!/^http:\/\/127\.0\.0\.1:\d+$/.test(url))throw Error('unexpected website')
 return async(name,data={},job='',signal)=>{
  const raw=Buffer.isBuffer(data),body=raw?data:JSON.stringify(data)
  const at=Date.now().toString(),nonce=fresh(),hash=digest(body)
  const headers={'X-Jiang-An':'studio','Content-Type':raw?'application/octet-stream':'application/json','X-Studio-Time':at,
   'X-Studio-Nonce':nonce,'X-Studio-Body':hash,'X-Studio-Proof':identity.authorize(deskMark(name,at,nonce,job,hash)),...job?{'X-Job':job}:{}}
  const guard=AbortSignal.timeout(raw?150000:38000)
  const r=await fetch(url+'/connect/studio/'+name,{method:'POST',headers,body,redirect:'error',signal:signal?AbortSignal.any([signal,guard]):guard})
  if(!r.ok){await r.body?.cancel();throw Object.assign(Error('网站暂时未连通。'),{code:r.status})}
  return r.json()
 }
}
const safeState=s=>['access','login','install','limit','changed','network','image','format','ready'].includes(s)?s:s==='unlisted'?'access':'error'
const short=(s,n)=>typeof s==='string'&&s.length===n
export async function makeDesk({identity,url=site,inspect=inspectAccount,draw=requestModel}){
 const send=line(identity,url)
 let ended=false,request=null,retry=null,opening=null,pending=null,
   working=false,online=false,state='network',last='',refresh=0,flight=null,verifying=false,starting=true,remoteId='',delivered=false
 let ticket='',inviteUntil=0,viewUntil=0,incoming=null,blocked=false
 const secure=identity.read
 const save=x=>identity.save(x)
 const ownerMatches=email=>!!secure().personal&&identity.stamp(email)===secure().personal
 async function verifyAccount(){
  if(verifying||ended)return
  verifying=true
  let next=''
  try{
   const s=await inspect(true,email=>{
    const value=identity.stamp(email)
    if(!secure().personal)next=value
    return !secure().personal||value===secure().personal
   })
   state=s.state==='ready'&&s.high&&s.modelFound?'ready':safeState(s.state==='ready'?'access':s.state)
   if(state==='ready'&&next&&!secure().personal)save({personal:next})
   if(state==='ready'&&!secure().personal)state='changed'
   refresh=Date.now()
  }catch{state='error'}
  finally{verifying=false}
 }
 await verifyAccount()
 const expires=()=>secure().link?.until||0
 const localId=()=>secure().link?.id||''
 const wake=()=>{request?.abort();retry?.()}
 function view(){
  const time=Date.now()
  viewUntil=time+16000
  return {version:'1.0',online,state,starting,working,verifying,model:model.name,paired:!!localId()&&remoteId===localId()&&expires()>time,
   pending:!!pending,stamp:pending?compare(pending.id,pending.pub):'',until:expires(),last,blocked,
   expires:inviteUntil,scan:!!ticket&&!pending&&inviteUntil>time,code:ticket?digest(ticket).slice(0,12):''}
 }
 function qr(){
  if(!ticket||pending||localId()||Date.now()>=inviteUntil)return ''
  return url+'/#press/pair/'+ticket
 }
 async function invite(){
  if(opening)return opening
  if(starting||working||pending||localId()||remoteId||ended||state!=='ready'||blocked)return
  opening=(async()=>{
   try{
    const code=fresh(),id=digest(code)
    const result=await send('invite',{id})
    if(ended||pending||localId())return
    ticket=code;inviteUntil=result.until;last=''
   }finally{opening=null}
  })()
  return opening
 }
 async function manage(action,stamp=''){
  if(ended)throw Error('已停止。')
  if(action==='retry'){
   if(!working)await verifyAccount()
   wake();return
  }
  if(action==='renew'){
   if(!pending)await invite()
   return
  }
  if(action==='approve'){
   const v=pending
   if(!v||!ticket||digest(ticket)!==v.id||!short(v.pub,122)||stamp!==compare(v.id,v.pub)||Date.now()>=v.until||localId())throw Error('配对申请已失效。')
   await verifyAccount()
   if(state!=='ready'||pending?.id!==v.id||ended)throw Error('请确认电脑账户。')
   const current=secure()
   last='sync'
   save({...current,link:{id:v.id,pub:v.pub,until:Date.now()+30*86400000},recent:[]})
   pending=null;ticket='';inviteUntil=0
   try{
    const info=await send('approve',{id:v.id,pub:v.pub})
    if(localId()===v.id){save({...secure(),link:{...secure().link,until:info.until}});remoteId=v.id;last='paired'}
   }catch{
    last='sync'
   }finally{wake()}
   return
  }
  if(action==='reject'||action==='forget'){
   if(action==='forget'&&!localId()&&!remoteId||action==='reject'&&!pending)return
   const id=localId()||remoteId||pending?.id
   if(action==='forget'&&working)flight?.abort()
   blocked=true
   if(localId())save({personal:secure().personal})
   pending=null;ticket='';inviteUntil=0
   last='sync'
   try{if(id)await send('cancel',{id});remoteId='';last='removed';blocked=false}
   finally{wake()}
   return
  }
  throw Error('操作无效。')
 }
 async function handle(x){
  const pair=secure().link
  if(!pair||!x||x.pair!==pair.id||Date.now()>pair.until||!pictureOK(x,pair.pub,Date.now())||blocked||working||ended)return
  const recent=(secure().recent||[]).filter(y=>y.until>Date.now())
  if(recent.some(y=>y.id===x.id))return
  save({...secure(),recent:[...recent,{id:x.id,until:Date.now()+360000}]})
  const ctl=flight=new AbortController()
  last='drawing';working=true
  let beating=false
  const beat=async()=>{
   if(beating||ended||ctl.signal.aborted)return
   beating=true
   try{
    const info=await send('heartbeat',{pair:pair.id,id:x.id,state},'',ctl.signal)
    if(!info.current)ctl.abort()
    return !!info.current
   }catch{return false}finally{beating=false}
  }
  const clock=setInterval(beat,15000)
  try{
   let answer
   try{
    if(!await beat())throw {reason:'network'}
    if(ended||ctl.signal.aborted||localId()!==pair.id)return
    if(state!=='ready')throw {reason:state}
    // 每次实际绘图都由官方客户端复核当前登录人、型号、推理等级。
    answer=await draw({task,content:subject(x),wantPicture:true,checkOwner:ownerMatches,signal:ctl.signal})
    if(!Buffer.isBuffer(answer)||answer.length<1024||answer.length>16*1024*1024)throw {reason:'image'}
   }catch(e){
    const reason=safeState(e.reason)
    if(['limit','login','install','changed','access'].includes(reason))state=reason
    answer={reason}
   }
   if(ctl.signal.aborted||ended||localId()!==pair.id)return
   last='sending'
   const until=Date.now()+155000
   while(!ended&&!ctl.signal.aborted&&localId()===pair.id&&Date.now()<until){
    try{
     await send('return',answer,x.id,ctl.signal)
     last=answer.reason||'sent';delivered=true;break
    }catch(e){
     if(e.code===409||e.code===403||ctl.signal.aborted){last='stopped';break}
     await delay(2400)
    }
   }
   if(last==='sending')last='network'
  }finally{clearInterval(clock);working=false;flight=null;if(last==='drawing')last='stopped'}
 }
 async function watch(){
  let quick=true,backoff=1300
  while(!ended){
   try{
    if(state!=='ready'&&Date.now()-refresh>110000)await verifyAccount()
    request=new AbortController()
    const res=await send('poll',{pair:localId(),candidate:incoming||'',state,quick},'',request.signal)
    if(ended)break
    if(request.signal.aborted)continue
    request=null
    starting=false;quick=false;online=true;backoff=1300;remoteId=res.pair||''
    incoming=res.pending?.id||''
    if(localId()&&localId()!==remoteId&&!remoteId&&last!=='sync'){
     save({personal:secure().personal});last='removed'
    }
    if(localId()&&last==='sync'&&!remoteId&&res.pending?.id===localId()&&res.pending.pub===secure().link.pub){
     await send('approve',{id:localId(),pub:secure().link.pub});quick=true;continue
    }
    if(remoteId&&remoteId===localId()&&last==='sync')last='paired'
    if(!remoteId&&!incoming&&last==='sync'){
      if(localId())save({personal:secure().personal})
      last='removed'
    }
    blocked=!!remoteId&&remoteId!==localId()
    if(incoming&&ticket&&incoming===digest(ticket)&&res.pending.until>Date.now()&&!localId()){
     pending=res.pending
    }else if(!incoming&&pending){pending=null;ticket='';inviteUntil=0}
    else if(incoming&&(!ticket||incoming!==digest(ticket))&&!localId()&&!pending){
     await send('cancel',{id:incoming});quick=true;continue
    }
    if(res.job){
     if(!blocked&&remoteId&&remoteId===localId())await handle(res.job)
     quick=true
    }
   }catch(err){
    if(ended)break
    if(request?.signal.aborted){request=null;quick=true;continue}
    online=false;request=null;quick=true
    if(err.code===403)last='denied'
    await new Promise(resolve=>{const t=setTimeout(resolve,backoff);retry=()=>{clearTimeout(t);resolve()}})
    retry=null;backoff=Math.min(backoff*1.6,20000)
   }
  }
 }
 const loop=watch()
 const renew=setInterval(()=>{
  if(pending&&Date.now()>pending.until){pending=null;ticket='';inviteUntil=0;wake()}
  if(Date.now()>viewUntil||!online||opening||pending||localId()||remoteId||inviteUntil>Date.now()+8000)return
  invite().catch(()=>{})
 },1800)
 async function close(){
  ended=true;clearInterval(renew);wake();flight?.abort();closeConnections()
  if(online)await send('pause',{},'',AbortSignal.timeout(4800)).catch(()=>{})
  await Promise.race([loop,delay(1000)])
 }
 return {qr,view,manage,close,hasDelivered:()=>delivered}
}
