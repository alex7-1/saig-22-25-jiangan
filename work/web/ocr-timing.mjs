import fs from 'node:fs/promises'
import {performance} from 'node:perf_hooks'
import {createRequire} from 'node:module'
const sharp=createRequire(new URL('../app/server.mjs',import.meta.url))('sharp')
sharp.concurrency(1);sharp.cache(false)
const t=file=>import(file)
const src='work/cache/web-app/lib/vision.mjs'
let code=await fs.readFile(src,'utf8')
function timer(from,to){
 const key='t_'+from
 const needle='  '+to
 if(code.split(needle).length!==2)throw Error(key)
 code=code.replace(needle,"   console.log('"+from+"',Math.floor(performance.now()-startTime));startTime=performance.now();\n"+needle)
}
code="let startTime=0\n"+code
timer('enter','await assertImage(b)')
timer('original','for(const [size,alt]')
timer('det','if(scan.found)')
timer('clahe','const gray=img.data')
timer('rotated','if(turned.found)')
await fs.writeFile('work/cache/web-app/lib/qa-vision.mjs',code)
const {inspectVisible}=await import('../cache/web-app/lib/qa-vision.mjs')
const set=JSON.parse(await fs.readFile('work/cache/picture-results.json','utf8'))
for(const id of [1,11,12,16,24,31]){
 const input=await fs.readFile('work/cache/inspect/'+set[id].name)
 console.log('sample',id)
 await inspectVisible(input)
}
await fs.unlink('work/cache/web-app/lib/qa-vision.mjs')
