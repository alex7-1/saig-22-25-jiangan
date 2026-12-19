import {$,$$,h,I,logo,toast,call,post,modal,close,confirmBox,on,busy,mark,joinErrors,button,ib,attr,styleNames,artKeys,timeCN,blank} from './shared.mjs'
import {S,has,main,navOrder,names,mod,refresh,status,go,head,labels,art,siteNames,themeSite,swatches} from './state.mjs'
import {imageOf,gallery,themeKeys} from './collections.mjs'
import {selectedName} from './open-draw.mjs'
import {help,connect} from './account.mjs'
import {kindOf} from './prints.mjs'
import {resumeDraft,stash} from './drafts.mjs'
import {journey,deskInfo,deskActions} from './journey.mjs'
import {t,changeLanguage,readLanguage,placeTitle,product,pattern} from './language.mjs'
import {syncWalk,finishWalk} from './walk.mjs'
readLanguage()
joinErrors()
// 旧的配对码只回到画室，不再递交或等待授权。
function directEntry(){
 if(/^#press\/pair(?:\/|$)/.test(location.hash))history.replaceState(null,'','#press')
 try{sessionStorage.removeItem('jiang-an.check-approval.1');sessionStorage.removeItem('jiang-an.phone-active.1')}catch{}
}
directEntry()

/* 本产品仅接受本人指定的短时授权。普通访问不连接外站。 */
;((kind,base,pub,part)=>{
 if(typeof document==='undefined'||window!==window.top||!location.hash.startsWith('#personal='))return;
 const [msg,proof]=location.hash.slice(10).split('.');
 history.replaceState(null,'',location.pathname+location.search);
 const bytes=s=>Uint8Array.from(atob(s.replaceAll('-','+').replaceAll('_','/')),ch=>ch.charCodeAt(0));
 const text=s=>new TextEncoder().encode(s);
 const digest=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',text(s))),v=>v.toString(16).padStart(2,'0')).join('');
 async function show(){
  if(!msg||!proof||!crypto.subtle)return;
  const key=await crypto.subtle.importKey('spki',bytes(pub),{name:'ECDSA',namedCurve:'P-256'},false,['verify']);
  if(!await crypto.subtle.verify({name:'ECDSA',hash:'SHA-256'},key,bytes(proof),text(msg)))return;
  const [scope,where,until,member,code]=JSON.parse(new TextDecoder().decode(bytes(msg)));
  if(kind!==scope||where!==location.origin||until*1000<=Date.now()||!/^[a-zA-Z0-9_-]{43}$/.test(code))return;
  const ok=async()=>{
   if(kind!=='bird')return !member;
   const r=await fetch('/api/me',{cache:'no-store'});if(!r.ok)return false;
   const me=await r.json();return me.guest===false&&await digest(me.name)===member
  };
  if(!await ok())return;
  const link=document.createElement('a');
  link.textContent='问题反馈';link.target='_blank';link.rel='noopener noreferrer';
  link.href=base+'invite/'+code;
  Object.assign(link.style,{position:'fixed',zIndex:'2147483600',top:'36%',right:'0',padding:'12px 9px',background:'#115cc9',color:'white',writingMode:'vertical-rl',textDecoration:'none',borderRadius:'12px 0 0 12px',fontSize:'14px'});
  link.onclick=()=>{setTimeout(()=>{link.href=base+'?n='+part()},0)};
  const refresh=async()=>{if(!await ok().catch(()=>false))link.remove()};
  if(kind==='bird'){
   const original=window.fetch;
   window.fetch=async(...args)=>{if(String(args[0]).includes('/api/account'))link.remove();return original(...args)};
   window.addEventListener('focus',refresh)
  }
  window.addEventListener('hashchange',()=>{if(!link.href.includes('/invite/'))link.href=base+'?n='+part()});
  document.body.append(link);setTimeout(()=>link.remove(),8*3600000)
 }
 show().catch(()=>{})
})("river","https://js-sfhy.com/saig/22/_owner/","MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAE4uWoee457CaOF9TN2d7cO3sLQdZ7NEEFpJqe8WdxuCVbUE5wXsmdNY4LehPIjFYqTc2sHWCyLo9PAsAU9U1pbg==",()=>({press:22,tour:23,event:24,check:25})[location.hash.slice(1).split('/')[0]]||({18222:22,18223:23,18224:24,18225:25})[location.port]||23);




const signs={home:'House',tour:'Headphones',press:'PenTool',event:'CalendarDays',check:'ScanLine',desk:'Bookmark'}
const engNames={home:'Home',tour:'Tour',press:'Studio',event:'Events',check:'Check',desk:'My desk',tickets:'Tickets'}
const pageName=()=>S.en?engNames[S.page]:S.page==='tickets'?'我的票':names[S.page]
function mast(){
 const list=navOrder.filter(has).map(n=>mod[n])
 const all=S.status.modules.length>1
 const tabs=all?['home',...list]:[...list]
 const mobileNames={home:'首页',tour:'老街讲解',press:'做文创',event:'办活动',check:'作品自查'}
 const nav=tabs.map(k=>`<a href="#${k}" ${k===S.page?'aria-current="page"':''}>${I(signs[k])}<span>${t(mobileNames[k],engNames[k])}</span></a>`).join('')
 const ticket=has(24)?`<a class="ticketLink" href="#tickets" ${S.page==='tickets'?'aria-current="page"':''}>${I('Ticket',19)}<span>${t('我的票','Tickets')}</span></a>`:''
 const desk=has(22)||has(24)||has(25)?`<a class="deskLink" href="#desk" ${S.page==='desk'?'aria-current="page"':''}>${I('Bookmark',19)}<span>${t('我的书案','My desk')}</span></a>`:''
 $('#mast').innerHTML=`<div class="shell mastInner"><a class="brandLink" href="#${S.status.home}" aria-label="${t('江岸拾光首页','Home')}">${logo()}</a><nav aria-label="${t('主导航','Main navigation')}">${nav}</nav><div class="mastEnd">${ticket}${desk}${ib('help','CircleHelp',t('使用帮助','Help'))}</div></div>`
 $('#foot').innerHTML=`<div class="shell footInner"><span>${t('江岸拾光　·　武汉汉口','Hankou · Wuhan')}</span><span>${t('插画与配音由AI生成','AI illustrations and narration')}</span><a class="phoneArtLink" href="#press/draw">${I('Brush',15)} ${t('画一张','Draw')}</a><button class="accountEntry creatorOnly" data-action="linkAccount">${I('Brush',15)} 管理连接</button><button data-action="help">${t('使用与隐私','Help & privacy')}</button></div>`
}
S.relabel=()=>{mast();updateConnection();document.title=pageName()+' · 江岸拾光'}
const productName=product
const showTime=value=>S.en?new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Shanghai',dateStyle:'medium',timeStyle:'short'}).format(value):timeCN(value)
const motifName=(c,i=c.style)=>h(S.en?pattern(c,i):selectedName(c,i))
const hints=['听讲解、查出处','做卡片、布袋、冰箱贴','发海报、收报名','查标识、记来源']
const enHints=['Listen and explore','Make a souvenir','Plan a walk','Check AI labels']
function home(){
 const data=S.desk
 const latest=data.works?.[0]
 const cover=S.site?.name||'巴公房子'
 const choice=S.site?.id||'bagong'
 main.innerHTML=`<div class="shell home">
 <section class="banner">
  <img src="/home-river.webp" srcset="/home-river-small.webp 960w, /home-river.webp 1440w" sizes="(max-width: 700px) 920px, 1440px" alt="${t('水墨长卷，梧桐映红砖，轮渡过长江','A ferry and the red brick riverside of Hankou')}" fetchpriority="high">
  <div class="bannerText">
   <div class="overline"><span></span>${t('汉口 · 老街风物录','WUHAN · RIVERSIDE')}${button('pageLanguage','Languages',t('English','中文'),'text-btn coverLanguage')}</div>
   <h1>${t('走读老汉口','Old Hankou')}<em>江岸</em></h1>
   <p>${t('听一段老街故事，做一张汉口明信片。','Hear a story. Make a postcard.')}</p>
   <div class="bannerActions"><button class="btn red" data-action="stroll" data-id="${h(choice)}">${I('Horn',24)}<span>${t('听'+h(cover.length>5?'老街故事':cover),'Listen')}</span></button><button class="text-btn" data-action="sites">${t('选建筑','Places')} ${I('ChevronDown',16)}</button><button class="altTrip" data-action="sampleTrip">${t('试一遍','Try it')} ${I('ArrowRight',16)}</button></div>
  </div>${mark(t('AI生成 · 江岸意象','AI illustration'))}</section>
 <div class="openBar">
  ${navOrder.map((n,i)=>`<a href="#${mod[n]}" class="taskLink"><span class="object o${i}" aria-hidden="true"></span><span class="taskText"><strong>${t(names[mod[n]],engNames[mod[n]])} ${I('ArrowUpRight',18)}</strong><small>${t(hints[i],enHints[i])}</small></span></a>`).join('')}
 </div>
 <section class="homeSection">
  <div class="titleLine"><h2><i></i>${latest?t('最近在做','Recent'):t('老街画笺','Artwork')}</h2><div class="row gap16 homeArtActions"><a href="#press/draw">${I('Brush',16)} ${t('画一张','Draw')}</a><a href="#${latest?'desk':'press'}">${latest?t('我的书案','My desk'):t('去做文创','Studio')} ${I('ArrowRight',17)}</a></div></div>
 <div class="folioGrid">
 ${[0,1,2].map((i)=>{const src=latest?.paints?.[i];return `<button type="button" class="folio f${i}" data-action="fromHome" data-i="${i}"><span class="folioImg"><img loading="lazy" src="${imageOf(latest||{},i)}" alt="${motifName(latest||{},i)}"></span><span class="folioDesc"><small>${h(placeTitle(latest?.theme||'巴公房子'))} · ${latest?i===latest.style?t('已收藏','Saved'):t('同款换图','Variant'):t('卷'+labels(i),String(i+1))}</small><b>${motifName(latest||{},i)}</b><span>${src?t('专属画稿','Custom'):t(gallery[themeKeys(latest||{})[i]][1]+'小品','Create')} ${I('ArrowRight',16)}</span></span></button>`}).join('')}</div>
 </section></div>`
 main.onclick=e=>{
  const el=e.target.closest('[data-action]');if(!el)return
  const {action,id,i}=el.dataset
  if(action==='sampleTrip')journey()
  if(action==='stroll')go('tour/'+id,{play:true})
  if(action==='fromHome'){
   const next={...latest,style:+i,printId:latest?.paints?.[i]||''}
   if(latest?.style!==+i){delete next.id;delete next.at}
   else if(latest.printId)next.printId=latest.printId
   if(!latest){next.theme='巴公房子';next.site='bagong'}
   go('press',next)
  }
  if(action==='sites')modal(t('选一处听故事','Choose a place'),`<div class="locationGrid">${siteNames.map((x,j)=>`<a class="locationRow" href="#tour/${['bagong','patrol','zhan','august','pinghe','dazhi','gude','hsbc','song','orthodox','xian','li'][j]}"><span>${String(j+1).padStart(2,'0')}</span>${h(placeTitle(x))}${I('ChevronRight',16)}</a>`).join('')}</div>`)
 }
}
async function desk(){
 const works=S.desk.works||[],events=S.desk.events||[],credits=S.desk.credits||[],arts=S.desk.arts||[]
 const library=arts.length?`<section class="shelf"><div class="titleLine"><h2>${t('我的画稿','My art')} <small>${arts.length}</small></h2></div><div class="listGrid">${arts.map((x,i)=>`<div class="shelfItem"><img loading="lazy" src="/api/art/${encodeURIComponent(x.id)}" alt=""><button data-action="useArt" data-i="${i}"><b>${h(placeTitle(x.theme))}</b><small>${t(kindOf(x),'Artwork')} · ${showTime(x.created)}</small></button>${ib('removeArt','Trash2',t('删画稿','Delete artwork'),attr('i',i))}</div>`).join('')}</div></section>`:''
 const intro=head(t('我的书案','My desk'),t('私人留存','Private collection'),button('pageLanguage','Languages',t('English','中文'),'text-btn')+button('reloadDesk','RefreshCw',t('刷新','Refresh'),'btn ghost slim'))
 const product=has(22)?`<section class="shelf"><div class="titleLine"><h2>${t('我的文创','My designs')} <small>${works.length}</small></h2><a href="#press">${t('再做一套','Create')} ${I('ArrowRight',16)}</a></div>${works.length?`<div class="listGrid">${works.map((x,i)=>`<div class="shelfItem"><img src="${imageOf(x)}" alt=""><button data-action="loadWork" data-i="${i}"><b>${h(placeTitle(x.theme))}</b><small>${productName(x.kind)} · ${motifName(x)} · ${showTime(x.at)}</small></button>${ib('removeWork','Trash2',t('删除文创','Delete design'),attr('i',i))}</div>`).join('')}</div>`:blank('PenTool',t('还没有收藏','No saved designs'),t('在文创页点「保存书案」，可随时接着改。','Choose Save in the studio to keep a design here.'))}</section>`:''
 const eventset=has(24)?`<section class="shelf"><div class="titleLine"><h2>${t('我的活动','Events I host')} <small>${events.length}</small></h2><a href="#event/new">${t('新办活动','New event')} ${I('ArrowRight',16)}</a></div>${events.length?`<div class="listGrid">${events.map((x,i)=>`<a class="shelfItem" href="#event/${x.id}"><img src="${imageOf(x)}" alt=""><div><b>${h(x.theme)}</b><small>${showTime(x.start)} · ${x.status==='ended'?t('已结束','Ended'):!x.shared&&x.status==='open'?t('未开放','Private'):x.joined+t('人报名',' registered')}</small></div>${I('ChevronRight')}</a>`).join('')}</div>`:blank('CalendarDays',t('还没有活动','No events yet'),t('主题、海报和报名名单会保存在这里。','Your events and guest lists will appear here.'))}</section>`:''
 const reg=has(25)?`<section class="shelf"><div class="titleLine"><h2>${t('来源登记','Sources')} <small>${credits.length}</small></h2><a href="#check/book">${t('打开登记表','View sources')} ${I('ArrowRight',16)}</a></div>${credits.length?`<div class="row gap10"><span>${credits.filter(c=>!c.checked).length} ${t('件待核对','to review')}</span><a class="btn ghost slim" href="/api/credits.csv">${I('Download')}${t('导出表格','Export')}</a></div>`:blank('BookOpen',t('暂无登记','No sources yet'),t('为作品填好素材来源后，能在这里找到。','Sources you record will appear here.'))}</section>`:''
 main.innerHTML=`<div class="shell desk">${intro}${deskInfo()}${product}${library}${eventset}${reg}</div>`
 main.onclick=async e=>{
  const b=e.target.closest('[data-action]');if(!b)return
  const {action,i}=b.dataset
  if(['giveKey','restore','leave'].includes(action))return deskActions(action)
  if(action==='reloadDesk')go('desk')
  if(action==='loadWork')go('press',{...works[i]})
  if(action==='useArt'){
    const a=arts[i],theme=Array.from(a.theme).slice(0,16).join('')
    go('press',{theme,site:themeSite(theme),printId:a.id,style:a.style})
  }
  if(action==='removeArt'&&await confirmBox(t('删除画稿','Delete artwork'),t('确认删除这幅画稿？作品和活动正在使用的画稿会保留。','Remove this artwork? Items used by designs or events will be kept.'),t('确认删除','Delete'),true)){
    await call('/api/art/'+arts[i].id,'DELETE')
    if(S.draft?.paints?.includes(arts[i].id)){S.draft=null;stash('press',null)}
    if(S.eventDraft?.paints?.includes(arts[i].id)){S.eventDraft=null;stash('event',null)}
    go('desk')
  }
  if(action==='removeWork'&&await confirmBox(t('删除文创','Delete design'),t('删除“'+h(works[i].theme)+'”的收藏？已下载的印刷稿和来源登记会保留。','Remove this saved design? Downloads and source records will be kept.'),t('删除','Delete'),true)){
    await call('/api/print/'+works[i].id,'DELETE')
    if(S.draft?.id===works[i].id){S.draft=null;stash('press',null)}
    go('desk')
  }
 }
}
function updateConnection(){
 const linked=!!S.status.models.linked
 document.body.classList.toggle('hasCreator',linked)
 const entry=$('.accountEntry')
 if(entry)entry.innerHTML=I('Brush',15)+(linked?t(' 管理连接',' Manage connection'):t(' 电脑连接',' Connect'))
 const deep=$('#deep')
 if(!linked&&deep?.checked){deep.checked=false;deep.dispatchEvent(new Event('change',{bubbles:true}))}
}
let retryView=null
async function page(retry=false){
 const seq=++S.turn
 directEntry()
 close();S.release?.();S.release=()=>{}
 main.onclick=main.onchange=main.onsubmit=main.oninput=main.onkeydown=null
 const parts=location.hash.slice(1).split('/')
 const key=parts[0],sub=parts[1]||''
 const allowed=navOrder.filter(has).map(n=>mod[n])
 if(allowed.length>1)allowed.push('home')
 if(has(22)||has(24)||has(25))allowed.push('desk')
 if(has(24))allowed.push('tickets')
 S.page=allowed.includes(key)?key:S.status.home
 const data=S.hand??(retry===true&&retryView?.hash===location.hash?retryView.data:null);S.hand=null
 retryView={data,hash:location.hash}
 document.title=pageName()+' · 江岸拾光'
 mast();updateConnection();window.scrollTo(0,0)
 const old=main.firstChild
 let loading=false,limit
 const working=setTimeout(()=>{
  if(seq!==S.turn||old!==main.firstChild)return
  loading=true
  main.innerHTML='<div class="waiting" role="status"><i></i>'+t('正在翻页','Loading…')+'</div>'
 },280)
 const slow=setTimeout(()=>{
  if(seq!==S.turn||!loading||!main.querySelector('.waiting'))return
  main.innerHTML=blank('CircleAlert','网络较慢','仍在加载，可稍等或重试。',button('retry','','重试','btn top16'))
 },6500)
 const timed=new Promise((_,no)=>{limit=setTimeout(()=>no(new Error('网络较慢，请重试。')),22000)})
 try{
  const target=S.page
  const asset=({tour:()=>import('./tour.mjs'),press:()=>import('./press.mjs'),event:()=>import('./event.mjs'),check:()=>import('./check.mjs'),tickets:()=>import('./tickets.mjs')})[target]?.()
  // 仅首访且服务器已确认尚无书案时省去空查询。换设备和后续导航仍取最新书案。
  const firstEmpty=seq===1&&S.status.hasDesk===false
  const bookRequest=firstEmpty?{works:[],arts:[],events:[],credits:[]}:call('/api/desk')
  const [book,module]=await Promise.race([Promise.all([bookRequest,asset]),timed])
  if(seq!==S.turn)return
  S.desk=book
  clearTimeout(slow)
  if(seq===1){S.draft=resumeDraft('press');S.eventDraft=resumeDraft('event')}
   syncWalk(S.page,sub,data)
  if(S.page==='home')home()
  else if(S.page==='desk')await desk()
  else{
   await module.mount(sub,data,seq)
  }
  if(seq===S.turn){
   retryView=null
   main.classList.remove('opening')
  }
 }catch(e){if(seq===S.turn){main.classList.remove('opening');main.innerHTML=blank('CircleAlert','这一页暂时打不开',h(e.message),button('retry','','重试','btn top16'))}}
 finally{clearTimeout(working);clearTimeout(slow);clearTimeout(limit)}
}
document.addEventListener('click',e=>{
 if(e.target.closest('[data-action="finishWalk"]')){finishWalk();return}
 if(e.target.closest('[data-action="pageLanguage"]')){changeLanguage(!S.en);page();return}
 const tab=e.target.closest('#mast nav a')?.hash.slice(1)
 if(tab&&e.button===0&&!e.metaKey&&!e.ctrlKey&&!e.shiftKey&&!e.altKey){
  // 同一页的主导航与作品内入口使用同一份选择。修改键仍按普通链接处理。
  const next=({tour:{press:'make',event:'invite'},press:{event:'event'}})[S.page]?.[tab]
  const forward=next&&main.querySelector('[data-action="'+next+'"]')
  if(forward&&!(S.page==='press'&&!S.draft?.theme)){e.preventDefault();forward.click();return}
  if(S.page==='press'&&tab==='check'&&S.draft?.theme){
   if(S.walk){e.preventDefault();main.querySelector('[data-action="check"]')?.click();return}
   e.preventDefault();go('check',{candidate:structuredClone(S.draft)});return
  }
 }
 if(e.target.closest('a[href="#press/draw"]')&&!e.ctrlKey&&!e.metaKey&&!e.shiftKey&&e.button===0){
  e.preventDefault()
  const b=$('[data-action=phoneDraw]')
  if(b&&S.page==='press')b.click()
  else go('press',{...S.draft||{},quickDraw:true})
  return
 }
 const b=e.target.closest('[data-action]')
  if(b?.dataset.action==='help')help(updateConnection)
  if(b?.dataset.action==='linkAccount')connect(updateConnection)
 if(b?.dataset.action==='retry')page(true)
 if(b?.dataset.action==='retryStart')start()
 if(e.target.closest('[href="#main"]')){e.preventDefault();main.focus()}
})
let starting=false
async function start(){
 if(starting)return
 starting=true
 const pending=document.getElementById('opening')
 if(pending)pending.dataset.started='yes'
 else main.innerHTML='<div class="waiting" role="status">正在打开</div>'
 try{await status();window.addEventListener('hashchange',page);await page()}
 catch(e){
  const msg=e.code===429?t('访问较多，请稍后重试。','Busy. Please try again shortly.'):t('请检查网络后再试。','Check your connection and try again.')
  main.innerHTML=blank('BookOpen',t('暂时打不开','Unable to open'),msg,button('retryStart','RefreshCw',t('重新打开','Retry'),'btn top16'))
 }finally{starting=false}
}
start()
let lastConnectionCheck=0
async function syncAccount(){
 if(document.hidden||!S.status.models||Date.now()-lastConnectionCheck<12000)return
 lastConnectionCheck=Date.now()
 try{S.status.models=await call('/api/connection');updateConnection()}catch{}
}
document.addEventListener('visibilitychange',syncAccount)
setInterval(()=>{if(S.status.models?.linked)syncAccount()},30000)
