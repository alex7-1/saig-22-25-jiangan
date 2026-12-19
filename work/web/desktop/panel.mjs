// 配对管理页只监听这台电脑的回环地址。启动器用 Windows 当前用户的本机身份签发短时入场券。
import http from 'node:http'
import {createRequire} from 'node:module'
import {join,resolve} from 'node:path'
import {readFileSync,writeFileSync,unlinkSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {createPublicKey,verify} from 'node:crypto'
import {setTimeout as delay} from 'node:timers/promises'
import {localIdentity,dir} from './protected.mjs'
import {fresh} from './studio.mjs'
import {makePress} from './public-studio.mjs'
import {digest} from '../site/lib/ink-proof.mjs'
const QR=createRequire(new URL('../../app/server.mjs',import.meta.url))('qrcode')
const home='http://127.0.0.1:18628'
const claim=(address,t,n)=>JSON.stringify(['jiang-an.pair-panel.1',address,t,n])
export function panelPass(identity,address=home){
 const t=Date.now(),n=fresh()
 return [t,n,identity.authorize(claim(address,t,n))].join('.')
}
export async function servePanel({identity,deskFactory=makePress,port=18628,onStop=()=>{}}){
 const address='http://127.0.0.1:'+port
 const pub=createPublicKey(identity.key),sessions=new Map(),claimed=new Set(),waiting=new Map()
 const front=readFileSync(join(import.meta.dirname,'panel.html'))
 const ui=readFileSync(join(import.meta.dirname,'panel-ui.mjs'))
 const logo=readFileSync(resolve(import.meta.dirname,'../../app/public/mark.svg'))
 // 明暗切换与网站共用同一份脚本。
 const theme=readFileSync(resolve(import.meta.dirname,'../site/public/theme.mjs'))
 const assets={'/':[front,'text/html'],'/panel.mjs':[ui,'text/javascript'],'/theme.mjs':[theme,'text/javascript'],'/mark.svg':[logo,'image/svg+xml']}
 let desk=null,initial=true,busy=false,stopping=false,cmdBusy=false
 const server=http.createServer({maxHeaderSize:8192},async(q,r)=>{
   r.setHeader('Cache-Control','no-store')
   r.setHeader('X-Frame-Options','DENY')
   r.setHeader('X-Content-Type-Options','nosniff')
   r.setHeader('Referrer-Policy','no-referrer')
   r.setHeader('Cross-Origin-Resource-Policy','same-origin')
   r.setHeader('Content-Security-Policy',"default-src 'none'; script-src 'self'; style-src 'unsafe-inline'; img-src 'self' blob:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'")
   const out=(code=403,value={})=>{r.writeHead(code,{'Content-Type':'application/json; charset=utf-8'});r.end(JSON.stringify(value))}
   try{
    if(q.headers.host!==new URL(address).host||q.socket.remoteAddress!=='127.0.0.1')return out()
    if(q.method==='GET'){
     if(q.url==='/ready')return out(200,{app:'jiang-an-phone',ready:!!desk,initial})
     if(!Object.hasOwn(assets,q.url))return out(404)
     const [buf,mime]=assets[q.url]
     r.writeHead(200,{'Content-Type':mime+'; charset=utf-8'});return r.end(buf)
    }
    if(q.method!=='POST'||q.headers.origin!==address||q.headers['x-jiang-an-panel']!=='1'||q.headers['content-type']!=='application/json'||
       q.headers['sec-fetch-site']&&q.headers['sec-fetch-site']!=='same-origin')return out()
    const size=Number(q.headers['content-length'])
    if(!size||!Number.isSafeInteger(size)||size>2048)return out(400)
    let str='';for await(const part of q){str+=part;if(str.length>2048)return out(400)}
    const a=JSON.parse(str)
    const now=Date.now()
    for(const [k,v] of sessions)if(v<now)sessions.delete(k)
    for(const [k,v] of waiting)if(v.until<now)waiting.delete(k)
    function admitted(){
     // 管理权仅存于当前标签页，避免同机不同端口共用。
     const permit=fresh()
     sessions.set(digest(permit),now+12*3600000)
     return out(200,{ok:true,permit})
    }
    if(q.url==='/new-screen'){
     if(waiting.size>=6)return out(429)
     const secretPart=fresh(),fingerprint=digest(secretPart).slice(0,20)
     waiting.set(fingerprint,{hash:digest(secretPart),until:now+150000,verified:false})
     return out(200,{fingerprint,secretPart})
    }
    if(q.url==='/check-screen'){
     const m=waiting.get(a.fingerprint)
     if(!m||typeof a.secretPart!=='string'||digest(a.secretPart)!==m.hash)return out()
     if(!m.verified)return out(200,{waiting:true})
     waiting.delete(a.fingerprint)
     return admitted()
    }
    if(q.url==='/enter'){
     const [time,n,proof]=String(a.auth||'').split('.'),t=Number(time)
     if(!Number.isSafeInteger(t)||Math.abs(now-t)>180000||!n||claimed.has(n)||!proof||
       !verify(null,Buffer.from(claim(address,t,n)),pub,Buffer.from(proof,'base64url')))return out()
     claimed.add(n)
     if(address===home){
      const file=join(dir,'enter.html')
      try{if(readFileSync(file,'utf8').includes(address+'/#'+a.auth))unlinkSync(file)}catch{}
     }
     return admitted()
    }
    const permit=q.headers['x-jiang-an-control']
    if(!permit||!sessions.has(digest(permit)))return out()
    if(stopping)return out(410)
    if(!desk)return out(200,{initial,failed:!initial})
    if(q.url==='/allow-screen'){
     const m=waiting.get(a.fingerprint)
     if(!m)return out(404)
     m.verified=true
     sessions.delete(digest(permit))
     return out(200,{ok:true})
    }
    if(q.url==='/view')return out(200,desk.view())
    if(q.url==='/ticket'){
     const link=desk.qr()
     if(!link||busy)return out(409)
     busy=true
     try{
      const data=await QR.toBuffer(link,{type:'png',errorCorrectionLevel:'Q',margin:5,scale:7,color:{dark:'#103932ff',light:'#ffffffff'}})
      r.writeHead(200,{'Content-Type':'image/png'});r.end(data)
     }finally{busy=false}
     return
    }
    if(q.url==='/action'){
     if(cmdBusy)return out(409)
     cmdBusy=true
     try{
      if(a.action==='stop'){
       stopping=true;sessions.clear();out(200,{ok:true})
       setImmediate(()=>stop().finally(onStop));return
      }
      await desk.manage(a.action,a.stamp)
      return out(200,desk.view())
     }catch{return out(409)}
     finally{cmdBusy=false}
    }
    return out(404)
   }catch{if(!r.headersSent)out(400)}
 })
 server.requestTimeout=12000
 await new Promise((ok,no)=>{server.once('error',no);server.listen({port,host:'127.0.0.1',exclusive:true},ok)})
 async function stop(){
  stopping=true
  server.close();server.closeAllConnections()
  await desk?.close()
 }
 const ready=Promise.resolve().then(()=>deskFactory({identity})).then(x=>{desk=x}).finally(()=>{initial=false})
 return {stop,ready,view:()=>desk?.view()}
}
export async function started(){
 try{
  const x=await fetch(home+'/ready',{signal:AbortSignal.timeout(2000),redirect:'error'})
  return x.ok&&(await x.json()).app==='jiang-an-phone'
 }catch{return false}
}
export async function desktopAction(identity,action,reference,address=home){
 if(address!==home&&!/^http:\/\/127\.0\.0\.1:\d+$/.test(address))throw Error('仅限本机。')
 let grant=''
 const use=async(route,payload={})=>{
  const res=await fetch(address+'/'+route,{method:'POST',headers:{Origin:address,'X-Jiang-An-Panel':'1','X-Jiang-An-Control':grant,'Content-Type':'application/json'},
   body:JSON.stringify(payload),redirect:'error',signal:AbortSignal.timeout(6000)})
  if(!res.ok)throw Error('请核对本机画室是否已开启。')
  return res.json()
 }
 grant=(await use('enter',{auth:panelPass(identity,address)})).permit
 if(!grant)throw Error('无法核对当前用户。')
 if(action==='--allow-screen'&&/^[a-zA-Z0-9_-]{20}$/.test(reference)){
  if(!(await use('allow-screen',{fingerprint:reference})).ok)throw Error('窗口申请已失效。')
  return
 }
 if(action==='--upgrade-idle'){
  const x=await use('view')
  if(x.version!=='1.0'||x.pending||x.blocked||x.working||x.verifying)throw Error('请等当前画稿完成。')
  await use('action',{action:'stop'})
  return
 }
 if(action==='--stop-unused'){
  const x=await use('view')
  if(!x.version||x.paired||x.pending||x.blocked||x.working)throw Error('请保留正在使用的画室。')
  await use('action',{action:'stop'})
  return
 }
 throw Error('无效操作。')
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const action=process.argv[2]
 if(action==='--serve'){
  if(!await started()){
   const identity=localIdentity()
   process.env.JIANGAN_HOME=dir
   const app=await servePanel({identity,onStop:()=>process.exit(0)})
   const quit=()=>app.stop().finally(()=>process.exit(0))
   for(const name of ['SIGINT','SIGTERM'])process.on(name,quit)
   await app.ready.catch(()=>{})
  }
 }else if(action==='--allow-screen'||action==='--stop-unused'||action==='--upgrade-idle'){
  await desktopAction(localIdentity(),action,process.argv[3])
  console.log(action==='--allow-screen'?'已核准本机上的指定画室页。':'已停止空闲画室，保留原有资料。')
 }else if(action==='--enter'){
  const identity=localIdentity()
  let ok=false
  for(let i=0;i<24;i++){if(await started()){ok=true;break}await delay(400)}
  if(!ok)throw Error('电脑上的画室尚未启动。')
  const url=home+'/#'+panelPass(identity)
  const file=join(dir,'enter.html')
  writeFileSync(file,'<!doctype html><meta charset="utf-8"><meta name="referrer" content="no-referrer"><title>江岸拾光 · 本机配对</title><script>location.replace('+JSON.stringify(url)+')</script>')
  console.log('仅限当前电脑使用的短时入口已就绪。')
 }else throw Error('启动方式不正确。')
}
