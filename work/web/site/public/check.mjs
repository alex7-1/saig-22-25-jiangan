import {$,$$,h,I,cnNum,toast,call,post,modal,close,confirmBox,busy,mark,button,ib,attr,css,download,copy,save,blank,formData} from './shared.mjs'
import {S,has,main,go,head,chips,currentDay,refresh,status} from './state.mjs'
import {imageOf} from './collections.mjs'
css('/check.css')
const sourceKinds=['待核对','自行拍摄','自行绘制','生成插画','公有领域','获准使用']
const visibleKinds=['已检出','未检出','待核对','人工确认有','人工确认无']
const meanings={'1':'生成合成','2':'可能为生成合成','3':'疑似生成合成'}
const official='https://www.cac.gov.cn/2025-03/14/c_1743654684782215.htm'
const standard='https://www.xiongan.gov.cn/20250617/99e8309670814bdba91b3bcbfaca4e6c/2025061799e8309670814bdba91b3bcbfaca4e6c_38598ff9004470443c9195f1655adb29a0.pdf'
const samples=[['jade.jpg','漾波'],['lotus.png','远山'],['blue.png','归舟'],['sunset.png','夕照']]
const labelOf=x=>x?.visible?.seen?'已检出':'未检出'
const smallMeta=m=>m.complete?'已读出':m.existing?'有标记':'未发现'
const short=(u,l=12)=>u?.slice(0,l)+'…'
const done=a=>a.filter(x=>x.result)
const checked=a=>a.filter(x=>x.result?.visible.seen)
const todo=a=>a.filter(x=>x.result&&!x.result.record)
const shortName=t=>String(t||'未命名').trim().replace(/\.[A-Za-z0-9]{2,6}$/,'').slice(0,86)
const infoCell=(name,value)=>`<dt>${h(name)}</dt><dd>${h(value)}</dd>`
const listOpts=(items,t)=>items.map(name=>`<option ${name===t?'selected':''}>${h(name)}</option>`).join('')
const csvCell=a=>{let s=String(a??'').replace(/[\x00-\x1f]/g,' ');if(/^[\s]*[-=@+\uFF0B\uFF0D\uFF1D\uFF20]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"'}
const sizeStr=n=>n>1e6?(n/1048576).toFixed(1)+' 兆':Math.ceil(n/1024)+' 千字节'
function policy(){
 modal('自查要点',`<div class="prose">
 <h3>先看画面</h3><p>找能直接看见的生成或合成提示，例如“AI生成”。同时核对位置、文字、大小、清晰度和对比度。浅字、变形字、复杂底图可能看漏，识别出的短语也可能只是画面内容。</p>
 <h3>再看文件</h3><p>文件里的生成信息与画面上的字分开检查。另存、截图、转发可能改变文件信息。请保留原件，用准备发布的那一份再查。</p>
 <h3>核对权利</h3><p>逐件记下作者或工具、出处和使用依据。涉及他人作品、字体、商标、肖像时还要核对授权。保留已有标识，并遵守发布平台的声明要求。</p>
 <p class="note">本页辅助自查，不判断作品真伪，也不能替代授权或合规审查。</p>
 <p><a class="hintLink" href="${official}" target="_blank" rel="noopener noreferrer">《人工智能生成合成内容标识办法》${I('ExternalLink',15)}</a></p>
 <p><a class="hintLink" href="${standard}#page=17" target="_blank" rel="noopener noreferrer">《网络安全技术 人工智能生成合成内容标识方法》${I('ExternalLink',15)}</a></p></div>`)
}
function inspectMeta(x){
 const r=x.result,m=r.meta,a=m.hidden
 const msg=m.complete?'读到文件内的生成信息。':m.existing?'检测到已有标识，可能是旧格式或信息不全。保留原件。':m.locked?'当前格式或签名只供查看。':'未读到可识别的生成信息。'
 const rows=a?[
   ['生成判定',meanings[a.Label]||'不明'],['生成服务方',a.ContentProducer||'未填'],['制作编号',a.ProduceID||'未填'],['预留一',a.ReservedCode1?'已填写':'空'],['传播服务方',a.ContentPropagator||'未填'],['传播编号',a.PropagateID||'未填'],['预留二',a.ReservedCode2?'已填写':'空']
 ]:[]
 modal('文件标识',`<div class="note ${m.complete?'info':''}">${h(msg)}</div>
 <dl class="metaTable top16">${[...rows,['文件类型',m.kind.toUpperCase()],['作品指纹',r.digest]].map(([k,v])=>infoCell(k,v)).join('')}</dl>
 <p class="small muted top16">作品指纹用于分辨不同文件。读到标识不代表已核实真伪。</p>`)
}
function picture(x,big=false){
 const pos=x.result?.visible.position
 const img=`<img src="${x.url}" alt="作品预览">`
 const mark=pos?`<span class="readingBox" style="left:${pos[0]*100}%;top:${pos[1]*100}%;width:${pos[2]*100}%;height:${pos[3]*100}%"></span>`:''
 return `<span class="inspectPicture">${img}${mark}</span>`
}
function zoom(x){
 const d=modal('看原图',`<div class="scope"><div class="row between flexible"><div class="row">${ib('minus','Minus','缩小')}<span id="zoomVal">适应窗口</span>${ib('plus','Plus','放大')}</div>
 ${x.result?.visible.position?'<label class="consent"><input type="checkbox" id="highlight" checked>标出位置</label>':''}</div>
 <div class="scopeView">${picture(x,true)}</div><p class="top12 small muted">${h(x.name)}　·　滚动查看细节</p></div>`,'wide-dialog zoomDialog')
 const stage=$('.scopeView',d),p=$('.inspectPicture',d)
 let z=1
 const set=v=>{
  const k=Math.max(1,Math.min(5,v));z=k
  p.style.width=100*k+'%';p.style.maxWidth='none'
  $('#zoomVal',d).textContent=k===1?'适应窗口':'放大 '+k+' 倍'
  const box=$('.readingBox',d)
  if(box&&!box.hidden)box.scrollIntoView({block:'center',inline:'center'})
 }
 if($('#highlight',d))$('#highlight',d).onchange=e=>{$('.readingBox',d).hidden=!e.target.checked}
 $('[data-action=plus]',d).onclick=()=>set(z+1)
 $('[data-action=minus]',d).onclick=()=>set(z-1)
}
function labelForm(x,onDone){
 const d=modal('写入副本',`<form id="labelForm">
  <p class="note info">${x.sample?'这是练习图。下列示例只供练习，请勿当成真实作品发布。':'请使用真实制作信息，仅为你有权标识的作品创建副本。'} 原件保留。</p>
  <label class="field top16"><span>生成服务方</span><input name="producer" maxlength="60" required placeholder="实际生成服务商名称或编码" value="${x.sample?'江岸拾光练习样例':''}" autocomplete="off"></label>
  <label class="field"><span>制作编号<i>可留空</i></span><input name="id" maxlength="96" pattern="[A-Za-z0-9._\\-]+" placeholder="原制作编号，留空为新作分配编号" autocomplete="off"></label>
  <label class="field"><span>生成判定</span><select name="labelType" id="kindLabel">${Object.entries(meanings).map(([v,t])=>`<option value="${v}">${h(t)}</option>`).join('')}</select></label>
  <div class="small muted">首次写入时，传播方和传播编号沿用生成信息。</div>
  ${x.result.visible.seen?'':x.result.meta.hasAttachments?'<p class="small muted top12">保留原图附加信息，仅可写入文件标识。</p>':`<label class="consent top12"><input type="checkbox" name="append">在图下加“AI生成”字带，另存为新图片</label><p class="small muted top8">字带会增加画布高度。有附加信息的图片不支持加字带。</p>`}
  <label class="consent top16"><input type="checkbox" name="permit" required>我有权标识此作品，已核对来源和制作信息。</label>
  <button type="submit" class="btn red full top20">${I('Stamp')}写入并读回</button>
 </form>`,'medium-dialog')
 const f=$('#labelForm',d)
 const extra=f.elements.namedItem('append')
 if(extra)$('#kindLabel',d).onchange=e=>{extra.disabled=e.target.value!=='1';if(extra.disabled)extra.checked=false}
 f.onsubmit=async e=>{
  e.preventDefault()
  const v=formData(f)
  await busy($('button[type=submit]',f),'正在读回',async()=>{
   const r=await post('/api/label',x.file,{raw:true,headers:{
    'X-Producer':encodeURIComponent(v.producer.trim()),'X-Work-Id':v.id.trim(),'X-Kind':v.labelType,'X-Ownership':v.permit?'confirmed':'','X-Visible':v.append?'append':''
   }})
   const check=await post('/api/inspect',r.blob,{raw:true})
   if(!check.meta.complete||check.digest!==r.digest||check.meta.hidden.ContentProducer!==v.producer.trim()||v.id&&check.meta.hidden.ProduceID!==v.id.trim())throw new Error('读回内容不一致，请保留原件。')
   const mime=check.meta.kind
   const name=shortName(x.name)+'-已标识.'+mime
   const original=x.result.record
   if(original)check.record=await post('/api/credits',{...original,digest:check.digest,checked:false,title:shortName(name),hidden:true,producer:check.meta.hidden.ContentProducer,contentId:check.meta.hidden.ProduceID,visible:labelOf(check)})
   if(onDone({name,file:r.blob,result:check,copy:true,sample:x.sample,origin:x.origin,original:x.original})){
    close()
    toast('已读回副本。可下载并重新导入核对。')
   }
  })
 }
}
function recordForm({record={},name='',result=null,sample=false,multi=0},onSave){
 const x=result,meta=x?.meta||{},m=meta.hidden||{}
 const v={
   ...sample?{holder:'江岸拾光 · 测试图',source:'江岸拾光自制练习图与标识文字',provenance:'自行绘制',rights:'仅供本次软件标识测试，不作真实作品发布'}:{},
   title:shortName(name),date:currentDay(),visible:x?labelOf(x):'待核对',...record||{}
 }
 const d=modal(multi?'登记同源作品':record?.digest?'核对来源':'登记来源',`<form id="creditForm">
  ${multi?`<p class="note">选中的 ${multi} 件使用同一来源。作品名沿用文件名，画面与文件的检查结果逐件保存。不会覆盖已有登记。</p>`:`<label class="field"><span>作品名</span><input required name="title" maxlength="90" value="${h(v.title)}"></label>`}
  <div class="fieldRow ${multi?'top16':''}">
  <label class="field"><span>来源类别</span><select name="provenance">${listOpts(sourceKinds,v.provenance)}</select></label>
  <label class="field"><span>登记日期</span><input name="date" type="date" required value="${h(v.date)}"></label>
  </div>
  <label class="field"><span>作者或工具</span><input name="holder" maxlength="64" required placeholder="如 自己拍摄、绘图工具名称" value="${h(v.holder)}"></label>
  <label class="field"><span>素材出处</span><textarea rows="2" name="source" placeholder="如 原作标题、公开链接、拍摄记录或授权单号" required maxlength="380">${h(v.source)}</textarea></label>
  <label class="field"><span>使用依据</span><textarea rows="2" name="rights" required maxlength="150" placeholder="使用范围、授权证明、署名要求或限制">${h(v.rights)}</textarea></label>
  ${multi?'':`<label class="field"><span>画面复核</span><select name="visible">${listOpts(visibleKinds,v.visible)}</select></label>`}
  <label class="consent"><input name="checked" type="checkbox" ${v.checked?'checked':''}>已逐件核对出处与使用权</label>
  <div class="small muted top8">只存这张表与文件指纹。请勿填写私人信息。</div>
  <button class="btn full top16" type="submit">${I('BookmarkCheck')}保存登记</button>
 </form>`)
 const f=$('#creditForm',d)
 f.onsubmit=e=>{
   e.preventDefault()
   const values=formData(f)
   const data={...values,checked:!!values.checked}
   if(data.checked&&data.provenance==='待核对')return toast('请确认来源类别。',true)
   busy($('button[type=submit]',f),'保存中',async()=>{
    if(!multi){
      const payload={...record,...data}
      if(x)Object.assign(payload,{digest:x.digest,producer:m.ContentProducer||'',contentId:m.ProduceID||'',hidden:!!meta.existing})
      const row=await post('/api/credits',payload)
      close();await onSave(row)
    }else await onSave(data)
   })
 }
}
function showBook(ctx){
 const list=S.desk.credits||[]
 let query='',only=false
 main.innerHTML=`<div class="shell selfcheck">
  ${head('素材来源表','我的书案 · '+list.length+' 件',`<a class="text-btn" href="#check">${I('ArrowLeft')}查作品</a>${list.length?'<a class="btn red slim" href="/api/credits.csv" download>'+I('Download')+'导出表格</a>':''}`)}
  <div class="panel pad">
   <div class="row flexible between"><label class="bookSearch">${I('Search',19)}<input type="search" placeholder="查作品、作者或出处" id="bookSearch"></label><label class="consent"><input type="checkbox" id="unconfirmed">只看待核对（${list.filter(r=>!r.checked).length}）</label></div>
   <div id="bookRows"></div>
  </div>
 </div>`
 function rows(){
  const data=list.filter(x=>(!only||!x.checked)&&(!query||[x.title,x.holder,x.source,x.contentId,x.digest].some(v=>v?.toLowerCase().includes(query.toLowerCase()))))
  $('#bookRows').innerHTML=data.length?`<div class="creditRows">${data.map(r=>`<div class="creditRow">
   <div><button data-action="editRow" data-id="${r.digest}" class="creditTitle">${h(r.title)}</button><small>${h(r.date)}　·　${h(r.provenance)}</small></div>
   <div><b>${h(r.holder)}</b><small>${h(r.source)}</small></div>
   <div><div>画面 · ${h(r.visible)}</div><small>文件 · ${r.hidden?'有标记':'未确认'}</small></div>
   <div class="row gap6"><span class="pill ${r.checked?'':'warm'}">${r.checked?'已核对':'待核对'}</span>${ib('editRow','PencilLine','编辑来源',attr('id',r.digest))}${ib('delRow','Trash2','删除登记',attr('id',r.digest))}</div>
  </div>`).join('')}</div>`:blank('BookOpen',list.length?'暂无匹配':'还没有登记',list.length?'试试改个关键词。':'查完作品，在结果里点“登记来源”。','<a class="btn ghost" href="#check">查作品</a>')
 }
 rows()
 main.oninput=e=>{if(e.target.id==='bookSearch'){query=e.target.value.trim();rows()}}
 main.onchange=e=>{if(e.target.id==='unconfirmed'){only=e.target.checked;rows()}}
 main.onclick=async e=>{
   const b=e.target.closest('[data-action]');if(!b)return
   const {action,id}=b.dataset,record=list.find(r=>r.digest===id)
   if(!record)return
   if(action==='editRow')recordForm({record},row=>{
      Object.assign(record,row);ctx.items.forEach(x=>{if(x.result?.digest===id)x.result.record=row})
      toast('登记已更新。');showBook(ctx)
   })
   if(action==='delRow'&&await confirmBox('删除本条登记','将从书案中删除这条来源记录。图片和原有标识都会保留。','删除登记',true)){
    await call('/api/credits/'+id,'DELETE')
    ctx.items.forEach(x=>{if(x.result?.digest===id)x.result.record=null})
    S.desk.credits=list.filter(x=>x.digest!==id);showBook(ctx)
   }
 }
}
function exportChecks(list){
 const header=['文件名','画面标识','识别文字','位置','文件标识','生成服务方','制作编号','登记','作品指纹','在线复核']
 const rows=done(list).map(({name,result:r,second})=>[name,labelOf(r),r.visible.label,r.visible.where,smallMeta(r.meta),r.meta.hidden?.ContentProducer,r.meta.hidden?.ProduceID,r.record?(r.record.checked?'已核对':'已登记'):'未登记',r.digest,second?(second.seen?'有提示':'未发现'):'未开启'])
 save(new Blob(['\ufeff'+[header,...rows].map(r=>r.map(csvCell).join(',')).join('\r\n')+'\r\n'],{type:'text/csv;charset=utf-8'}),'江岸拾光-画面与文件自查.csv')
}
function resultPanel(x){
 if(!x)return ''
 if(x.error){
  const retry=x.file.size&&x.file.size<=26214400?button('retryCheck','RefreshCw','重新检查','btn red'):''
  return blank('CircleAlert','这份文件未读出',x.error,retry+button('remove','','移出本次','btn ghost'))
 }
 if(!x.result)return `<div class="waiting"><i></i><b>正在查标识</b><span>${h(x.name)}</span></div>`
 const r=x.result,m=r.meta,v=r.visible
 const flag=v.seen?`<span class="pill">${I('CircleCheck',15)}已检出</span>`:'<span class="pill warm">未检出</span>'
 const size=v.seen&&v.shortRatio&&v.shortRatio<.055?'字样偏小，请放大核对。':''
 const judge=v.seen?`<p>${h(v.where)} · <b>${h(v.label)}</b>　${size}</p>`:`<p>${v.uncertain?'发现相近的文字，建议放大核对。':'未找到明确的生成字样。请留意浅色和变形字。'}</p>`
 const recheck=x.second?`<p class="note info">在线复核　${x.second.seen?h(x.second.where+' · '+x.second.label):'未发现明确字样'}${x.second.seen!==v.seen?'。两次结果不同，请人工核对。':''}${x.second.note?'<br>'+h(x.second.note):''}</p>`:''
 const credit=r.record,hasMeta=!!m.existing
 const msg=hasMeta?m.complete?`${h(m.hidden.ContentProducer)} · ${h(meanings[m.hidden.Label]||'已有标记')}`:'已有标记，格式不全，保留原件。':m.locked?'只读格式或受保护的图片。':'未发现可读取的生成信息。'
 return `<div class="checkNow">
  <div class="proofTop"><div><h2>${h(x.name)}</h2><small>${r.width} × ${r.height} 像素　·　${sizeStr(x.file.size)}${x.sample?'　·　练习图':''}</small></div>
  <div class="row gap6">${x.copy?button('saveCopy','Download','下载副本','btn red slim'):''}${ib('remove','X','移出本次')}</div></div>
  ${x.copy?`<div class="note info successCopy">${I('CheckCheck',19)} 副本已读回　·　制作编号 ${h(m.hidden?.ProduceID)}</div>`:''}
  <div class="findingStrip" role="group" aria-label="结果速览">
   ${[['画面标识',labelOf(r),v.seen],['文件标识',smallMeta(m),m.complete],['素材来源',credit?.checked?'已核对':credit?'待核对':'未登记',credit?.checked]].map(([label,state,ok],i)=>`<button data-action="jumpFinding" data-section="${i}"><span>${label}</span><b class="${ok?'':'attention'}">${state}${I('ChevronDown',13)}</b></button>`).join('')}
  </div>
  <div class="inspectColumns"><div class="originalView">
   <button id="enlargePicture" data-action="zoom" aria-label="放大作品">${picture(x)}</button>
   <div class="row between flexible"><small>${v.seen?'框中为识别位置':'请核对原图'}</small>${button('zoom','ZoomIn','放大','text-btn')}</div></div>
   <div class="discovery">
    <div class="analyseRow"><div class="row between"><h3>${I('ScanLine',18)} 画面标识</h3>${flag}</div>${judge}${recheck}
     ${!x.second?(button('review','Eye','在线复核','text-btn creatorOnly')+button('linkAccount','Brush','连接复核','text-btn noCreator')):''}</div>
    <div class="analyseRow"><div class="row between"><h3>${I('FileCheck2',18)} 文件标识</h3><span class="pill ${m.complete?'':'warm'}">${smallMeta(m)}</span></div>
     <p>${msg}</p>
     <div class="row gap16 flexible">${!m.locked?button('write','SealPress','写入副本','btn slim'):''}${button('metadata','FileText','查看详情','text-btn')}</div></div>
    <div class="analyseRow"><div class="row between"><h3>${I('BookMarked',18)} 素材来源</h3><span class="pill ${credit?.checked?'':'warm'}">${credit?.checked?'已核对':credit?'待核对':'未登记'}</span></div>
     <p>${credit?h(credit.provenance+' · '+credit.holder):'记下出处和使用依据。'}</p>
     ${button('record','Nib',credit?'核对来源':'登记来源','btn ghost slim')}</div>
   </div>
  </div>
  <div class="decisionLine">${I('Info',17)}<span>${!v.seen||!hasMeta?'如属生成作品，请核对缺项再发布。':'请核对标识可见性和素材授权。'} 自查结果不能证明作品真伪或授权。</span></div>
 </div>`
}
const room=()=>`<div class="dropPanel panel">
 <div class="dropzone" id="dropzone">
  <span class="object o3" aria-hidden="true"></span>
  <h2><span class="onPointer">把作品拖到这里</span><span class="onTouch">选一张作品</span></h2>
  <p>${I('Lock',15)} 图片上传检查后不存原图，请勿上传私密内容</p>
  <div class="row center flexible gap16 top20">${button('choose','Proof','选择图片','btn red tall')}${button('samples','Images','试用样图','btn ghost tall')}</div>
  <div class="fileTypes">支持静态图片　PNG、JPG、WebP　·　每张 25 兆内</div>
 </div>
 <div class="checkHints">
 ${[['ScanLine','画面标识','找出图片上能看见的生成字样'],['Stamp','文件标识','读取生成信息，另存标识副本'],['BookMarked','素材来源','核对权利，留下可导出的记录']].map(([i,title,v])=>`<div>${I(i,23)}<div><h3>${title}</h3><p>${v}</p></div></div>`).join('')}
 </div>
 </div>`
function itemView(x,i,active){
 const r=x.result
 return `<button type="button" class="checkThumb" data-index="${i}" aria-pressed="${i===active}">
 ${x.error?I('XCircle',34):`<img src="${x.url}" alt="" loading="lazy">`}
 <span><b>${h(x.name)}</b><small class="${x.error?'rust':r&&!r.visible.seen?'unclear':''}">${x.error?'文件异常':r?'画面'+labelOf(r)+' · '+(r.meta.existing?'有标记':'无标记'):x.progress?'检查中…':'排队中'}</small></span>
 ${r?.record?I('BookmarkCheck',16):''}</button>`
}
export async function mount(sub,data,seq){
 if(!data?.checkedPiece&&!sub&&(S.walk||S.en&&(data?.direct||data?.blob)&&data?.source==='press')&&(data?.original||S.draft)){
  const {inspectPiece}=await import('./walk-check.mjs')
  if(seq===S.turn)return inspectPiece(data,seq)
  return
 }
 const ctx=S.portfolio??={items:[],active:0}
 const items=ctx.items
 let candidate=data?.candidate
 const product=c=>c.reverse?'明信片背面':({card:'明信片',bag:'帆布袋',magnet:'冰箱贴'})[c.kind]
 const proposed=()=>candidate?`<div class="fromStudio"><img alt="" src="${imageOf(candidate)}"><div><small>刚才的文创</small><b>${h(candidate.theme)} · ${product(candidate)}</b></div>${button('checkCurrent','ScanLine','查这张','btn slim')}</div>`:''
 const updateRecords=()=>{
  const map=new Map((S.desk.credits||[]).map(r=>[r.digest,r]))
  for(const x of items)if(x.result)x.result.record=map.get(x.result.digest)||null
 }
 updateRecords()
 if(sub==='book'){showBook(ctx);return}
 let disposed=false,running=false,drag=0
 const here=()=>items[ctx.active]
 const homeName=()=>`<a class="text-btn" href="#check/book">${I('BookOpen')}来源表</a>`
 const uploader=()=>'<input type="file" id="chooseFiles" accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp" multiple hidden>'
 function render(){
  main.innerHTML=`<div class="shell selfcheck">
   ${head('查作品','江岸 · 发布前自查',button('policy','CircleHelp','自查要点','text-btn')+homeName()+(items.length?button('choose','Plus','加图片','btn red slim'):''))}
   ${uploader()}${proposed()}
   ${!items.length?room():`<div class="row between flexible checkBar">
    <div class="row between flexible statusLine"><div id="progressSummary" class="row gap16 flexible" aria-live="polite"></div><span id="backSpot"></span></div><div class="row gap16 flexible">
    ${button('addCommon','Files','同源登记','text-btn')}${button('export','FileDown','导出结果','text-btn')}${button('clear','Trash2','清空本次','text-btn')}</div>
   </div>
   <section class="checkWork"><aside class="checkList panel" id="checkList"></aside><div class="panel" id="findings"></div></section>
   <div class="row between flexible checkBottom"><div class="row gap16 flexible">${button('samples','Images','试用样图','text-btn')}${button('choose','Plus','继续添加','text-btn')}</div>
    <div class="row flexible" id="switchPhoto"></div></div>`}
   <div class="dropHere" hidden>${I('Images',32)}松开添加作品</div>
  </div>`
  if(items.length){listRows();pick()}
 }
 function listRows(){
  const list=$('#checkList')
  if(!list||disposed)return
  const completed=done(items).length,nErr=items.filter(x=>x.error).length
  $('#progressSummary').innerHTML=`<b>${completed+nErr<items.length?'<i class="spin"></i> 检查中':'检查完成'}　${completed+nErr}/${items.length}</b><span>画面检出 ${checked(items).length} 件</span>${nErr?`<span class="rust">异常 ${nErr} 件</span>`:''}`
  $('[data-action=export]').disabled=!completed||completed+nErr<items.length
  $('[data-action=addCommon]').disabled=!todo(items).length||completed+nErr<items.length
  const left=list.scrollLeft,top=list.scrollTop
  list.innerHTML=items.map((x,i)=>itemView(x,i,ctx.active)).join('')
  list.scrollLeft=left;list.scrollTop=top
 }
 function pick(move=false){
  if(disposed||!items.length)return
  const x=here()
  $('#findings').innerHTML=resultPanel(x)
  $('#backSpot').innerHTML=x.origin?button('back','ArrowLeft',x.origin==='press'?'回文创':'回活动','text-btn'):''
  $('#switchPhoto').innerHTML=`${ib('prev','ChevronLeft','上一张',ctx.active===0?'disabled':'')}<span>${ctx.active+1} / ${items.length}</span>${ib('next','ChevronRight','下一张',ctx.active===items.length-1?'disabled':'')}`
  $$('.checkThumb').forEach((el,i)=>el.setAttribute('aria-pressed',String(i===ctx.active)))
  const list=$('#checkList'),selected=$('.checkThumb[aria-pressed=true]')
  if(move&&selected){
    const bounds=selected.getBoundingClientRect(),outer=list.getBoundingClientRect()
    if(bounds.right>outer.right||bounds.left<outer.left)list.scrollLeft+=bounds.left-outer.left-8
    if(bounds.bottom>outer.bottom||bounds.top<outer.top)list.scrollTop+=bounds.top-outer.top-8
  }
 }
 async function process(){
  if(running||disposed)return
  running=true
  try{
   for(;;){
    if(disposed)break
    const x=items.find(a=>!a.result&&!a.error&&!a.progress)
    if(!x)break
    x.progress=true;listRows()
    try{
     if(!x.file.size||x.file.size>26214400)throw new Error('请选择 25 兆以内的静态图片。')
     x.result=await post('/api/inspect',x.file,{raw:true})
    }catch(e){x.error=e.message}
    finally{x.progress=false}
    if(disposed)break
    listRows()
    if(here()===x)pick()
   }
  }finally{running=false}
 }
 function add(entries){
   if(disposed||!entries.length)return
   if(items.length+entries.length>80){toast('每批最多 80 张，请分批检查。',true);return}
   ctx.active=items.length
   for(const e of entries)items.push({...e,url:URL.createObjectURL(e.file)})
   render();pick(true);process()
 }
 function local(files){add([...files].map(f=>({name:f.name||'未命名图片',file:f})))}
 // 只复用本页公开样图的下载。用户选的图片和检查结果不进这里。
 const downloaded=new Map()
 async function sample(key){
   const url='/samples/'+key
   try{return await call(url)}
   catch(e){
     if(disposed)throw e
     return call(url)
   }
 }
 async function trials(b){
   await busy(b,'准备中',async()=>{
    const set=await Promise.all(samples.map(async([key,name])=>{
      if(!downloaded.has(key)){
        downloaded.set(key,sample(key).catch(e=>{downloaded.delete(key);throw e}))
      }
      const r=await downloaded.get(key)
      return {file:r.blob,name:name+'.'+key.split('.').pop(),sample:true}
    }))
    downloaded.clear()
    add(set)
   })
 }
 function written(parent,entry){
    if(disposed)return false
    const i=items.indexOf(parent)
    if(i===-1)return false
    ctx.active=i+1
    items.splice(ctx.active,0,{...entry,url:URL.createObjectURL(entry.file)})
    listRows();pick(true);return true
 }
 async function review(x,b){
    if(!await confirmBox('在线复核','只复核可公开的作品。将把图片预览交给已连接的 ChatGPT，请确认不含个人或保密信息。','同意复核'))return
    await busy(b,'复核中',async()=>{
      x.second=await post('/api/review',x.file,{raw:true,headers:{'X-Share':'public-only'}})
      if(!disposed&&here()===x)pick()
    })
 }
 function propagate(row){for(const x of items)if(x.result?.digest===row.digest)x.result.record=row}
 function saved(row){propagate(row);toast('来源已登记。');listRows();pick()}
 async function common(){
   const pending=[...new Map(todo(items).map(x=>[x.result.digest,x])).values()]
   if(!pending.length)return
   const d=modal('选择同源作品',`<p>只勾选来源和使用依据相同的作品。</p><div class="selectMany top16">${pending.map((x,i)=>`<label class="consent"><input type="checkbox" data-idx="${i}"><span>${h(x.name)}</span></label>`).join('')}</div>
    <div class="row between top16">${button('toggleAll','CheckCheck','全选','text-btn')}${button('enterMany','PenLine','填写来源','btn')}</div>`)
   const checkboxes=$$('[data-idx]',d)
   $('[data-action=toggleAll]',d).onclick=()=>{const v=checkboxes.some(t=>!t.checked);checkboxes.forEach(t=>t.checked=v)}
   $('[data-action=enterMany]',d).onclick=()=>{
     const chosen=checkboxes.filter(t=>t.checked).map(t=>pending[t.dataset.idx])
     if(!chosen.length){toast('请选择作品。',true);return}
     recordForm({multi:chosen.length,sample:chosen.every(x=>x.sample)},async values=>{
       let n=0
       const fail=[]
       for(const x of chosen){
         const r=x.result,m=r.meta.hidden
         if(r.record)continue
         try{
          const row=await post('/api/credits',{...values,title:shortName(x.name),visible:labelOf(r),digest:r.digest,hidden:r.meta.existing,producer:m?.ContentProducer,contentId:m?.ProduceID})
          propagate(row);n++
         }catch(e){fail.push(e.message)}
       }
       close();listRows();pick()
       toast(n+' 件已登记。'+(fail.length?fail.length+' 件未保存。'+fail[0]:''),!!fail.length,5200)
     })
   }
 }
 main.onchange=e=>{if(e.target.id==='chooseFiles'&&e.target.files?.length)local(e.target.files)}
 main.onclick=async e=>{
  const b=e.target.closest('button');if(!b)return
  const {action,index}=b.dataset,x=here()
  if(index!==undefined){ctx.active=Number(index);pick();return}
  switch(action){
    case 'checkCurrent':{
     if(!candidate)break
     const original=candidate
     await busy(b,'取图中',async()=>{
      const {blob,file}=await post('/api/print/output',{...original,kind:original.reverse?'back':original.kind,format:'png'})
      if(disposed)return
      candidate=null
      add([{file:blob,name:file,origin:'press',original}])
     })
     break
    }
    case 'jumpFinding':{
     const row=$$('.discovery .analyseRow')[Number(b.dataset.section)]
     if(row){row.tabIndex=-1;row.focus({preventScroll:true});row.scrollIntoView({block:'center'})}
     break
    }
    case 'policy':policy();break
    case 'samples':await trials(b);break
    case 'retryCheck':
     if(x?.error&&!x.progress){
       x.error=null
       listRows();pick();process()
     }
     break
    case 'choose':$('#chooseFiles').click();break
    case 'clear':
     if(!await confirmBox('清空本次','将从本页移除本次图片和未下载的副本。原图、已下载文件和来源表会保留。','确认清空',true))return
     items.splice(0).forEach(t=>URL.revokeObjectURL(t.url));ctx.active=0;render();break
    case 'remove':
     if(x.copy&&!x.downloaded&&!await confirmBox('移出副本','这张副本还没下载。确定移出本次检查？','移出',true))return
     URL.revokeObjectURL(x.url);items.splice(ctx.active,1);ctx.active=Math.max(0,Math.min(ctx.active,items.length-1));render();break
    case 'zoom':zoom(x);break
    case 'metadata':inspectMeta(x);break
    case 'write':labelForm(x,entry=>written(x,entry));break
    case 'review':await review(x,b);break
    case 'record':recordForm({record:x.result.record,name:x.name,result:x.result,sample:x.sample},saved);break
    case 'saveCopy':save(x.file,x.name);x.downloaded=true;toast('已交给浏览器下载。');break
    case 'addCommon':await common();break
    case 'export':exportChecks(items);break
    case 'back':{
     if(!x.origin)break
     if(x.original){
      if(x.original.paints?.some(id=>id&&!S.desk.arts?.some(a=>a.id===id))){toast('原画已删除，请另选画稿。',true);break}
      if(S.draft?.edited&&JSON.stringify(x.original)!==JSON.stringify(S.draft)&&!await confirmBox('回到这张','当前文创有未保存的改动。切换回这张作品？','回到这张'))break
     }
     if(!disposed)go(x.origin,x.original||null)
     break
    }
    case 'prev':if(ctx.active>0){ctx.active--;pick(true)}break
    case 'next':if(ctx.active<items.length-1){ctx.active++;pick(true)}break
  }
 }
 const drop=e=>{
   if(!e.dataTransfer.types.includes('Files'))return
   e.preventDefault()
   if($('#dialog')?.open)return
   if(e.type==='dragenter')drag++
   if(e.type==='dragleave')drag=Math.max(0,drag-1)
   if(e.type==='drop'){drag=0;local(e.dataTransfer.files)}
   if(e.type==='dragover')e.dataTransfer.dropEffect='copy'
   $('.dropHere').hidden=drag<1
 }
 for(const evt of ['dragenter','dragleave','dragover','drop'])window.addEventListener(evt,drop)
 S.release=()=>{disposed=true;for(const evt of ['dragenter','dragleave','dragover','drop'])window.removeEventListener(evt,drop)}
 if(data?.blob)add([{file:data.blob,name:data.file||'作品.png',origin:data.source,original:data.original,result:data.checkedPiece||null}])
 else {render();if(data?.trials)await trials($('[data-action=samples]'));else process()}
}
