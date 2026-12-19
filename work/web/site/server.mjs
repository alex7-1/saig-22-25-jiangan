import {dataUrl} from './lib/image-uri.mjs'
import fs from 'node:fs'
import {origin,owner,production} from './lib/context.mjs'
import path from 'node:path'
import {line,inspect} from './lib/workers.mjs'
import {fileURLToPath} from 'node:url'
import express from 'express'
import sharp from 'sharp'
import QRCode from 'qrcode'
import {randomUUID} from 'node:crypto'
import edition from './edition.json' with {type:'json'}
import {base,csv,builtin,proofPdf,visibleCopy} from './lib/render.mjs'
import {hash,inspectMeta,withLabel,labelFor} from './lib/label.mjs'
import {modelStatus,illustrate,modeNames,PublicError,publicText,checkConnection,closeConnections} from './lib/model.mjs'
import {walls,errors,website,renderFile,serverListen,guestRoutes,calendarFile} from './lib/doors.mjs'
import {bridge} from './lib/relay.mjs'
import {openStudio} from './lib/edition.mjs'
import {paperBundle} from './lib/archive.mjs'
import {pictureImport,importedArt,declaration} from './lib/phone-art.mjs'
import {library} from './lib/shelves.mjs'
import {artKey,gallery} from './public/collections.mjs'
import {motifs} from './public/albums.mjs'
import {printRights} from './public/prints.mjs'
const usageOf=src=>src===importedArt?declaration:src?.includes('套印')?printRights:undefined
// 生产站沿用同机已安装的活动形象服务，本机不复制服务文件。
const ttLooks=production&&fs.existsSync('/opt/saig-tuntun/v3/people.cjs')?(await import('/opt/saig-tuntun/v3/people.cjs')).default:null
const has=n=>edition.modules.includes(n)
const reject=(m,n)=>{throw new PublicError(m,n)}
const send=(res,b,mime,n)=>{
  if(n)res.set('Content-Disposition',"attachment; filename*=UTF-8''"+encodeURIComponent(n))
  if(b.length>1024*1024){
    res.set('X-Accel-Limit-Rate','253952')
    res.locals.renderDone?.()
  }
  return res.type(mime).send(b)
}
const bin=express.raw({type:'application/octet-stream',limit:25*1024*1024})
const checked=(fn)=>async(q,r)=>fn(q.body||{},r,q)
const cache=new Map()
async function small(key,make){
 if(!key.startsWith('album:'))key=owner()+':'+hash(Buffer.from(key))
 if(cache.has(key))return cache.get(key)
 const now=await make()
 if(cache.size>=12)cache.delete(cache.keys().next().value)
 cache.set(key,now)
 return now
}
export async function createSite({port=Number(process.env.JIANGAN_PORT||edition.port),home,clock=Date.now}={}){
 const root=home||process.env.JIANGAN_HOME||process.env.STATE_DIRECTORY
 if(!root)throw Error('Missing private state directory')
 sharp.cache(false);sharp.concurrency(1)
 const app=express()
 const svc={}
 let closeVoice=()=>{}
 walls(app)
 const shelves=library(app,root,clock)
 const {store}=shelves
 line(app)
 bridge(app,shelves)
 const studio=openStudio(app,{root,clock,shelves})
 app.get('/healthz',(q,r)=>r.json({status:'ok',release:edition.version}))
 app.get('/art/:key.png',(q,r,next)=>{
   if(!/^[a-z0-9-]+$/.test(q.params.key))return r.status(404).end()
   const file=path.join(base,'previews',q.params.key+'.webp')
   if(!fs.existsSync(file))return production?r.status(404).end():next()
   r.set('Cache-Control','public, max-age=604800').sendFile(file)
 })
 app.get('/creator.zip',(q,r)=>r.set('X-Accel-Limit-Rate','243712').download(path.join(base,'..','jiangan-connect.zip'),'江岸拾光-连接创作.zip'))
 const source=cfg=>{
   const a=cfg.printId?store.getArt(cfg.printId):null
   if(a&&a.style!==cfg.style)reject('画稿和主题款式不一致。')
   return a
 }
 const artids=(value,cfg)=>{
   const keys=[0,1,2].map((_,i)=>typeof value?.[i]==='string'?value[i]:'')
   keys[cfg.style]=cfg.printId||keys[cfg.style]
   return keys.map((id,i)=>{const a=id?store.getArt(id):null;if(a&&a.style!==i)reject('请重新选择画稿。');return a?.id||''})
 }
 const enabledArt=has(22)||has(24)
 const guide=has(23)?await import('./lib/guide.mjs'):null
 app.get('/api/connection',async(q,r)=>{await checkConnection(true);r.json(modelStatus())})
 app.get('/api/status',(q,r)=>r.json({name:edition.name,modules:edition.modules,standalone:false,home:edition.home,version:edition.version,models:modelStatus(),studio:studio.status(),speech:!!svc.ears?.ready(),online:true,time:clock(),artSpace:shelves.artSpace(),hasDesk:shelves.has()}))
 app.get('/api/desk',(q,r)=>r.json({works:has(22)?store.works():[],arts:enabledArt?store.artList():[],events:svc.events?.allEvents().map(e=>({...e,shared:shelves.show(e.id)}))||[],credits:has(25)?store.credits():[]}))
 if(enabledArt){
   pictureImport(app,shelves)
   app.get('/api/album/:key.jpg',async(q,r)=>{
    if(!Object.hasOwn(gallery,q.params.key))reject('未找到画稿。',404)
    const pathTo=path.join(base,'previews',q.params.key+'.jpg')
    if(fs.existsSync(pathTo))return r.set('Cache-Control','public, max-age=604800').sendFile(pathTo)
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
   app.delete('/api/art/:id',(q,r)=>{
    if(!shelves.has())reject('未找到画稿。',404)
    const id=q.params.id
    if(!store.getArt(id))reject('未找到画稿。',404)
    if(store.works().some(w=>w.printId===id||w.paints?.includes(id))||shelves.events.allEvents().some(e=>e.printId===id))reject('这张画稿还有作品或活动在用，请先更换。',409)
    store.removeArt(id)
    r.json({ok:true})
   })
   app.get('/api/art/:id',async(q,r)=>{
    if(!shelves.has())reject('未找到画稿。',404)
    const a=store.getArt(q.params.id)
    const b=await small(a.id,()=>sharp(a.bytes).rotate().resize({width:980,height:980,fit:'inside'}).flatten({background:'#fff9eb'}).jpeg({quality:90}).toBuffer())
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
 const vision=has(25)?await import('./lib/vision.mjs'):null
 async function examine(bytes){
  const info=await vision.assertImage(bytes)
  const meta=inspectMeta(bytes),digest=hash(bytes),visible=await inspect(bytes)
  return {digest,meta,visible,width:info.width,height:info.height}
 }
 if(has(22)){
  const press=await import('./lib/press.mjs')
  const track=x=>{
   if(!has(25))return
   return store.autoCredit({title:press.printName(x),bytes:x.png,id:x.id,holder:'江岸拾光 · '+x.source,rights:usageOf(x.source),source:[x.motif,x.secondary,x.kind==='back'?'原创背面排版':x.src].filter(Boolean).join(' / ')})
  }
  app.post('/api/print/preview',checked(async(b,r)=>{
    const cfg=press.normalize(b,true),custom=source(cfg)
    const key='view:'+JSON.stringify(cfg)
    const bytes=await small(key,async()=>{const {png}=await press.makePrint(cfg,{max:880,custom});return sharp(png).webp({quality:84,smartSubsample:true,effort:3}).toBuffer()})
    send(r,bytes,'image/webp')
  }))
  app.post('/api/print/save',checked(async(b,r)=>{
   const cfg=press.normalize(b)
   const paints=artids(b.paints,cfg)
   const id=typeof b.id==='string'&&store.works().some(w=>w.id===b.id)?b.id:undefined
   r.json(store.saveWork({...cfg,paints,id}))
  }))
  app.delete('/api/print/:id',(q,r)=>{store.removeWork(q.params.id);r.json({ok:true})})

  app.post('/api/print/output',checked(async(b,r)=>{
   const cfg=press.normalize(b,true),custom=source(cfg)

   if(b.format==='zip'){
    const ids=artids(b.paints,cfg)
    r.set('Content-Disposition',"attachment; filename*=UTF-8''"+encodeURIComponent(press.cleanName(cfg.theme)+'-九款打样.zip'))
    return paperBundle(r,dest=>press.allPrints(cfg,i=>store.getArt(ids[i]),track,dest))
   }
   const x=await press.makePrint(cfg,{custom,pattern:b.format==='pattern'})
   const file=press.printName(x)
   // 走读自查在排版处直接检验完整原稿。只返回轻量预览，下载时重新核对字节。
   if(b.format==='check'&&vision){
    if(r.destroyed)return
    const report=await examine(x.png)
    if(r.destroyed)return
    const preview=await sharp(x.png).resize({width:860,height:860,fit:'inside',withoutEnlargement:true}).webp({quality:86}).toBuffer()
    if(r.destroyed)return
    const record=track(x)
    return r.json({report:{...report,record},preview:preview.toString('base64')})
   }
   if(b.checkedDigest!==undefined&&(b.format!=='png'||typeof b.checkedDigest!=='string'||b.checkedDigest!==hash(x.png))){
    reject('画稿已更新，请重新检查。',409)
   }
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
  const events=shelves.events
  svc.events=events
  const service={load:events.load,
    guest:(id,pass)=>({...events.guest(id,pass),preview:!shelves.show(id)}),
    join:(id,body,pass)=>{
     if(!shelves.show(id))reject('报名还未开放。',409)
     return events.join(id,body,pass)
    },
    ticket:events.ticket,calendar:a.calendar,thumbnail:async e=>{
    const art=source(e)
    return small('guest:'+(e.printId||artKey(e)),()=>sharp(art?.bytes||builtin(artKey(e))).rotate().resize({width:720,height:720,fit:'inside'}).flatten({background:'#fff9eb'}).jpeg({quality:91}).toBuffer())
  }}
  guestRoutes(app,service)
  const info=key=>{
    const url=origin+'/e/'+key
    return {entry:url,shared:shelves.show(key)?url:''}
  }
  const get=key=>({...events.host(key),...info(key)})
  app.post('/api/plan',checked((body,r)=>{const e=a.eventInput(body,clock());r.json(a.plan(e))}))
  app.post('/api/event-draft',checked(async(body,r)=>{
   const e=a.eventInput(body,clock())
   const custom=source(e)?.bytes
   const x=await poster.makePoster({...e,id:'draft'},custom,'',780)
   const jpeg=await sharp(x.png).jpeg({quality:92,chromaSubsampling:'4:4:4'}).toBuffer()
   r.json({plan:a.plan(e),src:dataUrl(jpeg)})
  }))
  app.post('/api/idea',checked(async(b,r)=>{if(!b.confirm)reject('请确认公开的活动主题。');r.json(await a.makeIdea(b))}))
  app.post('/api/wording',checked(async(b,r)=>{if(!b.confirm)reject('请确认公开的活动主题。');r.json({copy:await a.makeCopy(b.theme,b.format,b.brief,b.original)})}))
  app.post('/api/events',checked((body,r,q)=>{
    source(a.eventInput(body,clock()))
    const e=events.create(body)
    shelves.note(e,false)
    r.json(get(e.id))
  }))
  app.get('/api/events/:id',(q,r)=>r.json(get(q.params.id,q)))
  if(ttLooks){
   app.post('/api/events/:id/ttlooks',checked((body,r,q)=>{
     const event=get(q.params.id,q)
     const name='event:'+event.id
     const seats={host:name,...Object.fromEntries(event.seats.map(s=>['seat'+s.code,name+':'+s.code]))}
     r.json(ttLooks('street',name,seats,body.look))
   }))
   service.looks=(e,b)=>ttLooks('street',e.seat?'event:'+e.id+':'+e.seat.code:null,{host:'event:'+e.id},b)
  }
  app.get('/api/events/:id/calendar.ics',(q,r)=>{
   const e=events.host(q.params.id)
   if(e.status==='ended')reject('本场已结束。',409)
   return calendarFile(q,r,a.calendar(e,true))
  })
  app.post('/api/events/:id',checked((b,r,q)=>{
   const key=q.params.id
   if(b.action==='share'){
     const e=events.host(key)
     if(b.confirm!==true||typeof b.value!=='boolean')reject('请确认本场报名设置。')
     if(b.value&&e.status==='ended')reject('本场已结束。')
     shelves.note(e,b.value)
     return r.json(get(key))
   }
   if(b.action==='edit')source(a.eventInput(b,clock()))
   const result=b.action==='check'?events.check(key,b.code,b.value!==false):events.update(key,b)
   if(result.removed){shelves.forget(key);return r.json(result)}
   shelves.note(result)
   return r.json(get(key))
  }))
  app.get('/api/events/:id/qr',async(q,r)=>{
   const url=info(events.load(q.params.id).id,q).shared
   if(!url)reject('开放报名后再扫码。',409)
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
   if(file==='copy')return send(r,'\ufeff'+e.plan.copy+(e.shared&&e.status!=='ended'?'\n在线报名　'+e.shared:''),'text/plain',poster.posterName(e)+'-文案.txt')
   if(!['preview','poster','pdf'].includes(file))reject('文件不存在。',404)
   const painting=source(e)
   const custom=painting?.bytes
   const url=e.status==='ended'?'':e.shared
   if(file==='preview')return send(r,await small('poster:'+JSON.stringify([e.id,e.start,e.duration,e.cap,e.venue,e.host,e.style,e.theme,e.printId,e.format,e.series,url]),async()=>{
      const v=await poster.makePoster(e,custom,url,990)
      return sharp(v.png).jpeg({quality:94}).toBuffer()
   }),'image/jpeg')
   const x=await poster.makePoster(e,custom,url)
   if(has(25))store.autoCredit({title:name,bytes:x.png,id:x.id,source:'江岸拾光活动邀请函 / '+e.theme+' / 主办方提供活动要素 / 自制排版',holder:custom?'江岸拾光 · '+painting.provider:'江岸拾光 · ChatGPT 内置绘图',rights:usageOf(painting?.provider)})
   if(file==='pdf')return send(r,await proofPdf([x],name),'application/pdf',name+'.pdf')
   return send(r,x.png,'image/png',name+'.png')
  })
 }
 if(has(25)){
  app.post('/api/inspect',bin,async(q,r)=>{
    const findings=await examine(q.body)
    if(!r.destroyed)r.json({...findings,record:shelves.has()?store.read(findings.digest):null})
  })
  app.post('/api/review',(q,r,next)=>{
    if(!modelStatus().linked)reject('请先连接创作账户。',409)
    next()
  },bin,async(q,r)=>{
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
 app.get('/brush.ttf',(q,r)=>r.set('Cache-Control','public, max-age=604800').sendFile(path.join(base,'fonts','MaShanZheng-Regular.ttf')))
 app.use('/art',(q,r)=>r.status(404).end())
 app.use(express.static(website,{index:false,redirect:false,etag:true,maxAge:'1h',setHeaders:(r,file)=>r.setHeader('Cache-Control',/\.(?:mp3|webp|woff2|svg)$/.test(file)?'public, max-age=604800':'private, no-cache, must-revalidate')}))
 errors(app)
 const srv=await serverListen(app,'127.0.0.1',port)
 const close=async()=>{
  closeVoice();closeConnections()
  srv.closeAllConnections()
  await new Promise(f=>srv.close(f))
  studio.close();shelves.close()
 }
 return {url:origin,close}
}
if(path.resolve(process.argv[1]||'')===fileURLToPath(import.meta.url)){
 const host=await createSite()
 console.log('江岸拾光 · 服务就绪')
 for(const name of ['SIGINT','SIGTERM'])process.on(name,async()=>{await host.close();process.exit(0)})
}
