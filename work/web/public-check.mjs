// 用虚构资料走正式网址。只针对本脚本新建的书案，运行后撤回测试活动和记录。
import {strict as assert} from 'node:assert'
import {readFile, mkdir, writeFile} from 'node:fs/promises'
import {inspectMeta, hash} from '../app/lib/label.mjs'
import {createRequire} from 'node:module'
const origin='https://jiangan.jidingding.cn'
const local='work/cache/public-check'
const pack=createRequire(new URL('../app/server.mjs',import.meta.url))('jszip')
const tests=process.argv.slice(2)
if(!tests.length||tests.some(t=>!['visit','event','art','speech','set'].includes(t)))throw Error('choose visit, event, speech, art or set')
const session=()=>{
 const jar=new Map()
 return async (p,body=null,status=200,del=false)=>{
  const raw=Buffer.isBuffer(body)
  assert.equal(new URL(p,origin).origin,origin)
  const headers={origin,'X-Jiang-An':'studio'}
  if(jar.size)headers.Cookie=[...jar.values()].join('; ')
  if(body)headers['Content-Type']=raw?'application/octet-stream':'application/json'
  const r=await fetch(origin+p,{method:del?'DELETE':body?'POST':'GET',headers,body:body?raw?body:JSON.stringify(body):undefined,redirect:'error',signal:AbortSignal.timeout(body?.format==='zip'?540000:300000)})
  for(const item of r.headers.getSetCookie()){
   assert(item.includes('HttpOnly')&&item.includes('Secure'))
   jar.set(item.split('=')[0],item.split(';')[0])
  }
  if(r.status!==status)throw Error('Unexpected status '+r.status+' for '+p.split('/').slice(0,2).join('/'))
  let probe
  if(p==='/api/print/output'&&body?.format==='zip'){
   const bytes=Number(r.headers.get('content-length'))
   assert(bytes>5000000)
   console.log('Set generated, testing an unrelated preview while downloading',bytes)
   probe=(async()=>{
    const now=Date.now()
    const picture=await other('/api/print/preview',{...art,style:1})
    assert(picture.subarray(8,12).toString()==='WEBP')
    return Date.now()-now
   })()
  }
  const [buf,previewTime]=await Promise.all([r.arrayBuffer().then(v=>Buffer.from(v)),probe])
  if(probe){
   assert.equal(buf.length,Number(r.headers.get('content-length')))
   console.log('Concurrent preview during export in ms',previewTime)
   assert(previewTime<15000)
  }
  return r.headers.get('content-type')?.includes('application/json')?JSON.parse(buf):buf
 }
}
const host=session(),guest=session(),other=session()
const clear=async()=>{for(const t of await host('/api/credits'))await host('/api/credits/'+t.digest,null,200,true)}
const art={theme:'巴公房子',site:'bagong',kind:'card',style:0,bleed:3,motto:'云过屋檐，燕子归窗'}
const form={theme:'巴公房子亲子走读（测试）',site:'bagong',venue:'虚构示例庭院',host:'演练主办人',start:new Date(Date.now()+(8+1)*3600000).toISOString().slice(0,16),lead:75,cap:12,format:'walk',duration:90,style:0}
const doc=b=>assert(b.length>10000&&b.subarray(0,4).toString()==='%PDF'&&b.subarray(-60).toString().includes('%%EOF'))
try{
 await mkdir(local,{recursive:true})
 for(const run of [host,guest,other]){
  const st=await run('/api/status')
  assert(st.online&&st.speech&&st.models.model==='GPT-6.3 Astra'&&st.models.effort==='high'&&!st.models.linked)
  const shelf=await run('/api/desk')
  assert(!shelf.events.length&&!shelf.works.length&&!(await run('/api/credits')).length)
 }
 if(tests.includes('visit')){
  const home=await host('/')
  assert(home.toString().includes('江岸拾光'))
  const guide=await host('/api/tour')
  assert(guide.sites.length===12&&guide.sites.every(s=>s.facts.every(l=>l.refs?.length)))
  for(const f of ['/sound/zh-bagong-1.mp3','/sound/en-bagong-1.mp3','/api/album/red.jpg','/art/river.png'])assert((await host(f)).length>1000)
  assert.equal(hash(await host('/creator.zip')),hash(await readFile('work/cache/jiangan-connect.zip')))
  console.log('Home, 12 places, Chinese and English recordings, graphics, and matching connector OK')
 }
 if(tests.includes('event')){
  const ev=await host('/api/events',form)
  const ref='/api/events/'+ev.id,entry='/e/'+ev.id,join='/join/'+ev.id
  try{
   assert(!ev.shared&&ev.entry===origin+entry)
   await guest(entry,null,404)
   const shared=await host(ref,{action:'share',confirm:true,value:true})
   assert(shared.shared===ev.entry)
   assert((await guest(entry)).length>150)
   assert((await host(ref+'/qr')).length>300)
   assert((await guest(join+'/picture.jpg')).length>500)
   const taken=await guest(join,{action:'join',alias:'虚构小茶花',agree:true})
   assert(taken.seat?.delivered&&taken.seat.code&&!taken.seats)
   assert(!(await other(join)).seat)
   assert((await guest(join+'/calendar.ics')).toString().includes('BEGIN:VALARM'))
   await host(ref,{action:'check',code:taken.seat.code})
   assert((await guest(join)).seat.checked)
   const key=await host('/api/desk/key',{confirm:true})
   await other('/api/desk/restore',key)
   assert((await other(ref)).checked===1)
   await other('/api/desk/leave',{confirm:true})
   await guest(ref,null,404)
   await host(ref,{action:'share',value:false,confirm:true})
   await guest(entry,null,404)
   console.log('Public registration, calendar, check-in, restore, visitor isolation and closure OK')
  }finally{await host(ref,{action:'erase',confirm:true})}
  assert(!(await host('/api/desk')).events.length)
  console.log('Test event removed')
 }
 if(tests.includes('speech')){
  const transcript=await host('/api/listen',await readFile('work/cache/ja-synthetic.pcm'))
  assert(transcript.text?.length>2)
  const answer=await host('/api/ask',{id:'gude',q:transcript.text})
  assert(answer.lines.some(x=>x.text.includes('1910')))
  console.log('Synthetic speech and sourced answer OK')
 }
 if(tests.includes('art')){
  const saved=await host('/api/print/save',art)
  try{
   assert((await host('/api/desk')).works.length===1)
   assert(!(await guest('/api/desk')).works.length)
   const img=await host('/api/print/output',{...art,format:'png'})
   assert(inspectMeta(img).complete)
   await writeFile(local+'/card.png',img)
   const inspected=await host('/api/inspect',img)
   assert(inspected.visible.seen&&inspected.meta.complete&&inspected.record&&inspected.digest===hash(img))
   const pdf=await host('/api/print/output',{...art,format:'pdf'});doc(pdf)
   await writeFile(local+'/card.pdf',pdf)
   console.log('Private save, recheck, visible/hidden labels and matching source OK; downloaded PNG/PDF bytes',img.length,pdf.length)
  }finally{await host('/api/print/'+saved.id,null,200,true);await clear()}
  assert(!(await host('/api/desk')).works.length&&!(await host('/api/credits')).length)
  console.log('Cleared test work and export records')
 }
 if(tests.includes('set')){
  try{
   const begin=Date.now(),data=await host('/api/print/output',{...art,format:'zip'})
   const file=await pack.loadAsync(data,{checkCRC32:true})
   const list=Object.keys(file.files)
   assert(list.filter(n=>n.endsWith('.pdf')).length===9&&list.filter(n=>n.endsWith('.png')).length===15)
   assert(list.includes('字形许可/马善政.txt')&&list.includes('素材来源表.csv'))
   for(const name of list.filter(n=>n.endsWith('.pdf')))doc(await file.file(name).async('nodebuffer'))
   console.log('Full download and checksums, 9 print files, 15 images OK',data.length,Date.now()-begin+'ms')
  }finally{await clear()}
  assert(!(await host('/api/credits')).length)
 }
 console.log('PASS',...tests)
}catch(e){
 console.error(e.name,e.message.startsWith('Unexpected status')?e.message:e.cause?.code||'assertion or transfer',e.stack.split('\n').filter(l=>l.includes('public-check.mjs:')).map(l=>l.split('public-check.mjs:')[1]).join(' '))
 process.exitCode=1
}
