// 一人一条临时连接。本站没有模型密钥，登录凭据和密钥只留在连接的电脑上。
// 文字由连接器用 Claude Opus 5.5，绘图和看图复核由连接器用本机 Codex 的 ChatGPT（D-032）。
import {randomBytes,randomUUID,createHash} from 'node:crypto'
import express from 'express'
import {device as owner,fail} from './context.mjs'
export const identity={name:'GPT-6.3 Astra',model:'gpt-6.3-astra',effort:'high'}
export const textIdentity={name:'Claude Opus 5.5',model:'claude-opus-5-5'}
const reasons={install:'请先连接创作账户。',login:'请先连接自己的创作账户。',access:'暂时无法使用指定模型。',network:'连接已中断，请重新连接。',limit:'本次账户额度不足，请查看用量。',format:'这次结果未能读入，可重试。',image:'这次没有取得画稿，已有画稿仍可用。',error:'创作暂时不可用，请稍后再试。',
 key:'连接的电脑还没有设置模型密钥，文字暂不可用。',denied:'连接电脑上的模型密钥无效，请更换后重新连接。',slow:'等了太久没有结果，请稍后再试。',busy:'模型服务正忙，请稍后再试。',refusal:'模型没有接受这段内容，请换个说法再试。'}
export class ConnectionError extends Error{
 constructor(key){super(reasons[key]||reasons.error);this.reason=key;this.http=503}
}
const digest=v=>createHash('sha256').update(v).digest('hex')
const pins=new Map(),sessions=new Map(),byKey=new Map()
function off(sess){
 if(!sess)return
 sess.wait?.();sess.job?.finish(new ConnectionError('network'))
 sessions.delete(sess.owner);byKey.delete(sess.key)
}
function clean(){
 const now=Date.now()
 for(const [code,x] of pins)if(x.until<=now)pins.delete(code)
 for(const x of sessions.values())if(x.until<=now||(!x.job&&x.seen+55000<now))off(x)
}
const interval=setInterval(clean,10000);interval.unref()
export function closeConnections(){clearInterval(interval);pins.clear();for(const x of sessions.values())off(x)}
export function accountStatus(){
 clean()
 const sess=sessions.get(owner())
 if(!sess)return {account:'login',linked:false,detail:{}}
 return {account:sess.state,linked:true,detail:sess.detail}
}
export function requestModel(kind,params){
 clean()
 const sess=sessions.get(owner())
 if(!sess)throw new ConnectionError('login')
 if(sess.job)fail('上一次创作还在进行，请稍候。',409)
 if([...sessions.values()].filter(x=>x.job).length>=8)fail('正在创作，请稍候再试。',429)
 const {image,...rest}=params
 const payload={...rest,image:image?Buffer.from(image).toString('base64'):undefined}
 return new Promise((resolve,reject)=>{
  const id=randomUUID()
  const timer=setTimeout(()=>finish(new ConnectionError('network')),params.wantPicture?540000:320000)
  function finish(err,data){
   if(sess.job?.id!==id)return
   clearTimeout(timer);sess.job=null
   sess.state=err?.reason||'ready';sess.detail[kind]=err?.reason||'ok'
   if(err)reject(err);else resolve(data)
  }
  sess.job={id,kind,payload,finish,sent:false};sess.wait?.()
 })
}
export function bridge(app,shelves){
 function disconnect(){
  off(sessions.get(owner()))
  for(const [k,v] of pins)if(v.owner===owner())pins.delete(k)
 }
 shelves.onExit(disconnect)
 app.post('/api/connect/pair',(q,r)=>{
  clean();if(!q.body?.consent)fail('请确认连接自己的账户。')
  if(sessions.has(owner()))fail('已经连接。',409)
  for(const [k,v] of pins)if(v.owner===owner())pins.delete(k)
  if(pins.size>800)fail('稍后再试。',429)
  const code=randomBytes(8).toString('hex').toUpperCase()
  pins.set(digest(code),{owner:owner(),until:Date.now()+300000})
  r.json({code:code.match(/.{4}/g).join('-'),expires:300})
 })
 app.post('/api/connect/stop',(q,r)=>{
  disconnect()
  r.json({ok:true})
 })
 app.post('/connect/start',(q,r)=>{
  clean()
  const code=String(q.body?.code||'').trim().toUpperCase().replace(/[\s-]/g,'')
  const k=digest(code),invitation=pins.get(k)
  if(!invitation||invitation.until<=Date.now())fail('连接码不正确或已过期。',403)
  if(sessions.size>=140)fail('暂时无法连接，请稍后再试。',429)
  pins.delete(k)
  const key=randomBytes(32).toString('base64url'),now=Date.now()
  const sess={owner:invitation.owner,key:digest(key),state:'ready',until:now+21600000,seen:now,detail:{}}
  off(sessions.get(invitation.owner))
  sessions.set(invitation.owner,sess);byKey.set(sess.key,sess)
  r.json({key})
 })
 function client(q,r,next){
  clean()
  const key=q.get('Authorization')||''
  const sess=key.startsWith('Bearer ')?byKey.get(digest(key.slice(7))):null
  if(!sess)fail('连接已关闭。',401)
  q.peer=sess;sess.seen=Date.now();next()
 }
 app.post('/connect/poll',client,async(q,r)=>{
  const sess=q.peer
  if(sess.wait)fail('请保留一个连接窗口。',409)
  if(!sess.job){
   await new Promise(resolve=>{
    const timer=setTimeout(finish,20000)
    function finish(){clearTimeout(timer);sess.wait=null;r.off('close',finish);resolve()}
    sess.wait=finish;r.on('close',finish)
   })
  }
  if(r.destroyed)return
  if(!byKey.has(sess.key))fail('连接已关闭。',401)
  sess.seen=Date.now()
  if(!sess.job||sess.job.sent)return r.json({wait:true})
  const {id,kind,payload}=sess.job
  sess.job.sent=true
  r.json({id,kind,payload})
 })
 app.post('/connect/return',client,express.raw({type:'application/octet-stream',limit:'13mb'}),(q,r)=>{
  const sess=q.peer,j=sess.job
  if(!j||!j.sent||j.id!==q.get('X-Job'))fail('本次创作已结束。',409)
  if(q.body?.reason)j.finish(new ConnectionError(Object.hasOwn(reasons,q.body.reason)?q.body.reason:'error'))
  else if(j.kind==='art'&&Buffer.isBuffer(q.body)&&q.body.length>1024)j.finish(null,q.body)
  else if(j.kind!=='art'&&typeof q.body?.result==='string'&&q.body.result.length<=32000)j.finish(null,q.body.result)
  else j.finish(new ConnectionError('format'))
  r.json({ok:true})
 })
 app.post('/connect/bye',client,(q,r)=>{off(q.peer);r.json({ok:true})})
}
