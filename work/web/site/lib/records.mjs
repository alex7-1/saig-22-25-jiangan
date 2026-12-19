import {DatabaseSync} from 'node:sqlite'
import {randomUUID} from 'node:crypto'
import {mkdirSync} from 'node:fs'
import path from 'node:path'
import {csv,dateCN} from './render.mjs'
import {publicText,PublicError} from './model.mjs'
import {hash} from './label.mjs'
export function records(folder){
 mkdirSync(folder,{recursive:true})
 const db=new DatabaseSync(path.join(folder,'studio.sqlite'))
 db.exec(`PRAGMA journal_mode=WAL;
 PRAGMA busy_timeout=5000;
 PRAGMA foreign_keys=ON;
 PRAGMA secure_delete=ON;
 CREATE TABLE IF NOT EXISTS credit(digest TEXT PRIMARY KEY,doc TEXT NOT NULL,updated INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS paints(id TEXT PRIMARY KEY,theme TEXT,style INTEGER,provider TEXT,created INTEGER,bytes BLOB);
 CREATE TABLE IF NOT EXISTS works(id TEXT PRIMARY KEY,doc TEXT NOT NULL,updated INTEGER NOT NULL);
 `)
 const all=(q,...v)=>db.prepare(q).all(...v)
 const one=(q,...v)=>db.prepare(q).get(...v)
 const run=(q,...v)=>db.prepare(q).run(...v)
 function list(table){return all('SELECT doc FROM '+table+' ORDER BY updated DESC').map(x=>JSON.parse(x.doc))}
 function saveWork(cfg){
   const id=cfg.id||randomUUID()
   const doc={...cfg,id,at:Date.now()}
   run('INSERT INTO works VALUES(?,?,?) ON CONFLICT(id) DO UPDATE SET doc=excluded.doc,updated=excluded.updated',id,JSON.stringify(doc),doc.at)
   return doc
 }
 function paint(theme,style,bytes,provider){
   const id=randomUUID()
   run('INSERT INTO paints VALUES(?,?,?,?,?,?)',id,theme,style,provider,Date.now(),bytes)
   return id
 }
 function importArt(theme,style,bytes,provider){
   const same=one('SELECT id FROM paints WHERE theme=? AND style=? AND provider=? AND length(bytes)=? AND bytes=? LIMIT 1',theme,style,provider,bytes.length,bytes)
   if(same)return same.id
   const used=one('SELECT count(*) n,coalesce(sum(length(bytes)),0) size FROM paints')
   if(used.size+bytes.length>48*1024*1024||used.n>=150)throw new PublicError('画稿架已满，请先在书案整理旧画稿。',409)
   return paint(theme,style,bytes,provider)
 }
 function getArt(id){
   if(!id)return null
   const item=one('SELECT * FROM paints WHERE id=?',String(id))
   if(!item)throw new PublicError('没有这张画稿。',404)
   item.bytes=Buffer.from(item.bytes)
   return item
 }
 const artList=()=>all('SELECT id,theme,style,provider,created FROM paints ORDER BY created DESC')
 function read(d){const found=one('SELECT doc FROM credit WHERE digest=?',d);return found?JSON.parse(found.doc):null}
 const txt=(v,n)=>publicText(v,n)
 function write(record,{auto=false}={}){
   const d=String(record.digest)
   if(!/^[a-f0-9]{64}$/.test(d))throw new PublicError('请重新选图。')
   const existing=read(d)
   if(auto&&existing)return existing
   const title=typeof record.title==='string'?record.title.trim():''
   if(!title||title.length>90||/[<>\x00-\x1f]|(?:\d\D*){11}|@/.test(title))throw new PublicError('请换一个不含个人信息的作品名。')
   let source=String(record.source||'').trim()
   if(!source||source.length>380||/[\x00-\x1f<>@]|[?&](?:sig|login|key|token|phone|pass|auth|code)=/i.test(source))throw new PublicError('请写明素材出处，不填私人链接或联系方式。')
   const provenance=['自行拍摄','自行绘制','生成插画','公有领域','获准使用','待核对'].includes(record.provenance)?record.provenance:'待核对'
   const holder=txt(record.holder,64)
   const rights=txt(record.rights,150)
   if(!rights||!holder)throw new PublicError('请写明作者或工具、使用依据。')
   const date=record.date||dateCN()
   if(!/^\d{4}-\d\d-\d\d$/.test(date)||!Number.isFinite(Date.parse(date))||new Date(date).toISOString().slice(0,10)!==date)throw new PublicError('请核对日期。')
   const visible=['已检出','未检出','待核对','人工确认有','人工确认无'].includes(record.visible)?record.visible:'待核对'
   let producer=String(record.producer||'').slice(0,80),contentId=String(record.contentId||'').slice(0,100)
   const meta=auto?true:!!record.hidden
   const row={title,digest:d,provenance,source,holder,rights,date,visible,hidden:meta,producer:meta?producer:'',contentId:meta?contentId:'',checked:record.checked===true&&provenance!=='待核对',at:Date.now()}
   run('INSERT INTO credit VALUES (?,?,?) ON CONFLICT(digest) DO UPDATE SET doc=excluded.doc,updated=excluded.updated',d,JSON.stringify(row),row.at)
   return row
 }
 function autoCredit({title,bytes,id,holder='江岸拾光 · ChatGPT 内置绘图',source,rights='自拟主题并生成，保留生成标识，发布前复核用途与文字授权'}){
   return write({title,digest:hash(bytes),source,holder,rights,provenance:'生成插画',visible:'已检出',hidden:true,producer:'江岸拾光',contentId:id,checked:false},{auto:true})
 }
 function table(){
   return csv([['作品名','来源类别','出处或原始素材','作者或工具','使用依据与限制','日期','画面标识','文件标识','生成服务方','制作编号','权利核对','作品指纹'],...list('credit').map(r=>[r.title,r.provenance,r.source,r.holder,r.rights,r.date,r.visible,r.hidden?'有':'未确认',r.producer,r.contentId,r.checked?'已人工核对':'待核对',r.digest])])
 }
 function removeCredit(d){run('DELETE FROM credit WHERE digest=?',d)}
 function removeWork(id){run('DELETE FROM works WHERE id=?',id)}
 function removeArt(id){run('DELETE FROM paints WHERE id=?',id)}
 return {db,saveWork,paint,importArt,getArt,artList,read,write,autoCredit,table,credits:()=>list('credit'),works:()=>list('works'),removeWork,removeCredit,removeArt,close:()=>db.close()}
}
