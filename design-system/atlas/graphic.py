"""Drawing and print techniques for the eleven graphic plates.

Each technique takes the assembled colour separations as an underdrawing.
Distances below refer to a 1080 x 1920 plate.
"""
import math
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont


def _sat(v):
    return np.clip(v, 0, 1)


def _tones(values, colors):
    stops = np.array([list(bytes.fromhex(c)) for c in colors], np.float32)
    t = _sat(values)*(len(stops)-1)
    lo = np.minimum(t.astype(np.int32),len(stops)-2)
    return stops[lo] + (stops[lo+1]-stops[lo])*(t-lo)[...,None]


def _gray(image):
    return np.asarray(image,dtype=np.float32)/255


def _byte(array):
    return Image.fromarray(np.uint8(np.clip(array,0,255)))


def _fog(values, radius):
    return _gray(_byte(values*255).filter(ImageFilter.GaussianBlur(radius)))


def _inkline(mask):
    """Trace the components with one pen. Join the nearest loose ends."""
    im = _byte(mask*255).resize((324,576),Image.Resampling.BOX)
    on = np.asarray(im)>84
    h,w=on.shape
    remaining={tuple(pt) for pt in np.argwhere(on).tolist()}
    ink = Image.new('L',(1080,1920))
    draw = ImageDraw.Draw(ink)
    pos = (h-1,0)
    while remaining:
        y0,x0=pos
        nxt = min(remaining,key=lambda q: (q[0]-y0)**2 + (q[1]-x0)**2)
        def xy(p):
            return ((p[1]+.5)*1080/w,(p[0]+.5)*1920/h)
        draw.line((xy(pos),xy(nxt)),74,1)
        stack=[nxt]
        path=[xy(nxt)]
        remaining.remove(nxt)
        while stack:
            y,x = stack[-1]
            for p in ((y,x+1),(y+1,x),(y,x-1),(y-1,x),(y+1,x+1),
                      (y+1,x-1),(y-1,x-1),(y-1,x+1)):
                if p in remaining:
                    remaining.remove(p)
                    stack.append(p)
                    path.append(xy(p))
                    break
            else:
                stack.pop()
                if stack:
                    path.append(xy(stack[-1]))
        pos=nxt
        draw.line(path,255,2,joint='curve')
    return _gray(ink)


