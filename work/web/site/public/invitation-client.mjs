import {validInvitation} from './invitation-options.mjs'
// 画室确认暂时无法拟稿时只用本页预写文字，保留原因，不更改请求和限额。
const samples=[
 {yuan:'燕子飞回朱窗啦！来《朱窗归燕》前挑一扇窗，咱们一起找找春天藏在哪儿。',
  wen:'邀你同赏《朱窗归燕》。从一道朱红窗棂看起，循着燕子的去向，慢慢读这幅春景。',
  meng:'想邀你在《朱窗归燕》前坐一会儿。红窗半开，燕子归来，我们也聊聊想念的家。',
  qiao:'《朱窗归燕》里，燕子先到，春天后到，还是反过来？来陪我看画，找个答案。'},
 {yuan:'今晚一起逛《一渡江月》吧！跟着一道月光过江，看看谁先找到画里的渡船。',
  wen:'邀你同赏《一渡江月》。沿着江岸望向远处，看看一轮明月如何把两岸连在一起。',
  meng:'想和你一起看《一渡江月》。江水很轻，月色很慢，给自己留一会儿安静的时间吧。',
  qiao:'一轮月亮怎么坐两条船？来《一渡江月》前找找，江上一个，水里也有一个。'},
 {yuan:'来《茶香入笺》前碰个面吧！一起挑一片喜欢的茶叶，把今天的好心情写进小笺。',
  wen:'邀你细看《茶香入笺》。从杯沿到纸面，一起品读一盏茶与一封信里的心意。',
  meng:'想邀你看看《茶香入笺》。隔着一张纸，仿佛也能闻到茶香。看完，给惦记的人写两句吧。',
  qiao:'茶香能装进信封吗？来《茶香入笺》前做个小试验。看完画，猜猜我想寄给谁。'}
]
const unavailable=new Set(['network','busy','limit','budget','rest','meter','login','changed','access','install'])
function sample(style,tone,data){
 return {text:samples[style][tone]+'\n预写邀请 · 本次未新生成\n'+(data.error||'画室暂时休息，请稍后再试。'),source:'sample'}
}
const newId=()=>btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32)))).replaceAll('+','-').replaceAll('/','_').replaceAll('=','')
// 点击本身即为本次拟稿，不要求配对、跳页或再次确认。不读取书案字段。
export async function askInvitation({style,tone},{fetcher=fetch,sleep=ms=>new Promise(r=>setTimeout(r,ms)),clock=Date.now,id=newId()}={}){
 if(!validInvitation(style,tone))throw Error('请重新选择画题和语气。')
 const until=clock()+350000
 async function read(method){
  const r=await fetcher('/api/studio/invitation'+(method==='GET'?'/'+id:''),{
   method,credentials:'same-origin',redirect:'error',cache:'no-store',signal:AbortSignal.timeout(12000),
   headers:{'X-Jiang-An':'studio',...method==='POST'?{'Content-Type':'application/json'}:{}},
   ...method==='POST'?{body:JSON.stringify({id,style,tone})}:{}
  })
  const data=await r.json()
  if(!r.ok&&(r.status===503||r.status===409)&&unavailable.has(data?.reason))return {stage:'error',reason:data.reason,error:data.error}
  if(!r.ok)throw Object.assign(Error(data.error||'画室暂时连不上，请稍后再试。'),{response:true})
  return data
 }
 let data
 try{data=await read('POST')}catch(e){if(e.response)throw e}
 while(clock()<until){
  if(data?.stage==='done'&&typeof data.copy==='string'&&data.copy.trim())return {text:data.copy+'\nAI生成辅助'}
  if(data?.stage==='error'&&unavailable.has(data.reason))return sample(style,tone,data)
  if(data?.stage==='error')throw Error(data.error||'这次未能拟好，请再试一次。')
  await sleep(1200)
  try{data=await read('GET')}catch(e){if(e.response)throw e}
 }
 throw Error('画室暂时未能完成，请稍后再试。')
}
