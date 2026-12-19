import {builtin,picture,box,type,stack,line,seal,tag,render,mark,insertArt,proofPdf,csv,dateCN,dot,width,chars} from './render.mjs'
import {hash} from './label.mjs'
import {PublicError,publicText} from './model.mjs'
import {gallery,artKey,seriesOf,accepted} from '../public/collections.mjs'
import {shortName,kindOf,printRights,printLine} from '../public/prints.mjs'
import {archive} from './archive.mjs'
import {importedArt,declaration} from './phone-art.mjs'
import sharp from 'sharp'

// 三个平面是成品净尺寸，袋子的图案走独立印花片，不把整只袋子当作印面。
export const products={
 card:{name:'明信片',w:148,h:105,kind:'横版，另附可书写背面'},
 bag:{name:'帆布袋',w:180,h:220,kind:'350 × 400 毫米袋身，正面居中印花'},
 magnet:{name:'冰箱贴',w:60,h:60,kind:'直角方形，出血沿四边外扩'}
}
export const papers=[
 {name:'朱窗归燕',short:'朱窗',line:'一砖一瓦，收住檐下春光',label:'街角木刻',key:'red',ink:'#913521',edge:'#ba5434',paper:'#fae6c9',back:'#7c2d20',gold:'#efcc91',dark:'#243e37',subject:'红砖拱窗、铁艺栏杆、燕子与茶花'},
 {name:'一渡江月',short:'江月',line:'隔岸灯火，随一江水入梦',label:'青绿团扇',key:'cyan',ink:'#124745',edge:'#9f7843',paper:'#fbf2de',back:'#163f3e',gold:'#ebcc91',dark:'#113d38',subject:'江上轮渡、青绿水纹与金色日轮'},
 {name:'茶香入笺',short:'茶笺',line:'一盏茶暖，窗前坐过半晌',label:'花鸟小品',key:'amber',ink:'#694117',edge:'#997330',paper:'#fae4bf',back:'#6c5428',gold:'#ffe2a8',dark:'#3c4a2d',subject:'盖碗、茶树枝、白茶花、绣眼鸟与秋叶'}
]
export const glyphSites=['patrol','zhan','august','pinghe','dazhi','gude','hsbc','song','orthodox']
const objects=['钥匙与旧账簿','铁路测绘仪','小提琴和信封','棉花与红砖','蒸汽机车','莲花','算盘与笔','玉兰花笺','花窗与白鸽']
const blocks=['壹','贰','叁']
export const defaults={theme:'巴公房子',site:'bagong',style:0,kind:'card',bleed:3,printId:'',motto:''}
export function normalize(input={},allowBack=false){
 const theme=publicText(input.theme||defaults.theme,16)
 if(!theme||!/[A-Za-z0-9\u3400-\u9fff]/.test(theme)||!/^[-A-Za-z0-9\u3400-\u9fff ·,，。!！、:：《》]+$/.test(theme))throw new PublicError('请用1至16个中英文或数字作主题。')
 const kind=String(input.kind||'card')
 if(!Object.hasOwn(products,kind)&&!(allowBack&&kind==='back'))throw new PublicError('请选择一件产品。')
 const specs=products[kind==='back'?'card':kind]
 const style=Number(input.style??0),bleed=Number(input.bleed??3)
 if(![0,1,2].includes(style)||![2,3,4,5].includes(bleed))throw new PublicError('请重新选择款式和出血。')
 const motto=input.motto?publicText(input.motto,14):''
 if(input.motto&&!motto)throw new PublicError('短句最多14个字，勿填个人信息。')
 let site=/^[a-z]{2,12}$/.test(input.site)?input.site:'bagong'
 const w=specs.w,h=specs.h
 const printId=/^[a-f0-9-]{36}$/.test(input.printId)?input.printId:''
 const edition=Number(input.edition||0)
 if(![0,1,2].includes(edition))throw new PublicError('请选择题款。')
 const series=accepted(input.series)
 return {theme,site,style,kind,bleed,w,h,motto,printId,edition,series}
}
export const customKey=c=>`${c.theme}|${c.site}|${c.printId}`
export function cleanName(s){return String(s).replace(/[<>:"/\\|?*\x00-\x1f#%=]/g,'-').trim().slice(0,40)}
const rot=(body,x,y,scale=1,deg=0)=>`<g transform="translate(${x} ${y}) scale(${scale}) rotate(${deg})">${body}</g>`
function flower(c,x,y,sz,n=6){
 const path=`<path d="M0 0 Q-3.5 -4 0 -7Q3.5 -4 0 0Z" fill="none" stroke="${c}" stroke-width=".34"/>`
 return rot(Array.from({length:n},(_,i)=>`<g transform="rotate(${i*360/n})">${path}</g>`).join('')+`<circle r="1" fill="${c}"/>`,x,y,sz/7)
}
function rule(x,y,l,c,t=.26){return line(x,y,x+l*.4,y,c,t)+line(x+l*.6,y,x+l,y,c,t)+flower(c,x+l*.5,y,Math.min(l*.075,2.1),8)}
function ornaments(st,c,x,y,w,h,seed){
 let out=''
 if(st===0){
   const u=4+seed%9*.17
   for(let j=0;j<h/u+1;j++)for(let i=-1;i<w/(u*2);i++)
    out+=box(i*2*u+(j%2?u:0),j*u,u*1.95,u*.94,'none',c,.17)
 }else if(st===1){
   const u=6+(seed%4)
   for(let j=0;j<h/u*2+2;j++)for(let i=-1;i<w/(u*2)+1;i++){
     let d=''
     for(let k=1;k<5;k++)d+=`M-${k/4*u} 0 a${k/4*u} ${k/4*u} 0 0 1 ${k/2*u} 0`
     out+=rot(`<path d="${d}" fill="none" stroke="${c}" stroke-width=".16"/>`,(i*2+(j%2?1:0))*u,j*u/2)
   }
 }else{
   for(let i=0;i<Math.ceil(w/12)+1;i++)for(let j=0;j<Math.ceil(h/12)+1;j++)out+=flower(c,i*12+(j%2)*6,j*12,4.6,5+seed%4)
 }
 return `<g opacity=".23" transform="translate(${x} ${y})">${out}</g>`
}
const idOf=(c,digest)=>'JA-'+hash(Buffer.from(JSON.stringify(c)+digest)).slice(0,18)
let vignette=new Map()
async function tokenFor(idx){
 if(!vignette.has(idx)){
  const src=builtin('plate')
  const im=await sharp(src).metadata(),k=Math.floor(Math.min(im.width,im.height)/3)
  const b=await sharp(src).extract({left:(idx%3)*k,top:Math.floor(idx/3)*k,width:k,height:k}).png().toBuffer()
  vignette.set(idx,b)
 }
 return vignette.get(idx)
}
export async function sheetContent(c,custom,max=0){
 const {w,h,kind,theme,style,site,bleed:b}=c
 const key=artKey(c),[name,short,tone,subject]=gallery[key]
 const p={...papers[style],key,name:custom?shortName(style,custom):name,short:custom?['朱印','青绿','花笺'][style]:short,line:tone,subject},seed=parseInt(hash(Buffer.from(theme)).slice(0,5),16)
 const inscription=['江岸拾光','汉口风物','老街手记'][c.edition]
 const phrase=c.motto||printLine(custom,style,p.line)
 const orig=custom?.bytes||builtin(p.key)
 const center=await insertArt(orig,max?Math.min(max,1200):Math.max(700,dot(kind==='bag'?104:92)))
 const iconIdx=glyphSites.indexOf(site)
 const alternate=!custom&&iconIdx>=0&&site!==seriesOf(c)
 const icon=alternate?await insertArt(await tokenFor(iconIdx),410):null
 const back=box(-b-1,-b-1,w+2*b+2,h+2*b+2,p.paper)
 const themeFont=(amount,cap)=>Math.min(cap,amount/Math.max(1,width(theme)))
 const title=(x,y,n,shade=p.ink,f='pen',a='middle')=>type(theme,x,y,n,shade,f,a)
 const main=custom?kindOf(custom):p.name
 const mini=(x,y,n)=>icon?picture(icon,x-n/2,y-n/2,n):flower(p.edge,x,y,n*.26,5+seed%5)
 let body='',d=0
 const medallion=(x,y,size,frame=false)=>{
   const pad=frame?1.55:.5
   return box(x-pad,y-pad,size+pad*2,size+pad*2,frame?'#fff7e7':'none',p.edge,.23)
     +picture(center,x,y,size)
     +(frame?box(x-.6,y-.6,size+1.2,size+1.2,'none',p.edge,.17):'')
 }
 if(kind==='card'){
   d=88
   body=back+box(-b,-b,60+b,h+2*b,p.back)+
   ornaments(style,p.gold,-b,-b,59,h+2*b,seed)+'<g transform="translate(-5 0)">'+box(12,9,38,86,p.back,p.gold,.38,.8)+box(13.55,10.55,34.9,82.9,'none',p.gold,.19)+
   type('卷'+blocks[style]+'  '+p.short,31,18,3.8,p.gold,'book','middle',.6)
   // 题签须在卷号与下方花钿间居中，字距也计入总高度。两列由右向左，首字齐平。
   const ts=chars(theme),single=ts.length<=7,n=single?ts.length:Math.ceil(ts.length/2)
   const gap=single?.75:.55,f=Math.min(single?12.6:8.7,(46-gap*(n-1))/n)
   const first=46.55-(n-1)*(f+gap)/2+f*.38
   if(single)body+=stack(theme,31,first,f,gap,'#fff2d6')
   else body+=stack(ts.slice(0,n).join(''),37,first,f,gap,'#fff2d6')+stack(ts.slice(n).join(''),25,first,f,gap,'#fff2d6')
   body+=rule(18,76,26,p.gold)+type(inscription,31,86.5,4.8,p.gold,'book','middle',.85)
   body+='</g>'+box(52,-b,96+b,h+2*b,p.paper)+line(52.9,-b,52.9,h+b,p.edge,.53)
   body+=medallion(56,4.6,d)+type(phrase,56,99,Math.min(3.55,56/width(phrase)),p.dark,'book')
   if(icon)body+=box(43,70,20,20,'#fff',p.edge,.3,1)+mini(53,80,18)
 }else if(kind==='bag'){
   d=104
   body=box(-b-1,-b-1,w+2*b+2,h+2*b+2,p.back)+ornaments(style,p.gold,-b,-b,w+2*b,h+2*b,seed)
   body+=box(11,10,158,200,p.back,p.gold,.75,1)+box(13.4,12.4,153.2,195.2,p.paper,p.gold,.28)
   body+=line(22,27,60,27,p.edge,.4)+line(120,27,158,27,p.edge,.4)+type(inscription,90,30,7,p.dark,'book','middle',1.8)
   body+=medallion(38,40,d,true)+line(26,42,26,70,p.edge,.28)+line(26,104,26,142,p.edge,.28)+line(154,42,154,74,p.edge,.28)+line(154,100,154,142,p.edge,.28)
   body+=stack(p.short+'集',26,81,6.6,2.1,p.ink,'book')+stack('卷'+blocks[style],154,84,6.6,2.1,p.ink,'book')
   body+=title(90,171,themeFont(132,22),p.ink)
   body+=rule(48,177,84,p.edge,.36)+type(phrase,90,188,Math.min(5.5,124/width(phrase)),p.dark,'book','middle',.45)
   body+=icon?box(18,174,25,25,'#ffffff',p.edge,.3)+mini(30.5,186.5,24):seal('江岸',24,176,9,p.ink)
 }else if(kind==='magnet'){
   d=38
   body=box(-b-1,-b-1,w+2*b+2,h+2*b+2,p.back)+box(2,2,56,56,p.paper,p.gold,.32)+box(3,3,54,54,'none',p.edge,.18)
   body+=medallion(11,5,d)+line(7,7,7,42,p.edge,.2)
   body+=line(53,7,53,14,p.edge,.2)+stack(inscription,53,19.1,2.85,1.35,p.ink,'book')+line(53,34,53,42,p.edge,.2)
   // 标题和短句按字宽留足安全区，兼顾字面偏宽的拉丁字母和右下的生成标识。
   const span=t=>Math.max(1,chars(t).reduce((n,ch)=>n+(/[MWmw@%]/.test(ch)?1.1:1),0))
   body+=title(30,49.8,Math.min(6.1,46/span(theme)))
   const phraseSize=Math.min(2.85,29.25/span(phrase))
   body+=type(phrase,5.6,55,phraseSize,p.ink,'book','start',.11)
   if(icon)body+=box(4,30,13,13,'#fff',p.edge,.18)+mini(10.5,36.5,12)
 }else if(kind==='back'){
   body=box(-b-1,-b-1,w+2*b+2,h+2*b+2,'#fffaf0')+type('明  信  片',74,12,5,p.ink,'book','middle')+line(74,21,74,89,p.edge,.2)
   for(let j=0;j<6;j++)body+=box(8+6*j,7,5.2,6,'none','#a9472a',.26)
   body+=box(118,7,22,27,'none',p.edge,.25)+type('贴邮票',129,21,3.7,p.ink,'book','middle')
   for(let j=0;j<3;j++)body+=line(81,50+j*13,140,50+j*13,p.edge,.2)
   body+=type(inscription+'  ·  '+theme+'  ·  '+p.name,8,90,Math.min(3.3,96/(13+width(theme))),p.ink)+type('POSTCARD    /    HANKOU',8,96,2.4,p.edge,'sans','start',.36)
 }else{
   d=86
   body=back+box(3,3,w-6,h-6,'none',p.ink,.34)+medallion((w-d)/2,14,d)
   body+=title(w/2,10,themeFont(85,6.3))+type(p.name,8,h-7,4.4,p.ink,'book')
   if(icon)body+=box(6,72,26,26,'#fff',p.edge,.2)+mini(19,85,25)
 }
 // 标识与图案分区，留出裁切安全距离。背面仍保留生成声明。
 body+=tag(w,h,b,p.back,'#fff6e2','right',kind==='bag'?10.5:kind==='magnet'?2.8:0,kind==='bag'?9:kind==='magnet'?1.5:0,true)
 return {body,src:hash(orig),motif:main,label:p.name,subject:p.subject,source:custom?.provider||(['quay','lane'].includes(seriesOf(c))?'ChatGPT 内置绘图':'ChatGPT · GPT-6.3 Astra · 高 · 内置绘图'),size:d,secondary:alternate&&kind!=='back'?objects[iconIdx]:'',art:p.key}
}
export async function makePrint(raw,{max=0,custom,pattern=false}={}){
 const c=normalize(raw,true)
 if(c.printId&&!custom)throw new PublicError('没有找到这幅画稿，请重新选图。')
 if(pattern){c.kind='pattern';c.w=110;c.h=116;c.bleed=0}
 const a=await sheetContent(c,custom,max)
 const id=idOf(c,a.src)
 let png=render(a.body,c.w,c.h,c.bleed,max)
 if(!max)png=mark(png,id)
 return {...c,...a,body:undefined,png,id,b:c.bleed}
}
const itemName=c=>c.kind==='back'?'明信片背面':c.kind==='pattern'?'图案':products[c.kind].name
export const printName=c=>cleanName(c.theme)+'-'+c.label+'-'+itemName(c)
export const printFacts=c=>[c.id,printName(c),itemName(c),c.w+'×'+c.h,c.bleed,dot(c.w+2*c.bleed)+'×'+dot(c.h+2*c.bleed),c.source,c.kind==='back'?'自排邮寄线框与文字':c.motif+' / '+(c.source===importedArt?'使用者导入插画':c.source.includes('套印')?'江岸画册和时令纹样':c.printId?'自拟主题插画':c.subject)+(c.secondary?' / '+c.secondary:''),c.source===importedArt?declaration:c.source.includes('套印')?printRights:'本作自拟主题并生成，未采用第三方原画或人物肖像','AI生成（右下）','文件内标识见图像稿','马善政、思源宋体与思源黑体同源的开源字体（附许可）',dateCN(),c.kind==='back'?'无位图':c.src,hash(c.png)]
export const columns=['制作编号','作品名','品类','净尺寸毫米','四边各出血毫米','像素','插画生成工具','组成','来源与权利说明','显式标识','隐式标识','字形','出稿日期','主图指纹','图片稿指纹']
export async function allPrints(raw,getArt,addPage,response){
 const frozen=normalize(raw)
 const zip=archive(response)
 const rows=[columns]
 for(let style=0;style<3;style++){
  const custom=getArt(style,frozen)
  const cfg={...frozen,style,printId:custom?.id||''}
  let pattern=await makePrint(cfg,{custom,pattern:true})
  const group=zip.folder('0'+(style+1)+'-'+pattern.label)
  await group.file('图案-'+pattern.label+'.png',pattern.png)
  addPage(pattern)
  rows.push(printFacts(pattern))
  for(let kind of ['card','bag','magnet']){
    const front=await makePrint({...cfg,kind},{custom})
    const parts=[front]
    rows.push(printFacts(front))
    if(kind==='card'){
      const rear=await makePrint({...cfg,kind:'back'},{custom})
      rows.push(printFacts(rear));parts.push(rear)
    }
    const name=printName(front)
    await group.file(name+'.pdf',await proofPdf(parts,name))
    for(const page of parts){await group.file('图片稿/'+printName(page)+'.png',page.png);addPage(page)}
    global.gc?.()
  }
 }
 await zip.file('素材来源表.csv',csv(rows))
 await zip.file('印前说明.txt','\ufeff'+pressInstructions(frozen))
 await zip.file('字形许可/马善政.txt',await fsRead('MaShanZheng-OFL.txt'))
 await zip.file('字形许可/宋体.txt',await fsRead('NotoSerifSC-OFL.txt'))
 await zip.file('字形许可/黑体.txt',await fsRead('NotoSansSC-OFL.txt'))
 return zip.finish()
}
async function fsRead(f){return (await import('node:fs/promises')).readFile(new URL('../fonts/'+f,import.meta.url))}
export function pressInstructions(c){
 return `江岸拾光  ｜  ${c.theme}  ·  打样
三套图案，各含三份实尺寸印刷文件。明信片含正反两页，首张为正面。另附各页无损图片和素材来源表。图案单张供选样，不单独作为印刷文件。

${Object.values(products).map(p=>p.name+'  净 '+p.w+' × '+p.h+' 毫米，连出血 '+(p.w+c.bleed*2)+' × '+(p.h+c.bleed*2)+' 毫米。'+p.kind+'。').join('\r\n')}

每边出血 ${c.bleed} 毫米。PDF（固定纸面尺寸的文件）内有净裁框和出血框，图内不印裁切线。选原尺寸 100%，不要适应页面。图像按每英寸300像素输出，按 sRGB 制作。请印厂按设备、纸张或布料转换和打色样。明信片横向实测对位后双面短边翻，正文书写区朝上。帆布袋印花片按图裁好、正面居中，袋身建议横向起点85毫米、纵向起点90毫米，提手不计。冰箱贴按直角方形裁，改圆角需核刀模。
建议明信片使用300克可书写卡纸，帆布袋先小样测试白底与耐洗，冰箱贴覆哑膜后复核字边。尺寸属于本次打样约定，开机前核对供应商刀模和安全线。题字由使用者核准。图案为创作意象，不作建筑复原图。

素材来源表为通用表格，保留制作编号、图像稿及原图内容指纹。作品含生成内容，保留右下提示与图片里的生成信息，发布时仍需按平台要求主动声明。`
}
