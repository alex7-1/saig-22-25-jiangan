import {kit,step,click,fill,wait,act,expect,leave} from './browser-kit.mjs'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import {setTimeout as delay} from 'node:timers/promises'
if(process.env.WEB_TEST_URL)throw Error('local only')
const app=await kit('sequence',{dynamic:true})
const {tab,host}=app
assert(host.startsWith('http://127.0.0.1:'))
const p=await tab(1440,930),q=await tab(380,780,{isMobile:true,hasTouch:true})
const api=async (page,path)=>page.request.get(host+'/api/'+path).then(r=>r.json())
const wire=async(name,data,token,id)=>fetch(host+'/connect/'+name,{method:'POST',headers:{'X-Jiang-An':'studio','Content-Type':Buffer.isBuffer(data)?'application/octet-stream':'application/json',...token?{Authorization:'Bearer '+token}:{},...id?{'X-Job':id}:{}},body:Buffer.isBuffer(data)?data:JSON.stringify(data)})
// 隔离连接器只返回本项目公开样图，不能据此认定模型实调成功。
const stats=[]
const record=x=>{console.log(JSON.stringify(x));stats.push(x)}
try{
 await p.goto(host+'/#press/bagong.0')
 await wait(p,'#theme')
 await click(p,'footer '+act('help'));await step(p,'pairFromHelp');await step(p,'makePin')
 await wait(p,'#pairing strong')
 const r=await wire('start',{code:await p.locator('#pairing strong').innerText()})
 assert(r.ok)
 const {key}=await r.json()
 await p.locator('#dialog').waitFor({state:'hidden',timeout:15000})
 await wait(p,act('paint'))
 const http=[]
 p.on('response',x=>{if(x.url()===host+'/api/paint')http.push(x.status())})
 const paint=async()=>{await step(p,'paint');await p.fill('#artBrief','梧桐与窗影');await step(p,'draw3')}
 const receive=async (fail=false)=>{
  const job=await wire('poll',{},key).then(r=>r.json())
  assert(job.kind==='art'&&job.payload.wantPicture)
  await delay(350)
  const data=fail?{reason:'limit'}:await fs.readFile('work/app/public/art/red.png')
  assert((await wire('return',data,key,job.id)).ok)
 }
 await paint()
 for(let i=0;i<3;i++){await receive();await delay(400);if(http.length===3)break}
 await p.locator(act('paint')+':enabled').waitFor()
 const works=await api(p,'desk')
 record({http:[...http],count:works.arts.length,styles:new Set(works.arts.map(a=>a.style)).size})
 if(works.arts.length===3){
  await paint();await receive(true);await delay(700)
  await p.locator(act('paint')+':enabled').waitFor({timeout:3000})
  assert.equal(http.length,4)
  assert.equal((await api(p,'desk')).arts.length,3)
  record({stopOnFailure:true})
 }
 await click(p,'nav a[href="#event"]');await wait(p,'#evTheme')
 await fill(p,'theme','砖窗观察')
 await fill(p,'venue','演练集合点')
 await fill(p,'duration','46')
 await fill(p,'cap','12')
 await click(p,'.eventDetails summary')
 const msg='带上纸船，画一张砖窗卡。'
 await fill(p,'customCopy',msg)
 const actions=[]
 p.on('request',r=>{if(r.url()===host+'/api/wording')actions.push(r.postDataJSON())})
 await click(p,act('polish')+':visible')
 assert.equal(await p.locator('#ideaOriginal').inputValue(),msg)
 await step(p,'createIdea')
 await delay(250)
 assert(!actions.length)
 await p.check('#sendOriginal')
 await step(p,'createIdea')
 const word=await wire('poll',{},key).then(r=>r.json())
 assert.equal(word.payload.content.待润色原文,msg)
 assert(!JSON.stringify(word.payload.content).includes('演练集合点'))
 assert((await wire('return',{result:JSON.stringify({copy:'带一只纸船来，画一张砖窗卡。'})},key,word.id)).ok)
 await step(p,'adopt')
 assert.equal(await p.locator('#greet').inputValue(),'带一只纸船来，画一张砖窗卡。')
 await step(p,'idea');await step(p,'createIdea')
 const plan=await wire('poll',{},key).then(r=>r.json())
 assert.equal(plan.payload.content.人数,12)
 assert.equal(plan.payload.content.主环节分钟,20)
 await fill(p,'cap','24')
 assert((await wire('return',{result:JSON.stringify({directions:'分成六组。',copy:'六组来走读。'})},key,plan.id)).ok)
 await p.locator(act('idea')+':enabled').waitFor()
 assert.equal(await p.locator(act('adopt')).count(),0)
 assert.equal(await p.locator('#greet').inputValue(),'带一只纸船来，画一张砖窗卡。')
 record({explicitOriginal:true,planChanged:true})
 await click(p,'.deskLink');await step(p,'restore')
 await p.locator('#shelfKey').fill('错误的取回码')
 await Promise.all([p.waitForResponse(r=>r.url()===host+'/api/desk/restore'),click(p,'#openShelf button')])
 const retained=(await api(p,'status')).models.linked
 record({badRestoreKeepsConnection:retained})
 await leave(p)
 if(retained){
  await q.goto(host+'/#press')
  await wait(q,'#theme')
  await step(q,'save');await wait(q,'.deskLink')
  await expect(q,act('save'),'已收藏')
  await click(q,'.deskLink')
  await step(q,'giveKey');await step(q,'agreeBox');await wait(q,'.pinSheet strong')
  await step(p,'restore')
  await p.locator('#shelfKey').fill(await q.locator('.pinSheet strong').innerText())
  await click(p,'#openShelf button')
  await wait(p,act('loadWork'))
  const released=!(await api(p,'status')).models.linked&&(await wire('poll',{},key)).status===401
  record({switchDisconnects:released})
  assert(released)
 }
 assert(retained&&stats[0].styles===3&&stats[0].count===3&&stats[0].http.every(x=>x===200))
 assert(!app.errors.length)
 console.log('PASS sequence')
}catch(e){console.log('FAILED',e.name,e.stack?.match(/sequence-run\.mjs:(\d+)/)?.[1]);process.exitCode=1}
finally{await app.close()}
