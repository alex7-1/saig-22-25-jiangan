// 在缓存区组装线上版。桌面版、已交付目录与素材归档只读。
import {fileURLToPath} from 'node:url'
import {join,dirname,relative,sep} from 'node:path'
import {mkdirSync,readFileSync,writeFileSync,existsSync,readdirSync,lstatSync,symlinkSync,realpathSync,copyFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {createRequire} from 'node:module'
import {execFileSync} from 'node:child_process'
const work=fileURLToPath(new URL('../',import.meta.url)),app=join(work,'app'),web=join(work,'web'),cache=join(work,'cache')
const stage=join(cache,'web-app'),dist=join(cache,'release','江岸拾光','app')
const require=createRequire(join(app,'server.mjs'))
const Zip=require('jszip')
const files=[]
const allowed=new Set()
function scan(dir,base=''){
 for(const item of readdirSync(dir,{withFileTypes:true})){
  const rel=base+item.name
  if(item.isFile()&&/\.(?:mjs|css|html|json|svg)$/.test(rel))allowed.add(rel)
  if(item.isDirectory()&&!base&&['lib','public'].includes(item.name))scan(join(dir,item.name),rel+'/')
 }
}
function write(file,buf){
 if(!/^[A-Za-z0-9._/-]+$/.test(file)||file.includes('..'))throw Error(file)
 mkdirSync(dirname(join(stage,file)),{recursive:true})
 writeFileSync(join(stage,file),buf);files.push(file)
}
function attach(src,dest){
 if(!existsSync(dest))symlinkSync(src,dest,'junction')
 if(realpathSync(dest)!==realpathSync(src))throw Error('unexpected path')
}
scan(app);scan(join(web,'site'))
for(const name of allowed){
 if(['edition.json','package-lock.json','lib/chatgpt.mjs','lib/claude.mjs','lib/personal.mjs','public/handset.mjs','public/ink-draw.mjs'].includes(name))continue
 const src=existsSync(join(web,'site',name))?join(web,'site',name):join(app,name)
 let data=readFileSync(src,'utf8')
 if(data.includes('\uFFFD'))throw Error(name)
 write(name,data)
}
write('edition.json',JSON.stringify({name:'江岸拾光',modules:[22,23,24,25],home:'home',port:31822,version:'1.5.13'}))
// 打包公开界面，不把书案、活动、运行状态或用户数据写入静态文件。
const compiler=createRequire(join(web,'pack','package.json'))('esbuild')
const asset=name=>readFileSync(join(stage,'public',name),'utf8')
const combineCss=text=>compiler.transformSync(text,{loader:'css',minify:true,charset:'utf8',target:'safari15'}).code
const styles={}
for(const name of ['calendar','check','event','press','atelier','tour'])styles['/'+name+'.css']=combineCss(asset(name+'.css'))
const prefix="@import url('/folio.css');\n@import url('/letterpress.css');\n"
const mainStyle=asset('site.css').replaceAll('\r\n','\n')
if(!mainStyle.startsWith(prefix))throw Error('核对首屏样式顺序')
write('public/reader.css',combineCss([asset('folio.css'),asset('letterpress.css'),mainStyle.slice(prefix.length)].join('\n')))
const packed=await compiler.build({
 absWorkingDir:stage,entryPoints:['public/app.mjs'],bundle:true,format:'esm',platform:'browser',charset:'utf8',
 target:['chrome100','safari15.4'],minify:true,legalComments:'inline',write:false,metafile:true,
 define:{__JIANGAN_STYLES__:JSON.stringify(styles)}
})
const entries=Object.keys(packed.metafile.inputs).filter(f=>f!=='<define:__JIANGAN_STYLES__>')
if(packed.outputFiles.length!==1||entries.some(f=>!/^public\/[a-z][a-z0-9-]*\.mjs$/.test(f)||!files.includes(f)))throw Error('检查打包输入')
if(!['event','check','press','tour','tickets','walk','walk-check'].every(f=>entries.includes('public/'+f+'.mjs')))throw Error('缺少入口')
write('public/reader.mjs',packed.outputFiles[0].contents)
for(const media of ['fonts','vendor','public/art','public/sound','public/samples'])attach(join(dist,media),join(stage,media))
attach(join(app,'node_modules'),join(cache,'node_modules'))
const python=process.env.JA_FONT_PYTHON||process.env.LOCALAPPDATA&&join(process.env.USERPROFILE,'.cache','codex-runtimes','codex-primary-runtime','dependencies','python','python.exe')||'python3'
execFileSync(python,[join(web,'font.py')],{stdio:'inherit',env:{...process.env,PYTHONUTF8:'1',PYTHONPATH:join(cache,'pydeps')}})
files.push('public/title.woff2','public/home-title.woff2')
// 仅为首页生成显示尺寸的预览。印刷、导出和馆藏原图不变。
const sharp=require('sharp')
for(const [name,source,width,quality] of [['icons','objects',512,86],['river','river',1440,83],['river-small','river',960,83]]){
 const src=join(dist,'public','art',source+'.png')
 write('public/home-'+name+'.webp',await sharp(src).resize({width,withoutEnlargement:true}).webp({quality,effort:5}).toBuffer())
}
write('public/font-license.txt',readFileSync(join(dist,'fonts','MaShanZheng-OFL.txt')))
for(const name of files.filter(x=>x.endsWith('.mjs')))execFileSync(process.execPath,['--check',name],{cwd:stage})
for(const name of files)if(!lstatSync(join(stage,name)).isFile())throw Error(name)
execFileSync('tar',['-cf',join(cache,'web-code.tar'),'-C',stage,...files])
console.log('web',files.length,'files, no replacement characters',createHash('sha256').update(readFileSync(join(cache,'web-code.tar'))).digest('hex'))
if(process.argv.includes('--bundle')){
 const zip=new Zip()
 const methods=[]
 const str={type:'string'},strings={type:'array',items:str},boolean={type:'boolean'}
 // 文字三项走 Claude Opus 5.5，档位写在白名单里，由连接器按此执行（D-032）。绘图和看图复核仍走 Codex。
 function addMethod(file,kind,pattern,name,properties,effort){
  const task=readFileSync(join(stage,'lib',file+'.mjs'),'utf8').match(pattern)?.[1]
  if(!task)throw Error('Missing method '+name)
  methods.push({kind,name,task,schema:properties?{type:'object',properties,required:Object.keys(properties),additionalProperties:false}:undefined,...effort?{effort}:{}})
 }
 addMethod('guide','text',/think\('(你是熟悉武汉江岸[^']+)'/,'讲解',{zh:str,en:str,ids:strings},'high')
 addMethod('activities','text',/think\('(你是武汉江岸[^']+)'/,'写邀请',{copy:str},'medium')
 addMethod('activities','text',/think\('(你在汉口江岸[^']+)'/,'策划',{directions:str,copy:str},'high')
 addMethod('model','art',/task:'(请直接调用[^']+)'/,'绘图')
 addMethod('model','vision',/task:'(你负责作品[^']+)'/,'看图复核',{seen:boolean,label:str,where:str,note:str})
 zip.file('allowed.json',JSON.stringify(methods))
 for(const name of ['chatgpt.mjs','claude.mjs','image-uri.mjs'])zip.file(name,readFileSync(join(app,'lib',name)))
 // 官方 SDK 及其运行依赖只带可执行文件、package.json 和许可，不带类型声明、源码映射或任何密钥。
 const sdk=['@anthropic-ai/sdk','@opentelemetry/api','standardwebhooks','@stablelib/base64','fast-sha256']
 const lock=JSON.parse(readFileSync(join(app,'package-lock.json'),'utf8')).packages
 for(const pkg of sdk){
  const info=lock['node_modules/'+pkg]
  if(!info?.resolved?.startsWith('https://registry.npmjs.org/'))throw Error('SDK source '+pkg)
  const root=join(app,'node_modules',pkg)
  for(const item of readdirSync(root,{recursive:true,withFileTypes:true})){
   if(!item.isFile())continue
   const rel=relative(root,join(item.parentPath,item.name)).split(sep).join('/')
   if(/(^|\/)(src|node_modules)\//.test(rel)||/\.(?:map|d\.ts|d\.mts|d\.cts|ts|md)$/i.test(rel)&&!/^license/i.test(item.name))continue
   if(!/\.(?:mjs|cjs|js|json)$/i.test(rel)&&!/^licen[sc]e/i.test(item.name))continue
   if(/(^|\/)\.env|\.(?:pem|key|npmrc)$/i.test(rel))throw Error('not release material '+rel)
   zip.file('node_modules/'+pkg+'/'+rel,readFileSync(join(root,rel)))
  }
 }
 for(const name of ['link.mjs','连接.cmd','使用说明.txt'])zip.file(name,readFileSync(join(web,'connector',name),'utf8').replace(/\r?\n/g,'\r\n'))
 zip.file('node.exe',readFileSync(join(dist,'runtime','node.exe')))
 zip.file('node-LICENSE.txt',readFileSync(join(dist,'licenses','node-LICENSE.txt')))
 const out=await zip.generateAsync({type:'nodebuffer',compression:'DEFLATE',compressionOptions:{level:6}})
 writeFileSync(join(cache,'jiangan-connect.zip'),out)
 console.log('connector',out.length,createHash('sha256').update(out).digest('hex'))
}
