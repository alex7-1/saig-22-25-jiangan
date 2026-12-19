import {$,h,I,modal,toast,call,post,close,busy,button,copy} from './shared.mjs'
import {S,status} from './state.mjs'
const accountLabel=a=>({ok:'已接通',ready:'可用',off:'未连接',login:'未连接',network:'连接中断',limit:'额度不足',access:'暂未开通',error:'需重试',image:'未取到图',format:'需重试'}[a]||'请重试')
let version=0
function connected(callback){
 if(S.status.models.linked===false)return
 close()
 callback?.()
 toast('已连接，可使用自己的额度。')
}
export async function connect(callback){
 const v=++version
 const m=(await status()).models
 const d=modal('电脑连接',`<div class="prose pairing">
 <h3>${m.linked?'已连到你的电脑':'使用已登录的电脑'}</h3>
 <p>${m.linked?'只消耗你本人账户的额度。':'手机「画一张」可直接使用。自定画面要求、策划和深入查找可选用自己的电脑。'}</p>
 <div class="pairService">文字 · ${h(m.writer?.model||'Claude Opus 5.5')}　绘图 · ChatGPT · ${h(m.model)} · 高</div>
 ${m.linked?`<div class="statusline"><span>文字 · ${accountLabel(m.text)}</span><span>绘图 · ${accountLabel(m.art)}</span><span>复核 · ${accountLabel(m.vision)}</span></div>
 <p>${m.account==='limit'?'账户可用额度不足，请先查看用量。':'连接最多持续六小时。用完请断开，或关闭电脑上的连接窗口。'}</p>
 <div class="row end top16">${button('unpair','','断开连接','btn ghost danger')}</div>`:`
 <ol class="pairSteps"><li>文字用 Claude：在 Windows 电脑设好自己的 Claude 模型密钥（见连接器说明）。绘图和复核用 ChatGPT：打开 Codex（官方电脑客户端），用自己的账户登录。</li>
 <li><a href="/creator.zip" class="text-btn" download>下载连接器 ${I('Download',16)}</a>　解压后双击「连接.cmd」。</li>
 <li>点下方按钮，把连接码输入电脑窗口。</li></ol>
 <p class="note">只连接自己的账户和浏览器。请勿转发连接码，也不要替他人输入。网站不接收账户密码。</p>
 <div id="pairing" class="row center top20 flexible">${button('makePin','Link','取连接码','btn red')}</div>`}
 </div>`,'small-dialog')
 const stop=$('[data-action=unpair]',d)
 if(stop)stop.onclick=()=>busy(stop,'断开中',async()=>{await post('/api/connect/stop');await status();close();callback?.();toast('已断开连接。')})
 const make=$('[data-action=makePin]',d)
 if(make)make.onclick=()=>busy(make,'准备中',async()=>{
  const {code,expires}=await post('/api/connect/pair',{consent:true})
  const box=$('#pairing',d)
  if(!box||!d.open||version!==v)return
  box.innerHTML=`<div class="pinSheet"><strong>${h(code)}</strong>${button('pinCopy','Copy','复制','text-btn')}<p role="status">五分钟内有效，等待电脑连接</p></div>`
  $('[data-action=pinCopy]',box).onclick=()=>copy(code)
  const until=Date.now()+expires*1000
  async function poll(){
   if(!d.open||!box.isConnected||version!==v)return
   if(Date.now()>until){await connect(callback);toast('连接码已过期，请重新获取。',true);return}
   try{
    const c=await call('/api/connection')
    if(!d.open||!box.isConnected||version!==v)return
    if(c.linked){S.status.models=c;connected(callback);return}
   }catch{}
   setTimeout(poll,2600)
  }
  setTimeout(poll,1800)
 })
}
export async function help(callback){
 const m=(await status()).models
 if(S.en){
  const helpDialog=modal('Help & privacy',`<div class="prose">
   <h3>From a story to a postcard</h3>
   <p>Pick a place and choose Listen. Open Sources to see the original references. Select Create a souvenir to use artwork from that stop.</p>
   <p>Choose your product and motif. Caption changes the short line on your design. The place name and imprint are printed in Chinese unless you edit the title. Choose Save to keep the design in My desk, or Download for a PNG or print PDF.</p>
   <p>Draw uses a public motif and season. When new art is unavailable, the studio makes a seasonal print. Options lets you import your own ChatGPT artwork. Keep the AI label and check permissions before sharing.</p>
   <h3>What stays private</h3>
   <p>This browser can access your desk on the website. Keep its recovery code private. Drafts may stay in this tab for 90 minutes. Artwork you import is saved when you confirm. Guests can see illustrations on shared invitations.</p>
   <p>Tickets are separate from My desk. Saving a ticket remembers the invitation in this browser until one day after the event. Keep downloaded tickets private. The host can see the guest list. Registration details are cleared seven days after the event.</p>
   <p>Voice questions and images sent for checking are processed without retaining the originals. Optional connected tools share the content you approve with Claude for text and ChatGPT for drawing and image checks. Keep personal information out of your inputs.</p>
   <div class="row between flexible top16">${button('pairFromHelp','Brush','Computer tools · 中文','btn ghost slim')}</div>
   <small>Jiang’an · ${h(S.status.version)} · AI illustrations and narration</small></div>`,'medium-dialog')
  $('[data-action=pairFromHelp]',helpDialog).onclick=()=>connect(callback)
  return
 }
 const d=modal('使用与隐私',`<div class="prose">
 <h3>我能做什么</h3>
 <p><b>听老街</b>　选一个地方，听普通话或英语讲解，可以打字、录音提问。点“出处”查原文。开放和票务以场馆当日公布为准。</p>
 <p><b>做文创</b>　选好图案点「画一张」，画好就能做明信片、布袋印花或冰箱贴。点「画法」可以选春夏秋冬，或导入自己的画稿。画室忙、休息或本周新绘用完时，会用原画和时令花纹套印。</p>
 <p><b>办活动</b>　填时间、集合地和人数，生成海报。确认场地后，点“开放报名”，把报名码发给朋友。时间为北京时间。</p>
 <p><b>我的票</b>　报名后点「存入场票」，再从同一浏览器的首页找票。只记活动入口，结束一天后移出。移出列表不退票。换机前可下载票图，请勿转发。</p>
 <p><b>查作品</b>　查图片上的文字和文件里的生成标识，登记素材来源。没查到也可能有遗漏，请在发布前人工核对。</p>
 <h3>谁能看到</h3>
 <p>书案记录保存在网站。此浏览器持有你的访问凭证，请勿在公用电脑上保存。换设备前，请在“我的书案”保留取回码。报名入口只公开本场活动信息，名单仅主办方可见，活动结束七天后自动清除报名明细。</p>
 <p>录音和待查原图只为本次上传处理，不留原件。请只使用有权公开的作品，勿填写个人信息。你同意定制、润色或深入查找时，所选内容会经已连接的电脑交给 Claude；同意另绘或看图复核时交给 ChatGPT。不会发送报名名单。</p>
 <p>选图时，确认「用这张」后原图存入私人书案。用于公开活动时，报名者能看到海报插图。本标签页可暂存草稿 90 分钟。</p>
 <p><b>画一张</b>　画室按江岸画册和时景创作，题名和短句只用于本站排版。画好会放入你的书案。</p>
 <div class="row between flexible top16"><span>电脑工具 · ${m.linked?'已连接':'选用'}</span>${button('pairFromHelp','Brush',m.linked?'管理连接':'电脑连接','btn ghost slim')}</div>
 <small>江岸拾光　${h(S.status.version)}　·　插画与配音由AI生成</small></div>`,'medium-dialog')
 $('[data-action=pairFromHelp]',d).onclick=()=>connect(callback)
}
