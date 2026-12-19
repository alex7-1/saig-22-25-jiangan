// 本机身份只供江岸拾光配对，首次生成。Windows 当前用户加密，不读取客户端登录文件。
import {spawnSync} from 'node:child_process'
import {generateKeyPairSync,createPublicKey,createPrivateKey,randomBytes,createHmac,sign} from 'node:crypto'
import {readFileSync,writeFileSync,mkdirSync,existsSync,renameSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
export const dir=resolve(import.meta.dirname,'../../private/phone-desk')
export const privateFile=join(dir,'key.bin')
export function seal(buffer,protect=true){
 if(process.platform!=='win32')throw Error('Windows only')
 const ps=join(process.env.SystemRoot,'System32','WindowsPowerShell','v1.0','powershell.exe')
 const action=protect?'Protect':'Unprotect'
 const cmd="$ErrorActionPreference='Stop';Add-Type -AssemblyName System.Security; $data=[Convert]::FromBase64String([Console]::In.ReadToEnd()); $salt=[Text.Encoding]::UTF8.GetBytes('JiangAnShiguang.MobileDrawing.1'); $out=[System.Security.Cryptography.ProtectedData]::"+action+"($data,$salt,[System.Security.Cryptography.DataProtectionScope]::CurrentUser);[Console]::Out.Write([Convert]::ToBase64String($out))"
 const r=spawnSync(ps,['-NoLogo','-NoProfile','-NonInteractive','-Command',cmd],{windowsHide:true,timeout:14000,input:buffer.toString('base64'),encoding:'utf8'})
 if(r.status!==0||!r.stdout.trim())throw Error('Windows 本人验证失败。')
 return Buffer.from(r.stdout.trim(),'base64')
}
export function localIdentity(init=false){
 if(!existsSync(privateFile)){
  if(!init)throw Error('尚未在这台电脑开通配对。')
  mkdirSync(dir,{recursive:true})
  const {privateKey}=generateKeyPairSync('ed25519')
  const buf=privateKey.export({type:'pkcs8',format:'der'})
  writeFileSync(privateFile,seal(buf),{flag:'wx'})
  buf.fill(0)
 }
 const raw=seal(readFileSync(privateFile),false)
 const key=createPrivateKey({key:raw,type:'pkcs8',format:'der'})
 const accountSecret=createHmac('sha256',raw).update('only this ChatGPT account').digest()
 raw.fill(0)
 const dataFile=join(dir,'paired.dat')
 const ready=existsSync(dataFile)
 let value=ready?JSON.parse(seal(readFileSync(dataFile),false).toString('utf8')):{}
 function save(next){
  const temp=join(dir,'state-'+randomBytes(12).toString('hex')+'.tmp')
  writeFileSync(temp,seal(Buffer.from(JSON.stringify(next))),{flag:'wx'})
  renameSync(temp,dataFile);value=next
 }
 const stamp=email=>createHmac('sha256',accountSecret).update(email.trim().toLowerCase()).digest('base64url')
 const read=()=>value
 return {key,save,read,stamp,authorize:v=>sign(null,Buffer.from(v),key).toString('base64url')}
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 if(process.argv[2]!=='--prepare')throw Error('启动方式不正确。')
 const identity=localIdentity(true)
 const pub=createPublicKey(identity.key).export({format:'der',type:'spki'})
 const file=resolve(import.meta.dirname,'../../cache/studio-public.der')
 if(existsSync(file)&&!readFileSync(file).equals(pub))throw Error('已登记公钥不同。请核对本机身份。')
 if(!existsSync(file))writeFileSync(file,pub,{flag:'wx'})
 console.log('电脑身份就绪。仅导出核验用的公钥。')
}
