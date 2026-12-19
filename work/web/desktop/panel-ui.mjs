let auth=location.hash.slice(1)
if(auth)history.replaceState(null,'','/')
let permit=''
try{permit=sessionStorage.getItem('jiang-an.panel')||''}catch{}
const $=q=>document.querySelector(q)
const card=$('#card'),stop=$('[data-act=stop]')
const mark='<img class="mark" src="/mark.svg" alt="">'
const label=s=>String(s||'').replace(/[<>"'&]/g,'')
const action=(a,t,c='')=>'<button type="button" class="'+c+'" data-act="'+a+'">'+t+'</button>'
const row=(...children)=>'<div class="row">'+children.join('')+'</div>'
const notes={
 changed:'电脑登录的账户有变化，请切回本人的 ChatGPT 账户。',login:'请打开电脑里的 Codex，用本人的 ChatGPT 账户登录。',access:'暂时无法使用指定的模型，请检查账户。',install:'未找到 Codex 电脑客户端。',limit:'ChatGPT 额度暂时用完，请查看账户用量。',error:'请检查电脑上的登录情况，再试一次。',network:'暂时连不上创作服务，请稍后重试。'
}
let stopped=false,timer,codeURL='',lastKey='',mode='',data={},working=false
async function api(path,body={}){
 const r=await fetch('/'+path,{method:'POST',headers:{'X-Jiang-An-Panel':'1','X-Jiang-An-Control':permit,'Content-Type':'application/json'},cache:'no-store',credentials:'omit',body:JSON.stringify(body)})
 if(!r.ok)throw Object.assign(Error('请稍后再试。'),{code:r.status})
 return path==='ticket'?r.blob():r.json()
}
const steps=(...items)=>items.map((s,i)=>'<div class="step"><b>'+['壹','贰','叁'][i]+'</b><span>'+s+'</span></div>').join('')
function screen(key,title,info,body){
 if(lastKey===key)return false
 if(codeURL){URL.revokeObjectURL(codeURL);codeURL=''}
 lastKey=key
 $('#title').textContent=title
 $('#steps').innerHTML=info
 card.innerHTML=body
 return true
}
function off(reason){
 stopped=true;clearTimeout(timer);stop.hidden=true
 permit=''
 try{sessionStorage.removeItem('jiang-an.panel')}catch{}
 $('#dot').classList.remove('on')
 $('#link').textContent=reason
 $('#model').textContent=''
 $('#msg').textContent=''
 screen('off'+reason,reason,'<p>手机画图可直接进入网站。管理新绘请在本机双击「江岸拾光-打开画室」。</p>',mark+'<h2>江岸拾光</h2><p class="fine">手机画图 · 本机管理</p>'+(reason==='请从本机启动'?row(action('new-screen','申请本机核验','plain')):''))
}
async function askDesktop(){
 const ticket=await api('new-screen')
 screen('new-screen','等候本机核验','<p>只有本人可以管理画室。也可直接双击「江岸拾光-打开画室」。</p>',mark+'<h2>正在核对窗口</h2><p class="fine">窗口标记</p><samp id="screenLabel">'+label(ticket.fingerprint)+'</samp>')
 const until=Date.now()+150000
 while(Date.now()<until){
  await new Promise(r=>setTimeout(r,1400))
  const reply=await api('check-screen',ticket)
  if(!reply.permit)continue
  permit=reply.permit
  try{sessionStorage.setItem('jiang-an.panel',permit)}catch{}
  stopped=false;working=false;load();return
 }
 off('请从本机启动')
}
function edition(d){
 const log=d.accounting||{}
 const status={budget:'本周新绘已到停画线',meter:'等候用量核对',rest:'等候额度重置',...notes}
 const fresh=d.online&&d.state==='ready'
 $('#model').textContent='ChatGPT · '+d.model+' · 高'
 $('#hint').textContent='可关闭此页。新绘需要电脑在线、不休眠。重启后双击「江岸拾光-打开画室」。'
 if(mode==='forget'||mode==='stop'){
  const end=mode==='stop'
  screen('confirm'+mode,end?'停止新绘？':'移除本人授权？','<p>'+(end?'访客仍可使用画笺套印。':'原手机仍能选景画图，以后无法再填写专属画面要求。')+'</p><p>已有作品会保留。</p>',mark+(d.working?'<p class="no">当前绘图可能中断。</p>':'')+row(action('back','返回','plain'),action('do-'+mode,end?'停止画室':'移除授权','red')))
  return
 }
 const state=d.working?(d.last==='sending'?'画稿回传中':d.last==='settle'?'用量核对中':'正在新绘'):fresh?'画室已开放':'套印已开放'
 const reset=log.known?new Date(log.until).toLocaleString('zh-CN',{month:'long',day:'numeric',hour:'2-digit',minute:'2-digit'}):''
 const hint=!d.online?'画室正在重连':d.working?'画好会自动回到原书案。':fresh?'选题材、挑画风，手机点「画一张」。':status[d.state]||'新绘暂时休息'
 const change=screen('open',state,'','<img id="ticket" class="code" alt="江岸拾光公开画图二维码" hidden><div>扫码画一张 · 可分享</div>')
 $('#title').textContent=state
 const details='<p>'+label(hint)+'</p><p><strong>全站每周共用 '+Number(log.limit||5)+'%</strong></p><p class="fine">'+(log.known?
  '本周已接 '+log.count+' 次新绘。记账 '+log.spent+' 个百分点。<br>账户在 '+reset+' 重置。':'尚未读到本周用量，新绘已暂停。')+'</p><p class="fine">按全账户整数读数核对，提前留余量。到线后自动切换套印，实际用量以官方记录为准。</p>'
 const key=[hint,log.count,log.spent,reset,d.personal,d.working,d.verifying].join('|')
 if(change||$('#steps').dataset.open!==key){
  $('#steps').dataset.open=key
  $('#steps').innerHTML=details+(!d.working?row(action('retry',d.verifying?'核对中':'核对用量','plain'),d.personal?action('forget','移除本人授权','mild'):''):'')
 }
 if(change){
  const img=$('#ticket')
  api('ticket').then(b=>{
   if(img.isConnected){codeURL=URL.createObjectURL(b);img.src=codeURL;img.hidden=false}
  }).catch(()=>{lastKey=''})
 }
}
function display(d){
 data=d
 if(d.initial||d.starting){$('#link').textContent='正在核对本机';return}
 if(d.failed)return off('暂未启动')
 stop.hidden=false
 $('#dot').classList.toggle('on',!!d.online)
 $('#link').textContent=d.online?'已连到江岸拾光':'连接中断，正在重试'
 if(d.open)return edition(d)
 $('#model').textContent=d.state==='ready'?'ChatGPT · '+d.model+' · 高':'请检查创作账户'
 $('#hint').textContent=d.paired?'关闭本页仍可画图。电脑请保持开机、联网、不休眠。':'配对仅限自己的手机。请勿转发二维码和核对数字。'
 if(mode==='forget'||mode==='stop'){
  const end=mode==='stop'
  screen('confirm'+mode,end?'停止画室？':'解除配对？','<p>'+(end?'配对会保留。重新启动前，手机不能直接画图。':'原手机将不能再请这台电脑画图，下次需要重新扫码。')+'</p><p>已存画稿不会删除。</p>',
   mark+(d.working?'<p class="no">当前画稿可能无法取回。</p>':'')+row(action('back','返回','plain'),action('do-'+mode,end?'停止画室':'解除配对','red')))
  return
 }
 if(d.blocked){
  screen('blocked','先核对配对','<p>电脑与网站记录不一致。为了保护你的账户，已暂停接收画图请求。</p>',mark+'<h2>需要重新配对</h2>'+row(action('forget','解除旧配对','red')))
  return
 }
 if(!d.online||d.state!=='ready'){
  const msg=!d.online?'请检查电脑网络。画室会尝试重连。':notes[d.state]||notes.error
  screen('waiting'+msg+d.paired,'等候电脑就绪','<p>'+msg+'</p>',mark+'<h2>正在等候</h2>'+row(action('retry','重新检查'),d.paired?action('forget','解除配对','plain'):''))
  return
 }
 if(d.paired){
  const until=new Date(d.until).toLocaleDateString('zh-CN')
  const work=d.working?(d.last==='sending'?'正在回传':'正在画图'):d.last==='sent'?'已送回手机':'可以画图了'
  const note=d.working?'画好后会自动放进手机的「我的画稿」。':d.last==='sent'?'在手机上就能继续排版。':'配对有效至 '+until
  screen('paired'+work+d.until+d.last,'手机已配对',steps('用刚才扫码的浏览器打开江岸拾光。','点「做文创」，选好主题和款式。','点「画一张」，画好后自动排版。')+'<p class="fine">只接受本人手机的画图请求。关闭此页面后画室继续运行。电脑重启后，请再次双击启动。</p>',mark+'<h2>'+work+'</h2><p class="fine">'+note+'</p>'+row(action('forget','解除配对','plain')))
  return
 }
 if(d.pending){
  screen('pending'+d.stamp,'核对这六位数',steps('看一眼自己手机上的数字。','两边完全相同，再点「允许配对」。','只允许这部手机使用本人的画图额度。'),'<div class="stamp">'+label(d.stamp)+'</div><p>只确认自己手中的手机</p>'+row(action('reject','拒绝','plain'),action('approve','允许配对','red')))
  return
 }
 const changed=screen('scan'+d.code+d.scan,'请用手机扫码',steps('用自己的手机相机扫右侧二维码。','在常用浏览器打开，核对两边的数字。','在这台电脑点「允许配对」。')+'<p class="fine">只需配对一次，有效期 30 天。之后手机可以用这台电脑的 ChatGPT 额度画图。</p>',d.scan?'<img id="ticket" class="code" alt="本机一次性配对二维码" hidden><div id="left">正在准备二维码</div>':mark+'<h2>正在准备配对码</h2>')
 if(d.scan){
  if(changed){
   const image=$('#ticket')
   api('ticket').then(b=>{
    if(!image.isConnected)return
    codeURL=URL.createObjectURL(b);image.src=codeURL;image.hidden=false
   }).catch(()=>{lastKey=''})
  }
  if($('#left'))$('#left').textContent='二维码 '+Math.max(0,Math.ceil((d.expires-Date.now())/60000))+' 分钟内有效，到期自动换新'
 }
}
async function load(){
 if(stopped)return
 try{
  if(auth){
   const ticket=auth;auth=''
   const entry=await api('enter',{auth:ticket}).catch(()=>null)
   if(entry?.permit){
    permit=entry.permit
    try{sessionStorage.setItem('jiang-an.panel',permit)}catch{}
   }
  }
  if(!working)display(await api('view'))
 }catch(e){if(e.code===403)return off('请从本机启动');if(e.code===410)return off('画室已停止');$('#link').textContent='请核对本机画室是否运行'}
 if(!stopped)timer=setTimeout(load,document.hidden?6000:1300)
}
document.addEventListener('click',async e=>{
 const target=e.target.closest('[data-act]')
 if(!target||working)return
 const act=target.dataset.act
 if(stopped&&act==='new-screen'){
  working=true
  try{await askDesktop()}catch{off('请从本机启动')}finally{working=false}
  return
 }
 if(stopped)return
 if(['stop','forget','back'].includes(act)){mode=act==='back'?'':act;display(data);return}
 working=true;target.disabled=true;$('#msg').textContent=''
 const actionName=act.replace(/^do-/,'')
 try{
  const fresh=await api('action',{action:actionName,stamp:data.stamp||''})
  if(actionName==='stop')return off('画室已停止')
  mode='';display(fresh)
 }catch{$('#msg').textContent='暂未完成，请稍后重试。'}
 finally{working=false;target.disabled=false}
})
window.addEventListener('pageshow',()=>{if(!working&&!stopped&&timer){clearTimeout(timer);load()}})
load()
