// 兼容原手机留存的不可导出签名。公众画法不访问此处，不申请配对。
import {validInk,markPicture} from './ink-format.mjs'
const storage='jiang-an.mobile-authority.1'
async function member(pair,remove=false){
 const db=await new Promise((ok,no)=>{
  const req=indexedDB.open(storage,1)
  req.onupgradeneeded=()=>req.transaction.abort()
  req.onblocked=req.onerror=()=>no(Error('请使用选景画图。'))
  req.onsuccess=()=>ok(req.result)
 })
 try{
  return await new Promise((ok,no)=>{
   const tx=db.transaction('owner',remove?'readwrite':'readonly')
   const o=tx.objectStore('owner')
   const q=remove?o.delete(pair):o.get(pair)
   tx.oncomplete=()=>ok(q.result)
   tx.onerror=tx.onabort=()=>no(Error('请使用选景画图。'))
  })
 }finally{db.close()}
}
export const eraseNote=pair=>member(pair,true).catch(()=>{})
export async function signNote(studio,id,theme,style,brief){
 const entry=await member(studio.pair).catch(()=>null)
 if(!entry?.key||entry.key.extractable)throw Error('本机没有原签名，清空要求后仍可选景画图。')
 const x={pair:studio.pair,id,issued:studio.now,theme,style,brief}
 if(!validInk(x))throw Error('请填写不含私人信息的创作要求。')
 const data=new TextEncoder().encode(markPicture(x))
 const signed=await crypto.subtle.sign({name:'ECDSA',hash:'SHA-256'},entry.key,data)
 const proof=btoa(String.fromCharCode(...new Uint8Array(signed))).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'')
 return {...x,proof}
}
