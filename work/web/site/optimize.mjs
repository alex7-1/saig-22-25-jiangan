import sharp from 'sharp'
import path from 'node:path'
import fs from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
const root=fileURLToPath(new URL('./',import.meta.url))
const art=path.join(root,'public/art')
sharp.cache(false);sharp.concurrency(1)
const dest=path.join(root,'previews')
await fs.mkdir(dest,{recursive:true})
let total=0
for(const f of await fs.readdir(art)){
 if(!/^[a-z0-9-]+\.png$/.test(f))continue
 const source=path.join(art,f),target=path.join(dest,f.slice(0,-4))
 const width=['river.png','lane.png','objects.png'].includes(f)?1680:1120
 const img=sharp(source)
 const opt=await img.resize({width,withoutEnlargement:true}).webp({quality:87,effort:5}).toFile(target+'.webp')
 total+=opt.size
 if(!['leaf','plate','river','objects','lamp','lane'].includes(f.slice(0,-4)))await sharp(source).resize({width:444,withoutEnlargement:true}).jpeg({quality:88}).toFile(target+'.jpg')
}
console.log('optimized',total)
