// 空浏览器同网打开三页。正式站仅允许一轮三页实点，所有故障与限速模拟均在本地。
import {kit,act,step,wait,leave} from './browser-kit.mjs'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import {setTimeout as delay} from 'node:timers/promises'
const remote=process.env.WEB_TEST_URL
if(remote&&(remote!=='https://jiangan.jidingding.cn'||process.argv[2]!=='--three'))throw Error('正式站只做三页复验')
if(!remote&&process.env.NODE_ENV==='production')throw Error('仅供隔离')
const app=await kit('three-'+Date.now(),{dynamic:true})
const {host,tab,dir}=app
const routes=['event','desk','check'],actions=['examples','restore','policy']
const result={remote:!!remote,rows:[],blocked:0,peak:0,rate:0,connections:0,recovery:[]}
const gate={open:0,at:0,level:0}
async function localRoute(route){
 const req=route.request()
 const url=new URL(req.url())
 if(url.origin!==host)return route.abort()
 const now=Date.now()
 gate.level=Math.max(0,gate.level-14*(now-gate.at)/1000)
 gate.at=now
 if(gate.open>=28||gate.level+1>81){
  if(gate.open>=28)result.connections++;else result.rate++
  return route.fulfill({status:429,json:{error:'请稍候再试。'}})
 }
 gate.level++;gate.open++
 result.peak=Math.max(gate.open,result.peak)
 try{
  const [response]=await Promise.all([route.fetch(),delay(135)])
  await route.fulfill({response})
 }finally{gate.open--}
}
async function open(i){
 const p=await tab(i===1?1366:390,i===1?920:844,i===1?{}:{isMobile:true,hasTouch:true})
 p.setDefaultTimeout(remote?55000:7500)
 const row={route:routes[i],requests:0,ui:0,throttled:0,failed:0,ready:false,clicked:false}
 result.rows.push(row)
 p.on('response',r=>{if(r.status()===429)row.throttled++;if(r.status()>=400)row.failed++})
 p.on('request',r=>{
   const path=new URL(r.url()).pathname
   row.requests++
   if(/\.(mjs|css)$/.test(path))row.ui++
   if(r.method()!=='GET'&&/^\/(?:api\/(?:events(?:$|\/[^/]+$)|wording|idea|paint|studio|connect|desk)|join|e\/|_tuntun)/.test(path))result.blocked++
 })
 if(!remote)await p.route('**/*',localRoute)
 return async()=>{
  const t=Date.now()
  try{
   const response=await p.goto(host+'/#'+routes[i],{waitUntil:'domcontentloaded'})
   assert(response.ok())
   const target=p.locator('main '+act(actions[i])).first()
   await target.waitFor({state:'visible'})
   row.ready=Date.now()-t
   await target.click()
   await wait(p,'#dialog[open]')
   row.clicked=Date.now()-t
   await leave(p)
   await p.waitForLoadState('load')
   await p.evaluate(()=>document.fonts.ready)
   row.overflow=await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth)
   const good=await p.evaluate(()=>[...document.styleSheets].filter(s=>!s.disabled).length)
   assert(good>=4)
   if(i===0){
    await p.locator('#draftMsg').waitFor({state:'hidden',timeout:remote?65000:12000})
    await p.locator('#draftImage').evaluate(img=>img.decode())
   }
   if(remote){
    const mounts=await p.evaluate(()=>Array.from(document.scripts,s=>s.src).map(s=>new URL(s,location.href).pathname))
    assert(mounts.includes('/_owner/entry.js')&&mounts.some(x=>x.startsWith('/_tuntun/')))
    row.mounted=true
   }
   assert.equal(new URL(p.url()).hash,'#'+routes[i])
   row.done=Date.now()-t
  }catch(e){row.error=e.name;row.line=Number(e.stack?.match(/network-run\.mjs:(\d+)/)?.[1])||0}
 }
}
async function interrupted(which,failures=1){
 const p=await tab(375,812,{isMobile:true,hasTouch:true})
 p.setDefaultTimeout(10500)
 let dropped=0,access=0
 await p.route('**/*',route=>{
  const url=new URL(route.request().url())
  if(url.origin!==host)return route.abort()
  if(url.pathname==='/api/status')access++
  if(url.pathname.endsWith('/'+which)&&++dropped<=failures){
   return route.fulfill({status:429,json:{error:'请稍候再试。'}})
  }
  return route.continue()
 })
 await p.goto(host+'/#desk',{waitUntil:'domcontentloaded'})
 if(which!=='api/status'){
   await wait(p,'#reloadPage')
   await p.click('#reloadPage')
 }else if(failures===2){
   await wait(p,act('retryStart'))
   assert.equal(access,2)
   await step(p,'retryStart')
 }
 await wait(p,'main '+act('restore'))
 assert.equal(new URL(p.url()).hash,'#desk')
 await step(p,'restore');await wait(p,'#dialog[open]');await leave(p)
 assert.equal(dropped,failures+1)
 result.recovery.push({which,access,failures,ready:true})
 await p.context().close()
}
try{
 if(!remote&&process.argv[2]==='--first'){
  for(let i=0;i<routes.length;i++)await (await open(i))()
 }
 const tasks=await Promise.all(routes.map((_,i)=>open(i)))
 await Promise.all(tasks.map(fn=>fn()))
 result.js=app.errors.length
 assert(result.rows.every(r=>r.clicked&&r.done&&!r.error&&!r.throttled&&!r.failed&&!r.overflow&&r.ui<=8))
 assert(!result.js&&!result.blocked)
 if(!remote){
  for(const which of ['reader.mjs','reader.css','api/status'])await interrupted(which)
  await interrupted('api/status',2)
 }
 result.passed=true
}catch(e){result.error=e.name;result.line=Number(e.stack?.match(/network-run\.mjs:(\d+)/)?.[1])||0;process.exitCode=1}
finally{console.log(JSON.stringify(result));await fs.writeFile(dir+'/results.json',JSON.stringify(result));await app.close()}
