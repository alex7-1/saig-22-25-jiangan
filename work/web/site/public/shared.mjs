import icons from './icons.mjs'
const uiText=(zh,en)=>document.documentElement.lang==='en'?en:zh
import {woodcuts} from './woodcuts.mjs'
export const $=(selector,root=document)=>root.querySelector(selector)
export const $$=(selector,root=document)=>[...root.querySelectorAll(selector)]
export const h=s=>String(s??'').replace(/[<>"'&]/g,k=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[k]))
export const I=(name,n=18,c='')=>`<svg class="icon ${c}${name==='SealDone'?' filed':''}" width="${n}" height="${n}" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${woodcuts[name]||icons[name]||icons.Circle}</svg>`
export function logo(){return `<span class="brand"><img alt="" src="/mark.svg" width="38" height="38"><strong>江岸拾光</strong></span>`}
export const cnNum=n=>['〇','一','二','三','四','五','六','七','八','九','十','十一','十二'][n]||String(n)
export const button=(act,icon,label,cls='btn',attrs='')=>`<button type="button" class="${cls}" data-action="${act}" ${attrs}>${icon?I(icon):''}${h(label)}</button>`
export const ib=(act,icon,label,attrs='')=>`<button type="button" class="ib" data-action="${act}" aria-label="${h(label)}" title="${h(label)}" ${attrs}>${I(icon,19)}</button>`
export const attr=(name,value)=>`data-${name}="${h(value)}"`
export const timeCN=(ms,year=false)=>{const a=new Date(+ms+28800000);return [year?a.getUTCFullYear()+'年':'',a.getUTCMonth()+1,'月',a.getUTCDate(),'日 ',a.toISOString().slice(11,16)].join('')}
export const inputTime=ms=>new Date(+ms+28800000).toISOString().slice(0,16)
export const mark=(word='插画由AI生成')=>`<span class="artmark">${h(word)}</span>`
export async function call(path,method='GET',body,opts={}){
 let response
 const lightweight=method==='GET'&&(/^\/api\/(?:desk|status)$/.test(path)||path.startsWith('/samples/'))
 const signal=opts.signal||(lightweight&&typeof AbortSignal.timeout==='function'?AbortSignal.timeout(16000):undefined)
 try{
  response=await fetch(path,{method,signal,cache:'no-store',headers:{'X-Jiang-An':'studio',...body!==undefined?{'Content-Type':opts.raw?'application/octet-stream':'application/json'}:{},...opts.headers},body:body===undefined?undefined:opts.raw?body:JSON.stringify(body)})
 }catch(e){if(e.name==='AbortError')throw e;if(e.name==='TimeoutError')throw new Error(uiText('网络较慢，请重试。',"Slow connection. Try again."));throw new Error(uiText('暂时无法连接，请检查网络再试。',"Check your connection and try again."))}
 // 仅启动与书案两项只读请求短暂拥挤时等候一次。限流方另有等待要求时不抢跑。
 if(response.status===429&&method==='GET'&&(path==='/api/status'||path==='/api/desk')&&!opts.waited&&!response.headers.has('Retry-After')){
  await response.body?.cancel().catch(()=>{})
  await new Promise(resolve=>setTimeout(resolve,1300+Math.random()*800))
  return call(path,method,body,{...opts,waited:true})
 }
 const mime=response.headers.get('content-type')||''
 if(!response.ok){const x=await response.json().catch(()=>({}));throw Object.assign(new Error(x.error||uiText('暂时无法完成，请重试。',"Unable to finish. Try again.")),{reason:x.reason,code:response.status})}
 const broken=e=>{if(e.name==='AbortError')throw e;throw new Error(uiText('传输中断，请再试一次。',"The transfer stopped. Please retry."))}
 if(mime.includes('application/json'))return response.json().catch(broken)
 const disp=response.headers.get('content-disposition')||''
 const file=disp.match(/filename\*=UTF-8''(.*)/)?.[1]
 let blob
 if(opts.progress&&response.body){
  const total=Number(response.headers.get('Content-Length'))||0
  let loaded=0
  const parts=[]
  try{
   const reader=response.body.getReader()
   for(;;){
    const {value,done}=await reader.read()
    if(done)break
    parts.push(value);loaded+=value.byteLength;opts.progress(loaded,total)
   }
   if(!loaded||total&&loaded!==total)throw Error()
   blob=new Blob(parts,{type:mime})
  }catch(e){broken(e)}
 }else blob=await response.blob().catch(broken)
 return {blob,file:file?decodeURIComponent(file):'江岸拾光',digest:response.headers.get('x-checked-digest')}
}
export const post=(path,b={},opts)=>call(path,'POST',b,opts)
export function save(blob,name){
 const link=document.createElement('a')
 link.href=URL.createObjectURL(blob);link.download=name;document.body.append(link);link.click();link.remove()
 setTimeout(()=>URL.revokeObjectURL(link.href),40000)
}
export const download=({blob,file})=>save(blob,file)
export function toast(text,bad=false,ms=3800){
 const t=document.createElement('div')
 t.className='toast'+(bad?' error':'')
 t.innerHTML=I(bad?'CircleAlert':'CircleCheck')+'<span>'+h(text)+'</span>'
 const d=$('#dialog[open]')
 if(d){
  let holder=$('.popupToasts',d)
  if(!holder){holder=document.createElement('div');holder.className='popupToasts';holder.setAttribute('aria-live','polite');d.append(holder)}
  holder.append(t)
 }else $('#toasts').append(t)
 t.addEventListener('click',()=>t.remove())
 setTimeout(()=>t.remove(),ms)
}
export async function busy(el,label,act){
 if(!el||el.dataset.busy==='yes')return
 const before=el.innerHTML
 el.dataset.busy='yes';el.disabled=true;el.setAttribute('aria-busy','true');el.innerHTML='<i class="spin"></i>'+h(label)
 try{return await act()}catch(e){if(e.name!=='AbortError')toast(e.message||uiText('请稍后再试',"Please try again."),true,5800)}
 finally{if(el.isConnected){el.dataset.busy='';el.disabled=false;el.removeAttribute('aria-busy');el.innerHTML=before}}
}
export function close(){const d=$('#dialog');if(d?.open)d.close()}
export function modal(title,body,cls='',init=null){
 const d=$('#dialog')
 d.className=cls
 d.setAttribute('aria-labelledby','dialogTitle')
 d.innerHTML=`<div class="dialogHead"><h2 id="dialogTitle">${h(title)}</h2>${ib('close','X',uiText('关闭',"Close"))}</div><div class="dialogBody">${body}</div>`
 if(!d.open)d.showModal()
 document.body.classList.add('locking')
 d.addEventListener('close',()=>{if(!d.open)document.body.classList.remove('locking')},{once:true})
 d.onclick=e=>{if(e.target===d&&!(e.clientX>d.getBoundingClientRect().left&&e.clientX<d.getBoundingClientRect().right&&e.clientY>d.getBoundingClientRect().top&&e.clientY<d.getBoundingClientRect().bottom))close()}
 d.querySelector('[data-action=close]').onclick=close
 init?.(d)
 return d
}
export function confirmBox(title,body,action='确认',danger=false){
 return new Promise(resolve=>{
  let done=false
  const d=modal(title,`<div class="prose">${body}</div><div class="row end gap10 top24">${button('cancelBox','',uiText('取消',"Cancel"),'btn ghost')}${button('agreeBox','',action,'btn '+(danger?'red':''))}</div>`,'small-dialog')
  $('[data-action=cancelBox]',d).onclick=close
  $('[data-action=agreeBox]',d).onclick=()=>{done=true;close()}
  d.addEventListener('close',()=>resolve(done),{once:true})
 })
}
export async function copy(s){
 try{await navigator.clipboard.writeText(s);toast(uiText('已复制',"Copied"))}catch{modal(uiText('长按复制',"Press and hold to copy"),'<textarea class="copybox" readonly>'+h(s)+'</textarea>','',d=>{$('textarea',d).select()})}
}
export const formData=form=>Object.fromEntries(new FormData(form))
export const on=(root,event,query,fn)=>root.addEventListener(event,e=>{const el=e.target.closest(query);if(el&&root.contains(el))fn(el,e)})
export const artKeys=['red','cyan','amber']
export const styleNames=['朱窗归燕','一渡江月','茶香入笺']
export const aiNames=['朱窗','江潮','秋笺']
export const blank=(icon,title,sub,extra='')=>`<div class="empty">${I(icon,34)}<h3>${h(title)}</h3><div class="muted">${h(sub)}</div>${extra}</div>`
export const css=path=>{
 if(typeof __JIANGAN_STYLES__!=='undefined'&&__JIANGAN_STYLES__[path]){
  if(document.querySelector('style[data-page="'+path+'"]'))return
  const style=document.createElement('style')
  style.dataset.page=path;style.textContent=__JIANGAN_STYLES__[path]
  document.head.append(style)
  return
 }
 if(path.startsWith('/'))path=new URL(path.slice(1),import.meta.url).pathname
 if(document.querySelector('link[href="'+path+'"]'))return
 const item=document.createElement('link')
 item.rel='stylesheet';item.href=path;document.head.append(item)
}
export function joinErrors(){
 window.addEventListener('unhandledrejection',e=>{if(e.reason?.name==='AbortError')return;toast(e.reason?.message||'请再试一次',true)})
}
