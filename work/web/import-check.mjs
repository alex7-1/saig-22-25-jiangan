// 新建虚构书案，使用本项目的公开画稿，核对手机导入与印刷，随后清除这次测试记录。
import {strict as assert} from 'node:assert'
import {readFile,mkdir,writeFile} from 'node:fs/promises'
import {randomUUID} from 'node:crypto'
import {inspectMeta,hash} from '../app/lib/label.mjs'
const live=process.env.QA_PUBLIC==='1'
process.env.JIANGAN_PORT||='31850'
const local=live?null:await (await import('../cache/web-app/server.mjs')).createSite({home:'work/private/phone-test-'+randomUUID()})
const base=live?'https://jiangan.jidingding.cn':local.url
const request=()=>{
 const jar=new Map()
 return async (p,data=null,extra={},status=200,del=false)=>{
  const raw=Buffer.isBuffer(data)
  const headers={'X-Jiang-An':'studio',origin:base,...extra}
  if(jar.size)headers.Cookie=Array.from(jar.values()).join('; ')
  if(data)headers['Content-Type']=raw?'application/octet-stream':'application/json'
  const res=await fetch(base+p,{method:del?'DELETE':data?'POST':'GET',headers,body:raw?data:data?JSON.stringify(data):undefined,redirect:'error',signal:AbortSignal.timeout(100000)})
  for(const entry of res.headers.getSetCookie())jar.set(entry.split('=')[0],entry.split(';')[0])
  if(res.status!==status)throw Error('response '+res.status+' expected '+status+' for '+p.split('/')[2])
  const b=Buffer.from(await res.arrayBuffer())
  return res.headers.get('content-type')?.includes('application/json')?JSON.parse(b):b
 }
}
const one=request(),two=request()
const sample=await readFile('work/cache/web-app/public/art/gude-1.png')
const name='古德寺'
const dest='work/cache/phone-'+(live?'live':'local')
let id,work
try{
 const info=await one('/api/status'),other=await two('/api/status')
 assert(info.version==='1.3.0'&&info.artSpace&&other.artSpace!==info.artSpace&&!info.models.linked)
 const before=await one('/api/desk')
 assert(!before.arts.length&&!before.works.length&&!before.credits.length)
 const picture='/api/paint/import'
 const identify={'X-Art-Space':info.artSpace,'X-Art-Theme':encodeURIComponent(name),'X-Art-Source':'own-chatgpt','X-Art-Style':'1'}
 if(!live){
  await one(picture,sample,{...identify,'X-Art-Source':''},400)
  await two(picture,sample,identify,409)
  await one(picture,sample,{...identify,'X-Art-Theme':'%'},400)
  await one(picture,Buffer.from('test'),identify,400)
  await one(picture,sample.subarray(0,200),identify,400)
  await one(picture,sample,{...identify,'X-Art-Style':'3'},400)
  assert((await one('/api/desk')).arts.length===0)
  console.log('Local missing consent, mismatched shelf, corrupt image, title and style rejected')
 }
 const result=await one(picture,sample,identify)
 id=result.id
 assert(result.provider.includes('本人导入')&&result.style===1&&result.theme===name)
 assert((await one(picture,sample,identify)).id===id)
 assert((await one('/api/desk')).arts.length===1)
 assert(!(await two('/api/desk')).arts.length)
 assert((await one('/api/art/'+id)).length>900)
 await two('/api/art/'+id,null,{},404)
 console.log('New private import, retries and fresh visitor checked')
 const cfg={theme:name,site:'gude',style:1,kind:'card',bleed:3,motto:'一窗晴光',printId:id,paints:['',id,'']}
 const preview=await one('/api/print/preview',cfg)
 assert(preview.subarray(8,12).toString()==='WEBP')
 const receipt=await one('/api/print/save',cfg)
 work=receipt.id
 assert(receipt.printId===id&&receipt.motto===cfg.motto)
 const table=(await one('/api/print/output',{...cfg,format:'source'})).toString()
 assert(table.includes(hash(sample))&&table.includes('本人导入')&&table.includes('声明')&&!table.includes('GPT-6.3'))
 await mkdir(dest,{recursive:true})
 for(const format of ['png','pdf']){
  const b=await one('/api/print/output',{...cfg,format})
  if(format==='png')assert(inspectMeta(b).complete)
  else assert(b.subarray(0,4).toString()==='%PDF'&&b.subarray(-60).toString().includes('%%EOF'))
  await writeFile(dest+'/phone.'+format,b)
  console.log('Downloaded',format,b.length)
 }
 const credits=await one('/api/credits')
 assert(credits.length>0&&credits.every(x=>x.holder.includes('本人导入')&&x.rights.includes('复核')&&!x.checked))
 console.log('PASS correct source fingerprint, label, rights review and PDF')
}catch(e){
 console.error(e.message.startsWith('response ')?e.message:e.cause?.code||e.name,e.stack.split('\n').filter(l=>l.includes('import-check.mjs:')).map(l=>l.split('import-check.mjs:')[1]))
 process.exitCode=1
}finally{
 try{
  if(id){
   if(work)await one('/api/print/'+work,null,{},200,true)
   for(const c of await one('/api/credits'))await one('/api/credits/'+c.digest,null,{},200,true)
   await one('/api/art/'+id,null,{},200,true)
   const left=await one('/api/desk')
   assert(!left.arts.length&&!left.works.length&&!left.credits.length)
   console.log('Removed isolated test work, artwork and credit records')
  }
 }finally{await local?.close()}
}
