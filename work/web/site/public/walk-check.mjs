import {$,h,I,post,download,modal,close,button,busy,toast,blank} from './shared.mjs'
import {S,go,main,has} from './state.mjs'
import {walkBar} from './walk.mjs'
import {t,placeTitle,product,pattern} from './language.mjs'
import {selectedName} from './open-draw.mjs'
import {seriesOf} from './collections.mjs'

// 直接检验准备交给游客的原始图片稿。详情页复用同一结果，不拿样图代替。
export async function inspectPiece(input,seq){
 const cfg=structuredClone(input?.original||S.draft)
 const state={blob:input?.blob,file:input?.file}
 let active=true,url='',done=null,controller,retrieving=null,fullUrl=''
 const alive=()=>active&&seq===S.turn
 function clearPreview(){
  if(url&&url!==fullUrl)URL.revokeObjectURL(url)
  url=''
 }
 // 先确认手机能显示这张图，避免一边提示完成一边显示裂图。
 async function loadPreview(encoded){
  const bytes=Uint8Array.from(atob(encoded),c=>c.charCodeAt(0))
  const probe=new Image()
  url=URL.createObjectURL(new Blob([bytes],{type:'image/webp'}))
  await new Promise((resolve,reject)=>{
   probe.onload=()=>probe.naturalWidth&&probe.naturalHeight?resolve():reject(Error('empty'))
   probe.onerror=()=>reject(Error('preview'))
   probe.src=url
  })
 }
 const side=cfg.reverse?'back':cfg.kind
 const kind=cfg.reverse?t('明信片背面','Postcard back'):product(cfg.kind)
 const name=h(placeTitle(cfg.theme))+' · '+kind
 const back=()=>button('pieceBack','ArrowLeft',t('回到作品','Back to design'),'text-btn')
 function layout(html){
  main.innerHTML=`<div class="shell walkReview">${walkBar(2)}
  <div class="titleLine"><h1>${t('检查这张','Check your design')}</h1>${back()}</div>
  <section class="reviewPaper panel">
   <div class="reviewPreview">
    ${url?`<button data-action="pieceZoom" aria-label="${t('放大作品','Zoom')}"><img alt="${kind}" src="${url}"></button>`:'<span class="object o1" aria-hidden="true"></span>'}
    <b>${name}</b><small>${h(S.en?pattern(cfg):selectedName(cfg))}${url?button('pieceZoom','ZoomIn',t('放大','Zoom'),'text-btn miniZoom'):''}</small>
   </div>
   <div id="reviewResult" aria-live="polite">${html}</div>
  </section></div>`
 }
 function showResult(r){
  const v=r.visible,m=r.meta
  const row=(title,status,positive)=>`<div class="reviewRow"><b>${title}</b><span class="${positive?'':'warn'}">${I(positive?'CircleCheck':'CircleAlert',16)}${status}</span></div>`
  layout(`<div id="progressSummary" class="reviewHeadline"><h2>${t('检查完成','Check complete')}</h2><small>${r.width} × ${r.height} px</small></div>
   <div class="findingStripLite">
   ${row(t('画面标识','Visible AI label'),v.seen?t('已检出','Found'):t('未检出','Not detected'),v.seen)}
   ${row(t('文件标识','File information'),m.complete?t('已读出','Found'):m.existing?t('信息不全','Incomplete'):t('未发现','Not detected'),m.complete)}
   ${row(t('素材来源','Source'),r.record?.checked?t('已核对','Reviewed'):r.record?t('待核对','Review needed'):t('未登记','Not recorded'),!!r.record?.checked)}
   </div>
   <p class="reviewNote">${t('发布前，请核对生成标识和素材授权。','Verify the AI label and rights to the artwork before sharing.')}</p>
   <div class="reviewMain">${button('getPiece','Download',t('下载这张','Download PNG'),'btn red')}${button('pieceDetails','ScanLine',t('查看详情','Details'),'btn ghost')}</div>
   <div class="reviewFoot">${has(24)?button('pieceEvent','CalendarPlus',t('用图办活动','Plan an event'),'text-btn'):''}
   ${S.walk?button('finishWalk','Check',t('完成体验','Finish'),'text-btn'):'<a class="text-btn" href="#tour/'+(S.site?.id||'bagong')+'">'+t('回到讲解','Back to tour')+'</a>'}</div>`)
 }
 async function run(){
  if(!alive())return
  controller?.abort()
  controller=new AbortController()
  const {signal}=controller
  const timer=setTimeout(()=>controller.abort(),105000)
  if(!state.blob){clearPreview();done=null}
  let previewFailed=false
  try{
   layout('<div class="waiting" role="status"><i></i>'+t('正在查标识','Checking labels…')+'</div>')
   if(!state.blob){
    const item=await post('/api/print/output',{...cfg,kind:side,format:'check'},{signal})
    if(!alive())return
    if(item.report&&item.preview){
     done=item.report
     if(!/^[a-f0-9]{64}$/.test(done.digest)||typeof item.preview!=='string')throw Error('check')
     previewFailed=true
     await loadPreview(item.preview)
     previewFailed=false
     if(signal.aborted)throw Error('timeout')
    }else{
     // 页面刚更新、仍由旧的排版服务答复时沿用原来的检查方式。
     if(!item.blob?.size)throw Error('image')
     state.blob=item.blob;state.file=item.file
    }
   }
   if(state.blob){
    if(!fullUrl)fullUrl=URL.createObjectURL(state.blob)
    url=fullUrl
    done=await post('/api/inspect',state.blob,{raw:true,signal})
   }
   if(alive())showResult(done)
  }catch{
   if(!alive())return
   clearPreview()
   done=null
   const title=previewFailed?t('预览未显示','Preview unavailable'):t('检查未完成','Check interrupted')
   layout(blank('CircleAlert',title,t('作品还在，可以再试。','Your design is still here.'),button('tryPiece','RefreshCw',t('重新检查','Retry'),'btn top16')))
  }finally{clearTimeout(timer)}
 }
 async function original(b,ready){
  if(!alive()||!done||retrieving)return
  await busy(b,t('取原稿','Loading…'),async()=>{
   if(!state.blob){
    controller=new AbortController()
    const signal=controller.signal
    const timeout=setTimeout(()=>controller.abort(),120000)
    const tip=t('图片已变化，请重新检查。','This image has changed. Check it again.')
    const progress=(bytes,total)=>{
     if(b.isConnected&&bytes&&total)b.textContent=Math.min(99,Math.floor(bytes*100/total))+'%'
    }
    try{
     retrieving=post('/api/print/output',{...cfg,kind:side,format:'png',checkedDigest:done.digest},{signal,progress})
     const item=await retrieving
     if(!alive())return
     if(!item.blob?.size)throw Error(t('未收到原图，请重试。','Please try again.'))
     if(crypto.subtle){
      const bytes=await crypto.subtle.digest('SHA-256',await item.blob.arrayBuffer())
      const digest=Array.from(new Uint8Array(bytes),v=>v.toString(16).padStart(2,'0')).join('')
      if(digest!==done.digest)throw Object.assign(Error(tip),{code:409})
     }
     if(!alive())return
     state.blob=item.blob;state.file=item.file
     fullUrl=URL.createObjectURL(state.blob)
    }catch(error){
     if(!alive())return
     if(error.code===409){
      close()
      done=null;clearPreview()
      layout(blank('CircleAlert',t('需要复查','Check again'),tip,button('tryPiece','RefreshCw',t('重新检查','Check again'),'btn top16')))
      return
     }
     throw Error(t('下载中断，请再试一次。','Download interrupted. Try again.'))
    }finally{clearTimeout(timeout);retrieving=null}
   }
   if(alive())ready()
  })
 }
 function details(b){
  return original(b,()=>go('check',{...state,source:'press',original:cfg,checkedPiece:done}))
 }
 main.onclick=async e=>{
  const b=e.target.closest('button[data-action]')
  if(!b||!alive())return
  switch(b.dataset.action){
   case 'getPiece':await original(b,()=>{download(state);toast(t('请在下载中查看','Check your downloads'))});break
   case 'pieceBack':go('press',cfg);break
   case 'pieceZoom':if(url)modal(t('放大作品','Your design'),'<img class="pieceLarge" alt="'+kind+'" src="'+(fullUrl||url)+'">','wide-dialog');break
   case 'tryPiece':await busy(b,t('检查中','Checking'),run);break
   case 'pieceDetails':
    if(!done)break
    if(S.en){
     const meta=done.meta,mark=done.visible,record=done.record
     const d=modal('Check details',`<div class="prose">
       <h3>Visible label</h3>
       <p>${mark.seen?'Found on this image · '+h(mark.label):'No clear label detected. Zoom in to check for faint or stylized text.'}</p>
       <h3>File information</h3>
       <p>${meta.complete?'AI information found · '+h(meta.hidden?.ContentProducer):meta.existing?'The existing information is incomplete. Keep the original file.':'No readable AI information found.'}</p>
       <h3>Source</h3>
       <p>${record?.checked?'Marked as reviewed.':record?'Source recorded. Check permission before publishing.':'No source recorded.'}</p>
       <p>These checks do not prove authenticity or usage rights.</p>
       ${button('fullCheck','BookOpen','Full checker · 中文','btn ghost')}
     </div>`,'small-dialog')
     $('[data-action=fullCheck]',d).onclick=e=>details(e.currentTarget)
    }else await details(b)
    break
   case 'pieceEvent':{
    const {theme,site,style,printId,paints}=cfg,series=seriesOf(cfg)
    go('event/new',{theme,site,style,printId,series,paints:[...paints],format:'art',from:'press/'+site+'/'+theme,motif:[series,style,printId].join('/')})
    break
   }
  }
 }
 S.release=()=>{active=false;controller?.abort();clearPreview();if(fullUrl)URL.revokeObjectURL(fullUrl)}
 run()
}
