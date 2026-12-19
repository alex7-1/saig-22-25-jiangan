import {S,siteKeys,siteNames} from './state.mjs'
import {seriesOf,albums,gallery,themeKeys} from './collections.mjs'

// 语言只跟随当前标签页。画面上的题字、署名、来源和用户输入保持原文。
const key='jiang-an.visit-language.1'
export const t=(zh,en)=>S.en?en:zh
export function changeLanguage(en){
 S.en=!!en
 document.documentElement.lang=S.en?'en':'zh-CN'
 try{sessionStorage.setItem(key,S.en?'en':'zh')}catch{}
 S.relabel?.()
}
export function readLanguage(){
 try{S.en=sessionStorage.getItem(key)==='en'}catch{}
 document.documentElement.lang=S.en?'en':'zh-CN'
}
export const placeNames=['Bagong House','Former Russian Police Station','Zhan Tianyou’s Residence','August 7 Conference Site','Pinghe Packing Factory','Dazhimen Railway Station','Gude Temple','Former HSBC Building','Soong Ching-ling’s Hankou Residence','Hankou Orthodox Church','Xian’an Fang','Lihuangpi Road']
export const placeName=id=>(S.en?placeNames:siteNames)[siteKeys.indexOf(id)]||t('老汉口','Old Hankou')
export const placeTitle=value=>S.en&&siteNames.includes(value)?placeNames[siteNames.indexOf(value)]:value
const titles={
 quay:['Riverside','Swallows at the arch','Moonlit crossing','Tea in bloom'],
 lane:['Autumn lanes','A slow ride','The first lamplight','A letter home'],
 dazhi:['At the station','Red wheels','River and rail','Time in transit'],
 gude:['Lotus windows','After the rain','Moonlit lattice','Lotus pods'],
 pinghe:['The old factory','Cotton and brick','A shuttle at night','Autumn cotton'],
 zhan:['The drafting table','Railway arches','Parallel tracks','A map on the desk'],
 xian:['Courtyards','Brass door knocker','Sun after rain','Garden loquats'],
 patrol:['Street corners','Key at the window','Night patrol','Autumn ledger'],
 august:['By the window','Morning light','Yangtze dawn','Blank pages'],
 hsbc:['The Bund','Riverside abacus','Shaded colonnade','Ink on paper'],
 song:['Magnolia letters','Mail by river','Riverside magnolia','The first bloom'],
 orthodox:['Light and wings','A glint of feathers','Sunlit glass','Doves at the eaves']
}
export const albumName=k=>S.en?titles[k]?.[0]||albums[k][1]:albums[k][1]
export function pattern(c,i=c.style||0){
 if(c.paints?.[i]||i===c.style&&c.printId)return t(['朱印新绘','青绿新绘','花笺新绘'][i],['Custom woodcut','Custom landscape','Custom artwork'][i])
 return S.en?titles[seriesOf(c)][i+1]:gallery[themeKeys(c)[i]][0]
}
export const product=k=>({card:t('明信片','Postcard'),bag:t('帆布袋','Tote bag'),magnet:t('冰箱贴','Magnet')})[k]||t('明信片','Postcard')
export const langCode=()=>t('zh-CN','en')
