// 本机只用这一个固定协议。服务端持有公钥，不持有能让电脑绘图的私钥。
import {createHash,createPublicKey,verify} from 'node:crypto'
import {markPair,markPicture,validInk,compareStamp} from '../public/ink-format.mjs'
export const digest=x=>createHash('sha256').update(x).digest('base64url')
export const compare=(id,pub)=>compareStamp(createHash('sha256').update(markPair(id,pub)).digest())
export const deskMark=(name,at,nonce,job,hash)=>JSON.stringify(['jiang-an.desktop.1',name,String(at),nonce,job,hash])
export function attest(pub,text,proof){
 try{
  if(typeof pub!=='string'||!/^[a-zA-Z0-9_-]{122}$/.test(pub)||typeof proof!=='string'||!/^[a-zA-Z0-9_-]{86}$/.test(proof))return false
  const key=createPublicKey({type:'spki',format:'der',key:Buffer.from(pub,'base64url')})
  if(key.asymmetricKeyType!=='ec'||key.asymmetricKeyDetails?.namedCurve!=='prime256v1')return false
  return verify('sha256',Buffer.from(text),{key,dsaEncoding:'ieee-p1363'},Buffer.from(proof,'base64url'))
 }catch{return false}
}
export const pictureOK=(x,pub,now)=>validInk(x)&&Math.abs(now-x.issued)<120000&&attest(pub,markPicture(x),x.proof)
