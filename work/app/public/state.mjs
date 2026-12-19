import {call,$,h,I,artKeys,styleNames,cnNum,close,toast} from './shared.mjs'
export const main=$('#main')
export const S={status:{modules:[]},desk:{},turn:0,page:'home',hand:null,draft:null,site:null,release:()=>{},en:false}
export const has=n=>S.status.modules.includes(n)
export const names={tour:'听老街',press:'做文创',event:'办活动',check:'查作品',desk:'我的书案',home:'首页'}
export const mod={23:'tour',22:'press',24:'event',25:'check'}
export const navOrder=[23,22,24,25]
export const siteKeys=['bagong','patrol','zhan','august','pinghe','dazhi','gude','hsbc','song','orthodox','xian','li']
export const siteNames=['巴公房子','俄国巡捕房旧址','詹天佑故居','八七会议会址','平和打包厂','大智门火车站','古德寺','汉口汇丰银行旧址','宋庆龄汉口旧居','汉口东正教堂','咸安坊','黎黄陂路']
export const themeSite=t=>{
 const known=siteKeys[siteNames.findIndex(n=>t.includes(n)||n.includes(t)&&t.length>1)]
 return known||['巴公|茶商','巡捕房','詹天佑|测绘','八七会议|八月七日','平和|打包厂|棉花','大智门|火车站|蒸汽机车','古德|莲花','汇丰','宋庆龄','东正教|教堂','咸安','梧桐|老街|黎黄陂|单车|路灯'].map((k,i)=>new RegExp(k).test(t)?siteKeys[i]:'').find(Boolean)||'custom'
}
export const art=(i,id)=>id?'/api/art/'+encodeURIComponent(id):'/art/'+artKeys[i]+'.png'
export const labels=i=>['壹','贰','叁','肆'][i]
export const swatches=['#933926','#104c4b','#825825']
export async function refresh(){S.desk=await call('/api/desk');return S.desk}
export async function status(){S.status=await call('/api/status');return S.status}
export const go=(path,data=null)=>{close();S.hand=data;if(location.hash==='#'+path)window.dispatchEvent(new Event('hashchange'));else location.hash=path}
export function head(title,tag,extra=''){
 return `<div class="pageHead"><div><div class="eyebrow">${h(tag)}</div><h1>${h(title)}</h1></div><div class="row gap10 flexible">${extra}</div></div>`
}
export function chips(choices,active,key){
 return `<div class="chips" data-set="${key}">${choices.map(([value,name,icon])=>`<button type="button" data-choice="${h(value)}" aria-pressed="${String(value)===String(active)}">${icon?I(icon,16):''}${h(name)}</button>`).join('')}</div>`
}
export const onPage=key=>S.page===key
export const show=html=>{main.innerHTML=html}
export const currentDay=()=>new Date(Date.now()+28800000).toISOString().slice(0,10)
export const numWorks=()=>S.desk.works?.length||0
export const markFor=(i,id)=>id?['朱窗新绘','江潮新绘','秋笺新绘'][i]:styleNames[i]
export function pic(site,cls=''){
 const index=siteKeys.indexOf(site)-1
 if(index>=0&&index<9)return `<span role="img" aria-label="主题小品" class="vignette ${cls}" style="background-position:${index%3*50}% ${Math.floor(index/3)*50}%"></span>`
 return `<span class="vignette single ${cls}" style="background-image:url(/art/${site==='li'?'lane':site==='xian'?'lamp':'red'}.png)"></span>`
}
