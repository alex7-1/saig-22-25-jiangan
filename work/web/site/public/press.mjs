import {$,$$,h,I,cnNum,toast,call,post,modal,close,confirmBox,busy,mark,button,ib,attr,css,download} from './shared.mjs'
import {S,has,main,go,chips,siteNames,themeSite,labels,refresh,status} from './state.mjs'
import {pickAlbum} from './album-picker.mjs'
import {drawOnPhone,recoverDrawing,drawButtons} from './drawing.mjs'
import {kindOf,printLine} from './prints.mjs'
import {imageOf,gallery,themeKeys,seriesOf,tones,albums,available} from './collections.mjs'
import {selectedName} from './open-draw.mjs'
import {resumeDraft} from './drafts.mjs'
import {t as tr,changeLanguage,product,placeTitle,placeName,albumName,pattern} from './language.mjs'
import {walkBar,keepPiece,prepareNext} from './walk.mjs'
const itemName=k=>k==='back'?tr('明信片背面','Postcard back'):product(k)
const patternName=(c,i=c.style)=>S.en?pattern(c,i):selectedName(c,i)
const saveLabel=c=>c.id?tr('保存修改','Update'):tr('保存书案','Save')
const flipLabel=reverse=>reverse?tr('看正面','Front'):tr('看背面','Back')
css('/press.css')
css('/atelier.css')
const sizes={card:[148,105],back:[148,105],bag:[180,220],magnet:[60,60]}
const options={card:['明信片','Mail'],bag:['帆布袋','ShoppingBag'],magnet:['冰箱贴','Magnet'],back:['明信片背面','Mail']}
const kinds=['card','bag','magnet']
const fit=(k,c)=>{const [w,h]=sizes[k];return `--w:${w};--h:${h};--b:${c.bleed};--ratio:${w/h};--px:${100*c.bleed/w}%;--py:${100*c.bleed/h}%;--tw:${100+200*c.bleed/w}%;--th:${100+200*c.bleed/h}%`}
const rmm=n=>Math.round(n*300/25.4)
const spec=(k,b)=>{const [w,h]=sizes[k],u=w+2*b,v=h+2*b;return {trim:w+' × '+h,full:u+' × '+v,pixels:rmm(u)+' × '+rmm(v)}}
const initial=()=>({theme:S.site?.name||'巴公房子',site:S.site?.id||'bagong',style:S.site?.style||0,kind:'card',bleed:3,printId:'',motto:'',edition:0,series:'auto',paints:['','','']})
const plain=(c,k)=>`<span class="surface" style="${fit(k,c)}"><img alt="${itemName(k)}${tr("预览"," preview")}" data-use="${k}" draggable="false"></span>`
const display=(c,k)=>`<span class="workpiece ${k}">${k==='bag'?'<i class="handle"></i><i class="weft"></i>':''}${plain(c,k)}</span>`
const overlay=()=>`<div class="row gap10 flexible"><span class="trimKey"></span><small>${tr("裁切位置","Trim")}</small><span class="bleedKey"></span><small>${tr("出血范围","Bleed")}</small></div>`
export async function mount(sub,data,seq){
 const [picked,number]=String(sub||'').split('.')
 const preset=available.find(k=>albums[k][2]===picked)
 const choice=preset?{theme:albums[preset][0],site:picked,style:/^[012]$/.test(number)?+number:0}:null
 const resume=!data&&!S.walk?recoverDrawing():null
 const quick=data?.quickDraw===true
 const restored=data||resume?.cfg||choice||S.draft||(!S.walk&&resumeDraft('press'))
 let cfg={...initial(),...restored}
 delete cfg.quickDraw
 cfg.paints=Array.from({length:3},(_,i)=>cfg.paints?.[i]||'')
 if(cfg.printId)cfg.paints[cfg.style]=cfg.printId
 if(cfg.id&&!S.desk.works?.some(w=>w.id===cfg.id&&w.at===cfg.at)){delete cfg.id;delete cfg.at}
 let back=cfg.kind==='card'&&!!cfg.reverse,job=0,pending=null,changed=!cfg.id||!!cfg.edited,urls={},current=null,disposed=false,rendered='',paintBusy=false
 delete cfg.reverse;delete cfg.edited
 const side=()=>cfg.kind==='card'&&back?'back':cfg.kind
 const fileName=()=>cfg.theme+' · '+selectedName(cfg)+' · '+options[side()][0]
 const working=()=>{
  cfg.printId=cfg.paints[cfg.style]||''
  S.draft=structuredClone({...cfg,reverse:back,edited:changed})
  keepPiece(S.draft)
  return cfg
 }
 const activeCfg=()=>({...working(),kind:side()})
 const valid=()=>{
  const t=$('#theme'),m=$('#motto')
  if(!t.value.trim()){t.setCustomValidity(tr('请输入主题。','Enter a title.'));t.reportValidity();return false}
  if(!t.reportValidity()||!m.reportValidity())return false
  return true
 }
 const previewReady=()=>rendered===key()&&!!urls[side()]
 const key=()=>JSON.stringify([cfg.theme,cfg.site,cfg.bleed,cfg.style,cfg.motto,cfg.edition,cfg.printId,cfg.series])
 const thumb=k=>`<button type="button" class="kindButton" data-action="kind" data-kind="${k}" aria-pressed="${cfg.kind===k}">${I({card:'Letter',bag:'Tote',magnet:'Tile'}[k])}${itemName(k)}</button>`
 function ui(){
  working()
  if(S.walk||S.en)prepareNext('check','walk-check')
  main.innerHTML=`<div class="shell press ${S.en?'pressEnglish':''}">
    <div class="pressHead">
    ${walkBar(1,button('check','ScanLine',tr('查这张','Check it'),'btn slim walkNext'))}
    <div class="pressTrail ${!S.site&&!S.en?'trailBelow':''}">
     ${S.site||S.en||S.walk?'<a class="text-btn" data-action="backTour" href="#tour/'+(S.site?.id||albums[seriesOf(cfg)][2])+'">'+I('ArrowLeft',16)+tr('回到讲解','Back to tour')+'</a>':''}
     <span id="pressPlace"></span>
     ${button('studioLanguage','Languages',tr('English','中文'),'text-btn')}
    </div>
    </div>
    <div class="studioTop">
     <a class="studioBrand" href="#home" aria-label="${tr('江岸拾光首页','Home')}">江岸拾光</a>
     <h1>${tr('做文创','Studio')}</h1>
     <div class="themeEntry">
      <input id="theme" type="text" aria-label="${tr('文创主题','Printed title')}" autocomplete="off" placeholder="${tr('输入主题','Title')}" required maxlength="16" value="${h(cfg.theme)}">
      ${ib('choose-site','ChevronDown',tr('选老街','Choose a place'))}
     </div>
     <div class="studioDraw">${drawButtons()}</div>
    </div>
    <div class="pressLayout">
     <div class="pressBody">
      <div class="kindShelf" id="kindShelf" role="group" aria-label="${tr('选择文创商品','Choose a product')}">${kinds.map(thumb).join('')}</div>
      <section class="panel case" aria-label="${tr('文创成品预览','Product preview')}">
       <div id="showcase"></div>
       <div class="stageLegend"><span id="sizeNote"></span><span class="artmark">${tr('插画由AI生成','AI illustration')}</span></div>
       <div id="pressStatus" role="status" hidden></div>
      </section>
     </div>
     <div class="toolsPad">
      <section class="choosePattern" aria-label="${tr('选择画稿','Choose artwork')}">
       <div class="sectionHead">
        <button data-action="switch-set" aria-label="${tr('选画册','Albums')}"><span id="albumTitle"></span>${I('ChevronDown',14)}</button>
        <span id="activePatternLabel"></span>
       </div>
       <div class="patternGrid" id="patternGrid"></div>
      </section>
      <div class="toolStrip">
       <details id="moreDesign" ${innerWidth>800?'open':''}>
        <summary class="toolBtn">${I('Nib',18)}${tr('调题款','Caption')}</summary>
        <div class="inscriptionDrawer">
       <label class="field"><span>${tr('短句','Caption')}<i>${tr('可选 · 14 字内','Optional · 14 characters')}</i></span><input id="motto" type="text" maxlength="14" value="${h(cfg.motto)}" autocomplete="off"></label>
       <div class="field"><span>${tr('题款','Imprint')}</span>${chips(tr(['江岸拾光','汉口风物','老街手记'],['Jiang’an','Hankou','Old streets']).map((x,i)=>[i,x]),cfg.edition,'edition')}</div>
       <div class="field bottom"><span>${tr('每边出血','Bleed per side')}${button('explain','CircleHelp',tr('印前说明','Print guide'),'text-btn')}</span>${chips([2,3,4,5].map(x=>[x,x+tr(' 毫米',' mm')]),cfg.bleed,'bleed')}</div>
       ${button('finishType','',tr('完成','Done'),'finishType')}
        </div>
       </details>
       <div class="proofTools">
        ${button('flip','FlipLeaf',flipLabel(false),'toolBtn')}
        ${button('inspectSize','Measure',tr('尺寸','Size'),'toolBtn')}
       </div>
      </div>
      <div class="primaryActions">
       ${button('save',changed?'SealPress':'SealDone',changed?saveLabel(cfg):tr('已收藏','Saved'),'savePiece')}
       ${button('formats','PaperDown',tr('下载文件','Download'),'getPiece')}
      </div>
      <div class="fileBar">
       ${button('copy','CopyPlus',tr('另存一份','Save copy'),'text-btn',cfg.id?'':'hidden')}
       ${button('history','FolderOpen',tr('我的画稿','My art'),'text-btn')}
       ${has(25)&&!S.walk?button('check','Proof',tr('查这张','Check'),'text-btn'):''}
       ${has(24)?button('event','CalendarPlus',tr('用图办活动','Plan event'),'text-btn'):''}
      </div>
      <div class="extras">
       <div class="row between flexible"><small id="seriesName"></small><div class="row gap10">${button('original','',tr('用原款','Original'),'text-btn','hidden')+button('paint','Brush',tr('电脑绘图','New art'),'text-btn creatorOnly')}${button('switch-set','Replace',tr('选画册','Albums'),'text-btn')}</div></div>
       <div class="row flexible exampleThemes">${['巴公房子','黎黄陂路','古德寺','大智门火车站'].map(x=>button('preset','',placeTitle(x),'text-btn',attr('name',x))).join('')}</div>
       <div class="row between">${button('pdf','PrintRoll',tr('下载印刷稿','Print PDF'),'text-btn')}${button('zip','Package',tr('下载九款','All 9 designs'),'text-btn')}</div>
      </div>
     </div>
    </div>
    <div class="pressFine"><span>${I('Info',15)} ${tr('画面为效果示意。出稿按净尺寸另加四边出血。','Preview only. Print files include bleed on all four sides.')}</span></div>
    <div class="studioAccount"></div>
   </div>`
   const drawer=$('#moreDesign')
   drawer.ontoggle=()=>{
    if(drawer.open&&innerWidth<=800&&drawer.contains(document.activeElement))drawer.scrollIntoView({block:'nearest'})
   }
   dockAccount()
   patterns();stage();refreshProof()
 }
 function dockAccount(){
   const account=$('.mastEnd'),target=innerWidth>800?$('.mastInner'):$('.studioAccount')
   if(account&&target&&account.parentElement!==target)target.append(account)
 }
 function patterns(){
  const focused=document.activeElement?.closest('#patternGrid [data-i]')?.dataset.i
  $('#patternGrid').innerHTML=[0,1,2].map(i=>`<button data-action="pattern" class="pattern" aria-pressed="${cfg.style===i}" data-i="${i}">
    <span><img src="${imageOf(cfg,i)}" alt=""></span><b>${h(patternName(cfg,i))}</b></button>`).join('')
  if(focused!==undefined)$('#patternGrid [data-i="'+focused+'"]')?.focus({preventScroll:true})
  const book=albums[seriesOf(cfg)]
  $('#albumTitle').textContent=tr(book[0]+' · 三幅画稿',albumName(seriesOf(cfg))+' · 3 designs')
  $('#pressPlace').textContent=S.en?placeName(book[2]):''
  $('#activePatternLabel').textContent=patternName(cfg)
  $('#seriesName').textContent=S.en?(cfg.printId?'Custom art':albumName(seriesOf(cfg)))+' · '+['Woodcut','Landscape','Botanical'][cfg.style]:(cfg.printId?kindOf(S.desk.arts?.find(a=>a.id===cfg.printId)):albums[seriesOf(cfg)][1])+' · '+tones[cfg.style]
  $('[data-action=original]').hidden=!cfg.printId
  $('#motto').placeholder=S.en?'Keep original text':printLine(S.desk.arts?.find(a=>a.id===cfg.printId),cfg.style,gallery[themeKeys(cfg)[cfg.style]][2])
  $$('.exampleThemes button').forEach(el=>el.classList.toggle('selected',el.dataset.name===cfg.theme))
 }
 function stage(){
  const k=side(),[w,height]=sizes[k]
  const b=$('[data-action=flip]')
  b.hidden=cfg.kind!=='card';b.innerHTML=I('FlipLeaf',18)+flipLabel(back)
  $('#showcase').innerHTML=`<span class="measurement">${w} mm</span><button class="actual" data-action="inspectSize" aria-label="${tr('放大预览','Zoom')} · ${itemName(k)}">${display(cfg,k)}</button><span class="measurement">${height} mm</span>`
  $('#sizeNote').textContent=(k==='bag'?tr('印花尺寸 ','Print '):tr('成品尺寸 ','Trim '))+w+'×'+height+' mm · 300 DPI'
  $$('#kindShelf button').forEach(n=>n.setAttribute('aria-pressed',String(n.dataset.kind===cfg.kind)))
  apply()
 }
 function apply(){
   const fresh=rendered===key()
   $$('img[data-use]',main).forEach(n=>{
    const url=fresh&&urls[n.dataset.use]
    if(url&&n.getAttribute('src')!==url)n.src=url
   })
 }
 function message(msg='',bad=false,again=false){
   if(disposed)return
   const v=$('#pressStatus')
   v.hidden=!msg;v.classList.toggle('bad',bad)
   v.innerHTML=(bad?I('CircleAlert',18):'<i class="spin"></i>')+h(msg)+(again?button('retryProof','',tr('重试','Retry'),'proofRetry'):'')
   $('.case').classList.toggle('refreshing',!!msg&&!bad)
 }
 function revoke(items){Object.values(items).forEach(x=>URL.revokeObjectURL(x))}
 function refreshProof(){
   clearTimeout(pending)
   const frozen=structuredClone(working()),stamp=key()
   if(!cfg.theme.trim()){current?.abort();current=null;message(tr('请输入主题。','Enter a title.'),true);return}
   if(current&&stamp===rendered){current.show();return}
   current?.abort()
   const n=++job,control=new AbortController(),tasks=new Map()
   const validJob=()=>!disposed&&job===n&&!control.signal.aborted&&key()===stamp
   revoke(urls);urls={};rendered=stamp
   async function fetchOne(kind){
    for(let i=0;i<2&&validJob();i++){
     const one=new AbortController(),stop=()=>one.abort()
     control.signal.addEventListener('abort',stop,{once:true})
     const timeout=setTimeout(stop,i?28000:16000)
     try{
      const data=await post('/api/print/preview',{...frozen,kind},{signal:one.signal})
      if(!validJob())return
      if(!data.blob?.size||!data.blob.type.startsWith('image/'))throw Error()
      const url=URL.createObjectURL(data.blob)
      const img=new Image()
      img.src=url
      try{await img.decode()}catch(e){URL.revokeObjectURL(url);throw e}
      if(!validJob()){URL.revokeObjectURL(url);return}
      urls[kind]=url;apply()
      if(kind===side())message()
      return url
     }catch(e){
      if(!validJob())return
      if(e.code>=400&&e.code<500&&e.code!==429){
       if(kind===side())message(tr(e.message,'Check the title and caption, then try again.'),true)
       return
      }
      if(kind===side())i?message(tr('预览未加载','Cannot load preview'),true,true):message(tr('正在重试','Retrying…'))
      if(!i)await new Promise(r=>setTimeout(r,650))
     }finally{
      clearTimeout(timeout);control.signal.removeEventListener('abort',stop)
     }
    }
   }
   function load(kind){
    if(!validJob()||urls[kind])return Promise.resolve(validJob()?urls[kind]:null)
    if(!tasks.has(kind))tasks.set(kind,fetchOne(kind).finally(()=>tasks.delete(kind)))
    return tasks.get(kind)
   }
   let warming=false
   async function show(){
    const kind=side()
    message(urls[kind]?'':tr('正在排版','Preparing preview…'))
    const result=await load(kind)
    if(!result||!validJob()||warming)return
    warming=true
    for(const k of ['back',...kinds]){
     if(!validJob())return
     if(k!==kind)await load(k)
    }
   }
   current={load,show,abort:()=>control.abort()}
   show()
 }
 function setChanged(){
   changed=true;working()
   const b=$('[data-action=save]')
   if(b&&!b.disabled)b.innerHTML=I('SealPress')+saveLabel(cfg)
   $('[data-action=copy]').hidden=!cfg.id
 }
 function update(wait=0){
  setChanged();patterns();stage();clearTimeout(pending)
  if(wait){message(tr('正在排版','Preparing preview…'));pending=setTimeout(refreshProof,wait)}
  else refreshProof()
 }
 function theme(t,wait=0){
  const next=themeSite(t)
  if(cfg.theme===t&&(wait||cfg.site===next))return
  // 手输题名时不撤换已有的自选画稿。明确选另一处老街时再切换画册。
  if(wait&&(cfg.paints.some(Boolean)||cfg.series!=='auto'||next==='custom'&&cfg.site!=='custom')){
   cfg.theme=t;update(wait);return
  }
  cfg.theme=t;cfg.site=next;cfg.series='auto'
  if(cfg.paints.some(Boolean)){cfg.paints=['','',''];toast(tr('主题已更换，旧图仍在“我的画稿”。','Previous artwork is in My art.'))}
  update(wait)
 }
 function choose(t){
  $('#theme').value=t;$('#theme').setCustomValidity('');theme(t);close()
 }
 function proof(){
   if(!valid())return
   if(!previewReady())return toast(tr('请等排版完成，或检查题字。','Wait for the preview or check the caption.'),true)
   let k=side()
   const show=()=>{
    const [w,h]=sizes[k],b=cfg.bleed,p=spec(k,b)
    const d=modal(tr('印刷稿 · ','Print preview · ')+itemName(k),`<div class="proofSheet"><figure style="--aw:${w+b*2};--ah:${h+b*2}"><img src="${urls[k]}" alt="${itemName(k)}${tr(' · 含出血',' with bleed')}"><i style="inset:${b*100/(h+b*2)}% ${b*100/(w+b*2)}%"></i></figure></div>
     <div class="row between flexible top16">${overlay()}<label class="consent"><input type="checkbox" checked id="cut">${tr('显示裁线','Show trim line')}</label></div>
     <div class="specGrid top16"><span>${tr('成品尺寸','Trim')}<b>${p.trim}${tr(' 毫米',' mm')}</b></span><span>${tr('含出血','With bleed')}<b>${p.full}${tr(' 毫米',' mm')}</b></span><span>${tr('图像尺寸','Image')}<b>${p.pixels}${tr(' 像素',' px')}</b></span></div>
     <div class="row gap10 top20 between flexible"><small class="muted">${tr('每英寸 300 像素 · 每边出血 '+b+' 毫米','300 dpi · '+b+' mm bleed per side')}</small><div class="row">${cfg.kind==='card'?button('reverse','RotateCw',flipLabel(k==='back'),'btn ghost slim'):''}${button('printnow','PrintRoll',tr('下载印刷稿','Print PDF'),'btn slim')}</div></div>`,'wide-dialog pressProof')
    $('#cut',d).onchange=e=>{$('.proofSheet i',d).hidden=!e.target.checked}
    const r=$('[data-action=reverse]',d)
    if(r)r.onclick=()=>busy(r,tr('排版中','Loading'),async()=>{
      const next=k==='back'?'card':'back',batch=current
      const u=await batch.load(next)
      if(disposed||batch!==current||!d.open||!r.isConnected)return
      if(!u)return toast(tr('预览未加载，请再试一次。','Preview unavailable. Try again.'),true)
      k=next;show()
    })
    $('[data-action=printnow]',d).onclick=e=>out('pdf',e.currentTarget)
   }
   show()
 }
 async function out(format,b){
  if(!valid())return
  const opts={...working(),kind:format==='png'?side():cfg.kind,format:format==='check'?'png':format}
  const original=format==='check'?structuredClone(S.draft):null
  if(format==='check'&&(S.walk||S.en)){
   go('check',{original,source:'press',direct:true})
   return
  }
  if(format==='check')opts.kind=side()
  await busy(b,format==='zip'?tr('正在打包','Packing…'):format==='check'?tr('正在取图','Preparing…'):tr('正在出稿','Preparing…'),async()=>{
   const progress=(loaded,total)=>{
    if(!b.isConnected||loaded<262144)return
    const amount=total?Math.min(99,Math.floor(loaded*100/total))+'%':(loaded/1048576).toFixed(1)+tr(' 兆',' MB')
    const text=tr('下载 ','Download ')+amount
    if(b.textContent!==text)b.textContent=text
   }
   const r=await post('/api/print/output',opts,{progress})
   if(format==='check'){
    if(!disposed){
     if(JSON.stringify(S.draft)!==JSON.stringify(original))return toast(tr('作品已改变，请查新图。','Your design changed. Check it again.'),true)
     go('check',{blob:r.blob,file:r.file,source:'press',original})
    }
    return
   }
   download(r)
   toast(format==='zip'?tr('九款、图片和来源表已打包。','The package includes nine designs, images and sources.'):tr('已交给浏览器下载。','Check your browser downloads.'))
  })
 }
 function formats(){
  const list=S.en?[
   ['pdf','PrintRoll','Print PDF',cfg.kind==='card'?'Front and back, including bleed':'At print size, including bleed'],
   ['png','ImageDown','Image · PNG',itemName(side())+' with original AI label'],
   ['pattern','Palette','Artwork only','A single motif for your sample'],
   ['source','FileSpreadsheet','Sources','Dimensions, credits and usage notes'],
   ['zip','Package','All 9 designs','Three motifs, print files, images and credits']
  ]:[
   ['pdf','PrintRoll','印刷稿',cfg.kind==='card'?'明信片正反两页，含出血':'按成品尺寸排版，含出血'],
   ['png','ImageDown','图片稿',options[side()][0]+'，保留文件标识'],
   ['pattern','Palette','单张图案','独立图案，供选样'],
   ['source','FileSpreadsheet','来源表','这一件的尺寸、出处和使用说明'],
   ['zip','Package','整套九款','三套图案、九份印刷稿、图片稿和总表']]
  const d=modal(tr('选择文件','Download'),`<div class="download-list">${list.map(([f,ic,t,n])=>`<button data-format="${f}">${I(ic,22)}<span><b>${t}</b><small>${n}</small></span>${I('Download',18)}</button>`).join('')}</div>`,'small-dialog')
  $$('[data-format]',d).forEach(b=>b.onclick=()=>out(b.dataset.format,b))
 }
 async function collect(b,create){
  if(!valid())return
  let ok=false
  const before=key()+cfg.kind
  await busy(b,tr('保存中','Saving…'),async()=>{
   const r=await post('/api/print/save',{...working(),id:create?undefined:cfg.id})
   if(disposed)return
   if(key()+cfg.kind===before){
     cfg.id=r.id;cfg.at=r.at;changed=false;ok=true;working()
   }
   toast(create?tr('已另存一份','Saved a copy'):tr('已收进书案','Saved to My desk'),false,1650)
  })
  if(ok){
   $('[data-action=save]').innerHTML=I('SealDone')+tr('已收藏','Saved')
   $('[data-action=copy]').hidden=false
  }
 }
 async function savedArt(){
   await refresh()
   if(disposed)return
   const arts=S.desk.arts||[],works=S.desk.works||[]
   const d=modal(tr('我的画稿','My art'),`<div class="savedLayers">${works.length?`<h3>${tr('已收藏','Saved designs')}</h3><div class="savedMotifs">${works.map((x,i)=>`<button data-old="${i}"><img src="${imageOf(x)}" alt=""><b>${h(placeTitle(x.theme))}</b><small>${h(itemName(x.kind))} · ${h(patternName(x))}</small></button>`).join('')}</div>`:''}
   ${arts.length?`<h3>${tr('我的插画','My illustrations')}</h3><div class="savedMotifs">${arts.map((x,i)=>`<button data-paint="${i}"><img src="/api/art/${x.id}" alt=""><b>${h(placeTitle(x.theme))}</b><small>${tr(kindOf(x),'Custom artwork')}</small></button>`).join('')}</div>`:''}
   <h3>${tr('江岸画笺','Hankou collection')}</h3><button data-choose-album class="btn ghost">${I('BookOpen')}${tr('浏览全部画笺','Browse all artwork')}</button></div>`)
   $$('[data-old]',d).forEach(b=>b.onclick=()=>go('press',{...works[b.dataset.old]}))
   $$('[data-paint]',d).forEach(b=>b.onclick=()=>{
     const x=arts[b.dataset.paint];cfg.paints[x.style]=x.id;cfg.style=x.style;update();close()
   })
   $('[data-choose-album]',d).onclick=()=>{close();pickAlbum(cfg,(album,i)=>{
     cfg.series=album;cfg.style=i;cfg.paints[i]='';update()
   },true)}
 }
 function handDraw(memo=null,instant=false){
   if(!valid())return
   drawOnPhone(working(),{resume:memo,instant,snapshot:()=>working(),apply:item=>{
    if(disposed)return
    if(item.theme!==cfg.theme){
     cfg.theme=item.theme;cfg.site=themeSite(item.theme);cfg.series='auto'
     cfg.paints=['','',''];delete cfg.id
     $('#theme').value=item.theme;$('#theme').setCustomValidity('')
    }
    back=false
    cfg.style=item.style;cfg.paints[item.style]=item.id
    update()
    if(innerWidth<=800)$('.case').scrollIntoView({block:'center',behavior:'smooth'})
   }})
 }
 async function paint(b){
  if(paintBusy||!valid())return
  const d=modal('另绘新图',`<div class="prose"><p>主题　<b>${h(cfg.theme)}</b></p><p>将公开主题、风格和创作意向交给已连接的 ChatGPT 绘图。请确认题材可以公开，不涉及肖像、他人作品或个人信息。</p></div>
   <label class="field top16"><span>创作意向<i>可选</i></span><textarea id="artBrief" maxlength="1600" placeholder="如 画老式单车停在梧桐树下，画面清爽，留出秋风的感觉"></textarea></label>
   <div class="row end gap10 flexible top24">${button('draw1','Brush','绘这一幅','btn ghost')}${button('draw3','Palette','三幅全绘','btn red')}</div>`,'small-dialog')
  const goDraw=async(all)=>{
   const brief=$('#artBrief',d).value.trim()
   close();paintBusy=true
   await busy(b,'绘制中',async()=>{
     const task=structuredClone(working())
     const choices=all?[0,1,2]:[task.style]
     let finished=0
     // 一个电脑连接同时只能处理一项。离开或换题后不再启动下一幅。
     const same=()=>!disposed&&cfg.theme===task.theme&&cfg.series===task.series&&cfg.site===task.site
     let err
     for(const style of choices){
       if(!same())break
       b.innerHTML='<i class="spin"></i> 绘制中 '+(finished+1)+' / '+choices.length
       let item
       try{item=await post('/api/paint',{theme:task.theme,site:task.site,style,brief,confirm:true})}
       catch(e){err=e;break}
       finished++
       if(same()&&cfg.paints[style]===task.paints[style]){cfg.paints[style]=item.id;update()}
     }
     if(finished)toast(finished+' 幅已收进“我的画稿”。')
     if(err)toast(err.message+' 可继续用已有画稿。',true,7000)
     await status()
   })
   paintBusy=false
  }
  $('[data-action=draw1]',d).onclick=()=>goDraw(false)
  $('[data-action=draw3]',d).onclick=()=>goDraw(true)
 }
 function explain(){
  if(S.en)return modal('Print guide',`<div class="prose"><p>Allow ${cfg.bleed} mm on each edge for trimming. All dimensions below are width × height in millimetres.</p>
   <div class="pressSpecs">${kinds.map(k=>`<div><b>${itemName(k)}</b><span>Trim ${spec(k,cfg.bleed).trim}</span><span>Bleed ${spec(k,cfg.bleed).full}</span></div>`).join('')}</div>
   <p>Check how the two postcard pages flip. Centre the tote print on a 350 × 400 mm bag. Cut the magnet square.</p>
   <p>Print the PDF at full size and 300 dpi. Keep AI labels intact. Ask the printer to check colour, materials and cutting before a sample run.</p>
   <p>The artwork is an interpretation. Make sure you have permission to use your own text.</p></div>`)
  modal('印前说明',`<div class="prose"><p>每边多印 ${cfg.bleed} 毫米，裁切时可避免露出白边。下列尺寸为宽 × 高，单位是毫米。</p>
   <div class="pressSpecs">${kinds.map(k=>`<div><b>${options[k][0]}</b><span>净 ${spec(k,cfg.bleed).trim}</span><span>含出血 ${spec(k,cfg.bleed).full}</span></div>`).join('')}</div>
   <p>明信片正反两页，请先核对翻面方向。帆布袋为正面印花片，按 350 × 400 毫米袋身居中放置。冰箱贴按直角方形裁。</p>
   <p>交印厂用“印刷稿”，按原尺寸输出，每英寸 300 像素。保留画面标识。先让印厂核对材料、拼版、颜色和刀模，再做首件样品。</p><p>图案为艺术创作，不作建筑复原图。使用自填文字前请确认有权使用。</p></div>`)
 }
 let wide=innerWidth>800
 const updateWide=()=>{
   if(wide===(innerWidth>800))return
   wide=innerWidth>800;dockAccount()
   const detail=$('#moreDesign')
   if(detail&&!detail.contains(document.activeElement))detail.open=wide
   else if(detail&&wide)detail.open=true
 }
 window.addEventListener('resize',updateWide)
 main.onclick=async e=>{
  const b=e.target.closest('[data-action],[data-choice]');if(!b)return
  const {action,kind,i,choice}=b.dataset
  if(choice!==undefined){
   const group=b.closest('[data-set]')
   cfg[group.dataset.set]=+choice
   $$('button',group).forEach(n=>n.setAttribute('aria-pressed',String(n===b)))
   update();return
  }
  switch(action){
    case 'studioLanguage':{
     const open=$('#moreDesign').open
     working()
     const old=$('.studioAccount .mastEnd')
     if(old)old.remove()
     changeLanguage(!S.en)
     ui();$('#moreDesign').open=open
     break
    }
    case 'choose-site':{
     const d=modal(tr('选老街','Choose a place'),`<div class="locationGrid">${siteNames.map((x,j)=>`<button class="locationRow" data-area="${j}"><span>${String(j+1).padStart(2,'0')}</span>${h(placeTitle(x))}${I('ChevronRight',16)}</button>`).join('')}</div>`)
     $$('[data-area]',d).forEach(n=>n.onclick=()=>choose(siteNames[n.dataset.area]));break
    }
    case 'finishType':{
     if(!valid())return
     $('#moreDesign').open=false
     $('#moreDesign summary').focus({preventScroll:true})
     requestAnimationFrame(()=>{if(!disposed)$('#showcase').scrollIntoView({block:'center'})})
     break
    }
    case 'preset':choose(b.dataset.name);break
    case 'pattern':cfg.style=+i;back=false;update();break
    case 'kind':cfg.kind=kind;back=false;stage();setChanged();refreshProof();break
    case 'flip':back=!back;working();stage();refreshProof();break
    case 'retryProof':refreshProof();break
    case 'save':if(!changed&&cfg.id)go('desk');else await collect(b,false);break
    case 'copy':await collect(b,true);break
    case 'switch-set':pickAlbum(cfg,k=>{cfg.series=k;cfg.paints=['','',''];update()});break
    case 'inspectSize':proof();break
    case 'formats':if(valid())formats();break
    case 'explain':explain();break
    case 'history':await savedArt();break
    case 'phoneDraw':handDraw(null,true);break
    case 'phoneOptions':handDraw();break
    case 'original':cfg.paints[cfg.style]='';back=false;update();break
    case 'paint':await paint(b);break
    case 'event':if(valid()){
     const {theme,site,style,printId,paints}=working(),series=seriesOf(cfg)
     go('event/new',{theme,site,style,printId,series,paints:[...paints],format:'art',from:'press/'+site+'/'+theme,motif:[series,style,printId].join('/')})
    }break
    case 'pdf':case 'zip':case 'check':await out(action,b);break
  }
 }
 main.oninput=e=>{
  const el=e.target
  if(e.isComposing)return
  if(el.id==='theme'){el.setCustomValidity('');theme(el.value.trim(),370)}
  if(el.id==='motto'){cfg.motto=el.value.trim();update(370)}
 }
 main.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing&&['theme','motto'].includes(e.target.id)){e.preventDefault();if(valid()){clearTimeout(pending);refreshProof();e.target.blur()}}}
 S.release=()=>{disposed=true;window.removeEventListener('resize',updateWide);clearTimeout(pending);job++;current?.abort();revoke(urls)}
 ui()
 if(sub==='draw'||resume||data?.openDrawing||quick){
  delete cfg.openDrawing
  if(sub==='draw'&&!resume)history.replaceState(null,'','#press')
  handDraw(resume,quick)
 }
}
