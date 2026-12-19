// 隔离浏览器与本机测试画室。这里不加载实际电脑配对身份，也不调用实际绘图账户。
import {strict as assert} from 'node:assert'
import {generateKeyPairSync,sign,randomUUID} from 'node:crypto'
import {readFile,mkdir,writeFile} from 'node:fs/promises'
import path from 'node:path'
import {setTimeout as delay} from 'node:timers/promises'
import {kit,step,enter,click,wait,act,expect,leave,okDialog} from './browser-kit.mjs'
import {makeDesk,task} from './desktop/studio.mjs'
import {panelPass,servePanel,desktopAction} from './desktop/panel.mjs'
if(process.env.WEB_TEST_URL)throw Error('Local tests only')
const {privateKey:key,publicKey}=generateKeyPairSync('ed25519')
const app=await kit('personal-ink',{dynamic:true,prepare:async home=>{
 await mkdir(home,{recursive:true})
 await writeFile(path.join(home,'studio-public.der'),publicKey.export({format:'der',type:'spki'}))
}})
const {host,tab,shot}=app
const panelURL='http://127.0.0.1:18629'
let local={},desk=null,checks=0,painted=0,model='a',phase='',signalBlocked=false
const identity={key,read:()=>local,save:x=>local=x,stamp:x=>x+'-fixture',authorize:s=>sign(null,Buffer.from(s),key).toString('base64url')}
const sample=await readFile('work/app/public/art/gude-1.png')
const gates=[]
const inspect=async(on,guard)=>{checks++;return {state:guard(model)?'ready':'changed',high:true,modelFound:true}}
const draw=async req=>{
 assert.equal(req.task,task)
 assert.equal(req.wantPicture,true)
 assert.equal(typeof req.content.画题,'string')
 assert(!Object.hasOwn(req,'image'))
 if(!req.checkOwner(model))throw {reason:'changed'}
 painted++
 await new Promise((ok,no)=>{
  gates.push(ok)
  req.signal.addEventListener('abort',()=>{signalBlocked=true;no({reason:'network'})},{once:true})
 })
 return sample
}
const start=async()=>{const p=await servePanel({identity,port:18629,deskFactory:async()=>desk=await makeDesk({identity,url:host,inspect,draw})});await p.ready;return p}
const until=async(fn,ms=18000)=>{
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
const ready=()=>p.locator('#pressStatus').waitFor({state:'hidden',timeout:24000})
const title=t=>t.locator('#artTitle')
const fit=async t=>assert(await t.evaluate(()=>{
 const d=document.querySelector('dialog[open]')
 return document.documentElement.scrollWidth<=innerWidth+1&&(!d||d.scrollWidth<=d.clientWidth+1)
}))
const image=()=>p.locator('#showcase img').evaluate(i=>i.complete&&i.naturalWidth>0)
const check=(t,name)=>t.locator('[data-act="'+name+'"]')
try{
 phase='controller'
 assert.equal((await fetch(panelURL+'/view',{method:'POST',headers:{origin:panelURL,'X-Jiang-An-Panel':'1','Content-Type':'application/json'},body:'{}'})).status,403)
 const secondPanel=await tab(1152,830)
 await secondPanel.goto(access())
 await wait(secondPanel,'#ticket:not([hidden])')
 await pc.goto(panelURL)
 await check(pc,'new-screen').click()
 await wait(pc,'#screenLabel')
 const screenLabel=await pc.locator('#screenLabel').innerText()
 await desktopAction(identity,'--allow-screen',screenLabel,panelURL)
 await wait(pc,'#ticket:not([hidden])')
 assert(!pc.url().includes('#'))
 assert.equal((await pc.context().cookies(panelURL)).length,0)
 assert.equal((await pc.request.post(panelURL+'/view',{headers:{origin:panelURL,'X-Jiang-An-Panel':'1','Content-Type':'application/json'},data:{}})).status(),403)
 await pc.reload()
 await wait(pc,'#ticket:not([hidden])')
 await secondPanel.close()
 console.log('PASS 管理页只认本机签发的窗口和启动器，未向同机其他端口写入管理凭证')
 await shot(pc,'01-computer',false)
 await fit(pc)
 phase='initial-pair'
 const address=desk.qr()
 assert(address.startsWith(host+'/#press/pair/'))
 await p.goto(address)
 await wait(p,'.compareInk')
 assert(!p.url().includes('pair'))
 await check(pc,'approve').waitFor()
 const stamp=await p.locator('.compareInk').innerText()
 assert(stamp&&stamp===(await pc.locator('.stamp').innerText()))
 await shot(p,'02-mobile',false)
 await shot(pc,'03-computer',false)
 await other.goto(address)
 await wait(other,'[role=alert]')
 assert(!(await st(other)).paired)
 assert.equal((await post(other,'/api/studio/paint',{})).status(),403)
 assert.equal((await st(p)).paired,false)
 await check(pc,'approve').click()
 await wait(p,act('inkNow'))
 assert((await st(p)).paired)
 assert(!(await st(other)).paired)
 assert(!desk.qr())
 console.log('PASS 一次性、电脑核对、二次扫码失效、其他访客无权限')
 await shot(p,'04-room',false);await shot(pc,'05-connection',false)
 for(const width of [320,360,375,390,430,768,1024,1440]){await p.setViewportSize({width,height:800});await fit(p)}
 await p.setViewportSize({width:390,height:844})
 phase='paired-edit'
 await title(p).fill('古德寺')
 await p.locator('#writeInk').fill('晨光透过青绿色花窗')
 await step(p,'inkNow');await wait(p,'.drawingFlight')
 await until(()=>gates.length)
 await shot(p,'06-busy',false)
 assert.equal(painted,1)
 await p.reload({waitUntil:'networkidle'})
 await wait(p,'.drawingFlight')
 await p.context().setOffline(true)
 gates.shift()()
 await until(()=>desk.hasDelivered())
 await expect(p,'.drawingFlight','重连',12000)
 await p.context().setOffline(false)
 await p.locator('dialog').waitFor({state:'hidden'})
 await ready()
 await until(image)
 assert.equal(painted,1)
 const art=(await get(p,'/api/desk')).arts[0]
 assert(art&&art.theme==='古德寺'&&art.provider.includes('Astra'))
 assert.equal((await other.request.get(host+'/api/art/'+art.id)).status(),404)
 assert.equal((await p.locator('#theme').inputValue()),'古德寺')
 assert((await p.locator('.pattern[aria-pressed=true] img').getAttribute('src')).endsWith(art.id))
 await shot(p,'07-card')
 await step(p,'save');await expect(p,act('save'),'已收藏')
 console.log('PASS 手机刷新、离线再回来、自动排版与本人书案，无重复画图')
 phase='other-shelf'
 const code=await (await post(p,'/api/desk/key',{confirm:true})).json()
 assert((await post(other,'/api/desk/restore',code)).ok())
 assert((await get(other,'/api/desk')).arts.length===1)
 assert(!(await st(other)).paired)
 assert.equal((await post(other,'/api/studio/paint',{confirm:true})).status(),403)
 assert.equal((await post(p,'/api/studio/paint',{pair:(await st(p)).pair,id:'x'.repeat(43),space:(await get(p,'/api/status')).artSpace})).status(),403)
 phase='one-tap'
 await click(p,'[data-i="1"]')
 await click(p,'[data-kind=bag]')
 await ready()
 await step(p,'phoneDraw');await wait(p,'.drawingFlight');await until(()=>gates.length)
 assert.equal(painted,2)
 await step(p,'keepPainting')
 await p.locator('dialog').waitFor({state:'hidden'})
 await step(p,'phoneDraw');await wait(p,'.drawingFlight')
 gates.shift()()
 await p.locator('dialog').waitFor({state:'hidden'});await ready()
 assert.equal(painted,2);assert.equal(await p.locator('[data-kind=bag]').getAttribute('aria-pressed'),'true')
 await shot(p,'08-bag',false)
 await step(p,'phoneOptions');await step(p,'manualArt');await wait(p,act('pickPicture'));await leave(p)
 await step(p,'event');await wait(p,'#evTheme')
 await p.locator('[name=venue]').fill('示例画室')
 await step(p,'phoneDraw');await wait(p,'.drawingFlight');await until(()=>gates.length)
 assert.equal(painted,3)
 gates.shift()()
 await p.locator('dialog').waitFor({state:'hidden'})
 await p.locator('#draftMsg').waitFor({state:'hidden'})
 assert.equal(await p.locator('[name=venue]').inputValue(),'示例画室')
 await fit(p)
 console.log('PASS 取回书案无画图权、签名缺失被拒、单击绘制、选已有图、活动画稿')
 phase='restart'
 await panel.stop()
 await until(async()=>!(await st(p)).online)
 await step(p,'phoneDraw');await wait(p,act('inkRetry'))
 assert.equal(painted,3)
 await shot(p,'09-offline',false)
 panel=await start()
 await until(async()=>(await st(p)).online)
 await step(p,'inkRetry');await wait(p,act('inkNow'))
 model='b'
 await step(p,'inkNow')
 await expect(p,'.inkWarn','换了账户')
 assert.equal(painted,3)
 await leave(p)
 await click(p,'.deskLink')
 await step(p,'manageStudio')
 await step(p,'forgetPhone');await okDialog(p)
 await until(async()=>!(await st(p)).paired&&!local.link)
 assert.equal((await post(p,'/api/studio/paint',{})).status(),403)
 console.log('PASS 关闭电脑、重启恢复、账户切换保护、手机解除配对')
 phase='exit-of-paired-browser'
 model='a'
 await desk.manage('retry')
 await until(()=>desk.view().online&&desk.view().state==='ready')
 await desk.manage('renew')
 await until(()=>!!desk.qr())
 await other.goto(desk.qr())
 await wait(other,'.compareInk')
 await until(()=>desk.view().pending)
 const again=await other.locator('.compareInk').innerText()
 assert(again&&again===desk.view().stamp)
 await desk.manage('approve',again)
 await wait(other,act('inkNow'))
 assert((await st(other)).paired&&!((await st(p)).paired))
 assert.equal((await post(other,'/api/desk/leave',{confirm:true})).status(),200)
 await until(async()=>!(await st(other)).paired&&!local.link)
 assert.equal((await post(other,'/api/studio/paint',{})).status(),403)
 assert((await post(other,'/api/desk/restore',code)).ok())
 assert(!(await st(other)).paired)
 assert.equal(painted,3)
 console.log('PASS 重新配对后退出书案即时失效，取回旧书案无法恢复画图权限')
 assert(!app.errors.length)
}catch(e){
 console.error('FAILED',phase,e.name,e.stack?.split('\n').filter(l=>l.includes('personal-run.mjs:')).map(l=>l.split('personal-run.mjs:')[1]))
 for(const [t,n] of [[pc,'desktop-error'],[p,'phone-error']])await shot(t,n,false).catch(()=>{})
 process.exitCode=1
}finally{for(const open of gates)open();await panel.stop();await app.close()}
