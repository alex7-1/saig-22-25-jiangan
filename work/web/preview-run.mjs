// 只用本机测试服务和虚构数据。模拟排版时断线，两次失败后的手动重试，以及翻面时慢图晚到。
import {strict as assert} from 'node:assert'
import {kit,enter,step,click,wait,expect,act} from './browser-kit.mjs'
if(process.env.WEB_TEST_URL)throw Error('Local test only')
const app=await kit('preview-errors',{dynamic:true})
const p=await app.tab(375,812,{isMobile:true,hasTouch:true})
const img=()=>p.locator('#showcase img').evaluate(async n=>{await n.decode();return [n.naturalWidth,n.naturalHeight]})
const ready=()=>p.locator('#pressStatus').waitFor({state:'hidden',timeout:12000})
const fits=()=>p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)
let drops=2,mainLoads=0,delay=false
let release
const hold=new Promise(r=>release=r)
let paused
const pause=new Promise(r=>paused=r)
await p.route('**/api/print/preview',async route=>{
 const post=route.request().postDataJSON()
 if(post.kind==='card'){
  mainLoads++
  if(drops>0){drops--;return route.abort('failed')}
 }
 if(post.kind==='back'&&delay){
  paused()
  await hold
 }
 await route.continue().catch(()=>{})
})
try{
 await enter(p,app.host+'/#press/bagong.0')
 await wait(p,act('retryProof'))
 assert.equal(mainLoads,2);assert(await fits())
 assert.equal(await p.locator('#theme').inputValue(),'巴公房子')
 delay=true
 await step(p,'retryProof')
 await ready()
 assert.deepEqual(await img(),[880,634])
 await Promise.race([pause,new Promise((_,no)=>setTimeout(()=>no(Error('back image was never requested')),6000).unref())])
 assert(!(await p.locator('#pressStatus').isVisible()))
 console.log('Manual retry works at 375px; front appears before slow reverse')
 await step(p,'flip')
 await expect(p,'#pressStatus','正在排版',3000)
 release()
 await ready()
 assert.deepEqual(await img(),[880,634])
 await step(p,'flip')
 await step(p,'inspectSize')
 await wait(p,'.specGrid');await step(p,'reverse')
 await expect(p,'#dialogTitle','背面')
 await step(p,'close')
 await click(p,'[data-kind=magnet]')
 await ready()
 assert.deepEqual(await img(),[880,880])
 await click(p,'[data-kind=card]')
 if(!await p.locator('#motto').isVisible())await click(p,'#moreDesign summary')
 drops=1
 const before=mainLoads
 await p.locator('#motto').fill('云过屋檐，燕子归窗')
 await expect(p,'#pressStatus','正在重试',6000)
 await ready()
 assert(mainLoads===before+2)
 assert.equal(await p.locator('#motto').inputValue(),'云过屋檐，燕子归窗')
 assert.deepEqual(await img(),[880,634])
 await click(p,'[data-i="1"]');await click(p,'[data-i="2"]')
 await ready();await img()
 assert.equal(await p.locator('[data-i="2"]').getAttribute('aria-pressed'),'true')
 assert(await fits());assert.equal(app.errors.length,0)
 console.log('PASS automatic recovery, text preserved, modal flip, fast changes and alternate products')
}finally{release();await app.close()}
