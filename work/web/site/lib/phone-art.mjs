// 只收本人确认的静态画稿。原文件按字节保留在私人书案，不给访客提供原件下载地址。
import express from 'express'
import sharp from 'sharp'
import {publicText,PublicError} from './model.mjs'
import {chunks} from './label.mjs'
import {owner} from './context.mjs'
export const importedArt='ChatGPT · 本人导入'
export const declaration='画稿来自使用者声明，发布前需复核授权及标识'
const reject=(s,c)=>{throw new PublicError(s,c)}
const maxBytes=16*1024*1024
const valid=async bytes=>{
 if(!Buffer.isBuffer(bytes)||bytes.length<35)reject('图片不完整，请重新选图。')
 const png=bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))
 const jpeg=bytes[0]===255&&bytes[1]===216&&bytes[2]===255
 const webp=bytes.toString('latin1',0,4)==='RIFF'&&bytes.toString('latin1',8,12)==='WEBP'
 if(!(png||jpeg||webp))reject('请选择静态 PNG、JPG 或 WebP 图片。')
 try{
  if(png)for(const z of chunks(bytes)){
   if(z.kind==='acTL')reject('请选一张静态画稿。')
   if(z.kind==='IEND'&&z.end!==bytes.length)reject('请用保存的原图。')
  }
  const input=sharp(bytes,{limitInputPixels:16000000,failOn:'warning',sequentialRead:true})
  const m=await input.metadata()
  if(!['jpeg','png','webp'].includes(m.format)||!m.width||!m.height||m.pages>1||m.delay?.length)reject('请选一张静态画稿。')
  if(Math.min(m.width,m.height)<512)reject('图片太小，请从 ChatGPT 保存原图。')
  if(Math.max(m.width,m.height)>5400||Math.max(m.width,m.height)>3*Math.min(m.width,m.height))reject('请选接近方形的画稿。')
  await input.rotate().resize({width:512,height:512,fit:'inside'}).flatten({background:'#fff9eb'}).jpeg().toBuffer()
 }catch(e){
  if(e instanceof PublicError)throw e
  reject('图片无法读取，请换用清晰原图。')
 }
}
export function pictureImport(app,{store,artSpace}){
 const active=new Set()
 app.post('/api/paint/import',(q,r,next)=>{
  if(!q.hasShelfCookie)reject('请刷新页面后再试。',403)
  if(q.get('X-Art-Space')!==artSpace())reject('书案已切换，请刷新页面。',409)
  if(q.get('X-Art-Source')!=='own-chatgpt' || !q.is('application/octet-stream'))reject('请先确认画稿来源和使用权。')
  let theme
  try{theme=publicText(decodeURIComponent(q.get('X-Art-Theme')||''),20)}catch{}
  if(!theme||!/^[-A-Za-z0-9\u3400-\u9fff ·,，。!！、:：《》]+$/.test(theme))reject('请用公开的中文或英文主题。')
  const style=q.get('X-Art-Style')
  if(!/^[012]$/.test(style))reject('请重新选择款式。')
  const id=owner()
  if(active.has(id)||active.size>=2)reject('正在收图，请稍后再试。',429)
  active.add(id)
  r.once('close',()=>active.delete(id))
  r.locals.art={theme,style:Number(style)}
  next()
 },express.raw({type:'application/octet-stream',limit:maxBytes,inflate:false}),async(q,r)=>{
   await valid(q.body)
   if(r.destroyed)return
   const {theme,style}=r.locals.art
   const id=store.importArt(theme,style,q.body,importedArt)
   r.json({id,theme,style,provider:importedArt})
 })
}
