import fs from 'node:fs/promises'
import {performance} from 'node:perf_hooks'
import assert from 'node:assert/strict'
import {inspectVisible} from '../cache/web-app/lib/vision.mjs'
import {createRequire} from 'node:module'
const sharp=createRequire(new URL('../app/server.mjs',import.meta.url))('sharp')
sharp.concurrency(1);sharp.cache(false)
const set=JSON.parse(await fs.readFile('work/cache/picture-results.json','utf8'))
let bad=[],ms=0
for(const x of set){
 const input=await fs.readFile('work/cache/inspect/'+x.name)
 const t=performance.now()
 const value=await inspectVisible(input)
 const took=Math.round(performance.now()-t)
 ms+=took
 if(value.seen!==x.expected)bad.push(x.n)
 console.log(x.n,took,value.seen===x.expected?'ok':'fail')
 global.gc?.()
}
console.log('total',ms,'cases',set.length,'wrong',bad)
assert.equal(bad.length,0)
