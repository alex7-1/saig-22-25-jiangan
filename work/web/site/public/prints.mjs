// 公开页和本机各自从随附画册取材。只有款号、时景编号进入画室。
import {albums,available,keyFor,seriesOf} from './collections.mjs'
import {plateData,seasons} from './four-seasons.mjs'
export {seasons,validPick} from './four-seasons.mjs'
export const pick=(plate,season)=>plateData({albums,available,keyFor},plate,season)
export const numberOf=c=>available.indexOf(seriesOf(c))*3+c.style
export const sourceOf=(p,live)=>live?'ChatGPT · GPT-6.3 Astra · 高 · 新绘 · '+p.season:'ChatGPT 原画 · 套印 · '+p.name+' · '+p.season
export const printRights='自制画册中的生成插画与时令纹样套印，保留生成标识，使用前复核用途与文字授权'
const inscriptions=[
 ['燕归时，春满旧窗','一江春水，载燕归来','玉兰花开，燕过檐前'],
 ['荷风过巷，半窗清凉','荷叶翻青，江上风来','一盏清茶，几叶新荷'],
 ['梧桐落叶，铺满长街','一江秋色，几处帆影','拾一叶金秋，夹进书里'],
 ['雪落红砖，梅开窗前','江天初雪，梅影横舟','疏梅几点，落在冬笺']
]
// 只给新绘、套印取时令短句。用户写的短句优先，其他画稿仍沿用原款。
export function printLine(art,style,original){
 const source=art?.provider||''
 if(!/ · (新绘|套印) · /.test(source))return original
 const i=seasons.findIndex(([s])=>source.endsWith(' · '+s))
 return inscriptions[i]?.[style]||original
}
export const shortName=(style,art)=>['朱印','青绿','花笺'][style]+(art?.provider?.includes('套印')?'套印':art?.provider?.includes('本人导入')?'导入':art?.provider?.includes('新绘')?'新绘':'画稿')
export const kindOf=a=>a?.provider?.includes('套印')?'画笺套印':a?.provider?.includes('新绘')?'画室新绘':a?.provider?.includes('本人导入')?'本人导入':'专属画稿'
