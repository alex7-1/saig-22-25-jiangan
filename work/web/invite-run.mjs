// 公开画室“拟邀请”的本机检查（D-032 补充，D-034）。在项目根运行：node work/web/invite-run.mjs
// 开关是 JIANGAN_INVITE_ENGINE：本机设了 Claude 密钥时默认打开（走 Claude），写 codex 就关掉。
// 一、开关打开：访客的拟邀请真的发往 Claude；绘图关着照样能拟；超时、额度用完、到每日上限时退回预写邀请。
// 二、开关关闭：即使设了密钥，访客拟邀请也只走原 Codex 拟稿，Codex 不可用时用预写邀请，发往 Claude 的请求为 0。
// 全程用一把假密钥，发往 Claude 的请求在本进程里记数后拦下，不出本机、不花钱。
import {strict as assert} from 'node:assert'
import {generateKeyPairSync,sign,randomUUID} from 'node:crypto'
import {mkdir,writeFile,rm} from 'node:fs/promises'
import path from 'node:path'
import {setTimeout as delay} from 'node:timers/promises'
process.env.JIANGAN_PORT=process.env.JIANGAN_PORT||'31826'
const realFetch=globalThis.fetch
let claudeHits=0
globalThis.fetch=(u,o)=>{
 if(String(u?.url??u).includes('api.anthropic.com')){claudeHits++;return Promise.reject(new TypeError('blocked in test'))}
 return realFetch(u,o)
}
const savedKey=process.env.ANTHROPIC_API_KEY,savedEngine=process.env.JIANGAN_INVITE_ENGINE
delete process.env.JIANGAN_INVITE_ENGINE
process.env.ANTHROPIC_API_KEY='test-key-blocked-locally'
const {makePress}=await import('./desktop/public-studio.mjs')
const {wordsBook,inviteEngine,dailyLimit}=await import('./desktop/words.mjs')
const {TextError}=await import('../app/lib/claude.mjs')
const {askInvitation}=await import('./site/public/invitation-client.mjs')

// 开关读法：有密钥默认 claude，写 codex 关掉；没密钥只能 codex。上限读法。
assert.equal(inviteEngine({}),'codex');assert.equal(inviteEngine({ANTHROPIC_API_KEY:' x '}),'claude')
assert.equal(inviteEngine({ANTHROPIC_API_KEY:'x',JIANGAN_INVITE_ENGINE:'codex'}),'codex');assert.equal(inviteEngine({JIANGAN_INVITE_ENGINE:'Claude'}),'claude')
assert.equal(inviteEngine(process.env),'claude')
assert.equal(dailyLimit({}),200);assert.equal(dailyLimit({JIANGAN_INVITE_DAILY:'50'}),50);assert.equal(dailyLimit({JIANGAN_INVITE_DAILY:'-1'}),200);assert.equal(dailyLimit({JIANGAN_INVITE_DAILY:'0'}),0)

const home=path.resolve('work/private','invite-run-'+randomUUID().slice(0,8))
await mkdir(home,{recursive:true})
const {privateKey:key,publicKey}=generateKeyPairSync('ed25519')
await writeFile(path.join(home,'studio-public.der'),publicKey.export({format:'der',type:'spki'}))
const site=await (await import('../cache/web-app/server.mjs')).createSite({home,clock:Date.now})
const host=site.url
let local={personal:'test-local'}
const identity={key,read:()=>local,save:x=>local=x,stamp:x=>x+'-local',authorize:s=>sign(null,Buffer.from(s),key).toString('base64url')}

// 访客浏览器：拿书案 cookie 后按网页同样的方式拟邀请。
let cookie=''
const jar=new Map()
const fetcher=async(u,o={})=>{
 const {credentials,cache,...rest}=o
 const r=await fetch(host+u,{...rest,headers:{...rest.headers,cookie}})
 for(const c of r.headers.getSetCookie())jar.set(c.split('=')[0],c.split(';')[0])
 cookie=[...jar.values()].join('; ')
 return r
}
await fetcher('/api/status',{headers:{'X-Jiang-An':'studio'}})
const ask=(style,tone)=>askInvitation({style,tone},{fetcher,sleep:ms=>delay(Math.min(ms,300))})
const until=async(fn,ms=20000)=>{const end=Date.now()+ms;do{if(await fn())return;await delay(120)}while(Date.now()<end);throw Error('等待超时')}

