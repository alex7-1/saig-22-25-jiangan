export function dataUrl(b){
 const kind=b[0]===137?'png':b[0]===255?'jpeg':'webp'
 return 'data:image/'+kind+';base64,'+b.toString('base64')
}
