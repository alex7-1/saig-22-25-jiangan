import {box,type,stack,seal,line,render,insertArt,picture,qr,mark,builtin,width,chars} from './render.mjs'
import {hash} from './label.mjs'
import {artKey} from '../public/collections.mjs'
import {dateText,shortTime,dayClock,templates,plan} from './activities.mjs'
const palettes=[
 ['red','#833120','#eeb674','#fff0d9','#b03c23'],
 ['cyan','#113e3c','#e9c276','#fbf3de','#9e482a'],
 ['amber','#694523','#edcb80','#f8eaca','#925025']
]
const size=(s,n,max)=>Math.min(max,n/Math.max(1,width(s)))
function pieces(value,limit){
 const list=[]
 let l=''
 for(const char of chars(value)){
   if(width(l+char)>limit&&l){list.push(l);l=''}
   l+=char
 }
 if(l)list.push(l)
 return list
}
// 适配 A4 印刷与手机长图，报名仅在访客地址真实可达时配码。
export async function makePoster(event,custom,joinUrl,max=0){
 const e=event,[key,ink,gold,paper,red]=palettes[e.style]
 const x=custom||builtin(artKey(e))
 const art=await insertArt(x,max?max:1254)
 const w=210,h=297,b=3
 const ht=e.theme.length>11?16:21
 const form=templates[e.format],D=dateText(e.start)
 let body=box(-b-1,-b-1,w+2*b+2,h+2*b+2,ink)
 body+=box(6,6,198,285,'none',gold,.6)+box(7.7,7.7,194.6,281.6,'none',gold,.17)
 body+=type('武 汉  ·  江 岸',17,21,5.3,gold,'book')+line(59,19,151,19,gold,.3)+type('邀 请 函',193,21,5.3,gold,'book','end')
 body+=type(e.theme,105,47,size(e.theme,174,ht),paper,'pen','middle')
 body+=type(form.name+'   ·   免费参与',105,60,5.65,gold,'book','middle',.7)
 body+=box(47.7,66.7,114.6,110.6,paper,gold,.5,.5)+picture(art,52.6,69.6,104.8)
 body+=box(51.5,68.5,107,107,'none',red,.23)
 const ring=(x,word)=>stack(word,x,101,9.3,4,gold,'book')+line(x,73,x,88,gold,.42)+line(x,149,x,169,gold,.42)
 body+=ring(29,'江城旧事')+ring(181,'来日同游')
 body+=box(12,184,186,101,paper)
 body+=type(D,19,199,7,ink,'book')+type(shortTime(e.start)+' – '+dayClock(e.start,e.end)+'  北京时间',19,211,6.1,ink,'sans')
 body+=line(19,216,191,216,red,.25)
 const venueLines=pieces(e.venue,18)
 body+=type('集合',19,228,5,red,'sans')
 venueLines.forEach((v,i)=>{body+=type(v,35,228+i*8,size(v,106,5.6),ink,'book')})
 body+=type('名额',19,247,5,red,'sans')+type(e.cap+' 人  ·  提前十分钟到场',35,247,5.45,ink)
 body+=type('主办',19,259,5,red,'sans')+type(e.host,35,259,size(e.host,101,5.5),ink)
 body+=type(joinUrl?'扫码报名':'向主办方报名',167,263.5,5.3,red,'sans','middle')
 if(joinUrl)body+=qr(joinUrl,147,219,40,ink)
 else body+=seal('江岸拾光',152,225,15,red,paper)
 body+=type('AI生成',150,281.2,15.2,ink,'sans','start')+type('江岸拾光  /  老街文化活动',19,278,4.7,ink,'book')
 const id='JA-event-'+hash(Buffer.from(JSON.stringify([e.theme,e.style,e.start,e.venue,e.host,e.cap,e.duration,e.format,e.id,joinUrl,hash(x)]))).slice(0,18)
 const png=render(body,w,h,b,max)
 return {png:max?png:mark(png,id),id,w,h,b}
}
export const posterName=e=>e.theme.replace(/[\\/:?*"<>|#%]/g,'-')+'-邀请函'
export function paper(e,mode='plan'){
 const p=plan(e)
 const summary=mode==='summary'
 let body=box(0,0,210,297,'#fffdf6')
 body+=line(15,13,195,13,'#774732',.55)+type(summary?'江岸拾光   /   活动小结':'江岸拾光   /   活动策划',15,22,4,'#84402d','sans')+seal('江岸',185,17,5)
 body+=type(e.theme,15,39,size(e.theme,163,10),'#193f38','pen')
 body+=type(p.clock+'（北京时间）  ·  '+p.name,15,49,4.1,'#455e54','book')
 body+=type('集合  '+e.venue+'   ·   主办  '+e.host,15,56,size(e.venue+e.host,142,3.8),'#455e54')
 const key='#8c3424',ink='#213d37'
 let y=64
 const section=(title,bodyText,n=44)=>{
   const lines=pieces(bodyText,n)
   body+=type(title,15,y+4,4.2,key,'sans')
   lines.forEach((a,i)=>{body+=type(a,36,y+4+5.3*i,3.43,ink)})
   y+=6+Math.max(1,lines.length)*5.3
 }
 if(!summary){
   section('目标',p.aim)
   section('准备',p.prepare)
   section('人员',p.crew)
   section('物料',p.gear)
   body+=box(14,y-1,182,8,'#234a40')+type('北京时间',17,y+4.4,3.3,'#fff','sans')+type('环节',48,y+4.4,3.3,'#fff','sans')+type('分工',71,y+4.4,3.3,'#fff','sans')+type('现场执行',90,y+4.4,3.3,'#fff','sans')
   y+=9
   for(const a of p.steps){
    body+=type(a.when,17,y+4,a.when.includes('次日')?2.9:3.2,ink,'sans')+type(a.title,48,y+4,3.37,ink,'book')+type(a.role,71,y+4,3.4,ink,'book')
    let lines=pieces(a.action,30)
    lines.forEach((l,i)=>body+=type(l,90,y+4+i*4.8,3.25,ink))
    y+=lines.length*4.8+3
    body+=line(15,y-1,195,y-1,'#c7bfad',.2)
   }
   y+=3
   section('预算',p.items.map(r=>r.join(' · ')+'元').join('，')+'。合计约'+p.total+'元，不含场租与人工。')
   section('备选',p.backup)
   section('报名','昵称领票，额满或开场截止。'+p.remind)
   section('收尾',p.review)
 }else{
   const r=e.review||{}
   const fields=[['报名',e.joined+'人'],['到场',e.checked+'人'],['到场率',e.ratio],['未到',e.joined-e.checked+'人']]
   fields.forEach(([l,v],i)=>{body+=box(15+46*i,66,42,29,'#e9eee2')+type(l,21+46*i,75,4.3,key,'sans')+type(v,21+46*i,89,8,ink,'book')})
   y=108
   section('情况','计划名额'+e.cap+'人，现场签到'+e.checked+'人。'+(e.joined?'报名占用率为'+Math.round(e.joined*100/e.cap)+'%。':'本场没有有效报名。')+'有效报名以结项时的在册人数为准。')
   section('提醒','本场到点提醒记录'+e.delivered+'份，报名页确认查看'+e.seen+'份。日历提醒由设备执行，无法确认是否收到。')
   section('成果',r.works!=null?'现场完成'+r.works+'件作品。计划成果为'+p.output+'。':'未填写作品数。')
   section('开支','预算估算'+p.total+'元。'+(r.spent!=null?'实付'+r.spent+'元，较预算'+(r.spent===p.total?'持平。':r.spent>p.total?'多'+(r.spent-p.total)+'元。':'少'+(p.total-r.spent)+'元。'):'暂未登记实付。'))
   section('回顾',r.note||'尚未填写。')
   section('下次',r.next||'尚未填写。')
   section('资料',e.frozen?'本场名单已清除，保留汇总数字。':'本页不含报名明细，结束七天后自动清除名单。')
 }
 if(y>274){
   const f=Math.min(1,264/y)
   body=box(0,0,210,297,'#fffdf6')+'<g transform="translate('+((1-f)*105)+' 3) scale('+f+')">'+body+'</g>'
 }
 body+=line(15,276,195,276,key,.32)+type(summary?'按报名和签到记录汇总，手填内容由主办方确认':'预算为示例估算，集合点与开放安排需主办方实地确认',15,285,3.32,ink)+type('AI生成辅助',195,285,3.6,key,'sans','end')
 return {png:render(body,210,297),w:210,h:297,b:0}
}
