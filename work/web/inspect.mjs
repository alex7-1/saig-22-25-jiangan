import {createRequire} from 'node:module'
import path from 'node:path'
import fs from 'node:fs/promises'
const {chromium}=createRequire(import.meta.url)('playwright')
const origin=process.env.WEB_TEST_URL||'http://127.0.0.1:31822'
const dir=path.resolve('work/cache/web-shots')
await fs.mkdir(dir,{recursive:true})
const b=await chromium.launch({headless:true,executablePath:process.env.LOCALAPPDATA+'/ms-playwright/chromium_headless_shell-1243/chrome-headless-shell-win64/chrome-headless-shell.exe'})
try{
 for(const width of (process.env.WIDTHS||'1440,390').split(',').map(Number)){
  const p=await b.newPage({viewport:{width,height:width>740?960:844},locale:'zh-CN'})
  p.on('pageerror',err=>console.log('error',err.name,err.message.slice(0,90)))
  p.on('response',x=>{if(x.status()>=400)console.log(x.status(),new URL(x.url()).pathname.replace(/[a-f\d-]{18,}/g,'**'))})
  for(const key of (process.argv.slice(2).length?process.argv.slice(2):['home'])){
   await p.goto(origin+'/#'+key,{waitUntil:'domcontentloaded'})
   await p.waitForTimeout(730)
   await p.evaluate(()=>document.fonts.ready)
   await p.waitForLoadState('networkidle',{timeout:12500}).catch(()=>{})
   console.log(width,key,await p.evaluate(()=>({h:document.body.scrollHeight,w:document.documentElement.scrollWidth-innerWidth,images:[...document.images].filter(a=>!a.complete||!a.naturalWidth).length})))
   await p.screenshot({path:path.join(dir,key.replace(/\W/g,'-')+'-'+width+'.png'),fullPage:true})
  }
  await p.context().close()
 }
}finally{await b.close()}
