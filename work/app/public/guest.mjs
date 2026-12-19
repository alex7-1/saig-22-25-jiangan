import {$,h,I,logo,toast,call,post,modal,close,confirmBox,busy,mark,button,ib,timeCN,joinErrors,blank} from './shared.mjs'
joinErrors()





const target=$('#guest'),path='/join/'+location.pathname.split('/').pop()
const states={open:'报名中',full:'名额已满',paused:'暂停报名',started:'已开场',ended:'已结束'}
let data,last='',offline=false,pending=false,stop=false,next=0,notified=false,first=true
const picture=()=>path+'/picture.jpg'
const canNotify=window.isSecureContext&&typeof Notification!=='undefined'
const info=(icon,tag,content)=>`<div>${I(icon,18)}<dt>${tag}</dt><dd>${h(content)}</dd></div>`
const aliasError=()=>{$('#alias')?.setCustomValidity('请输入 1 至 12 字昵称，可用汉字、字母和短数字。')}
const nudge=e=>e.seat?.delivered&&!e.seat?.read&&e.status!=='ended'
function form(e){
 if(e.status!=='open')return `<div class="note"><b>${states[e.status]}</b>　${e.status==='full'?'有人取消后可再报名。':e.status==='paused'?'请留意主办方安排。':'本场报名已截止。'}</div>`
 return `<form id="signup">
  <label class="field"><span>昵称<i>本机限领一张</i></span><input id="alias" maxlength="12" type="text" name="alias" autocomplete="off" placeholder="如 小燕子，别填真名和电话" required></label>
  <label class="consent"><input type="checkbox" required name="agree" id="agree">同意主办方仅为本场报名、提醒和签到使用昵称。活动结束七天后自动清除报名明细。</label>
  <button class="btn red full tall top16" type="submit">${I('Ticket',20)}报名领票</button>
  <p class="muted small top12">免费参加，一人一席。未成年人请由监护人陪同，同行者各占一席。</p>
 </form>`
}
function ticket(e){
 const s=e.seat,ended=e.status==='ended',early=!ended&&e.status!=='started'
 const canDrop=!s.checked&&early
 return `<section class="ticket">
  <div class="row between"><b>${I('Ticket',20)} 我的入场票</b><span class="pill">${s.checked?'已签到':ended?'已结束':'已报名'}</span></div>
  <div class="ticketCentre"><strong>${h(s.code)}</strong><span>${h(s.alias)} · ${h(e.theme)}</span></div>
  <div class="small">${s.checked?'签到成功。谢谢你来江岸。':ended?'本次活动已结束。':'请在集合点出示票号，可以截图保存。'}</div>
 </section>
 ${!ended?`<section class="alarm">
 <b>${I('Bell',18)} 开场提醒</b>
 <p class="small">${s.read?'已确认提醒。':s.delivered?'提醒已到。':'将于 '+timeCN(s.due)+' 提醒你。'} 时间按北京当地计算。</p>
 <p class="small">此页打开且与主办方连通时，会自动提醒。离开前请点“存到日历”，在日历里确认导入并允许提醒。</p>
 <div class="row flexible top12"><a class="btn ghost slim" id="calendar" href="${path}/calendar.ics" download>${I('CalendarPlus')}存到日历</a>
 ${canNotify&&Notification.permission==='default'?button('notify','BellRing','开通知','text-btn'):''}</div></section>`:''}
 ${canDrop?button('cancel','', '取消报名','text-btn drop'):''}`
}
function draw(e){
 const alias=$('#alias')?.value,agree=$('#agree')?.checked,focused=document.activeElement?.id
 document.title=(nudge(e)?'【开场提醒】':e.seat?'入场票 · ':'')+e.theme+' · 江岸拾光'
 $('#guestTop').innerHTML=logo()+'<span>汉口 · 江岸</span>'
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
   <div class="row between gStatus"><b>${states[e.status]}</b><span>${e.status==='ended'?'免费活动':'剩 '+e.remaining+' 席　/　共 '+e.cap+' 席'}</span></div>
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
 data=e
 if(last!==stamp||offline){last=stamp;draw(e)}
 offline=false
}
async function load(withToast=false){
 if(pending||stop)return
 pending=true
 try{
  use(await call(path))
  if(withToast)toast('已更新')
 }catch(e){
  if(e.code===404||!data){target.innerHTML=blank('Ticket','这张邀请函暂时打不开',e.code===404?'活动已移除，请向主办方核对。':'请检查与主办方的网络连接。',button('refresh','RefreshCw','再试一次','btn'));offline=true}
  else {const v=$('#netInfo');if(v){v.hidden=false;v.textContent='暂时连不上主办方。已保留本机票面，正在重连。'}offline=true}
 }finally{pending=false}
}
async function action(b,args){
 if(pending)return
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
 const b=e.target.closest('[data-action]');if(!b)return
 switch(b.dataset.action){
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
window.addEventListener('pageshow',e=>{if(e.persisted){stop=false;poll()}})
poll()
