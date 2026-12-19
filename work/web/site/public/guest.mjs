import {$,h,I,logo,toast,call,post,modal,close,confirmBox,busy,mark,button,ib,timeCN,joinErrors,blank} from './shared.mjs'
import {calendarStrip,calendarChoices,calendarClick,checkReturn,closeCalendar} from './calendar.mjs'
import {ticketKey,remember,forget,kept} from './kept.mjs'
import {css} from './shared.mjs'
joinErrors()
css('/passage.css')
function ticketTools(e){
 if(!e.seat||e.status==='ended')return ''
 const saved=kept(e.id)
 return `<div class="ticketTools">
 ${saved?'<a class="btn" href="/#tickets">'+I('Ticket')+'我的票</a>':button('keepTicket','Bookmark','存入场票','btn red')}
 ${button('ticketImage','Download','下载票图','btn ghost')}
 </div><p class="ticketHint">${saved?'已存本机，可从首页「我的票」找回。':'仅在本机保存入口，票图请勿转发。'}</p>`
}
function guestNav(){
 $('#guestTop').innerHTML='<a href="/" aria-label="江岸拾光首页">'+logo()+'</a><a href="/#tickets" class="deskLink ticketLink">'+I('Ticket',19)+'我的票</a>'
}
function updateKeep(){
 const slot=$('#ownTicket')
 if(slot&&data?.seat)slot.innerHTML=ticketTools(data)
}
guestNav()

