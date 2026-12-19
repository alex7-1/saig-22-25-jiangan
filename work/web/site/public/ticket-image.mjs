import {save,timeCN} from './shared.mjs'
// 在报名人的浏览器里画票。图片不含取票凭证、网址、昵称或任何可用于改签的链接。
export async function ticketImage(e){
 const sheet=document.createElement('canvas')
 sheet.width=960;sheet.height=1280
 const c=sheet.getContext('2d')
 if(!c||!e.seat)throw Error('请直接截图留存。')
 const ink='#1c443e',red='#a13724',gold='#98703c',sans='"Microsoft YaHei","PingFang SC","Noto Sans SC",sans-serif'
 const label=(value,size,x,y,color=ink,weight=500,face=sans,max=790)=>{
  c.fillStyle=color;c.font=weight+' '+size+'px '+face;c.textAlign='center'
  c.fillText(value,x,y,max)
 }
 const parts=(value,limit)=>{
  const letters=Array.from(value),rows=[]
  while(letters.length)rows.push(letters.splice(0,limit).join(''))
  return rows
 }
 c.fillStyle='#fbf6e8';c.fillRect(0,0,960,1280)
 c.strokeStyle=gold;c.lineWidth=3;c.strokeRect(32,32,896,1216)
 c.lineWidth=1;c.strokeRect(42,42,876,1196)
 for(let i=0;i<4;i++){
  c.save();c.translate(i%2?913:47,i>1?1233:47);c.scale(i%2?-1:1,i>1?-1:1)
  c.lineWidth=4;c.strokeRect(0,0,41,41);c.strokeRect(0,0,22,22)
  c.beginPath();c.moveTo(0,60);c.lineTo(60,60);c.lineTo(60,0);c.stroke();c.restore()
 }
 label('江 岸 拾 光    ·    入 场 票',37,480,148,red,600)
 const name=parts(e.theme,12)
 name.forEach((v,i)=>label(v,58,480,285+75*i-(name.length-1)*35,ink,700))
 c.strokeStyle='#c9a771';c.lineWidth=3;c.setLineDash([12,10])
 for(const y of [404,728]){c.beginPath();c.moveTo(100,y);c.lineTo(860,y);c.stroke()}
 label('入 场 票 号',30,480,487,gold)
 label(e.seat.code,123,480,641,red,700,'Georgia,serif')
 label('开 场    ·    北 京 时 间',27,480,813,gold)
 label(timeCN(e.start,true),44,480,881,ink,600)
 label('集 合 地 点',27,480,964,gold)
 const place=parts(e.venue,20)
 place.forEach((v,i)=>label(v,place.length>2?32:38,480,1026+i*44))
 label('仅限本人出示    ·    取消后失效    ·    以现场核验为准',25,480,1185,gold)
 const blob=await new Promise(ok=>sheet.toBlob(ok,'image/png'))
 if(!blob)throw Error('请直接截图留存。')
 save(blob,'江岸拾光-入场票-'+new Date(e.start+28800000).toISOString().slice(0,10)+'.png')
}
