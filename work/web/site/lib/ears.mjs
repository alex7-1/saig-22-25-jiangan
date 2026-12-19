// 独立进程，避免图片识别和听写载入不同版本的同名动态库。
import {createRequire} from 'node:module'
import {createHash} from 'node:crypto'
import {createReadStream} from 'node:fs'
if(!process.send) process.exit(1)
let model
async function start(){
  // 两个本地语音文件的公开 SHA-256 指纹，和私密凭证无关。
  const checksums=[
    '12ca1a2ae7ecf3e0019ef2822307ee0b5cadc9196569e379b4c4026f8205276d',
    'f449eb28dc567533d7fa59be34e2abca8784f771850c78a47fb731a31429a1dc'
  ]
  for(const [index,file] of ['model.int8.onnx','tokens.txt'].entries()){
    const sum=checksums[index]
    const h=createHash('sha256')
    for await(const part of createReadStream(file))h.update(part)
    if(h.digest('hex')!==sum)throw Error('check')
  }
  const {OfflineRecognizer}=createRequire(import.meta.url)('sherpa-onnx-node')
  return new OfflineRecognizer({modelConfig:{senseVoice:{model:'./model.int8.onnx',language:'auto',useInverseTextNormalization:1},tokens:'./tokens.txt',numThreads:1,provider:'cpu',debug:false}})
}
process.on('message', async ({id,buf})=>{
 let floats
 try{
  model??=await start()
  floats=new Float32Array(Math.floor(buf.length/2))
  for(let i=0;i<floats.length;i++)floats[i]=buf.readInt16LE(i*2)/32768
  const stream=model.createStream()
  stream.acceptWaveform({samples:floats,sampleRate:16000})
  model.decode(stream)
  const text=model.getResult(stream).text.replace(/<\|[^|]*\|>/g,'').trim().slice(0,120)
  const corrected=text.replace(/[巴八拔罢叭吧花挖][公工宫功恭](?=房子|坊子|邸|公寓)/g,'巴公').replace(/巴公坊子/g,'巴公房子')
    .replace(/[李黎梨]黄[陂皮坡杯北批比]路/g,'黎黄陂路').replace(/[古谷鼓][得德]([寺市四])/g,'古德寺').replace(/[詹张战占]天[佑右又幼]/g,'詹天佑')
    .replace(/[大达][智志治知]门(货车|火车)?站/g,'大智门火车站').replace(/平和打包[场厂]/g,'平和打包厂').replace(/(?:八七|87)会[址子]/g,'八七会议会址')
    .replace(/宋庆[龄玲灵零]/g,'宋庆龄').replace(/汇[峰风丰]银[行航]/g,'汇丰银行')
  process.send({id,text:corrected})
 }catch{process.send?.({id,error:true})}
 finally{buf.fill(0);floats?.fill(0)}
})
process.on('disconnect',()=>process.exit(0))
