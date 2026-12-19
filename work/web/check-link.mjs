// 用纯公开的测试材料，验证交付连接器确实走登录账户。连接码和会话从不写入文件或输出。
import {spawn} from 'node:child_process'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import path from 'node:path'
import {createRequire} from 'node:module'
import {once} from 'node:events'
import assert from 'node:assert/strict'
import {setTimeout as delay} from 'node:timers/promises'
const Zip=createRequire(new URL('../app/server.mjs',import.meta.url))('jszip')
const live=process.env.QA_PUBLIC==='1'
// 本机测试默认连 31822；那个端口被别人的服务占着时，用 JIANGAN_PORT 指向自己另起的测试服务。
const root=live?'https://jiangan.jidingding.cn':'http://127.0.0.1:'+Number(process.env.JIANGAN_PORT||31822)
const dir=path.resolve('work/cache/connect-eval')
await mkdir(dir,{recursive:true})
const zip=await Zip.loadAsync(await readFile('work/cache/jiangan-connect.zip'),{checkCRC32:true})
// 程序文件和随包 SDK 都解出来；运行环境 node.exe 用发行原件，不重复解压。
for(const [name,entry] of Object.entries(zip.files)){
 if(entry.dir||!/^(?:[a-z-]+\.(?:mjs|json)|node_modules\/[A-Za-z0-9@._/-]+)$/.test(name)||name.includes('..'))continue
 await mkdir(path.dirname(path.join(dir,name)),{recursive:true})
 await writeFile(path.join(dir,name),await entry.async('nodebuffer'))
}
for(const name of ['chatgpt.mjs','claude.mjs','image-uri.mjs','link.mjs','allowed.json','node_modules/@anthropic-ai/sdk/package.json'])assert(zip.file(name),'connector is missing '+name)
assert(!Object.keys(zip.files).some(n=>/(^|\/)\.env|sk-ant-|\.(?:pem|key|npmrc)$/i.test(n)),'connector carries secret-like files')
// 只在隔离测试进程重定位目标主机。实际压缩包不变。文字走 Claude 官方地址，原样放行；其他地址一律拦下。
if(!live)await writeFile(path.join(dir,'loopback.mjs'),"const send=global.fetch;global.fetch=(url,options)=>{const u=String(url?.url??url);if(u.startsWith('https://api.anthropic.com/'))return send(url,options);if(!u.startsWith('https://jiangan.jidingding.cn/connect/'))throw Error('wrong origin');return send('"+root+"'+new URL(u).pathname,options)}")
const jar=new Map()
let cookie=''
async function call(f,data=null,{raw=false,guest=false}={}){
 const headers={'X-Jiang-An':'studio'}
 if(cookie&&!guest)headers.cookie=cookie
 if(data)headers['content-type']=raw?'application/octet-stream':'application/json'
 if(raw)headers['x-share']='public-only'
 const r=await fetch(root+f,{method:data?'POST':'GET',headers,body:data?raw?data:JSON.stringify(data):undefined,redirect:'error',signal:AbortSignal.timeout(550000)})
 if(!guest)for(const item of r.headers.getSetCookie())jar.set(item.split('=')[0],item.split(';')[0])
 cookie=[...jar.values()].join('; ')
 const val=await r.json()
 if(!r.ok)throw Error('status '+r.status+' '+(val.reason||''))
 return val
}
const status=await call('/api/status')
assert(!status.models.linked)
const pairingResponse=await call('/api/connect/pair',{consent:true})
const cli=spawn(path.resolve('work/cache/release/江岸拾光/app/runtime/node.exe'),[...live?[]:['--import','./loopback.mjs'],'link.mjs'],{windowsHide:true,cwd:dir,stdio:['pipe','pipe','pipe'],env:{...process.env,JIANGAN_HOME:path.resolve('work/private/connector-eval'),JIANGAN_QA:'1'}})
let sent=false,connected=false,reason=''
const stderr=[]
cli.stdout.setEncoding('utf8')
cli.stdout.on('data',s=>{
 if(!sent&&s.includes('请输入')){sent=true;cli.stdin.write(pairingResponse.code+'\r\n')}
 if(s.includes('已接通'))connected=true
 if(s.includes('额度不足'))reason='quota'
 if(s.includes('暂时不能使用'))reason='model permission'
 if(s.includes('没有找到'))reason='install'
 if(s.includes('账户登录'))reason='login'
 if(s.includes('model thread')&&s.includes('gpt-6.3-astra')&&s.includes('high'))console.log('drawing model and high effort verified')
 for(const m of s.matchAll(/model reply (\S+) (\S+) (\S+) (\d+)ms in (\d+) out (\d+)/g))console.log('text reply',m[1],m[2],m[3],m[4]+'ms','in',m[5],'out',m[6])
 if(s.includes('未设置模型密钥'))reason='text key missing'
 for(const l of s.split(/\r?\n/))if(/正在|本次未完成|已交回|暂不可用/.test(l))console.log('connector:',l.trim())
})
cli.stderr.on('data',s=>stderr.push(s.length))
const exited=once(cli,'exit')
try{
 for(let i=0;i<125&&!connected&&cli.exitCode===null;i++)await delay(650)
 assert(connected,'link failed '+reason+' diagnostic-count='+stderr.length)
 const stat=await call('/api/connection')
 assert(stat.linked&&stat.effort==='high'&&stat.model==='GPT-6.3 Astra')
 assert(!(await call('/api/status',null,{guest:true})).models.linked)
 const again=await fetch(root+'/connect/start',{method:'POST',headers:{'X-Jiang-An':'studio','Content-Type':'application/json'},body:JSON.stringify({code:pairingResponse.code})})
 assert.equal(again.status,403)
 console.log('account verified, single use only, second browser disconnected')
 const trials=process.argv.slice(2)
 if(trials.includes('ask')){
  const r=await call('/api/ask',{id:'gude',deep:true,q:'古德寺从地面能看见几座塔？'})
  if(!(r.lines.length>0&&r.via==='search'&&r.narration?.zh&&r.narration?.en))console.log('deep guide result',JSON.stringify({...r,lines:r.lines?.length}).slice(0,700))
  assert(r.lines.length>0&&r.via==='search'&&r.narration?.zh&&r.narration?.en)
  console.log('deep guide',r.lines.length,/七|7/.test(r.narration.zh))
  const unknown=await call('/api/ask',{id:'bagong',deep:true,q:'巴公房子窗前的猫具体叫什么名字？'})
  assert(unknown.via==='search'&&unknown.lines.length===0&&unknown.empty==='暂无确切资料')
  console.log('unknown answered without inventing')
 }
 if(trials.includes('idea')){
  const v=await call('/api/idea',{theme:'巴公房子亲子走读',cap:12,duration:90,format:'walk',brief:'用窗上的弧线带孩子看红砖。',confirm:true})
  assert(v.directions&&v.copy);console.log('idea',v.directions.length,v.copy.length)
  const w=await call('/api/wording',{theme:'巴公房子亲子走读',format:'walk',confirm:true})
  assert(w.copy);console.log('wording',w.copy.length)
 }
 if(trials.includes('review')){
  const v=await call('/api/review',await readFile('work/app/public/samples/jade.jpg'),{raw:true})
  assert(typeof v.seen==='boolean'&&v.note?.length)
  console.log('review',v.seen,!!v.label)
 }
 if(trials.includes('art')){
  const x=await call('/api/paint',{theme:'汉口红砖拱窗',site:'bagong',brief:'老建筑窗台上一朵盛开的白山茶。',style:0,confirm:true})
  assert(x.id)
  const pic=await fetch(root+'/api/art/'+x.id,{headers:{cookie}})
  assert(pic.ok&&(await pic.arrayBuffer()).byteLength>1000)
  assert((await fetch(root+'/api/art/'+x.id)).status===404)
  console.log('art ok, private')
 }
}finally{
 await call('/api/connect/stop',{}).catch(()=>{})
 if(cli.exitCode===null){await Promise.race([exited,delay(1200)]);if(cli.exitCode===null)cli.kill()}
 assert(!(await call('/api/status')).models.linked)
 console.log('disconnected')
}
