// 用户视角走读。比较出图、送检、下载的文件内容，无需账户或外部生成。
import {strict as assert} from 'node:assert'
import {createHash} from 'node:crypto'
import {kit,step,click,wait,act,expect,leave} from './browser-kit.mjs'
const remote=process.env.WEB_TEST_URL
if(remote&&(remote!=='https://jiangan.jidingding.cn'||!process.argv.includes('--fixture')))throw Error('Use an isolated site or explicitly enable temporary designs')
process.env.JIANGAN_PORT='31965'
const app=await kit('studio-tour',{dynamic:true}),{host}=app
const android={isMobile:true,hasTouch:true,locale:'zh-CN',timezoneId:'Europe/Berlin',userAgent:'Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/145.0.0.0 Mobile Safari/537.36'}
const p=await app.tab(390,844,android)
p.setDefaultTimeout(remote?90000:16000)
const sha=bytes=>createHash('sha256').update(bytes).digest('hex')
const go=async path=>p.goto(host+path,{waitUntil:'domcontentloaded'})
const state=async()=>{const r=await p.request.get(host+'/api/desk');assert(r.ok());return r.json()}
const ready=async()=>{
 await wait(p,'#showcase img[src]')
 await p.locator('#pressStatus').waitFor({state:'hidden',timeout:65000})
 await p.locator('#showcase img').first().evaluate(i=>i.decode())
}
const reload=()=>p.reload({waitUntil:'domcontentloaded'})
const download=async sel=>{
 const [d]=await Promise.all([p.waitForEvent('download',{timeout:95000}),click(p,sel)])
 const chunks=[];for await(const s of await d.createReadStream())chunks.push(s)
 const bytes=Buffer.concat(chunks)
 assert(!await d.failure())
 await d.delete()
 return bytes
}
const count=async sel=>p.locator(sel).count()
const ok=async sel=>assert(await p.locator(sel).first().isVisible())
let phase='setup',own=false,requests=0,paint=0,checkHash='',played=0,langPlayed=0
p.on('request',r=>{
 const u=new URL(r.url())
 if(u.pathname==='/api/inspect'){requests++}
 if(u.pathname.includes('/paint'))paint++
})
p.on('response',r=>{
 if(r.ok()&&r.url().includes('/sound/zh-bagong'))played++
 if(r.ok()&&r.url().includes('/sound/en-gude'))langPlayed++
})
try{
 await go('/#press');await ready()
 const first=await state()
 assert(['works','arts','credits','events'].every(k=>!first[k]?.length));own=true
 phase='starting draft'
 await click(p,'[data-kind="magnet"]');await click(p,'#moreDesign summary')
 await p.locator('#motto').fill('好风入怀')
 await step(p,'finishType');await ready()
 await click(p,'#mast nav [href="#home"]');await wait(p,act('sampleTrip'))
 await ok(act('pageLanguage'))
 phase='journey'
 await step(p,'sampleTrip')
 assert.equal(await count('[data-step]'),4)
 const firstVoice=p.waitForResponse(r=>r.ok()&&r.url().includes('/sound/zh-bagong-'),{timeout:60000})
 await step(p,'beginTrip');await wait(p,'.walkMake')
 await firstVoice
 await expect(p,act('play'),'暂停',60000)
 assert(played>0)
 await step(p,'make');await ready()
 assert.equal(await p.locator('#theme').inputValue(),'巴公房子')
 assert.equal(await p.locator('#motto').inputValue(),'')
 assert.equal(await p.locator('.kindButton[aria-pressed=true]').getAttribute('data-kind'),'card')
 assert.equal(await p.locator('.pattern[aria-pressed=true]').getAttribute('data-i'),'0')
 await click(p,'#moreDesign summary');await p.locator('#motto').fill('春来江岸');await step(p,'finishType');await ready()
 await reload();await ready();await ok('.walkBar')
 assert.equal(await p.locator('#motto').inputValue(),'春来江岸')
 phase='same image';console.log('trial restored')
 // 服务器直接检验原稿。手机在显示结果之前不下载或回传印刷稿。
 if(!remote){
  await p.route(host+'/api/print/output',route=>route.fulfill({status:503,json:{error:'本次自测模拟网络中断。'}}),{times:1})
  await step(p,'check');await wait(p,act('tryPiece'))
  await expect(p,'#reviewResult','检查未完成')
  await p.route(host+'/api/print/output',async route=>{
   const real=await route.fetch(),data=await real.json()
   data.preview=Buffer.from('fixture with a damaged preview').toString('base64')
   await route.fulfill({status:200,json:data})
  },{times:1})
  await step(p,'tryPiece');await expect(p,'#reviewResult','预览未显示')
  assert.equal(await count('#progressSummary,'+act('getPiece')+',.reviewPreview img'),0)
  await ok(act('tryPiece'))
 }
 const started=Date.now()
 const [preview]=await Promise.all([
  p.waitForResponse(r=>r.url().endsWith('/api/print/output')&&r.ok(),{timeout:120000}),step(p,remote?'check':'tryPiece')
 ])
 assert(preview.headers()['content-type'].startsWith('application/json'))
 await expect(p,'#progressSummary','检查完成',105000)
 await expect(p,'.findingStripLite','待核对')
 const elapsed=Date.now()-started
 const ledger=(await state()).credits
 assert.equal(ledger.length,1);assert.equal(requests,0)
 checkHash=ledger[0].digest
 const report=await preview.json()
 assert.equal(report.report.digest,checkHash)
 const onScreen=Buffer.from(report.preview,'base64').length
 assert(await p.locator('.reviewPreview img').evaluate(async image=>{
  await image.decode()
  return image.src.startsWith('blob:')&&image.naturalWidth===860
 }))
 assert(onScreen>0&&onScreen<400000)
 if(!remote){
  let sent=0
  const onDownload=()=>sent++
  p.on('download',onDownload)
  await p.route(host+'/api/print/output',route=>route.fulfill({status:200,body:Buffer.from('fixture only'),contentType:'image/png'}),{times:1})
  await step(p,'getPiece');await expect(p,'#reviewResult','需要复查')
  assert.equal(sent,0);p.off('download',onDownload)
  await step(p,'tryPiece');await expect(p,'#progressSummary','检查完成',105000)
 }
 const got=await download(act('getPiece'));assert(sha(got)===checkHash)
 assert(got.length>onScreen)
 console.log('checked in ms',elapsed,'preview bytes',onScreen,'full bytes',got.length,'image uploads',requests)
 if(!remote){
  const before=await state()
  const wrong=await p.request.post(host+'/api/print/output',{headers:{'X-Jiang-An':'studio'},data:{theme:'巴公房子',site:'bagong',kind:'card',style:0,bleed:3,motto:'一张别的画',series:'auto',edition:0,format:'png',checkedDigest:checkHash}})
  assert.equal(wrong.status(),409)
  assert.equal((await state()).credits.length,before.credits.length)
 }
 assert.equal(got.readUInt32BE(16),1819)
 assert.equal(await count('#chooseFiles'),0)
 await step(p,'pieceZoom');await wait(p,'#dialog .pieceLarge');await leave(p)
 await step(p,'pieceBack');await ready()
 assert.equal(await p.locator('#motto').inputValue(),'春来江岸')
 await step(p,'flip');await ready()
 await click(p,'#mast [href="#check"]')
 await expect(p,'#progressSummary','检查完成',100000)
 await expect(p,'.reviewPreview','明信片背面')
 await reload();await expect(p,'#progressSummary','检查完成',100000)
 const n=requests
 await step(p,'pieceDetails');await wait(p,'.checkNow')
 assert.equal(n,requests)
 await step(p,'back');await ready()
 assert.equal(await p.locator('#showcase img').getAttribute('data-use'),'back')
 await step(p,'finishWalk');await wait(p,act('sampleTrip'))
 phase='restore'
 await click(p,'#mast [href="#press"]');await ready()
 assert.equal(await p.locator('#motto').inputValue(),'好风入怀')
 assert.equal(await p.locator('#showcase img').getAttribute('data-use'),'magnet')
 assert.equal(await count('.walkBar'),0)
 assert.equal((await state()).events.length,0)
 console.log('walk pass · played, actual front and back, bytes match, details, reload, previous draft restored')
 phase='English tour'
 await go('/#tour/gude');await wait(p,act('language'));await step(p,'language')
 const otherVoice=p.waitForResponse(r=>r.ok()&&r.url().includes('/sound/en-gude-'),{timeout:60000})
 await step(p,'play');await otherVoice;await expect(p,act('play'),'Pause',65000)
 assert(langPlayed>0)
 await expect(p,act('make'),'Create a souvenir')
 await step(p,'make');await ready();await expect(p,'#pressPlace','Gude Temple')
 await expect(p,act('phoneDraw'),'Draw');await expect(p,act('save'),'Save')
 assert.equal(await p.locator('html').getAttribute('lang'),'en')
 await step(p,'phoneOptions');await expect(p,'#dialog','Choose a season')
 await step(p,'manualArt');await expect(p,'#dialog','Choose image');await leave(p)
 await step(p,'switch-set');await expect(p,'#dialog','Pick an album')
 assert.equal(await count('#dialog [data-album]'),12);await leave(p)
 phase='English editor';console.log('English studio open')
 for(const k of ['bag','magnet','card']){
  await click(p,'[data-kind="'+k+'"]');await ready()
  assert.equal(await p.locator('#showcase img').getAttribute('data-use'),k)
 }
 await click(p,'[data-i="1"].pattern');await ready()
 await click(p,'#moreDesign summary');await p.locator('#motto').fill('Lotus Moon')
 await click(p,'[data-set="bleed"] [data-choice="4"]')
 await step(p,'finishType');await ready()
 await step(p,'inspectSize');await expect(p,'#dialog','Print preview');await step(p,'reverse');await expect(p,'#dialogTitle','Postcard back');await leave(p)
 await step(p,'save');await expect(p,act('save'),'Saved',50000)
 const desk=await state();assert.equal(desk.works.length,1);assert.equal(desk.works[0].motto,'Lotus Moon')
 await reload();await ready()
 assert.equal(await p.locator('#motto').inputValue(),'Lotus Moon')
 await expect(p,act('formats'),'Download');await step(p,'formats')
 assert.equal(await count('#dialog [data-format]'),5)
 const png=await download('[data-format="png"]')
 assert.equal(png.readUInt32BE(16),1843);assert.equal(png.readUInt32BE(20),1335)
 const pdf=await download('[data-format="pdf"]');assert.equal(pdf.subarray(0,5).toString(),'%PDF-')
 await leave(p)
 phase='English return'
 await step(p,'check');await expect(p,'#progressSummary','Check complete',100000)
 await step(p,'pieceDetails');await expect(p,'#dialog','Check details')
 await leave(p);await step(p,'pieceBack');await ready()
 await step(p,'help');await expect(p,'#dialog','Help & privacy');await leave(p)
 await step(p,'backTour');await expect(p,'.tourHeading','Gude Temple');await expect(p,act('play'),'Listen')
 await step(p,'make');await ready()
 assert.equal(await p.locator('#motto').inputValue(),'Lotus Moon')
 await step(p,'save');await expect(p,'.shelf','My designs')
 await step(p,'loadWork');await ready()
 await step(p,'studioLanguage');await expect(p,act('formats'),'下载文件')
 assert.equal(await p.locator('#motto').inputValue(),'Lotus Moon')
 await step(p,'studioLanguage');await ready();await expect(p,act('formats'),'Download')
 assert.equal(await count('.mastEnd'),1)
 assert.equal(paint,0);assert.equal(requests,0)
 assert.deepEqual(app.errors,[])
 console.log('English pass · narration, 12 albums, artwork controls, 3 products, caption, sizes, save, PNG and PDF, restore, return to tour, no new drawing')
}catch(e){
 console.error('stage failed',phase,e.name,e.message?.slice(0,110).replace(/[\\/\w-]{25,}/g,'…'),e.stack?.split('\n').find(l=>l.includes('passage-run.mjs'))?.split('passage-run.mjs').pop());process.exitCode=1
}finally{
 try{
  if(own){
   const list=await state()
   const remove=async url=>{
    const r=await p.request.delete(host+url,{headers:{'X-Jiang-An':'studio'}})
    if(!r.ok())throw Error('test cleanup failed')
   }
   for(const w of list.works)if(w.theme==='古德寺'&&w.motto==='Lotus Moon')await remove('/api/print/'+w.id)
   for(const x of list.credits)if(/巴公房子|古德寺/.test(x.title)&&/^[a-f0-9]{64}$/.test(x.digest))await remove('/api/credits/'+x.digest)
   const clean=await state()
   assert(['works','arts','events','credits'].every(k=>!clean[k]?.length))
   console.log('test desk empty')
  }
 }finally{await app.close()}
}
