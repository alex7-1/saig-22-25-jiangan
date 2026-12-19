// 仅用新建的虚构浏览器书案。普通验收显式指定套印，已授权实画才使用另一选项。
import {strict as assert} from 'node:assert'
import {createRequire} from 'node:module'
import {readFile} from 'node:fs/promises'
import {kit,step,wait,act,leave} from './browser-kit.mjs'
import {inspectMeta} from '../app/lib/label.mjs'
const {PDFDocument}=createRequire(new URL('../app/server.mjs',import.meta.url))('pdf-lib')
const imprint=process.argv[2]==='--imprint'
if(process.env.WEB_TEST_URL!=='https://jiangan.jidingding.cn'||!imprint&&process.argv[2]!=='--single-approved')throw Error('请核对验收范围')
const purpose=imprint?'套印':'新绘'
const app=await kit(imprint?'imprint-check':'open-check')
const {host,tab,save,shot}=app
const opts={isMobile:true,hasTouch:true,locale:'zh-CN',userAgent:'Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/145.0.0.0 Mobile Safari/537.36'}
const p=await tab(390,844,opts),q=await tab(380,780,opts)
p.setDefaultTimeout(58000)
const get=async(t,path)=>{
 const r=await t.request.get(host+path,{timeout:35000})
 if(!r.ok())throw Error('read HTTP '+r.status())
 return r.json()
}
const remove=async path=>{
 const r=await p.request.delete(host+'/api/'+path,{headers:{'X-Jiang-An':'studio'},timeout:28000})
 if(!r.ok())throw Error('cleanup HTTP '+r.status())
}
const desk=()=>get(p,'/api/desk')
const empty=d=>['works','arts','credits','events'].every(k=>Array.isArray(d[k])&&!d[k].length)
const ready=async()=>{
 await p.locator('#pressStatus').waitFor({state:'hidden',timeout:60000})
 await wait(p,'#showcase img[src]')
 await p.locator('#showcase img').evaluate(i=>i.decode())
}
const theme='巴公房子冬梅'
if(imprint)await p.route(host+'/api/studio/paint',route=>route.request().postDataJSON().fast===true?route.continue():route.abort())
let state='setup',own='',count=0,job='',current='',finished=false
p.on('request',req=>{
 if(req.url()===host+'/api/studio/paint'){count++;job=req.postDataJSON().id}
})
p.on('response',async r=>{
 if(r.url().startsWith(host+'/api/studio/status?')||r.url()===host+'/api/studio/paint'){
  try{
   const body=await r.json()
   const next=body.job||body
   if(next?.stage&&next.stage!==current){current=next.stage;console.log('progress',current,!!next.live)}
  }catch{}
 }
})
try{
 await p.goto(host+'/#press',{waitUntil:'domcontentloaded',timeout:60000})
 await wait(p,'#theme')
 const a=await get(p,'/api/status')
 const built=JSON.parse(await readFile(new URL('../cache/web-app/edition.json',import.meta.url),'utf8'))
 assert.match(built.version,/^\d+\.\d+\.\d+$/)
 assert.equal(a.version,built.version,'请先核对本机构建和正式版本')
 assert(a.studio.open&&!a.studio.paired&&(imprint||a.studio.fresh)&&!a.studio.job)
 assert(a.artSpace&&empty(await desk()))
 own=a.artSpace
 assert.equal(await p.locator('#writeInk').count(),0)
 assert.equal(await p.locator(act('phoneDraw')).innerText(),'画一张')
 await p.locator('#theme').fill(theme)
 await ready()
 state='paint'
 const begin=Date.now()
 if(imprint){
  await step(p,'phoneOptions')
  await p.locator('[data-season="3"]').click()
  assert.equal(await p.locator('#writeInk').count(),0)
  await step(p,'fastArt')
 }else await step(p,'phoneDraw')
 await p.waitForFunction(()=>/新绘|套印/.test(document.querySelector('#seriesName')?.textContent)||document.querySelector('.inkWarn'),undefined,{timeout:965000})
 assert.equal(count,1)
 assert(job)
 const {job:result}=await get(p,'/api/studio/status?id='+encodeURIComponent(job))
 assert(result?.stage==='done')
 finished=true
 console.log('single tap',Math.round((Date.now()-begin)/1000),'seconds','new',result.live,'plate',result.plate,'season',result.season)
 assert.equal(result.live,!imprint)
 assert.equal(result.theme,theme)
 await ready()
 const d=await desk()
 assert.equal(d.arts.length,1)
 assert(d.arts[0].provider.includes(purpose)&&d.arts[0].id===result.art.id)
 if(imprint)assert.equal(await p.locator('#motto').getAttribute('placeholder'),'雪落红砖，梅开窗前')
 assert.equal(await p.getByText('问题反馈',{exact:true}).count(),0)
 assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
 await shot(p,'real-press',false)
 state='private'
 const other=await get(q,'/api/status')
 assert(other.artSpace&&other.artSpace!==own)
 assert.equal((await q.request.get(host+'/api/art/'+result.art.id)).status(),404)
 assert(!(await get(q,'/api/studio/status?id='+encodeURIComponent(job))).job)
 state='download'
 await step(p,'formats')
 const png=await save(p,'[data-format=png]','winter.png')
 await leave(p)
 const pdf=await save(p,act('pdf'),'winter.pdf')
 const b=await readFile(png)
 assert(inspectMeta(b).complete)
 const doc=await PDFDocument.load(await readFile(pdf))
 assert.equal(doc.getPageCount(),2)
 const size=doc.getPage(0).getSize()
 console.log('PNG',b.readUInt32BE(16),b.readUInt32BE(20),'PDF',doc.getPageCount(),'pages',Math.round(size.width*25.4/72),Math.round(size.height*25.4/72),'mm')
 assert((await desk()).credits.some(c=>c.holder.includes(purpose)))
 assert.equal(app.errors.length,0)
 console.log('PASS',purpose,'private shelf, print front and back and PNG label')
}catch(e){
 console.error('FAIL',state,e.name,String(e.message).replace(/[a-z_0-9-]{15,}/ig,'…').slice(0,200),e.stack?.split('\n').filter(l=>l.trim().startsWith('at file')).slice(-2).join(' '))
 process.exitCode=1
}finally{
 try{
  if(own&&count&&finished){
   if((await get(p,'/api/status')).artSpace!==own)throw Error('本次临时书案已改变')
   const d=await desk()
   if(d.events.length||d.works.length||d.arts.length!==1||d.arts[0].theme!==theme)throw Error('本次测试作品未识别')
   for(const c of d.credits)await remove('credits/'+c.digest)
   await remove('art/'+d.arts[0].id)
   assert(empty(await desk()))
   console.log('test shelf empty')
  }
 }finally{await app.close()}
}
