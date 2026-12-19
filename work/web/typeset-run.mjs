// 使用画册原件验版式和默认题句。只查本机构建产物，不会请求真实新绘。
import {strict as assert} from 'node:assert'
import {makePrint,normalize,sheetContent} from '../cache/web-app/lib/press.mjs'
import {builtin} from '../cache/web-app/lib/render.mjs'
import {inspectMeta} from '../cache/web-app/lib/label.mjs'
import {pick,printLine,sourceOf} from '../cache/web-app/public/prints.mjs'
const thumb=builtin('red')
let count=0
for(const style of [0,1,2])for(const season of [0,1,2,3])for(const live of [true,false]){
 const source=sourceOf(pick(style,season),live)
 const art={bytes:thumb,provider:source}
 const text=printLine(art,style,'')
 assert(text&&text.length<=14)
 const at=async opts=>(await sheetContent(normalize({...opts,style}),art,480)).body
 for(let n=1;n<=16;n++){
  const theme='檐'.repeat(n)
  const {body}=await sheetContent(normalize({theme,style}),art,480)
  const ts=[...body.matchAll(/<text x="(31|25|37)" y="([\d.]+)" [^>]+font-size="([\d.]+)" [^>]+>檐<\/text>/g)]
  assert.equal(ts.length,n)
  // 20 毫米以上为卷号，74 毫米起为花纹。字面上下另留安全空间。
  for(const [index,[,x,y,f]] of ts.entries()){
   assert(+y-.9*f>=21)
   assert(+y+.22*f<=72)
   assert.equal(x,n<=7?'31':index<Math.ceil(n/2)?'37':'25')
  }
  assert(body.includes('>'+text+'</text>')&&body.includes('>AI生成</text>'))
  count++
 }
 assert((await at({kind:'bag'})).includes('>'+text+'</text>'))
 const square=await at({kind:'magnet',edition:2})
 assert(square.includes('>'+text+'</text>')&&square.includes('>AI生成</text>'))
 for(const char of '老街手记')assert(square.includes('>'+char+'</text>'))
 assert((await at({kind:'magnet',motto:'自题花笺'})).includes('>自题花笺</text>'))
 const user=await at({kind:'card',motto:'自题花笺'})
 assert(user.includes('>自题花笺</text>')&&!user.includes('>'+text+'</text>'))
}
for(const kind of ['card','back','bag','magnet']){
 const card=await makePrint({kind,theme:'江岸四时风物旧街印记梅花飞雪迎春'})
 assert(inspectMeta(card.png).complete)
}
assert.equal(printLine({provider:'本人导入'},0,'原款'),'原款')
assert.equal(printLine(null,0,'原款'),'原款')
console.log('PASS',count,'title and season combinations, spacing, custom text, original designs, labels, all 4 print sides')
