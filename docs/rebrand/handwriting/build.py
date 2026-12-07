import sys, numpy as np, potrace
from PIL import Image
from scipy import ndimage as ndi
from skimage import measure, morphology
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.t2CharStringPen import T2CharStringPen
from fontTools.pens.transformPen import TransformPen
STROKE=float(sys.argv[1]) if len(sys.argv)>1 else 28   # stroke width in font units
OUT=sys.argv[2] if len(sys.argv)>2 else 'amy-hand'
im=np.array(Image.open('alpha.png').convert('L')).astype(float)
X0,Y0=270,130; c=im[Y0:400,X0:650]; m=c<200
lab=measure.label(morphology.dilation(m,morphology.disk(1)))
comps=[]
for r in measure.regionprops(lab):
    y0,x0,y1,x1=r.bbox; comps.append(dict(x0=x0+X0,y0=y0+Y0,x1=x1+X0,y1=y1+Y0,lab=r.label))
def row(cp):
    t=cp['y0']
    for i,th in enumerate([175,219,253,310,355,999]):
        if t<th: return i
rows=[[] for _ in range(6)]
for cp in comps: rows[row(cp)].append(cp)
names=[list('abcdef')+['exclam','question','smile'],
       list('ghijklm')+['hyphen','semicolon','equal'],
       list('nopqrs')+['backslash','slash'],
       list('tuvwxyz')+['quotedblleft','quotedblright'],
       list('123456'), list('7890')]
glyphs={}
for ri,rc in enumerate(rows):
    rc.sort(key=lambda d:d['x0']); groups=[]
    for cp in rc:
        if groups and cp['x0']<=max(g['x1'] for g in groups[-1])+(3 if ri==3 else 0): groups[-1].append(cp)
        else: groups.append([cp])
    assert len(groups)==len(names[ri]),(ri,len(groups))
    for n,g in zip(names[ri],groups): glyphs[n]=dict(comps=g,row=ri)
# baselines per row from non-descending glyphs
base_ref=[list('acenu'),list('hiklm'),list('nors'),list('tuvwxz'),list('123456'),list('7890')]
def bot(n): return max(cp['y1'] for cp in glyphs[n]['comps'])
baselines=[np.median([bot(n) for n in b]) for b in base_ref]
xh=np.median([bot(n)-min(cp['y0'] for cp in glyphs[n]['comps']) for n in 'acenouvwxz'])
S=500/xh  # units per source px
U=12
print('xheight px',xh,'S',S)
def render(compsel,k=1.0):
    xs0=min(c['x0'] for c in compsel)-3; ys0=min(c['y0'] for c in compsel)-3
    xs1=max(c['x1'] for c in compsel)+3; ys1=max(c['y1'] for c in compsel)+3
    mask=np.zeros((ys1-ys0,xs1-xs0),bool)
    for cp in compsel:
        sub=lab[ys0-Y0:ys1-Y0, xs0-X0:xs1-X0]==cp['lab']
        mask|=sub
    g=c[ys0-Y0:ys1-Y0, xs0-X0:xs1-X0]
    ink=np.where(morphology.dilation(mask,morphology.disk(1)),255-g,0)
    big=np.array(Image.fromarray(ink.astype(np.uint8)).resize((ink.shape[1]*U,ink.shape[0]*U),Image.BICUBIC)).astype(float)
    big=ndi.gaussian_filter(big,U*0.35)
    sk=morphology.skeletonize(big>big.max()*0.45)
    rad=STROKE/(S*k)*U/2
    dist=ndi.distance_transform_edt(~sk)
    soft=np.clip(rad+0.5-dist,0,1)
    soft=ndi.gaussian_filter(soft,U*0.12)
    bm=soft>0.5
    path=potrace.Bitmap(~bm).trace(turdsize=4,alphamax=1.0,opticurve=True,opttolerance=0.2)
    return path,xs0,ys0,xs1
LSB=42
fb=FontBuilder(1000,isTTF=False)
order=['.notdef','space']; cs={}; adv={}
def draw(n,parts):  # parts: list of (path,xs0,ys0,ox_units,base_px)
    pen=T2CharStringPen(0,None)
    for path,xs0,ys0,ox,base in parts:
        for curve in path:
            def P(p): return (ox+(xs0+p.x/U)*S, (base-(ys0+p.y/U))*S)
            pen.moveTo(P(curve.start_point))
            for seg in curve.segments:
                if seg.is_corner: pen.lineTo(P(seg.c)); pen.lineTo(P(seg.end_point))
                else: pen.curveTo(P(seg.c1),P(seg.c2),P(seg.end_point))
            pen.closePath()
    return pen
