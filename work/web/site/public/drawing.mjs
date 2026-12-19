import {$,h,I,modal,close,toast,post,button} from './shared.mjs'
import {S,themeSite} from './state.mjs'
import {t,placeTitle,pattern} from './language.mjs'
import {tones,gallery,themeKeys,imageOf} from './collections.mjs'
import {recoverInk,publicPanel} from './open-draw.mjs'
export {drawButtons} from './open-draw.mjs'

// 只在本标签页短时保留文字、款式和已有画稿编号。相册、登录信息和新选的图片都不写入浏览器存储。
const key='jiang-an.phone-draft.1'
export function forgetDrawing(){try{sessionStorage.removeItem(key)}catch{}}
export function recoverDrawing(){
 const active=recoverInk()
 if(active)return active
 try{
  const memo=JSON.parse(sessionStorage.getItem(key))
  if(!memo)return null
  if(!memo.space||memo.space!==S.status.artSpace||!Number.isFinite(memo.expires)||memo.expires<Date.now()||memo.hash!==location.hash){forgetDrawing();return null}
  if(memo.cfg){
   const {style,paints}=memo.cfg
   if(![0,1,2].includes(style)||!Array.isArray(paints)||paints.length!==3||!paints.every(id=>!id||S.desk.arts?.some(x=>x.id===id))){forgetDrawing();return null}
  }
  return memo
 }catch{return null}
}
const usable=t=>!!t&&/^[-A-Za-z0-9\u3400-\u9fff ·,，。!！、:：《》]+$/.test(t)&&!/(?:\d\D*){7}|手机号|身份证|验证码|密码|账号|地址/.test(t)
function invitation(cfg,theme){
 const spec=theme===cfg.theme?cfg:{theme,site:themeSite(theme),series:'auto'}
 if(S.en)return `Create an original illustration of old Hankou in Wuhan, titled 《${placeTitle(theme)}》. Use the motif “${pattern({site:spec.site,series:spec.series,style:cfg.style})}” in a ${['vermilion and dark green woodcut','blue-green landscape with fine gold lines','warm ochre botanical painting'][cfg.style]} style. Square canvas, clear background and generous margins. Illustration only. No text, products, trademarks or portraits.`
 const motif=spec.site&&spec.site!=='custom'?gallery[themeKeys(spec)[cfg.style]][3]:'以主题中最有辨识度的景物为主体'
 const style=['朱砂与墨绿，手刻木版画的刀味','青绿工笔，细金线勾勒，疏朗留白','浅赭设色，没骨花鸟小品的笔意'][cfg.style]
 return `请画一幅武汉汉口的原创插画《${theme}》。${motif}。${style}。正方形，背景干净，四边留白。只画插画，不加字、不画商品样机，不使用商标或人物肖像。`
}
const allowedTypes=['image/jpeg','image/png','image/webp']
export function drawOnPhone(cfg,opts){
 if(opts.resume?.words)return manualDrawing(cfg,opts)
 forgetDrawing()
 return publicPanel(cfg,opts,()=>manualDrawing(cfg,{...opts,resume:null}))
}
function manualDrawing(cfg,{event=false,resume=null,snapshot,apply}){
 const scope=S.status.artSpace
 const title=resume?.theme||cfg.theme
 const max=event?20:16
 const prompt=resume?.words||invitation(cfg,title)
 const d=modal(t('导入画稿',"Import artwork"),`<section class="drawing">
   <div class="artContext">
    <img alt="" src="${h(imageOf(cfg))}">
    <div><label for="artTitle">${event?t('海报主题',"Poster title"):t('文创主题',"Printed title")}<span>${h(t(tones[cfg.style],['Woodcut','Landscape','Botanical'][cfg.style]))}</span></label>
    <input id="artTitle" maxlength="${max}" value="${h(title)}" autocomplete="off" ${event?'readonly':''}></div>
   </div>
   <div id="drawSteps">
    <h3 class="artStep"><i>${t('壹','1')}</i>${t('用自己的 ChatGPT 画图','Draw in your ChatGPT account')}</h3>
    <label class="srArt" for="artWords">${t('可编辑的画图文字','Editable prompt')}</label>
    <textarea id="artWords" spellcheck="false" maxlength="1400" rows="4">${h(prompt)}</textarea>
    <div class="artButtons">
     ${button('copyArt','Copy',t('复制文字',"Copy prompt"),'btn ghost')}
     <a id="openArt" class="btn red" href="https://chatgpt.com/" target="_blank" rel="noopener noreferrer" referrerpolicy="no-referrer">${t('打开 ChatGPT','Open ChatGPT')} ${I('ArrowUpRight',16)}</a>
    </div>
    <p class="artHint" id="artHint" role="status">${t('粘贴文字发送，画好后保存图片，再回到这里。','Send the prompt in ChatGPT, save your picture and return here.')}</p>
    <h3 class="artStep"><i>${t('贰','2')}</i>${t('带回画稿','Bring back your artwork')}</h3>
    <div class="artButtons pickWays">
     ${button('pickPicture','Images',t('选取图片',"Choose image"),'btn')}
     ${button('pastePicture','Clipboard',t('粘贴图片',"Paste image"),'btn ghost')}
    </div>
    <p class="artHint">${t('可直接选已有的 ChatGPT 画稿，限 16 兆。','You can also use an existing ChatGPT image, up to 16 MB.')}</p>
   </div>
   <input type="file" id="newPicture" accept="image/png,image/jpeg,image/webp,.png,.jpg,.jpeg,.webp" hidden>
   <div id="artProof" hidden>
    <div class="artSelection"></div>
    <div class="row between"><small class="muted" id="figSize"></small>${button('changePicture','Replace',t('换一张',"Change"),'text-btn')}</div>
    <label class="consent"><input id="artConsent" type="checkbox"><span>${t('这是我用 ChatGPT 画的，我有权使用。','I made this in ChatGPT and have the right to use it.')}</span></label>
    <p class="artHint">${t('确认后原图会存入「我的画稿」。请勿上传私人资料。','The original will be saved in My art. Keep personal information private.')}</p>
    <div class="artButtons">${button('undoArt','',t('返回',"Back"),'btn ghost')}${button('usePicture','Check',t('用这张',"Use image"),'btn red')}</div>
   </div>
   <p role="alert" id="artWarning" hidden></p>
  </section>`,'drawingDialog')
 const inBox=sel=>$(sel,d),buttonFor=a=>inBox('[data-action="'+a+'"]')
 const theme=inBox('#artTitle'),words=inBox('#artWords'),file=inBox('#newPicture'),selected=new Image()
 selected.id='localArt';selected.alt=t('待选的画稿',"Selected artwork")
 const first=inBox('#drawSteps'),second=inBox('#artProof'),msg=inBox('#artWarning'),hint=inBox('#artHint')
 const use=buttonFor('usePicture'),copyBtn=buttonFor('copyArt'),pasteBtn=buttonFor('pastePicture'),consent=inBox('#artConsent')
 let photo=null,objectUrl='',serial=0,upload=null,disposed=false,copied=false
 const current=()=>!disposed&&d.open&&first.isConnected
 const warn=(text='')=>{
  msg.hidden=!text;msg.textContent=text
  if(text)msg.scrollIntoView({block:'nearest'})
 }
 function remember(){
  if(!current())return
  const draft={theme:theme.value.trim(),words:words.value,hash:location.hash,space:scope,expires:Date.now()+90*60000,cfg:snapshot()}
  try{sessionStorage.setItem(key,JSON.stringify(draft))}catch{}
 }
 const release=()=>{if(objectUrl)URL.revokeObjectURL(objectUrl);objectUrl='';photo=null;selected.remove();selected.removeAttribute('src');file.value='';consent.checked=false}
 const onClose=()=>{
  disposed=true;serial++;upload?.abort();release();forgetDrawing()
  window.removeEventListener('pagehide',remember)
  d.removeEventListener('paste',onPaste)
  d.removeEventListener('cancel',onCancel)
 }
 const onCancel=e=>{if(upload)e.preventDefault()}
 function resetCopy(){
  copied=false;copyBtn.innerHTML=I('Copy')+t('复制文字',"Copy prompt")
  hint.textContent=t('粘贴文字发送，画好后保存图片，再回到这里。',"Send the prompt in ChatGPT, save your picture and return here.")
  warn()
 }
 function checkTheme(){
  if(usable(theme.value.trim())&&theme.value.trim().length<=max)return true
  warn(t('请用不含私人信息的公开主题。',"Use a public title without personal information."))
  if(!event)theme.focus()
  return false
 }
 theme.oninput=()=>{
  const text=theme.value.trim()
  const old=words.value
  const next=old.replace(/《[^》]*》/,()=>('《'+text+'》'))
  if(words.dataset.edited!=='yes')words.value=invitation(cfg,text)
  else if(old!==next)words.value=next
  resetCopy()
 }
 words.oninput=()=>{words.dataset.edited='yes';resetCopy()}
 if(resume?.words)words.dataset.edited='yes'
 copyBtn.onclick=async()=>{
  if(!checkTheme())return
  if(!words.value.trim())return warn(t('请先写下想画的内容。',"Enter a prompt first."))
  warn();remember()
  try{
   await navigator.clipboard.writeText(words.value.trim())
   if(!current())return
   copied=true;copyBtn.innerHTML=I('Check')+t('已复制',"Copied")
   hint.textContent=t('已复制。打开 ChatGPT，粘贴发送，画好后存图。',"Copied. Send your prompt in ChatGPT and save the image.")
  }catch{
   words.focus();words.select();words.setSelectionRange(0,words.value.length)
   hint.textContent=t('请长按选中文字，点「复制」，再打开 ChatGPT。',"Press and hold to copy, then open ChatGPT.")
  }
 }
 inBox('#openArt').onclick=e=>{
  if(!checkTheme()){e.preventDefault();return}
  remember()
  hint.textContent=copied?t('保存图片后，点下方「选取图片」。',"After saving the picture, select Choose image."):t('也可以长按上方文字，复制到 ChatGPT。',"Press and hold to copy the prompt to ChatGPT.")
 }
 async function pick(blob){
  if(!blob||upload||!current())return
  const mine=++serial
  warn()
  if(blob.size>16*1024*1024)return warn(t('图片超过 16 兆，请换一张。',"Choose an image under 16 MB."))
  if(!blob.size||!allowedTypes.includes(blob.type.toLowerCase()))return warn(t('请选择 PNG、JPG 或 WebP 图片。',"Choose a PNG, JPG or WebP image."))
  const temp=URL.createObjectURL(blob)
  const img=new Image()
  img.src=temp
  try{
   await img.decode()
   if(!current()||mine!==serial)return
   const w=img.naturalWidth,hg=img.naturalHeight
   if(Math.min(w,hg)<512)return warn(t('图片太小，请从 ChatGPT 保存原图。',"This image is too small. Save the original from ChatGPT."))
   if(w*hg>16000000||Math.max(w,hg)>5400||Math.max(w,hg)>3*Math.min(w,hg))return warn(t('请选择接近方形、1600 万像素内的原图。',"Use a near-square original, up to 16 megapixels."))
   release()
   objectUrl=temp;photo=blob;selected.src=temp;inBox('.artSelection').append(selected)
   inBox('#figSize').textContent=w+' × '+hg+t(' 像素 · '," px · ")+(blob.size/1048576).toFixed(1)+t(' 兆'," MB")
   first.hidden=true;second.hidden=false;d.scrollTop=0
   remember()
  }catch{if(current())warn(t('图片打不开，请重新选一张。',"Cannot open this image. Choose another."))}
  finally{if(temp!==objectUrl)URL.revokeObjectURL(temp)}
 }
 const choose=()=>{if(upload)return;warn();file.value='';file.click()}
 buttonFor('pickPicture').onclick=choose
 buttonFor('changePicture').onclick=choose
 file.onchange=()=>pick(file.files?.[0])
 const onPaste=e=>{
  const blob=Array.from(e.clipboardData?.files||[]).find(x=>allowedTypes.includes(x.type))
  if(blob){e.preventDefault();pick(blob)}
 }
 d.addEventListener('paste',onPaste)
 if(!navigator.clipboard?.read)pasteBtn.hidden=true
 pasteBtn.onclick=async()=>{
  warn()
  try{
   const items=await navigator.clipboard.read()
   for(const item of items){
    const type=item.types.find(t=>allowedTypes.includes(t))
    if(type)return await pick(await item.getType(type))
   }
   warn(t('没找到图片。请先复制画稿，或从相册选择。',"Copy an image or choose one from your gallery."))
  }catch{warn(t('无法读取剪贴板，请用「选取图片」。',"Clipboard unavailable. Use Choose image."))}
 }
 buttonFor('undoArt').onclick=()=>{if(upload)return;serial++;release();warn();first.hidden=false;second.hidden=true;d.scrollTop=0}
 function block(lock){
  for(const field of d.querySelectorAll('button,input,textarea'))field.disabled=lock
  use.innerHTML=lock?'<i class="spin"></i>'+t('收图中','Importing…'):I('Check')+t('用这张',"Use image")
  use.setAttribute('aria-busy',String(lock))
 }
 consent.onchange=()=>warn()
 use.onclick=async()=>{
  if(!current()||!photo||upload||!checkTheme())return
  if(!consent.checked){warn(t('请确认画稿来源和使用权。',"Confirm the source and your right to use the image."));consent.focus();return}
  warn();block(true)
  const ctl=upload=new AbortController()
  const timeout=setTimeout(()=>ctl.abort(),125000)
  let result
  try{
   result=await post('/api/paint/import',photo,{raw:true,signal:ctl.signal,headers:{
    'X-Art-Theme':encodeURIComponent(theme.value.trim()),'X-Art-Source':'own-chatgpt',
    'X-Art-Style':String(cfg.style),'X-Art-Space':scope
   }})
  }catch(e){
   if(current())warn(e.name==='AbortError'?t('网络较慢，请再试一次。',"Slow connection. Try again."):e.message||t('收图失败，请重试。',"Import failed. Try again."))
   return
  }finally{clearTimeout(timeout);upload=null;if(current())block(false)}
  if(!current())return
  if(!S.desk.arts?.some(x=>x.id===result.id))S.desk.arts=[{...result,created:Date.now()},...(S.desk.arts||[])]
  forgetDrawing();close()
  apply(result)
  toast(t('画稿已收进「我的书案」。',"Saved to My desk."))
 }
 d.addEventListener('cancel',onCancel)
 d.addEventListener('close',onClose,{once:true})
 window.addEventListener('pagehide',remember)
 if(resume)hint.textContent=t('已保留画图文字。画好后选取图片。',"Your prompt is here. Choose an image when ready.")
}
