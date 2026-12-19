// 明暗主题。普通脚本（不是模块），放在 <head> 里先于样式执行，首屏前就设好 html[data-theme]，不闪白。
// 记住选择：localStorage 键 saig-theme，值 light / dark；没选过就跟随系统，系统切换时跟着变。
// 页头按钮由本文件插入：主站放在「我的书案」和帮助之间，报名页放在「我的票」旁，其他页面放进 [data-theme-slot]，都没有就固定在右上角。
(()=>{
 'use strict'
 const KEY='saig-theme',root=document.documentElement,DARK_PAPER='#14120f'
 const system=window.matchMedia?matchMedia('(prefers-color-scheme: dark)'):{matches:false,addEventListener(){}}
 const saved=()=>{try{const v=localStorage.getItem(KEY);return v==='light'||v==='dark'?v:''}catch{return ''}}
 const store=v=>{try{localStorage.setItem(KEY,v)}catch{}}
 const mode=()=>saved()||(system.matches?'dark':'light')
 const english=()=>/^en\b/i.test(root.lang||'')
 const icons={
  dark:'<svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true" focusable="false"><path d="M20.5 14.2A8.5 8.5 0 0 1 9.8 3.5a8.5 8.5 0 1 0 10.7 10.7Z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>',
  light:'<svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true" focusable="false"><g fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M5.3 18.7l1.6-1.6M17.1 6.9l1.6-1.6"/></g></svg>'
 }
 function label(button){
  const now=root.dataset.theme==='dark'?'dark':'light',next=now==='dark'?'light':'dark'
  const text=english()?(next==='dark'?'Dark':'Light'):(next==='dark'?'暗色':'亮色')
  // 只在内容真要变时才重写，免得和页头监听互相触发。
  if(button.dataset.shown!==next+text){button.dataset.shown=next+text;button.innerHTML=icons[next]+'<span>'+text+'</span>'}
  button.setAttribute('aria-pressed',String(now==='dark'))
  button.setAttribute('aria-label',english()?(next==='dark'?'Switch to dark mode':'Switch to light mode'):(next==='dark'?'换成暗色':'换成亮色'))
  button.title=button.getAttribute('aria-label')
 }
 function apply(value){
  root.dataset.theme=value
  root.style.colorScheme=value
  const meta=document.querySelector('meta[name="theme-color"]')
  if(meta){if(!meta.dataset.light)meta.dataset.light=meta.content;meta.content=value==='dark'?DARK_PAPER:meta.dataset.light}
  document.querySelectorAll('.themeToggle').forEach(label)
 }
 apply(mode())
 system.addEventListener?.('change',()=>{if(!saved())apply(mode())})
 window.addEventListener('storage',e=>{if(e.key===KEY)apply(mode())})

 const style=`
html body .themeToggle{display:inline-flex;align-items:center;justify-content:center;gap:5px;min-height:40px;min-width:40px;margin:0;padding:4px 6px;border:0;background:transparent;color:inherit;font:inherit;font-size:14px;line-height:1;letter-spacing:.02em;white-space:nowrap;cursor:pointer;box-shadow:none}
html body .themeToggle svg{flex:none}
html body .themeToggle:hover{color:var(--rust,var(--red,#a63521));background:transparent}
html body .themeToggle:focus-visible{outline:2px solid currentColor;outline-offset:2px}
html body .themeToggle.floating{position:fixed;top:10px;right:10px;z-index:50;background:var(--surface,var(--paper,#fffdf6));border:1px solid var(--border,var(--line,#d9cfb8));color:var(--ink,#203d36)}
#guestTop .themeToggle{margin-left:10px}
@media(max-width:420px){html body .themeToggle{font-size:13px;gap:3px;padding:4px 2px;min-width:36px}}
@media(max-width:400px){html body #mast .mastEnd{gap:7px}html body #mast .ticketLink svg{display:none}}
@media(max-width:340px){html body .themeToggle span{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}html body #mast .mastEnd{gap:3px}html body #mast .themeToggle{min-width:30px;padding:4px 0}}
`
 function button(extra){
  const b=document.createElement('button')
  b.type='button';b.className='themeToggle'+(extra?' '+extra:'')
  b.addEventListener('click',()=>{const next=root.dataset.theme==='dark'?'light':'dark';store(next);apply(next)})
  label(b)
  return b
 }
 function place(){
  const end=document.querySelector('#mast .mastEnd')
  if(end){
   let b=end.querySelector('.themeToggle')
   if(!b){b=button();end.insertBefore(b,end.querySelector(':scope > .ib')||null)}
   else label(b)
   return true
  }
  const top=document.getElementById('guestTop')
  if(top&&top.children.length){
   if(!top.querySelector('.themeToggle'))top.appendChild(button())
   return true
  }
  const slot=document.querySelector('[data-theme-slot]')
  if(slot){if(!slot.querySelector('.themeToggle'))slot.appendChild(button());return true}
  return false
 }
 function start(){
  const s=document.createElement('style');s.textContent=style;document.head.appendChild(s)
  // 主站和报名页的页头由程序反复重画，重画后补回按钮。
  const watch=new MutationObserver(()=>{if(place())floating?.remove()})
  for(const id of ['mast','guestTop']){const el=document.getElementById(id);if(el)watch.observe(el,{childList:true,subtree:true})}
  let floating=null
  if(!place()&&!document.getElementById('mast')&&!document.getElementById('guestTop')){floating=button('floating');document.body.appendChild(floating)}
  // 换中英文时页头会重画，这里同时跟着改按钮文字。
  new MutationObserver(()=>document.querySelectorAll('.themeToggle').forEach(label)).observe(root,{attributes:true,attributeFilter:['lang']})
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true})
 else start()
})()
