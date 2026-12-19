import {dataUrl} from './lib/image-uri.mjs'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import {spawn} from 'node:child_process'
import {fileURLToPath,pathToFileURL} from 'node:url'
import express from 'express'
import sharp from 'sharp'
import QRCode from 'qrcode'
import {randomUUID} from 'node:crypto'
import edition from './edition.json' with {type:'json'}
import {base,csv,builtin,proofPdf,visibleCopy} from './lib/render.mjs'
import {hash,inspectMeta,withLabel,labelFor} from './lib/label.mjs'
import {modelStatus,illustrate,modeNames,PublicError,publicText,checkConnection,closeConnections} from './lib/model.mjs'
import {walls,errors,website,renderFile,serverListen,lanDoor,guestRoutes} from './lib/doors.mjs'
import {records} from './lib/records.mjs'
import {artKey,gallery} from './public/collections.mjs'
import {motifs} from './public/albums.mjs'
const has=n=>edition.modules.includes(n)
const reject=(m,n)=>{throw new PublicError(m,n)}
const send=(res,b,mime,n)=>{
  if(n)res.set('Content-Disposition',"attachment; filename*=UTF-8''"+encodeURIComponent(n))
  return res.type(mime).send(b)
}
const bin=express.raw({type:'application/octet-stream',limit:25*1024*1024})
const checked=(fn)=>async(q,r)=>fn(q.body||{},r,q)
const cache=new Map()
async function small(key,make){
 if(cache.has(key))return cache.get(key)
 const now=await make()
 if(cache.size>=45)cache.delete(cache.keys().next().value)
 cache.set(key,now)
 return now
}
function fullUrl(req,key){return 'http://'+req.headers.host+'/e/'+key}
export async function createSite({port=edition.port,home,clock=Date.now,qaLan=false,standalone=false}={}){
 const root=home||path.join(process.env.JIANGAN_HOME||path.join(process.env.LOCALAPPDATA||os.homedir(),'JiangAnShiguang'),edition.store)
 const store=records(root)
 const app=express()
 const loc={ip:'127.0.0.1',port}
 walls(app,false,()=>loc)
 const svc={}
 let exiting=false
 if(standalone)app.post('/api/quit',(q,r)=>{
   if(q.body?.confirm!==true)reject('请确认退出。')
   if(exiting)return r.json({ok:true})
   exiting=true
   r.once('finish',()=>setTimeout(async()=>{try{await close()}finally{process.exit(0)}},350))
   r.json({ok:true})
 })
 checkConnection()
 let lane=null,timer=null,closeVoice=()=>{}
 const source=cfg=>{
   const a=store.getArt(cfg.printId)
   if(a&&a.style!==cfg.style)reject('画稿和主题款式不一致。')
   return a
 }
 const artids=(value,cfg)=>{
   const keys=[0,1,2].map((_,i)=>typeof value?.[i]==='string'?value[i]:'')
   keys[cfg.style]=cfg.printId||keys[cfg.style]
   return keys.map((id,i)=>{const a=store.getArt(id);if(a&&a.style!==i)reject('请重新选择画稿。');return a?.id||''})
 }
 const enabledArt=has(22)||has(24)
 const guide=has(23)?await import('./lib/guide.mjs'):null
 app.get('/api/connection',async(q,r)=>{await checkConnection(true);r.json(modelStatus())})
 app.get('/api/status',(q,r)=>r.json({name:edition.name,modules:edition.modules,standalone,home:edition.home,version:edition.version,models:modelStatus(),speech:!!svc.ears?.ready(),lane:lane?.status(),time:clock()}))
 app.get('/api/desk',(q,r)=>r.json({works:has(22)?store.works():[],arts:enabledArt?store.artList():[],events:svc.events?.allEvents()||[],credits:has(25)?store.credits():[]}))
 if(enabledArt){
   app.get('/api/album/:key.jpg',async(q,r)=>{
    if(!Object.hasOwn(gallery,q.params.key))reject('未找到画稿。',404)
    const b=await small('album:'+q.params.key,()=>sharp(builtin(q.params.key)).resize({width:444}).jpeg({quality:91}).toBuffer())
    r.set('Cache-Control','private, max-age=3600').type('jpeg').send(b)
   })
   let busy=0
   app.post('/api/paint',checked(async({theme,style,site,confirm,brief},res)=>{
     if(!confirm)reject('请先确认只使用公开主题。')
     const safe=publicText(theme,has(24)?20:16)
     if(!safe)reject('请改用不含私人信息的公开主题。')
     if(busy>=3)reject('画稿正在创作，请稍候。',429)
     const motif=guide?.index[site]?.motif||(Object.hasOwn(motifs,site)?motifs[site]:'')||'汉口的老街窗影、梧桐、江岸渡船或茶花，以及契合主题的代表性物件'
     busy++
     try{
       const bytes=await illustrate(safe,motif,style,brief)
       const id=store.paint(safe,style,bytes,modeNames.art)
       res.json({id,style,theme:safe})
     }finally{busy--}
   }))
   app.get('/api/art/:id',async(q,r)=>{
    const a=store.getArt(q.params.id)
    const b=await small(a.id,()=>sharp(a.bytes).resize({width:980}).jpeg({quality:90}).toBuffer())
    r.type('jpeg').send(b)
   })
 }
 if(guide){
   const {references}=await import('./lib/walks.mjs')
   svc.ears=await import('./lib/voice.mjs')
   closeVoice=svc.ears.closeVoice
   app.get('/api/tour',(q,r)=>r.json({sites:guide.publicWalks(),references}))
   app.post('/api/ask',checked(async(b,r)=>r.json(await guide.answer(b))))
   app.post('/api/listen',express.raw({type:'application/octet-stream',limit:980000}),async(q,r)=>r.json({text:await svc.ears.transcribe(q.body)}))
   app.get('/api/citations',(q,r)=>{
     const rows=[['地点','讲解编号','中文讲解','English','发布单位','出处','查找位置','原文','核对日']]
     for(const w of guide.publicWalks())for(const f of w.facts)for(const link of f.refs){
       const src=references[link]
       rows.push([w.name,f.id,f.zh,f.en,src.unit,src.title,src.where,src.url,'2026-12-18'])
     }
     send(r,csv(rows),'text/csv','江岸老街-逐条出处.csv')
   })
 }
 if(has(22)){
  const press=await import('./lib/press.mjs')
  const track=x=>{
   if(!has(25))return
   return store.autoCredit({title:press.printName(x),bytes:x.png,id:x.id,holder:'江岸拾光 · '+x.source,source:[x.motif,x.secondary,x.kind==='back'?'原创背面排版':x.src].filter(Boolean).join(' / ')})
  }
  app.post('/api/print/preview',checked(async(b,r)=>{
    const cfg=press.normalize(b,true),custom=source(cfg)
    const key='view:'+JSON.stringify(cfg)
    const bytes=await small(key,async()=>{const {png}=await press.makePrint(cfg,{max:880,custom});return sharp(png).jpeg({quality:93,chromaSubsampling:'4:4:4'}).toBuffer()})
    send(r,bytes,'image/jpeg')
  }))
  app.post('/api/print/save',checked(async(b,r)=>{
   const cfg=press.normalize(b)
   const paints=artids(b.paints,cfg)
   const id=typeof b.id==='string'&&store.works().some(w=>w.id===b.id)?b.id:undefined
   r.json(store.saveWork({...cfg,paints,id}))
  }))
  app.delete('/api/print/:id',(q,r)=>{store.removeWork(q.params.id);r.json({ok:true})})
  let job=false
  app.post('/api/print/output',checked(async(b,r)=>{
   const cfg=press.normalize(b,true),custom=source(cfg)
   if(job&&b.format==='zip')reject('上一套还在打包，请稍候。',429)
   if(b.format==='zip'){
    const ids=artids(b.paints,cfg)
    job=true
    try{
     const ready=[]
     const bytes=await press.allPrints(cfg,i=>store.getArt(ids[i]),x=>ready.push(x))
     ready.forEach(track)
     return send(r,bytes,'application/zip',press.cleanName(cfg.theme)+'-九款打样.zip')
    }finally{job=false}
   }
   const x=await press.makePrint(cfg,{custom,pattern:b.format==='pattern'})
   const file=press.printName(x)
   if(b.format==='pdf'){
     const parts=[x]
     if(cfg.kind==='card')parts.push(await press.makePrint({...cfg,kind:'back'},{custom}))
     const pdf=await proofPdf(parts,file);parts.forEach(track)
     return send(r,pdf,'application/pdf',file+'.pdf')
   }
   if(b.format==='source')return send(r,csv([press.columns,press.printFacts(x)]),'text/csv',file+'-来源.csv')
   track(x);return send(r,x.png,'image/png',file+'.png')
  }))
 }
 if(has(24)){
  const a=await import('./lib/activities.mjs')
  const poster=await import('./lib/invite.mjs')
  const events=a.eventsDB(store.db,clock)
  svc.events=events
  const service={...events,calendar:a.calendar,thumbnail:async e=>{
    const art=source(e)
    return small('guest:'+(e.printId||artKey(e)),()=>sharp(art?.bytes||builtin(artKey(e))).resize(720).jpeg({quality:91}).toBuffer())
  }}
  events.tick();timer=setInterval(()=>{try{events.tick()}catch{console.error('本机提醒写入失败，请检查可用空间。')}},1600);timer.unref()
  lane=lanDoor(service,qaLan?0:edition.port+100,qaLan)
  guestRoutes(app,service,()=>loc)
  const info=(key,req)=>{
    const url=lane.status().url
    return {entry:fullUrl(req,key),shared:url?url+'/e/'+key:''}
  }
  const get=(key,q)=>({...events.host(key),...info(key,q)})
  app.post('/api/lan',checked(async(b,r)=>{
   if(b.open&&b.confirm!==true)reject('请确认可信网络。')
   const status=b.open?await lane.start(b.ip):await lane.stop()
   r.json(status)
  }))
  app.post('/api/plan',checked((body,r)=>{const e=a.eventInput(body,clock());r.json(a.plan(e))}))
  app.post('/api/event-draft',checked(async(body,r)=>{
   const e=a.eventInput(body,clock())
   const custom=source(e)?.bytes
   const x=await poster.makePoster({...e,id:'draft'},custom,'',780)
   const jpeg=await sharp(x.png).jpeg({quality:92,chromaSubsampling:'4:4:4'}).toBuffer()
   r.json({plan:a.plan(e),src:dataUrl(jpeg)})
  }))
  app.post('/api/idea',checked(async(b,r)=>{if(!b.confirm)reject('请确认公开的活动主题。');r.json(await a.makeIdea(b))}))
  app.post('/api/wording',checked(async(b,r)=>{if(!b.confirm)reject('请确认公开的活动主题。');r.json({copy:await a.makeCopy(b.theme,b.format,b.brief)})}))
  app.post('/api/events',checked((body,r,q)=>{
    source(a.eventInput(body,clock()))
    const e=events.create(body)
    r.json(get(e.id,q))
  }))
  app.get('/api/events/:id',(q,r)=>r.json(get(q.params.id,q)))
  app.post('/api/events/:id',checked((b,r,q)=>{
   const key=q.params.id
   if(b.action==='edit')source(a.eventInput(b,clock()))
   const result=b.action==='check'?events.check(key,b.code,b.value!==false):events.update(key,b)
   return r.json(result.removed?result:get(key,q))
  }))
  app.get('/api/events/:id/qr',async(q,r)=>{
   const url=info(events.load(q.params.id).id,q).shared
   if(!url)reject('开启同网报名后再扫码。',409)
   r.type('png').send(await QRCode.toBuffer(url,{width:480,margin:4,errorCorrectionLevel:'M',color:{dark:'#103a32'}}))
  })
  app.get('/api/events/:id/:file',async(q,r)=>{
   const {id,file}=q.params
   const e=get(id,q)
   const name=poster.posterName(e)
   if(['plan','summary'].includes(file)){
     if(file==='summary'&&e.status!=='ended')reject('结束后可生成小结。')
     const title=e.theme+(file==='plan'?'-策划案':'-活动小结')
     return send(r,await proofPdf([poster.paper(e,file)],title),'application/pdf',title+'.pdf')
   }
   if(file==='copy')return send(r,'\ufeff'+e.plan.copy+(e.shared&&e.status!=='ended'?'\n同网报名　'+e.shared:''),'text/plain',poster.posterName(e)+'-文案.txt')
   if(!['preview','poster','pdf'].includes(file))reject('文件不存在。',404)
   const custom=source(e)?.bytes
   const url=e.status==='ended'?'':e.shared
   if(file==='preview')return send(r,await small('poster:'+JSON.stringify([e.id,e.start,e.duration,e.cap,e.venue,e.host,e.style,e.theme,e.printId,e.format,e.series,url]),async()=>{
      const v=await poster.makePoster(e,custom,url,990)
      return sharp(v.png).jpeg({quality:94}).toBuffer()
   }),'image/jpeg')
   const x=await poster.makePoster(e,custom,url)
   if(has(25))store.autoCredit({title:name,bytes:x.png,id:x.id,source:'江岸拾光活动邀请函 / '+e.theme+' / 主办方提供活动要素 / 自制排版',holder:custom?'江岸拾光 · '+modeNames.art:'江岸拾光 · ChatGPT 内置绘图'})
   if(file==='pdf')return send(r,await proofPdf([x],name),'application/pdf',name+'.pdf')
   return send(r,x.png,'image/png',name+'.png')
  })
 }
 if(has(25)){
  const vision=await import('./lib/vision.mjs')
  app.post('/api/inspect',bin,async(q,r)=>{
    const b=q.body
    const info=await vision.assertImage(b)
    const meta=inspectMeta(b)
    const digest=hash(b)
    const visible=await vision.inspectVisible(b)
    r.json({digest,meta,visible,width:info.width,height:info.height,record:store.read(digest)})
  })
  app.post('/api/review',bin,async(q,r)=>{
    if(q.headers['x-share']!=='public-only')reject('请确认图片可公开且不含个人资料。')
    r.json(await vision.secondLook(q.body))
  })
  app.post('/api/label',bin,async(q,r)=>{
   const b=q.body
   await vision.assertImage(b)
   const old=inspectMeta(b)
   if(old.locked)reject('已有标识、受保护或只读格式，保留原件。',409)
   if(q.headers['x-ownership']!=='confirmed')reject('请先核对作品来源与授权。')
   const producer=decodeURIComponent(String(q.headers['x-producer']||'')).trim()
   const id=String(q.headers['x-work-id']||'').trim()||'JA-'+randomUUID()
   const type=q.headers['x-kind']||'1'
   const meta=labelFor(producer,id,type)
   const add=q.headers['x-visible']==='append'
   if(add&&type!=='1')reject('请确认作品属于生成内容后再添加画面标识。')
   const input=add?await visibleCopy(b):b
   const result=withLabel(input,meta)
   const desc=inspectMeta(result)
   if(!desc.complete||desc.hidden.ProduceID!==id||hash(result)===hash(b))reject('复核失败，原件未改动。',500)
   const ext=desc.kind
   r.setHeader('X-Checked-Digest',hash(result))
   send(r,result,ext==='png'?'image/png':'image/jpeg','作品-已标识.'+ext)
  })
  app.post('/api/credits',checked((body,r)=>r.json(store.write(body))))
  app.delete('/api/credits/:hash',(q,r)=>{store.removeCredit(q.params.hash);r.json({ok:true})})
  app.get('/api/credits',(q,r)=>r.json(store.credits()))
  app.get('/api/credits.csv',(q,r)=>send(r,store.table(),'text/csv','江岸拾光-素材来源登记表.csv'))
 }
 app.get('/',(q,r)=>renderFile(r,'index.html'))
 app.get('/brush.ttf',(q,r)=>r.sendFile(path.join(base,'fonts','MaShanZheng-Regular.ttf')))
 app.use(express.static(website,{index:false,redirect:false,etag:true,maxAge:'1h',setHeaders:r=>r.setHeader('Cache-Control','private, no-cache, must-revalidate')}))
 errors(app)
 const srv=await serverListen(app,loc.ip,port)
 loc.port=srv.address().port
 const url='http://127.0.0.1:'+loc.port
 const close=async()=>{
  if(timer)clearInterval(timer)
  closeVoice();closeConnections()
  if(lane)await lane.stop()
  srv.closeAllConnections()
  await new Promise(f=>srv.close(f))
  store.close()
 }
 return {url,close}
}
if(path.resolve(process.argv[1]||'')===fileURLToPath(import.meta.url)){
 const port=Number(process.env.JIANGAN_PORT||edition.port)
 const open=url=>{
   if(process.argv.includes('--open')&&process.platform==='win32'){
     const x=spawn('rundll32.exe',['url.dll,FileProtocolHandler',url],{windowsHide:true,stdio:'ignore',detached:true})
     x.unref()
   }
 }
 try{
   const host=await createSite({port,standalone:true})
   console.log('\n  江岸拾光   '+host.url+'\n  窗口保持打开，可最小化。关掉窗口即停止本次服务。\n')
   open(host.url)
   for(const name of ['SIGINT','SIGTERM'])process.on(name,async()=>{await host.close();process.exit(0)})
 }catch(e){
   if(e.code==='EADDRINUSE'){
    try{const u='http://127.0.0.1:'+port
     const stat=await fetch(u+'/api/status',{redirect:'error',signal:AbortSignal.timeout(2500)}).then(r=>r.json())
     if(stat.name===edition.name&&stat.version===edition.version&&stat.modules?.join()===edition.modules.join()){open(u);process.exit(0)}
    }catch{}
   }
   console.error('启动未完成，请关闭同一套程序的旧窗口再试。')
   if(process.env.JIANGAN_QA==='1')console.error(e.name,e.code||'')
   process.exit(1)
 }
}
