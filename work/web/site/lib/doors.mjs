import http from 'node:http'
import {createHash} from 'node:crypto'
import {readFileSync,readdirSync} from 'node:fs'
import {origin,production} from './context.mjs'
import path from 'node:path'
import express from 'express'
import {base} from './render.mjs'
import {PublicError} from './model.mjs'

// 主办方和报名者共用一个域名，所有写入校验同源。
export const website=path.join(base,'public')
// 邀请函、票面和书案始终实时查。只有公开界面程序与样式可以跨页复用。
const assets=new Map()
const digest=createHash('sha256')
for(const name of readdirSync(website,{withFileTypes:true}).filter(x=>x.isFile()&&/^[a-z][a-z0-9-]*\.(?:mjs|css)$/.test(x.name)).map(x=>x.name).sort()){
 const bytes=readFileSync(path.join(website,name))
 assets.set(name,bytes)
 digest.update(name).update('\0').update(bytes).update('\0')
}
const edition=digest.digest('hex').slice(0,16)
const ui='/ui/'+edition+'/'
const link=(prefix,name)=>prefix+(assets.has(name)?ui:'/')+name
const pages=new Map(['index.html','guest.html'].map(name=>{
 const html=readFileSync(path.join(website,name),'utf8')
 return [name,html.replace(/((?:href|src)=")\/([a-z][a-z0-9-]*\.(?:css|mjs))(?=")/g,(_,p,f)=>link(p,f))]
}))
for(const [name,source] of assets){
 if(name.endsWith('.css'))assets.set(name,source.toString('utf8').replace(/(@import url\(['"])\/([a-z][a-z0-9-]*\.css)(?=['"])/g,(_,p,f)=>link(p,f)))
}
export const renderFile=(res,file)=>res.set('Cache-Control','private, no-store').type('html').send(pages.get(file))
export function walls(app){
 app.disable('x-powered-by');app.disable('etag')
 app.enable('case sensitive routing')
 app.use((req,res,next)=>{
   const expected=new URL(origin)
  res.set({'X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY','Referrer-Policy':'no-referrer','Cross-Origin-Resource-Policy':'same-origin','Cache-Control':'no-store','Permissions-Policy':'camera=(),geolocation=(),microphone='+(/^\/(join|e)\//.test(req.path)?'()':'(self)'),
   'Content-Security-Policy':"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' data: blob:; media-src 'self' blob:; connect-src 'self'; form-action 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'"})
  const host=String(req.headers.host||'')
  if(host!==expected.host)return res.status(403).end()
  if(req.headers.origin&&req.headers.origin!==expected.origin)return res.status(403).end()
  if(req.method!=='GET'&&req.method!=='HEAD'&&req.headers['x-jiang-an']!=='studio')return res.status(403).json({error:'请从本页操作。'})
  if(req.headers['sec-fetch-site']==='cross-site'&&req.headers['sec-fetch-mode']!=='navigate')return res.status(403).end()
  if(!['GET','HEAD','POST','DELETE'].includes(req.method))return res.status(405).end()
  next()
 })
 app.get(/^\/ui\/([0-9a-f]{16})\/([a-z][a-z0-9-]*\.(?:mjs|css))$/,(q,r,next)=>{
  const name=q.params[1]
  if(!assets.has(name))return next()
  // 老页面跨过一次更新后仍可继续操作，不缓存不匹配的版本。
  r.set('Cache-Control',q.params[0]===edition?'private, max-age=604800, immutable':'private, no-store')
  r.type(name.endsWith('.css')?'text/css':'text/javascript').send(assets.get(name))
 })
 app.use(express.json({limit:'80kb'}))
}
export function errors(app){
 app.use((req,res)=>res.status(404).json({error:'页面不存在，请返回重试。'}))
 app.use((err,req,res,next)=>{
   if(res.headersSent)return next(err)
   if(process.env.JIANGAN_QA==='1'&&!err.http)console.error('request',err.name,err.code||'',err.stack?.split('\n').filter(l=>l.trim().startsWith('at ')).slice(0,2).join(' '))
   const code=err.http||err.status||500
   res.status(Number.isInteger(code)&&code>=400&&code<600?code:500).json({error:err.http?err.message:code===413?'文件太大，请换一份。':code===400?'内容无法读取，请重试。':'操作未完成，请稍后再试。',reason:err.reason||''})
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
export function calendarFile(q,r,data){
 const how=q.query.open==='1'?'inline':'attachment'
 r.set({'Content-Type':'text/calendar; charset=utf-8','Content-Disposition':how+'; filename="JiangAn.ics"','Cache-Control':'private, no-store'})
 return r.send(data)
}
export function guestRoutes(app,service){
 app.get('/e/:id',(q,r)=>{service.load(q.params.id);return renderFile(r,'guest.html')})
 const pass=q=>q.headers.cookie?.split(/;\s*/).find(x=>x.startsWith('ja_seat='))?.slice(8)
 const scope=q=>'/join/'+q.params.id
 app.get('/join/:id',(q,r)=>r.json(service.guest(q.params.id,pass(q))))
 app.post('/join/:id/ttlooks',(q,r)=>{
   if(!service.looks)throw new PublicError('暂不可用。',404)
   const e=service.guest(q.params.id,pass(q))
   r.json(service.looks({...e,id:q.params.id},q.body?.look))
 })
 // 仅凭这一场原来的入场凭证返回摘要，列表不下发票号和昵称。
 app.get('/join/:id/ticket',(q,r)=>{
   const e=service.guest(q.params.id,pass(q))
   if(!e.seat)throw new PublicError('请用报名时的浏览器查看。',403)
   const {theme,venue,start,end,status}=e
   r.json({theme,venue,start,end,status,checked:!!e.seat.checked})
 })
 app.get('/join/:id/calendar.ics',(q,r)=>{
   const view=service.guest(q.params.id,pass(q))
   if(!view.seat||view.status==='ended')throw new PublicError('请核对本场入场票。',403)
   calendarFile(q,r,service.calendar(service.load(q.params.id)))
 })
 app.get('/join/:id/picture.jpg',async(q,r)=>{
   const e=service.load(q.params.id)
   const photo=await service.thumbnail(e)
   r.type('jpeg').send(photo)
 })
 app.post('/join/:id',(q,r)=>{
   const {id}=q.params,body=q.body||{}
   const settings={secure:production,httpOnly:true,sameSite:'lax',path:scope(q)}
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
