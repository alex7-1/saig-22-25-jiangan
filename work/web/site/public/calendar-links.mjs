// 只从活动公开安排生成日程。昵称、票号、活动链接、取回码及报名名单均不进入任何外部链接。
const z=n=>new Date(n).toISOString().slice(0,19)+'Z'
const stamp=n=>z(n).replaceAll('-','').replaceAll(':','')
const enc=encodeURIComponent
const query=fields=>Object.entries(fields).map(([k,v])=>k+'='+enc(String(v))).join('&')
const two=x=>String(x).padStart(2,'0')
function parts(ms,china){
 const d=new Date(ms+(china?8*3600000:0))
 const read=prop=>d['get'+(china?'UTC':'')+prop]()
 return [read('FullYear')+'年'+(read('Month')+1)+'月'+read('Date')+'日',two(read('Hours'))+':'+two(read('Minutes'))]
}
export function localSpan(e,china=false){
 const [day,from]=parts(e.start,china),[endDay,to]=parts(e.end,china)
 return day+' '+from+' – '+(endDay===day?'':endDay+' ')+to
}
export function eventLinks(e,{organizer=false,fallback=''}={}){
 const {theme,venue,start,end,lead}=e
 if(typeof theme!=='string'||typeof venue!=='string'||![start,end,lead].every(Number.isSafeInteger)||end<=start||lead<1||lead>1440)throw Error('请核对活动时间。')
 const summary='北京时间 '+localSpan(e,true)
 const attend=organizer?'主办方请提前到场布置。':'请提前十分钟到场，凭江岸拾光入场票签到。'
 const details=[summary,attend,'建议提前'+lead+'分钟提醒。'].join('\n')
 const google='https://calendar.google.com/calendar/r/eventedit?'+query({
  action:'TEMPLATE',text:theme,dates:stamp(start)+'/'+stamp(end),stz:'Asia/Shanghai',etz:'Asia/Shanghai',location:venue,details
 })
 const microsoft='https://outlook.live.com/calendar/0/deeplink/compose?'+query({
  path:'/calendar/action/compose',rru:'addevent',subject:theme,startdt:z(start),enddt:z(end),allday:'false',location:venue,body:details
 })
 // 仅直达系统新增界面，不申请读写日历。浏览器或日历没有匹配的处理程序时，回本站的同一张票。
 const android=['intent://com.android.calendar/events#Intent','scheme=content','action=android.intent.action.INSERT',
  'type=vnd.android.cursor.dir/event','S.title='+enc(theme),'S.eventLocation='+enc(venue),
  'S.description='+enc(details),'S.eventTimezone=Asia%2FShanghai','l.beginTime='+start,'l.endTime='+end,
  'B.allDay=false',...fallback?['S.browser_fallback_url='+enc(fallback)]:[],'end'].join(';')
 const text=[theme,summary,'集合地点　'+venue,attend,'提前'+lead+'分钟提醒'].join('\n')
 return {google,microsoft,android,text}
}
