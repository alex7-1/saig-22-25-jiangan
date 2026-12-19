import {validCode} from '../site/public/ink-format.mjs'
import {validInvitation,invitationThemes,invitationVoices} from '../site/public/invitation-options.mjs'
export const isInvitation=x=>!!x&&Object.keys(x).sort().join(',')==='id,kind,style,tone'&&x.kind==='invitation'&&validCode(x.id)&&validInvitation(x.style,x.tone)
export function invitationRequest(x){
 if(!isInvitation(x))throw {reason:'format'}
 return {
  task:'你是武汉江岸的文创编辑。为江岸明信片手作写一段中文邀请，结合画题与语气，说清参与者能做什么。不虚构史实、时间、场地、价格和报名安排。不加入个人信息、联系方式或链接。正文最多360字。',
  content:{画题:invitationThemes[x.style],语气:invitationVoices[x.tone],活动:'一起做江岸明信片，选画、搭色、留白题句，带走自己的作品。'},
  schema:{type:'object',properties:{copy:{type:'string'}},required:['copy'],additionalProperties:false}
 }
}
export function invitationResult(answer){
 let result
 try{result=JSON.parse(answer)}catch{throw {reason:'format'}}
 const copy=typeof result?.copy==='string'?result.copy.normalize('NFC').trim().replace(/\s+/g,' '):''
 if(!copy||copy.length>360)throw {reason:'format'}
 return {copy}
}
