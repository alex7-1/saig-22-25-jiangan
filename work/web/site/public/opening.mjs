// 独立于主程序。主程序或首屏样式下载失败时，保留原网址和书案。
const pending=document.getElementById('opening')
function recover(message){
 if(document.getElementById('reloadPage'))return
 const notice=document.createElement('div')
 notice.setAttribute('role','alert')
 notice.style.cssText='position:fixed;inset:auto 12px 12vh;z-index:5000;margin:auto;max-width:28em;padding:16px;text-align:center;background:var(--surface,#fffdf6);color:var(--ink,#203d36);border:1px solid var(--border,#d9cfb8)'
 notice.textContent=message+' '
 const retry=document.createElement('button')
 retry.id='reloadPage'
 retry.textContent='重新加载'
 retry.className='btn red'
 retry.onclick=()=>location.reload()
 notice.append(retry)
 document.body.append(notice)
}
function check(){
 if(pending?.isConnected&&!pending.dataset.started)recover('页面未打开')
 else if([...document.querySelectorAll('link[data-screen]')].some(l=>!l.sheet?.cssRules?.length))recover('页面未载全')
 else document.getElementById('reloadPage')?.parentElement.remove()
}
window.addEventListener('load',check,{once:true})
const timer=setTimeout(()=>{if(pending?.isConnected&&!pending.dataset.started)recover('网络较慢')},8500)
window.addEventListener('load',()=>clearTimeout(timer),{once:true})
