import {$,h,I,modal,toast,call,post,close,busy,button,copy,confirmBox} from './shared.mjs'
import {S,go} from './state.mjs'
import {startWalk,prepareNext} from './walk.mjs'
import {t} from './language.mjs'
const steps=[
 ['听红砖楼','听巴公房子的来历','开始听'],
 ['做明信片','挑一扇红砖拱窗，印成卡片','看成品'],
 ['办亲子游','定时间和地点，发海报收报名','试办一场'],
 ['查图案','用四张样图试查生成标识','试用样图']
]
export function journey(){
 prepareNext('tour')
 const names=S.en?[
  ['Listen','The story of Bagong House','Play'],
  ['Postcard','Make a red brick souvenir','Preview'],
  ['Family walk','Try planning a walk','Plan'],
  ['Image check','Practice with four samples','Check']
 ]:steps
 const d=modal(t('带孩子逛一次汉口','A walk in Hankou'),`<div class="tripIntro"><img src="/api/album/red.jpg" alt="${t('红砖拱窗','Red brick arch')}"><p>${t('听一段巴公房子的故事，把红砖拱窗印成明信片，再检查自己的作品。','Hear the story of Bagong House, turn a red brick arch into a postcard and check the result.')}</p></div>
 ${button('beginTrip','ArrowRight',t('开始体验','Start the walk'),'btn red full beginTrip')}
 <h3 class="shortcutTitle">${t('也可以单独试','Or try one part')}</h3>
 <div class="sampleWays">${names.map(([title,text,act],i)=>`<button class="sampleWay" data-step="${i}"><i>${S.en?i+1:'壹贰叁肆'[i]}</i><b>${title}</b><small>${text}</small><span class="text-btn">${act} ${I('ArrowRight',14)}</span></button>`).join('')}</div>
 <p class="small muted">${t('试办活动不会自动开放报名。','Trying the planner does not open registration.')}</p>`,'medium-dialog tripDialog')
 $('[data-action=beginTrip]',d).onclick=startWalk
 for(const b of d.querySelectorAll('[data-step]'))b.onclick=()=>{
  const i=+b.dataset.step
  if(i===0)go('tour/bagong',{play:true})
  if(i===1)go('press/bagong.0')
  if(i===2)go('event/new',{theme:'巴公房子亲子走读',site:'bagong',format:'walk',style:0,cap:12,duration:90,venue:''})
  if(i===3)go('check',{trials:true})
 }
}
export function deskInfo(){
 const full=!!(S.desk.credits?.length||S.desk.works?.length||S.desk.arts?.length||S.desk.events?.length)
 return `<div class="deskInfo"><small>${full?t('请先保存取回码，换手机也能接着用。',"Keep a recovery code to open this desk on another device."):t('旧书案可用取回码打开。',"Use a recovery code to open an existing desk.")}</small><div class="row gap16 flexible">${full?button('giveKey','Bookmark',t('存取回码',"Get code"),'text-btn'):''}${button('restore','RefreshCw',t('取回书案',"Restore"),'text-btn')}${full?button('leave','',t('退出书案',"Sign out"),'text-btn'):''}</div></div>`
}
export async function deskActions(action){
 if(action==='giveKey'){
  if(!await confirmBox(t('存取回码',"Get code"),t('持码人能查看和修改你的作品、活动及报名名单。请私下保存。取回码换新后，旧码立即失效。',"Anyone with the code can view and change your designs, events and guest lists. Keep it private. Generating a new code replaces the old one immediately."),t('生成取回码',"Get code")))return
  const {code}=await post('/api/desk/key',{confirm:true})
  const d=modal(t('请妥善保管',"Keep this private"),`<p>${t('只显示这一次。换设备时，点“我的书案”中的“取回书案”。','Shown once. On another device, select Restore in My desk.')}</p>
  <div class="pinSheet top16"><strong>${h(code)}</strong>${button('copyKey','Copy',t('复制取回码',"Copy code"),'text-btn')}</div>
  <p class="note top16">${t('不要把它发给参加者。报名只需发报名码。','Share the invitation with guests. Keep this recovery code private.')}</p>`,'small-dialog')
  $('[data-action=copyKey]',d).onclick=()=>copy(code)
 }
 if(action==='restore'){
  const d=modal(t('取回书案',"Restore"),`<form id="openShelf"><label class="field"><span>${t('取回码','Recovery code')}</span><input id="shelfKey" maxlength="60" required autocomplete="off" type="password" placeholder="${t('输入保存的取回码','Enter your code')}"></label>
   <p class="note top16">${t('打开后切换到另一份书案。原书案需凭原取回码找回，切换前请先保存。','Before switching desks, save the code for this one so you can get back.')}</p>
   <div class="row end top16"><button type="submit" class="btn red">${t('取回书案','Restore')}</button></div></form>`,'small-dialog')
  $('#openShelf',d).onsubmit=e=>{
   e.preventDefault()
   busy($('[type=submit]',d),t('打开中',"Opening…"),async()=>{
    await post('/api/desk/restore',{code:$('#shelfKey',d).value})
    location.reload()
   })
  }
 }
 if(action==='leave'&&await confirmBox(t('退出书案',"Sign out"),t('请确认已经保存取回码，否则退出后可能无法再打开这份书案。已开放的活动会继续接受报名。',"Save your recovery code first. You may lose access without it. Open events will keep accepting reservations."),t('退出书案',"Sign out"),true)){
  await post('/api/desk/leave',{confirm:true})
  location.reload()
 }
}
