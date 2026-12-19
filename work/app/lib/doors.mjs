import http from 'node:http'
import os from 'node:os'
import path from 'node:path'
import express from 'express'
import {randomUUID} from 'node:crypto'
import {base} from './render.mjs'
import {PublicError} from './model.mjs'

const test=(ip)=>/^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(ip)
const guestHosts=()=>Array.from(new Set(Object.values(os.networkInterfaces()).flat().filter(x=>x.family==='IPv4'&&test(x.address)&&!x.internal).map(x=>x.address)))
export const website=path.join(base,'public')
export const renderFile=(res,file)=>res.sendFile(path.join(website,file))
export function walls(app,isGuest,listen){
 app.disable('x-powered-by');app.disable('etag')
 const visit=new Map()
 app.use((req,res,next)=>{
  const {ip,port}=listen()
  res.set({'X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY','Referrer-Policy':'no-referrer','Cross-Origin-Resource-Policy':'same-origin','Cache-Control':'no-store','Permissions-Policy':'camera=(),geolocation=(),microphone='+(isGuest?'()':'(self)'),
   'Content-Security-Policy':"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' data: blob:; media-src 'self' blob:; connect-src 'self'; form-action 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'"})
  const host=String(req.headers.host||'')
  if(host!==ip+':'+port&&!(ip==='127.0.0.1'&&host==='localhost:'+port))return res.status(403).end()
  if(req.headers.origin&&req.headers.origin!=='http://'+host)return res.status(403).end()
  if(req.method!=='GET'&&req.method!=='HEAD'&&req.headers['x-jiang-an']!=='studio')return res.status(403).json({error:'请从本页操作。'})
  if(req.headers['sec-fetch-site']==='cross-site'&&req.headers['sec-fetch-mode']!=='navigate')return res.status(403).end()
  if(isGuest){
   const key=req.socket.remoteAddress,now=Date.now()
   if(visit.size>5000)visit.clear()
   let v=visit.get(key)
   if(!v||v.at+60000<now){v={at:now,post:0,n:0};visit.set(key,v)}
   if(++v.n>350||req.method==='POST'&&++v.post>24)return res.status(429).json({error:'操作太快，请稍后再试。'})
  }
  next()
 })
 app.use(express.json({limit:'80kb'}))
}
export function errors(app){
 app.use((req,res)=>res.status(404).json({error:'页面不存在，请返回重试。'}))
 app.use((err,req,res,next)=>{
   if(res.headersSent)return next(err)
   if(process.env.JIANGAN_QA==='1'&&!err.http)console.error('request',err.name,err.code||'',err.stack?.split('\n').filter(l=>l.trim().startsWith('at ')).slice(0,2).join(' '))
   const code=err.http||err.status||500
   res.status(Number.isInteger(code)&&code>=400&&code<600?code:500).json({error:err.http?err.message:code===413?'文件太大，请换一份。':code===400?'内容无法读取，请重试。':'操作未完成，请重试或重启工作室。',reason:err.reason||''})
 })
}
export async function serverListen(app,host,port){
 return await new Promise((ok,bad)=>{
  const srv=http.createServer({maxHeaderSize:16000},app)
  srv.requestTimeout=240000
  srv.on('error',bad)
  srv.listen({host,port,exclusive:true},()=>ok(srv))
 })
}
export function guestRoutes(app,service,listen){
 for(const f of ['site.css','guest.css','guest.mjs','shared.mjs','icons.mjs','art/river.png','art/objects.png','art/amber.png','art/red.png','art/cyan.png','mark.svg'])app.get('/'+f,(q,r)=>renderFile(r,f))
 app.get('/brush.ttf',(q,r)=>r.sendFile(path.join(base,'fonts','MaShanZheng-Regular.ttf')))
 app.get('/e/:id',(q,r)=>{service.load(q.params.id);return renderFile(r,'guest.html')})
 const pass=q=>q.headers.cookie?.split(/;\s*/).find(x=>x.startsWith('ja_seat='))?.slice(8)
 const scope=q=>'/join/'+q.params.id
 app.get('/join/:id',(q,r)=>r.json(service.guest(q.params.id,pass(q))))
 app.get('/join/:id/calendar.ics',(q,r)=>{
   const view=service.guest(q.params.id,pass(q))
   if(!view.seat||view.status==='ended')throw new PublicError('请核对本场入场票。',403)
   r.setHeader('Content-Disposition','attachment; filename="JiangAn.ics"')
   r.type('text/calendar').send(service.calendar(service.load(q.params.id)))
 })
 app.get('/join/:id/picture.jpg',async(q,r)=>{
   const e=service.load(q.params.id)
   const photo=await service.thumbnail(e)
   r.type('jpeg').send(photo)
 })
 app.post('/join/:id',(q,r)=>{
   const {id}=q.params,body=q.body||{}
   const settings={httpOnly:true,sameSite:'strict',path:scope(q)}
   if(body.action==='join'){
     const x=service.join(id,body,pass(q))
     r.cookie('ja_seat',x.pass,{...settings,maxAge:Math.max(60000,x.view.end-Date.now()+86400000)})
     return r.json(x.view)
   }
   const data=service.ticket(id,pass(q),body.action)
   if(body.action==='cancel')r.clearCookie('ja_seat',settings)
   r.json(data)
 })
}
export function lanDoor(service,defaultPort,qa=false){
 let srv=null,current=null,starting=false
 const available=()=>qa?['127.0.0.2']:guestHosts()
 const status=()=>({open:!!current,hosts:available(),url:current?'http://'+current.ip+':'+current.port:''})
 const stop=async()=>{
   if(!srv)return status()
   srv.closeAllConnections()
   await new Promise(resolve=>srv.close(resolve))
   srv=null;current=null
   return status()
 }
 const start=async(ip)=>{
   if(starting||current)return status()
   if(!available().includes(ip))throw new PublicError('请先连接可信的局域网。')
   starting=true
   try{
    const app=express()
    const loc={ip,port:defaultPort}
    walls(app,true,()=>loc)
    guestRoutes(app,service,()=>loc);errors(app)
    try{srv=await serverListen(app,ip,defaultPort)}
    catch(e){if(e.code!=='EADDRINUSE')throw e;srv=await serverListen(app,ip,0)}
    loc.port=srv.address().port;current=loc
    return status()
   }catch{throw new PublicError('未能打开同网报名，请检查网络。',503)}
   finally{starting=false}
 }
 return {status,start,stop}
}
