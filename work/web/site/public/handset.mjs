// 手机私钥由浏览器生成，禁止导出。配对不跟随书案取回码，也不在地址里留下授权。
import {$,h,I,modal,close,toast,call,post,button,busy,confirmBox} from './shared.mjs'
import {S,go} from './state.mjs'
import {markPair,markPicture,validCode,validInk,compareStamp} from './ink-format.mjs'
const bytes=t=>new TextEncoder().encode(t)
const base=b=>btoa(String.fromCharCode(...new Uint8Array(b))).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'')
const hash=t=>crypto.subtle.digest('SHA-256',bytes(t))
const sign=async(k,body)=>base(await crypto.subtle.sign({name:'ECDSA',hash:'SHA-256'},k,bytes(body)))
const storage='jiang-an.mobile-authority.1'
const pending='jiang-an.check-approval.1'
function keys(){
 return new Promise((ok,no)=>{
  const req=indexedDB.open(storage,1)
  req.onupgradeneeded=()=>req.result.createObjectStore('owner')
  req.onerror=()=>no(Error('浏览器不能保留配对，请用系统浏览器扫码。'))
  req.onblocked=()=>no(Error('请关掉其他江岸页面，重新扫码。'))
  req.onsuccess=()=>ok(req.result)
 })
}
async function keyBox(op,id='',item){
 const b=await keys()
 try{
  return await new Promise((ok,no)=>{
   const tx=b.transaction('owner',op==='read'?'readonly':'readwrite'),o=tx.objectStore('owner')
   const q=op==='read'?o.get(id):op==='write'?o.put(item,id):op==='erase'?o.delete(id):o.clear()
   tx.oncomplete=()=>ok(q.result)
   tx.onerror=tx.onabort=()=>no(Error('浏览器不能保留配对，请用系统浏览器扫码。'))
  })
 }finally{b.close()}
}
export const paired=()=>!!S.status?.studio?.paired
export const painting=s=>['queued','drawing'].includes(s?.job?.stage)
const notes={
 login:'请在电脑上重新登录 ChatGPT。',changed:'电脑换了账户，请核对后重新配对。',install:'请先在电脑打开创作工具。',
 limit:'ChatGPT 额度暂时用完，请查看账户用量。',network:'暂时连不上电脑，请查看电脑上的配对页。',
 image:'这次没有拿到新图，原来的画稿还在。',access:'这台电脑暂时不能用指定的模型。',full:'请先在书案整理旧画稿。',format:'这张画稿未能读入。',error:'这次没画成，请稍后再试。'
}
export const note=k=>notes[k]||notes.error
export function claimInAddress(){
 const t=location.hash.match(/^#press\/pair\/([^/]*)$/)
 if(!t)return ''
 history.replaceState(null,'','#press')
 return validCode(t[1])?t[1]:'invalid'
}
export function checking(){
 try{const x=JSON.parse(sessionStorage.getItem(pending));if(validCode(x?.id)&&x.until>Date.now())return x.id}catch{}
 return ''
}
const clear=()=>{try{sessionStorage.removeItem(pending)}catch{}}
export async function connectPhone(ticket){
 const d=modal('配对我的手机','<section class="phonePair"><div id="pairWriting" role="status"><i class="spin"></i> 正在核对</div></section>','small-dialog')
 const box=$('#pairWriting',d)
 const alive=()=>d.open&&box.isConnected
 const say=html=>{if(alive())box.innerHTML=html}
 let id=''
 try{
  if(paired()){clear();return showDevice()}
  if(!crypto.subtle||!window.indexedDB)throw Error('请用手机自带的浏览器重新扫码。')
  if(ticket){
   if(!validCode(ticket))throw Error('配对码不完整，请重新扫码。')
   id=base(await hash(ticket))
   if(id!==checking()){
    const pair=await crypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},false,['sign','verify'])
    const pub=base(await crypto.subtle.exportKey('spki',pair.publicKey))
    await keyBox('clear')
    await keyBox('write',id,{key:pair.privateKey,pub})
   }
  }else id=checking()
  const member=id&&await keyBox('read',id)
  if(!member?.key||member.key.extractable)throw Error('请在电脑上刷新配对码，重新扫码。')
  const message=markPair(id,member.pub)
  const stamp=compareStamp(new Uint8Array(await hash(message)))
  if(!alive())return
  if(ticket){
   const proof=await sign(member.key,message)
   await post('/api/studio/join',{ticket,pub:member.pub,proof})
   ticket=''
   try{sessionStorage.setItem(pending,JSON.stringify({id,until:Date.now()+180000}))}catch{}
  }
  say('<span class="inkOverline">江岸拾光 · 本人配对</span><strong class="compareInk">'+h(stamp)+'</strong><p>电脑上也显示这六位数时，点电脑上的「允许配对」。</p><p class="inkFine">只配对自己的电脑，不要把数字发给任何人。</p><span class="inkWaiting"><i class="spin"></i> 等待电脑确认</span>')
  const until=Date.now()+183000
  while(alive()&&Date.now()<until){
   try{
    const s=await post('/api/studio/paired',{id})
    if(s.paired&&s.pair===id){
     clear()
     S.status.studio=s
     if(alive()){go('press',{...S.draft||{},openDrawing:true});toast('配对成功。现在可以直接画图了。')}
     return
    }
   }catch(e){if(e.code===410||e.code===403)throw e}
   await new Promise(r=>setTimeout(r,1400))
  }
  if(alive())throw Error('等待超时，请在电脑上重新扫码。')
 }catch(e){
  clear()
  if(id&&!paired())await keyBox('erase',id).catch(()=>{})
  const msg=e.name==='Error'&&e.message&&!/[A-Za-z]{8}/.test(e.message)?e.message:'请用系统浏览器扫码，并允许保存网站数据。'
  say('<p role="alert">'+h(msg)+'</p><p class="inkFine">请回到本人电脑的「手机配对」页，重新获取二维码。</p>')
 }
}
export async function deviceState(){
 const stamp=S.status?.artSpace
 const s=await call('/api/studio/status')
 if(S.status?.artSpace===stamp)S.status.studio=s
 return s
}
export function showDevice(){
 const s=S.status.studio
 if(!s?.paired)return
 const d=modal('管理配对','<div class="prose"><h3>'+h(s.online?'电脑已连接':'电脑已离线')+'</h3><p>只允许这台手机请求画图。生成会使用你电脑上登录的 ChatGPT 额度，画好后存入本人的书案。</p><p>配对到 '+h(new Date(s.until).toLocaleDateString('zh-CN'))+'。更换浏览器或清除网站数据后需重新配对。</p></div><div class="row end gap10 top16">'+button('forgetPhone','Unlink','解除配对','btn ghost')+button('toInk','Brush','回到文创','btn red')+'</div>','small-dialog')
 $('[data-action=toInk]',d).onclick=()=>go('press')
 $('[data-action=forgetPhone]',d).onclick=async()=>{
  if(!await confirmBox('解除配对','本手机将不能再请这台电脑画图。正在创作的画稿可能无法取回，已保存的作品不会删除。','解除配对',true))return
  await post('/api/studio/forget',{confirm:true,id:s.pair})
  await keyBox('erase',s.pair).catch(()=>{})
  S.status.studio={paired:false};clear();go('press');toast('已解除配对。')
 }
}
export async function preparePicture(s,theme,style,brief){
 const member=await keyBox('read',s.pair).catch(()=>null)
 if(!member?.key||member.key.extractable)throw Error('配对已丢失。请先解除配对，再重新扫码。')
 const x={pair:s.pair,id:base(crypto.getRandomValues(new Uint8Array(32))),issued:s.now,theme,style,brief}
 if(!validInk(x))throw Error('请用不含私人信息的公开主题和要求。')
 const proof=await sign(member.key,markPicture(x))
 return {...x,proof,space:S.status.artSpace}
}
