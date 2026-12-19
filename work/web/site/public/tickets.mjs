import {$,h,I,call,button,blank,timeCN,confirmBox,toast} from './shared.mjs'
import {S,head,main} from './state.mjs'
import {tickets,forget,ticketKey} from './kept.mjs'
import {t} from './language.mjs'

const date=ms=>S.en?new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Shanghai',dateStyle:'medium',timeStyle:'short'}).format(ms):timeCN(ms,true)
function card(data,id){
 const {theme,status,venue,start,checked}=data
 const state=status==='ended'?t('已结束','Ended'):checked?t('已签到','Checked in'):status==='started'?t('已开场','Started'):t('已报名','Reserved')
 return `<a href="/e/${id}" class="stubBody">
  <span class="stubTitle"><b>${h(theme)}</b><span class="pill">${state}</span></span>
  <span>${I('Clock',16)}${date(start)}${t('（北京）',' · Beijing time')}</span>
  <span>${I('MapPin',16)}${h(venue)}</span>
  <strong>${t('查看票面','View ticket')}${I('ArrowRight',17)}</strong>
 </a>`
}
export function mount(sub,data,seq){
 let token=0,cancelled=false
 const loading=new Set()
 const stop=()=>{for(const ctl of loading)ctl.abort();loading.clear()}
 const valid=n=>!cancelled&&seq===S.turn&&n===token
 const sync=async()=>{
  stop()
  const n=++token,items=tickets()
  main.innerHTML=`<div class="shell ticketBook">${head(t('我的票','My tickets'),t('本机留存','This browser'),button('refreshTickets','RefreshCw',t('刷新','Refresh'),'btn ghost slim'))}
   ${items.length?`<p class="muted small">${t('只显示本浏览器存过的入场票，活动结束一天后自动移出。','Saved in this browser until one day after the event.')}</p>
   <div class="stubList">${items.map(({id})=>`<article class="stub" data-ref="${id}">
    <div class="stubContent" aria-live="polite"><div class="waiting" role="status"><i></i>${t('正在查票','Finding ticket')}</div></div>
    ${button('forgetTicket','',t('移出列表','Remove'),'text-btn')}
    </article>`).join('')}</div>`:
    blank('Ticket',t('还没有存票','No tickets saved'),t('用报名时的浏览器打开原邀请函，点「存入场票」。','Open the invitation in the browser you used to register and save your ticket.'),'<a class="btn ghost top16" href="#home">'+t('回到首页','Home')+'</a>')}
    </div>`
  let index=0
  async function next(){
   while(valid(n)&&index<items.length){
    const {id}=items[index++],el=$('[data-ref="'+id+'"] .stubContent',main)
    const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),12500)
    loading.add(controller)
    try{
     const info=await call('/join/'+id+'/ticket','GET',undefined,{signal:controller.signal})
     if(valid(n)){el.innerHTML=card(info,id);el.parentElement.style.order=String(info.status==='ended'?2:info.checked?1:0)}
    }catch(error){
     if(!valid(n))return
     const gone=error.code===404||error.code===403
     el.innerHTML=blank('Ticket',gone?t('这张票已失效','Ticket unavailable'):t('暂时没查到','Connection interrupted'),
      gone?t('请确认报名是否已取消，或改用原浏览器。','Check your registration in the original browser.'):t('请检查网络后刷新。','Check your connection and refresh.'))
    }finally{clearTimeout(timer);loading.delete(controller)}
   }
  }
  await Promise.all(Array.from({length:Math.min(items.length,4)},next))
 }
 main.onclick=async e=>{
  const b=e.target.closest('button[data-action]')
  if(b?.dataset.action==='refreshTickets')return sync()
  if(b?.dataset.action!=='forgetTicket')return
  const item=b.closest('.stub'),id=item.dataset.ref
  if(!await confirmBox(t('移出列表','Remove this ticket?'),t('报名仍有效。要再次查看，请用本浏览器打开原邀请函。','Your reservation stays active. Reopen the original invitation in this browser to see the ticket.'),t('移出','Remove')))return
  if(cancelled)return
  if(!forget(id))return toast(t('无法更新，请重试。','Unable to update. Try again.'),true)
  await sync()
 }
 const restored=e=>{if(e.persisted&&!cancelled)sync()}
 const changed=e=>{if(!e.key||e.key===ticketKey)sync()}
 window.addEventListener('pageshow',restored)
 window.addEventListener('storage',changed)
 S.release=()=>{cancelled=true;stop();window.removeEventListener('pageshow',restored);window.removeEventListener('storage',changed)}
 sync()
}
