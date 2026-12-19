// 站点共用一份本机账本。只有本机官方客户端能提供百分比和周界，网站无权写入或复位。
// 这是整数读数的保守停画线，不能向平台预购或锁定单幅成本。
export const weekly=5
const cycle=10080,second=1000,day=86400000
const invalid=()=>{throw Object.assign(Error('暂时读不到完整周用量。'),{reason:'meter'})}
function read(windows,now){
 if(!Array.isArray(windows)||!windows.length||windows.some(w=>!w||!Number.isFinite(w.used)||w.used<0||w.used>100||
   !Number.isSafeInteger(w.minutes)||w.minutes<=0||!Number.isSafeInteger(w.reset)||w.reset*second<=now))invalid()
 const matches=windows.filter(w=>w.minutes===cycle)
 if(matches.length!==1||matches[0].reset*second>now+7*day+120000)invalid()
 return {end:matches[0].reset*second,used:matches[0].used,full:windows.some(w=>w.used>=98)}
}
function empty(end,seen){
 return {version:1,end,seen,spent:0,rounding:0,attempts:0,active:'',before:0,settled:0,recent:[],peak:0}
}
function valid(b){
 return b&&b.version===1&&Number.isSafeInteger(b.end)&&['seen','spent','before','peak'].every(k=>Number.isFinite(b[k])&&b[k]>=0&&b[k]<=100)&&
  Number.isSafeInteger(b.attempts)&&b.attempts>=0&&[0,1].includes(b.rounding)&&Array.isArray(b.recent)&&typeof b.active==='string'&&Number.isSafeInteger(b.settled)
}
export function allowanceBook(identity,clock=Date.now){
 const record=()=>identity.read().publicEdition
 function write(b){
  if(!valid(b)||!identity.read().personal)invalid()
  identity.save({...identity.read(),publicEdition:b})
 }
 const readout=()=>{
  const b=record()
  if(!valid(b))return {limit:weekly,spent:0,cushion:0,count:0,known:false}
  return {limit:weekly,spent:b.spent,cushion:b.rounding,count:b.attempts,until:b.end,known:true,open:!!b.active}
 }
 function reconcile(windows){
  const now=clock()
  const w=read(windows,now)
  let b=record()
  if(b!==undefined&&!valid(b))invalid()
  if(!b||w.end!==b.end){
   // 较早收到未来重置时间、切换套餐和手动重置，都不能提前取得第二份额度。
   if(b&&(now<b.end||w.end<=b.end))invalid()
   b=empty(w.end,w.used)
   write(b)
  }
  if(w.used<b.seen)invalid()
  if(b.active){
   // 异常退出或上一笔未对账。不重画、不按零消耗恢复。等待完成期后至少保留一个百分点。
   if(now-b.settled<16*60000)return 'meter'
   finish(b.active,windows,true);b=record()
  }
  if(w.used>b.seen){
   // 不计入空闲时的大段个人用量。上批有进位可能，仅把整点误差计入一次。
   const late=b.attempts&&now-b.settled<=60000
   const gap=late?w.used-b.seen:Math.min(b.rounding,w.used-b.seen)
   b={...b,spent:Math.min(100,b.spent+gap),seen:w.used,rounding:0}
   write(b)
  }
  if(w.full||w.end-now<16*60000)return 'rest'
  // 留一个百分点应对取整，同时给下一张留出至少一个百分点。到线后只套印。
  if(b.spent+Math.max(1,b.rounding)+Math.max(1,b.peak)>weekly)return 'budget'
  return 'ready'
 }
 function begin(id,windows){
  const state=reconcile(windows)
  if(state!=='ready')throw Object.assign(Error('本周新绘已暂停。'),{reason:state})
  const b=record(),now=clock()
  if(!id||b.active||b.recent.some(e=>e.id===id))invalid()
  // 在调用前持久化。网络中断、重复取件及重启均不能免计。
  const recent=b.recent.filter(e=>e.until>now).concat({id,until:now+24*3600000})
  write({...b,before:b.seen,active:id,attempts:b.attempts+1,settled:now,rounding:1,recent})
 }
 function observe(id,windows){
  const b=record()
  if(!b||b.active!==id)return
  let w
  try{w=read(windows,clock())}catch{return}
  if(w.end!==b.end)return
  if(w.used>b.seen)write({...b,seen:w.used})
  if(w.full||b.spent+Math.max(b.seen,w.used)-b.before>=weekly)throw Object.assign(Error('本周停画。'),{reason:'budget'})
 }
 function finish(id,windows,interrupted=false){
  const b=record(),now=clock()
  if(!valid(b)||b.active!==id)invalid()
  const w=read(windows,now)
  if(w.end!==b.end||w.used<b.seen)invalid()
  // 带进位的读数按整次增量记。相同读数的连续请求共享一份取整余量，不按张数冒充百分比。
  const delta=Math.max(interrupted?1:0,w.used-b.before)
  write({...b,spent:Math.min(100,b.spent+delta),rounding:1,seen:w.used,peak:Math.max(b.peak,delta),active:'',settled:now})
 }
 return {readout,reconcile,begin,observe,finish}
}
