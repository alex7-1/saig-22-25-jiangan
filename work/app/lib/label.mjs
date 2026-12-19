import {crc32,inflateSync} from 'node:zlib'
import {createHash,randomUUID} from 'node:crypto'
import {PublicError} from './model.mjs'

const sig=Buffer.from([137,80,78,71,13,10,26,10])
const head=Buffer.from('http://ns.adobe.com/xap/1.0/\0')
const key=Buffer.from('XML:com.adobe.xmp\0\0\0\0\0')
const ns='http://www.tc260.org.cn/ns/AIGC/1.0/'
const fields=['Label','ContentProducer','ProduceID','ReservedCode1','ContentPropagator','PropagateID','ReservedCode2']
const invalid=()=>{throw new PublicError('图片结构不完整，请换原图。')}
export const hash=b=>createHash('sha256').update(b).digest('hex')
export const escape=s=>String(s??'').replace(/[<>"'&]/g,k=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[k]))
const unesc=s=>s.replace(/&(?:quot|#34|#x22);/gi,'"').replace(/&apos;/g,"'").replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&amp;/g,'&')
export function labelFor(producer='JiangAnShiguang',id='JA-'+randomUUID(),type='1'){
  if(!/^[123]$/.test(type)||typeof producer!=='string'||typeof id!=='string'||!/^[\p{Letter}\p{Number} ._·-]{1,60}$/u.test(producer)||!/^[a-zA-Z0-9._-]{1,96}$/.test(id))throw new PublicError('请填写真实服务方和作品编号。')
  return {Label:String(type),ContentProducer:producer,ProduceID:id,ReservedCode1:'',ContentPropagator:producer,PropagateID:id,ReservedCode2:''}
}
export function chunk(kind,data){
  const b=Buffer.alloc(data.length+12)
  b.writeUInt32BE(data.length);b.write(kind,4,4,'ascii')
  data.copy(b,8);b.writeUInt32BE(crc32(b.subarray(4,-4)),b.length-4)
  return b
}
export function* chunks(b) {
  if(!b.subarray(0,8).equals(sig))invalid()
  let at=8,items=0,ended=false
  while(at+12<=b.length){
    const len=b.readUInt32BE(at),end=at+12+len
    if(end>b.length||++items>12000)invalid()
    const kind=b.toString('ascii',at+4,at+8)
    if(items===1&&kind!=='IHDR'||crc32(b.subarray(at+4,end-4))!==b.readUInt32BE(end-4))invalid()
    yield {kind,data:b.subarray(at+8,end-4),at,end}
    at=end
    if(kind==='IEND'){ended=true;break}
  }
  if(!ended)invalid()
}
function* segments(b) {
  if(b[0]!==255||b[1]!==216)invalid()
  let at=2
  while(at+4<=b.length){
    if(b[at]!==255)invalid()
    while(b[at+1]===255)at++
    const marker=b[at+1]
    if(marker===0xda||marker===0xd9)return
    if(at+4>b.length)invalid()
    const len=b.readUInt16BE(at+2),end=at+2+len
    if(len<2||end>b.length)invalid()
    yield {marker,data:b.subarray(at+4,end),at,end}
    at=end
  }
  invalid()
}
function parseLabel(text){
 const plain=unesc(text).trim()
 const hit=plain.match(/\{[^{}]{0,8000}"Label"\s*:\s*"?[123]"?[^{}]{0,8000}\}/i)
 if(!hit)return null
 try{
  const data=JSON.parse(hit[0])
  if(!data.ProduceID&&!data.ContentProducer)return null
  return Object.fromEntries(fields.map(f=>[f,typeof data[f]==='string'||typeof data[f]==='number'?String(data[f]).slice(0,256):'']))
 }catch{return null}
}
function check(b){
 const png=b.subarray(0,8).equals(sig)
 const jpeg=b[0]===255&&b[1]===216
 let existing=false,unsafe=false,hasAttachments=false,hidden=null,structured=false,blocks=[],insert=png?33:2
 let bytes=0
 function visit(str,isXmp,span){
   if(str.length>1800000||(bytes+=str.length)>5000000)throw new PublicError('图片附加信息太大，保留原件。')
   if(isXmp)blocks.push({...span,str})
   if(/AIGC|ContentProducer|ProduceID|digitalSourceType[^<>]{0,80}trainedAlgorithmicMedia/i.test(str)){
     existing=true
     hidden??=parseLabel(str)
     const raw=unesc(str).match(/\{\s*"AIGC"\s*:\s*\{[^{}]{1,16000}\}\s*\}/)
     if(raw){
       try {
         const obj=JSON.parse(raw[0]).AIGC
         if(fields.every(k=>typeof obj[k]==='string')&&['1','2','3'].includes(obj.Label))structured=true
       }catch{}
     }
   }
   if(/C2PA|c2pa\.claim|JUMBF|signatureManifest|xmpNote:HasExtendedXMP/i.test(str))unsafe=true
 }
 if(png){
  for(const z of chunks(b)){
   const {kind,data}=z
   if(kind==='IHDR')insert=z.end
   if(kind==='caBX'||kind==='acTL')unsafe=true
     if(!['IHDR','IDAT','IEND','PLTE','tRNS','pHYs','gAMA','sRGB','cHRM','bKGD','sBIT'].includes(kind))hasAttachments=true
     if(kind==='IEND'&&z.end!==b.length)unsafe=true
   if(['tEXt','iTXt','zTXt','eXIf'].includes(kind)){
     if(data.length>2000000){unsafe=true;continue}
     if(kind==='eXIf'){visit(data.toString('latin1'),false,z);continue}
     const end=data.indexOf(0)
     if(end<0||end>79){unsafe=true;continue}
     const k=data.toString('latin1',0,end)
     let at=end+1,compressed=kind==='zTXt'
     if(kind==='zTXt')at++
     if(kind==='iTXt'){
       compressed=data[at]===1;at+=2
       for(let j=0;j<2;j++){let i=data.indexOf(0,at);if(i<0){unsafe=true;break}at=i+1}
     }
     let d=data.subarray(at)
     if(compressed){try{d=inflateSync(d,{maxOutputLength:1800000})}catch{unsafe=true;continue}}
     const text=d.toString('utf8')
     if(k==='XML:com.adobe.xmp')visit(text,true,z)
     else visit(k+'\n'+text,false,z)
   }
  }
 }else if(jpeg){
  for(const z of segments(b)){
    if(z.marker===0xe0)insert=z.end
    if(z.marker===0xeb)unsafe=true
    if(z.marker>=0xe1&&z.marker<=0xef||z.marker===254)hasAttachments=true
    if(z.marker>=0xe1&&z.marker<=0xef||z.marker===254){
      if(z.data.subarray(0,head.length).equals(head))visit(z.data.subarray(head.length).toString('utf8'),true,z)
      else visit(z.data.toString('utf8'),false,z)
    }
  }
 }else{
   if(b.toString('ascii',0,4)==='RIFF'&&b.toString('ascii',8,12)==='WEBP'){
     let ptr=12
     while(ptr+8<=b.length){
       const type=b.toString('ascii',ptr,ptr+4),size=b.readUInt32LE(ptr+4)
       if(ptr+8+size>b.length)invalid()
       if(type==='XMP '||type==='EXIF')visit(b.toString('utf8',ptr+8,ptr+8+size),false,{})
       ptr+=8+size+(size%2)
     }
   }
   unsafe=true
 }
 return {png,jpeg,existing,unsafe:unsafe||blocks.length>1,hasAttachments,hidden,structured,insert,blocks}
}
export function inspectMeta(b){
 const {png,jpeg,existing,unsafe,hasAttachments,hidden,structured}=check(b)
 return {kind:png?'png':jpeg?'jpg':'webp',existing,hidden,locked:existing||unsafe,hasAttachments,structured,complete:structured&&!!(hidden?.ContentProducer&&hidden.ProduceID&&hidden.ContentPropagator&&hidden.PropagateID)}
}
// 添加到原元数据中。没有删除路径，任何已见标识、签名或格式冲突都保留。
export function withLabel(b,meta){
 const {png,jpeg,existing,unsafe,blocks,insert}=check(b)
 if(existing)throw new PublicError('已有生成标识，原样保留。',409)
 if(unsafe||!png&&!jpeg)throw new PublicError('此格式或签名只供查看，原样保留。',409)
 const desc=`<rdf:Description rdf:about="" xmlns:TC260="${ns}"><TC260:AIGC>${escape(JSON.stringify({AIGC:meta}))}</TC260:AIGC></rdf:Description>`
 let packet=`<x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">${desc}</rdf:RDF></x:xmpmeta>`
 let at=insert,end=at
 if(blocks.length){
   const z=blocks[0]
   if(z.str.includes('\ufffd')||!z.str.includes('</rdf:RDF>')||z.str.split('</rdf:RDF>').length!==2)throw new PublicError('原图信息格式特殊，未改动。',409)
   packet=z.str.replace('</rdf:RDF>',desc+'</rdf:RDF>');at=z.at;end=z.end
 }
 const raw=Buffer.from(packet,'utf8')
 if(jpeg&&raw.length+head.length+2>65535)throw new PublicError('原图的附加信息空间不足，未改动。',409)
 const part=png?chunk('iTXt',Buffer.concat([key,raw])):Buffer.concat([Buffer.from([255,225,(raw.length+head.length+2)>>8,(raw.length+head.length+2)&255]),head,raw])
 const out=Buffer.concat([b.subarray(0,at),part,b.subarray(end)])
 const back=inspectMeta(out)
 if(!back.complete||!back.hidden||fields.some(f=>back.hidden[f]!==meta[f]))throw new PublicError('写后复核未通过，请保留原文件。',500)
 return out
}
export function stampDpi(png,dpi=300){
 const phys=Buffer.alloc(9)
 phys.writeUInt32BE(Math.round(dpi/.0254),0)
 phys.writeUInt32BE(Math.round(dpi/.0254),4);phys[8]=1
 const parts=[sig]
 for(const z of chunks(png)){
   if(z.kind!=='pHYs')parts.push(png.subarray(z.at,z.end))
   if(z.kind==='IHDR')parts.push(chunk('pHYs',phys))
 }
 return Buffer.concat(parts)
}
