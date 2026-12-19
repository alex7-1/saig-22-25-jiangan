// 公开画室“拟邀请”的本机检查。在项目根运行：node work/web/invite-run.mjs
// 访客功能不走 Claude（D-034，Anthropic 支持地区条款）：主检查证明本机即使设了 Claude 密钥，
// 访客拟邀请也只走原 Codex 拟稿，Codex 不可用时用预写邀请，没有任何请求发往 Claude。
// 后半段检查默认关闭的备用 Claude 写法（显式 JIANGAN_INVITE_ENGINE=claude），全用假模型，不花钱。
import {strict as assert} from 'node:assert'
import {generateKeyPairSync,sign,randomUUID} from 'node:crypto'
import {mkdir,writeFile,rm} from 'node:fs/promises'
import path from 'node:path'
import {setTimeout as delay} from 'node:timers/promises'
process.env.JIANGAN_PORT=process.env.JIANGAN_PORT||'31826'
// 任何发往 Claude 的请求都记下并拦住，不出本机。
const realFetch=globalThis.fetch
let claudeHits=0
globalThis.fetch=(u,o)=>{
 if(String(u?.url??u).includes('api.anthropic.com')){claudeHits++;return Promise.reject(new TypeError('blocked in test'))}
 return realFetch(u,o)
}
const savedKey=process.env.ANTHROPIC_API_KEY,savedEngine=process.env.JIANGAN_INVITE_ENGINE
delete process.env.JIANGAN_INVITE_ENGINE
process.env.ANTHROPIC_API_KEY='test-key-never-sent'
const {makePress}=await import('./desktop/public-studio.mjs')
const {wordsBook,inviteEngine,dailyLimit}=await import('./desktop/words.mjs')
const {TextError}=await import('../app/lib/claude.mjs')
const {askInvitation}=await import('./site/public/invitation-client.mjs')

// 引擎：有没有密钥都默认 codex，只有显式写 claude 才换。上限读法。
assert.equal(inviteEngine({}),'codex');assert.equal(inviteEngine({ANTHROPIC_API_KEY:'x'}),'codex')
assert.equal(inviteEngine({JIANGAN_INVITE_ENGINE:'codex'}),'codex');assert.equal(inviteEngine({JIANGAN_INVITE_ENGINE:' Claude '}),'claude')
assert.equal(inviteEngine(process.env),'codex')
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

// 绘图一侧（Codex）的假客户端。
let codexState='ready',drawn=0,used=20
const reset=Math.floor(Date.now()/1000)+3600*36
const windows=()=>[{minutes:10080,used,reset}]
const inspect=async()=>({state:codexState,high:true,modelFound:true})
const measure=async()=>windows()
const draw=async req=>{drawn++;req.admission(windows());used+=1;req.observe(windows());return JSON.stringify({copy:'原来的 Codex 拟稿。'})}
let desk=null
try{
 // A 默认：不传引擎、用真的 Claude 模块和一把假密钥。访客拟邀请只走 Codex，Claude 一次都没碰到。
 desk=await makePress({identity,url:host,inspect,measure,draw})
 await until(()=>desk.view().online&&desk.view().state==='ready')
 assert.equal(desk.view().invitations.engine,'codex')
 for(const [style,tone] of [[0,'yuan'],[1,'meng'],[2,'qiao']]){
  const r=await ask(style,tone)
  assert(r.text.startsWith('原来的 Codex 拟稿。')&&r.text.endsWith('AI生成辅助'),r.text)
 }
 assert.equal(drawn,3)
 // Codex 用量不足时退回预写邀请，仍不碰 Claude。
 codexState='limit';await desk.manage('retry')
 await until(()=>desk.view().state==='limit')
 let r=await ask(1,'wen')
 assert.equal(r.source,'sample');assert.match(r.text,/预写邀请/);assert.equal(drawn,3)
 assert.equal(claudeHits,0,'visitor request reached Claude')
 console.log('A visitor invitations: codex',drawn,'times, pre-written when codex is out, Claude requests',claudeHits)
 await desk.close();desk=null

 // B 备用 Claude 写法（默认关闭，显式打开才用；访客在中国大陆时不得打开）。全用假模型。
 codexState='ready'
 let mode='ok'
 const calls=[]
 const write=async req=>{
  calls.push(req)
  if(mode==='slow')throw new TextError('slow')
  if(mode==='limit')throw new TextError('limit')
  if(mode==='bad')return JSON.stringify({copy:''})
  return JSON.stringify({copy:'来江岸一起做明信片吧：选一幅画，搭一组颜色，留一句自己的话。'})
 }
 const daily=wordsBook(identity,Date.now,4)
 desk=await makePress({identity,url:host,inspect,measure,draw,engine:'claude',inspectWords:async()=>({state:'ready'}),write,daily})
 await until(()=>desk.view().online&&desk.view().invitations.state==='ready')
 r=await ask(1,'meng')
 assert(r.text.endsWith('AI生成辅助'),r.text);assert.equal(calls.length,1);assert.equal(drawn,3)
 assert.equal(calls[0].effort,'medium');assert.deepEqual(Object.keys(calls[0].content).sort(),['活动','画题','语气'])
 mode='slow';r=await ask(0,'yuan');assert.equal(r.source,'sample');assert.equal(calls.length,2)
 mode='bad';await assert.rejects(ask(2,'wen'),e=>/未能读入/.test(e.message));assert.equal(calls.length,3)
 mode='limit';r=await ask(2,'qiao');assert.equal(r.source,'sample');assert.equal(calls.length,4)
 await until(()=>desk.view().invitations.state==='limit')
 r=await ask(1,'wen');assert.equal(r.source,'sample');assert.equal(calls.length,4,'no request while out of credit or over the cap')
 const day=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Shanghai'}).format(Date.now())
 assert.deepEqual(local.publicWords,{day,count:4})
 console.log('B opt-in Claude path (off by default): fallbacks and daily cap ok, count',local.publicWords.count)
 assert.equal(claudeHits,0)
 console.log('PASS invite-run')
}finally{
 await desk?.close().catch(()=>{})
 await site.close()
 await rm(home,{recursive:true,force:true}).catch(()=>{})
 globalThis.fetch=realFetch
 if(savedKey===undefined)delete process.env.ANTHROPIC_API_KEY;else process.env.ANTHROPIC_API_KEY=savedKey
 if(savedEngine!==undefined)process.env.JIANGAN_INVITE_ENGINE=savedEngine
}
