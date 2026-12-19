// 仅供首次启用本机时实测一幅公开题材。临时签名仅存内存，完成后解除本次配对并移除测试书案内容。
import {strict as assert} from 'node:assert'
import {mkdir,writeFile,readFile} from 'node:fs/promises'
import path from 'node:path'
import {generateKeyPairSync,sign} from 'node:crypto'
import {setTimeout as delay} from 'node:timers/promises'
import {inspectMeta} from '../app/lib/label.mjs'
import {localIdentity,dir} from './desktop/protected.mjs'
import {makeDesk,site,fresh} from './desktop/studio.mjs'
import {started} from './desktop/panel.mjs'
import {markPair,markPicture} from './site/public/ink-format.mjs'
import {digest,compare} from './site/lib/ink-proof.mjs'
import {inspectAccount} from '../app/lib/chatgpt.mjs'
if(process.argv[2]!=='--first-live-drawing'||process.env.QA_PUBLIC!=='1')throw Error('需明确授权首次绘图。')
if(await started())throw Error('请勿打扰正在使用的本机画室。')
const real=localIdentity()
if(real.read().link)throw Error('已有配对，停止测试。')
process.env.JIANGAN_HOME=path.join(dir,'check')
const fixture='work/cache/phone-proof'
await mkdir(fixture,{recursive:true})
const q=()=>{
 const jar=new Map()
 return async(p,body=null,status=200,del=false)=>{
  const headers={'X-Jiang-An':'studio',origin:site}
  if(jar.size)headers.Cookie=[...jar.values()].join('; ')
  if(body)headers['Content-Type']='application/json'
  const r=await fetch(site+p,{headers,method:del?'DELETE':body?'POST':'GET',body:body?JSON.stringify(body):undefined,redirect:'error',signal:AbortSignal.timeout(110000)})
  if(r.status!==status){await r.body?.cancel();throw Error('HTTP '+r.status+' required '+status)}
  for(const entry of r.headers.getSetCookie())jar.set(entry.split('=')[0],entry.split(';')[0])
  if(r.headers.get('content-type')?.includes('application/json'))return r.json()
  return Buffer.from(await r.arrayBuffer())
 }
}
const own=q(),guest=q()
const {publicKey,privateKey}=generateKeyPairSync('ec',{namedCurve:'prime256v1'})
const pub=publicKey.export({type:'spki',format:'der'}).toString('base64url')
const signOnly=text=>sign('sha256',Buffer.from(text),{key:privateKey,dsaEncoding:'ieee-p1363'}).toString('base64url')
let mem={},pc,phase='start',id='',art='',work=''
const identity={...real,read:()=>mem,save:x=>mem=x}
async function waitFor(f,ms=20000){
 const until=Date.now()+ms
 do{if(await f())return;await delay(400)}while(Date.now()<until)
 throw Error('wait')
}
const status=()=>own('/api/studio/status')
try{
 const before=await own('/api/status')
 assert.equal(before.version,'1.3.0');assert(!before.models.linked&&!before.studio.paired)
 assert(!(await guest('/api/status')).studio.paired)
 assert(!(await own('/api/desk')).arts.length)
 phase='account'
 pc=await makeDesk({identity})
 await waitFor(()=>pc.view().online)
 const info=pc.view()
 assert(!info.paired&&!info.blocked&&!info.pending)
 if(info.state!=='ready')throw Error('state '+info.state)
 await pc.manage('renew')
 const ticket=pc.qr().split('/pair/')[1]
 assert(ticket&&ticket.length===43)
 id=digest(ticket)
 phase='approval'
 const message={pub,ticket,proof:signOnly(markPair(id,pub))}
 await own('/api/studio/join',message)
 await waitFor(()=>pc.view().pending)
 assert.equal(pc.view().stamp,compare(id,pub))
 await pc.manage('approve',compare(id,pub))
 const approved=await own('/api/studio/paired',{id})
 assert(approved.pair===id&&approved.online)
 await guest('/api/studio/join',message,403)
 await guest('/api/studio/paint',{},403)
 const args={id:fresh(),pair:id,issued:approved.now,theme:'江岸月渡',style:1,brief:'蓝绿色暮色中的武汉汉口，一艘白色老渡轮从近岸缓缓驶过，江面一轮金色月影，远处江汉关钟楼剪影和薄雾，前景疏落的梧桐。仿宋青绿小品，极细的线，水波泛金。不要任何文字。',space:before.artSpace}
 args.proof=signOnly(markPicture(args))
 await own('/api/studio/paint',{...args,theme:'改过内容'},403)
 console.log('PASS signed desktop, single phone, first pairing, altered request blocked; account ready')
 phase='paint'
 const request=await own('/api/studio/paint',args)
 assert(request.id===args.id)
 assert((await own('/api/studio/paint',args)).id===args.id)
 let stage='',last=Date.now()
 const until=Date.now()+815000
 while(Date.now()<until){
  const res=await status().catch(()=>null)
  if(res?.job?.id===args.id){
   const j=res.job
   if(j.stage!==stage||Date.now()-last>60000){stage=j.stage;last=Date.now();console.log('drawing',stage,Math.round((Date.now()-args.issued)/1000),'seconds')}
   if(j.stage==='error')throw Error('state '+j.reason)
   if(j.stage==='done'){art=j.art.id;break}
  }
  await delay(2400)
 }
 assert(art)
 phase='private-output'
 const shelf=await own('/api/desk')
 assert(shelf.arts.length===1&&shelf.arts[0].id===art)
 assert(shelf.arts[0].provider.includes('6.3 Astra')&&shelf.arts[0].provider.includes('高'))
 await guest('/api/art/'+art,null,404)
 const jpg=await own('/api/art/'+art)
 assert(jpg.length>4000)
 await writeFile(fixture+'/sample.jpg',jpg)
 const cfg={theme:args.theme,site:'custom',style:1,kind:'card',bleed:3,motto:'一江月色，载我归来',printId:art,paints:['',art,'']}
 const preview=await own('/api/print/preview',cfg)
 assert(preview.subarray(8,12).toString()==='WEBP')
 const item=await own('/api/print/save',cfg);work=item.id
 assert(item.printId===art)
 const table=(await own('/api/print/output',{...cfg,format:'source'})).toString()
 assert(table.includes('6.3 Astra')&&table.includes('高')&&!table.includes('本人导入'))
 for(const format of ['png','pdf']){
  const b=await own('/api/print/output',{...cfg,format})
  if(format==='png')assert(inspectMeta(b).complete)
  else assert(b.subarray(0,4).toString()==='%PDF'&&b.subarray(-60).toString().includes('%%EOF'))
  await writeFile(fixture+'/card.'+format,b)
  console.log('downloaded',format,b.length)
 }
 assert((await own('/api/credits')).every(c=>c.holder.includes('6.3 Astra')))
 console.log('PASS live picture, verified private access, 1 click repeated once, 1 saved artwork, preview, labelled PNG and PDF')
}catch(e){
 console.error('FAILED',phase,/^(state|HTTP) [a-z0-9 ]+$/.test(e.message)?e.message:e.name,e.stack?.split('\n').filter(l=>l.includes('personal-check.mjs:')).map(l=>l.split('personal-check.mjs:')[1]))
 process.exitCode=1
}finally{
 try{
  if(id&&(await status())?.pair===id)await own('/api/studio/forget',{id,confirm:true})
  if(work)await own('/api/print/'+work,null,200,true)
  const uploads=await own('/api/desk')
  for(const c of uploads.credits)await own('/api/credits/'+c.digest,null,200,true)
  for(const a of uploads.arts)await own('/api/art/'+a.id,null,200,true)
  const end=await own('/api/desk')
  assert(!end.arts.length&&!end.works.length&&!end.credits.length&&!(await status()).paired)
  console.log('PASS revoked ephemeral permission, removed only this test sample and credit records')
 }finally{await pc?.close()}
}
