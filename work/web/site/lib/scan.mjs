import sharp from 'sharp'
import {inspectVisible} from './vision.mjs'
sharp.cache(false);sharp.concurrency(1)
process.once('message',async b=>{
 try{process.send({ok:true,value:await inspectVisible(b)})}
 catch{process.send({ok:false})}
 finally{b.fill(0)}
})
process.once('disconnect',()=>process.exit(0))
