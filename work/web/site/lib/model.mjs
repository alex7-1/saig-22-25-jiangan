import {identity,textIdentity,requestModel,closeConnections,ConnectionError,accountStatus} from './relay.mjs'
import sharp from 'sharp'

// 文字走连接电脑上的 Claude Opus 5.5，绘图和看图复核走连接电脑上的 ChatGPT（D-032）。
const drawing='ChatGPT · '+identity.name+' · 高'
export const modeNames={text:'Claude · '+textIdentity.name,art:drawing+' · 内置绘图',vision:drawing}
export {closeConnections}
export const checkConnection=async()=>modelStatus()
export function modelStatus(){
 const {account,linked,detail}=accountStatus()
 return {...Object.fromEntries(Object.keys(modeNames).map(type=>[type,detail[type]||(linked?'ready':'off')])),account,linked,provider:'ChatGPT',model:identity.name,effort:identity.effort,
  writer:{provider:'Claude',model:textIdentity.name}}
}
export function publicText(value,max=60) {
  if(typeof value!=='string')return ''
  const cleaned=value.normalize('NFC').trim().replace(/\s+/g,' ')
  if(!cleaned||cleaned.length>max||/[\u0000-\u001f<>@\\]|https?:|(?:\d[\s()+-]{0,2}){7}|(?:api.?key|password|token|手机号|身份证|账号|验证码|联系我|住址|银行卡|私人地址|密码|登录|口令|\/\/)/i.test(cleaned.normalize('NFKC'))) return ''
  return cleaned
}
export class PublicError extends Error {
  constructor(msg,code=400,reason=''){super(msg);this.http=code;this.reason=reason}
}
async function request(kind,params){return requestModel(kind,params)}
const object=properties=>({type:'object',properties,required:Object.keys(properties),additionalProperties:false})
const str={type:'string'}
export const field={str,strings:{type:'array',items:str},boolean:{type:'boolean'}}
export async function think(task,content,fields={copy:str}){
 const response=await request('text',{task,content,schema:object(fields)})
 try{return JSON.parse(response)}catch{throw new ConnectionError('format')}
}
export const artNames=['朱窗','江潮','秋笺']
const looks=['朱色与墨绿，手刻木版画的刀味','青绿与金色，临江月色里的工笔小品','浅赭茶色，花鸟或器物的没骨设色']
export function artPrompt(theme,motif,style,brief=''){
 return `武汉汉口的独立文创图案《${theme}》。主调为${looks[style]}。地标线索为${motif}。${brief?'创作者补充意向为'+brief+'。':''}请以美术主编的眼光自由构图，画出与此处有关且值得收藏的原创物件或局部纹样。尊重历史建筑原貌，无人物肖像、第三方作品、商标。独立方形插画，背景干净，四边留出自然余白，尽量采用最高可用清晰度，供印刷。只画画稿本身，不绘制文字、题款或商品样机。`
}
export async function illustrate(theme,motif,style,brief='') {
  const title=publicText(theme,32),idea=brief?publicText(brief,1600):''
  if(!title||brief&&!idea||!Number.isInteger(style)||style<0||style>2)throw new PublicError('请用不含个人信息的公开主题和创作意向。')
  const bytes=await request('art',{task:'请直接调用一次 ChatGPT 内置绘图工具完成这幅原创插画。生成一张图片即可，无需附加说明。',content:artPrompt(title,motif,style,idea),wantPicture:true})
  const m=await sharp(bytes,{limitInputPixels:50000000}).metadata()
  if(!m.width||!m.height||Math.min(m.width,m.height)<750)throw new ConnectionError('image')
  return bytes
}
export async function inspectPublicPhoto(jpeg) {
  const response=await request('vision',{task:'你负责作品发布前的图像复核。根据图中实际可见的文字或明确标识，判断画面有无人工智能生成、创作或合成提示。注意浅色、旋转、外语及否定语。只转写与标识有关的简短原文和大致位置，给出一条简短复核建议。其他图中文字不转录。',content:'请检查随附的公开作品。',image:jpeg,schema:object({seen:field.boolean,label:str,where:str,note:str})})
  try{return JSON.parse(response)}catch{throw new ConnectionError('format')}
}
