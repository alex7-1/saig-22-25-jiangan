// 只在报名人点选后记公开活动编号。读票仍由活动自己的浏览器凭证决定。
export const ticketKey='jiang-an.ticket-links.1'
const goodId=id=>typeof id==='string'&&/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/.test(id)
function write(rows){
 try{
  if(rows.length)localStorage.setItem(ticketKey,JSON.stringify(rows))
  else localStorage.removeItem(ticketKey)
  return true
 }catch{return false}
}
export function tickets(){
 try{
  const memo=JSON.parse(localStorage.getItem(ticketKey)||'[]'),rows=[],now=Date.now()
  if(!Array.isArray(memo))return []
  for(const item of memo){
   const {id,until}=item||{}
   if(goodId(id)&&Number.isSafeInteger(until)&&until>now&&!rows.some(v=>v.id===id))rows.push({id,until})
   if(rows.length===50)break
  }
  if(memo.length!==rows.length)write(rows)
  return rows
 }catch{return []}
}
export const kept=id=>tickets().some(x=>x.id===id)
export function remember(e){
 if(!e?.seat||!goodId(e.id)||!Number.isSafeInteger(e.end)||e.end<Date.now()-86400000)return false
 const rows=tickets().filter(x=>x.id!==e.id)
 if(rows.length>=50)throw Error('已存 50 场，请先移出旧票。')
 return write([{id:e.id,until:e.end+86400000},...rows])&&kept(e.id)
}
export const forget=id=>write(tickets().filter(x=>x.id!==id))&&!kept(id)
