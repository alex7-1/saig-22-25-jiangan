import {fork} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {existsSync} from 'node:fs'
import {PublicError} from './model.mjs'
let proc,busy=false,seq=0,idle
const cwd=fileURLToPath(new URL('../vendor/speech/',import.meta.url))
export const ready=()=>existsSync(cwd+'model.int8.onnx')
export function closeVoice(){if(proc){proc.kill();proc=null}}
export async function transcribe(buf){
  if(!ready())throw new PublicError('这台电脑未安装本地听写。',503)
  if(!Buffer.isBuffer(buf)||buf.length<9000||buf.length>960000||buf.length%2)throw new PublicError('请说一句话，最长30秒。')
  if(busy)throw new PublicError('上一段还在听写，请稍候。',429)
  clearTimeout(idle)
  busy=true
  try{
    if(!proc?.connected){
      proc=fork(new URL('./ears.mjs',import.meta.url),[],{cwd,execArgv:[],serialization:'advanced',stdio:['ignore','ignore','ignore','ipc'],windowsHide:true,env:{SystemRoot:process.env.SystemRoot,PATH:process.env.PATH,TEMP:process.env.TEMP}})
    }
    const child=proc
    return await new Promise((resolve,reject)=>{
      const id=++seq
      function cleanup(){clearTimeout(timer);child.off('message',read);child.off('error',fail);child.off('exit',fail)}
      function fail(){cleanup();closeVoice();reject(new PublicError('听写暂时不可用，可直接打字。',503))}
      function read(d){if(d.id!==id)return;if(d.error)return fail();cleanup();resolve(d.text)}
      const timer=setTimeout(fail,40000)
      child.on('message',read);child.once('exit',fail);child.once('error',fail)
      child.send({id,buf},err=>{if(err)fail()})
    })
  }finally{busy=false;buf.fill(0);idle=setTimeout(closeVoice,180000);idle.unref()}
}