const target=$('#guest'),path='/join/'+location.pathname.split('/').pop()
const states={open:'报名中',full:'名额已满',paused:'暂停报名',started:'已开场',ended:'已结束'}
let data,last='',offline=false,pending=false,stop=false,next=0,notified=false,first=true
window.__ttPeople=()=>data?{key:data.seat?'seated':'visiting',load:look=>post(path+'/ttlooks',{look})}:null
const picture=()=>path+'/picture.jpg'
const canNotify=window.isSecureContext&&typeof Notification!=='undefined'
const info=(icon,tag,content)=>`<div>${I(icon,18)}<dt>${tag}</dt><dd>${h(content)}${tag==='主办'?'<tt-companion hidden data-seat="host"></tt-companion>':''}</dd></div>`
const aliasError=()=>{$('#alias')?.setCustomValidity('请输入 1 至 12 字昵称，可用汉字、字母和短数字。')}
const nudge=e=>e.seat?.delivered&&!e.seat?.read&&e.status!=='ended'
function form(e){
 if(e.preview&&e.status!=='ended')return '<div class="note">预览页暂不收报名。</div>'
 if(e.status!=='open')return `<div class="note"><b>${states[e.status]}</b>　${e.status==='full'?'有人取消后可再报名。':e.status==='paused'?'请留意主办方安排。':'本场报名已截止。'}</div>`
 return `<form id="signup">
  <label class="field"><span>昵称<i>每人一席</i></span><input id="alias" maxlength="12" type="text" name="alias" autocomplete="off" placeholder="如 小燕子，别填真名和电话" required></label>
  <label class="consent"><input type="checkbox" required name="agree" id="agree">同意主办方仅为本场报名、提醒和签到使用昵称。活动结束七天后自动清除报名明细。</label>
  <button class="btn red full tall top16" type="submit">${I('Pass',25)}报名领票</button>
  <p class="muted small top12">免费参加，一人一席。未成年人请由监护人陪同，同行者各占一席。</p>
 </form>`
}
function ticket(e){
 const s=e.seat,ended=e.status==='ended',early=!ended&&e.status!=='started'
 const canDrop=!s.checked&&early
 return `<section class="ticket">
  <div class="row between"><b>${I('Ticket',20)} 我的入场票</b><span class="pill">${s.checked?'已签到':ended?'已结束':'已报名'}</span></div>
  <div class="ticketCentre"><strong>${h(s.code)}</strong><span>${h(s.alias)}<tt-companion hidden data-seat="self"></tt-companion> · ${h(e.theme)}</span>
   <div class="ticketTrip"><div><b>开场</b><span>${timeCN(e.start,true)}（北京）</span></div><div><b>集合</b><span>${h(e.venue)}</span></div></div>
  </div>
  <div class="small">${s.checked?'签到成功。谢谢你来江岸。':ended?'本次活动已结束。':'请在集合点出示票号。'}</div>
  <div id="ownTicket">${ticketTools(e)}</div>
 </section>
 ${!ended?`<section class="alarm">
 <div class="row between"><b>${I('Bell',18)} 提前提醒</b>${canNotify&&Notification.permission==='default'?button('notify','BellRing','开通知','text-btn'):''}</div>
 <p class="small">${s.read?'已确认提醒。':s.delivered?'提醒已到。':'北京时间 '+timeCN(s.due)+' · 需打开本页'}</p>
 </section>${calendarStrip(e)}`:''}
 ${canDrop?button('cancel','', '取消报名','text-btn drop'):''}`
}
function draw(e){
 const alias=$('#alias')?.value,agree=$('#agree')?.checked,focused=document.activeElement?.id
 document.title=(nudge(e)?'【开场提醒】':e.seat?'入场票 · ':'')+e.theme+' · 江岸拾光'
 guestNav()
 const notice=nudge(e)
 target.innerHTML=`<div id="netInfo" role="status" hidden></div>
 ${notice?`<div class="reminder" role="alert">${I('BellRing',25)}<div><b>${e.status==='started'?'活动已开始':'活动要开始了'}</b><p>${h(e.theme)}　${timeCN(e.start)}<br>集合 · ${h(e.venue)}</p></div>${button('read','','知道了','btn slim')}</div>`:''}
 <div class="invite ${e.seat?'joined':''} guest-${e.style}">
  <div class="gHero">
   <div><small>${h(e.kind)}　·　邀请函</small><h1>${h(e.theme)}</h1><p>${h(e.copy)}</p></div>
   <div class="gImage"><img src="${picture()}?s=${e.style}" alt="活动插画">${mark('AI生成')}</div>
  </div>
  <div class="gBody">
   ${e.seat?ticket(e):''}
   <div class="row between gStatus"><b>${e.preview&&e.status==='open'?'预览 · 未开放':states[e.status]}</b><span>${e.status==='ended'?'免费活动':'剩 '+e.remaining+' 席　/　共 '+e.cap+' 席'}</span></div>
   <dl class="gList">
    ${info('CalendarDays','时间',e.clock)}
    ${info('MapPin','集合',e.venue)}
    ${info('UserRound','主办',e.host)}
    ${info('Clock','到场','按北京时间，建议提前十分钟。')}
   </dl>
   ${e.seat?'':form(e)}
   <div class="row between gFooter"><small>${e.seat?'请用这个浏览器查票':'一人一席 · 免费'}</small>${button('refresh','RefreshCw','刷新','text-btn')}</div>
  </div>
 </div>`
 if($('#alias')){$('#alias').value=alias||'';$('#agree').checked=!!agree;if(['agree','alias'].includes(focused))$('#'+focused).focus({preventScroll:true})}
 if(notice&&!notified){
   notified=true
   if(!first){window.scrollTo({top:0,behavior:'smooth'});try{navigator.vibrate?.([100,100,100])}catch{}}
   if(canNotify&&Notification.permission==='granted'&&document.hidden)try{new Notification('江岸拾光 · 开场提醒',{body:e.theme+'　'+timeCN(e.start)+'　'+e.venue,icon:'/mark.svg',tag:'jiang-an-'+e.id})}catch{}
 }
 if(!e.seat)notified=false
 first=false
}
function use(e){
 const stamp=JSON.stringify(e)
 if(!e.seat||e.status==='ended')closeCalendar()
 if(!e.seat&&kept(e.id))forget(e.id)
 data=e
 if(last!==stamp||offline){last=stamp;draw(e)}
 checkReturn(e)
 offline=false
}
let reading=null
async function load(withToast=false){
 if(pending||reading||stop)return
 const request=reading=new AbortController()
 try{
  const view=await call(path,'GET',undefined,{signal:request.signal})
  if(reading!==request)return
  use(view)
  if(withToast)toast('已更新')
 }catch(e){
  if(reading!==request)return
  if(e.code===404||!data){closeCalendar();target.innerHTML=blank('Ticket','这张邀请函暂时打不开',e.code===404?'活动已移除，请向主办方核对。':'请检查网络后重试。',button('refresh','RefreshCw','再试一次','btn'));offline=true}
  else {const v=$('#netInfo');if(v){v.hidden=false;v.textContent='网络中断，正在重连。请保留当前票面。'}offline=true}
 }finally{if(reading===request)reading=null}
}
async function action(b,args){
 if(pending)return
 // 用户操作优先于余票轮询，较晚返回的旧票面也不能盖掉操作结果。
 reading?.abort()
 reading=null
 pending=true
 try{
  await busy(b,'请稍候',async()=>{
   try{use(await post(path,args))}
   catch(e){if(e.code===409){use(await call(path))}throw e}
   if(args.action==='join'){window.scrollTo({top:0,behavior:'smooth'});toast('报名成功，请保存入场票。')}
   if(args.action==='cancel')toast('已取消，名额已归还。')
  })
 }finally{pending=false}
}
target.oninput=e=>{if(e.target.id==='alias')e.target.setCustomValidity('')}
target.onsubmit=async e=>{
 e.preventDefault()
 if(e.target.id!=='signup')return
 const alias=$('#alias').value.trim().normalize('NFKC')
 if(!/^[\p{L}\d·_-]{1,12}$/u.test(alias)||/\d{5}|^\d+$/.test(alias)){aliasError();$('#alias').reportValidity();return}
 await action($('#signup button'),{action:'join',alias,agree:$('#agree').checked})
}
target.onclick=async e=>{
 if(calendarClick(e,data))return
 const b=e.target.closest('[data-action]');if(!b)return
 switch(b.dataset.action){
  case 'keepTicket':
    if(remember(data)){updateKeep();toast('已存入「我的票」')}
    else toast('无法记在本机，请下载票图。',true)
    break
   case 'ticketImage':
    await busy(b,'制票中',async()=>{
     const {ticketImage}=await import('./ticket-image.mjs')
     if(!data?.seat||data.status==='ended')return
     await ticketImage(data);toast('请在下载中查看票图')
    });break
   case 'otherCalendar':calendarChoices(data);break
  case 'refresh':await load(true);break
  case 'notify':{
   try{const perm=await Notification.requestPermission()
   if(perm==='granted'){b.hidden=true;toast('已开启，保持此页打开。')}
   else toast('未开启，仍可存到日历。')}catch{toast('请改用日历提醒。',true)}break
  }
  case 'read':await action(b,{action:'read'});break
  case 'cancel':if(await confirmBox('取消报名','本场入场票将失效，名额将让给其他人。如已存入日历，也请自行删除日程。','确认取消',true))await action(b,{action:'cancel'});break
 }
}
async function poll(){
 if(stop)return
 await load()
 clearTimeout(next)
 if(!stop)next=setTimeout(poll,offline?6500:data?.status==='ended'?18000:data?.seat||data?.status==='full'?2500:6000)
}
document.addEventListener('visibilitychange',()=>{if(!document.hidden)load()})
window.addEventListener('pagehide',()=>{stop=true;clearTimeout(next)})
window.addEventListener('pageshow',e=>{if(e.persisted){stop=false;updateKeep();poll()}})
window.addEventListener('storage',e=>{if(!e.key||e.key===ticketKey)updateKeep()})
poll()
