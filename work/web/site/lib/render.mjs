import fs from 'node:fs'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
import {Resvg} from '@resvg/resvg-js'
import {PDFDocument,PDFName,PDFString} from 'pdf-lib'
import {deflateSync} from 'node:zlib'
import {stampDpi,hash,withLabel,escape,labelFor} from './label.mjs'
import sharp from 'sharp'
import {dataUrl} from './image-uri.mjs'
import {gallery} from '../public/collections.mjs'
import QRCode from 'qrcode'
export const base=fileURLToPath(new URL('../',import.meta.url))
const fonts=['MaShanZheng-Regular.ttf','JASong.ttf','JASans.ttf'].map(f=>path.join(base,'fonts',f))
export const FONT={pen:'Ma Shan Zheng',book:'JA Song',sans:'JA Sans'}
export const mm=n=>n/25.4*72
export const dot=n=>Math.round(n/25.4*300)
export const chars=s=>Array.from(String(s))
export const width=t=>chars(t).reduce((a,c)=>a+(/[\x00-\x7F]/.test(c)?/[il,. !'1]/.test(c)?.38:.66:1),0)
export function type(text,x,y,size,color='#203e35',family='book',anchor='start',space=0,more=''){
 return `<text x="${x}" y="${y}" text-anchor="${anchor}" font-family="${FONT[family]||family}, JA Song, JA Sans" font-size="${size}" fill="${color}" letter-spacing="${space}" ${more}>${escape(text)}</text>`
}
export function line(x1,y1,x2,y2,c,w=.3,style=''){return `<path d="M${x1} ${y1}L${x2} ${y2}" fill="none" stroke="${c}" stroke-width="${w}" ${style}/>`}
export function box(x,y,w,h,fill,stroke='none',sw=0,r=0){return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>`}
export function stack(t,x,y,size,gap,color,font='pen'){
 return chars(t).map((c,i)=>type(c,x,y+i*(size+gap),size,color,font,'middle')).join('')
}
export function seal(text,x,y,size,color='#af3826',base='#fff5de'){
 const cs=chars(text),cols=cs.length>2?2:1,rows=Math.ceil(cs.length/cols)
 return `<g transform="translate(${x} ${y}) rotate(-3)">${box(0,0,size*cols,size*rows,color,color,.2,.6)}${box(.53,.53,size*cols-1.06,size*rows-1.06,'none',base,.22,.35)}
 ${cs.map((ch,k)=>type(ch,((cols-1-Math.floor(k/rows))+.5)*size,(k%rows+.82)*size,size*.86,base,'pen','middle')).join('')}</g>`
}
export function tag(w,h,bleed,ink='#263d35',paper='#fff6e2',side='right',insetX=0,insetY=0,clear=false){
 const z=Math.min(w+2*bleed,h+2*bleed),fs=z*.070
 const len=fs*3.48,th=fs*1.25,g=.028*Math.min(w,h)
 const x=(side==='right'?w-g-len:g)-insetX,y=h-g-th-insetY
 return (clear?'':box(x,y,len,th,ink,'none',0,.64))+type('AI生成',x+len/2,y+fs*.978,fs,clear?ink:paper,'sans','middle',.012)
}
export function qr(url,x,y,size,ink='#112d26'){
 if(!url)return ''
 const q=QRCode.create(url,{errorCorrectionLevel:'M'}).modules
 const n=q.size,v=size/(n+8)
 const points=[]
 for(let a=0;a<n;a++)for(let b=0;b<n;b++)if(q.get(a,b))points.push('M'+(b+4)+' '+(a+4)+'h1v1h-1Z')
 return `<g transform="translate(${x} ${y}) scale(${v})">${box(0,0,n+8,n+8,'#fff')}<path fill="${ink}" d="${points.join('')}"/></g>`
}
export function picture(data,x,y,w,h=w,more=''){
 return `<image x="${x}" y="${y}" width="${w}" height="${h}" preserveAspectRatio="xMidYMid meet" xlink:href="${data}" ${more}/>`
}

const builtins=new Map()
export function builtin(file){
 if(!Object.hasOwn(gallery,file)&&!['objects','river','plate'].includes(file))throw Error('missing art')
 if(!builtins.has(file)&&builtins.size>=2)builtins.delete(builtins.keys().next().value)
 if(!builtins.has(file))builtins.set(file,fs.readFileSync(path.join(base,'public','art',file+'.png')))
 return builtins.get(file)
}
const sampleCache=new Map()
export async function insertArt(buff,pixels){
 const key=hash(buff)+'-'+pixels
 if(sampleCache.has(key))return sampleCache.get(key)
 const b=await sharp(buff).rotate().resize({width:pixels,height:pixels,fit:'inside',withoutEnlargement:true}).flatten({background:'#fff9eb'}).jpeg({quality:96,chromaSubsampling:'4:4:4'}).toBuffer()
 if(sampleCache.size>=4)sampleCache.delete(sampleCache.keys().next().value)
 let url=dataUrl(b)
 sampleCache.set(key,url)
 return url
}
export function render(body,ww,hh,b=0,max=0){
 let w=ww+2*b,h=hh+2*b
 const factor=max?max/Math.max(w,h):300/25.4
 const W=Math.round(w*factor),H=Math.round(h*factor)
 const markup=`<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${W}" height="${H}" viewBox="${-b} ${-b} ${w} ${h}" preserveAspectRatio="none">${body}</svg>`
 const renderer=new Resvg(markup,{font:{fontFiles:fonts,loadSystemFonts:false,defaultFontFamily:'JA Song',sansSerifFamily:'JA Sans',serifFamily:'JA Song'},languages:['zh-CN','en'],textRendering:2})
 return renderer.render().asPng()
}
export const mark=(raw,id,brand='江岸拾光')=>withLabel(stampDpi(raw),labelFor(brand,id))
export async function proofPdf(pages,title){
 const doc=await PDFDocument.create()
 doc.setTitle(title)
 doc.setAuthor('江岸拾光')
 doc.setCreator('JiangAn Studio')
 doc.setSubject('AI生成 · 300 ppi · sRGB · Print at actual size')
 for(const {png,w,h,b=0} of pages){
   const W=mm(w+2*b),H=mm(h+2*b)
   const page=doc.addPage([W,H])
   page.setBleedBox(0,0,W,H);page.setTrimBox(mm(b),mm(b),mm(w),mm(h));page.setCropBox(0,0,W,H)
   const {data,info}=await sharp(png).flatten({background:'white'}).toColourspace('srgb').removeAlpha().raw().toBuffer({resolveWithObject:true})
   const stream=doc.context.stream(deflateSync(data,{level:4}),{Type:'XObject',Subtype:'Image',Width:info.width,Height:info.height,ColorSpace:'DeviceRGB',BitsPerComponent:8,Filter:'FlateDecode',Interpolate:false})
   const ref=doc.context.register(stream)
   page.node.setXObject(PDFName.of('Artwork'),ref)
   const drawing=doc.context.stream('q\n'+W.toFixed(5)+' 0 0 '+H.toFixed(5)+' 0 0 cm\n/Artwork Do\nQ\n')
   page.node.addContentStream(doc.context.register(drawing))
 }
 return Buffer.from(await doc.save({useObjectStreams:false}))
}
export function csv(rows){
 const cell=n=>{let s=String(n??'').replace(/[\u0000-\u001f]/g,' ');if(/^[\s]*[=@+\-＋－＝＠]/.test(s))s="'"+s
 return '"'+s.replaceAll('"','""')+'"'}
 return '\ufeff'+rows.map(a=>a.map(cell).join(',')).join('\r\n')+'\r\n'
}
export function dateCN(date=new Date()){
 return new Date(+date+8*3600000).toISOString().slice(0,10)
}
export async function visibleCopy(b){
 const {inspectMeta}=await import('./label.mjs')
 const info=inspectMeta(b)
 const m=await sharp(b,{limitInputPixels:36000000}).metadata()
 if(info.locked||info.hasAttachments||m.xmp||m.exif||m.iptc||m.comments?.length||m.hasProfile)throw Object.assign(new Error('原文件已有附加信息，请保留原作。'),{http:409})
 const size=Math.max(14,Math.ceil(Math.min(m.width,m.height)*.075))
 const hh=Math.ceil(size*1.55)
 const bottom=render(box(0,0,m.width,hh,'#183b36')+type('AI生成',m.width/2,hh*.72,Math.min(size,m.width/3.5),'#fff9e6','sans','middle'),m.width,hh,0,Math.max(m.width,hh))
 return sharp(b).extend({top:0,bottom:hh,left:0,right:0,background:'#183b36'}).composite([{input:bottom,left:0,top:m.height}]).png().toBuffer()
}
