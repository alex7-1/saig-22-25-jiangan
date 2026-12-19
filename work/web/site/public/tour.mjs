import {$,$$,h,I,cnNum,toast,call,post,modal,close,confirmBox,busy,mark,button,ib,attr,css} from './shared.mjs'
import {S,has,main,go,head,pic} from './state.mjs'
import {seriesOf} from './collections.mjs'
import {changeLanguage} from './language.mjs'
import {walkBar,prepareNext} from './walk.mjs'
css('/tour.css')
let library
const pad=v=>String(v).padStart(2,'0')
const prompts={
 bagong:['谁出资建的？','建了多久？','砖墙怎么修？','Who built it?','When was it built?','How was the brick restored?'],
 patrol:['还叫什么？','在哪条路？','保护级别？','What is its other name?','Where is it?','Is it protected?'],
 zhan:['和哪条铁路有关？','在哪里？','保护级别？','Which railway?','Where is it?','Is it protected?'],
 august:['哪天开会？','谁题的馆名？','会址在哪里？','When was it held?','Who wrote the inscription?','Where is it?'],
 pinghe:['打包什么？','建于哪年？','怎么修缮？','What was packed?','When was it built?','How was it restored?'],
 dazhi:['何时建成？','什么时候停用？','在哪条街？','When was it built?','When did it close?','Where is it?'],
 gude:['有几座塔？','什么风格？','何时始建？','How many towers?','What style?','When was it founded?'],
 hsbc:['哪一年建成？','分行何时开业？','在哪里？','When was it built?','When did the branch open?','Where is it?'],
 song:['最初是做什么的？','谁住过？','哪年修缮？','What was it originally?','Who lived here?','When was it restored?'],
 orthodox:['明信片上有什么？','哪年建的？','保护级别？','What is on the postcard?','When was it built?','Is it protected?'],
 xian:['建筑有什么特点？','何时建成？','怎么修缮？','What are its features?','When was it built?','How was it restored?'],
 li:['为什么叫这个名字？','全长多少？','老街在哪里？','Why this name?','How long is the road?','Where is it?']
}
const tr=(a,b)=>S.en?b:a
async function audioInput(blob){
 if(!blob.size||blob.size>14*1024*1024)throw new Error(tr('请换一段短录音。','Choose a short recording.'))
 const ctx=new AudioContext()
 try{
  const a=await ctx.decodeAudioData(await blob.arrayBuffer())
  if(a.duration>30||a.duration<.3)throw new Error(tr('请说一句话，最长30秒。','Record a question of up to 30 seconds.'))
  const offline=new OfflineAudioContext(1,Math.floor(a.duration*16000),16000)
  const src=offline.createBufferSource()
  src.buffer=a;src.connect(offline.destination);src.start()
  const pcm=(await offline.startRendering()).getChannelData(0)
  return Int16Array.from(pcm,n=>Math.max(-32768,Math.min(32767,Math.round(n*32767))))
 }catch(e){if(e.name==='EncodingError')throw new Error(tr('未能听清，请换一段录音。','Try another recording.'));throw e}
 finally{await ctx.close()}
}
export async function mount(sub,data,seq){
 library=library||await call('/api/tour')
 if(S.turn!==seq)return
 const {sites,references}=library
 if(!sub)sub=S.site?.id||sites[0].id
 let site=sites.find(x=>x.id===sub)||sites[0]
 let result=null,question='',isFull=false,rec=null,stream=null,countdown,disposed=false,active=0,request=0,deep=false
 const language=()=>tr('zh','en')
 let voice=new Audio(),playList=[],index=0
 const history=S.tourHistory??=[]
 const title=(x=site)=>tr(x.name,x.en)
 const menu=()=>sites.map((x,i)=>`<a href="#tour/${x.id}" class="tourSpot" aria-current="${x.id===site.id?'true':'false'}" data-to="${x.id}"><span>${pad(i+1)}</span>${h(title(x))}${x.id===site.id?I('Volume2',17):''}</a>`).join('')
 function updateInfo(){
   S.site={id:site.id,name:site.name,style:site.style}
   document.title=title()+' · '+tr('听老街','Walking tour')+' · 江岸拾光'
   if(location.hash!=='#tour/'+site.id)window.history.replaceState(window.history.state,'','#tour/'+site.id)
 }
 function view(){
   updateInfo()
   if(S.walk||S.en)prepareNext('press','album-picker','drawing')
   main.innerHTML=`<div class="shell tour ${S.en?'foreign':''}" lang="${S.en?'en':'zh-CN'}">
    ${walkBar(0)}
    <div class="tourHead"><div class="row gap16"><h1>${tr('听老街','Walking tour')}</h1><span class="muted small">${tr('十栋建筑 · 两处街巷','10 buildings · 2 streets')}</span></div>
    <div class="row flexible">${button('citations','BookOpen',tr('出处册','Sources'),'text-btn')}${button('language','Languages',tr('English','中文'),'btn ghost slim')}</div></div>
    <div class="tourLayout">
    <aside class="guideNav"><div class="tShelf">${I('Map',19)} ${tr('街巷目录','Places')}</div>${menu()}</aside>
    <button class="mobilePlaces" data-action="spots">${I('Map',18)} ${tr('换一处','Choose a place')} ${I('ChevronDown',16)}</button>
    <div class="tourPaper panel">
     <header class="tourIntro">
      <div class="tourHeading"><div class="eyebrow">${tr('第'+cnNum(sites.indexOf(site)+1)+'篇　·　'+site.tag,'STOP '+pad(sites.indexOf(site)+1))}</div>
      <h2>${h(title())}</h2><p>${h(tr(site.theme,site.name))}</p>
      <div class="row flexible"><button type="button" class="btn red" data-action="play"></button>${button('stop','Square',tr('停止','Stop'),'text-btn','hidden')}<span class="listenHint muted small"></span></div>
      ${S.walk?button('make','Nib',tr('做明信片','Make a postcard'),'btn red walkMake'):''}
      </div>
      <div class="guideArt">${pic(site.id)}${mark(tr('AI生成 · 意象图','AI illustration'))}</div>
     </header>
     <section class="listener">
       <form id="ask" class="row">
         <div class="listenBox"><label class="sr-only" for="question">${tr('问老街','Ask a question')}</label><input id="question" name="q" maxlength="360" type="text" autocomplete="off" placeholder="${tr('想知道什么？打字或录音','Type or record a question')}" value="${h(question)}" required>
         ${ib('speak','Mic',tr('录音提问','Record'))}${ib('sound-file','Upload',tr('导入录音','Audio file'))}<input type="file" id="soundFile" accept="audio/*,.wav,.mp3,.m4a,.webm" hidden>
         </div><button id="submitQ" class="btn" type="submit">${I('Send',16)}${tr('提问','Ask')}</button>
       </form>
       <div id="listenState" role="status" hidden></div>
       <div class="small muted top8">${tr('录音上传转成文字，处理后不保存。','Audio is uploaded for transcription, then discarded.')}</div>
       <div class="listenerOpts row between flexible">
       <div class="row flexible" id="suggestions">${prompts[site.id].slice(S.en?3:0,S.en?6:3).map(q=>button('prompt','',q,'questionChip')).join('')}</div>
       <div class="row gap16">${history.length?button('past','History',tr('刚才问过','Earlier'),'text-btn small'):''}<label class="consent creatorOnly"><input type="checkbox" id="deep" ${deep?'checked':''}>${tr('深入查找','Online lookup')}</label>${button('linkAccount','Brush',tr('连接创作','Connect'),'text-btn small noCreator')}</div>
       </div>
     </section>
     <div class="tourTail"><div class="row flexible">${has(22)&&!S.walk?button('make','Nib',tr('做成文创','Create a souvenir'),'btn ghost slim'):''}${has(24)?button('invite','Pass',tr('约人同游','Plan a walk'),'text-btn'):''}</div>
     <button class="text-btn" data-action="next">${tr('下一处','Next')}　${h(title(sites[(sites.indexOf(site)+1)%sites.length]))} ${I('ArrowRight',17)}</button></div>
     <article id="readHere" aria-live="polite"></article>
    </div></div></div>`
   read()
 }
 const lines=()=>result?result.lines:site.facts.map(f=>({...f,text:f[language()]}))
 function read(){
   const list=lines()
   const refs=[...new Set(list.flatMap(l=>l.refs))]
   const showList=result||isFull?list:list.slice(0,3)
   const sourceId=k=>refs.indexOf(k)+1
   $('#readHere').innerHTML=`<div class="row between flexible readHeader">
   <h3>${result?h(question):tr('街角讲解','Listen & read')}</h3>
   ${result?button('reset','Undo2',tr('回到讲解','Full story'),'text-btn'):''}</div>
   ${result?.reason?`<div class="small muted">${tr('在线讲解未完成，已查阅史料册。','Using the source book.')}</div>`:result?.narration?`<div class="tourStory" lang="${result.en?'en':'zh'}"><p>${h(result.narration[result.en?'en':'zh'])}</p><small>${tr('据下列史料整理 · AI生成','AI summary based on the sources below')}</small></div><b class="readSub">${tr('原始讲解与出处','Evidence and sources')}</b>`:''}
   <div class="spoken" lang="${result?.en?'en':language()}">${showList.length?showList.map(l=>`<p data-line="${l.id}">${h(l.text)}${l.refs.map(k=>`<button data-action="ref" data-ref="${h(k)}" title="${h(references[k].title)}" aria-label="${tr('出处','Source')} ${sourceId(k)}">〔${sourceId(k)}〕</button>`).join('')}</p>`).join(''):`<p data-line="unknown">${h(result?.empty)}${result?.en?'<small>　暂无确切资料</small>':''}</p>`}</div>
   ${!result&&list.length>3?button('expand',isFull?'Minimize':'ChevronDown',isFull?tr('收起','Show less'):tr('展开全文','Read more'),'text-btn'):''}
   ${refs.length?`<div class="footnotes">${refs.filter(k=>showList.some(l=>l.refs.includes(k))).map(k=>`<button data-action="ref" data-ref="${h(k)}"><span>〔${sourceId(k)}〕</span>${h(references[k].unit)} · ${h(references[k].title)} ${I('ArrowUpRight',14)}</button>`).join('')}</div>`:''}`
   indicator()
 }
 function indicator(){
  if(disposed||!$('[data-action=play]'))return
  const playing=playList.length&&!voice.paused
  $('[data-action=play]').innerHTML=playing?I('Pause')+tr('暂停','Pause'):I('Horn',24)+(playList.length?tr('继续听','Resume'):result?.narration?tr('听史料','Play sources'):result?tr('听回答','Play answer'):tr('听讲解','Listen'))
  $('[data-action=stop]').hidden=!playList.length
  $('.listenHint').textContent=playList.length?pad(index+1)+' / '+pad(playList.length):tr('AI配音','AI narration')
  $$('[data-line]').forEach(p=>p.classList.toggle('speaking',p.dataset.line===playList[index]))
 }
 function stop(){
  voice.pause();voice.removeAttribute('src');playList=[];index=0;indicator()
 }
 async function startLine(){
  if(!playList[index]||disposed)return stop()
  const line=playList[index]
  if(!isFull&&!result&&index>=3){isFull=true;read()}
  voice.src='/sound/'+((result?.en??S.en)?'en':'zh')+'-'+line+'.mp3'
  try{await voice.play();indicator()}catch(e){if(!disposed&&e.name!=='AbortError'){stop();toast(tr('请再点一次播放。','Press play to listen.'),true)}}
 }
 voice.onended=()=>{index++;startLine()}
 voice.onpause=indicator;voice.onplay=indicator
 async function play(){
   if(rec?.state==='recording')return
   if(!voice.paused)return voice.pause()
   if(playList[index])return voice.play()
   playList=lines().map(l=>l.id)
   if(!playList.length)playList=['unknown']
   index=0;await startLine()
 }
 const announce=(text='')=>{if(disposed)return;const t=$('#listenState');t.textContent=text;t.hidden=!text}
 function endStream(){clearInterval(countdown);stream?.getTracks().forEach(x=>x.stop());stream=null}
 function stopMic(skip=false){
   if(skip)active++
   if(rec?.state==='recording')rec.stop()
   endStream()
 }
 async function transcribe(blob){
   const code=++active
   const mic=$('[data-action=speak]')
   mic.disabled=true;$('#submitQ').disabled=true
   announce(tr('正在听写…','Transcribing…'))
   try{
    const pcm=await audioInput(blob)
    if(disposed||active!==code)return
    const {text}=await post('/api/listen',pcm,{raw:true})
    if(disposed||active!==code)return
    if(!text.trim())throw new Error(tr('没有听清，请再说一遍。','Please try recording again.'))
    const q=text.trim().slice(0,120),edited=q.replace(/(?:华工|八公|巴工|巴宫|八工|罢工|拔工|巴供|八宫|八供|八工|巴宫)(?:房子|房址|坊子)/g,'巴公房子').replace(/(?:古得|古德|谷德|骨德)(?:寺|市|四|式)/g,'古德寺').replace(/(?:梨|李|黎)黄(?:陂|坡|皮|北|杯)路/g,'黎黄陂路').replace(/大[志知智]门(火车)?站/g,'大智门火车站')
    $('#question').value=edited
    announce(edited===q?tr('已听写，核对后点“提问”。','Check the text, then press Ask.'):tr('已按地名校正，请核对后点“提问”。','Check the place name, then press Ask.'))
    $('#question').focus()
   }catch(e){if(!disposed)announce(e.message)}
   finally{if(active===code&&!disposed){mic.disabled=false;$('#submitQ').disabled=false}}
 }
 async function speak(){
  if(rec?.state==='recording'){stopMic();return}
  stop()
  const b=$('[data-action=speak]')
  b.disabled=true
  try{
   const code=++active
   if(!navigator.mediaDevices||!window.MediaRecorder)throw new Error()
   stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,channelCount:1}})
   if(code!==active||disposed){endStream();return}
   const parts=[]
   rec=new MediaRecorder(stream)
   rec.ondataavailable=e=>{if(e.data.size)parts.push(e.data)}
   rec.onstop=()=>{if(disposed||active!==code)return;endStream();b.classList.remove('listening');b.innerHTML=I('Mic',19);b.setAttribute('aria-label',tr('录音提问','Record'));transcribe(new Blob(parts,{type:rec.mimeType}))}
   rec.start();b.classList.add('listening');b.innerHTML=I('Square',18);b.setAttribute('aria-label',tr('停止录音','Stop recording'))
   let sec=25
   const tick=()=>{announce(tr('正在录音 · 再点一下结束　','Recording · Press to finish　')+sec+'s');if(sec--<=0)stopMic()}
   tick();countdown=setInterval(tick,1000)
  }catch{endStream();announce(tr('请允许麦克风，或点旁边的上箭头导入录音。','Allow microphone access or upload an audio clip.'))}
  finally{b.disabled=false}
 }
 function citations(id){
   const list=id?[id]:Object.keys(references)
   modal(tr('资料出处','Sources'),`<div class="citationList">${list.map(k=>{const x=references[k];return `<section><div class="muted small">${h(x.unit)}</div><h3>${h(x.title)}</h3><p>${h(x.where)}</p><a class="text-btn" href="${h(x.url)}" target="_blank" rel="noopener noreferrer">${tr('看原文','View source')} ${I('ExternalLink',16)}</a></section>`}).join('')}</div><div class="row between flexible top16"><small class="muted">${tr('核对日','Checked')} 2026-12-18</small><a class="btn ghost slim" href="/api/citations" download>${I('Download')}${tr('下载出处册','Save citations')}</a></div>`)
 }
 async function ask(raw,autoplay=true){
   const q=raw.trim()
   if(!q||$('#submitQ').disabled)return
   if(rec?.state==='recording'){stopMic();return}
   const mine=++request
   stop();announce()
   await busy($('#submitQ'),tr('查找','Looking'),async()=>{
    $('#question').value=q
    const reply=await post('/api/ask',{q,id:site.id,en:S.en,deep,previous:deep&&result?.via==='search'?question:''})
    if(disposed||mine!==request)return
    if(reply.reason==='limit')toast(tr('创作额度不足，已改查史料册。','Using the source book. Usage limit reached.'),true)
    site=sites.find(s=>s.id===reply.id)||site
    question=q;result=reply
    history.unshift({q,reply});history.splice(12)
    isFull=false;view()
    if($('#readHere').getBoundingClientRect().top>innerHeight*.64)$('#ask').scrollIntoView({block:'start',behavior:'smooth'})
    if(autoplay)play()
   })
 }
 function select(id){
   if(site.id===id&&!result){close();return}
   close();request++;stop();stopMic(true);site=sites.find(s=>s.id===id)||site;isFull=false;result=null;question=''
   view();window.scrollTo({top:0,behavior:'smooth'})
 }
 main.onsubmit=e=>{e.preventDefault();ask($('#question').value)}
 main.onchange=async e=>{
   if(e.target.id==='soundFile'&&e.target.files?.[0]){stopMic(true);stop();const f=e.target.files[0];e.target.value='';await transcribe(f)}
   if(e.target.id==='deep'){
    deep=e.target.checked&&await confirmBox(tr('深入查找','Online lookup'),tr('经已连接的电脑交给 Claude 处理公开问题、上一问及史料。录音不发给 Claude。请勿输入个人资料。','Claude will receive the current and previous questions and public sources through your connected computer. Claude does not receive audio. Keep personal information out.'),tr('同意开启','Enable'))
    e.target.checked=deep
   }
 }
 main.onclick=async e=>{
   const el=e.target.closest('[data-action],[data-to]');if(!el)return
   const {action,to,ref}=el.dataset
   if(to){e.preventDefault();select(to);return}
   switch(action){
    case 'spots':modal(tr('换一处','Places'),'<div class="tourList">'+menu()+'</div>','',d=>{$$('[data-to]',d).forEach(n=>n.onclick=e=>{e.preventDefault();select(n.dataset.to)})});break
    case 'next':select(sites[(sites.indexOf(site)+1)%sites.length].id);break
    case 'language':{
     stopMic(true);stop();request++;changeLanguage(!S.en)
     if(result){result={...result,en:S.en,empty:tr('暂无确切资料','No reliable information is available.'),lines:result.lines.map(l=>({...l,text:sites.flatMap(x=>x.facts).find(f=>f.id===l.id)?.[language()]||l.text}))}}
     view();break
    }
    case 'play':await play();break
    case 'stop':stop();break
    case 'ref':citations(ref);break
    case 'citations':citations();break
    case 'expand':isFull=!isFull;read();if(!isFull)$('#readHere').scrollIntoView({block:'start'});break
    case 'speak':await speak();break
    case 'sound-file':$('#soundFile').click();break
    case 'prompt':await ask(el.textContent);break
    case 'reset':stop();result=null;question='';isFull=false;view();break
    case 'past':modal(tr('刚才问过','Earlier'),`<div class="recentQs">${history.map(({q},i)=>`<button data-history="${i}">${I('History',16)}${h(q)}</button>`).join('')}</div>`,'',d=>$$('[data-history]',d).forEach(b=>b.onclick=()=>{const item=history[b.dataset.history];close();stop();stopMic(true);site=sites.find(x=>x.id===item.reply.id);question=item.q;result=item.reply;changeLanguage(result.en);view()}));break
    case 'make':go('press',S.draft?.site===site.id?S.draft:{theme:site.name,site:site.id,style:site.style,kind:'card'});break
    case 'invite':go('event/new',{theme:site.name,site:site.id,style:site.style,series:seriesOf({site:site.id}),format:'walk',from:'tour/'+site.id});break
   }
 }
 S.release=()=>{disposed=true;request++;stopMic(true);stop();voice.onended=null}
 view()
 if(data?.play)play()
}
