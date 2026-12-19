import fs from 'node:fs/promises'
import path from 'node:path'
import {createRequire} from 'node:module'
import {randomUUID} from 'node:crypto'
import {pathToFileURL} from 'node:url'
const remote=process.env.WEB_TEST_URL
const {chromium}=createRequire(import.meta.url)('playwright')
export const kit=async(name,options={})=>{
 let now=options.time||Date.now()
 const home=path.resolve('work/private',name+'-'+randomUUID().slice(0,8))
 const dir=path.resolve('work/cache','online-'+name)
 await fs.mkdir(dir,{recursive:true})
 process.env.JIANGAN_PORT=process.env.JIANGAN_PORT||'31824'
 const clock=options.dynamic?Date.now:()=>now
 if(!remote&&options.prepare)await options.prepare(home)
 const site=remote?{url:remote,close:async()=>{}}:await (await import('../cache/web-app/server.mjs')).createSite({home,clock})
 const errors=[]
 const b=await chromium.launch({...{headless:true,executablePath:process.env.LOCALAPPDATA+'/ms-playwright/chromium_headless_shell-1243/chrome-headless-shell-win64/chrome-headless-shell.exe'},...options.browser})
 function watch(p){
    p.setDefaultTimeout(25000)
    p.on('pageerror',e=>{errors.push(e.name);console.log('pageerror',e.name,e.stack?.split('\n').slice(0,2).join(' ').slice(0,205))})
    p.on('response',x=>{if(x.status()>=400&&x.status()!==409)console.log('response',x.status(),new URL(x.url()).pathname.replace(/[a-f\d-]{20,}/g,'**'))})
 }
 const tab=async(width=1440,height=960,opts={})=>{
   const ctx=await b.newContext({viewport:{width,height},deviceScaleFactor:1,locale:'zh-CN',acceptDownloads:true,...opts})
   ctx.on('page',watch)
   return ctx.newPage()
 }
 const shot=async(p,n,fullPage=true)=>{
   await p.evaluate(()=>document.fonts.ready)
   await p.waitForTimeout(270)
   await p.evaluate(()=>Promise.all(Array.from(document.images).filter(x=>x.src).map(i=>i.decode().catch(()=>{}))))
   const check=await p.evaluate(()=>({overflow:document.documentElement.scrollWidth-innerWidth,load:[...document.images].filter(a=>!a.complete||!a.naturalWidth).length,h:document.body.scrollHeight}))
   if(check.overflow||check.load)console.log('layout',n,check)
   await p.screenshot({path:path.join(dir,n+'.png'),fullPage,animations:'disabled'})
 }
 const save=async(p,sel,file)=>{
   const [download]=await Promise.all([p.waitForEvent('download',{timeout:280000}),typeof sel==='function'?sel():p.locator(sel).click()])
   await download.saveAs(path.join(dir,file))
   if(await download.failure())throw new Error('download failed: '+file)
   console.log('saved',file)
   return path.join(dir,file)
 }
 const close=async()=>{await b.close();await site.close()}
 return {host:site.url,dir,home,shot,b,tab,close,errors,save,forward:n=>now+=n,now:()=>now}
}
export const act=a=>'[data-action="'+a+'"]'
export const okDialog=async p=>{await p.locator('#dialog '+act('agreeBox')).click()}
export const wait=(p,sel)=>p.locator(sel).first().waitFor({state:'visible'})
export const click=(p,sel)=>p.locator(sel).first().click()
export const fill=(p,name,value)=>p.locator('[name="'+name+'"]').fill(String(value))
export const expect=(p,sel,text,timeout=33000)=>p.waitForFunction(({sel,text})=>[...document.querySelectorAll(sel)].some(e=>e.innerText.includes(text)),{sel,text},{timeout})
export const enter=(p,url)=>p.goto(url,{waitUntil:'networkidle'})
export const step=async(p,a)=>click(p,act(a))
export const leave=async p=>click(p,'#dialog '+act('close'))
export const uiTime=ms=>new Date(ms+28800000).toISOString().slice(0,16)
