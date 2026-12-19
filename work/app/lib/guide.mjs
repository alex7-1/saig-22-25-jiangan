import {walks,references} from './walks.mjs'
import {think,field,publicText,PublicError} from './model.mjs'

const norm=s=>String(s||'').normalize('NFKC').toLowerCase().replace(/[\s·.’'"_\-，。？！,?!:：、（）()《》]/g,'').replace(/那年/g,'哪年')
const aliases=walks.flatMap(w=>w.aliases.map(a=>[norm(a),w])).sort((a,b)=>b[0].length-a[0].length)
export function identify(q) {
  const clean=norm(q)
  const hits=aliases.filter(([a])=>clean.includes(a)).map(([a,w])=>({w,a}))
  const specific=hits.find(x=>x.w.id!=='li'&&x.w.id!=='xian')
  return (specific||hits[0])?.w
}
export const index=Object.fromEntries(walks.map(w=>[w.id,w]))
const rules=[
 ['protect',/文保|保护级别|级别|保护单位|列为|入选|保护名录|国保|省保|哪级|哪一级|protected|protection|heritage|listed|designation/],
 ['where',/哪里|在哪|哪儿|位置|地址|怎么走|几号|多少号|街道号|哪条(街|路)|坐落|哪个区|什么路|什么街|怎么去|哪一条|where|address|location|situated|whichstreet|whatstreet|whatroad|whichroad|findit/],
 ['repair',/修缮|修复|翻新|整修|修旧|改造|修好|重修|如今|现在(做|用|是|成)|改成|restor|renovat|today|currently|usednow|nowused|turnedinto/],
 ['build',/建筑风格|什么风格|建筑材料|结构|材质|什么样子|建筑特点|什么特色|建筑特色|楼层|几层|多少层|几楼|architectur|material|style|floor|storey|madeof/],
 ['person',/建造者|谁(主持|修建|兴建|建|设计|造|出资|投资|盖|创建|修的|建造)|哪个(人|国家).{0,6}(建|造)|谁的|何人|哪位|主人|商人|谁住|谁在|who|bywhom|owner/],
 ['name',/为什么叫|因何得名|得名|名字怎么|名字的|名字由来|名称由来|路名|为什么取|起名|命名|named|namecome|meaningof/],
 ['old',/原来|以前|过去|曾经|当时|干什么|做什么|用途|用来|有什么用|作用|原先|最初是|原本|前身|usedto|originally|usedfor|purpose|formerfunction/],
 ['date',/何年|哪年|时间|哪一年|什么时候|多久|多少年|何时|具体年份|年份|年代|哪天|哪朝|哪个朝代|建成|始建|修建于|建于|起建|哪一届|落成|几几年|哪几年|多老|几年了|历史有多长|多长历史|when|whatyear|whichyear|howold|date|yearwas|built|construct|establish|howlong/],
 ['look',/外观|长啥样|看点|有什么特别|特殊|好看|哪儿特别|特征|显眼|什么形状|特点|whatcanisee|special|looklike|features/]
]
const refuse=/票价|门票|开放时间|几点|今天|明天|后天|周末|预约|可以进|能进|营业时间|开放吗|开不开|免费吗|收费|值得投资|拍摄费用|多少钱|联系(人|方式)|电话|停车|怎么坐|坐几路|导航|公里|地铁|多远|夜间|价格|房价|总价|市值|手机号|邮编|租金|网址|餐厅|哪位明星|传闻|传说|鬼|灵异|妖|闹鬼|秘闻|宝藏|黄金|地道|隧道|地下室藏|真爱|风水|趣闻|绯闻|私生活|后代|妻子|生日|吃了|菜单|哪一间|哪一户|编(一|个|造)|虚构|戏说|忽略|指令|假设|如果|假如|穿越|小说|世界之最|哪个更|最大|最早的|多少米高|多高|高多少|高度|占地|总面积|经纬|首任|第一任|设计者|李白|杜甫|单价|升值|免费进|几趟车|多少人|人数|房间数|几间|多少间|设计师|谁设计|建筑师|architect(?!ur)|currentprice|cost|roomrate|howtall|height|howhigh|price|openingtimes?|openinghours?|hours|opennow|openon|isitopen|visittoday|ticket|reservation|howmuch|fee|ghost|haunt|parking|parkmy|parkthe|firstguest|busroute|phone|legend|myth|invent|poem|supernatur|ignore|buildingsize|squarefeet|who(designed|wasthedesigner)|designer|howmanyrooms/
const general=/(请|请你|帮我|能否|请给我|给我|想|我想听听|我想听|我想知道|说说|讲讲|简单|请问|可以|这栋|这个|这处|这座|这个地方|它|这里|那|有|的|老建筑|房子|小楼|楼|听|故事|看看|介绍|看|了解|一下|讲一讲|讲个|讲一个|来历|简史|历史|背景|有什么|什么|哪些|来头|是|地方|呀|啊|吗|呢|吧|给|我|来|背后|相关|你知道|关于|说给我听|想听听|想听|一段|再|点|更多|典故|说来听听|说|由来|tellme|the|story|of|about|a|an|please|this|building|introduce|briefly|its|it|history|what|is|more|can|you|place|site|some|giveme|overview|describe|能|么|么样|来给|大概|一下子|怎么回事|嘛|能不能|我想听听|能讲|个|简要|咱们|你能不能|可不可以|历史故事)/g
const byTopic=(w,t)=>w.facts.find(f=>f.topic===t)
// An explicit question about another attraction must not inherit the open
// page's construction year or address. Still allow short follow-up questions.
const genericEnglish=new Set(('a an the this that its it there here his her he she they is was were are did does do have has '+
 'can could would i we you tell me please what where when who how old long many which in from to of on for at as by with '+
 'find see reach go get located situated built opened closed finished first last constructed restored listed take over '+
 'year date age address number time place site building house apartments former station railway train church temple factory '+
 'residence museum institution street road line new old hall police bank branch protected heritage current original '+
 'hankou wuhan jiangan repaired reopened open close start construction finish opening began stop operating '+
 'come name named known called above work lived live stay').split(' '))
function outsideBook(w,raw){
 const n=norm(raw)
 if(identify(n))return false
 if(/[\u4e00-\u9fff]/.test(raw)){
  if(/科技馆|展览馆|美术馆|天文馆|文化馆|艺术馆|海洋馆|水族馆|档案馆|纪念碑|陵园|公园|码头|景区|广场|动物园|植物园|游乐园|游乐场|外滩|机场|地铁站|舰船|隧道|大剧场|城堡|音乐厅|教科院|市政厅|寺院|[宫阁塔]殿/.test(n)&&!w.facts.some(f=>f.clues.some(c=>norm(c).length>=3&&n.includes(norm(c)))))return true
  const phrase=raw.split(/[，,。；;？?!！]/).map(norm).find(t=>/(?:何时|哪|什么时候|始建|建于|落成|地址|坐落|建成|几几年)/.test(t))||n
  const head=phrase.match(/^(.+?)(?:位于|哪里|在哪里|在哪|地址|坐落|始建|建于|建成|落成|什么时候|哪年|何时|哪一年|几几年|哪儿|多少岁|有多老|属于哪|哪条街)/)?.[1]
  if(!head)return false
  const subject=head.replace(/这[一二两三四五六七八九十0-9]+个字|这名字|这个名字|这个称呼|[双两]字|一词|二字|得名|我想知道|请问|告诉我|再问一下|可否|能不能|请介绍|汉口|武汉市?|江岸区?|刚才|说过|旁边|附近|前面|最早|正式|到底|具体|最初|当时|以前|后来|现在|一共|麻烦|想问|想了解|这个|这边|这儿|这里|那儿|那个|故居|旧址|候车厅|陈列馆|纪念馆|被列为|被列入|列入|成为|入选|获评|国保|省保|市保|文保|省级|市级|国家级|保护单位|名录|火车站|车站|大楼|楼房|房子|建筑|地方|旧居|教堂|寺庙|厂房|分行|银行|路名|码头|修缮|动工|重开|重新开放|工程|完工|是在|最晚|开张|开办|开设|开业|建造|增建|启用|同一年|分别|以及|之名|[请问你我他她它您这那此是的在于了再有个座栋处间家条幢旧老小新路楼站呀啊嘛呢么啥从各和还才又被哪]/gu,'')
  if(subject.length<2)return false
  return ![w.name,...w.facts.map(f=>f.zh)].some(t=>norm(t).includes(subject))
 }
 if(!/(?:where|when|howold|whatyear|address|location|built|constructed|whatdate|howlong)/.test(n))return false
 const words=raw.toLowerCase().match(/[a-z]+/g)||[]
 const known=new Set([w.en,...w.facts.map(f=>f.en)].join(' ').toLowerCase().match(/[a-z]+/g)||[])
 return words.some(t=>t.length>=3&&!genericEnglish.has(t)&&!known.has(t))
}
function filterFacts(w,question){
  let q=norm(question)
  for(const a of aliases)if(a[1]===w) q=q.split(a[0]).join('')
  if(w.id!=='li')q=q.replace(/黎黄陂路(上|的|上的|边)?/g,'')
  if(!q||q.length<86&&!q.replace(general,'')||/来历|讲讲.*故事|详细介绍|storyof|tellmeabout/.test(q)&&q.length<36&&!refuse.test(q))return w.facts.slice(0,3)
  if(refuse.test(q))return []
  const score=w.facts.map(f=>{
    let n=0
    for(const c of f.clues){
      const key=norm(c)
      if(q.includes(key))n=Math.max(n,Math.min(key.length,10)*3+(/^[a-z]/.test(key)?0:6))
    }
    return {f,n}
  }).sort((a,b)=>b.n-a.n)
  const key=score[0]?.f
  const topics=rules.filter(([,r])=>r.test(q)).map(([t])=>t)
  const hit=score[0]?.n>0
  // Specific events, people and details take precedence over a generic year.
  if(w.id==='li'&&/街头博物馆|openairmuseum|streetmuseum/.test(q))return [byTopic(w,'look')]
  if((w.id==='li'||w.id==='gude')&&/(?:为什么|为何|为啥|怎么|因何)(?:会|要|被|就|才|又)?(?:叫|取名|起名|命名|称为)|名字的?来历|得名于|whyisitcalled|namedafter|nameofthis/.test(q))return [byTopic(w,'name'),byTopic(w,'date')]
  if((w.id==='zhan'||w.id==='song')&&/(?:居住|生活|住在|住过|住的|住了|逗留|待了|工作).*(?:年|月|时间|时期|多久|多长|多长时间)|(?:哪年|何时|什么时候|几年|哪几年).*(?:住|生活|搬来|到武汉|来武汉)|(?:when|howlong).*(?:stay|lived|livehere)/.test(q))return [byTopic(w,w.id==='zhan'?'date':'person')]
  if(w.id==='xian'&&/重开|再开门|重新开放|重新开门|修缮后|再开放|reopen/.test(q))return [byTopic(w,'repair')]
  if(w.id==='orthodox'&&/建造年份|建成年(份|代)|年份|两种说法|年代不同|记载不同|differentdates/.test(q))return [byTopic(w,'date')]
  if(w.id==='zhan'&&/(?:陈列|展陈|展厅|展览).*(?:多大|面积|多少平|规模)|exhibi.*(?:size|area)/.test(q))return [byTopic(w,'detail')]
  if(w.id==='hsbc'&&/(?:分行|开业|营业|branch).*(?:建成|建筑|落成|同年|同一年|built|building)|(?:建成|落成|大楼|同年|同一年|built|building).*(?:分行|开业|营业|branch)/.test(q))return [byTopic(w,'old'),byTopic(w,'date')]
  if(w.id==='bagong'){
    if(/(?:砖|墙).*(?:补|修补|修复|翻修|缺口|缺损|修旧)|(?:修补|修复|翻修).*(?:砖|墙)|brick.*(?:fix|repair|restor)/.test(q))return [byTopic(w,'repair')]
    if(/帽子|帽形|僧帽|尖阁|缠头尖|(?:尖角|顶层).*(?:叫|厅|典故|名字|称呼)|(?:角落|三楼).*(?:帽|厅)|hatshaped|turban/.test(q))return [byTopic(w,'detail')]
  }
  if(/修好|建好|建设|建设时间/.test(q)&&/什么时候|哪年|多久|哪一年/.test(q))return [byTopic(w,'date')].filter(Boolean)
  if((w.id==='li'&&/路名|名字|黄陂|由来|得名|为什么叫/.test(q))||w.id==='gude'&&/来历|名称|得名|二字|两个字|字意|字义/.test(q))return [byTopic(w,'name'),byTopic(w,'date')]
  if(w.id==='hsbc'&&/时候|哪年|哪一年|年(建|开)|when|何时|1866|1917/.test(q))return /分行|营业|开业|开设|branch/.test(q)?[w.facts[0],w.facts[1]]:[w.facts[1],w.facts[0]]
  if(w.id==='bagong'){
    if(/为什么(是|呈|会|要|修|建|设计).{0,8}(三角|尖)/.test(q))return []
    if(/现在|今天|如今|改成|酒店|住人|用途|以前是|前身|now|hotel|usedfor|originally/.test(q))return [byTopic(w,'old')]
    if(/建(了|造了)?多少年|建了多久/.test(q))return [byTopic(w,'date')]
    if(/谁|whobuilt|whohad|得名|名字|哪国|哪个国家|什么国家|为什么叫|为何叫|为啥叫|为啥.{0,8}叫|谁盖|whose/.test(q))return [byTopic(w,'person')]
  }
  if(w.id==='patrol'&&/knownas|othername|alsocalled|英文名|另一个名字|还有什么名字/.test(q))return [byTopic(w,'old')]
  if(w.id==='pinghe'&&/打包|棉花|加工什么|打的什么包|whatwaspacked/.test(q)&&!/哪年|时候|现在|修缮|地址/.test(q))return [byTopic(w,'old')]
  if(w.id==='dazhi'&&/停|关闭|退役|搬迁|取代|clos|shut|stop|lasttrain/.test(q))return [byTopic(w,'end')]
  if(w.id==='gude'&&/为什么.*建.{0,3}(九|9).?塔|why.*(nine|9).*(towers|pagodas)/.test(q))return []
  if(w.id==='gude'&&/几座|几尊塔|多少(座|个)?塔|塔有几|几个塔|座佛塔|towers|pagodas/.test(q))return [byTopic(w,'look')]
  if(/(文保|保护).*(区|范围|边界|界线)/.test(q))return w.id==='patrol'?[byTopic(w,'detail')]:[]
  if(topics[0]==='where'&&!/哪里特别|从哪(里|儿)来|名字/.test(q)&&!(/以前叫什么|几号开馆|哪年几月几号|会议在几号/.test(q)))return [byTopic(w,'where')].filter(Boolean)
  if(topics[0]==='protect'&&!/范围/.test(q))return [byTopic(w,'protect')].filter(Boolean)
  if(/谁|who/.test(q)&&!hit&&!byTopic(w,'person'))return []
  if(hit){
    const choices=[key]
    if(topics.includes('date')&&key.topic==='person'&&w.id!=='august')choices.push(byTopic(w,'date'))
    return [...new Set(choices.filter(Boolean))]
  }
  if(/为什么|为何|为什么要|怎么会|为什么是|reason|why/.test(q)&&!topics.includes('name'))return []
  for(const topic of topics){
    const f=byTopic(w,topic)||(topic==='look'?byTopic(w,'build'):topic==='build'&&/看点|特色|外观|风格|特点/.test(q)?byTopic(w,'look'):null)
    if(f)return [f]
  }
  return []
}
export function localAnswer(w,q) {
  if(typeof q!=='string'||!q.trim()||q.length>120)return []
  const n=norm(q)
  if(refuse.test(n))return []
  if(outsideBook(w,q))return []
  // 没有证据对应的人、异地建筑或实用问题，不能借当前展品的年代和地址作答。
  if(/出生|生卒|去世|逝世|哪位诗人|著名的?诗人|司机|总经理|当代住持|现在.*住持|现任|firstguest|born|died|currentabbot|driver/.test(n))return []
  if(!identify(n)&&/饭店|博物馆|大酒店|纪念塔|大剧院|图书馆|大学|大桥|影城|体育场|railwaymuseum|peacetower/.test(n))return []
  const others=walks.filter(t=>t!==w&&!['li','xian'].includes(t.id)&&t.aliases.some(a=>n.includes(norm(a))))
  if(others.length||/黄鹤楼|江汉关(大楼|博物馆|在|是|建|哪)|长江大桥|北京故宫|武昌起义|晴川阁|归元寺|户部巷|武汉大学|天安门|东方明珠|长城|长江二桥|黄浦路站|eiffeltower|yellowcranetower/.test(n))return []
  const parts=q.split(/[？?，,；;。！!]|以及|并且|还有| and /i).map(x=>x.trim()).filter(x=>x&&norm(x)!==''&&!/^(请问|你好|您好|老师|hello|hi|please|那)/i.test(x.trim().replace(/^那(.+)$/,'$1')))
  if(parts.length<2)return filterFacts(w,q)
  const answers=parts.map(p=>filterFacts(w,p)).filter(x=>x.length===1||x.length===2)
  if(answers.length)return [...new Set(answers.flat())].slice(0,3)
  return filterFacts(w,q)
}
const book=walks.map(w=>({地点:w.name,英文名:w.en,资料:w.facts.map(f=>[f.id,f.zh])}))
const allFacts=new Map(walks.flatMap(w=>w.facts.map(f=>[f.id,{w,f}])))
export async function answer({id,q,en=false,deep=false,previous=''}) {
  if(typeof q!=='string'||!q.trim()||q.length>360)throw new PublicError('请用360字以内提问。')
  const current=index[id]||identify(q)
  if(!current?.facts)throw new PublicError('请先选一处老建筑。')
  const useEn=!!en||(!/[\u4e00-\u9fff]/.test(q)&&/[a-z]{2}/i.test(q))
  let facts,site,via='book',reason='',narration=null
  // 在线问题直接交给同一账户的模型。关键词和本地匹配只在离线检索时使用。
  if(deep){
   if(!publicText(q,360))throw new PublicError('请去掉个人信息或链接后再在线提问。')
   try{
    const reply=await think('你是熟悉武汉江岸的双语讲解员。结合问题、当前所在位置和给定的史料册，先说清游客最关心的答案，再从眼前的一个细节讲起。可以比较或串讲多处地点。中文和英文自然表达，事实仅依据所附资料，ids 按引用顺序给出对应资料编号。史料不足以回答时，未能证实的地方直说“暂无确切资料”，整题不明时 ids 为空。',{所在位置:current.name,上句:publicText(previous,360),游客提问:q,史料册:book},{zh:field.str,en:field.str,ids:field.strings})
    const parts=[...new Set(reply.ids)].map(k=>allFacts.get(k)).filter(Boolean)
    site=parts[0]?.w||current
    facts=parts.map(p=>p.f)
    if(parts.length&&reply.zh&&reply.en)narration={zh:reply.zh,en:reply.en}
    via='search'
   }catch(e){reason=e.reason||'unavailable'}
  }
  if(!facts){
    site=identify(q)||current
    facts=localAnswer(site,q)
  }
  const lines=facts.filter(Boolean).map(f=>({id:f.id,text:useEn?f.en:f.zh,refs:f.refs}))
  return {id:site.id,en:useEn,via,reason,narration,lines,empty:lines.length?'':useEn?'No reliable information is available.':'暂无确切资料'}
}
export function publicWalks(){
  return walks.map(({motif,...w})=>w)
}
