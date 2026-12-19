// 浏览器使用虚构活动，外部日历跳转在浏览器内截住，不创建任何真实日程。
import {strict as assert} from 'node:assert'
import {kit,step,click,wait,act,expect,leave,okDialog} from './browser-kit.mjs'
import {eventLinks} from './site/public/calendar-links.mjs'
const remote=process.env.WEB_TEST_URL
if(remote&&remote!=='https://jiangan.jidingding.cn')throw Error('wrong site')
const app=await kit('android-calendar',{dynamic:true})
const {tab,host,shot}=app
const desktop=await tab(1280,800,{timezoneId:'Asia/Shanghai'})
const android='Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/145.0.0.0 Mobile Safari/537.36'
const iphone='Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1'
const asPhone=(ua,zone='Asia/Shanghai')=>({isMobile:true,hasTouch:true,locale:'zh-CN',userAgent:ua,timezoneId:zone})
const p=await tab(390,844,asPhone(android,'Europe/Berlin')),q=await tab(360,780,asPhone(iphone))
const hostTab=await tab(412,875,asPhone(android))
const enter=async(t,url)=>{
 const now=Date.now()
 const res=await t.goto(url,{waitUntil:'domcontentloaded',timeout:55000})
 if(res&&!res.ok())throw Error('页面打开失败 '+res.status())
 if(remote)console.log('opened',phase,Date.now()-now,'ms')
}
for(const t of [p,q,hostTab]){
 t.setDefaultTimeout(44000)
 t.on('requestfailed',r=>{if(r.failure()?.errorText!=='net::ERR_ABORTED')console.log('network',phase,r.resourceType(),r.failure()?.errorText)})
}
const post=async(t,f,data={})=>t.request.post(host+f,{headers:{'X-Jiang-An':'studio'},data})
const get=async(t,f)=>t.request.get(host+f)
const fields={theme:'自测 · 梧桐与茶',venue:'江岸画室 A座 & 北窗',start:'2027-01-21T23:40',duration:90,lead:15,cap:3,format:'art',style:2,site:'li',host:'自测画室'}
let phase='setup',resource='',path='',guest='',downloads=0,forwarded=0
const info=async t=>(await get(t,path)).json()
const fit=async t=>assert(await t.evaluate(()=>{
 const d=document.querySelector('dialog[open]')
 return document.documentElement.scrollWidth<=innerWidth+1&&(!d||d.scrollWidth<=d.clientWidth+1)
}))
const join=async(t,name)=>{
 await enter(t,guest)
 await t.locator('#alias').fill(name);await t.locator('#agree').check()
 await click(t,'#signup button');await wait(t,'.ticketCentre')
 await wait(t,'#calendar')
}
function safe(s,seat){
 for(const secret of [seat?.code,seat?.alias,fields.host,resource.split('/').pop(),'ja_seat','JiangAn','_owner','session='].filter(Boolean)){
  if(decodeURIComponent(s).includes(secret))throw Error('unexpected personal fields in calendar')
 }
}
try{
 await enter(hostTab,host)
 await wait(hostTab,'main')
 const create=await post(hostTab,'/api/events',fields)
 if(!create.ok())throw Error('could not create fixture '+create.status())
 const e=await create.json()
 resource='/api/events/'+e.id;path='/join/'+e.id;guest=host+'/e/'+e.id
 phase='host'
 assert.equal((await get(p,resource+'/calendar.ics')).status(),404)
 const file=await get(hostTab,resource+'/calendar.ics')
 assert(file.ok())
 const org=await file.text()
 assert(org.includes('主办方请提前到场')&&!org.includes('出示本场'))
 await enter(hostTab,host+'/#event/'+e.id)
 await step(hostTab,'addCalendar');await wait(hostTab,'.calendarSheet')
 assert.equal(await hostTab.locator('[data-calendar=download]').getAttribute('href'),resource+'/calendar.ics')
 const hostPhone=await hostTab.locator('[data-calendar=phone]').getAttribute('href')
 const returnToHost=new URL(decodeURIComponent(hostPhone.match(/S\.browser_fallback_url=([^;]+)/)[1]))
 assert.equal(returnToHost.origin,host)
 assert.equal(returnToHost.hash,'#event/'+e.id)
 assert.equal(returnToHost.search,'?calendar=choose')
 await fit(hostTab)
 if(!remote)await shot(hostTab,'calendar-host',false)
 await leave(hostTab)
 await enter(hostTab,returnToHost.href)
 await wait(hostTab,'.nativeTip')
 assert.equal(hostTab.url(),host+'/#event/'+e.id)
 await leave(hostTab)
 phase='visitor'
 const opened=await post(hostTab,resource,{action:'share',confirm:true,value:true})
 assert(opened.ok())
 assert.equal((await get(p,path+'/calendar.ics')).status(),403)
 await p.context().route('https://calendar.google.com/**',r=>{forwarded++;return r.fulfill({status:200,body:'test only',contentType:'text/plain'})})
 await p.context().route('https://outlook.live.com/**',r=>r.fulfill({status:200,body:'test only',contentType:'text/plain'}))
 p.on('download',()=>{downloads++})
 await join(p,'练习梅子')
 const {seat}=await info(p)
 if(!remote)await shot(p,'android',false)
 const a=p.locator('#calendar')
 assert.equal(await a.getAttribute('download'),null)
 assert.equal(await a.innerText(),'谷歌日历')
 assert.equal(await a.getAttribute('rel'),'noopener noreferrer')
 const href=await a.getAttribute('href')
 safe(href,seat)
 const google=new URL(href)
 assert.equal(google.origin,'https://calendar.google.com')
 assert.equal(google.pathname,'/calendar/r/eventedit')
 for(const [k,v] of Object.entries({action:'TEMPLATE',text:fields.theme,location:fields.venue,dates:'20270121T154000Z/20270121T171000Z',stz:'Asia/Shanghai',etz:'Asia/Shanghai'}))assert.equal(google.searchParams.get(k),v)
 assert(google.searchParams.get('details').includes('提前15分钟'))
 const [openedTab]=await Promise.all([p.context().waitForEvent('page'),a.click()])
 await openedTab.waitForLoadState('domcontentloaded')
 assert.equal(openedTab.url(),href)
 await openedTab.close()
 assert.equal(downloads,0)
 assert.equal(forwarded,1)
 assert.equal((await info(p)).seat.code===seat.code,true)
 phase='android'
 const phone=p.locator('.eventCalendar [data-calendar=phone]')
 const intent=await phone.getAttribute('href')
 assert(intent.startsWith('intent://com.android.calendar/events#Intent;scheme=content;action=android.intent.action.INSERT;'))
 const args=Object.fromEntries(intent.split(';').slice(1,-1).map(s=>{const i=s.indexOf('=');return [s.slice(0,i),decodeURIComponent(s.slice(i+1))]}))
 assert.equal(args['S.title'],e.theme);assert.equal(args['S.eventLocation'],e.venue)
 assert.equal(Number(args['l.beginTime']),e.start);assert.equal(Number(args['l.endTime']),e.end)
 assert.equal(args['B.allDay'],'false');assert.equal(args['S.eventTimezone'],'Asia/Shanghai')
 safe(args['S.description'],seat)
 assert.equal(args['S.browser_fallback_url'],guest+'?calendar=choose')
 // 模拟浏览器不解析安卓协议，同时保留原按钮的真实点击处理。
 await phone.evaluate(a=>a.addEventListener('click',ev=>ev.preventDefault(),{once:true}))
 await phone.click();await wait(p,'.calendarSheet .nativeTip')
 assert.equal(downloads,0)
 assert((await p.locator('.calSummary').innerText()).includes('23:40'))
 assert((await p.locator('.calSummary').innerText()).includes('2027年1月22日 01:10'))
 assert((await p.locator('.calSummary').innerText()).includes('16:40'))
 assert((await p.locator('.calSummary').innerText()).includes('18:10'))
 const outlook=new URL(await p.locator('.calendarSheet [data-calendar=microsoft]').getAttribute('href'))
 safe(outlook.href,seat)
 assert.equal(outlook.searchParams.get('subject'),fields.theme)
 assert.equal(Date.parse(outlook.searchParams.get('startdt')),e.start)
 assert.equal(Date.parse(outlook.searchParams.get('enddt')),e.end)
 if(!remote)await shot(p,'calendar-alternate',false)
 for(const w of [320,360,375,390,430,768,1024]){
  await p.setViewportSize({width:w,height:780});await fit(p)
 }
 await leave(p)
 await p.setViewportSize({width:390,height:844})
 await enter(p,args['S.browser_fallback_url']);await wait(p,'.calendarSheet .nativeTip')
 assert.equal(p.url(),guest)
 // 不访问电脑的真实剪贴板。在虚构访客页模拟拒绝复制，仍能选中完整日程。
 await p.evaluate(()=>Object.defineProperty(navigator,'clipboard',{value:{writeText:async()=>{throw Error('disabled')}}}))
 await step(p,'copySchedule')
 await wait(p,'textarea.copybox')
 const copied=await p.locator('textarea.copybox').inputValue()
 assert(copied.includes(fields.theme)&&copied.includes(fields.venue)&&copied.includes('北京时间')&&copied.includes('01:10'))
 assert(!copied.includes(seat.code)&&!copied.includes(seat.alias))
 await leave(p)
 await step(p,'otherCalendar');await wait(p,'[data-calendar=download]')
 const [ics]=await Promise.all([p.waitForEvent('download'),click(p,'[data-calendar=download]')])
 assert(ics.suggestedFilename().endsWith('.ics'))
 await ics.delete()
 assert.equal(downloads,1)
 const normal=await get(p,path+'/calendar.ics')
 assert(normal.headers()['content-disposition'].startsWith('attachment'))
 const raw=await normal.text()
 assert(raw.includes('TRIGGER:-PT15M')&&raw.includes('DTSTART:20270121T154000Z')&&raw.includes('DTEND:20270121T171000Z'))
 assert(!raw.includes(seat.code)&&!raw.includes(seat.alias))
 assert(raw.split('\r\n').every(l=>Buffer.byteLength(l,'utf8')<=75))
 await leave(p)
 await step(p,'cancel');await okDialog(p);await wait(p,'#signup')
 assert.equal(await p.locator('#calendar').count(),0)
 assert.equal((await get(p,path+'/calendar.ics')).status(),403)
 phase='desktop'
 await join(desktop,'练习书页')
 assert.equal(await desktop.locator('.eventCalendar [data-calendar=phone]').count(),0)
 assert.equal(await desktop.locator('.eventCalendar [data-calendar=microsoft]').count(),1)
 assert.equal(await desktop.locator('.eventCalendar [data-calendar=google]').count(),1)
 await step(desktop,'otherCalendar');await wait(desktop,'.calSummary')
 assert(!(await desktop.locator('.calSummary').innerText()).includes('本机时间'))
 await fit(desktop)
 await leave(desktop)
 assert((await post(desktop,path,{action:'cancel'})).ok())
 phase='apple'
 await join(q,'练习玉兰')
 assert.equal(await q.locator('#calendar').getAttribute('data-calendar'),'apple')
 const apple=await get(q,await q.locator('#calendar').getAttribute('href'))
 assert(apple.headers()['content-disposition'].startsWith('inline'))
 await fit(q)
 assert((await post(q,path,{action:'cancel'})).ok())
 assert((await post(hostTab,resource,{action:'close',confirm:true})).ok())
 assert.equal((await get(hostTab,resource+'/calendar.ics')).status(),409)
 const tricky=eventLinks({theme:'风;end;S.foo=bar&+%',venue:'窗 # 1;L.test=1',start:e.start,end:e.end,lead:15})
 assert(!tricky.android.includes(';S.foo=')&&!tricky.android.includes(';L.test='))
 assert.equal(new URL(tricky.google).searchParams.get('location'),'窗 # 1;L.test=1')
 assert.equal(app.errors.length,0)
 console.log('PASS',remote?'online':'local','Android opens prefilled editor without download, supported phone handoff, blocked fallback, user-selected file, cross-midnight, Beijing and Berlin time, private seats, cancellation, iPhone inline, host. No calendar saved.')
}catch(e){
 console.error('FAIL',phase,e.name,String(e.message).replace(/[a-z_0-9-]{8,}/ig,'…').slice(0,170),e.stack?.split('\n').filter(l=>l.trim().startsWith('at file')).slice(-2).join(' '))
 if(!remote)await shot(p,'error',false).catch(()=>{})
 process.exitCode=1
}finally{
 try{
  if(resource){
   const before=await get(hostTab,resource)
   if(before.ok()&&(await before.json()).theme===fields.theme){
    await post(hostTab,resource,{action:'share',confirm:true,value:false})
    const del=await post(hostTab,resource,{action:'erase',confirm:true})
    if(!del.ok()||(await get(hostTab,resource)).status()!==404)throw Error('fixture cleanup failed')
    console.log('temporary event removed')
   }
  }
 }finally{await app.close()}
}
