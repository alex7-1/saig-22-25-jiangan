import {$,$$,h,I,cnNum,toast,call,post,modal,close,confirmBox,busy,mark,button,ib,attr,css,download,copy,inputTime,timeCN,blank,formData} from './shared.mjs'
import {S,has,main,go,head,chips,siteNames,siteKeys,themeSite,swatches,labels,refresh,status} from './state.mjs'
import {pickAlbum} from './album-picker.mjs'
import {drawOnPhone,recoverDrawing,drawButtons} from './drawing.mjs'
import {imageOf,gallery,themeKeys,seriesOf,tones} from './collections.mjs'
import {selectedName} from './open-draw.mjs'
import {stash} from './drafts.mjs'
import {calendarChoices,checkReturn,closeCalendar} from './calendar.mjs'
css('/event.css')
const types={walk:['走读老街','Map'],art:['手作文创','Palette'],salon:['故事茶会','BookOpen']}
const states={open:'报名中',full:'已满员',paused:'已暂停',started:'进行中',ended:'已结束'}
const fmt=k=>types[k][0]
const unpublished=e=>!e.shared&&e.status==='open'
const pill=e=>`<span class="pill ${unpublished(e)||['full','paused'].includes(e.status)?'warm':''}">${unpublished(e)?'未开放':states[e.status]}</span>`
const info=(icon,label,value)=>`<div>${I(icon,17)}<span>${label}</span><b>${h(value)}</b></div>`
const openGuest=(e,cls='btn ghost slim',word='打开报名页')=>`<a class="${cls}" id="guestLink" href="${e.entry}" target="_blank" rel="noopener">${I('ExternalLink',17)}${word}</a>`
const downloadBtn=(f,name,c='btn ghost slim',icon='Download')=>button('file',icon,name,c,attr('file',f))
const when=ms=>timeCN(ms,true)
const newDate=()=>inputTime((S.status.time||Date.now())+7*86400000).slice(0,10)+'T14:30'
const examples=[
 ['黎黄陂路 · 秋日走读','walk','黎黄陂路与鄱阳街路口步行区','li',0],
 ['巴公房子 · 红砖印记','art','江岸区 · 老街手作教室','bagong',0],
 ['大智门的旧时光','salon','江岸区 · 老街共读室','dazhi',1]
]
function content(p,full=false){
 return `<div class="planGrid">
 <div class="planFacts">
 ${[['活动目标',p.aim],['提前准备',p.prepare],['人员分工',p.crew],['物料清单',p.gear]].map(([t,v])=>`<section><h3>${t}</h3><p>${h(v)}</p></section>`).join('')}
 </div>
 <div class="planTimes"><h3>活动流程</h3>${p.steps.map(s=>`<div><time>${s.when}</time><div><b>${h(s.title)} <small>${h(s.role)}</small></b><p>${h(s.action)}</p></div></div>`).join('')}</div>
 <div class="planMoney"><div class="row between"><h3>物料预算</h3><b class="rust">约 ${p.total} 元</b></div>${p.items.map(r=>`<div class="costRow"><span>${r[0]}</span><span>${r[1]}</span><span>${r[2]} 元</span></div>`).join('')}<small class="muted">按计划名额估算，不含场租和人工。</small></div>
 <div class="planFacts">${[['临场预案',p.backup],['报名提醒',p.remind],['结束后',p.review]].map(([t,v])=>`<section><h3>${t}</h3><p>${h(v)}</p></section>`).join('')}</div></div>`
}
function picker(c){
 return [0,1,2].map(i=>`<button type="button" class="picBtn" data-pic="${i}" aria-pressed="${i===c.style}"><img src="${imageOf(c,i)}" alt=""><b>${h(selectedName(c,i))}</b></button>`).join('')
}
function sampleList(){
 const items=S.desk.events||[]
 const page=head('办活动','江岸 · 活动簿',button('new',S.eventDraft?'Nib':'Pass',S.eventDraft?'继续起草':'新办活动','btn red'))
 main.innerHTML=`<div class="shell meetings">${page}
 <div class="eventCards">${items.map(e=>`<a class="eventCard panel" href="#event/${e.id}"><img src="${imageOf(e)}" alt=""><div><div class="row gap10 flexible">${pill(e)}<small class="muted">${fmt(e.format)}</small></div><h2>${h(e.theme)}</h2><p>${I('CalendarDays',16)} ${timeCN(e.start,true)}</p><p>${I('MapPin',16)} ${h(e.venue)}</p><div class="row between top16"><span>${e.joined} / ${e.cap} 席　·　${e.checked} 人签到</span>${I('ArrowRight',18)}</div></div></a>`).join('')}</div></div>`
 main.onclick=e=>{if(e.target.closest('[data-action=new]'))go('event/new')}
}
async function compose(data=null,existing=null,seq){
 const pending=!data&&!existing?recoverDrawing():null
 const old=!existing?S.eventDraft:null
 // 回到同一份设计时只换新选的图，活动名、集合地、时间和名额沿用上次的填写。
 const same=!!(data?.from&&data.from===old?.from)
 if(data&&old?.edited&&!same){
  const replace=await confirmBox('另办一场','换成新活动会清空上次未保存的填写。','另办一场')
  if(seq!==S.turn)return
  if(!replace)data=null
 }
 const resumed=!!(pending?.cfg||old&&(!data||same))
 const base=existing||pending?.cfg||(resumed?{...old}:data)||{}
 if(same&&data.motif!==old.motif){
  const {style,site,series,printId,paints,motif}=data
  Object.assign(base,{style,site,series,printId,paints,motif})
 }
 const locked=existing?.joined>0
 const start=existing?inputTime(existing.start):resumed?base.start:newDate()
 let art={theme:base.theme??examples[0][0],site:base.site||'li',style:base.style||0,series:base.series||'auto',printId:base.printId||'',paints:[...base.paints||['','','']]}
 if(art.printId)art.paints[art.style]=art.printId
 let form=base.format||'walk',preview=null,token=0,timer,disposed=false,dirtyCopy=false,working=false
 const origVenue=base.venue??(data?.theme?'':examples[0][2])
 const back=existing?`<a class="text-btn" href="#event/${existing.id}">${I('ArrowLeft')}返回活动</a>`:S.desk.events?.length?`<a class="text-btn" href="#event">${I('ArrowLeft')}我的活动</a>`:''
 const prevent=locked?'disabled':''
 main.innerHTML=`<div class="shell meetings">
  ${head(existing?'编辑活动':'办活动','江岸 · '+(existing?'编辑':'新建'),back+(!locked?button('examples','BookOpen','选样例','btn ghost slim'):''))}
  <div class="eventBuilder">
   <form class="panel eventForm" id="newMeet">
    ${resumed?`<div class="row between"><small class="muted">已接上草稿</small>${button('discardDraft','RotateCcw','重新填写','text-btn')}</div>`:''}
    ${locked?'<p class="note">已有报名，时间、地点和活动形式已锁定。可加名额、换图或改文案。</p>':''}
    <label class="field"><span>活动主题<i>20 字内</i></span><input id="evTheme" name="theme" required maxlength="20" value="${h(art.theme)}" placeholder="如 黎黄陂路 · 老街来信" ${prevent}></label>
    <fieldset ${prevent} class="field"><legend class="legend">活动形式</legend>${chips(Object.keys(types).map(k=>[k,...types[k]]),form,'type')}</fieldset>
    <div class="fieldRow clockRow"><label class="field"><span>开始时间<i>北京时间</i></span><input type="datetime-local" required name="start" value="${h(start)}" ${prevent}></label>
     <label class="field"><span>时长 · 分钟</span><input type="number" min="45" max="180" required name="duration" value="${h(base.duration??90)}" ${prevent}></label></div>
    <label class="field"><span>集合地<i>请事先确认场地</i></span><input type="text" name="venue" required placeholder="填公开场地和具体集合点" maxlength="30" value="${h(origVenue)}" ${prevent}></label>
    <div class="fieldRow seatRow"><label class="field"><span>名额<i>最多 80 席</i></span><input type="number" name="cap" min="${Math.max(existing?.joined||1,1)}" required max="80" value="${h(base.cap??20)}"></label>
     <label class="field"><span>提前提醒<i>分钟</i></span><input type="number" name="lead" required min="1" max="1440" value="${h(base.lead??30)}" ${prevent}></label></div>
    <label class="field"><span>主办方</span><input name="host" type="text" required maxlength="16" value="${h(base.host??'江岸拾光')}" ${prevent}></label>
    <div class="row between"><span class="legend">海报插画</span><div class="row">${button('library','Bookmark','选画稿','text-btn',S.desk.works?.length||S.desk.arts?.length?'':'hidden')}${button('picture','Brush','另绘新图','text-btn creatorOnly')}${button('switch','Replace','选画册','text-btn')}</div></div>
    <div class="eventMotifs" id="motifs">${picker(art)}</div>
    <div class="artForEvent">${drawButtons()+button('idea','Feather','定制活动','btn ghost slim designIdea creatorOnly')}</div>
    <div id="creationNotice" role="alert" tabindex="-1" class="top12" hidden></div>
    <details class="eventDetails" ${base.customCopy||base.directions?'open':''}><summary>文案与安排</summary>
     <div class="row between top12"><label for="greet" class="legend">邀请短文</label>${button('polish','PenLine','润色一版','text-btn creatorOnly')}</div>
     <textarea id="greet" rows="3" name="customCopy" maxlength="360" placeholder="留空，按主题和形式拟写">${h(base.customCopy||'')}</textarea>
     <label class="field top16"><span>主环节安排<i>可选</i></span><textarea rows="2" name="directions" maxlength="240" placeholder="如 走读路线、手作步骤">${h(base.directions||'')}</textarea></label>
    </details>
    <button class="btn red full tall top16" id="confirmMeet" type="submit">${I(existing?'SealPress':'Pass',24)}${existing?'保存修改':'生成活动'}</button>
    <div class="small muted top8">默认仅自己可见。活动免费，请勿填写私人信息。</div>
   </form>
   <div class="draftSide panel"><div class="row between"><h2>活动预览</h2>${button('draftPlan','FlipLeaf','看策划案','text-btn')}</div>
    <div class="posterBox">
     <button id="enlarge" data-action="enlarge" aria-label="放大海报"><img id="draftImage" src="${imageOf(art)}" alt="邀请函预览"></button>
    </div>
    <div id="draftMsg" role="status"></div>
    <div class="row between top16"><h3>邀请短文</h3>${button('polish','PenLine','润色一版','text-btn creatorOnly')}</div>
    <p id="draftCopy"></p><small>插画与文案由AI生成辅助</small>
    <button type="button" class="text-btn readDraft" aria-expanded="false">展开邀请${I('ChevronDown',14)}</button>
   </div>
  </div></div>`
 const readDraft=$('.readDraft')
 const copyOverflow=new ResizeObserver(()=>{
  if(readDraft.getAttribute('aria-expanded')==='false'){
   const copy=$('#draftCopy')
   if(copy)readDraft.hidden=copy.scrollHeight<=copy.clientHeight+1
  }
 })
 copyOverflow.observe($('#draftCopy'))
 readDraft.onclick=()=>{
  const expanded=readDraft.getAttribute('aria-expanded')!=='true'
  readDraft.setAttribute('aria-expanded',String(expanded))
  readDraft.innerHTML=(expanded?'收起邀请':'展开邀请')+I(expanded?'ChevronUp':'ChevronDown',14)
 }
 const f=$('#newMeet')
 const field=k=>f.elements.namedItem(k)
 const values=()=>Object.fromEntries(['theme','start','duration','venue','lead','cap','host','customCopy','directions'].map(n=>[n,field(n).value.trim()]))
 const payload=()=>({...values(),format:form,style:art.style,site:art.site,series:art.series,printId:art.paints[art.style]||''})
 let submitted=false
 const snapshot=()=>JSON.stringify({...payload(),paints:art.paints})
 const first=snapshot()
 const remember=()=>{
  if(existing||submitted)return
  const edited=!!base.edited||snapshot()!==first
  if(resumed||data?.theme||edited){
   S.eventDraft={...payload(),paints:[...art.paints],from:base.from,motif:base.motif,edited}
   stash('event',S.eventDraft)
  }
 }
 const forget=()=>{S.eventDraft=null;stash('event',null)}
 const valid=()=>['theme','venue','host','start'].every(k=>field(k).value.trim())&&f.checkValidity()
 const message=(msg,loading=false)=>{
   const el=$('#draftMsg');el.hidden=!msg;el.innerHTML=(loading?'<i class="spin"></i>':'')+h(msg)
   $('#enlarge').setAttribute('aria-label',msg?'查看画稿':'放大海报')
   $('#draftImage').alt=msg?selectedName(art):'邀请函预览'
   $('#draftImage').classList.toggle('draftBlur',!!msg)
 }
 const schedule=(delay=320)=>{
   remember()
   clearTimeout(timer);const mine=++token
   preview=null
   if(!valid()){
    $('#draftImage').src=imageOf(art)
    $('#draftCopy').textContent=''
    if(!field('venue').value.trim()){
     message(selectedName(art))
     $('#draftMsg').insertAdjacentHTML('beforeend',button('focusVenue','MapPin','填集合地','text-btn'))
    }else message('请补全活动安排')
    return
   }
   message('正在排版',true)
   timer=setTimeout(async()=>{
    try{
     const ready=await post('/api/event-draft',payload())
     if(mine!==token||disposed)return
     preview=ready
     $('#draftImage').src=ready.src;$('#draftCopy').textContent=ready.plan.greet
     if(readDraft.getAttribute('aria-expanded')==='false'){
      const copy=$('#draftCopy')
      readDraft.hidden=copy.scrollHeight<=copy.clientHeight+1
     }
     field('customCopy').placeholder=ready.plan.greet;message('')
    }catch(e){if(!disposed&&mine===token)message(e.message)}
   },delay)
 }
 function reshow(){
  art.printId=art.paints[art.style]||''
  $('#motifs').innerHTML=picker(art)
  $$('[data-choice]').forEach(x=>x.setAttribute('aria-pressed',String(x.dataset.choice===form)))
  schedule(0)
 }
 function applyExample(i){
   const [title,type,siteName,site,style]=examples[i]
   field('theme').value=title;field('venue').value=siteName;form=type
   field('directions').value='';field('customCopy').value=''
   art={theme:title,site,style,series:'auto',printId:'',paints:['','','']}
   close();reshow()
 }
 function chooseExample(){
  const d=modal('选一场样例',`<p class="muted small">替换主题、集合地、图案、文案和形式。日期与名额保留。</p><div class="exampleList">${examples.map(([theme,kind,venue,site,style],i)=>`<button data-ex="${i}"><img alt="" src="${imageOf({theme,style,site})}"><span><b>${theme}</b><small>${fmt(kind)}</small></span>${I('ChevronRight',18)}</button>`).join('')}</div>`)
  $$('[data-ex]',d).forEach(n=>n.onclick=()=>applyExample(n.dataset.ex))
 }
 function library(){
  const list=[...(S.desk.works||[]),...(S.desk.arts||[]).map(x=>({...x,printId:x.id}))]
  const d=modal('选画稿',`<div class="exampleList">${list.map((x,i)=>`<button data-art="${i}"><img alt="" src="${imageOf(x)}"><span><b>${h(x.theme)}</b><small>${selectedName(x)}</small></span>${I('ChevronRight')}</button>`).join('')}</div>`)
  $$('[data-art]',d).forEach(n=>n.onclick=()=>{
    const x=list[n.dataset.art]
    art.series=seriesOf(x);art.style=x.style;art.paints=[...x.paints||['','','']];art.paints[x.style]=x.printId||''
    close();reshow()
  })
 }
 function handDraw(memo=null,instant=false){
   if(!field('theme').reportValidity()||!art.theme.trim())return
   drawOnPhone(art,{event:true,resume:memo,instant,snapshot:()=>existing?null:{...payload(),paints:art.paints,from:base.from,motif:base.motif,edited:!!S.eventDraft?.edited},apply:item=>{
    if(disposed)return
    art.style=item.style;art.paints[item.style]=item.id
    $('[data-action=library]').hidden=false
    reshow()
    if(!valid())$('#draftImage').src=imageOf(art)
    if(innerWidth<=800)$('#motifs').scrollIntoView({block:'center',behavior:'smooth'})
   }})
 }
 function creation(b,what,recover=null){
   const note=$('#creationNotice')
   const clearNotice=()=>{note.hidden=true;note.replaceChildren()}
   const failed=(message,again)=>{
    if(disposed)return
    note.hidden=false
    note.innerHTML='<p class="small">'+h(message)+'</p><div class="row">'+button('revise','Feather','修改重试','btn ghost slim')+button('dismissNote','','关闭提示','text-btn')+'</div>'
    $('[data-action=revise]',note).onclick=()=>creation(b,what,again)
    $('[data-action=dismissNote]',note).onclick=clearNotice
    if(!$('#dialog[open]'))note.focus()
   }
   const q=field('theme').value.trim(),style=art.style,site=art.site
   if(!q||!field('theme').reportValidity()){field('theme').focus();return}
   if(working)return toast('本次创作还在进行。')
   const artMode=what==='picture',planMode=what==='idea'
   if(planMode&&(!field('cap').reportValidity()||!field('duration').reportValidity()))return
   let title=artMode?'绘制插画':planMode?'定制活动':'润色一版'
   let job=artMode?'绘制':planMode?'策划':'润色'
   const original=what==='polish'&&(field('customCopy').value.trim()||preview?.plan.greet||'')
   const ui=modal(title,`<div class="prose"><p><b>${h(q)}</b>　·　${artMode?tones[style]:fmt(form)}</p><p>仅将公开主题、${artMode?'风格':planMode?'形式、人数、时长':original?'形式、勾选确认的原文':'形式'}和创作意向交给已连接电脑上的${artMode?' ChatGPT':' Claude'}。请勿填写私人信息。</p></div>
    ${original?`<label class="field top16"><span>邀请原文</span><textarea id="ideaOriginal" rows="3" maxlength="360">${h(original)}</textarea></label>
    <label class="consent"><input type="checkbox" id="sendOriginal">确认原文可公开，同意发给 Claude 润色</label>`:''}
    <label class="field top16"><span>创作意向<i>可选</i></span><textarea id="ideaNote" maxlength="1600" placeholder="${artMode?'想把哪种景物画进来？':'如 适合第一次逛老街的亲子家庭'}"></textarea></label>
    <p id="creatorWarning" class="small" role="alert" hidden></p>
    <button class="btn red full" data-action="createIdea">${I(artMode?'Brush':'Feather')}开始${job}</button>`,'small-dialog')
   if(recover){
    $('#ideaNote',ui).value=recover.brief
    if(original&&recover.theme===q)$('#ideaOriginal',ui).value=recover.source
   }
   $('[data-action=createIdea]',ui).onclick=async()=>{
    const brief=$('#ideaNote',ui).value.trim()
    const source=original?$('#ideaOriginal',ui).value.trim():''
    if(source&&!$('#sendOriginal',ui).checked){
     const warning=$('#creatorWarning',ui);warning.hidden=false
     warning.textContent='请确认原文可公开，或清空原文。'
     $('#sendOriginal',ui).focus();return
    }
    clearNotice()
    close();working=true
    const req={theme:q,format:form,confirm:true,brief}
    if(source)req.original=source
    const context=()=>JSON.stringify([field('theme').value.trim(),form,...planMode?[field('cap').value,field('duration').value]:[],...artMode?[art.site,art.series,art.style,art.paints[style]]:[]])
    const started=context()
    if(planMode)Object.assign(req,{cap:field('cap').value,duration:field('duration').value})
    if(artMode)Object.assign(req,{site,style})
    await busy(b,job+'中',async()=>{
     let r
     try{r=await post(artMode?'/api/paint':planMode?'/api/idea':'/api/wording',req)}
     catch(e){
      if(e.name!=='AbortError')failed(job+'未完成。'+(e.message||'请稍后再试。')+(artMode?'重试前请先查看画稿。':''),{theme:q,brief,source})
      return
     }
     if(disposed)return
     if(artMode)await refresh()
     if(started!==context())return artMode?toast('新图已留在画稿中。'):failed('活动已改，请重新核对。',{theme:q,brief,source})
     if(artMode){
       art.paints[style]=r.id;art.style=style
       $('[data-action=library]').hidden=false
       reshow();toast('新画稿已放进海报。');return
     }
     const d=modal(planMode?'活动新提案':'邀请短文',`<div class="prose">${r.directions?`<h3>主环节安排</h3><p>${h(r.directions)}</p><h3>邀请短文</h3>`:''}<p>${h(r.copy)}</p></div><div class="top16 small muted">AI生成辅助 · 请核对活动安排</div><div class="row end top16">${button('adopt','Check','用这一版','btn')}</div>`)
     $('[data-action=adopt]',d).onclick=()=>{field('customCopy').value=r.copy;if(r.directions)field('directions').value=r.directions;$('.eventDetails').open=true;close();schedule(0);$('.eventDetails').scrollIntoView({block:'center',behavior:'smooth'})}
    })
    working=false
   }
 }
 main.onclick=async e=>{
   const el=e.target.closest('button');if(!el)return
   const {action,pic,choice}=el.dataset
   if(choice){form=choice;reshow();return}
   if(pic!==undefined){art.series=seriesOf(art);art.style=+pic;reshow();return}
   if(action==='focusVenue'){
    field('venue').focus({preventScroll:true})
    field('venue').scrollIntoView({block:'center'})
    return
   }
   if(action==='switch')pickAlbum(art,k=>{art.series=k;art.paints=['','',''];reshow()})
   if(action==='library')library()
   if(action==='phoneDraw')handDraw(null,true)
   if(action==='phoneOptions')handDraw()
   if(action==='discardDraft'&&await confirmBox('重新填写','清空这次未保存的填写内容？','重新填写',true)){
    submitted=true;forget();go('event/new');return
   }
   if(action==='examples')chooseExample()
   if(['polish','picture','idea'].includes(action))creation(el,action)
   if(action==='enlarge')posterView(preview?.src||imageOf(art),preview?'海报预览':selectedName(art))
   if(action==='draftPlan'){
    if(!f.reportValidity())return
    await busy(el,'编排中',async()=>{
     const p=preview?.plan||await post('/api/plan',payload())
     if(!disposed)modal('策划预览',content(p),'wide-dialog')
    })
   }
 }
 main.oninput=e=>{
  if(e.isComposing)return
  if(e.target.name==='theme'){
   art.theme=e.target.value.trim();if(art.series==='auto')art.site=themeSite(art.theme)
   $('#motifs').innerHTML=picker(art)
  }
  schedule(320)
 }
 main.onsubmit=async e=>{
   e.preventDefault()
   if(!f.reportValidity())return
   const data=payload()
   await busy($('#confirmMeet'),'正在整理',async()=>{
    const x=await post('/api/events'+(existing?'/'+existing.id:''),{...data,...existing?{action:'edit'}:{}})
    submitted=true
    if(!existing&&!disposed)forget()
    if(!disposed){toast(existing?'已更新。请改用新版海报。':'活动已保存。');go('event/'+x.id,{tab:'invite',fresh:!existing})}
   })
 }
 S.release=()=>{
  copyOverflow.disconnect();disposed=true;clearTimeout(timer);token++
  remember()
 }
 schedule(0)
 if(pending)handDraw(pending)
}
function posterView(src,title='邀请海报'){
 modal(title,`<img class="bigPoster" src="${h(src)}" alt="${h(title)}">`,'posterDialog')
}
function hostSummary(e){
 const x=e.review
 return `<div class="summaryIntro"><h3>${h(e.theme)}</h3><span>${h(e.plan.clock)}　·　${h(e.venue)}</span></div>
 <div class="reviewFacts">
 ${[['活动情况',e.joined+' 人报名，'+e.checked+' 人到场，'+(e.joined-e.checked)+' 人未到。'+(e.joined?'到场率 '+e.ratio+'。':'')],['提醒情况','到点记录 '+e.delivered+' 份，页面确认 '+e.seen+' 份。日历提醒不参与统计。'],['作品',x?x.works+' 件':'暂未填写'],['支出','预计 '+e.plan.total+' 元'+(x?'，实付 '+x.spent+' 元。':'。')],['现场回顾',x?.note||'暂未填写'],['下次调整',x?.next||'暂未填写']].map(([l,v])=>`<dl><dt>${l}</dt><dd>${h(v)}</dd></dl>`).join('')}
 </div>`
}
const sCounts=e=>[['报名',e.joined+' / '+e.cap],['到场',e.checked+' 人'],['到场率',e.ratio],['提醒已读',e.seen+' / '+e.delivered]].map(([l,v])=>`<div><span>${l}</span><b>${v}</b></div>`).join('')
async function manage(id,params,seq){
 const base='/api/events/'+id
 let event=await call(base)
 if(seq!==S.turn)return
 let tab=params?.tab||(event.status==='ended'?'summary':'invite'),timer=null,disposed=false,writing=false,search='',loading=false,rev=0
 const ended=()=>event.status==='ended'
  window.__ttPeople=()=>!disposed&&seq===S.turn?{key:'event-'+id,load:look=>post(base+'/ttlooks',{look})}:null
 const active=()=>!ended()&&event.status!=='started'
 const stamp=e=>[e.id,e.style,e.series,e.theme,e.start,e.cap,e.venue,e.host,e.duration,e.format,e.printId,e.shared,ended()].join('|')
 const poster=()=>base+'/preview?v='+encodeURIComponent(stamp(event).split('').reduce((n,c)=>Math.imul(n,31)+c.charCodeAt(0)|0,9))
 const panel=()=>$('#meetPane')
 const currentTab=()=>({invite:'海报文案',plan:'策划案',roster:'报名签到',summary:'活动小结'})[tab]
 const tabs=()=>`<div class="meetTabs" aria-label="活动内容">${[['invite','海报文案','Mail'],['plan','策划案','ClipboardList'],['roster','报名签到','Users'],['summary','活动小结','NotebookPen']].map(([k,t,i])=>button('tab',i,t,'',attr('tab',k)+' aria-pressed="'+(k===tab)+'"')).join('')}</div>`
 function view(){
   const e=event
   main.innerHTML=`<div class="shell meetings">
    <div class="meetBar"><a href="#event" class="text-btn">${I('ArrowLeft')}我的活动</a><div class="row gap16">${active()?button('edit','PencilLine','编辑','text-btn'):''}${button('duplicate','CopyPlus','再办一场','text-btn')}${ib('more','Ellipsis','更多操作')}</div></div>
    <div class="meetTitle"><div class="row flexible gap16"><h1>${h(e.theme)}</h1><span id="eventState">${pill(e)}</span></div><div class="meetDetails"><span>${I('Clock',16)} ${h(e.plan.clock)}　北京</span><span>${I('MapPin',16)} ${h(e.venue)}</span><span>${I('UserRound',16)} ${h(e.host)}<tt-companion hidden data-seat="host"></tt-companion></span>${ended()?'':button('addCalendar','CalendarPlus','添加日历','text-btn calHost')}</div></div>
    ${tabs()}<div id="meetPane"></div>
   </div>`
   paint()
 }
 function paint(){
   const e=event
   $$('.meetTabs button').forEach(x=>x.setAttribute('aria-pressed',String(x.dataset.tab===tab)))
   if(tab==='invite'){
    const addr=e.shared
    panel().innerHTML=`<div class="invitePane">
     <div class="panel posterPane"><button class="posterButton" data-action="zoom" aria-label="放大海报"><img src="${poster()}" alt="${h(e.theme)}邀请海报"></button>
      <div class="row center flexible gap10">${downloadBtn('poster',!addr&&!ended()?'下载样稿':'下载海报','btn slim')}${downloadBtn('pdf',!addr&&!ended()?'印刷样稿':'印刷稿','btn ghost slim','Printer')}${has(25)?button('checkPoster','Proof','查标识','text-btn'):''}</div>
     </div>
     <div class="inviteTools">
      <section class="panel">
       <div class="row between flexible"><h2>报名入口</h2><button class="text-btn" data-action="tab" data-tab="roster"><span id="joinCount">${e.joined} / ${e.cap} 席</span> ${I('ArrowRight',17)}</button></div>
       ${ended()?`<p class="top12 muted">活动已结束，本场不再接收报名。</p>${button('tab','FileText','查看小结','btn ghost slim top16',attr('tab','summary'))}`:`
       <div class="joinTools ${addr?'isShared':''}">
        <div class="joinIcon">${addr?`<button data-action="code" aria-label="放大报名码"><img src="${base}/qr" alt="报名码"></button>`:I('Smartphone',43)}</div>
        <div><h3>${addr?'扫码报名':'仅你可见'}</h3>
        <p>${addr?'可转发报名码或新海报。':'开放后，朋友扫码就能报名。'}</p>
        <div class="row gap10 flexible top12">${openGuest(e,'btn ghost slim',addr?'报名页':'预览报名页')}${addr?button('code','QrCode','报名码','btn slim'):button('share','QrCode','开放报名','btn slim')}</div></div>
       </div>
       ${addr?`<div class="row between top12 flexible"><span class="muted small">仅本场对外开放</span>${button('unshare','WifiOff','关闭入口','text-btn')}</div>`:''}
       ${e.status==='paused'?'<div class="note top12">已暂停，请在“报名签到”恢复报名。</div>':''}
       ${e.status==='full'?'<div class="note top12">名额已满，退订后自动放出空位。</div>':''}
       `}
      </section>
      <section class="panel">
       <div class="row between flexible"><h2>宣传文案</h2><div class="row gap10">${downloadBtn('copy','下载','text-btn')}${button('copy','Copy','复制文案','btn ghost slim')}</div></div>
       <div class="publicCopy">${h(e.plan.copy)}</div>
       ${addr&&!ended()?'<small class="muted">复制时会附上本场报名链接。</small>':''}
      </section>
     </div>
    </div>`
   }
   if(tab==='plan'){
    panel().innerHTML=`<section class="panel pad planBox"><div class="row between flexible planTop"><h2>${fmt(e.format)} · 策划</h2>${downloadBtn('plan','下载策划案','btn','FileDown')}</div>
    ${content(e.plan)}<div class="small muted top20">请事先实地确认集合点、活动许可及开放安排。文字由AI生成辅助。</div></section>`
   }
   if(tab==='roster'){
    panel().innerHTML=`<section class="panel pad roll">
     <div class="row between flexible"><h2>报名签到</h2><div class="row flexible">
     ${button('refresh','RefreshCw','刷新','text-btn')}
     ${active()?button('pause',e.paused?'Play':'Pause',e.paused?'恢复报名':'暂停报名','btn ghost slim'):''}
     ${ended()?'':button('end','CalendarCheck','结束活动','btn slim')}</div></div>
     <div class="meetNums" id="meetNums">${sCounts(e)}</div>
     <div class="row between flexible rollTools"><label class="seatSearch">${I('Search',19)}<input type="search" id="findSeat" autocomplete="off" placeholder="查昵称或票号" aria-label="查昵称或票号" value="${h(search)}"></label>
       <div class="row flexible gap10">${ended()?e.frozen?'':button('purge','Trash2','清除名单','text-btn'):openGuest(e)+ (e.shared?button('code','QrCode','报名码','btn slim'):button('share','QrCode','开放报名','btn slim'))}</div>
     </div><div id="rollRows"></div>
     <div class="small muted top16">${e.frozen?'本场名单已清除。':`提前 ${e.lead} 分钟在报名页提醒，参加者也能存入日历。“已读”表示报名人已点“知道了”。结束七天后自动清除本场名单。`}</div>
    </section>`
    seats()
   }
   if(tab==='summary'){
    panel().innerHTML=`<section class="panel pad review"><div class="row between flexible"><h2>活动小结</h2><div class="row flexible">${ended()?button('notes','PenLine',e.review?'改小结':'补充回顾','btn ghost slim')+downloadBtn('summary','下载小结','btn slim','FileDown'):''}</div></div>
    ${ended()?hostSummary(e):`<div class="meetNums">${sCounts(e)}</div><p>活动结束后，可填写作品数、支出和现场回顾，下载一页小结。</p><div class="row top24 flexible">${button('tab','UserCheck','去签到','btn ghost',attr('tab','roster'))}${button('end','CalendarCheck','结束活动','btn')}</div>`}
    </section>`
   }
 }
 function seats(){
  if(!$('#rollRows'))return
  const filter=search.trim().toUpperCase()
  const e=event,list=e.seats.filter(s=>!filter||s.alias.toUpperCase().includes(filter)||s.code.includes(filter))
  $('#meetNums').innerHTML=sCounts(e)
  $('#rollRows').innerHTML=list.length?`<div class="seatGrid seatCaption"><span>昵称 · 票号</span><span>报名时间</span><span>到点提醒</span><span>签到</span></div>
    ${list.map(s=>`<div class="seatGrid seatItem">
       <div><b>${h(s.alias)}<tt-companion hidden data-seat="seat${h(s.code)}"></tt-companion></b><small>${h(s.code)}</small></div>
       <span>${timeCN(s.joined)}</span>
       <span class="remindStat">${s.read?'已读':s.delivered?'已提醒':ended()?'未触发':'待提醒'}<small>${s.read||s.delivered||!ended()?timeCN(s.read||s.delivered||s.due):''}</small></span>
       <div>${ended()?`<span class="pill ${!s.checked?'warm':''}">${s.checked?'已签到':'未签到'}</span>`:button('check',s.checked?'CheckCheck':'UserCheck',s.checked?'已签到':'签到',s.checked?'btn mist slim':'btn slim',attr('code',s.code))}</div>
      </div>`).join('')}`:blank(e.frozen?'ShieldCheck':'UsersRound',e.frozen?'仅保留汇总':e.seats.length?'没有找到':'还没有报名',e.frozen?'本场报名明细已清除。':e.seats.length?'试试昵称或票号。':ended()?'活动已结束。':'有人报名后，名单会自动更新。')
 }
 function sync(e,force=false){
   const old=event,redraw=force||old.status!==e.status||old.shared!==e.shared||stamp(old)!==stamp(e)
   event=e
   if(disposed)return
   if(ended()||old.start!==e.start||old.end!==e.end||old.theme!==e.theme||old.venue!==e.venue||old.lead!==e.lead)closeCalendar()
   if(redraw)view()
   else{
     if($('#joinCount'))$('#joinCount').textContent=e.joined+' / '+e.cap+' 席'
     if(tab==='roster'&&JSON.stringify(old.seats)!==JSON.stringify(e.seats))seats()
     if(tab==='summary'&&!ended()&&sCounts(old)!==sCounts(e))paint()
   }
 }
 async function reload(silent=false){
   if(writing||loading||disposed)return
   loading=true
   const c=rev
   try{
    const e=await call(base)
    if(c===rev&&!disposed)sync(e)
   }catch(e){if(!silent||e.code===404)toast(e.message,true);if(e.code===404){clearInterval(timer);go('event')}}
   finally{loading=false}
 }
 async function change(b,body,after){
   if(writing)return
   writing=true;rev++
   try{
    await busy(b,'请稍候',async()=>{
     const updated=await post(base,body)
     if(disposed)return
     if(updated.removed){go('event');toast('活动已删除。');return}
     if(after){tab=after;close()}
     sync(updated,true)
    })
   }finally{writing=false}
 }
 async function sharing(){
   if(event.shared)return code()
   if(!await confirmBox('开放报名','本场主题、海报、时间、集合地、主办方与简介将对持链接的人开放。报名名单仅你可见。请确认场地可用，且未填写私人信息。','确认开放'))return
   if(disposed)return
   rev++
   const update=await post(base,{action:'share',value:true,confirm:true})
   if(!disposed){sync(update,true);code()}
 }
 function code(){
   if(!event.shared){sharing();return}
   const d=modal('扫码报名',`<div class="scannable">
    <h3>${h(event.theme)}</h3><img src="${base}/qr" alt="本场报名码"><p class="small muted">转发给参加者，也可下载带报名码的新海报。</p>
    <div class="row top16 center flexible">${button('copyLink','Copy','复制链接','btn ghost slim')}${button('getCode','Download','保存报名码','btn slim')}</div>
   </div>`,'small-dialog')
   $('[data-action=copyLink]',d).onclick=()=>copy(event.shared)
   $('[data-action=getCode]',d).onclick=e=>busy(e.currentTarget,'准备中',async()=>{const {blob}=await call(base+'/qr');download({blob,file:'江岸拾光-报名码.png'})})
 }
 async function unshare(){
  if(!await confirmBox('关闭入口','本场链接、报名码和在线票面将暂停。已报名记录会保留。只想停止招募时，请到签到页点“暂停报名”。','确认关闭',true))return
  rev++
  sync(await post(base,{action:'share',value:false,confirm:true}),true);toast('本场入口已关闭。')
 }
 function review(){
  const x=event.review||{}
  const d=modal('补充回顾',`<form id="reviewForm"><div class="fieldRow">
   <label class="field"><span>作品数</span><input name="works" type="number" min="0" max="10000" required value="${x.works??''}"></label>
   <label class="field"><span>实付 · 元</span><input name="spent" type="number" min="0" max="10000000" required value="${x.spent??''}"></label></div>
   <label class="field"><span>现场回顾<i>170 字内</i></span><textarea name="note" maxlength="170" placeholder="记录活动反馈，不填个人信息">${h(x.note)}</textarea></label>
   <label class="field"><span>下次调整<i>120 字内</i></span><textarea name="next" maxlength="120" placeholder="下次有什么值得调整？">${h(x.next)}</textarea></label>
   <button type="submit" class="btn full">${I('Check')}保存小结</button></form>`)
  $('#reviewForm',d).onsubmit=e=>{e.preventDefault();const f=e.currentTarget;change($('button',f),{action:'review',...formData(f)},'summary')}
 }
 async function finish(b){
   if(!await confirmBox('结束活动','确认本场已经结束？将停止报名、退订、签到和提醒，保留汇总供你写小结。结束后无法重开。','结束并小结',true))return
   await change(b,{action:'close',confirm:true},'summary')
   if(ended())toast('活动已结束。现在可以补充回顾。')
 }
 function more(){
   const d=modal('活动管理',`<div class="prose"><p>${h(event.theme)}</p><p class="muted small">删除活动会清除本场活动、名单和汇总。已导出的文件将保留。</p></div>
    <div class="row between flexible top24">${event.shared?button('off','WifiOff','关闭入口','btn ghost slim'):''}${button('erase','Trash2','删除活动','btn ghost danger slim')}</div>`,'small-dialog')
   const x=$('[data-action=off]',d);if(x)x.onclick=unshare
   $('[data-action=erase]',d).onclick=async()=>{
    if(await confirmBox('删除本场活动','确认删除“'+h(event.theme)+'”及本场全部报名和汇总？活动链接将失效，此操作无法撤销。','确认删除',true))await change($('[data-action=more]'),{action:'erase',confirm:true})
   }
 }
 main.oninput=e=>{if(e.target.id==='findSeat'){search=e.target.value;seats()}}
 main.onclick=async ev=>{
  const b=ev.target.closest('[data-action]');if(!b)return
  const {action,code:num,file}=b.dataset,e=event
  switch(action){
   case 'addCalendar':calendarChoices(e,true);break
   case 'tab':tab=b.dataset.tab;paint();if(b.closest('#meetPane')||$('.meetTabs').getBoundingClientRect().top<0)$('.meetTabs').scrollIntoView({block:'start'});break
   case 'refresh':await busy(b,'更新中',async()=>reload());break
   case 'zoom':posterView(poster());break
   case 'file':await busy(b,'准备中',async()=>{
    const slow=setTimeout(()=>{if(b.isConnected)b.textContent='生成中…'},3000)
    try{
     const progress=(size,total)=>{
      clearTimeout(slow)
      if(b.isConnected)b.textContent=total?'下载 '+Math.min(100,Math.floor(size*100/total))+'%':'下载中…'
     }
     const doc=await call(base+'/'+file,'GET',undefined,{progress})
     download(doc)
     toast('已开始保存')
    }finally{clearTimeout(slow)}
   });break
   case 'checkPoster':await busy(b,'取图中',async()=>{const {blob,file}=await call(base+'/poster');if(!disposed)go('check',{blob,file,source:'event/'+id})});break
   case 'copy':await copy(e.plan.copy+(e.shared&&!ended()?'\n在线报名　'+e.shared:''));break
   case 'share':await sharing();break
   case 'code':code();break
   case 'unshare':await unshare();break
   case 'edit':go('event/edit/'+id);break
   case 'duplicate':go('event/new',{...e,duplicate:true});break
   case 'more':more();break
   case 'pause':await change(b,{action:'pause',value:!e.paused});break
   case 'check':{
    const seat=e.seats.find(x=>x.code===num)
    if(!seat)return
    if(!seat.checked||await confirmBox('撤销签到','这张入场票将恢复为未签到。','确认撤销'))await change(b,{action:'check',code:num,value:!seat.checked})
    break
   }
   case 'end':await finish(b);break
   case 'notes':review();break
   case 'purge':if(await confirmBox('清除报名名单','将删除本场昵称、票号、签到及提醒明细，仅保留汇总数字，无法恢复。','清除名单',true))await change(b,{action:'purge',confirm:true});break
  }
 }
 view()
 checkReturn(event,true)
 const visible=()=>{if(!document.hidden)reload(true)}
 document.addEventListener('visibilitychange',visible)
 timer=setInterval(()=>{if(!document.hidden&&!$('#dialog')?.open)reload(true)},3000)
 S.release=()=>{disposed=true;clearInterval(timer);document.removeEventListener('visibilitychange',visible)}
}
export async function mount(sub,data,seq){
 await status()
 if(seq!==S.turn)return
 if(sub==='edit'){
  const id=location.hash.split('/')[2]
  if(!/^[a-f0-9-]{36}$/.test(id))return go('event')
  const event=await call('/api/events/'+id)
  if(seq===S.turn){
   if(['started','ended'].includes(event.status))return go('event/'+id)
   return compose(null,event,seq)
  }
  return
 }
 if(/^[a-f0-9-]{36}$/.test(sub))return manage(sub,data,seq)
 if(sub==='new'||!S.desk.events?.length)return compose(data,null,seq)
 sampleList()
}
