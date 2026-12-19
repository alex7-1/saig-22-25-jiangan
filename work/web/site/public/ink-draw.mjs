import {$,h,I,modal,close,toast,post,button} from './shared.mjs'
import {S,go,themeSite} from './state.mjs'
import {tones,imageOf,gallery,themeKeys} from './collections.mjs'
import {paired,painting,note,deviceState,showDevice,preparePicture} from './handset.mjs'
const draftKey='jiang-an.phone-active.1'
let currentPanel=null
function clear(){try{sessionStorage.removeItem(draftKey)}catch{}}
export function recoverInk(){
 try{
  const memo=JSON.parse(sessionStorage.getItem(draftKey))
  if(!memo)return null
  if(!paired()||memo.pair!==S.status.studio.pair||memo.space!==S.status.artSpace||memo.expires<Date.now()){clear();return null}
  if(memo.hash!==location.hash)return null
  if(memo.cfg?.paints?.some(id=>id&&!S.desk.arts?.some(x=>x.id===id))){clear();return null}
  return memo
 }catch{return null}
}
export function drawButtons(){
 const primary=button('phoneDraw','Brush',paired()?'画一张':'画新图','drawEntry')
 return paired()?button('phoneOptions','','画法','text-btn')+primary:primary
}
export function personalPanel(cfg,opts,manual){
 const {apply,snapshot,event=false,instant=false}=opts
 const resume=opts.resume||recoverInk()
 const space=S.status.artSpace
 const live=S.status.studio
 const theme=resume?.theme||cfg.theme
 const d=modal('我的画室','<section class="inkDesk" aria-live="polite"></section>','drawingDialog')
 const v=$('.inkDesk',d)
 currentPanel=v
 const turn=S.turn
 const initialTheme=cfg.theme,initialStyle=cfg.style,initialArt=cfg.printId
 const watchable=()=>currentPanel===v&&S.turn===turn&&S.status.artSpace===space
 const active=()=>d.open&&v.isConnected&&S.status.artSpace===space
 const progress=busy=>{
  if(!watchable())return
  const b=$('[data-action=phoneDraw]')
  if(b)b.innerHTML=I('Brush')+(busy?'查看进度':paired()?'画一张':'画新图')
 }
 const inView=sel=>$(sel,v)
 const wire=(name,fn)=>{const a=inView('[data-action="'+name+'"]');if(a)a.onclick=fn}
 let running=false,key=resume?.id||'',prompt=resume?.brief||'',title=theme
 let controller=null
 const current=()=>title===cfg.theme?cfg:{theme:title,site:themeSite(title),style:cfg.style,series:'auto'}
 const hint=()=>current().site!=='custom'?gallery[themeKeys(current())[cfg.style]][3]:'以最有辨识度的景物为主体'
 const icon=()=>'<img alt="" src="'+h(imageOf(current()))+'">'
 const more=()=>'<div class="inkFoot">'+button('manualArt','Images','选已有图','text-btn')+button('managePhone','Settings','管理配对','text-btn')+'</div>'
 const wireMore=()=>{
  wire('managePhone',showDevice)
  wire('manualArt',()=>{clear();manual()})
 }
 function remember(){
  if(!active()||!key)return
  try{
   const cfg=snapshot()
   sessionStorage.setItem(draftKey,JSON.stringify({direct:true,id:key,space,pair:live.pair,cfg,hash:location.hash,theme:title,brief:prompt,expires:Date.now()+5400000}))
  }catch{}
 }
 function editor(error=''){
  if(!active())return
  running=false
  const b=S.status.studio
  const available=b.paired&&b.online&&b.state==='ready'
  const msg=error||(!b.paired?'配对已解除，请用自己的电脑重新配对。':!available?note(b.online?b.state:'network'):'')
  const line='<div class="inkStatus"><span class="inkDot '+(available?'on':'')+'"></span>'+(available?'电脑已连接':b.paired?'等候电脑':'暂未配对')+'</div>'
  v.innerHTML='<div class="inkHead"><span class="inkOverline">江岸 · 私人画室</span>'+line+'</div>'+
    '<div class="artContext">'+icon()+'<div><label for="artTitle">'+(event?'海报主题':'文创主题')+'<span>'+h(tones[cfg.style])+'</span></label>'+
    '<input id="artTitle" maxlength="'+(event?20:16)+'" autocomplete="off" value="'+h(title)+'" '+(event?'readonly':'')+'></div></div>'+
    '<label class="field top16" for="writeInk"><span>画面要求<i>可选</i></span><textarea rows="3" maxlength="1200" id="writeInk" placeholder="如 '+h(hint())+'">'+h(prompt)+'</textarea></label>'+
    (msg?'<p role="alert" class="inkWarn">'+h(msg)+'</p>':'')+
    (available?button('inkNow','Brush','画一张','btn red inkMain'):button('inkRetry','RefreshCw','查看连接','btn inkMain'))+
    '<p class="inkFine">使用本人电脑上的 ChatGPT 额度，画好自动排版。请只写公开内容。</p>'+more()
  wire('inkNow',()=>send())
  wire('inkRetry',async()=>{
   if(!S.status.studio?.paired){go('press');return}
   try{await deviceState();editor()}catch(e){editor(e.message)}
  })
  inView('#artTitle').oninput=e=>{
   title=e.target.value.trim();inView('#writeInk').placeholder='如 '+hint()
   const el=inView('.artContext img'),url=imageOf(current())
   if(el.getAttribute('src')!==url)el.src=url
  }
  inView('#writeInk').oninput=e=>{prompt=e.target.value.trim()}
  wireMore()
 }
 function wait(titleText,n){
  if(!active())return
  if(!inView('.drawingFlight')){
   v.innerHTML='<div class="drawingFlight">'+icon()+'<p class="inkOverline"></p><h3></h3><span class="inkWaiting"><i class="spin"></i><span id="inkProgress"></span></span><p class="inkFine">画好会放进「我的画稿」，暂时离开也能找到。</p>'+button('keepPainting','','先收起','btn ghost slim')+'</div>'
   inView('.inkOverline').textContent=tones[cfg.style]+' · '+title
   wire('keepPainting',close)
  }
  inView('h3').textContent=titleText
  inView('#inkProgress').textContent=n
 }
 function finish(job){
  if(!watchable())return
  const a=job.art
  clear();running=false;progress(false)
  if(!a||job.stage!=='done'||!a.id)return active()?editor(note(job.reason)):toast(note(job.reason),true)
  if(!S.desk.arts?.some(x=>x.id===a.id))S.desk.arts=[{...a,created:Date.now()},...(S.desk.arts||[])]
  if(active())close()
  else if(cfg.theme!==initialTheme||cfg.style!==initialStyle||cfg.printId!==initialArt||d.open)return toast('新画已存入「我的画稿」。')
  apply(a)
  toast('新画已排好，原稿已存入书案。')
 }
 function problem(e){
  if(!watchable())return
  progress(false)
  if(!active())return toast(e.message||'请查看「我的画稿」。',true)
  running=false
  if(e.code===403&&!e.reason){editor(e.message);return}
  editor(e.reason?note(e.reason):e.message||'连接中断，请到「我的画稿」查看。')
 }
 async function watch(initial){
  if(!watchable())return
  running=true;progress(true)
  let job=initial,failures=0
  const start=Date.now(),ctl=new AbortController()
  controller?.abort();controller=ctl
  while(watchable()&&!ctl.signal.aborted){
   if(job&&job.id===key){
    failures=0
    if(job.stage==='done'||job.stage==='error')return finish(job)
    wait(job.stage==='queued'?'等电脑接收':'正在绘制',job.stage==='queued'?'请保持电脑在线':'画好后会自动排版')
   }
   if(Date.now()-start>930000){clear();return problem(Error('等待超时，请到「我的画稿」查看。'))}
   await new Promise(resolve=>{
    const timer=setTimeout(done,job?2350:1100)
    function done(){clearTimeout(timer);document.removeEventListener('visibilitychange',focus);resolve()}
    function focus(){if(!document.hidden)done()}
    document.addEventListener('visibilitychange',focus)
   })
   if(!watchable()||ctl.signal.aborted)return
   try{
    const s=await deviceState()
    if(!watchable()||ctl.signal.aborted)return
    if(!s.paired||s.pair!==live.pair){clear();return problem(Error('配对已解除，已停止等候。'))}
    job=s.job
    if(job?.id!==key){
     if(++failures>=3){clear();return problem(Error('没有找到这次画稿，请到「我的画稿」查看。'))}
     job=null
    }
   }catch{
    job=null
    wait('正在重连','连接恢复后自动取图，不会重复绘制')
   }
  }
 }
 async function send(){
  if(running||!active())return
  if(!title||title.length>(event?20:16))return editor('请填写公开主题。')
  running=true
  wait('正在连接','核对本人的电脑')
  try{
   const s=await deviceState()
   if(!active())return
   if(!s.paired||s.pair!==live.pair)return editor('请重新配对。')
   if(painting(s)){
    if(s.job.theme===title&&s.job.style===cfg.style){
     key=s.job.id;remember();return watch(s.job)
    }
    return editor('上张画稿还在绘制，完成后会存入「我的画稿」。')
   }
   if(!s.online||s.state!=='ready')return editor()
   const x=await preparePicture(s,title,cfg.style,prompt||hint())
   if(!active())return
   key=x.id;remember()
   let job
   try{job=await post('/api/studio/paint',x)}
   catch(e){
    if(!e.code){wait('正在确认','确认是否接单，不会重复绘制');return watch(null)}
    clear();throw e
   }
   await watch(job)
  }catch(e){problem(e)}
 }
 if(resume?.direct){
  wait('正在取画','查看这次的进度')
  watch(live.job?.id===key?live.job:null).catch(problem)
 }else if(instant)send()
 else editor()
}