// 绘图一侧（Codex）的假客户端；每画一次周用量加 1%。
let codexState='limit',drawn=0,used=20
const reset=Math.floor(Date.now()/1000)+3600*36
const windows=()=>[{minutes:10080,used,reset}]
const inspect=async()=>({state:codexState,high:true,modelFound:true})
const measure=async()=>windows()
const draw=async req=>{drawn++;req.admission(windows());used+=1;req.observe(windows());return JSON.stringify({copy:'原来的 Codex 拟稿。'})}
const ready=async()=>({state:'ready'})
let desk=null
try{
 // 一、开关打开（不传引擎，按本机环境：有密钥 → claude）。
 // 1 用真的 Claude 模块：访客点拟邀请，请求确实发往 Claude；被本测试拦下后，网页退回预写邀请。
 desk=await makePress({identity,url:host,inspect,measure,draw,inspectWords:ready})
 await until(()=>desk.view().online&&desk.view().invitations.state==='ready')
 assert.equal(desk.view().invitations.engine,'claude');assert.equal(desk.view().state,'limit')
 let r=await ask(1,'meng')
 assert(claudeHits>=1,'visitor request did not reach Claude');assert.equal(r.source,'sample');assert.match(r.text,/预写邀请/);assert.equal(drawn,0)
 console.log('1 switch on: visitor request reached Claude',claudeHits,'time(s), blocked here -> pre-written')
 await desk.close();desk=null

 // 后面换成假的 Claude，按 mode 返回。
 let mode='ok'
 const calls=[]
 const write=async req=>{
  calls.push(req)
  if(mode==='slow')throw new TextError('slow')
  if(mode==='limit')throw new TextError('limit')
  if(mode==='bad')return JSON.stringify({copy:''})
  return JSON.stringify({copy:'来江岸一起做明信片吧：选一幅画，搭一组颜色，留一句自己的话。'})
 }
 local={personal:'test-local'}
 const daily=wordsBook(identity,Date.now,5)
 desk=await makePress({identity,url:host,inspect,measure,draw,inspectWords:ready,write,daily})
 await until(()=>desk.view().online&&desk.view().invitations.state==='ready')

 // 2 绘图关着，邀请照样由 Claude 写，档位 medium，只传固定画题和语气。
 r=await ask(1,'meng')
 assert(r.text.endsWith('AI生成辅助'),r.text);assert.equal(calls.length,1);assert.equal(drawn,0)
 assert.equal(calls[0].effort,'medium');assert.deepEqual(Object.keys(calls[0].content).sort(),['活动','画题','语气'])
 assert.deepEqual(calls[0].schema.required,['copy'])
 console.log('2 drawing closed, Claude wrote the invitation')

 // 3 超时：这一次用预写邀请，邀请不关。
 mode='slow';r=await ask(0,'yuan')
 assert.equal(r.source,'sample');assert.match(r.text,/预写邀请/);assert.equal(calls.length,2)
 await until(()=>desk.view().invitations.state==='ready')
 // 结果没过核对：请访客重试，不冒充预写。
 mode='bad'
 await assert.rejects(ask(2,'wen'),e=>/未能读入/.test(e.message));assert.equal(calls.length,3)
 console.log('3 timeout -> pre-written; bad result -> retry message')

 // 4 Claude 额度用完：这一次和之后都用预写邀请，不再请求；本人点“重新检查”后恢复。
 mode='limit';r=await ask(2,'qiao')
 assert.equal(r.source,'sample');assert.equal(calls.length,4)
 await until(()=>desk.view().invitations.state==='limit')
 await delay(400)
 r=await ask(1,'wen');assert.equal(r.source,'sample');assert.equal(calls.length,4,'no request while out of credit')
 mode='ok';await desk.manage('retry')
 await until(()=>desk.view().invitations.state==='ready')
 console.log('4 out of credit -> pre-written without new requests, recovers after check')

 // 5 每日上限（本测试设 5 次）：第 5 次照常，之后退回预写邀请、不再请求；次数记在本机身份文件。
 r=await ask(0,'qiao');assert(r.text.endsWith('AI生成辅助'));assert.equal(calls.length,5)
 await until(()=>desk.view().invitations.state==='limit')
 await delay(400)
 r=await ask(0,'wen');assert.equal(r.source,'sample');assert.match(r.text,/预写邀请/);assert.equal(calls.length,5,'no request over the daily cap')
 const day=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Shanghai'}).format(Date.now())
 assert.deepEqual(local.publicWords,{day,count:5})
 console.log('5 daily cap',daily.limit,'reached -> pre-written, no new request, count saved',local.publicWords.count)
 await desk.close();desk=null

 // 二、开关关闭：JIANGAN_INVITE_ENGINE=codex，密钥照样设着，Claude 模块用真的。
 process.env.JIANGAN_INVITE_ENGINE='codex'
 codexState='ready'
 const before=claudeHits
 desk=await makePress({identity,url:host,inspect,measure,draw})
 await until(()=>desk.view().online&&desk.view().state==='ready')
 assert.equal(desk.view().invitations.engine,'codex')
 for(const [style,tone] of [[0,'yuan'],[1,'meng'],[2,'qiao']]){
  r=await ask(style,tone)
  assert(r.text.startsWith('原来的 Codex 拟稿。')&&r.text.endsWith('AI生成辅助'),r.text)
 }
 assert.equal(drawn,3)
 codexState='limit';await desk.manage('retry')
 await until(()=>desk.view().state==='limit')
 r=await ask(1,'wen');assert.equal(r.source,'sample');assert.match(r.text,/预写邀请/);assert.equal(drawn,3)
 assert.equal(claudeHits-before,0,'visitor request reached Claude with the switch off')
 console.log('6 switch off: codex',drawn,'times, pre-written when codex is out, Claude requests',claudeHits-before)
 console.log('PASS invite-run')
}finally{
 await desk?.close().catch(()=>{})
 await site.close()
 await rm(home,{recursive:true,force:true}).catch(()=>{})
 globalThis.fetch=realFetch
 if(savedKey===undefined)delete process.env.ANTHROPIC_API_KEY;else process.env.ANTHROPIC_API_KEY=savedKey
 if(savedEngine===undefined)delete process.env.JIANGAN_INVITE_ENGINE;else process.env.JIANGAN_INVITE_ENGINE=savedEngine
}
