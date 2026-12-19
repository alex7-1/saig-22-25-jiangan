import {createInterface} from 'node:readline/promises'
import {inspectAccount,requestModel,closeConnections,ConnectionError,identity} from './chatgpt.mjs'
import {inspectText,requestText,stopText,textIdentity,configureNetwork,TextError} from './claude.mjs'
import jobs from './allowed.json' with {type:'json'}
const site='https://jiangan.jidingding.cn'
// 只有连模型的请求按本机代理设置走；本站请求照旧直连。
configureNetwork({direct:[new URL(site).hostname]})
let key='',done=false
async function api(path,body={},id=''){
 const raw=Buffer.isBuffer(body)
 const headers={'X-Jiang-An':'studio','Content-Type':raw?'application/octet-stream':'application/json'}
 if(key)headers.Authorization='Bearer '+key
 if(id)headers['X-Job']=id
 const res=await fetch(site+'/connect/'+path,{method:'POST',redirect:'error',headers,body:raw?body:JSON.stringify(body),signal:AbortSignal.timeout(60000)})
 if(!res.ok){
  if(res.status===401)done=true
  throw new Error(res.status===403?'连接码错误或过期，请在网站重新获取。':res.status===409?'本次创作已结束。':'连接已断开。')
 }
 return res.json()
}
function stopAll(){stopText();closeConnections()}
async function quit(){if(done)return;done=true;stopAll();if(key)await api('bye').catch(()=>{});process.exit(0)}
for(const sig of ['SIGINT','SIGTERM'])process.on(sig,quit)
async function run(){
 console.log('江岸拾光  ·  连接自己的创作账户\n')
 console.log('只输入自己在 jiangan.jidingding.cn 上获取的连接码。')
 console.log('只接受讲解、绘画、策划、润色和看图复核。不要代他人连接。')
 // 文字走 Claude Opus 5.5（本机 ANTHROPIC_API_KEY），绘图和看图复核走本机 Codex 的 ChatGPT 账户。两边至少通一边才连接。
 const [state,writer]=await Promise.all([inspectAccount(true),inspectText()])
 const drawReady=state.state==='ready',textReady=writer.state==='ready'
 if(!drawReady&&!textReady){
  console.log(new TextError(writer.state).message)
  throw new ConnectionError(state.state==='unlisted'?'access':state.state)
 }
 const rl=createInterface({input:process.stdin,output:process.stdout})
 let code
 try{code=await rl.question('请输入本人的连接码，按回车继续　')}finally{rl.close()}
 if(!/^[a-f0-9]{16}$/i.test(code.trim().replace(/[\s-]/g,'')))throw new Error('连接码无效，请重新获取。')
 key=(await api('start',{code})).key;code=''
 console.log('已接通')
 console.log('　文字（讲解、策划、润色）  ·  '+textIdentity.name+(textReady?'':'  ·  暂不可用：'+new TextError(writer.state).message))
 console.log('　绘图和看图复核  ·  ChatGPT  ·  '+identity.name+'  ·  高'+(drawReady?'':'  ·  暂不可用：'+new ConnectionError(state.state==='unlisted'?'access':state.state).message))
 console.log('回到网页即可创作。保持本窗口开启，关闭即可断开。六小时后自动断开。')
 while(!done){
  const job=await api('poll')
  if(job.wait)continue
  const p=job.payload||{}
  let result
  try{
   const method=jobs.find(x=>x.task===p.task&&x.kind===job.kind)
   if(!method||!job.id||JSON.stringify(p.content||'').length>55000)throw new ConnectionError('format')
   const image=job.kind==='vision'?Buffer.from(p.image||'','base64'):undefined
   if(image&&(image[0]!==255||image[1]!==216||image.length>7000000))throw new ConnectionError('format')
   console.log('正在'+method.name+'…')
   const answer=job.kind==='text'
    ?await requestText({task:method.task,content:p.content,schema:method.schema,effort:method.effort||'high'})
    :await requestModel({task:method.task,content:p.content,image,wantPicture:job.kind==='art',schema:method.schema})
   result=job.kind==='art'?answer:{result:answer}
  }catch(e){result={reason:e.reason||'error'}}
  await api('return',result,job.id)
  console.log(result.reason?'本次未完成，请回到网页查看。':'已交回网页。')
 }
}
try{await run()}catch(e){if(!done)console.log(e instanceof ConnectionError||e instanceof TextError?e.message:/^连接码/.test(e.message)?e.message:'网站暂未连通，请检查网络再试。')}
finally{stopAll();if(key&&!done)await api('bye').catch(()=>{});console.log('连接已关闭。')}
