import {albums,available,keyFor,accepted} from './albums.mjs'
export {albums,available,keyFor,accepted}
export const gallery=Object.fromEntries(available.flatMap(k=>albums[k].slice(3).map((a,i)=>[keyFor(k,i),a])))
export const isLane=(site,t='')=>['li','xian','patrol','zhan','song'].includes(site)||site==='custom'&&/巷|秋|梧桐|街|书|信|叶|夜|灯|雨|骑|骑行|自行车|单车|里弄|黎黄陂|咸安/.test(t)
export const automatic=c=>available.find(k=>albums[k][2]===c.site)||(isLane(c.site,c.theme)?'lane':'quay')
export const seriesOf=c=>accepted(c.series)!=='auto'?c.series:automatic(c)
export const themeKeys=c=>[0,1,2].map(n=>keyFor(seriesOf(c),n))
export const artKey=cfg=>themeKeys(cfg)[Number(cfg.style||0)]
export const selectedName=(cfg,i=cfg.style)=>cfg.paints?.[i]||i===cfg.style&&cfg.printId?['朱印新绘','青绿新绘','花笺新绘'][i]:gallery[themeKeys(cfg)[i]][0]
export function imageOf(cfg,i=cfg.style){
 const key=cfg.paints?.[i]||(i===cfg.style?cfg.printId:'')
 return key?'/api/art/'+encodeURIComponent(key):'/api/album/'+themeKeys(cfg)[i]+'.jpg'
}
export const tones=['套色木刻','青绿工笔','设色小品']
