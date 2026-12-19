// 只从像素定位显式标识。元数据、文件名、生成工具记录都不参与显式判断。
import sharp from 'sharp'
import fs from 'node:fs'
import {PublicError,inspectPublicPhoto} from './model.mjs'
let runtime
const norm=(s)=>String(s).normalize('NFKC').toUpperCase().replace(/[\s：:《》【】（()）_，、。.,·•~—-]/g,'').replace(/[Ａ]/g,'A')
export function markText(s){
 const t=norm(s)
 if(/(?:非|不含|并非|不使用|不是|拒绝|没有|禁止|未经|无|无任何|NOT|NO)(?:由|使用)?(?:生成式)?(?:AI|人工智能)/.test(t))return ''
 const x=t.match(/(?:A[I1L|!丨工]|人工智[能熊]|人工[智知]能|人工智能技术)(?:辅助|工具|技术|模型|绘画|作图|智能|平台|软件|内容|参与|自动|创作|制作|算法|已|模拟|参与创作|大模型|所|图像|原创|图片|部分|数字|绘制|深度|完全|设计|一键|提供|自动化|创意|美术){0,4}(?:生成(?:合成)?|生成式|合成|制作|创作|创制|绘制|绘图|绘画|作画|画作|制图|作图|生成的|出图|创绘|设计|智绘|扩图|创意合成)|(?:生成|合成)(?:于|自|使用)?AI(?:工具|模型)?|A[I1L|!丨]G[C(]|A[I1L|!丨](?:GENERAT(?:ED|E|ION)|CREATED|CREATION|MADE|ASSISTED|SYNTHESI[ZS]ED|ARTWORK)|(?:GENERATED|CREATED|MADE|ART|SYNTHESI[ZS]ED|DRAWN)(?:WITH|USING|BY)(?:AN)?A[I1L|!](?:MODEL)?|(?:人工智能|AI)(?:生[咸城戚]|[生牛]成|[合台]成)|(?:智谱|豆包|即梦|文心一格|可灵|通义万相|绘蛙|千问|海螺)(?:AI)?(?:生成|创作)/)
 if(!x)return ''
 return x[0].slice(0,40).replace(/^A[1L丨!|工]/,'AI').replace(/(BY|WITH)A[1L丨!|]$/,'$1AI')
}
async function load(){
 const [{default:models},ort]=await Promise.all([import('@gutenye/ocr-models/node'),import('onnxruntime-node')])
 const keys=['',...fs.readFileSync(models.dictionaryPath,'utf8').trimEnd().split(/\r?\n/),' ']
 const opts={executionProviders:['cpu'],intraOpNumThreads:1,enableCpuMemArena:false,enableMemPattern:false,interOpNumThreads:1,graphOptimizationLevel:'all'}
 const [det,rec]=await Promise.all([ort.InferenceSession.create(models.detectionPath,opts),ort.InferenceSession.create(models.recognitionPath,opts)])
 return {det,rec,keys,ort}
}
const limitInputPixels=36000000
export function inputImage(b){return sharp(b,{limitInputPixels,failOn:'error',animated:false})}
export async function assertImage(b){
 if(!Buffer.isBuffer(b)||b.length<35||b.length>25*1024*1024)throw new PublicError('请选25兆以内的图片。')
 let info
 try{info=await inputImage(b).metadata()}catch{throw new PublicError('图片无法打开，请换一张。')}
 if(!['png','jpeg','webp'].includes(info.format)||!info.width||!info.height||info.width*info.height>limitInputPixels||Math.max(info.width,info.height)>16000||Math.min(info.width,info.height)<32||info.pages>1)throw new PublicError('请选静态常用图片，限3600万像素。')
 return info
}
function tensor(rgb,w,h,ort,detect){
 const n=w*h,d=new Float32Array(3*n)
 const m=detect?[.485,.456,.406]:[.5,.5,.5]
 const v=detect?[.229,.224,.225]:[.5,.5,.5]
 for(let c=0;c<3;c++){
   const scale=1/(255*v[c]),bias=m[c]/v[c]
   for(let j=2-c,i=n*c;j<3*n;i++,j+=3)d[i]=rgb[j]*scale-bias
 }
 return new ort.Tensor('float32',d,[1,3,h,w])
}
function boxes(pred,w,h,th=.29){
 const todo=new Int32Array(w*h),out=[]
 for(let i=0;i<pred.length;i++){
   if(pred[i]<th)continue
   let x1=w,y1=h,x2=0,y2=0,tail=1,n=0,conf=0
   todo[0]=i
   conf+=pred[i];pred[i]=-1
   while(n<tail){
     const idx=todo[n++],x=idx%w,y=Math.floor(idx/w)
     x1=Math.min(x,x1);x2=Math.max(x,x2);y1=Math.min(y,y1);y2=Math.max(y,y2)
     for(let v=Math.max(0,y-1);v<=Math.min(h-1,y+1);v++)for(let u=Math.max(0,x-1);u<=Math.min(w-1,x+1);u++){
       const j=v*w+u
       if(pred[j]>=th){conf+=pred[j];pred[j]=-1;todo[tail++]=j}
     }
   }
   const dx=x2-x1+1,dy=y2-y1+1
   if(dx<3||dy<3||tail<14||conf/tail<.415||dx>w*.98&&dy>h*.25)continue
   const x=(x1+x2)/2/w,y=(y1+y2)/2/h
   out.push({x,y,x1,y1,x2,y2,dx,dy,edge:Math.min(x,1-x,y,1-y),prob:conf/tail})
 }
 return out.sort((a,b)=>(a.edge<.18?0:1)-(b.edge<.18?0:1)||b.prob-a.prob).slice(0,70)
}
function area(b,w,h,W,H,extra=.64){
 const pad=extra*(b.dx*b.dy)/(b.dx+b.dy)
 const left=Math.max(0,Math.floor((b.x1-pad)*W/w)),top=Math.max(0,Math.floor((b.y1-pad)*H/h))
 const width=Math.min(W,Math.ceil((b.x2+1+pad)*W/w))-left,height=Math.min(H,Math.ceil((b.y2+1+pad)*H/h))-top
 return {left,top,width,height}
}
async function recognize(raw,params,rect,r,rotate,stretch=1){
 const {rec,keys,ort}=r
 let img=sharp(raw,{raw:params}).extract(rect)
 if(rotate){
   const crop=await img.raw().toBuffer()
   img=sharp(crop,{raw:{width:rect.width,height:rect.height,channels:3}}).rotate(rotate)
 }
 const w=Math.min(1152,Math.max(28,Math.round(48*stretch*(rotate?rect.height/rect.width:rect.width/rect.height))))
 const pixels=await img.resize(w,48,{fit:'fill',kernel:'lanczos3'}).raw().toBuffer()
 const input=tensor(pixels,w,48,ort,false)
 const result=await rec.run({[rec.inputNames[0]]:input})
 const logits=result[rec.outputNames[0]]
 const [_,steps,dim]=logits.dims
 let last=0,word='',total=0,count=0
 for(let t=0;t<steps;t++){
   let c=0,best=0
   for(let i=0;i<dim;i++){const score=logits.data[t*dim+i];if(score>best){best=score;c=i}}
   if(c!==0&&c!==last&&best>.22){word+=keys[c]||'';total+=best;count++}
   last=c
 }
 return {word,prob:count?total/count:0}
}
function locate({x,y}){
 const col=x<.34?'左':x>.66?'右':''
 return (col+(y<.33?'上':y>.67?'下':'中'))||'中'
}
async function detect(raw,params,target,r,offset=0){
 const {det,ort}=r
 const W=params.width,H=params.height
 const scale=Math.min(2.5,target/Math.max(W,H))
 const w=Math.max(32,Math.round(W*scale/32)*32),h=Math.max(32,Math.round(H*scale/32)*32)
 let img=sharp(raw,{raw:params}).resize(w,h,{fit:'fill'})
 if(offset)img=img.sharpen({sigma:1.5}).normalise()
 const rgb=await img.raw().toBuffer()
 const res=await det.run({[det.inputNames[0]]:tensor(rgb,w,h,ort,true)})
 const regions=boxes(res[det.outputNames[0]].data,w,h,offset?.205:.288)
 const seen=[]
 let uncertain=false
 for(const b of regions){
   const rec=area(b,w,h,W,H)
   if(rec.width<5||rec.height<5)continue
   if(b.dy>h*.65&&b.dx>w*.6)continue
   const turns=rec.height>rec.width*1.6?[270,90,0]:[0]
   for(const rot of turns){
     const read=await recognize(raw,params,rec,r,rot)
     if(!read.word)continue
     const {word,prob}=read
     const tag=markText(word)
     const item={word,prob,rect:rec,x:b.x,y:b.y}
     if(process.env.JIANGAN_DIAG==='synthetic')console.log(Math.round(b.x*100),Math.round(b.y*100),word,prob.toFixed(2))
     if(tag&&prob>.52)return {found:resultOf(item,tag,W,H),regions:regions.length}
     if(/AI|A1|人工智|生成|合成|GENERA|CREATED|AIG/i.test(norm(word))&&!/(?:非|不是|无|NOT)AI/.test(norm(word))){
       uncertain=true
       for(const prev of seen){
         const dx=Math.abs(b.x-prev.x)*W,dy=Math.abs(b.y-prev.y)*H
         if(dy>Math.max(rec.height,prev.rect.height)*1.5||dx>1.1*(rec.width+prev.rect.width))continue
         const joined=prev.x<=b.x?prev.word+word:word+prev.word
         const tag=markText(joined)
         if(tag&&prob>.52&&prev.prob>.52)return {found:resultOf(item,tag,W,H),regions:regions.length}
       }
       if(!offset&&prob<.91){
         const retry=await recognize(raw,params,area(b,w,h,W,H,.88),r,rot,1.08)
         const t=markText(retry.word)
         if(t&&retry.prob>.60)return {found:resultOf({...item,prob:retry.prob},t,W,H),regions:regions.length}
       }
     }
     seen.push(item)
   }
 }
 return {regions:regions.length,uncertain}
}
function resultOf(a,tag,w,h){
 const rect=a.rect
 return {seen:true,label:tag,where:locate(a),position:[rect.left/w,rect.top/h,rect.width/w,rect.height/h],shortRatio:+(Math.min(rect.height,rect.width)/Math.min(w,h)).toFixed(3)}
}
let queued=0,chain=Promise.resolve()
export function inspectVisible(b,{extra=true}={}){
 if(queued>40)throw new PublicError('图片较多，请等上一批完成。',429)
 queued++
 const run=chain.then(async()=>{
  await assertImage(b)
  const r=await (runtime??=load())
  const {data,info}=await inputImage(b).rotate().flatten({background:'#ffffff'}).removeAlpha().toColourspace('srgb').resize({width:2600,height:2600,fit:'inside',withoutEnlargement:true}).raw().toBuffer({resolveWithObject:true})
  const params={width:info.width,height:info.height,channels:3}
  let uncertain=false
  for(const [size,alt] of extra?[[960,0],[1536,1]]:[[960,0]]){
   const scan=await detect(data,params,size,r,alt)
   if(scan.found)return scan.found
   uncertain ||= !!scan.uncertain
   if(size>Math.max(info.width,info.height)*2)break
  }
  if(extra){
    // 把纵向的浅色小字转正，拉开灰度后重读，结果框再转回原图。
    const img=await sharp(data,{raw:params}).rotate(270).greyscale().clahe({width:Math.min(48,params.width),height:Math.min(48,params.height),maxSlope:7}).raw().toBuffer({resolveWithObject:true})
    const gray=img.data,rgb=Buffer.allocUnsafe(gray.length*3)
    for(let i=0;i<gray.length;i++)rgb[3*i]=rgb[3*i+1]=rgb[3*i+2]=gray[i]
    const turned=await detect(rgb,{width:img.info.width,height:img.info.height,channels:3},1088,r,1)
    if(turned.found){
      const o=turned.found
      const [x,y,w,h]=o.position
      return {...o,position:[1-y-h,x,h,w],where:locate({x:1-y-h/2,y:x+w/2})}
    }
    uncertain ||= !!turned.uncertain
  }
  return {seen:false,uncertain,label:'',where:''}
 })
 chain=run.catch(()=>{}).finally(()=>{queued--})
 return run
}
export async function secondLook(b){
 await assertImage(b)
 const jpg=await inputImage(b).rotate().resize({width:2048,height:2048,fit:'inside',withoutEnlargement:true}).flatten({background:'#fff'}).jpeg({quality:95}).toBuffer()
 const r=await inspectPublicPhoto(jpg)
 return {seen:r.seen===true,label:r.label||'',where:r.where||'',note:r.note||''}
}
