// 公开画室“拟邀请”改走 Claude Opus 5.5 后的用法和每日上限（D-032 补充，D-034）。
// 比赛期间使用者只有本人（德国）和评委（台湾），都在 Anthropic 支持地区；以后若有中国大陆的使用者，
// 要设 JIANGAN_INVITE_ENGINE=codex 后重开画室，关掉这条 Claude 路。
// 次数按北京时间每天归零，记在本机身份文件里，画室重启也不清零。到上限后网页改用预写邀请。
// 访客只选画题和语气编号，不传自由文字；Claude 的失败原因换成网站已有的画室原因。
export const dailyLimit=(env=process.env)=>{
 const n=Number(env.JIANGAN_INVITE_DAILY)
 return env.JIANGAN_INVITE_DAILY!==undefined&&env.JIANGAN_INVITE_DAILY!==''&&Number.isSafeInteger(n)&&n>=0?n:200
}
// 显式写 codex 或 claude 就照办；没写时，本机设了 Claude 密钥才用 Claude，否则保持原来的 Codex 拟稿。
export function inviteEngine(env=process.env){
 const pick=String(env.JIANGAN_INVITE_ENGINE||'').trim().toLowerCase()
 if(pick==='codex'||pick==='claude')return pick
 return String(env.ANTHROPIC_API_KEY||'').trim()?'claude':'codex'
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
