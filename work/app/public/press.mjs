import {$,$$,h,I,cnNum,toast,call,post,modal,close,confirmBox,busy,mark,button,ib,attr,css,download} from './shared.mjs'
import {S,has,main,go,head,chips,siteNames,siteKeys,themeSite,swatches,labels,refresh,status} from './state.mjs'
import {pickAlbum} from './album-picker.mjs'
import {imageOf,selectedName,gallery,themeKeys,seriesOf,tones,albums,available} from './collections.mjs'
css('/press.css')
const sizes={card:[148,105],back:[148,105],bag:[180,220],magnet:[60,60]}
const options={card:['明信片','Mail'],bag:['帆布袋','ShoppingBag'],magnet:['冰箱贴','Magnet'],back:['明信片背面','Mail']}
const kinds=['card','bag','magnet']
const fit=(k,c)=>{const [w,h]=sizes[k];return `--w:${w};--h:${h};--b:${c.bleed};--ratio:${w/h};--px:${100*c.bleed/w}%;--py:${100*c.bleed/h}%;--tw:${100+200*c.bleed/w}%;--th:${100+200*c.bleed/h}%`}
const rmm=n=>Math.round(n*300/25.4)
const spec=(k,b)=>{const [w,h]=sizes[k],u=w+2*b,v=h+2*b;return {trim:w+' × '+h,full:u+' × '+v,pixels:rmm(u)+' × '+rmm(v)}}
const initial=()=>({theme:S.site?.name||'巴公房子',site:S.site?.id||'bagong',style:S.site?.style||0,kind:'card',bleed:3,printId:'',motto:'',edition:0,series:'auto',paints:['','','']})
const plain=(c,k)=>`<span class="surface" style="${fit(k,c)}"><img alt="${options[k][0]}预览" data-use="${k}" draggable="false"></span>`
const display=(c,k)=>`<span class="workpiece ${k}">${k==='bag'?'<i class="handle"></i><i class="weft"></i>':''}${plain(c,k)}</span>`
const overlay=()=>`<div class="row gap10 flexible"><span class="trimKey"></span><small>裁切位置</small><span class="bleedKey"></span><small>出血范围</small></div>`
export async function mount(sub,data,seq){
 const [picked,number]=String(sub||'').split('.')
 const preset=available.find(k=>albums[k][2]===picked)
 const choice=preset?{theme:albums[preset][0],site:picked,style:/^[012]$/.test(number)?+number:0}:null
 let cfg={...initial(),...(data||choice||S.draft||{})}
 cfg.paints=Array.from({length:3},(_,i)=>cfg.paints?.[i]||'')
 if(cfg.printId)cfg.paints[cfg.style]=cfg.printId
 let back=false,job=0,pending=null,changed=!cfg.id,urls={},current=null,disposed=false,rendered='',paintBusy=false
 const side=()=>cfg.kind==='card'&&back?'back':cfg.kind
 const fileName=()=>cfg.theme+' · '+selectedName(cfg)+' · '+options[side()][0]
 const working=()=>{cfg.printId=cfg.paints[cfg.style]||'';S.draft=structuredClone(cfg);return cfg}
 const activeCfg=()=>({...working(),kind:side()})
 const valid=()=>{
  const t=$('#theme'),m=$('#motto')
  if(!t.value.trim()){t.setCustomValidity('请输入主题。');t.reportValidity();return false}
  if(!t.reportValidity()||!m.reportValidity())return false
  return true
 }
 const previewReady=()=>rendered===key()
 const key=()=>JSON.stringify([cfg.theme,cfg.site,cfg.bleed,cfg.style,cfg.motto,cfg.edition,cfg.printId,cfg.series])
 const thumb=k=>`<button type="button" class="kindButton" data-action="kind" data-kind="${k}" aria-pressed="${cfg.kind===k}"><span class="littleStage">${display(cfg,k)}</span><span class="kindDesc"><b>${options[k][0]}</b><span>${spec(k,cfg.bleed).trim} 毫米</span></span></button>`
 function ui(){
  working()
  main.innerHTML=`<div class="shell press">
    ${head('做文创','江岸 · 版画工坊',button('history','FolderOpen','我的画稿','text-btn')+button('save','BookmarkPlus',changed?'存到书案':'已收藏','btn ghost slim'))}
    <div class="pressLayout">
     <div class="panel toolsPad">
     <div class="row between"><label for="theme" class="legend">文创主题</label>${button('choose-site','MapPin','选老街','text-btn')}</div>
     <input id="theme" type="text" autocomplete="off" placeholder="如 黎黄陂路" required maxlength="16" value="${h(cfg.theme)}">
     <div class="row flexible top8 exampleThemes">${['巴公房子','黎黄陂路','古德寺','大智门火车站'].map(t=>button('preset','',t,'text-btn')).join('')}</div>
     <div class="row between top16 choosePattern"><span class="legend">图案</span>${button('switch-set','Replace','选画册','text-btn')}</div>
     <div class="patternGrid" id="patternGrid"></div>
     <div class="row between top8 flexible">
      <small id="seriesName" class="muted"></small>${S.status.models.art!=='off'?button('paint','Brush','另绘新图','text-btn'):''}
     </div>
     <details id="moreDesign" ${innerWidth>800?'open':''}><summary>调整细节<span>题款 · 出血 ${cfg.bleed} 毫米</span></summary>
     <label class="field"><span>短句<i>可选 · 14 字内</i></span><input id="motto" type="text" maxlength="14" value="${h(cfg.motto)}" autocomplete="off"></label>
     <div class="field"><span>题款</span>${chips(['江岸拾光','汉口风物','老街手记'].map((x,i)=>[i,x]),cfg.edition,'edition')}</div>
     <div class="field bottom"><span>每边出血${button('explain','CircleHelp','印前说明','text-btn')}</span>${chips([2,3,4,5].map(x=>[x,x+' 毫米']),cfg.bleed,'bleed')}</div>
     </details></div>
     <div class="pressBody">
     <section class="panel case">
       <div class="mocktop"><span id="currentKind"></span><div class="row">${button('flip','RotateCw','看背面','btn ghost slim')}${button('inspectSize','Ruler','看印刷稿','btn ghost slim')}</div></div>
       <div id="showcase"></div>
       <div class="stageLegend"><div class="muted small" id="sizeNote"></div><span class="artmark">插画由AI生成</span></div>
       <div class="kindShelf" id="kindShelf"></div>
       <div id="pressStatus" role="status" hidden></div>
     </section>
     <div class="fileBar">
      <div class="row gap10 flexible"><button type="button" class="text-btn" data-action="formats">${I('Files')}更多格式</button>${has(25)?button('check','ScanLine','查标识','text-btn'):''}${has(24)?button('event','CalendarPlus','办活动','text-btn'):''}</div>
      <div class="row gap10">${button('pdf','FileDown','下载印刷稿','btn ghost')}${button('zip','Package','下载九款','btn red')}</div>
     </div>
     </div>
    </div>
    <div class="pressFine"><span>${I('Info',15)} 画面为效果示意。出稿按净尺寸另加四边出血。</span>${cfg.id?button('copy','CopyPlus','另存一份','text-btn'):''}</div>
   </div>`
   patterns();stage();refreshProof()
 }
 function patterns(){
  $('#patternGrid').innerHTML=[0,1,2].map(i=>`<button data-action="pattern" class="pattern" aria-pressed="${cfg.style===i}" data-i="${i}" style="--dye:${swatches[i]}">
    <span><img src="${imageOf(cfg,i)}" alt=""><i>${I('Check',14)}</i></span><b>${h(selectedName(cfg,i))}</b></button>`).join('')
  $('#seriesName').textContent=(cfg.printId?'专属画稿':albums[seriesOf(cfg)][1])+' · '+tones[cfg.style]
  $('#motto').placeholder=gallery[themeKeys(cfg)[cfg.style]][2]
  $$('.exampleThemes button').forEach(el=>el.classList.toggle('selected',el.textContent===cfg.theme))
 }
 function stage(){
  const k=side()
  const b=$('[data-action=flip]')
  b.hidden=cfg.kind!=='card';b.innerHTML=I('RotateCw')+(back?'看正面':'看背面')
  $('#currentKind').textContent=options[k][0]
   $('#moreDesign summary span').textContent='题款 · 出血 '+cfg.bleed+' 毫米'
  $('#showcase').innerHTML=`<button class="actual" data-action="inspectSize" aria-label="放大预览">${display(cfg,k)}</button>`
  $('#sizeNote').textContent=(k==='bag'?'印花 ':'净尺寸 ')+spec(k,cfg.bleed).trim+' 毫米'
  $('#kindShelf').innerHTML=kinds.map(thumb).join('')
  apply()
 }
 function apply(){
   $$('img[data-use]',main).forEach(n=>{const u=urls[n.dataset.use];if(u)n.src=u})
 }
 function message(msg='',bad=false){
   if(disposed)return
   const v=$('#pressStatus')
   v.hidden=!msg;v.classList.toggle('bad',bad);v.innerHTML=(bad?I('CircleAlert',18):'<i class="spin"></i>')+h(msg)
   $('.case').classList.toggle('refreshing',!!msg&&!bad)
 }
 function revoke(items){Object.values(items).forEach(x=>URL.revokeObjectURL(x))}
 async function refreshProof(){
   const n=++job
   clearTimeout(pending)
   current?.abort()
   const control=current=new AbortController()
   if(!cfg.theme.trim()){message('请输入主题。',true);return}
   if(previewReady()){message();return}
   const updated={}
   message('正在排版')
   const frozen=structuredClone(working()),stamp=key()
   try{
    await Promise.all([...kinds,'back'].map(async kind=>{
      const {blob}=await post('/api/print/preview',{...frozen,kind},{signal:control.signal})
      if(!disposed&&job===n&&!control.signal.aborted)updated[kind]=URL.createObjectURL(blob)
    }))
    if(disposed||job!==n||stamp!==key()){revoke(updated);return}
    const old=urls;urls=updated;rendered=stamp;apply();message();revoke(old)
   }catch(e){control.abort();revoke(updated);if(!disposed&&n===job&&e.name!=='AbortError')message(e.message,true)}
 }
 function setChanged(){
   changed=true;working()
   const b=$('[data-action=save]')
   if(b&&!b.disabled)b.innerHTML=I('BookmarkPlus')+(cfg.id?'保存修改':'存到书案')
 }
 function update(wait=0){
  setChanged();patterns();stage();clearTimeout(pending)
  if(wait){message('正在排版');pending=setTimeout(refreshProof,wait)}
  else refreshProof()
 }
 function theme(t,wait=0){
  const next=themeSite(t)
  if(cfg.theme===t)return
  cfg.theme=t;cfg.site=next;cfg.series='auto'
  if(cfg.paints.some(Boolean)){cfg.paints=['','',''];toast('主题已更换，旧图仍在“我的画稿”。')}
  update(wait)
 }
 function choose(t){
  $('#theme').value=t;$('#theme').setCustomValidity('');theme(t);close()
 }
 function proof(){
   if(!valid())return
   if(!previewReady())return toast('请等排版完成，或检查题字。',true)
   let k=side()
   const show=()=>{
    const [w,h]=sizes[k],b=cfg.bleed,p=spec(k,b)
    const d=modal('印刷稿 · '+options[k][0],`<div class="proofSheet"><figure style="--aw:${w+b*2};--ah:${h+b*2}"><img src="${urls[k]}" alt="含出血的${options[k][0]}"><i style="inset:${b*100/(h+b*2)}% ${b*100/(w+b*2)}%"></i></figure></div>
     <div class="row between flexible top16">${overlay()}<label class="consent"><input type="checkbox" checked id="cut">显示裁线</label></div>
     <div class="specGrid top16"><span>成品尺寸<b>${p.trim} 毫米</b></span><span>含出血<b>${p.full} 毫米</b></span><span>图像尺寸<b>${p.pixels} 像素</b></span></div>
     <div class="row gap10 top20 between flexible"><small class="muted">每英寸 300 像素 · 每边出血 ${b} 毫米</small><div class="row">${cfg.kind==='card'?button('reverse','RotateCw',k==='back'?'看正面':'看背面','btn ghost slim'):''}${button('printnow','FileDown','下载印刷稿','btn slim')}</div></div>`,'wide-dialog pressProof')
    $('#cut',d).onchange=e=>{$('.proofSheet i',d).hidden=!e.target.checked}
    const r=$('[data-action=reverse]',d)
    if(r)r.onclick=()=>{k=k==='back'?'card':'back';show()}
    $('[data-action=printnow]',d).onclick=e=>out('pdf',e.currentTarget)
   }
   show()
 }
 async function out(format,b){
  if(!valid())return
  const opts={...working(),kind:format==='png'?side():cfg.kind,format:format==='check'?'png':format}
  if(format==='check')opts.kind=side()
  await busy(b,format==='zip'?'正在打包':format==='check'?'正在取图':'正在出稿',async()=>{
   const r=await post('/api/print/output',opts)
   if(format==='check'){
    if(!disposed)go('check',{blob:r.blob,file:r.file,source:'press'})
    return
   }
   download(r)
   toast(format==='zip'?'九款、图片和来源表已打包。':'已交给浏览器下载。')
  })
 }
 function formats(){
  const list=[
   ['pdf','Printer','印刷稿',cfg.kind==='card'?'明信片正反两页，含出血':'按成品尺寸排版，含出血'],
   ['png','ImageDown','图片稿',options[side()][0]+'，保留文件标识'],
   ['pattern','Palette','单张图案','独立图案，供选样'],
   ['source','FileSpreadsheet','来源表','这一件的尺寸、出处和使用说明'],
   ['zip','Package','整套九款','三套图案、九份印刷稿、图片稿和总表']]
  const d=modal('选择文件',`<div class="download-list">${list.map(([f,ic,t,n])=>`<button data-format="${f}">${I(ic,22)}<span><b>${t}</b><small>${n}</small></span>${I('Download',18)}</button>`).join('')}</div>`,'small-dialog')
  $$('[data-format]',d).forEach(b=>b.onclick=()=>out(b.dataset.format,b))
 }
 async function collect(b,create){
  if(!valid())return
  let ok=false
  const before=key()+cfg.kind
  await busy(b,'保存中',async()=>{
   const r=await post('/api/print/save',{...working(),id:create?undefined:cfg.id})
   if(disposed)return
   if(key()+cfg.kind===before){
     cfg.id=r.id;cfg.at=r.at;changed=false;ok=true;working()
   }
   toast('已收进“我的书案”。')
  })
  if(ok){
   $('[data-action=save]').innerHTML=I('BookmarkCheck')+'已收藏'
   if(!$('[data-action=copy]'))$('.pressFine').insertAdjacentHTML('beforeend',button('copy','CopyPlus','另存一份','text-btn'))
  }
 }
 async function savedArt(){
   await refresh()
   if(disposed)return
   const arts=S.desk.arts||[],works=S.desk.works||[]
   const d=modal('我的画稿',`<div class="savedLayers">${works.length?`<h3>已收藏</h3><div class="savedMotifs">${works.map((x,i)=>`<button data-old="${i}"><img src="${imageOf(x)}" alt=""><b>${h(x.theme)}</b></button>`).join('')}</div>`:''}
   ${arts.length?`<h3>新绘插画</h3><div class="savedMotifs">${arts.map((x,i)=>`<button data-paint="${i}"><img src="/api/art/${x.id}" alt=""><b>${h(x.theme)}</b></button>`).join('')}</div>`:''}
   <h3>江岸画笺</h3><button data-choose-album class="btn ghost">${I('BookOpen')}浏览全部画笺</button></div>`)
   $$('[data-old]',d).forEach(b=>b.onclick=()=>go('press',{...works[b.dataset.old]}))
   $$('[data-paint]',d).forEach(b=>b.onclick=()=>{
     const x=arts[b.dataset.paint];cfg.paints[x.style]=x.id;cfg.style=x.style;update();close()
   })
   $('[data-choose-album]',d).onclick=()=>{close();pickAlbum(cfg,(album,i)=>{
     cfg.series=album;cfg.style=i;cfg.paints[i]='';update()
   },true)}
 }
 async function paint(b){
  if(paintBusy||!valid())return
  const d=modal('另绘新图',`<div class="prose"><p>主题　<b>${h(cfg.theme)}</b></p><p>将公开主题、风格和创作意向交给本机登录的 ChatGPT 绘图。请确认题材可以公开，不涉及肖像、他人作品或个人信息。</p></div>
   <label class="field top16"><span>创作意向<i>可选</i></span><textarea id="artBrief" maxlength="1600" placeholder="如 画老式单车停在梧桐树下，画面清爽，留出秋风的感觉"></textarea></label>
   <div class="row end gap10 flexible top24">${button('draw1','Brush','绘这一幅','btn ghost')}${button('draw3','Palette','三幅全绘','btn red')}</div>`,'small-dialog')
  const goDraw=async(all)=>{
   const brief=$('#artBrief',d).value.trim()
   close();paintBusy=true
   await busy(b,'绘制中',async()=>{
     const task=structuredClone(working())
     const choices=all?[0,1,2]:[task.style]
     let finished=0
     const result=await Promise.allSettled(choices.map(async style=>{
       const item=await post('/api/paint',{theme:task.theme,site:task.site,style,brief,confirm:true})
       finished++
       if(!disposed){
         b.innerHTML='<i class="spin"></i> 已绘 '+finished+' / '+choices.length
         if(cfg.theme===task.theme&&cfg.series===task.series){cfg.paints[item.style]=item.id;update()}
       }
       return item
     }))
     const ok=result.filter(x=>x.status==='fulfilled').map(x=>x.value)
     const err=result.find(x=>x.status==='rejected')?.reason
     if(ok.length)toast(ok.length+' 幅已收进“我的画稿”。')
     if(err)toast(err.message+' 可继续用已有画稿。',true,7000)
     await status()
   })
   paintBusy=false
  }
  $('[data-action=draw1]',d).onclick=()=>goDraw(false)
  $('[data-action=draw3]',d).onclick=()=>goDraw(true)
 }
 function explain(){
  modal('印前说明',`<div class="prose"><p>每边多印 ${cfg.bleed} 毫米，裁切时可避免露出白边。下列尺寸为宽 × 高，单位是毫米。</p>
   <div class="pressSpecs">${kinds.map(k=>`<div><b>${options[k][0]}</b><span>净 ${spec(k,cfg.bleed).trim}</span><span>含出血 ${spec(k,cfg.bleed).full}</span></div>`).join('')}</div>
   <p>明信片正反两页，请先核对翻面方向。帆布袋为正面印花片，按 350 × 400 毫米袋身居中放置。冰箱贴按直角方形裁。</p>
   <p>交印厂用“印刷稿”，按原尺寸输出，每英寸 300 像素。保留画面标识。先让印厂核对材料、拼版、颜色和刀模，再做首件样品。</p><p>图案为艺术创作，不作建筑复原图。使用自填文字前请确认有权使用。</p></div>`)
 }
 let wide=innerWidth>800
 const updateWide=()=>{
   if(wide===(innerWidth>800))return
   wide=innerWidth>800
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
    case 'choose-site':{
     const d=modal('选老街',`<div class="locationGrid">${siteNames.map((x,j)=>`<button class="locationRow" data-area="${j}"><span>${String(j+1).padStart(2,'0')}</span>${h(x)}${I('ChevronRight',16)}</button>`).join('')}</div>`)
     $$('[data-area]',d).forEach(n=>n.onclick=()=>choose(siteNames[n.dataset.area]));break
    }
    case 'preset':choose(b.textContent);break
    case 'pattern':cfg.style=+i;back=false;update();break
    case 'kind':cfg.kind=kind;back=false;stage();setChanged();break
    case 'flip':back=!back;stage();break
    case 'save':await collect(b,false);break
    case 'copy':await collect(b,true);break
    case 'switch-set':pickAlbum(cfg,k=>{cfg.series=k;cfg.paints=['','',''];update()});break
    case 'inspectSize':proof();break
    case 'formats':if(valid())formats();break
    case 'explain':explain();break
    case 'history':await savedArt();break
    case 'paint':await paint(b);break
    case 'event':if(valid()){const {theme,site,style,printId,series}=working();go('event/new',{theme,site,style,printId,series,format:'art'})}break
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
}
