import {kit,step,enter,leave,click,wait} from './browser-kit.mjs'
import assert from 'node:assert/strict'
const app=await kit('web-layout',{dynamic:true})
const {tab,host,shot}=app
const widths=[320,360,375,390,430,768,1024,1366,1440,1920]
const pages=['home','tour/bagong','press/bagong.0','event/new','check','desk']
const errors=[]
let count=0
try{
 const p=await tab(1440,930)
 await enter(p,host)
 await p.evaluate(()=>document.fonts.ready)
 const r=await p.evaluate(()=>performance.getEntriesByType('resource').map(e=>[new URL(e.name).pathname,e.transferSize]))
 console.log('first-visit bytes',r.reduce((n,x)=>n+x[1],0),'font',r.filter(x=>/\.(woff2|ttf)$/.test(x[0])))
 const inspect=async(k,w)=>{
  const failures=await p.evaluate(()=>{
   const errors=[]
   const d=document.querySelector('dialog[open]')
   const roots=d?[d]:[document.querySelector('#main')]
   if(document.documentElement.scrollWidth>innerWidth+1)errors.push('document')
   if(d&&d.scrollWidth>d.clientWidth+1)errors.push('dialog')
   for(const root of roots){
    for(const a of root.querySelectorAll('button,input,textarea,img,select,a')){
     const b=a.getBoundingClientRect()
     if(!b.width||!b.height||a.closest('[hidden]')||a.closest('details:not([open])')||a.closest('.sr-only')||a.closest('.chips'))continue
     if(b.left< -2||b.right>innerWidth+2){
      let scroller=false
      for(let z=a.parentElement;z&&z!==document.body;z=z.parentElement)if(['auto','scroll','hidden'].includes(getComputedStyle(z).overflowX))scroller=true
      if(!scroller)errors.push(a.tagName+'.'+a.className)
     }
     if(a.tagName==='IMG'&&a.hasAttribute('src')&&a.complete&&!a.naturalWidth)errors.push('missing')
    }
   }
   return errors
  })
  if(failures.length)errors.push([k,w,failures.slice(0,4)])
  count++
 }
 for(const k of pages){
  if(k!=='home')await p.goto(host+'/#'+k)
  await p.waitForTimeout(740)
  await p.waitForLoadState('networkidle',{timeout:14000}).catch(()=>{})
  for(const w of widths){
   await p.setViewportSize({width:w,height:w<600?830:940})
   await p.waitForTimeout(120)
   await inspect(k,w)
   if(k==='home'){
    await step(p,'sampleTrip')
    await wait(p,'[data-step="1"]')
    await inspect('trip',w)
    if([375,1440].includes(w))await shot(p,'case-'+w,false)
    await leave(p)
   }
  }
  console.log(k,count)
 }
 console.log('layout failures',JSON.stringify(errors).slice(0,400))
 assert.equal(app.errors.length,0);assert.equal(errors.length,0)
 console.log('PASS',count)
}finally{await app.close()}
