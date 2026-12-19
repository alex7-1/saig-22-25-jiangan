// 报名人和主办人使用互相独立的新浏览器。仅创建临时自测场次，无外部邀请和系统日历写入。
import {strict as assert} from 'node:assert'
import {kit,step,click,wait,act,expect,okDialog,uiTime} from './browser-kit.mjs'
const remote=process.env.WEB_TEST_URL
if(remote&&(remote!=='https://jiangan.jidingding.cn'||!process.argv.includes('--fixture')))throw Error('Use an isolated test site or explicitly enable the temporary fixture')
process.env.JIANGAN_PORT='31966'
const app=await kit('return-ticket',{dynamic:true}),{host,tab,shot}=app
const phone={isMobile:true,hasTouch:true,locale:'zh-CN',timezoneId:'Europe/Berlin',userAgent:'Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/145.0.0.0 Mobile Safari/537.36'}
const a=await tab(390,844,phone),b=await tab(320,680,phone),h=await tab(1190,850)
const go=async(p,path,sel)=>{await p.goto(host+path,{waitUntil:'domcontentloaded'});if(sel)await wait(p,sel)}
const post=(p,path,data)=>p.request.post(host+path,{headers:{'X-Jiang-An':'studio'},data})
const fits=async p=>assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
const get=(p,path)=>p.request.get(host+path)
// 切换票面和列表时只复用公开的界面文件，报名状态始终重新查。
async function cached(p,label){
 const tally=await p.evaluate(()=>{
  const files=performance.getEntriesByType('resource').filter(r=>/\.(?:mjs|css)$/.test(new URL(r.name).pathname))
  const ui=files.filter(r=>new URL(r.name).pathname.startsWith('/ui/'))
  return {total:ui.length,reused:ui.filter(r=>r.transferSize===0).length,requests:ui.filter(r=>r.transferSize>0).length}
 })
 console.log('revisit',label,tally)
 assert(tally.total>=6)
 if(!remote)assert.equal(tally.requests,0)
}
const key='jiang-an.ticket-links.1'
const fixture={theme:'自测 · 江岸花窗走读',venue:'自测集合处',start:uiTime(Date.now()+3*86400000),duration:90,lead:15,cap:4,format:'art',style:0,site:'bagong',host:'自测画室'}
let resource='',phase='create'
try{
 for(const p of [a,b,h])p.setDefaultTimeout(remote?65000:20000)
 await go(h,'/',act('sampleTrip'))
 const c=await post(h,'/api/events',fixture)
 assert(c.ok())
 const {id}=await c.json()
 assert(id&&/^[a-f0-9-]{36}$/.test(id))
 resource='/api/events/'+id
 const path='/join/'+id,invite='/e/'+id
 assert((await post(h,resource,{action:'share',confirm:true,value:true})).ok())
 phase='opt-in'
 await go(a,invite,'#alias')
 await a.locator('#alias').fill('练习燕子');await a.locator('#agree').check()
 await click(a,'#signup button');await wait(a,act('keepTicket'))
 const code=await a.locator('.ticketCentre strong').innerText()
 assert(code.length>2)
 const privateOnly=async p=>{const html=await p.content();assert(!html.includes(code)&&!html.includes('练习燕子'))}
 assert(!await a.evaluate(k=>localStorage.getItem(k),key))
 await step(a,'keepTicket');await wait(a,'#ownTicket [href="/#tickets"]')
 const refs=await a.evaluate(k=>JSON.parse(localStorage.getItem(k)),key)
 assert(refs.length===1&&refs[0].id===id&&Object.keys(refs[0]).sort().join(',')==='id,until')
 const ans=await get(a,path+'/ticket')
 assert(ans.ok()&&ans.headers()['cache-control']?.includes('no-store'))
 const summary=await ans.json()
 assert(Object.keys(summary).sort().join(',')==='checked,end,start,status,theme,venue'&&summary.theme===fixture.theme)
 await fits(a);await wait(a,'#calendar')
 phase='local image'
 const [d]=await Promise.all([a.waitForEvent('download'),step(a,'ticketImage')])
 assert(!d.suggestedFilename().includes(code)&&d.suggestedFilename().endsWith('.png'))
 const chunks=[];for await(const s of await d.createReadStream())chunks.push(s)
 const png=Buffer.concat(chunks)
 assert(png.length>12000&&png.readUInt32BE(16)===960&&png.readUInt32BE(20)===1280)
 await d.delete()
 phase='two clicks'
 await go(a,'/','.ticketLink');await privateOnly(a)
 await click(a,'.ticketLink');await wait(a,'.stubBody');await privateOnly(a);await fits(a)
 assert(await a.locator('.stubBody').count()===1)
 await a.reload({waitUntil:'domcontentloaded'});await wait(a,'.stubBody')
 if(!remote)await shot(a,'my-tickets',false)
 await click(a,'.stubBody');await wait(a,'.ticketCentre')
 assert((await a.locator('.ticketCentre strong').innerText())===code)
 await cached(a,'ticket')
 phase='second phone'
 await go(b,'/#tickets','.ticketBook .empty')
 assert.equal((await get(b,path+'/ticket')).status(),403)
 await b.evaluate(({key,refs})=>localStorage.setItem(key,JSON.stringify(refs)),{key,refs})
 await b.reload({waitUntil:'domcontentloaded'});await wait(b,'.stub .empty');await fits(b);await privateOnly(b)
 assert.equal(await b.locator('.stubBody').count(),0)
 await go(b,invite,'#alias');await privateOnly(b)
 assert.equal(await b.locator('.ticket').count(),0)
 phase='remove link only'
 await click(a,'#guestTop .ticketLink');await wait(a,'.stubBody')
 await cached(a,'list')
 await step(a,'forgetTicket');await okDialog(a);await expect(a,'.empty','还没有存票')
 assert((await get(a,path+'/ticket')).ok())
 await go(a,invite,act('keepTicket'));await step(a,'keepTicket')
 await wait(a,'#ownTicket [href="/#tickets"]')
 phase='cancellation'
 await step(a,'cancel');await okDialog(a);await wait(a,'#alias')
 assert(!await a.evaluate(k=>localStorage.getItem(k),key))
 const closed=await get(a,path+'/ticket')
 assert.equal(closed.status(),403)
 assert(closed.headers()['cache-control']?.includes('no-store'))
 await click(a,'#guestTop .ticketLink');await expect(a,'.empty','还没有存票')
 assert.deepEqual(app.errors,[])
 console.log('ticket pass · opt in, PNG, two clicks, reload, second browser blocked, remove, cancel')
}catch(e){
 console.error('ticket failed',phase,e.name,e.stack?.split('\n').find(l=>l.includes('return-run.mjs'))?.split('return-run.mjs').pop());process.exitCode=1
}finally{
 try{
  if(resource){
   const before=await get(h,resource)
   if(!before.ok()||(await before.json()).theme!==fixture.theme)throw Error('fixture changed')
   await post(h,resource,{action:'share',confirm:true,value:false})
   const del=await post(h,resource,{action:'erase',confirm:true})
   if(!del.ok()||(await get(h,resource)).status()!==404)throw Error('fixture cleanup failed')
   console.log('temporary event removed')
  }
 }finally{await app.close()}
}
