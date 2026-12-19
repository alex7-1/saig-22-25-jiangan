import fs from 'node:fs'
import path from 'node:path'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {createRequire} from 'node:module'
import {scenes} from './scenes.mjs'
const app=createRequire(new URL('../app/package.json',import.meta.url))
const {OfflineTts}=app('sherpa-onnx-node')
const folder=path.resolve('work/cache/voiceover')
fs.mkdirSync(folder,{recursive:true})
const root=path.resolve('work/app/public/sound')
const melo=process.env.MELO_HOME||path.resolve('../17/work/tts/melo')
process.chdir(melo)
const model=new OfflineTts({model:{vits:{model:'./model.onnx',tokens:'./tokens.txt',lexicon:'./lexicon.txt',noiseScale:.285,noiseScaleW:.32},provider:'cpu',numThreads:4,debug:0},maxNumSentences:1})
const prepare=t=>t.replaceAll('黎黄陂','黎黄皮').replaceAll('银行','银杭').replaceAll('分行','分杭').replaceAll('长江','常江').replaceAll('朝向','潮向').replaceAll('1910','一九一零').replaceAll('1901','一九零一').replaceAll('一行','一杭').replaceAll('逐行','逐杭')
const ff=(args,opt={})=>execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-y',...args],{windowsHide:true,maxBuffer:16000000,...opt})
const rate=24000
for(const [id,lines]of Object.entries(scenes)){
 if(process.argv[2]&&!process.argv.slice(2).includes(id))continue
 if(lines.length!==15)throw Error('chapters')
 let wav=Buffer.alloc(300*rate*2),metadata=[]
 for(let i=0;i<30;i++){
  const t=lines[Math.floor(i/2)][1+i%2]
  const key=createHash('sha256').update('v2|'+t).digest('hex').slice(0,12)
  const tmp=path.join(folder,key+'.s16')
  if(!fs.existsSync(tmp)){
   const parts=prepare(t).match(/[^。！？]+[。！？]?/gu)||[prepare(t)]
   const data=[]
   const actual=id==='23'&&i===5
   if(!actual)for(const text of parts){
    const {samples,sampleRate}=model.generate({text,sid:0,speed:.91})
    if(sampleRate!==44100||samples.length<10000)throw Error(i+' voice not generated')
    data.push(Buffer.from(samples.buffer,samples.byteOffset,samples.byteLength),Buffer.alloc(sampleRate*4*.14|0))
   }
   const input=actual?null:Buffer.concat(data)
   const seconds=(input?.length||0)/(44100*4)
   const tempo=seconds>9?seconds/9:1
   const args=actual?['-i',path.join(root,'zh-bagong-3.mp3')]:['-f','f32le','-ar','44100','-ac','1','-i','pipe:0']
   const encoded=ff([...args,'-af','loudnorm=I=-17:TP=-2:LRA=10,atempo='+tempo.toFixed(5)+',afade=t=in:st=0:d=0.025','-ar',String(rate),'-ac','1','-f','s16le','pipe:1'],input?{input}:{})
   fs.writeFileSync(tmp,encoded)
  }
  const done=fs.readFileSync(tmp)
  const sec=done.length/(rate*2)
  if(sec>9.75||sec<1)throw Error(id+' / '+i+' '+sec)
  const t0=i*10+.46
  done.copy(wav,Math.round(t0*rate)*2)
  metadata.push({text:t,seconds:+sec.toFixed(3),t0})
  if(i%6===5)console.log(id,i+1,'voice lines')
 }
 const spoken=metadata.reduce((n,x)=>n+x.seconds,0)
 console.log('voice done',id,Math.round(spoken),'seconds')
 fs.writeFileSync(path.join(folder,id+'.json'),JSON.stringify(metadata,null,1))
 fs.writeFileSync(path.join(folder,id+'.s16'),wav)
}
