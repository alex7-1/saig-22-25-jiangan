// 配对和每一张画的签名都限定在江岸拾光，不能用作其他操作。
export const markPair=(id,pub)=>JSON.stringify(['jiang-an.mobile.pair.1',id,pub])
export const markPicture=x=>JSON.stringify(['jiang-an.mobile.art.1',x.pair,x.id,x.issued,x.theme,x.style,x.brief])
export const validCode=s=>typeof s==='string'&&/^[a-zA-Z0-9_-]{43}$/.test(s)
export const validInk=x=>x&&validCode(x.id)&&validCode(x.pair)&&Number.isSafeInteger(x.issued)&&
  typeof x.theme==='string'&&x.theme.trim()===x.theme&&x.theme.length>=1&&x.theme.length<=20&&
  [0,1,2].includes(x.style)&&typeof x.brief==='string'&&x.brief.length<=1400&&
  !/[\u0000-\u0008\u000b-\u001f<>@\\]|https?:|(?:\d[\s()+-]{0,2}){7}|手机号|身份证|验证码|账号|密码|银行卡|私人地址|口令/i.test((x.theme+' '+x.brief).normalize('NFKC'))
export function compareStamp(bytes){
 const n=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength).getUint32(0)
 return String(n%1000000).padStart(6,'0').replace(/^(...)/,'$1 ')
}
