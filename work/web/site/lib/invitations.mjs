import {randomBytes} from 'node:crypto'
import {owner,fail} from './context.mjs'
import {publicText} from './model.mjs'
import {validCode} from '../public/ink-format.mjs'
import {validInvitation} from '../public/invitation-options.mjs'

const messages={network:'画室暂时离线，请稍后再试。',busy:'画室正在创作，请稍后再试。',
 limit:'画室用量暂不足，请稍后再试。',budget:'画室本周用量已到，请稍后再试。',
 rest:'画室暂时休息，请稍后再试。',meter:'暂时无法核对画室用量，请稍后再试。',
 login:'画室需要重新登录，请稍后再试。',changed:'画室账户已变化，请稍后再试。',
 access:'画室暂时不能创作，请稍后再试。',install:'画室暂时不能创作，请稍后再试。',
 format:'这次文案未能读入，请再试一次。',error:'这次未能拟好，请再试一次。'}
export const invitationReason=k=>Object.hasOwn(messages,k)?k:'error'
export function invitations(app,{clock,shelves,ready,wake}){
 const jobs=new Map()
 const active=()=>[...jobs.values()].find(j=>j.stage==='queued'||j.stage==='writing')
 const mine=id=>[...jobs.values()].find(j=>j.shelf===owner()&&j.id===id)
 const view=j=>({id:j.id,stage:j.stage,...j.stage==='done'?{copy:j.copy,source:'AI生成辅助'}:{},
  ...j.stage==='error'?{reason:j.reason,error:messages[j.reason]}:{}})
 function error(j,key){j.stage='error';j.reason=invitationReason(key);delete j.copy}
 function sweep(){
  for(const [key,j] of jobs){
   if(clock()-j.born>600000){jobs.delete(key);continue}
   if(j.stage==='queued'&&clock()-j.born>=40000||j.stage==='writing'&&(clock()-j.born>=330000||clock()-j.beat>=115000))error(j,'network')
  }
 }
 shelves.onExit(()=>{for(const [key,j] of jobs)if(j.shelf===owner())jobs.delete(key)})
 app.post('/api/studio/invitation',(q,r)=>{
  sweep()
  if(!q.hasShelfCookie)fail('请允许浏览器保存当前书案，再试一次。',403)
  const b=q.body||{}
  if(Object.keys(b).sort().join(',')!=='id,style,tone'||!validCode(b.id)||!validInvitation(b.style,b.tone))fail('请重新选择画题和语气。')
  const old=mine(b.id)
  if(old){
   if(old.style!==b.style||old.tone!==b.tone)fail('这次画题已变化，请重新拟邀请。',409)
   return r.json(view(old))
  }
  if(active())fail(messages.busy,409,'busy')
  const state=ready()
  if(state!=='ready')fail(messages[invitationReason(state)],503,invitationReason(state))
  if(jobs.size>=1000)fail('画室正在整理，请稍后再试。',429)
  const ticket=randomBytes(32).toString('base64url'),now=clock()
  const job={ticket,id:b.id,shelf:owner(),style:b.style,tone:b.tone,stage:'queued',born:now,beat:now}
  jobs.set(ticket,job);wake();r.json(view(job))
 })
 app.get('/api/studio/invitation/:id',(q,r)=>{
  sweep()
  const j=validCode(q.params.id)&&mine(q.params.id)
  if(!j)fail('这次邀请已结束，请重新拟一份。',404)
  r.json(view(j))
 })
 return {
  active,sweep,
  take(){sweep();const j=active();return j?.stage==='queued'?{id:j.ticket,kind:'invitation',style:j.style,tone:j.tone}:null},
  keep(id){sweep();const j=active();if(!j||j.ticket!==id)return false;j.stage='writing';j.beat=clock();return true},
  deliver(id,body){
   sweep();const j=jobs.get(id)
   if(!j)fail('本次创作已结束。',409)
   if(j.stage==='done'||j.stage==='error')return {ok:true,live:j.stage==='done'}
   if(j.stage!=='writing')fail('本次创作尚未开始。',409)
   const copy=publicText(body?.copy,360)
   if(body?.reason)error(j,body.reason)
   else if(Object.keys(body||{}).join(',')!=='copy'||!copy)error(j,'format')
   else{j.stage='done';j.copy=copy}
   return {ok:true,live:j.stage==='done'}
  },
  rest(){const j=active();if(j)error(j,'network')},
  close(){jobs.clear()}
 }
}
