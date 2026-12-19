// 公开画室“拟邀请”是访客用的功能，默认只走原来的 Codex 拟稿和预写邀请，不走 Claude（D-034）。
// 原因：访客在中国大陆，Anthropic 的支持地区条款不允许向这些终端用户提供 Claude。
// 下面的 Claude 写法和每日上限留作备用，只有显式设 JIANGAN_INVITE_ENGINE=claude 才开；访客在中国大陆时不得打开。
export const dailyLimit=(env=process.env)=>{
 const n=Number(env.JIANGAN_INVITE_DAILY)
 return env.JIANGAN_INVITE_DAILY!==undefined&&env.JIANGAN_INVITE_DAILY!==''&&Number.isSafeInteger(n)&&n>=0?n:200
}
// 本机有没有 Claude 密钥都不影响：默认 codex。
export function inviteEngine(env=process.env){
 return String(env.JIANGAN_INVITE_ENGINE||'').trim().toLowerCase()==='claude'?'claude':'codex'
}
const dayOf=now=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Shanghai'}).format(now)
export function wordsBook(identity,clock=Date.now,limit=dailyLimit()){
 const read=()=>{
  const b=identity.read().publicWords,day=dayOf(clock())
  return b&&b.day===day&&Number.isSafeInteger(b.count)&&b.count>=0?b:{day,count:0}
 }
 return {
  limit,
  left:()=>Math.max(0,limit-read().count),
  // 先记次数再请求：请求一旦发出就可能计费，失败也算一次。
  take(){
   const b=read()
   if(b.count>=limit)return false
   identity.save({...identity.read(),publicWords:{day:b.day,count:b.count+1}})
   return true
  },
  readout:()=>{const b=read();return {limit,count:b.count,day:b.day}}
 }
}
const reasons={key:'access',denied:'access',access:'access',limit:'limit',slow:'busy',busy:'busy',network:'network',refusal:'format',format:'format'}
// 生成失败：没设或无效密钥、额度用完、超时、繁忙、断网都让网页改用预写邀请；结果没通过核对则请访客重试。
export const wordsFailure=k=>reasons[k]||'error'
// 状态检查：只报网页认得、会触发预写邀请的几种。
export const wordsState=k=>{const r=wordsFailure(k);return ['access','limit','busy','network'].includes(r)?r:'network'}
