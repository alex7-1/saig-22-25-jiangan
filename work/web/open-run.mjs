// 只用隔离网站和临时账户替身。真实客户端、管理页和真实书案均不访问。
import {strict as assert} from 'node:assert'
import {DatabaseSync} from 'node:sqlite'
import {generateKeyPairSync,sign,randomBytes,createHash,createHmac} from 'node:crypto'
import {readFile,mkdir,writeFile} from 'node:fs/promises'
import path from 'node:path'
import {setTimeout as delay} from 'node:timers/promises'
import {kit,step,enter,click,wait,act,expect,leave,okDialog} from './browser-kit.mjs'
import {makePress,houseArt} from './desktop/public-studio.mjs'
import {panelPass,servePanel} from './desktop/panel.mjs'
import {line} from './desktop/studio.mjs'
import {inspectMeta,hash} from '../app/lib/label.mjs'
import {printLine} from '../cache/web-app/public/prints.mjs'
if(process.env.WEB_TEST_URL)throw Error('Local test only')
const {privateKey:key,publicKey}=generateKeyPairSync('ed25519')
const app=await kit('open-press',{dynamic:true,prepare:async home=>{
 await mkdir(home,{recursive:true})
 await writeFile(path.join(home,'studio-public.der'),publicKey.export({format:'der',type:'spki'}))
 const db=new DatabaseSync(path.join(home,'phone-draw.sqlite'))
 db.exec('CREATE TABLE paired(slot INTEGER PRIMARY KEY,id TEXT NOT NULL,dev TEXT NOT NULL,shelf TEXT NOT NULL,pub TEXT NOT NULL,until INTEGER NOT NULL)')
 db.close()
}})
const {host,tab,shot,save}=app
const panelURL='http://127.0.0.1:18630'
const code=()=>randomBytes(32).toString('base64url')
let local={personal:'test-local'},desk=null,checks=0,painted=0,model='test',phase='',used=20,allowRead=true,failDraw=false,freeze=false
const reset=Math.floor(Date.now()/1000)+3600*36
const identity={key,read:()=>local,save:x=>local=x,stamp:x=>x+'-local',authorize:s=>sign(null,Buffer.from(s),key).toString('base64url')}
const sample=await readFile('work/app/public/art/gude-1.png')
const gates=[],captured=[]
const inspect=async(on,guard)=>{checks++;return {state:guard(model)?'ready':'changed',high:true,modelFound:true}}
const windows=()=>allowRead?[{minutes:10080,used,reset}]:[]
const measure=async guard=>{if(!guard(model))throw {reason:'changed'};return windows()}
const draw=async req=>{
 assert.equal(req.wantPicture,true)
 assert(!Object.hasOwn(req,'image'))
 if(!req.checkOwner(model))throw {reason:'changed'}
 req.admission(windows())
 painted++;captured.push(req.content)
 if(freeze)await new Promise((ok,no)=>{
  gates.push(ok)
  req.signal.addEventListener('abort',()=>no({reason:'network'}),{once:true})
 })
 used+=1;req.observe(windows())
 if(failDraw)throw {reason:'image'}
 return sample
}
const start=async()=>{const p=await servePanel({identity,port:18630,deskFactory:async()=>desk=await makePress({identity,url:host,inspect,measure,draw})});await p.ready;return p}
const until=async(fn,ms=20000)=>{
 const end=Date.now()+ms
 do{if(await fn())return;await delay(120)}while(Date.now()<end)
 throw Error('等待超时')
}
let panel=await start()
const pc=await tab(1230,860),p=await tab(390,844,{isMobile:true,hasTouch:true}),other=await tab(375,812,{isMobile:true,hasTouch:true})
const access=()=>panelURL+'/#'+panelPass(identity,panelURL)
const get=async(t,f)=>t.request.get(host+f).then(x=>x.json())
const post=async(t,f,data={})=>t.request.post(host+f,{headers:{'X-Jiang-An':'studio'},data})
const st=t=>get(t,'/api/studio/status')
const book=t=>get(t,'/api/desk')
const waitOpen=()=>until(async()=>(await st(p)).fresh)
const ready=async t=>{
 await t.locator('#dialog').waitFor({state:'hidden',timeout:24000})
 await t.locator('#pressStatus').waitFor({state:'hidden',timeout:24000})
 await t.locator('#showcase img[src]').waitFor()
 await t.locator('#showcase img').evaluate(i=>i.decode())
}
const fit=async t=>assert(await t.evaluate(()=>{
 const d=document.querySelector('dialog[open]')
 return document.documentElement.scrollWidth<=innerWidth+1&&(!d||d.scrollWidth<=d.clientWidth+1)
}))
const artReq=async(t,change={})=>({id:code(),theme:'临江小景',plate:4,season:0,space:(await get(t,'/api/status')).artSpace,fast:false,...change})
const submitted=[]
p.on('request',req=>{if(req.url()===host+'/api/studio/paint')submitted.push(req.postDataJSON())})
try{
 phase='本人管理与公开入口'
 await enter(pc,access())
 await wait(pc,'#ticket')
 await expect(pc,'#title','画室已开放')
 await expect(pc,'#steps','5%')
 assert.equal(desk.qr(),host+'/#press')
 await shot(pc,'desk',false)
 assert.equal((await p.request.post(panelURL+'/action',{data:{action:'stop'}})).status(),403)
 await enter(p,host+'/#press')
 await enter(other,host+'/#press/pair/invalid')
 await ready(p);await ready(other)
 assert(!(await p.locator('#writeInk').count()))
 assert(!(await other.locator('#dialog[open]').count()))
 assert((await other.url()).endsWith('#press'))
 assert(!(await st(p)).paired)
 assert.equal((await post(other,'/connect/studio/edition',{open:true})).status(),403)
 assert.equal((await post(p,'/api/studio/paint',await artReq(p,{command:'x'}))).status(),400)
 assert.equal((await post(p,'/api/studio/paint',await artReq(p,{plate:36}))).status(),400)
 assert.equal((await post(p,'/api/studio/paint',await artReq(p,{season:-1}))).status(),400)
 assert.equal((await post(other,'/api/studio/paint',await artReq(p))).status(),409)
 assert.equal((await post(other,'/api/studio/paint',await artReq(other,{auth:{}}))).status(),403)
 assert.equal((await post(other,'/api/studio/join',{})).status(),404)
 assert.equal(painted,0)
 await waitOpen()
 phase='手机首页 与重连'
 await shot(p,'press',false)
 await step(p,'phoneOptions')
 await wait(p,'[data-season]')
 for(const w of [320,360,375,390,430,768,1024,1440]){
  await p.setViewportSize({width:w,height:w<500?740:915});await fit(p)
 }
 await p.setViewportSize({width:390,height:844});await shot(p,'options',false)
 await leave(p)
 await p.locator('#theme').fill('春来江岸')
 await step(p,'phoneOptions');await click(p,'[data-season="0"]')
 freeze=true
 await step(p,'inkNow');await until(()=>painted===1)
 assert.equal(captured.length,1)
 assert.deepEqual(captured[0],houseArt(submitted[0].plate,0))
 assert(!JSON.stringify(captured).includes('春来江岸'))
 assert.equal((await st(other)).job,null)
 const job=(await st(p)).job
 assert.equal((await get(other,'/api/studio/status?id='+job.id)).job,null)
 const repeated=await post(p,'/api/studio/paint',submitted[0])
 assert.equal((await repeated.json()).id,job.id)
 assert.equal((await post(p,'/api/studio/paint',{...submitted[0],theme:'另一题'})).status(),409)
 await expect(p,'.drawingFlight h3','正在新绘');await shot(p,'progress',false)
 await step(p,'keepPainting');await step(p,'phoneDraw');await wait(p,'.drawingFlight')
 await p.context().setOffline(true);await expect(p,'.drawingFlight h3','重连')
 await p.context().setOffline(false)
 await p.reload({waitUntil:'networkidle'});await wait(p,'.drawingFlight')
 assert.equal(submitted.length,1)
 phase='两人同时点击'
 await step(other,'phoneDraw');await expect(other,'#seriesName','套印')
 await ready(other)
 const second=await book(other)
 assert.equal(second.arts.length,1)
 assert(second.arts[0].provider.includes('套印'))
 assert.equal(await other.locator('#motto').getAttribute('placeholder'),printLine(second.arts[0],second.arts[0].style,''))
 assert.equal(painted,1)
 assert.equal((await p.request.get(host+'/api/art/'+second.arts[0].id)).status(),404)
 await shot(other,'imprint',true)
 freeze=false;gates.shift()()
 await waitOpen()
 await expect(p,'#seriesName','新绘')
 await ready(p);await fit(p)
 assert.equal(await p.locator('#theme').inputValue(),'春来江岸')
 const first=(await book(p)).arts[0]
 assert.equal(await p.locator('#motto').getAttribute('placeholder'),'燕归时，春满旧窗')
 assert.equal((await other.request.get(host+'/api/art/'+first.id)).status(),404)
 assert.equal(painted,1)
 assert.equal(local.publicEdition.spent,1)
 await step(p,'save');await expect(p,act('save'),'已收藏')
 await step(p,'formats')
 const out=await save(p,'[data-format=png]','open-mock.png')
 assert(inspectMeta(await readFile(out)).complete)
 await leave(p)
 assert((await book(p)).credits.some(c=>c.holder.includes('新绘')&&c.source.includes(hash(sample))))
 console.log('PASS public phone, no pairing, untrusted requests, structured painting, networking, repeats, concurrency, private shelf and printing')
 phase='本人旧设备兼容'
 const old=await tab(390,844,{isMobile:true,hasTouch:true})
 await enter(old,host+'/#press')
 await ready(old)
 const cookies=await old.context().cookies(host)
 const shelf=Buffer.from(cookies.find(c=>c.name==='JADevelopment').value.split('.')[0],'base64url').toString('hex')
 const device=cookies.find(c=>c.name==='JAClientDevelopment').value
 const catalog=new DatabaseSync(path.join(app.home,'catalog.sqlite'))
 const seed=catalog.prepare('SELECT seed FROM secret').get().seed;catalog.close()
 const dev=createHmac('sha256',seed).update('device-'+shelf+'-'+device).digest('base64url')
 const tag=code()
 const pub=await old.evaluate(async tag=>{
  const k=await crypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},false,['sign','verify'])
  const pub=btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.exportKey('spki',k.publicKey)))).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'')
  const db=await new Promise((ok,no)=>{
   const req=indexedDB.open('jiang-an.mobile-authority.1',1)
   req.onupgradeneeded=()=>req.result.createObjectStore('owner')
   req.onsuccess=()=>ok(req.result)
   req.onerror=no
  })
  await new Promise((ok,no)=>{
   const tx=db.transaction('owner','readwrite')
   tx.objectStore('owner').put({key:k.privateKey,pub},tag)
   tx.oncomplete=ok;tx.onerror=no
  })
  db.close()
  return pub
 },tag)
 const end=Date.now()+3600000
 const prev=new DatabaseSync(path.join(app.home,'phone-draw.sqlite'))
 prev.prepare('INSERT INTO paired VALUES(1,?,?,?,?,?)').run(tag,dev,shelf,pub,end);prev.close()
 local.link={id:tag,pub,until:end}
 await old.reload({waitUntil:'networkidle'})
 assert((await st(old)).paired)
 assert(!(await st(other)).paired)
 await step(old,'phoneOptions')
 await wait(old,'#writeInk')
 await old.locator('#writeInk').fill('自测小燕子')
 await step(old,'inkNow')
 await until(()=>painted===2)
 await expect(old,'#seriesName','新绘')
 assert(captured[1].创作意向.includes('自测小燕子'))
 assert.equal(local.publicEdition.spent,2)
 await waitOpen()
 await step(old,'phoneOptions');await step(old,'endNote');await okDialog(old)
 await until(async()=>!(await st(old)).paired)
 console.log('PASS previous verified phone, signed personal note, same pool, voluntary removal')
 phase='海报和账户变化'
 await step(other,'event');await wait(other,'#evTheme')
 await step(other,'phoneOptions');await click(other,'[data-season="2"]')
 await step(other,'inkNow');await until(()=>painted===3)
 await other.locator('#dialog').waitFor({state:'hidden'})
 assert((await book(other)).arts.some(a=>a.provider.includes('秋叶')))
 assert.equal(local.publicEdition.spent,3)
 await waitOpen()
 model='other'
 await step(p,'phoneDraw');await expect(p,'#seriesName','套印')
 assert.equal(painted,3)
 assert.equal(desk.view().state,'changed')
 model='test';allowRead=false
 await desk.manage('retry');assert.equal(desk.view().state,'meter')
 assert.equal((await st(p)).fresh,false)
 allowRead=true
 await desk.manage('retry');await waitOpen()
 phase='失败扣量、接近停画线'
 failDraw=true
 const press=await tab(320,680,{isMobile:true,hasTouch:true})
 await enter(press,host+'/')
 await click(press,'.homeArtActions a[href="#press/draw"]')
 await expect(press,'#seriesName','套印')
 assert.equal(painted,4)
 assert.equal(desk.view().accounting.spent,4)
 assert.equal(desk.view().state,'budget')
 await expect(pc,'#steps','停画线')
 await shot(pc,'cap',false)
 assert.equal((await st(press)).fresh,false)
 await panel.stop()
 panel=await start()
 assert.equal(desk.view().state,'budget')
 assert.equal(desk.view().accounting.spent,4)
 await enter(p,host+'/#press/draw')
 await wait(p,'[data-season]')
 await step(p,'inkNow')
 await expect(p,'#seriesName','套印')
 assert.equal(painted,4)
 assert.equal((await st(p)).fresh,false)
 await fit(p)
 console.log('PASS event artwork, session changes, missing meter, failed billable request, cap freeze across reboot, fast mode')
 assert.equal(app.errors.length,0)
} catch(e){
 console.error('FAIL',phase,e.name,String(e.message).replace(/[a-z_0-9-]{25,}/ig,'…').slice(0,320),e.stack?.split('\n').filter(l=>l.trim().startsWith('at file')).slice(-2).join(' '))
 await shot(p,'error',false).catch(()=>{})
 process.exitCode=1
} finally{
 await panel.stop().catch(()=>{})
 await app.close()
}
