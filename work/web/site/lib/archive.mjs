import {crc32} from 'node:zlib'
import {open,unlink} from 'node:fs/promises'
import path from 'node:path'
import {tmpdir} from 'node:os'
import {randomUUID} from 'node:crypto'
import {pipeline} from 'node:stream/promises'

// 一次只排一页。临时文件只对当前进程可读，打开后立即取消文件名，关掉即回收。
// 计算完就让出排版队列，慢速下载不会一直挡着下一个人的预览或听写。
export async function paperBundle(res,render){
 const temp=path.join(tmpdir(),'ja-paper-'+randomUUID())
 const handle=await open(temp,'wx+',0o600)
 let anonymous=false
 try{
  try{await unlink(temp);anonymous=true}catch(err){if(process.platform!=='win32')throw err}
  await render({
   get destroyed(){return res.destroyed},
   write:b=>handle.writeFile(b)
  })
  if(res.destroyed)return
  const {size}=await handle.stat()
  res.type('application/zip')
  res.set('Content-Length',String(size))
  res.set('X-Accel-Limit-Rate','253952')
  res.locals.renderDone?.()
  await pipeline(handle.createReadStream({start:0,autoClose:false}),res)
 }finally{
  await handle.close()
  if(!anonymous)await unlink(temp)
 }
}
export function archive(response){
 let offset=0
 const chunks=[]
 const words=(...values)=>{let buf=Buffer.alloc(values.length*2);values.forEach((v,i)=>buf.writeUInt16LE(v,i*2));return buf}
 const longs=(...values)=>{let buf=Buffer.alloc(values.length*4);values.forEach((v,i)=>buf.writeUInt32LE(v,i*4));return buf}
 async function send(buf){
  if(response.destroyed)throw Error('closed')
  offset+=buf.length
  await response.write(buf)
 }
 async function file(name,data){
  const bytes=Buffer.isBuffer(data)?data:Buffer.from(data)
  const filename=Buffer.from(name)
  const d=new Date()
  const date=d.getUTCDate()+((d.getUTCMonth()+1)<<5)+((d.getUTCFullYear()-1980)<<9)
  const detail=Buffer.concat([words(20,0x0800,0,0,date),longs(crc32(bytes),bytes.length,bytes.length),words(filename.length,0)])
  chunks.push(Buffer.concat([longs(0x02014b50),words(20),detail,words(0,0,0),longs(0,offset),filename]))
  await send(Buffer.concat([longs(0x04034b50),detail,filename]))
  await send(bytes)
 }
 return {file,folder:name=>({file:(item,data)=>file(name+'/'+item,data)}),async finish(){
  const central=Buffer.concat(chunks),pos=offset
  await send(central);await send(Buffer.concat([longs(0x06054b50),words(0,0,chunks.length,chunks.length),longs(central.length,pos),words(0)]))
 }}
}
