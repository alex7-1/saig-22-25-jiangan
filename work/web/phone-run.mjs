// 仅运行在专用本机测试服务。剪贴板替身不接触电脑里的真实内容。图片均为项目自制样画。
import {strict as assert} from 'node:assert'
import {readFile} from 'node:fs/promises'
import {kit,step,enter,click,wait,act,expect,leave} from './browser-kit.mjs'
import {inspectMeta,hash} from '../app/lib/label.mjs'
if(process.env.WEB_TEST_URL)throw Error('Local test only')
const app=await kit('phone-drawing',{dynamic:true})
const {tab,host,save,shot}=app
const p=await tab(390,844,{isMobile:true,hasTouch:true})
const other=await tab(1152,890)
const source='work/cache/web-app/public/art/gude-1.png'
const bytes=await readFile(source)
const desk=()=>p.request.get(host+'/api/desk').then(r=>r.json())
const ready=async()=>{
 await p.locator('#pressStatus').waitFor({state:'hidden',timeout:24000})
 await p.locator('#showcase img[src]').waitFor()
 await p.locator('#showcase img').evaluate(i=>i.decode())
}
const fit=async()=>assert(await p.evaluate(()=>{
 const d=document.querySelector('dialog[open]')
 return document.documentElement.scrollWidth<=innerWidth+1&&(!d||d.scrollWidth<=d.clientWidth+1)
}))
const size=async (w,h)=>p.setViewportSize({width:w,height:h})
const pick=async()=>{await p.locator('#newPicture').setInputFiles(source);await wait(p,'#artProof');await fit()}
const counts={upload:0,external:0}
p.on('request',req=>{
 if(req.url().endsWith('/api/paint/import'))counts.upload++
 if(/^https?:/.test(req.url())&&new URL(req.url()).origin!==host)counts.external++
})
await p.addInitScript(()=>{
 let text=''
 Object.defineProperty(navigator,'clipboard',{value:{
  blocked:true,
  async writeText(t){if(this.blocked)throw new DOMException('Denied','NotAllowedError');text=t},
  readText:async()=>text,
  async read(){if(this.blocked)throw new DOMException('Denied','NotAllowedError');return []}
 },configurable:true})
})
try{
 await enter(p,host)
 await enter(other,host)
 assert(!(await p.locator('footer .accountEntry').isVisible()))
 await click(p,'a.taskLink[href="#press"]')
 await step(p,'phoneOptions');await step(p,'manualArt')
 await wait(p,'#artWords')
 assert((await p.locator('#artWords').inputValue()).includes('巴公房子'))
 await shot(p,'intro',false)
 for(const width of [320,360,375,390,430,768,1024,1440]){
  await size(width,width<500?740:915);await fit()
 }
 await size(390,844)
 await step(p,'copyArt');await expect(p,'#artHint','长按')
 assert(await p.locator('#artWords').evaluate(t=>document.activeElement===t&&t.selectionStart===0&&t.selectionEnd===t.value.length))
 assert.equal(await p.evaluate(()=>navigator.clipboard.readText()),'')
 await step(p,'pastePicture');await expect(p,'#artWarning','选取图片')
 assert(await p.locator(act('pickPicture')).isEnabled())
 assert.equal(counts.upload,0)
 await p.evaluate(()=>{navigator.clipboard.blocked=false})
 console.log('Blocked clipboard: manual selection and album available')
 await leave(p)
 await p.locator('#theme').fill('古德寺')
 await click(p,'[data-i="1"]')
 if(!await p.locator('#motto').isVisible())await click(p,'#moreDesign summary')
 await p.locator('#motto').fill('一窗晴光')
 await click(p,'[data-kind=bag]')
 await ready()
 await shot(p,'before')
 await step(p,'phoneOptions');await step(p,'manualArt');await wait(p,'#artWords')
 const words=await p.locator('#artWords').inputValue()
 assert(words.includes('古德寺')&&words.includes('青绿')&&!words.includes('一窗晴光'))
 assert.equal(await p.locator('#openArt').getAttribute('href'),'https://chatgpt.com/')
 assert.equal(await p.locator('#openArt').getAttribute('rel'),'noopener noreferrer')
 const edited=words+'晨光透过花窗。'
 await p.locator('#artWords').fill(edited)
 await step(p,'copyArt');await expect(p,act('copyArt'),'已复制')
 assert.equal(await p.evaluate(()=>navigator.clipboard.readText()),edited)
 await p.reload({waitUntil:'networkidle'})
 await wait(p,'#artWords')
 assert.equal(await p.locator('#artWords').inputValue(),edited)
 assert.equal(await p.locator('#motto').inputValue(),'一窗晴光')
 assert.equal(await p.locator('[data-kind=bag]').getAttribute('aria-pressed'),'true')
 await p.evaluate(()=>{navigator.clipboard.blocked=false})
 await step(p,'pastePicture');await expect(p,'#artWarning','没找到')
 await p.locator('#newPicture').setInputFiles({name:'invalid.png',mimeType:'image/png',buffer:Buffer.from('bad')})
 await expect(p,'#artWarning','打不开')
 await pick()
 await shot(p,'picked',false)
 await step(p,'usePicture');await expect(p,'#artWarning','请确认')
 assert.equal(counts.upload,0);assert.equal((await desk()).arts.length,0)
 console.log('Private selection and consent, no outgoing prompt, correct style and local draft restored')
 await step(p,'undoArt');await wait(p,'#artWords');await pick()
 await p.locator('#artConsent').check()
 await p.route('**/api/paint/import',r=>r.abort('failed'),{times:1})
 await step(p,'usePicture');await expect(p,'#artWarning','网络')
 assert(await p.locator('#artConsent').isChecked())
 assert(await p.locator('#localArt').isVisible())
 assert.equal((await desk()).arts.length,0)
 assert(await p.locator(act('usePicture')).isEnabled())
 await step(p,'usePicture')
 await p.locator('#dialog').waitFor({state:'hidden'})
 await ready()
 assert.equal(counts.upload,2)
 assert.equal(counts.external,0)
 const book=await desk(),item=book.arts[0]
 assert.equal(item.provider,'ChatGPT · 本人导入')
 assert.equal(item.style,1);assert.equal(item.theme,'古德寺')
 assert.equal(book.arts.length,1)
 assert((await p.locator('[data-i="1"] img').getAttribute('src')).endsWith(item.id))
 assert.equal((await other.request.get(host+'/api/art/'+item.id)).status(),404)
 assert.equal(await p.locator('#motto').inputValue(),'一窗晴光')
 assert.equal(await p.evaluate(()=>sessionStorage.getItem('jiang-an.phone-draft.1')),null)
 await shot(p,'applied')
 await step(p,'save');await expect(p,act('save'),'已收藏')
 await step(p,'formats')
 const path=await save(p,'[data-format=png]','phone-print.png')
 assert(inspectMeta(await readFile(path)).complete)
 await leave(p)
 const result=await desk()
 assert.equal(result.works[0].printId,item.id)
 assert(result.credits[0].holder.includes('本人导入')&&result.credits[0].source.includes(hash(bytes))&&result.credits[0].rights.includes('授权'))
 assert.equal((await p.request.delete(host+'/api/art/'+item.id,{headers:{'X-Jiang-An':'studio'}})).status(),409)
 await step(p,'original');await ready()
 assert(!(await p.locator('[data-i="1"] img').getAttribute('src')).includes(item.id))
 await step(p,'history');await click(p,'[data-paint="0"]');await ready()
 assert((await p.locator('[data-i="1"] img').getAttribute('src')).endsWith(item.id))
 await step(p,'event');await wait(p,'#evTheme')
 assert.equal(await p.locator('#evTheme').inputValue(),'古德寺')
 assert((await p.locator('.picBtn[aria-pressed=true] img').getAttribute('src')).endsWith(item.id))
 await p.locator('[name=venue]').fill('示例画室')
 await step(p,'phoneOptions');await step(p,'manualArt');await wait(p,'#artWords');await step(p,'copyArt');await p.reload({waitUntil:'networkidle'})
 await wait(p,'#artWords')
 assert.equal(await p.locator('[name=venue]').inputValue(),'示例画室')
 await pick();await p.locator('#artConsent').check();await step(p,'usePicture')
 await p.locator('#dialog').waitFor({state:'hidden'})
 await p.locator('#draftMsg').waitFor({state:'hidden'})
 assert.equal((await desk()).arts.length,1)
 await click(p,'#confirmMeet');await wait(p,'.joinTools')
 const ev=(await desk()).events[0]
 assert(!ev.shared&&ev.printId===item.id)
 const poster=await p.request.get(host+'/api/events/'+ev.id+'/poster')
 assert.equal(poster.status(),200)
 assert((await desk()).credits.every(x=>x.holder.includes('本人导入')))
 assert.equal(app.errors.length,0)
 console.log('PASS mobile import, deduplicate, desk, labelled print, original art option, reuse, poster and private shelf')
}catch(e){
 console.error(e.name,e.message.replace(/[0-9a-f-]{20,}/ig,'...').slice(0,200),e.stack.split('\n').filter(l=>l.trim().startsWith('at file')).slice(-2).join(' '))
 await shot(p,'error',false).catch(()=>{})
 process.exitCode=1
}finally{await app.close()}
