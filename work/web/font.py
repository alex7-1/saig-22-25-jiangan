"""Produce a fast first-paint font from the licensed typeface without editing the original."""
from pathlib import Path
from fontTools import subset
from fontTools.ttLib import TTFont
import re
root=Path(__file__).resolve().parents[1]
src=root/'cache'/'release'/'江岸拾光'/'app'/'fonts'/'MaShanZheng-Regular.ttf'
dest=root/'cache'/'web-app'/'public'/'title.woff2'
text="江岸拾光走读老汉口武汉壹贰叁古德寺历史建筑旧址故事周末文创亲子课堂线下做一枚冰箱贴红砖拱窗明信片来信秋日活动巷子里手作窗影梧桐渡船江水写给一场初春汉口风物录建筑读书会图案设计看图识别选择或拖入图片把图片拖到这里把作品放在这里检测生成标识及素材来源"
for p in ['albums.mjs','state.mjs','collections.mjs','shared.mjs']:
 text+=(root/'app'/'public'/p).read_text(encoding='utf-8')
for p in ['app.mjs','guest.mjs','event.mjs','check.mjs','journey.mjs']:
 for line in (root/'web'/'site'/'public'/p).read_text(encoding='utf-8').splitlines():
  if any(k in line for k in ['<h1','<h2','const examples','<strong>江岸','走读','示例']):text+=line
chars=set(re.findall(r'[\u3400-\u9fff，。！？、· ：—]',text))|set(chr(i) for i in range(32,127))
font=TTFont(src,recalcTimestamp=False)
opts=subset.Options()
opts.name_IDs=[0,1,2,3,4,5,6,7,8,9,10,11,12,13,14]
opts.name_languages=['*']
opts.recalc_timestamp=False
small=subset.Subsetter(options=opts)
small.populate(text=''.join(sorted(chars)))
small.subset(font)
font.flavor='woff2'
font.save(dest)
check=TTFont(dest)
assert all(ord(c) in check.getBestCmap() for c in '江岸拾光走读老汉口朱窗归燕一渡江月茶香入笺')
print('licensed title subset',len(check.getBestCmap()),dest.stat().st_size)

# 仅分出首页字形。个性化题名和其他页面继续使用原有字库。
front=TTFont(dest,recalcTimestamp=False)
cover=set('江岸拾光走读老汉口朱窗归燕一渡月茶香入笺')|set(chr(i) for i in range(32,127))
piece=subset.Subsetter(options=opts)
piece.populate(text=''.join(sorted(cover)))
piece.subset(front)
target=dest.with_name('home-title.woff2')
front.save(target)
seen=TTFont(target).getBestCmap()
assert all(ord(c) in seen for c in cover if ord(c) in check.getBestCmap())
print('front title',len(seen),target.stat().st_size)
