// 公开的是江岸画册的款式选择。本机只创作自己程序里已写好的画题。
// 同桌邀请仅收画题和语气编号，不接收公众自由指令。本机设了 Claude 密钥时改走 Claude Opus 5.5（D-032），
// 不占绘图额度，只计每日次数；Claude 不可用或到上限时网页用预写邀请。没设密钥时仍与新绘共用 Codex 额度。
// 使用者只有本人和台湾评委（D-034）；若有中国大陆的使用者，设 JIANGAN_INVITE_ENGINE=codex 关掉 Claude。
// 本人已授权手机的创作意向另验逐幅签名，计入同一份额度。
import {setTimeout as delay} from 'node:timers/promises'
import {inspectAccount,readAllowance,requestModel,identity as model} from '../../app/lib/chatgpt.mjs'
import {inspectText,requestText,configureNetwork,TextError} from '../../app/lib/claude.mjs'
import {wordsBook,inviteEngine,wordsFailure,wordsState as wordsStateOf} from './words.mjs'
import {line,site,task,looks,subject} from './studio.mjs'
import {pictureOK} from '../site/lib/ink-proof.mjs'
import {plateData,seasons,validPick} from '../site/public/four-seasons.mjs'
import * as catalog from '../../app/public/collections.mjs'
import {validCode} from '../site/public/ink-format.mjs'
import {allowanceBook} from './quota.mjs'
import {isInvitation,invitationRequest,invitationResult} from './invitation.mjs'
const valid=x=>x&&['id,plate,season','auth,id,plate,season'].includes(Object.keys(x).sort().join(','))&&validCode(x.id)&&validPick(x.plate,x.season)
export function houseArt(plate,season){
 const p=plateData(catalog,plate,season)
 return {用途:'江岸拾光原创画笺，为武汉汉口的老街与长江创作可收藏的独立小幅版画。',
  画题:p.scene+' · '+p.name,主体:p.motif,风格:looks[p.style],时景:seasons[season][1],
  构图:'取一个有辨识度的视角，围绕主体取舍时景。疏密有致，笔触细致，朱砂和金泥点睛，尽量用高分辨率。正方形，四边自然留白。尊重建筑细节。只绘原画，无文字、无印章、无样机、无肖像与商标。'}
}
const life=s=>['access','install','login','changed','limit','network','meter','budget','rest','image','format','ready'].includes(s)?s:'error'
export async function makePress({identity,url=site,inspect=inspectAccount,measure=readAllowance,draw=requestModel,clock=Date.now,
  inspectWords=inspectText,write=requestText,engine=inviteEngine(),daily}){
 const send=line(identity,url),book=allowanceBook(identity,clock)
 const viaClaude=engine==='claude',perDay=daily||wordsBook(identity,clock)
 // Claude 可能经代理连出；本站请求照旧直连。
 if(viaClaude)configureNetwork({direct:[new URL(url).hostname]})
 let wordsNow=viaClaude?'network':'',wordsRefresh=0,wordsChecking=false
 const owner=email=>!!identity.read().personal&&identity.stamp(email)===identity.read().personal
 let ended=false,working=false,verifying=false,online=false,state='network',last='',refresh=0,request,flight,retry,starting=true,phone=''
 const familiar=()=>!!phone&&identity.read().link?.id===phone&&identity.read().link?.until>clock()
 const wake=()=>{request?.abort();retry?.()}
 async function check(){
  if(ended||verifying||working)return
  verifying=true
  try{
   if(!identity.read().personal)throw {reason:'changed'}
   const result=await inspect(true,owner)
   if(result.state!=='ready'||!result.high||!result.modelFound)throw {reason:result.state==='ready'||result.state==='unlisted'?'access':result.state}
   state=book.reconcile(await measure(owner))
  }catch(e){state=life(e.reason)}
  finally{verifying=false;refresh=clock()}
 }
 // 只读型号信息，不生成内容、不花钱。到每日上限时不必再问。
 async function checkWords(){
  if(!viaClaude||ended||wordsChecking||working)return
  wordsChecking=true
  try{
   if(perDay.left()<=0)wordsNow='limit'
   else{const r=await inspectWords(true);wordsNow=r.state==='ready'?'ready':wordsStateOf(r.state)}
  }catch{wordsNow='network'}
  finally{wordsChecking=false;wordsRefresh=clock()}
 }
 await Promise.all([check(),checkWords()])
 function view(){
  return {version:'1.4',open:true,online,state,starting,working,verifying,model:model.name,last,accounting:book.readout(),personal:familiar(),
   invitations:viaClaude?{engine:'claude',state:wordsNow,...perDay.readout()}:{engine:'codex'}}
 }
 async function manage(action){
  if(action==='forget'&&!working&&!ended&&familiar()){
   await send('retire',{id:phone})
   const next={...identity.read()};delete next.link;delete next.recent
   identity.save(next);phone='';wake();return
  }
  if(action!=='retry'||ended||working||verifying)throw Error('暂时不能检查。')
  await Promise.all([check(),checkWords()]);wake()
 }
 async function work(x){
  const words=isInvitation(x)
  if(!words&&!valid(x)||working||verifying||ended)return
  working=true
  const ctl=flight=new AbortController()
  let started=false,beating=false
  const bill=Object.hasOwn(x,'auth')?x.auth?.id:x.id
  const beat=async()=>{
   if(beating||ended||ctl.signal.aborted)return false
   beating=true
   try{
    const r=await send('keep',{id:x.id},'',ctl.signal)
    if(r.current!==true)ctl.abort()
    return !ctl.signal.aborted
   }catch{return false}finally{beating=false}
  }
  const timer=setInterval(beat,15000)
  try{
   if(!await beat()||ended)return
   let answer
   const claude=words&&viaClaude
   try{
    if(claude){
     // 拟邀请走 Claude：不占绘图额度和周账本，只计每日次数；档位沿用写邀请的 medium。
     if(wordsNow!=='ready')throw {reason:wordsNow,own:true}
     if(!perDay.take()){wordsNow='limit';throw {reason:'limit',own:true}}
     last='drawing'
     const request=invitationRequest(x)
     answer=invitationResult(await write({task:request.task,content:request.content,schema:request.schema,effort:'medium',signal:ctl.signal}))
    }else{
     if(state!=='ready')throw {reason:state}
     if(Object.hasOwn(x,'auth')&&(!familiar()||x.auth?.pair!==phone||x.auth?.style!==x.plate%3||
        !pictureOK(x.auth,identity.read().link.pub,clock())))throw {reason:'image'}
     last='drawing'
     const request=words?invitationRequest(x):{task,content:x.auth?subject(x.auth):houseArt(x.plate,x.season),wantPicture:true}
     answer=await draw({...request,signal:ctl.signal,checkOwner:owner,
      admission:windows=>{book.begin(bill,windows);started=true},observe:windows=>book.observe(bill,windows)})
     if(!started)throw {reason:'meter'}
     if(words)answer=invitationResult(answer)
     else if(!Buffer.isBuffer(answer)||answer.length<1024||answer.length>16*1024*1024)throw {reason:'image'}
    }
   }catch(e){
    if(claude){
     // 没设或无效密钥、额度用完、断网时先停接邀请，网页改用预写邀请；超时和繁忙只影响这一次。
     const reason=e instanceof TextError?wordsFailure(e.reason):e?.own?e.reason:life(e.reason)
     if(!ctl.signal.aborted&&['access','limit','network'].includes(reason)){wordsNow=reason;wordsRefresh=clock()}
     answer={reason}
    }else{
     const reason=life(e.reason)
     if(reason!=='image')state=reason
     answer={reason}
    }
   }finally{
    if(claude&&wordsNow==='ready'&&perDay.left()<=0)wordsNow='limit'
    if(started){
     last='settle'
     // 对账失败时保留占用，下一次核对成功前不接收新的绘图。
     state='meter'
     try{
      const data=await measure(owner)
      book.finish(bill,data)
      const next=book.reconcile(data)
      state=answer?.reason&&['access','login','changed','limit','install'].includes(answer.reason)?answer.reason:next
     }catch(e){if(e.reason==='changed')state='changed'}
     refresh=clock()
    }
   }
   if(ctl.signal.aborted||ended)return
   last='sending'
   const until=Date.now()+155000
   while(!ended&&!ctl.signal.aborted&&Date.now()<until){
    try{
     const result=words?await send('invitation',{id:x.id,result:answer},'',ctl.signal):await send('deliver',answer,x.id,ctl.signal)
     last=result.live?'sent':'print'
     break
    }catch(e){
     if(e.code===409||e.code===403||ctl.signal.aborted){last='stopped';break}
     await delay(2400)
    }
   }
   if(last==='sending')last='network'
  }finally{clearInterval(timer);working=false;flight=null}
 }
 async function watch(){
  let quick=true,backoff=1300
  while(!ended){
   try{
    if(!verifying&&state!=='ready'&&clock()-refresh>(state==='budget'?900000:110000))await check()
    if(viaClaude&&wordsNow!=='ready'&&clock()-wordsRefresh>30000)await checkWords()
    if(ended)break
    request=new AbortController()
    // 邀请文字另报开关：新网站据此单独派邀请，旧网站不认这两项，仍跟绘图同开同关。
    const result=await send('edition',{open:!verifying&&state==='ready',quick,invitations:1,state,
     ...viaClaude?{words:wordsNow==='ready',wordsState:wordsNow}:{}},'',request.signal)
    if(ended)break
    if(request.signal.aborted){quick=true;continue}
    request=null;online=true;starting=false;quick=false;backoff=1300
    phone=result.phone||''
    if(result.job){
     if(!valid(result.job)&&!isInvitation(result.job))throw Error('无法识别创作。')
     await work(result.job);quick=true
    }
   }catch(e){
    if(ended)break
    if(request?.signal.aborted){request=null;quick=true;continue}
    online=false;starting=false;request=null;quick=true
    if(e.code===403)last='denied'
    await new Promise(resolve=>{const t=setTimeout(resolve,backoff);retry=()=>{clearTimeout(t);resolve()}})
    retry=null;backoff=Math.min(backoff*1.6,20000)
   }
  }
 }
 const loop=watch()
 async function close(){
  ended=true;wake();flight?.abort()
  if(online)await send('rest',{},'',AbortSignal.timeout(4800)).catch(()=>{})
  await Promise.race([loop,delay(2500)])
 }
 return {qr:()=>url+'/#press',view,manage,close}
}
