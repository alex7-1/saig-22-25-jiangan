import {$,h,I,modal,close,button,copy,css} from './shared.mjs'
import {eventLinks,localSpan} from './calendar-links.mjs'
css('/calendar.css')
const android=/Android/i.test(navigator.userAgent)||navigator.userAgentData?.platform==='Android'
const apple=/iPhone|iPad|iPod/i.test(navigator.userAgent)||/Macintosh/.test(navigator.userAgent)&&navigator.maxTouchPoints>1
const active=e=>e&&e.status!=='ended'
const urls=(e,host)=>{
 const back=new URL(location.origin+(host?'/':'/e/'+e.id))
 back.searchParams.set('calendar','choose')
 if(host)back.hash='event/'+e.id
 return {...eventLinks(e,{organizer:host,fallback:back.href}),ics:(host?'/api/events/':'/join/')+e.id+'/calendar.ics'}
}
const anchor=(id,what,title,url,icon='CalendarPlus',main=false)=>{
 const outside=what==='google'||what==='microsoft'
 return '<a '+(id?'id="'+id+'" ':'')+'class="btn '+(main?'':'ghost ')+'slim" data-calendar="'+what+'" href="'+h(url)+'"'+
  (outside?' target="_blank" rel="noopener noreferrer" referrerpolicy="no-referrer"':'')+'>'+I(icon,17)+title+'</a>'
}
const google=(u,id='',main=true)=>anchor(id,'google','谷歌日历',u.google,'CalendarPlus',main)
const ms=(u,id='')=>anchor(id,'microsoft','微软日历',u.microsoft)
const mobile=(u,id='')=>android?anchor(id,'phone','手机日历',u.android,'Smartphone'):apple?anchor(id,'apple','苹果日历',u.ics+'?open=1','CalendarPlus',!!id):''
const msg=e=>e.status==='started'?'活动已开始':('在日历里选提前 '+e.lead+' 分钟提醒，再点「保存」。')
const timeRange=s=>s.split(' – ').map(t=>'<span class="timeItem">'+h(t)+'</span>').join(' – ')
export function calendarStrip(e){
 if(!active(e))return ''
 const u=urls(e,false)
 const links=apple?mobile(u,'calendar')+google(u,'',false):google(u,'calendar')+(android?mobile(u):ms(u))
 return '<section class="eventCalendar" aria-labelledby="calTitle"><div class="calHead"><b id="calTitle">添加日历</b>'+button('otherCalendar','','其他方式','text-btn')+
  '</div><div class="calGrid">'+links+'</div><small>'+msg(e)+'</small></section>'
}
let pending=null
function stopped(){
 if(!pending)return
 clearTimeout(pending)
 pending=null
 window.removeEventListener('pagehide',stopped)
 window.removeEventListener('blur',stopped)
 document.removeEventListener('visibilitychange',hidden)
}
function hidden(){if(document.hidden)stopped()}
export function closeCalendar(){
 stopped()
 if($('#dialog[open] .calendarSheet'))close()
}
function tryNative(e,host){
 stopped()
 const path=location.href
 pending=setTimeout(()=>{
  stopped()
  if(!document.hidden&&path===location.href)calendarChoices(e,host,true)
 },1800)
 document.addEventListener('visibilitychange',hidden)
 window.addEventListener('blur',stopped)
 window.addEventListener('pagehide',stopped)
}
export function calendarClick(ev,e,host=false){
 const link=ev.target.closest('[data-calendar]')
 if(!link)return false
 if(!active(e)||!host&&!e.seat){ev.preventDefault();closeCalendar();return true}
 const kind=link.dataset.calendar
 stopped()
 if(kind==='phone')tryNative(e,host)
 if(['google','microsoft','apple'].includes(kind)){
  const note=$('.calendarSheet .calNote')||$('.eventCalendar small')
  if(note)note.textContent='请在日历里核对时间和提醒，点「保存」。'
 }
 return true
}
export function checkReturn(e,host=false){
 if(new URLSearchParams(location.search).get('calendar')!=='choose')return
 history.replaceState(null,'',location.pathname+location.hash)
 if(active(e)&&(host||e.seat))calendarChoices(e,host,true)
}
export function calendarChoices(e,host=false,blocked=false){
 if(!active(e)||!host&&!e.seat)return
 stopped()
 const u=urls(e,host)
 const cn=localSpan(e,true),local=localSpan(e)
 const deviceTime=cn!==local?'<div><dt>本机时间</dt><dd>'+timeRange(local)+'</dd></div>':''
 const d=modal('添加日历','<section class="calendarSheet">'+
  '<div class="calSummary"><h3>'+h(e.theme)+'</h3><dl><div><dt>北京时间</dt><dd>'+timeRange(cn)+'</dd></div>'+deviceTime+
  '<div><dt>集合地点</dt><dd>'+h(e.venue)+'</dd></div></dl></div>'+
  (blocked?'<p role="status" class="nativeTip">手机日历没打开？试试谷歌日历，或复制日程。</p>':'')+
  '<div class="calGrid">'+google(u)+ms(u)+mobile(u)+button('copySchedule','Copy','复制日程','btn ghost slim')+'</div>'+
  '<p class="calNote" role="status">'+msg(e)+'</p><div class="calBottom"><small>不包含昵称和票号</small>'+
  '<a href="'+h(u.ics)+'" data-calendar="download" download class="text-btn">'+I('Download',16)+'下载文件</a></div></section>','small-dialog')
 const section=$('.calendarSheet',d)
 section.onclick=ev=>calendarClick(ev,e,host)
 $('[data-action=copySchedule]',d).onclick=()=>copy(u.text)
 d.addEventListener('close',stopped,{once:true})
}
