import {AsyncResource} from 'node:async_hooks'
import {fork} from 'node:child_process'
import {owner,fail} from './context.mjs'
const active=new Set()
const waiting=[]
// 模板预览可以趁独立识图进程工作时排版。大图、私人画稿和整套印刷仍独占队列。
// 预览最多连续优先两次，较早到达的整套任务不会一直等待。
let priority=0
function processQueue(){
 while(waiting.length&&active.size<2){
  let index=0
  if(active.size){
   if(!active.has('scan')||priority>=2)return
   index=waiting.findIndex(q=>q.mode==='preview')
   if(index===-1)return
  }else if(priority<2&&waiting[0].mode!=='scan'){
   const quick=waiting.findIndex(q=>q.mode==='preview')
   if(quick>0)index=quick
  }
  const q=waiting.splice(index,1)[0]
  if(q.r.destroyed)continue
  if(q.mode==='preview')priority++
  else priority=0
  active.add(q.mode)
  let freed=false
  const free=()=>{
   if(freed)return
   freed=true;active.delete(q.mode)
   if(!active.size)global.gc?.()
   setImmediate(processQueue)
  }
  q.r.locals.renderDone=free
  q.r.once('finish',free);q.r.once('close',free)
  q.next()
 }
}
export function line(app){
 app.use((q,r,next)=>{
  if(!/^\/(?:api\/(?:listen|inspect|label|print\/(?:preview|output)|events\/[a-f0-9-]+\/(?:preview|poster|pdf|plan|summary)|event-draft|art\/[^/]+)|join\/[^/]+\/picture\.jpg)\/?$/i.test(q.path))return next()
  if(waiting.length>=14||waiting.filter(x=>x.owner===owner()).length>=4)fail('正在排队，请稍候再试。',429)
  const mode=q.path==='/api/inspect'?'scan':q.path==='/api/print/preview'&&!q.body?.printId?'preview':'full'
  waiting.push({owner:owner(),r,next:AsyncResource.bind(next),mode})
  processQueue()
 })
}
export async function inspect(b){
 const cmd=fork(new URL('./scan.mjs',import.meta.url),[],{execArgv:['--max-old-space-size=125'],serialization:'advanced',stdio:['ignore','ignore','ignore','ipc'],windowsHide:true})
 try{
  return await new Promise((resolve,reject)=>{
   function error(){clearTimeout(timer);reject(Object.assign(new Error('图片检查暂未完成，请缩小后再试。'),{http:503}))}
   const timer=setTimeout(error,85000)
   cmd.once('error',error);cmd.once('exit',error)
   cmd.once('message',r=>{clearTimeout(timer);if(r?.ok)resolve(r.value);else error()})
   cmd.send(b,e=>{if(e)error()})
  })
 }finally{cmd.kill()}
}
