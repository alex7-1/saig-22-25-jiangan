import {$,h,I,modal,close,toast,post,call,button,confirmBox} from './shared.mjs'
import {S} from './state.mjs'
import {t,pattern,placeTitle} from './language.mjs'
const seasonsEn=['Spring','Summer','Autumn','Winter']
import {tones,selectedName as albumName} from './collections.mjs'
import {pick,seasons,numberOf,validPick,shortName} from './prints.mjs'
import {validCode} from './ink-format.mjs'
const draft='jiang-an.edition.2'
export function selectedName(cfg,i=cfg.style){
 const id=cfg.paints?.[i]||(i===cfg.style&&cfg.printId)
 return id?shortName(i,S.desk.arts?.find(a=>a.id===id)):albumName(cfg,i)
}
let panel=null
const ongoing=j=>j&&['queued','drawing','print','printing'].includes(j.stage)
const newKey=()=>btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32)))).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'')
const clear=()=>{try{sessionStorage.removeItem(draft)}catch{}}
export function recoverInk(){
 try{
  const memo=JSON.parse(sessionStorage.getItem(draft))
  if(!memo)return null
  if(!validCode(memo.id)||memo.space!==S.status.artSpace||memo.expires<Date.now()||!validPick(memo.plate,memo.season)){
   clear();return null
  }
  if(memo.hash!==location.hash)return null
  if(memo.cfg?.paints?.some(id=>id&&!S.desk.arts?.some(x=>x.id===id))){clear();return null}
  return memo
 }catch{return null}
}
export function drawButtons(){
 const active=ongoing(S.status?.studio?.job)||recoverInk()
 return button('phoneOptions','',t('画法',"Options"),'text-btn')+button('phoneDraw','Brush',active?t('查看进度',"Progress"):t('画一张',"Draw"),'drawEntry')
}
const status=async id=>call('/api/studio/status'+(id?'?id='+encodeURIComponent(id):''),'GET',undefined,{signal:AbortSignal.timeout(14000)})
const seasonOf=cfg=>{
 const month=new Date().getMonth()+1
 const prev=S.desk.arts?.find(a=>a.id===cfg.printId)
 const index=seasons.findIndex(([name])=>prev?.provider?.endsWith(' · '+name))
 return index<0?Math.floor(month%12/3+3)%4:(index+1)%4
}
export function publicPanel(cfg,opts,manual){
 const {apply,snapshot,event=false,instant=false}=opts
 const space=S.status.artSpace,turn=S.turn
 const resume=opts.resume||recoverInk()
 let season=resume?.season??seasonOf(cfg),plate=resume?.plate??numberOf(cfg),id=resume?.id||''
 const base={theme:cfg.theme,style:cfg.style,art:cfg.printId,series:cfg.series}
 const d=modal(t('江岸画室',"Art studio"),'<section class="inkDesk" aria-live="polite"></section>','drawingDialog')
 const v=panel=$('.inkDesk',d)
 const same=()=>panel===v&&S.turn===turn&&S.status.artSpace===space
 const active=()=>same()&&d.open&&v.isConnected
 const target=sel=>$(sel,v)
 const wire=(name,fn)=>{const a=target('[data-action="'+name+'"]');if(a)a.onclick=fn}
 const line=()=>pick(plate,season)
 const thumbnail=()=>'<img alt="" src="/api/album/'+h(line().key)+'.jpg">'
 const progress=busy=>{
  if(!same())return
  const b=$('[data-action=phoneDraw]')
  if(b)b.innerHTML=I('Brush')+(busy?t('查看进度',"Progress"):t('画一张',"Draw"))
 }
 let running=false,saveFast=false,brief=''
 function remember(){
  if(!same()||!id)return
  try{
   sessionStorage.setItem(draft,JSON.stringify({id,space,plate,season,cfg:snapshot(),hash:location.hash,expires:Date.now()+5400000}))
  }catch{}
 }
 function editor(error=''){
  running=false;progress(false)
  if(!active())return error?toast(error,true):null
  const p=line()
  const fresh=S.status.studio?.fresh
  const personal=S.status.studio?.paired
  const mark=fresh?t('可新绘',"New art available"):t('画笺套印',"Seasonal print")
  v.innerHTML='<div class="inkHead"><span class="inkOverline">'+t('汉口 · 四时画笺','Hankou · Four seasons')+'</span><span class="inkStatus"><i class="inkDot on"></i>'+mark+'</span></div>'+
    '<div class="artContext">'+thumbnail()+'<div><small>'+h(t(p.name,pattern({series:p.series,style:p.style})))+' · '+h(t(tones[p.style],['Woodcut','Landscape','Botanical'][p.style]))+'</small><b class="inkSubject">'+h(placeTitle(cfg.theme))+'</b></div></div>'+
    '<fieldset class="seasons"><legend>'+t('选时景','Choose a season')+'</legend><div>'+seasons.map(([s],i)=>'<button type="button" data-season="'+i+'" aria-pressed="'+(i===season)+'">'+t(s,seasonsEn[i])+'</button>').join('')+'</div></fieldset>'+
    '<p class="inkCaption">'+h(t(p.motif,'Keep the motif and add your choice of season.'))+'</p>'+
    (personal?'<label class="field" for="writeInk"><span>'+t('画面要求','Art direction')+'<i>'+t('本人可选','Optional')+'</i></span><textarea rows="2" maxlength="1200" id="writeInk" placeholder="'+t('如 让燕子停在红砖窗台上','Swallows on a red brick windowsill')+'">'+h(brief)+'</textarea></label>':'')+
    (error?'<p role="alert" class="inkWarn">'+h(error)+'</p>':'')+
    button('inkNow','Brush',t('画一张',"Draw"),'btn red inkMain')+
    '<p class="inkFine">'+(fresh?t('新绘约 2 到 4 分钟。忙时用原画套印。',"New art takes about 2–4 minutes. When busy, we use a seasonal print."):t('原画配时令花纹，套印一张新稿。',"Add a seasonal border to the original artwork."))+'</p>'+
    '<div class="inkFoot">'+button('manualArt','Images',t('导入画稿',"Import"),'text-btn')+(personal?button('endNote','',t('移除授权',"Unlink phone"),'text-btn'):'')+button('fastArt','Palette',t('直接套印',"Quick print"),'text-btn')+'</div>'
  v.querySelectorAll('[data-season]').forEach(n=>n.onclick=()=>{
   season=+n.dataset.season
   v.querySelectorAll('[data-season]').forEach(b=>b.setAttribute('aria-pressed',String(n===b)))
  })
  if(personal){
   target('#writeInk').oninput=e=>{brief=e.target.value}
   wire('endNote',async()=>{
    const pair=S.status.studio.pair
    if(!await confirmBox(t('移除授权',"Unlink phone"),t('这部手机将失去补充画面要求的权限。选景画图和已存作品不受影响。',"This phone will no longer be able to send custom instructions. Seasonal designs and saved work stay available."),t('移除授权',"Unlink phone"),true))return
    try{
     await post('/api/studio/forget',{id:pair,confirm:true})
     await (await import('./signed-note.mjs')).eraseNote(pair)
     S.status.studio=await status('')
     toast(t('已移除本人授权。',"Phone unlinked."))
    }catch{toast(t('请稍后再试。',"Try again shortly."),true)}
   })
  }
  wire('inkNow',()=>send(!fresh&&!brief.trim()))
  wire('fastArt',()=>send(true))
  wire('manualArt',manual)
 }
 function wait(title,n){
  if(!active())return
  if(!target('.drawingFlight')){
   v.innerHTML='<div class="drawingFlight">'+thumbnail()+'<p class="inkOverline"></p><h3></h3><span class="inkWaiting"><i class="spin"></i><span id="inkProgress"></span></span><p class="inkFine">'+t('画好会放进「我的画稿」，可以先去逛逛。','Find the finished piece in My art. You can keep exploring.')+'</p>'+button('keepPainting','',t('先收起',"Minimize"),'btn ghost slim')+'</div>'
   wire('keepPainting',close)
  }
  const p=line()
  target('.drawingFlight img').setAttribute('src','/api/album/'+p.key+'.jpg')
  target('.inkOverline').textContent=t(p.name,pattern({series:p.series,style:p.style}))+' · '+t(p.season,seasonsEn[season])
  target('h3').textContent=title
  target('#inkProgress').textContent=n
 }
 function finish(job){
  if(!same())return
  clear();running=false;progress(false)
  S.status.studio.job=null
  const a=job.art
  if(!a||job.stage!=='done'||!a.id)return editor(job.reason==='full'?t('请先在书案整理旧画稿。',"Free some space in My desk first."):job.reason==='limit'?t('新绘暂时休息，可选择直接套印。',"New artwork is unavailable. Try Quick print."):t('这次没画成，请再试一次。',"Could not create artwork. Try again."))
  if(!S.desk.arts?.some(x=>x.id===a.id))S.desk.arts=[{...a,created:Date.now()},...(S.desk.arts||[])]
  const changed=cfg.theme!==base.theme||cfg.style!==base.style||cfg.printId!==base.art||cfg.series!==base.series
  if(active())close()
  else if(changed||d.open)return toast(t('画稿已放进「我的画稿」。',"Saved in My art."))
  if(a.theme!==base.theme||job.plate!==numberOf(cfg))return toast(t('另一张画稿已放进「我的画稿」。',"Another design is in My art."))
  apply(a)
  toast(job.live?t('新画已排好。',"Your new artwork is ready."):saveFast?t('套印完成，已存入画稿。',"Seasonal print saved to My art."):t('已用画笺套印，存入「我的画稿」。',"A seasonal print was saved to My art."))
 }
 async function watch(initial){
  let j=initial,missed=0,lastNet=false
  const start=Date.now()
  progress(true)
  while(same()){
   if(j&&j.id===id){
    missed=0
    S.status.studio.job=j
    if(!ongoing(j))return finish(j)
    if(j.stage==='queued')wait(t('正在备墨',"In the queue"),t('画好后自动排版',"Your design will update automatically."))
    else if(j.stage==='drawing')wait(t('正在新绘',"Drawing"),Date.now()-start<240000?t('约 2 到 4 分钟，画好后自动排版',"Allow 2–4 minutes. Your preview will update automatically."):t('还在绘制，可先收起',"Still drawing. You can minimize this window."))
    else wait(t('正在套印',"Making your print"),t('为原画添上时令花纹',"Adding seasonal details"))
   }
   if(Date.now()-start>950000){clear();return editor(t('等待时间较长，请到「我的画稿」查看。',"This is taking longer than usual. Check My art."))}
   await new Promise(resolve=>{
    const timer=setTimeout(done,lastNet?2300:j?.stage==='drawing'?2200:j?.stage==='queued'?900:480)
    function done(){clearTimeout(timer);document.removeEventListener('visibilitychange',focus);resolve()}
    function focus(){if(!document.hidden)done()}
    document.addEventListener('visibilitychange',focus)
   })
   if(!same())return
   try{
    const s=await status(id)
    if(!same())return
    lastNet=false
    S.status.studio=s
    j=s.job
    if(!j&&++missed>=5){clear();return editor(t('没有找到这张画稿，请到「我的画稿」查看。',"Check My art for this design."))}
   }catch{
    lastNet=true;j=null;wait(t('正在重连',"Reconnecting"),t('恢复后自动取图，不会重复绘制',"We will retrieve your artwork without starting over."))
   }
  }
 }
 async function send(fast){
  if(running||!same())return
  if(!cfg.theme?.trim())return editor(t('请填写主题。',"Enter a title."))
  running=true;saveFast=fast
  progress(true);wait(t('正在铺纸',"Starting"),t('准备画稿',"Preparing artwork"))
  try{
   const current=await status('')
   if(!same())return
   S.status.studio=current
   if(ongoing(current.job)){
    const j=current.job
    id=j.id;plate=j.plate;season=j.season
    if(j.theme===cfg.theme&&plate===numberOf(cfg))remember()
    return await watch(j)
   }
   if(!active()){progress(false);return}
   id=newKey()
   let auth
   if(brief.trim()&&!fast){
    if(!current.paired||!current.fresh)return editor(t('暂时不能按文字新绘，可以点「直接套印」。',"Custom drawing is unavailable. Try Quick print."))
    try{
     const {signNote}=await import('./signed-note.mjs')
     auth=await signNote(current,id,cfg.theme,cfg.style,brief.trim()+'。'+seasons[season][1])
    }catch(e){return editor(e.message)}
    if(!active()){progress(false);return}
   }
   remember()
   let job
   try{
    job=await post('/api/studio/paint',{id,space,plate,season,theme:cfg.theme,fast,...auth?{auth}:{}},{signal:AbortSignal.timeout(20000)})
   }catch(e){
    if(!e.code){wait(t('正在确认',"Checking progress"),t('确认画稿进度',"Finding your artwork"));return await watch(null)}
    clear();throw e
   }
   if(!same())return
   id=job.id;plate=job.plate;season=job.season;remember()
   return await watch(job)
  }catch(e){if(same())editor(e.code?e.message:t('请检查网络后重试。',"Check your connection and try again."))}
 }
 if(resume){
  running=true;wait(t('正在取画',"Retrieving artwork"),t('查看这次的进度',"Checking progress"))
  watch(null).catch(()=>editor(t('请到「我的画稿」查看。',"Check My art.")))
 }else if(instant)send(false)
 else{
  editor()
  status('').then(s=>{
   if(active()&&!running&&S.status.studio?.fresh!==s.fresh){S.status.studio=s;editor()}
  }).catch(()=>{})
 }
}
