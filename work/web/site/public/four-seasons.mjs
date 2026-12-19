export const seasons=[
 ['春燕','仲春细雨初歇，嫩柳新生，燕子掠过，白玉兰舒展，红印与一抹青黛相映。'],
 ['夏荷','初夏的江风，碧荷与浅桃色花瓣，明亮天光散落在水纹上，远处的树影十分清透。'],
 ['秋叶','秋日斜阳，微风里金黄的梧桐、暗红果实与银杏叶，纸上呈现疏淡清朗的光。'],
 ['冬梅','冬日江城，细雪初霁，疏枝红梅和留白的雪，冷暖色相衬，有淡远层次。']
]
export const validPick=(plate,season)=>Number.isInteger(plate)&&plate>=0&&plate<36&&Number.isInteger(season)&&season>=0&&season<seasons.length
export function plateData({albums,available,keyFor},plate,season){
 if(!validPick(plate,season))throw Error('请选择画笺和时景。')
 const series=available[Math.floor(plate/3)],a=albums[series],style=plate%3
 const [name,,line,motif]=a[3+style]
 return {series,style,scene:a[0],name,motif,line,key:keyFor(series,style),season:seasons[season][0]}
}
