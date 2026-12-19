import {kit,step,click,wait,okDialog,uiTime} from './browser-kit.mjs'
import assert from 'node:assert/strict'
import {setTimeout as delay} from 'node:timers/promises'
if(process.env.WEB_TEST_URL||process.env.NODE_ENV==='production')throw Error('仅供隔离测试')
const app=await kit('guest-overlap',{dynamic:true})
const {tab,host}=app
assert(host.startsWith('http://127.0.0.1:'))
const p=await tab(1366,920),g=await tab(390,844,{isMobile:true,hasTouch:true})
const post=(path,data)=>p.request.post(host+path,{data,headers:{'X-Jiang-An':'studio'}}).then(r=>r.json())
try{
 await p.goto(host)
 const event=await post('/api/events',{theme:'自在纸船',site:'bagong',venue:'虚构院落',start:uiTime(Date.now()+86400000),lead:15,cap:2,format:'walk',duration:90,style:0})
 const ref='/api/events/'+event.id
 const {shared}=await post(ref,{action:'share',confirm:true,value:true})
 await g.goto(shared);await wait(g,'#alias')
 const requests=[]
 g.on('request',r=>{if(r.method()==='POST'&&r.url()===host+'/join/'+event.id)requests.push(r.postDataJSON().action)})
 for(const name of ['join','cancel']){
  const pause=Promise.withResolvers(),started=Promise.withResolvers()
  await g.route(host+'/join/'+event.id,async route=>{
   if(route.request().method()==='POST')return route.continue()
   const response=await route.fetch()
   started.resolve()
   await pause.promise
   await route.fulfill({response}).catch(()=>{})
  },{times:1})
  if(name==='join'){
   await g.fill('#alias','练习纸船');await g.check('#agree')
  }
  await step(g,'refresh');await started.promise
  try{
   if(name==='join')await click(g,'#signup button')
   else{await step(g,'cancel');await okDialog(g)}
   await delay(350)
  }finally{pause.resolve()}
  await delay(600)
  const joined=await p.request.get(host+ref).then(r=>r.json()).then(e=>e.joined)
  console.log('overlap',name,requests.length,joined)
  assert.equal(requests.filter(a=>a===name).length,1)
  assert.equal(joined,name==='join'?1:0)
  await wait(g,name==='join'?'.ticketCentre':'#alias')
 }
 assert(!app.errors.length)
 console.log('PASS guest overlap')
}finally{await app.close()}
