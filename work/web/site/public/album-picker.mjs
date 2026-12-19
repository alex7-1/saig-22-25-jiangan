import {albums,available,seriesOf,automatic,imageOf,selectedName,tones} from './collections.mjs'
import {h,I,modal,close,$$} from './shared.mjs'
import {t,placeTitle,pattern} from './language.mjs'
import {S} from './state.mjs'
export function pickAlbum(c,select,single=false){
 const current=seriesOf(c),auto=automatic(c)
 const ordered=[...new Set([auto,current,...available])]
 const rows=ordered.map(k=>{
   const a=albums[k],active=k===current
   const plates=[0,1,2].map(i=>{
    const f={series:k,style:i}
    const inside=`<img loading="lazy" src="${imageOf(f)}" alt=""><b>${h(S.en?pattern(f):selectedName(f))}</b>`
    return single?`<button data-plate="${i}" data-album="${k}">${inside}</button>`:`<span>${inside}</span>`
   }).join('')
   const tag=single?'section':'button'
   return `<${tag} class="oneAlbum" ${!single?'data-album="'+k+'"':''} ${active?'data-now="1"':''}><span class="albumLabel"><strong>${h(placeTitle(a[0]))}</strong>${k===auto?'<em>'+t('主题推荐','Suggested')+'</em>':''}${active?I('Check',18):''}</span><span class="albumTiles">${plates}</span></${tag}>`
 }).join('')
 const d=modal(single?t('选一幅画','Pick a design'):t('选一组画','Pick an album'),`<div class="selectAlbum">${rows}</div>`,'wide-dialog')
 $$('[data-album]',d).forEach(b=>b.onclick=()=>{
  const {album,plate}=b.dataset
  close()
  select(album,plate==null?c.style:+plate)
 })
}
