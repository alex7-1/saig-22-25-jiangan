import crypto from 'node:crypto'
import {accepted} from '../public/albums.mjs'
import {PublicError,publicText,think,field} from './model.mjs'

const err=(m,n=400)=>{throw new PublicError(m,n)}
const id=()=>crypto.randomUUID()
const digest=x=>crypto.createHash('sha256').update(x).digest('hex')
const china=8*3600000
const pad=x=>String(x).padStart(2,'0')
export const atCN=ms=>new Date(Number(ms)+china).toISOString().slice(0,16)
export const shortTime=ms=>atCN(ms).slice(11)
export const dayClock=(first,ms)=>atCN(first).slice(0,10)===atCN(ms).slice(0,10)?shortTime(ms):'次日'+shortTime(ms)
export const dateText=ms=>{
 const t=new Date(+ms+china)
 return `${t.getUTCFullYear()}年${t.getUTCMonth()+1}月${t.getUTCDate()}日 周${'日一二三四五六'[t.getUTCDay()]}`
}
const dbtime=s=>{
 if(typeof s!=='string'||!/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(s))return err('请选日期和时间。')
 const v=Date.parse(s+':00+08:00')
 if(!Number.isFinite(v)||atCN(v)!==s)return err('日期或时间无效。')
 return v
}
const clean=(value,max,name)=>{
 const v=publicText(value,max)
 if(!v)err(name+'请填1至'+max+'字，不含私人信息。')
 return v
}
const int=(n,min,max)=>{
 if(!Number.isInteger(+n)||+n<min||+n>max)err('人数或时间超出范围。')
 return +n
}
export const templates={
 walk:{name:'走读老街',verb:'走读',out:'一张街角观察卡',task:'两人一组，在建筑外观察砖缝、窗框和街角轮廓，各画一个细节。',gear:'图卡、铅笔、夹板',unit:5,fixed:60,backup:'下雨或人流过密时，改在事先确认的室内集合点看图共读。',hook:'沿着窗上的花纹找一条老街的线索。',checkout:'每组分享最先注意到的细节，再把观察卡带回家。'},
 art:{name:'手作文创',verb:'手作',out:'一张亲手完成的主题明信片',task:'分桌示范构图与套色，每人试印、晾干一张主题明信片。',gear:'空白卡、软质印章、水性印泥、垫纸',unit:9,fixed:90,backup:'预留无障碍室内桌位。材料短缺时改用彩铅描绘窗纹，不用刀具。',hook:'把老街的颜色印在一张能寄走的明信片上。',checkout:'在背面写一句寄语，晾干后装入纸袋，自愿展示。'},
 salon:{name:'故事茶会',verb:'共读',out:'一页有出处的老街故事笺',task:'围坐分组读一段公开史料，圈出地点、年代和疑问，轮流讲一分钟。',gear:'史料卡、书签、便签和笔',unit:4,fixed:50,backup:'备好纸本大字版，投影或网络故障改用纸本。提供饮用水，茶饮自选。',hook:'带一段记忆来，听一段有出处的江岸往事。',checkout:'把一条已核对的史实和一个留待考证的问题写入故事笺。'}
}
export function eventInput(body,now=Date.now(),allowPast=false){
 const theme=clean(body.theme,20,'主题')
 const venue=clean(body.venue,30,'集合地')
 const site=typeof body.site==='string'&&/^[a-z]{2,12}$/.test(body.site)?body.site:'bagong'
 const start=dbtime(body.start)
 if(!allowPast&&start<=now)err('请选晚于现在的北京时间。')
 const duration=int(body.duration,45,180)
 const cap=int(body.cap,1,80)
 const style=int(body.style??0,0,2)
 const lead=int(body.lead??30,1,1440)
 const format=Object.hasOwn(templates,body.format)?body.format:'walk'
 const host=clean(body.host||'江岸拾光',16,'主办方')
 const printId=/^[\da-f-]{36}$/.test(body.printId)?body.printId:''
 const customCopy=body.customCopy?clean(body.customCopy,360,'宣传语'):''
 const directions=body.directions?clean(body.directions,240,'补充说明'):''
 const series=accepted(body.series)
 return {theme,site,venue,host,start,duration,end:start+duration*60000,cap,style,format,lead,printId,customCopy,directions,series}
}
const focusMap={
 bagong:['红砖尖角和铁艺栏杆','沿着两面砖墙看去，街角越收越窄。'],
 patrol:['街角旧窗和门楣线条','走得慢一点，就能在老门窗上看见时光留下的纹路。'],
 zhan:['老宅窗框和铁路线条','用一支铅笔，从窗边画到远方的铁轨。'],
 august:['老街门窗和会址图卡','从一张街区图卡，找到八七会议会址的位置。'],
 pinghe:['红砖厂窗和棉花轮廓','细软的棉花和坚实的红砖，会在一张画里相遇。'],
 dazhi:['站房轮廓和火车车轮','把圆圆的车轮和长长的铁轨落在纸上。'],
 gude:['拱券、花窗和塔影','从不同方向数一数，眼前能看到几座塔？'],
 hsbc:['沿江楼宇的窗和柱','从沿江的窗影和柱脚看老汉口。'],
 song:['江边楼影和信笺','展开一封素笺，写下今天看到的江岸。'],
 orthodox:['墙面线条与花窗色彩','把阳光落在窗上的颜色收进画里。'],
 xian:['巷子里的门与庭院','从一道院门看进去，老街的另一面藏在院落里。'],
 li:['梧桐、砖墙和街角旧窗','一片叶子的影子，从梧桐树下移到街角砖墙上。']
}
export function plan(e){
 const t=templates[e.format],crew=Math.max(1,Math.ceil(e.cap/10)),f=e.duration
 const subject=focusMap[e.site]
 const hands=subject?{walk:'两人一组，在事先确认的公共观察点找一找'+subject[0]+'。画下轮廓，圈出两处细节。找不到时对照图卡。',art:'用'+subject[0]+'作画题。分桌试色，先印浅底再叠深色，每人做一张明信片，平放晾干。',salon:'用'+subject[0]+'引入。两人对读主办方核对过的公开资料，在故事笺写下出处和一个问题。'}[e.format]:t.task
 const times=[0,Math.round(f*.12),Math.round(f*.32),Math.round(f*.75),f-5,f]
 const content=[
  ['集合签到','接待','在'+e.venue+'签到、点名，确认可达路线、休息处与集合约定。'],
  ['导入主题','主讲','展示“'+e.theme+'”主题图，先让大家说出一个看到的细节，再对照资料。'],
  [t.name,'带组',e.directions||hands],
  ['交流作品','主讲',t.checkout],
  ['清点散场','接待','收回公共材料，点人数，口头询问体验，自愿留下匿名建议。']
 ]
 const steps=content.map(([title,role,action],i)=>{
  const from=e.start+times[i]*60000,to=e.start+times[i+1]*60000
  return {title,role,action,when:dayClock(e.start,from)+'–'+dayClock(from,to)}
 })
 const materials=Math.ceil(e.cap*1.1)
 const items=[
   ['材料',materials+'份 × '+t.unit+'元',materials*t.unit],['饮水',e.cap+'人 × 2元',e.cap*2],['引导牌与备用物资','1批',t.fixed]
 ]
 const total=items.reduce((a,x)=>a+x[2],0)
 const greet=e.customCopy||(subject?.[1]||t.hook)+{walk:'这次走读「'+e.theme+'」，两个人结伴找一处细节，画在观察卡上带回家。',art:'来江岸一起做一张「'+e.theme+'」明信片。蘸一点水性印泥，把喜欢的颜色一层一层印上去。',salon:'围坐读一页关于「'+e.theme+'」的资料，聊聊你发现的旧事，再带走一张写好出处的故事笺。'}[e.format]
 const clock=dateText(e.start)+' '+shortTime(e.start)+'–'+dayClock(e.start,e.end)
 const copy=`${e.theme}｜${t.name}\n${greet}\n${clock}（北京时间）\n集合 · ${e.venue}\n免费 · ${e.cap}席，满额或开始时截止。向主办方领取报名页，填昵称，留好入场票。建议提前10分钟到。${e.format==='walk'?'请穿便于行走的鞋。':''}\n主办 · ${e.host}\nAI生成辅助`
 return {name:t.name,clock,copy,items,total,greet,steps,output:t.out,
   aim:`面向对江岸感兴趣的市民和游客，限${e.cap}人。每人完成${t.out}，能说出与“${e.theme}”有关的一个细节。未成年人由监护人陪同，同行者各占一席。`,
   crew:`主讲1人、接待1人、带组${crew}人，每组不超过10人。主讲核对史料和图像使用权，接待管名单与散场，带组照看同行者。`,
   gear:`${t.gear}各备${materials}份。另备饮水、引导牌、急救包及应急联系人卡，接待统一清点。`,
   prepare:`前两天核准场地、容量、开放情况与室内备选，核对史料和无障碍通道。前一天确认分工。开始前30分钟到场布置，检查签到和提醒。${e.format==='walk'?'路线从集合点到事先踩点的外立面观察点，再原路返回。往返步行控制在主环节时长的一半以内。':''}`,
   backup:t.backup+' 不进入未获许可区域，不占车道。突发不适立即停下活动，由接待协助求助。未经同意不拍摄参与者。',
   review:'散场后核对报名、到场、作品数和开销。当天写小结，活动结束七天后自动清除报名明细，只留汇总。',
   remind:'默认提前'+e.lead+'分钟。报名页到点提示，保存到日历可在关页后提醒。'}
}
export async function makeCopy(theme,format,brief='',original=''){
 const t=Object.hasOwn(templates,format)?templates[format]:null
 if(!t?.name)err('请选择活动形式。')
 const content={主题:clean(theme,20,'主题'),形式:t.name,活动内容:t.task,成品:t.out,写作意向:brief?clean(brief,1600,'写作意向'):''}
 if(original){
  content.待润色原文=clean(original,360,'邀请原文')
  content.活动内容='按原文润色，保留原活动细节与承诺范围，不另编场地、行程或环节。'
 }
 const r=await think('你是武汉江岸的文创编辑。为这场活动写一段可直接发给市民的邀请短文。用自然亲切的中文，自选角度，结合主题说清有什么好玩，参与者能做什么。标题、时间、场地和报名条款另附，勿虚构具体安排。版面最多 360 字。',content)
 return clean(r.copy,360,'宣传语')
}
export async function makeIdea({theme,format,duration,cap,brief}){
 const t=Object.hasOwn(templates,format)?templates[format]:null
 if(!t?.name)err('请选择活动形式。')
 const minutes=int(duration,45,180)
 const content={主题:clean(theme,20,'主题'),形式:t.name,成品:t.out,可用材料:t.gear,人数:int(cap,1,80),主环节分钟:Math.round(minutes*.75)-Math.round(minutes*.32),主办方想法:brief?clean(brief,1600,'主办方想法'):'',地点约定:'集合地点由主办方单独填写。未明确指定时用现场观察点，不自行指定街道、建筑或场馆。'}
 const r=await think('你在汉口江岸区策划一场社区文化活动。让参与者从一个老街细节出发，现场能动手、互相交流、带走自己的作品。根据所给形式、物料和时长自由设计有地方感的新玩法。directions 写给带组人员，写清怎样分组、做什么和如何收尾，版面 240 字。copy 写一段可直接公开的中文邀请，版面 360 字。两者讲同一件事，地址、日期、报名和费用由系统另附。用可核实的事实，勿代场馆承诺开放。',content,{directions:field.str,copy:field.str})
 return {directions:clean(r.directions,240,'主环节'),copy:clean(r.copy,360,'宣传语')}
}
export function calendar(e,organizer=false){
 const fmt=n=>new Date(n).toISOString().replaceAll('-','').replaceAll(':','').replace(/\.\d{3}Z$/,'Z')
 const v=s=>s.replace(/\\/g,'\\\\').replace(/[,;]/g,'\\$&').replace(/[\n\r]+/g,'\\n')
 const wrap=s=>{let line='',out='';for(const c of s){if(Buffer.byteLength(line+c)>73){out+=line+'\r\n';line=' '}line+=c}return out+line}
 const note=organizer?'主办方请提前到场布置。':'请提前10分钟到达，出示本场入场票。'
 return ['BEGIN:VCALENDAR','VERSION:2.0','CALSCALE:GREGORIAN','PRODID:-//JiangAn Studio//Events//ZH','BEGIN:VEVENT','UID:'+e.id+'@jiangan.jidingding.cn','DTSTAMP:'+fmt(Date.now()),'DTSTART:'+fmt(e.start),'DTEND:'+fmt(e.end),'SUMMARY:'+v(e.theme),'LOCATION:'+v(e.venue),'DESCRIPTION:'+v(e.host+' · '+note),'STATUS:CONFIRMED','BEGIN:VALARM','TRIGGER:-PT'+e.lead+'M','ACTION:DISPLAY','DESCRIPTION:'+v(e.theme+' · '+e.venue),'END:VALARM','END:VEVENT','END:VCALENDAR',''].map(wrap).join('\r\n')
}
export const state=(e,count,now=Date.now())=>e.closed||e.end<=now?'ended':e.start<=now?'started':e.paused?'paused':count>=e.cap?'full':'open'
export const pct=(n,total)=>total?Math.round(n*100/total)+'%':'—'
export function eventsDB(db,now=Date.now){
 db.exec(`CREATE TABLE IF NOT EXISTS events(id TEXT PRIMARY KEY,doc TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS seats(event TEXT NOT NULL,code TEXT NOT NULL,alias TEXT NOT NULL,normalized TEXT NOT NULL,pass TEXT NOT NULL,joined INTEGER,checked INTEGER,due INTEGER,delivered INTEGER,read INTEGER,PRIMARY KEY(event,code),UNIQUE(event,normalized),FOREIGN KEY(event) REFERENCES events(id) ON DELETE CASCADE);
 CREATE INDEX IF NOT EXISTS ev_due ON seats(due,delivered);`)
 const run=(s,...a)=>db.prepare(s).run(...a)
 const one=(s,...a)=>db.prepare(s).get(...a)
 const all=(s,...a)=>db.prepare(s).all(...a)
 const load=key=>{
   const row=one('SELECT doc FROM events WHERE id=?',String(key))
   if(!row)err('没有这场活动，或已由主办方删除。',404)
   return JSON.parse(row.doc)
 }
 const save=e=>run('INSERT INTO events(id,doc) VALUES (?,?) ON CONFLICT(id) DO UPDATE SET doc=excluded.doc',e.id,JSON.stringify(e))
 const list=key=>all('SELECT code,alias,joined,checked,due,delivered,read FROM seats WHERE event=? ORDER BY joined',key)
 const counts=e=>e.frozen||one('SELECT count(*) AS joined,count(checked) AS checked,count(delivered) AS delivered,count(read) AS seen FROM seats WHERE event=?',e.id)
 function overview(e){
   const c=counts(e)
   return {...e,...c,status:state(e,c.joined,now()),ratio:pct(c.checked,c.joined),remaining:e.cap-c.joined}
 }
 function host(key){const e=load(key);return {...overview(e),seats:list(e.id),plan:plan(e)}}
 function create(body){
  const valid=eventInput(body,now())
  const e={id:id(),...valid,created:now(),paused:false,closed:0,review:null}
  save(e);return host(e.id)
 }
 function update(key,body){
   const e=load(key)
   const action=body.action
   if(action==='erase'){
     if(body.confirm!==true)err('请确认删除。')
     run('DELETE FROM events WHERE id=?',e.id)
     return {removed:true}
   }
   if(action==='close'){
     if(body.confirm!==true)err('请确认本场已结束。')
     if(!e.closed)e.closed=now()
   }else if(action==='review'){
     if(!e.closed&&now()<e.end)err('结束后可写小结。')
     e.review={works:int(body.works,0,10000),spent:int(body.spent,0,10000000),note:body.note?clean(body.note,170,'回顾'):'',next:body.next?clean(body.next,120,'下次调整'):''}
   }else if(action==='purge'){
     if(body.confirm!==true||(!e.closed&&now()<e.end))err('活动结束后才能清除报名明细。')
     freeze(e)
   }else{
     if(e.closed||now()>=e.end)err('本场已结束。')
     if(action==='pause')e.paused=!!body.value
     else if(action==='edit'){
       const v=eventInput(body,now())
       if(counts(e).joined>0&&['theme','venue','start','duration','host','format','site','lead'].some(k=>v[k]!==e[k]))err('已有报名，不能变更本场安排。可另办一场。')
       if(v.cap<counts(e).joined)err('名额不能少于已报名人数。')
       Object.assign(e,v)
     }else err('操作无效。')
   }
   save(e);return host(e.id)
 }
 function freeze(e){
   if(e.frozen)return
   db.exec('BEGIN IMMEDIATE')
   try{e.frozen=counts(e);save(e);run('DELETE FROM seats WHERE event=?',e.id);db.exec('COMMIT')}
   catch(x){db.exec('ROLLBACK');throw x}
 }
 function tick(){
   for(const row of all('SELECT doc FROM events')){
     const e=JSON.parse(row.doc),t=now(),until=Math.min(e.closed||e.end,e.end)
     if(!e.frozen&&t>=until+7*86400000)freeze(e)
     else if(!e.closed&&t<e.end)run('UPDATE seats SET delivered=? WHERE event=? AND delivered IS NULL AND due<=?',t,e.id,t)
   }
 }
 function guest(key,pass){
   const e=overview(load(key))
   const seat=pass?one('SELECT code,alias,joined,checked,due,delivered,read FROM seats WHERE event=? AND pass=?',key,digest(pass)):null
   const {id,theme,style,host,venue,start,end,lead,cap,status,remaining}=e
   return {id,theme,style,host,venue,start,end,lead,cap,status,remaining,seat:seat||null,copy:plan(e).greet,kind:templates[e.format].name,clock:plan(e).clock,hasArt:!!e.printId}
 }
 function join(key,{alias,agree},prev){
   if(agree!==true)err('请先确认本场报名用途。')
   const e=load(key),t=now()
   if(typeof alias!=='string'||!/^[\p{L}\d·_-]{1,12}$/u.test(alias.trim().normalize('NFKC'))||/\d{5}|^(?:\d+)$/.test(alias.normalize('NFKC')))err('请填1至12字昵称，不留电话。')
   if(prev&&one('SELECT 1 FROM seats WHERE event=? AND pass=?',key,digest(prev)))err('本浏览器已有入场票。',409)
   const status=state(e,counts(e).joined,t)
   if(status!=='open')err(status==='full'?'这场已满员。':'这场已停止报名。',409)
   const user=alias.trim().normalize('NFKC')
   const code=crypto.randomBytes(4).toString('hex').toUpperCase()
   const pass=crypto.randomBytes(24).toString('base64url')
   const norm=user.toLowerCase(),due=e.start-e.lead*60000
   if(one('SELECT 1 FROM seats WHERE event=? AND normalized=?',key,norm))err('这个昵称已报名，换个昵称或查看原票。',409)
   run('INSERT INTO seats(event,code,alias,normalized,pass,joined,due,delivered) VALUES(?,?,?,?,?,?,?,?)',key,code,user,norm,digest(pass),t,due,due<=t?t:null)
   return {pass,view:guest(key,pass)}
 }
 function ticket(key,pass,action){
   const {seat,status}=guest(key,pass)
   if(!seat)err('需要本场入场票。',403)
   if(action==='cancel'){
      if(seat.checked||status==='ended'||status==='started')err('已签到或已开场，不能退订。',409)
      run('DELETE FROM seats WHERE event=? AND code=?',key,seat.code)
   }else if(action==='read'){
      run('UPDATE seats SET read=COALESCE(read,?) WHERE event=? AND code=? AND delivered IS NOT NULL',now(),key,seat.code)
   }else err('无效操作。')
   return guest(key,pass)
 }
 function check(key,code,value=true){
   const e=load(key)
   if(e.closed||e.end<=now())err('该场活动已结束。',409)
   const r=run('UPDATE seats SET checked=? WHERE event=? AND code=?',value?now():null,key,String(code).trim().toUpperCase())
   if(!r.changes)err('本场没有这个票号。',404)
   return host(key)
 }
 function allEvents(){return all('SELECT doc FROM events ORDER BY rowid DESC').map(x=>overview(JSON.parse(x.doc)))}
 return {create,update,host,load,allEvents,guest,join,check,ticket,tick}
}
