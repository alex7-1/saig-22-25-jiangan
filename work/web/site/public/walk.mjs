import {S,go,siteKeys,siteNames} from './state.mjs'
import {I,button} from './shared.mjs'
import {stash,resumeDraft} from './drafts.mjs'
import {t} from './language.mjs'

// 试走有独立草稿，不会改写游客原来做到一半的作品。
const slot='visit-card',key='jiang-an.visit.1'
function stopInfo(info){
 const i=siteKeys.indexOf(info?.id)
 return i<0?null:{id:siteKeys[i],name:siteNames[i],style:[0,1,2].includes(info.style)?info.style:0}
}
function isActive(state){
 try{return state?.stamp&&sessionStorage.getItem(key)===String(state.stamp)}catch{return false}
}
// 用户已进入走读后，趁阅读和听故事时只预取下一步的公开模块。
export function prepareNext(...files){
 if(typeof __JIANGAN_STYLES__!=='undefined'||navigator.connection?.saveData)return
 for(const file of files){
  const href=new URL(file+'.mjs',import.meta.url).pathname
  if(document.querySelector('link[rel="modulepreload"][href="'+href+'"]'))continue
  const hint=document.createElement('link')
  hint.rel='modulepreload';hint.href=href;hint.fetchPriority='low'
  document.head.append(hint)
 }
}
export function startWalk(){
 const earlier=S.walk?.previous??S.draft
 stash('press',null,slot)
 S.walk={previous:earlier||null,previousSite:stopInfo(S.site),stamp:Date.now()}
 try{sessionStorage.setItem(key,String(S.walk.stamp))}catch{}
 S.draft=null
 go('tour/bagong',{play:true})
}
function end(){
 if(!S.walk)return
 S.draft=S.walk.previous
 S.site=S.walk.previousSite
 try{sessionStorage.removeItem(key)}catch{}
 S.walk=null
 stash('press',null,slot)
}
export function finishWalk(){end();go('home')}
export function syncWalk(page,sub,data){
 const eligible=page==='tour'||page==='press'&&!sub||page==='check'&&!sub
 const state=history.state?.shortWalk
 if(S.turn===1&&eligible)S.site=stopInfo(history.state?.lastStop)
 if(!S.walk&&S.turn===1&&eligible&&S.status.artSpace&&state?.space===S.status.artSpace&&state?.until>Date.now()&&isActive(state)){
  const draft=resumeDraft('press',slot)
  if(page==='tour'||draft){S.walk={previous:S.draft,previousSite:stopInfo(state.previousSite),stamp:state.stamp};S.draft=draft}
 }
 if(!S.walk){
  if(page==='press'&&S.site)history.replaceState({...history.state,lastStop:stopInfo(S.site)},'')
  return
 }
 if(!eligible||data?.quickDraw||page==='check'&&!data?.blob&&!S.draft){end();return}
 history.replaceState({...history.state,lastStop:stopInfo(S.site),shortWalk:{stamp:S.walk.stamp,previousSite:S.walk.previousSite,space:S.status.artSpace,until:Date.now()+90*60000}},'')
}
export function keepPiece(draft){stash('press',draft,S.walk?slot:'press')}
export function walkBar(n,cta=''){
 if(!S.walk)return ''
 const names=[t('听故事','Listen'),t('做文创','Create'),t('查作品','Check')]
 return `<div class="walkBar" aria-label="${t('体验进度','Tour progress')}">
  <ol>${names.map((label,i)=>`<li ${n===i?'aria-current="step"':''} class="${i<n?'passed':''}"><i>${i<n?I('Check',13):i+1}</i>${i===0&&n===1?'<a href="#tour/'+(S.site?.id||'bagong')+'" aria-label="'+t('回到讲解','Back to tour')+'">'+label+'</a>':label}</li>`).join('')}</ol>
  ${cta}${button('finishWalk','',t('退出','Exit'),'text-btn quitWalk')}
 </div>`
}