def graphic(i,im):
    if i not in (11,16,20,28,33,44,47,52,53,55,59):
        return im.convert('RGB')
    w,h=im.size
    rng=np.random.default_rng(i*317)
    y,x=np.ogrid[:h,:w]
    x=x.astype(np.float32)
    y=y.astype(np.float32)
    def noise(q):
        return _gray(_byte(rng.uniform(0,255,(h//q,w//q))).resize((w,h),Image.Resampling.BICUBIC))-.5
    grain=rng.standard_normal((h,w),dtype=np.float32)
    paper=noise(65)
    fine=noise(6)
    r,g,b=np.asarray(im.convert('RGB'),np.float32).transpose(2,0,1)/255
    l=.285*r+.56*g+.155*b
    blue=_sat((b-r-.135)*3.2)*_sat((b-.29)*4)
    soft=_fog(l,2)
    clarity=l-soft
    ed=np.zeros_like(l)
    for channel in [r,g,b]:
        yy,xx=np.gradient(_fog(channel,.85))
        ed=np.maximum(ed,np.hypot(xx,yy))
    # Fine and broad ridges give separate passes for the nib and the shadow.
    key=_sat((ed-.023)*6)
    mid=_sat((ed-.02)*8+abs(clarity)*1.3)
    broad=_fog(mid,3)
    wash=_sat(l*1.14-.025+clarity*.38)
    if i in (16,20,28,44,53):
        # A fine pen rather than two luminous borders around small glyphs.
        neutral=(r>.79)&(g>.79)&(b>.7)&(abs(b-r)<.115)
        reserve=_sat((_fog(neutral,4)-.14)*3.1)
        reserve*=((x>w*.36)&(y>h*.31))
        key*=1-reserve*.91
        mid*=1-reserve*.92
        broad*=1-reserve*.93
        wash+=reserve*(1-wash)*l

    if i==11:
        # Wet coat, sun exposure and white contact shapes.
        mix=_sat(.018+.93*wash+.16*key+.10*paper+.022*grain)
        plate=_tones(mix,['061638','072b66','07519b','287dc1','a3d8e6','f0f3db'])
        margin=np.minimum(np.minimum(x,w-x),np.minimum(y,h-y))
        dry=_sat((21+paper*20+fine*10+grain*3-margin)/4)
        plate+=(np.array([236,231,207],np.float32)-plate)*dry[...,None]
        # Hand-laid fern, built up from symmetrically paired leaflets.
        out=_byte(plate).convert('RGBA')
        foil=Image.new('RGBA',(w,h))
        dr=ImageDraw.Draw(foil)
        for side in (-1,1):
            pos=(w-31, h-33) if side==1 else (30,32)
            def branch(t):
                return (pos[0]-side*(83*t+24*math.sin(4*t)),pos[1]-side*410*t)
            dr.line([branch(t/100) for t in range(101)],(219,232,206,184),3)
            for k in range(1,27):
                t=k/28
                a,c=branch(t)
                for j in [-1,1]:
                    dist=(12+48*math.sin(math.pi*t))*rng.uniform(.8,1.15)
                    dr.polygon([(a,c),(a+j*dist*.48,c-side*6),
                                (a+j*dist,c-side*32),(a+j*dist*.44,c-side*18)],
                               (219,232,206,int(rng.integers(118,210))))
        return Image.alpha_composite(out,foil).convert('RGB')

    if i==16:
        dust=_sat(.82+grain*.29+fine*.45)
        rubbing=noise(18)+.22*np.sin(.07*y+paper)
        strokes=.47+.37*np.sin(x*.48+y*.63+fine+paper)
        ink=_sat(.04+.33*wash+key*.94+broad*.48+strokes*.21*wash)*dust
        plate=_tones(ink,['0c292a','28514b','6d9187','d3d9b8','fcf7e3'])
        plate+=(grain*4+10*rubbing)[...,None]
        plate+=blue[...,None]*np.array([-18,12,63])
        plate+=(key*_sat((r-b)*4))[...,None]*np.array([43,11,-74])

    if i==20:
        pen=_inkline(_sat(mid*1.1))
        glow=_fog(pen,6)
        plate=_tones(.58*wash+.35*glow,['071121','102538','204360','446278'])
        plate+=blue[...,None]*np.array([0,24,64])
        plate+=(np.array([253,239,206],np.float32)-plate)*pen[...,None]*.83
        plate+=glow[...,None]*np.array([50,55,65])
        plate+=(reserve*wash)[...,None]*np.array([109,106,94])
        out=_byte(plate)
        curve=[(int(w*t/260),int(1776-71*math.sin(t/40)-19*math.sin(t/11))) for t in range(261)]
        ImageDraw.Draw(out).line(curve, '#ff9e44',5,joint='curve')
        return out

    if i==28:
        # Chisel pits with a light-facing bevel, retained ochre in grooves.
        pit=_sat(.3*wash+.72*mid+.38*broad+.32*fine+.068*grain)
        pit-=.065*_sat((630-y)/140)
        rim=np.roll(pit,2,axis=0)-np.roll(pit,-2,axis=0)
        plate=_tones(.82*pit+.19*wash+.12*paper,['241612','553026','8d5034','d59958','ffd996'])
        plate+=(grain*7+rim*36)[...,None]

    if i in (33,52,59):
        # Directional strokes bend over the local values. Graphite is built
        # up in crossing passes, ballpoint draws tight overlapping loops.
        tone=_sat(1-wash)
        wobble=3*paper+fine+.07*grain
        if i==59:
            a=.68*x+.79*y+2.7*np.sin(.13*x-.11*y)+wobble
            b0=.72*x-.44*y+1.6*np.cos(.17*x+.15*y)+wobble
        elif i==33:
            a=.79*x-.57*y+.4*wobble
            b0=.41*x+.81*y+wobble*.64
        else:
            a=.68*x+.89*y+wobble
            b0=1.15*x-.66*y+2*wobble
        h1=_sat((np.sin(a)-.86+tone*1.41)*3)
        h2=_sat((np.sin(b0)-1.54+tone*1.45)*2)
        material=tone*(.43+.03*grain)+h1*.30+h2*.23+mid*.64+broad*.11
        if i==33:
            plate=_tones(material,['edd5a5','d4aa71','a56641','754129','3c231c'])
            plate+=(grain*5+paper*18+fine*10)[...,None]
            plate+=blue[...,None]*np.array([-27,-6,16])
        elif i==52:
            plate=_tones(material+grain*.044,['f6f2e6','c8c4ba','8b8886','555457','1d1b20'])
            plate+=(grain*5+paper*8)[...,None]
            plate+=blue[...,None]*np.array([-14,-6,18])
        else:
            plate=_tones(material,['fbf5de','c0cad6','6776af','233f9c','101e5c'])
            plate+=(grain*4)[...,None]
            plate+=(np.mod(y,45)<1)[...,None]*np.array([-22,-14,-4])

    if i==44:
        grid=.047*((x%36<1)|(y%36<1))+.042*((x%180<1)|(y%180<1))
        ink=.32*wash+.92*key+.16*broad+grid+.01*grain
        plate=_tones(ink,['061f48','0d4383','136da1','76c4dc','e3f8f2'])

    if i==47:
        # Illustrative temperature field only. Keep the tyres and cold
        # surfaces dark. Flesh and lit areas are warmer than neutral glass.
        warm=_sat((r-b-.02)*2.4)*_sat((r-.21)*2.4)
        heat=.08+.56*wash+warm*.39+.12*mid+.04*paper-.11*blue
        heat=.72*heat+.28*_fog(heat,5)+grain*.009
        colors=['080b23','231356','392291','76228b','ba264e','ed4e29','ff9c22','ffe353','fffed1']
        plate=_tones(heat,colors)
        plate[104:392,w-57:w-40]=_tones(np.linspace(1,0,288).reshape((-1,1)),colors)
        plate[104:392:36,w-66:w-60]=240

    if i==53:
        density=.09+wash*.27+key*.7+broad*.26
        for step in (6,13):
            density+=np.roll(key,(step,-step),axis=(0,1))*.077
        plate=_tones(density+grain*.009,['02091a','0e2345','235677','36abd1','b1eff5','ebffff'])
        plate+=_fog(mid,8)[...,None]*np.array([34,79,103])
        plate+=blue[...,None]*np.array([6,8,35])

    if i in (16,28,44,53):
        plate+=(reserve*wash)[...,None]*np.array([97,93,76])

    if i==55:
        # Carved channels with modulated spacing, abrupt paper/ink boundary.
        curve=.53*y+.17*x+5*np.sin(x*.018+y*.008)+paper*2+fine*.54
        cut=np.sin(curve)*.20+np.sin(.44*x-.32*y+paper)*.06
        layer=_sat((wash+cut+.04*grain-.47)*11)
        layer*=1-key*.83
        # Reverse the cutting direction for the silhouette of the distant spire.
        layer=np.maximum(layer,key*.90*_sat((615-y)/65))
        plate=_tones(layer,['121419','333032','c5b799','f3e7c6'])
        plate+=(grain*6+fine*9)[...,None]
        plate+=blue[...,None]*np.array([0,9,38])

    out=_byte(plate)
    dr=ImageDraw.Draw(out,'RGBA')
    if i in (33,44):
        c=(146,44,26,148) if i==33 else (209,246,255,178)
        for inset in (29,37):
            dr.rectangle((inset,inset,w-inset,h-inset),outline=c,width=1)
        for center_x,center_y,rad in [(220,340,143),(w-260,h-268,173)]:
            if i==33:
                for radius in (rad,rad+8,rad//2):
                    dr.ellipse((center_x-radius,center_y-radius,center_x+radius,center_y+radius),outline=c)
                dr.line((center_x-rad-37,center_y,center_x+rad+37,center_y),c)
                dr.line((center_x,center_y-rad-40,center_x,center_y+rad+40),c)
        if i==44:
            for a0,b0 in [(60,201),(201,740),(740,w-60)]:
                dr.line((a0,90,b0,90),c,2)
                for n,k in [(a0,1),(b0,-1)]:
                    dr.line((n,63,n,145),c)
                    dr.polygon([(n,90),(n+k*12,85),(n+k*12,95)],c)
                dr.text(((a0+b0)/2,66),str(b0-a0),c,font=ImageFont.load_default(size=20),anchor='mm')
            for n in range(54,h-54,18):
                dr.line((40,n,52 if n%90 else 65,n),c,2)
    if i==52:
        for j,s in enumerate(('2H','H','HB','B','2B','4B','6B')):
            tone=185-26*j
            px=70+j*77
            for n in range(54):
                py=h-86+rng.integers(-4,5)
                dr.line((px+n,py,px+n+8,py-36+rng.integers(-5,5)),(tone,tone,tone,185),2)
            dr.text((px+6,h-75),s,(54,54,60),font=ImageFont.load_default(size=19))
    if i==59:
        dr.line((72,0,72,h),(175,32,28,144),3)
        for a,b0 in [(80,100),(w-226,h-150)]:
            dr.arc((a,b0,a+129,b0+70),-26,305,(184,46,36,219),4)
            dr.line((a-8,b0+73,a+160,b0+55),(184,46,36,219),3)
    if i in (47,53):
        c=(234,247,246,205)
        for px,k in [(32,1),(w-32,-1)]:
            for py,t in [(32,1),(h-32,-1)]:
                dr.line([(px+63*k,py),(px,py),(px,py+64*t)],c,3)
    return out