CLS={}
for ch in 'acemnorsuvwxz': CLS[ch]=(500,0)
for ch in 'bdfhkl': CLS[ch]=(760,0)
CLS['t']=(640,0); CLS['i']=(500,0)
for ch in 'gpqy': CLS[ch]=(500,-250)
CLS['j']=(500,-250)
for ch in '0123456789': CLS[ch]=(660,0)
def build(n, compsel, row, yshift=0, minx=None, w=None):
    if n in CLS:
        top_t,bot_t=CLS[n]
        main=max(compsel,key=lambda c:(c['x1']-c['x0'])*(c['y1']-c['y0']))
        T,B=main['y0']+0.5,main['y1']-0.5
        if bot_t==0 and n not in 'gjpqy': pass
        k=(top_t-bot_t)/((B-T)*S)
        path,xs0,ys0,xs1=render(compsel,k)
        left=min(c['x0'] for c in compsel); right=max(c['x1'] for c in compsel)
        pen=T2CharStringPen(0,None)
        def P(p):
            X=xs0+p.x/U; Y=ys0+p.y/U
            return (LSB+(X-left)*S*k, bot_t+(B-Y)*S*k)
        for curve in path:
            pen.moveTo(P(curve.start_point))
            for seg in curve.segments:
                if seg.is_corner: pen.lineTo(P(seg.c)); pen.lineTo(P(seg.end_point))
                else: pen.curveTo(P(seg.c1),P(seg.c2),P(seg.end_point))
            pen.closePath()
        a=int(round(LSB*2+(right-left)*S*k)); adv[n]=a; pen._width=a; cs[n]=pen.getCharString(); order.append(n); return
    path,xs0,ys0,xs1=render(compsel)
    left=min(c['x0'] for c in compsel) if minx is None else minx
    right=max(c['x1'] for c in compsel)
    ox=LSB-left*S
    pen=draw(n,[(path,xs0,ys0,ox,baselines[row]+yshift)])
    a=int(round(LSB*2+(right-left)*S)); adv[n]=a; pen._width=a; cs[n]=pen.getCharString(); order.append(n)
for n,g in glyphs.items(): build(n,g['comps'],g['row'])
G=glyphs
# derived from her own strokes
q=sorted(G['quotedblright']['comps'],key=lambda d:d['x0'])
build('quoteright',[q[1]],3); 
sc=sorted(G['semicolon']['comps'],key=lambda d:d['y0'])
ex=sorted(G['exclam']['comps'],key=lambda d:d['y0'])
build('period',[ex[1]],0)
build('comma',[sc[1]],1)
# colon: semicolon's top dot twice
dot=[sc[0]]; path,xs0,ys0,xs1=render(dot); left=sc[0]['x0']; ox=LSB-left*S
b=baselines[1]; topoff=b-sc[0]['y1']
pen=draw('colon',[(path,xs0,ys0,ox,b),(path,xs0,ys0,ox,b-topoff+ (sc[0]['y1']-sc[0]['y0']) - 0)])
adv['colon']=int(LSB*2+(sc[0]['x1']-left)*S); pen._width=adv['colon']; cs['colon']=pen.getCharString(); order.append('colon')
emp=T2CharStringPen(260,None); cs['space']=emp.getCharString(); adv['space']=260
cs['.notdef']=T2CharStringPen(500,None).getCharString(); adv['.notdef']=500
cmap={32:'space'}
for n in order:
    if len(n)==1:
        cmap[ord(n)]=n
        if n.isalpha(): cmap[ord(n.upper())]=n
uni={'exclam':'!','question':'?','hyphen':'-','semicolon':';','equal':'=','backslash':chr(92),'slash':'/',
 'quotedblleft':'\u201c','quotedblright':'\u201d','quoteright':'\u2019','period':'.','comma':',','colon':':'}
for n,ch in uni.items(): cmap[ord(ch)]=n
cmap[ord('"')]='quotedblright'; cmap[ord("'")]='quoteright'; cmap[0x2018]='quoteright'; cmap[0x2010]='hyphen'; cmap[0x2013]='hyphen'
fb.setupGlyphOrder(order); fb.setupCharacterMap(cmap)
fb.setupCFF('AmyHand-Regular',{'FullName':'Amy Hand'},cs,{})
fb.setupHorizontalMetrics({n:(adv[n],0) for n in order})
from fontTools.pens.boundsPen import BoundsPen
gs=fb.font.getGlyphSet()
for n in order:
    bp=BoundsPen(gs); gs[n].draw(bp)
    fb.font['hmtx'][n]=(adv[n], int(bp.bounds[0]) if bp.bounds else 0)
fb.setupHorizontalHeader(ascent=850,descent=-250)
fb.setupNameTable({'familyName':'Amy Hand','styleName':'Regular'})
fb.setupOS2(sTypoAscender=850,sTypoDescender=-250,usWinAscent=900,usWinDescent=300,sxHeight=500,sCapHeight=720)
fb.setupPost()
fb.font.recalcBBoxes=True
fb.save(OUT+'.otf')
fb.font.flavor='woff2'; fb.save(OUT+'.woff2')
print('glyphs',len(order))
