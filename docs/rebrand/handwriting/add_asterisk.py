# Adds an asterisk to Amy Hand after build.py (Amy, 2026-12-07): her own hyphen
# stroke three times, turned 8/68/128 degrees, 290 units across, raised.
# Usage: python -I add_asterisk.py AmyHand.woff2 out.woff2
import sys, math
from fontTools.ttLib import TTFont
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.t2CharStringPen import T2CharStringPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.boundsPen import BoundsPen
src=sys.argv[1]; out=sys.argv[2]
f=TTFont(src); gs=f.getGlyphSet(); order=f.getGlyphOrder()
hm=f['hmtx'].metrics; cmap=dict(f.getBestCmap())
cs={}; adv={}
for n in order:
    p=T2CharStringPen(hm[n][0],gs); gs[n].draw(p); cs[n]=p.getCharString(); adv[n]=hm[n][0]
# asterisk: her own hyphen stroke, three times, turned 0/60/120 degrees
bp=BoundsPen(gs); gs['hyphen'].draw(bp); x0,y0,x1,y1=bp.bounds
cx,cy=(x0+x1)/2,(y0+y1)/2; L=x1-x0
size=290; k=size/L          # arm span in units
CX,CY=60+size/2, 520        # centred a little above the x-height middle, like a raised *
p=T2CharStringPen(0,gs)
for deg in (0,60,120):
    a=math.radians(deg+8)   # a touch off-level, hand-placed
    c,s=math.cos(a)*k,math.sin(a)*k
    t=(c,s,-s*1.0,c*1.0,0,0)
    # translate hyphen centre to origin, rotate+scale, move to (CX,CY)
    t=(c,s,-s,c,CX-(c*cx-s*cy),CY-(s*cx+c*cy))
    gs['hyphen'].draw(TransformPen(p,t))
n='asterisk'; order.append(n); cs[n]=p.getCharString(); adv[n]=int(size+120); cmap[ord('*')]=n
fb=FontBuilder(1000,isTTF=False)
fb.setupGlyphOrder(order); fb.setupCharacterMap(cmap)
fb.setupCFF('AmyHand-Regular',{'FullName':'Amy Hand'},cs,{})
fb.setupHorizontalMetrics({g:(adv[g],0) for g in order})
g2=fb.font.getGlyphSet()
for g in order:
    b=BoundsPen(g2); g2[g].draw(b); fb.font['hmtx'][g]=(adv[g], int(b.bounds[0]) if b.bounds else 0)
fb.setupHorizontalHeader(ascent=850,descent=-250)
fb.setupNameTable({'familyName':'Amy Hand','styleName':'Regular'})
fb.setupOS2(sTypoAscender=850,sTypoDescender=-250,usWinAscent=900,usWinDescent=300,sxHeight=500,sCapHeight=720)
fb.setupPost(); fb.font.recalcBBoxes=True
fb.font.flavor='woff2'; fb.save(out)
print('ok',len(order),'hyphen len',L)
