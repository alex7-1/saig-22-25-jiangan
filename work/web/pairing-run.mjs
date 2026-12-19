import {kit,step,enter,leave,click,fill,expect,okDialog,wait,act} from './browser-kit.mjs'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
const app=await kit('web-pairing',{dynamic:true})
const {tab,host,save,shot,dir}=app
const p=await tab(1440,970),q=await tab(375,812)
const asPage=(page,name,data={})=>page.request.post(host+name,{headers:{'X-Jiang-An':'studio'},data}).then(r=>r.json())
const wire=async(name,data,token,id)=>{
 const raw=Buffer.isBuffer(data)
 return fetch(host+'/connect/'+name,{method:'POST',headers:{'X-Jiang-An':'studio','Content-Type':raw?'application/octet-stream':'application/json',...token?{Authorization:'Bearer '+token}:{},...id?{'X-Job':id}:{}},body:raw?data:JSON.stringify(data)})
}
async function pair(){
 await click(p,'footer [data-action=help]');await step(p,'pairFromHelp');await step(p,'makePin')
 await wait(p,'#pairing strong')
 const code=await p.locator('#pairing strong').innerText()
 const r=await wire('start',{code})
 assert(r.ok)
 const {key}=await r.json()
 assert((await wire('start',{code})).status===403)
 await p.locator('#dialog').waitFor({state:'hidden',timeout:15000})
 await expect(p,'.accountEntry','管理连接')
 return key
}
async function drop(){
 await click(p,'.accountEntry');await step(p,'unpair')
 await expect(p,'.accountEntry','电脑连接')
}
try{
 await enter(p,host+'/#press/bagong.0')
 await p.locator('#motto').fill('茶花映红窗')
 const key=await pair()
 assert.equal(await p.locator('#motto').inputValue(),'茶花映红窗')
 await wait(p,act('paint'))
 const flight=asPage(p,'/api/paint',{theme:'巴公房子',site:'bagong',style:0,confirm:true})
 const job=await wire('poll',{},key).then(r=>r.json())
 assert(job.kind==='art'&&job.payload.wantPicture)
 assert.equal((await wire('return',{},'invalid',job.id)).status,401)
 const data=await fs.readFile('work/app/public/art/red.png')
 const back=await wire('return',data,key,job.id)
 assert(back.ok)
 const art=await flight
 assert(art.id)
 const code=await asPage(p,'/api/desk/key',{confirm:true})
 await enter(q,host+'/#desk')
 assert((await q.request.get(host+'/api/art/'+art.id)).status()===404)
 const restored=await asPage(q,'/api/desk/restore',code)
 assert(restored.ok)
 assert(!(await q.request.get(host+'/api/status').then(r=>r.json())).models.linked)
 assert((await q.request.get(host+'/api/art/'+art.id)).ok())
 assert((await p.request.get(host+'/api/status').then(r=>r.json())).models.linked)
 await drop()
 assert.equal(await p.locator('#motto').inputValue(),'茶花映红窗')
 assert.equal((await wire('poll',{},key)).status,401)
 console.log('same book, independent creator account, no loss while connecting')
 await click(p,'.deskLink');await step(p,'useArt')
 await wait(p,'#theme')
 await step(p,'save');await expect(p,act('save'),'已收藏')
 const remove=()=>p.request.delete(host+'/api/art/'+art.id,{headers:{'X-Jiang-An':'studio'}})
 assert.equal((await remove()).status(),409)
 await click(p,'.deskLink');await step(p,'removeWork');await okDialog(p);await expect(p,'.shelf','还没有收藏')
 await step(p,'removeArt');await okDialog(p)
 await p.locator('[data-action=removeArt]').waitFor({state:'detached'})
 assert.equal((await q.request.get(host+'/api/art/'+art.id)).status(),404)
 console.log('new art reusable, protected in use, removed from both devices')
 await click(p,'nav a[href="#event"]')
 await wait(p,'#evTheme')
 await fill(p,'venue','测试走读工作间')
 await p.locator('#evTheme').fill('汉口窗影小课堂')
 await pair();await wait(p,act('idea'))
 assert.equal(await p.locator('#evTheme').inputValue(),'汉口窗影小课堂')
 assert.equal(await p.locator('[name=venue]').inputValue(),'测试走读工作间')
 await drop()
 assert.equal(await p.locator('#evTheme').inputValue(),'汉口窗影小课堂')
 assert.equal(app.errors.length,0)
 console.log('PASS model connection preserves creative edits and event fields')
}catch(e){
 console.error(e.name,e.message.replace(/[0-9a-f-]{18,}/ig,'...').slice(0,240),e.stack.split('\n').filter(l=>l.trim().startsWith('at file')).slice(-2).join(' '))
 process.exitCode=1
}finally{await app.close()}
