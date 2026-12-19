import {S} from './state.mjs'
import {accepted} from './collections.mjs'

// 只记本标签页最近一张文创和一场未提交的新活动。跨书案、过期或已删的画稿不能接着用。
const key=k=>'jiang-an.sketch.1.'+k
const fields={
 press:['kind','bleed','motto','edition','id','at','reverse','edited'],
 event:['start','duration','venue','lead','cap','host','customCopy','directions','format','from','motif','edited']
}
const clean=(kind,v)=>{
 const out={}
 for(const k of ['theme','site','series','style','printId',...fields[kind]]){
  const value=v[k]
  if(typeof value==='string'||typeof value==='number'||typeof value==='boolean')out[k]=value
 }
 out.paints=Array.from({length:3},(_,i)=>v.paints?.[i]||'')
 return out
}
export function stash(kind,cfg,slot=kind){
 try{
  if(!cfg||!S.status.artSpace){sessionStorage.removeItem(key(slot));return}
  const draft=clean(kind,cfg)
  if([draft.theme,draft.motto,draft.host,draft.venue,draft.customCopy,draft.directions].some(v=>v&&/(?:\d[ -]*){7}|@|密码|验证码|身份证/.test(v))){
   sessionStorage.removeItem(key(slot));return
  }
  sessionStorage.setItem(key(slot),JSON.stringify({space:S.status.artSpace,until:Date.now()+90*60000,draft}))
 }catch{}
}
export function resumeDraft(kind,slot=kind){
 try{
  const memo=JSON.parse(sessionStorage.getItem(key(slot)))
  if(!memo)return null
  const d=clean(kind,memo.draft)
  const valid=memo.space&&memo.space===S.status.artSpace&&Number.isFinite(memo.until)&&memo.until>Date.now()
   &&[0,1,2].includes(d.style)&&typeof d.theme==='string'&&typeof d.site==='string'
   &&[...d.paints,d.printId].every(id=>!id||S.desk.arts?.some(a=>a.id===id))
  if(!valid)throw Error()
  d.series=accepted(d.series)
  if(kind==='press'){
   if(!['card','bag','magnet'].includes(d.kind)||![2,3,4,5].includes(d.bleed)||![0,1,2].includes(d.edition))throw Error()
   if(d.id&&!S.desk.works?.some(w=>w.id===d.id&&w.at===d.at))throw Error()
  }else if(!['walk','art','salon'].includes(d.format)||!['duration','lead','cap'].every(k=>/^\d{0,6}$/.test(d[k])))throw Error()
  return d
 }catch{stash(kind,null,slot);return null}
}
