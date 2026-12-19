import {AsyncLocalStorage} from 'node:async_hooks'
export const scope=new AsyncLocalStorage()
export const owner=()=>scope.getStore()?.owner
export const device=()=>scope.getStore()?.device
export const production=process.env.NODE_ENV==='production'
export const origin=production?'https://jiangan.jidingding.cn':'http://127.0.0.1:'+Number(process.env.JIANGAN_PORT||31822)
export const cookie=(q,key)=>q.headers.cookie?.split(/;\s*/).find(x=>x.startsWith(key+'='))?.slice(key.length+1)
export function fail(message,http=400,reason=''){throw Object.assign(new Error(message),{http,reason})}
