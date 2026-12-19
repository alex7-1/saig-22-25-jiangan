// 画笺套印。用自制画册、时令花枝和江水纹排出一张新稿，保留原画，单独记录套印来源。
import sharp from 'sharp'
import {createHash} from 'node:crypto'
import {builtin,box,picture,seal,render,insertArt} from './render.mjs'
import {pick} from '../public/prints.mjs'
const repeat=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('')
const move=(x,y,s,a,b)=>'<g transform="translate('+x+' '+y+') rotate('+a+') scale('+s+')">'+b+'</g>'
const path=(d,c,w=.28,fill='none')=>'<path d="'+d+'" stroke="'+c+'" stroke-width="'+w+'" stroke-linecap="round" fill="'+fill+'"/>'
const dot=(x,y,r,c)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+c+'"/>'
const papers=[
 ['#f9ead2','#aa4937','#263d36','#be8f48','#ebc0a9'],
 ['#f8f2de','#326561','#164b49','#af813f','#b4cbb7'],
 ['#f9edd8','#9b632d','#355745','#b3884c','#dbc08f']
]
function motif(season,random){
 const vein='#684633',gold='#ba873e',ink='#294a3b'
 const bud=winter=>repeat(5,i=>move(0,0,.81+.32*random(),72*i,
    path('M0 .2C-2 -1 -2.7 -3.2 -.8 -3.8Q0 -3 1 -3.86C2.5 -3 1.9 -1 0 .2Z',winter?'#912d21':'#af6451',.08,winter?['#a03127','#b64432','#da6a44'][i%3]:['#fff8ed','#f5d6bf','#fff2df'][i%3])))+
    dot(0,0,.92,'#ae552a')+repeat(9,i=>move(0,0,1,40*i,path('M0 0L0 -1.32','#d7a24a',.083)+dot(0,-1.34,.2,'#fbd575')))
 const leaf=color=>path('M0 0Q-3.1 -3 .8 -8Q3.4 -3.8 0 0Z',color,.08,color)+path('M0 0Q-.4 -3 .55 -6.6','#f3d9a1',.13)
 const branch=path('M-3 -7Q13 -.5 16 6Q23 8 26 13L35 17L25 14Q23 10 15 7Q11 2 -3 -3Z',vein,.1,vein)+
  path('M11 3L17 2Q21 2 24 -1M17 7Q16 10 22 17M25 14L30 10L32 5M7 1L4 13',vein,.48)+
  path('M11 3L17 6M2 -1L8 1.1M19 8L23 10.3','#b89c64',.36)
 if(season===0||season===3)return branch+
   (season===3?path('M-.5 -4Q10 -.8 15 5M15.5 5Q21 6 25 12','#fffcf5',.97):'')+
   [[5,5],[17,2],[22,14],[30.4,8.7],[13,5.4],[32.5,16.3]].map(([x,y],i)=>move(x,y,.58+random()*.62,random()*100,
    (season===0?move(0,0,1.2,i%2?70:-77,leaf(i%2?ink:'#638061')):'')+bud(season===3))).join('')
 if(season===1)return repeat(4,i=>move(1+i*6,2+i*2,.68+i*.105,20+random()*34,
   path('M0 0Q1 8 3 19',ink,.25)+path('M0 0Q-6 -5 -8 2Q-8 9 -3 11Q-1 16 4 14Q10 10 7 3Q6 -4 0 0Z',ink,.1,i%2?'#426e58':'#264f45')+
   repeat(10,k=>move(0,5,1,k*36,path('M0 0L0 5.3','#d5ca87',.12)))+dot(0,5,.65,'#deda9a')+dot(3,7,.55,'#efedce')))+
   move(23,16,1,49,repeat(7,i=>move(0,0,.9+random()*.34,i*22-66,path('M0 0Q-3.2 -1 0 -7.5Q3 -3 0 0Z','#b2553d',.13,i%2?'#e98c74':'#ffcead')))+dot(0,0,.8,gold))
 const fan=path('M0 0C-2 -2 -5 -4 -6 -6Q-5 -7 -4 -6.8Q-4 -8 -2.5 -7.4Q-2.5 -8.7 -1.3 -8Q-.4 -9 0 -5Q.5 -9 1.7 -8Q3 -8 3 -7.5Q4 -8 4 -7Q5 -7 6 -5.8C3 -2 1 -2 0 0Z',gold,.12,'#e4aa46')+
  repeat(10,i=>move(0,0,.94,i*7-32,path('M0 0L0 -7.7','#ac6b25',.1)))+path('M0 0L-.4 3',vein,.2)
 return branch+[[7,4],[12,3],[16,8],[22,15],[24,1],[29,11],[32,16]].map(([x,y],i)=>move(x,y,.55+random()*.62,random()*180+48,i%3?fan:leaf(i%2?'#a23d26':'#82622c'))).join('')
}
export async function overprint({plate,season,id}){
 const p=pick(plate,season),[paper,dye,ink,gold,tint]=papers[p.style]
 let seed=createHash('sha256').update(id).digest().readUInt32LE(0)
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 const mirror=rand()<.5
 const scenery=await insertArt(builtin(p.key),1100)
 const weight=34.7+rand()*2.2
 const frame=box(0,0,100,100,paper)+box(2.6,2.6,94.8,94.8,'none',dye,.29)+box(3.55,3.55,92.9,92.9,'none',gold,.13)
 const round=p.style===1
 const outline=(k,c,w)=>round?'<circle cx="50" cy="50" r="'+(weight+k)+'" fill="none" stroke="'+c+'" stroke-width="'+w+'"/>':box(50-weight-k,50-weight-k,(weight+k)*2,(weight+k)*2,'none',c,w,.35)
 const dust=repeat(900,()=>dot(100*rand(),100*rand(),rand()*.16,tint))
 const original=picture(scenery,50-weight,50-weight,weight*2)
 const medal=(round?'<defs><clipPath id="fan"><circle cx="50" cy="50" r="'+weight+'"/></clipPath></defs><g clip-path="url(#fan)">'+original+'</g>':original)+outline(.37,dye,.28)+outline(1.05,gold,.12)
 const waves=repeat(5,j=>repeat(5,i=>move(55+i*10+(j%2?5:0),91+j*2,.84,0,repeat(4,k=>path('M-'+(k+1.6)+' 0a'+(k+1.6)+' '+(k+1.6)+' 0 0 1 '+(k+1.6)*2+' 0',i%2?gold:ink,.13,paper)))))
 const floret=motif(season,rand)
 const silks='<g transform="'+(mirror?'translate(100 0) scale(-1 1)':'translate(0 0)')+'">'+
  move(3,3,.94+rand()*.23,-1+rand()*6,floret)+
  '<g opacity=".8">'+waves+'</g>'+
  repeat(14,()=>dot(11+rand()*24,4+rand()*9,rand()*.38,gold))+'</g>'
 const sign=seal(p.season,mirror?89:5.7,81.2,5.3,'#a23827','#fff5dc')
 const art=frame+dust+medal+'<defs><clipPath id="paper"><rect x="3.6" y="3.6" width="92.8" height="92.8"/></clipPath></defs><g clip-path="url(#paper)">'+silks+'</g>'+sign
 return sharp(render(art,100,100,0,1440)).jpeg({quality:96,chromaSubsampling:'4:4:4'}).toBuffer()
}
