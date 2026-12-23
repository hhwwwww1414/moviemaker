"""Material-specific rasterisers. The layered colour design serves as a cartoon,
thread chart or character-density map. The final surface is built in its own units.
"""
from pathlib import Path
import sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

LIB = str(Path(__file__).resolve().parent / 'claude-drawing' / 'lib')
if LIB not in sys.path:
    sys.path.insert(0, LIB)

def _image(a):
    return Image.fromarray(np.uint8(np.clip(a,0,255)))

def _sample(im,size):
    # A sharpened coverage map protects thin lines at low cell counts.
    plate = im.resize(size,Image.Resampling.LANCZOS)
    return plate.filter(ImageFilter.UnsharpMask(1.35,85,5))

def _pixel(im):
    from pixelart import BAYER4
    src = np.float32(_sample(im,(180,320)))
    bayer = np.tile(BAYER4,(80,45))
    # Shared 48-swatch palette, ordered dither between neighbouring luminances.
    chart = _image(src).quantize(colors=48)
    cell = _image(src + (bayer[...,None]-.5)*27)
    return cell.quantize(palette=chart,dither=0).convert('RGB').resize(im.size,0)

def _stitch(im):
    from stitch import Stitch
    from core import blur, shift
    s = Stitch(*im.size, cell=8, seed=19842)
    swatches = _sample(im,(s.gw,s.gh)).quantize(48).convert('RGB')
    # Batch thousands of multicolour stitches with the six native hand-drawn X sprites.
    idx = s.rng.integers(len(s._sprites),size=(s.gh,s.gw))
    a, shade, spec = [np.asarray(bank)[idx].transpose(0,2,1,3).reshape(im.height,im.width)
                      for bank in zip(*s._sprites)]
    colour = np.float32(swatches.resize(im.size,0))/255
    s.img *= (1-.42*blur(shift(a,1,1.5),1.1)*(1-a))[...,None]
    lit = colour * shade[...,None] + spec[...,None] + .2*np.maximum(shade[...,None]-1,0)
    s.img += (lit.clip(0,1)-s.img)*a[...,None]
    for v in (2,s.gh-2):
        s.running([(16,v*8),(1064,v*8)],'#a7302f',width=4,dash=2,gap=1)
    return s.composite()

def _beads(im):
    # Each peg carries one hollow plastic tube. The raised rim shades the bore.
    swatches = _sample(im,(108,192)).quantize(52).convert('RGB')
    col = np.float32(swatches.resize(im.size,0))
    y,x = np.ogrid[:im.height,:im.width]
    x,y = np.float32(x%10)-4.5,np.float32(y%10)-4.5
    radius = np.hypot(x,y)
    slope = ((radius-3.1)/2).clip(-1,1)
    diffuse = .99-.19*slope*(x+y)/radius-.24*slope**2
    glint = 98*np.exp(-((radius-4)**2 + (x-y)**2/5)/.5)*(y<0)
    rim = col*diffuse[...,None]+glint[...,None]
    bore = col*(.18+.26*((x+y)>0))[...,None]+6
    board = np.float32([163,135,107])+15*((x+y)<0)[...,None]
    a = (radius-1.08).clip(0,1)[...,None]
    b = (5.33-radius).clip(0,1)[...,None]
    return _image((rim*a+bore*(1-a))*b + board*(1-b))

def _mosaic(im):
    from mosaic import Mosaic
    m = Mosaic(*im.size,seed=19860,tile=8.2,gap=1.1,ss=1,grout='#9e8d75')
    m.cartoon[:] = np.float32(im.filter(ImageFilter.UnsharpMask(4,70,6)))/255
    m.frame(0,0,*im.size,12,colour='black',size=10,tuck=False)
    m.frame(12,12,1068,1908,13,colour='gold',size=10,tuck=False)
    # A wavy opus tessellatum bed inside two nested border courses.
    yy,xx=np.ogrid[:1920,:1080]
    field=yy+9*np.sin((xx+yy*.3)/98)+5*np.cos((xx-yy*.5)/66)
    m.rows(np.ones((1920,1080),np.float32),field=field,tuck=False,var=.13)
    m.patina(.37)
    return m._render(1)

def _type(im,green):
    if green:
        from crt import CRTTerminal
        press = CRTTerminal(*im.size,seed=19876,cols=137,rows=159,
                            opening=(41,40,1039,1800),radius=60,curve=.018,raster=(.975,.975))
        ramp = ' .:-=+*%#@'
        press.power()
    else:
        from lineprinter import LinePrinter
        press = LinePrinter(*im.size,cols=150,cpi=11,lpi=7,top=16,seed=19870)
        press.form(green='#deebda')
        ramp = ' .:+*%#@@'
    light = np.float32(_sample(im.convert('L'),(press.cols,press.rows)))/255
    tone = light if green else 1-light
    indices = np.rint(tone*(len(ramp)-1)).astype(int)
    for row,line in enumerate(indices):
        for col,n in enumerate(line):
            if green:
                press.write(col,row,ramp[n], 'dim' if n<3 else 'normal' if n<6 else 'bold')
            elif n>0:
                # Overstrike the darks like an ink ribbon, preserving open
                # highlights and recognisable hatch marks in the midtones.
                press.fixed[row,col] = ('%#@#' if n==8 else '#@' if n==7 else ramp[n])
    if green:
        press.cursor(2,press.rows-2)
    else:
        press.print_rows()
        return press.composite(wick=.95)
    return press.composite()

def _mac(im):
    from macpaint import MacPaint
    from pixelart import BAYER4
    # Native app chrome repositioned for a portrait screen and 8x8 pattern wells.
    p = MacPaint(screen=(540,960),scale=2,title='',menus=(),seed=19880)
    p.win = (62,7,533,899)
    p.view = (63,26,517,883)
    p.pat_box = (4,906,57,948)
    p.pats_box = (62,906,535,948)
    p.VW = p.W = 454
    p.VH = p.H = 857
    tone = np.float32(_sample(im.convert('L'),(454,857)))/255
    b = np.tile(BAYER4,(215,114))[:857,:454]
    p.doc = np.uint8(tone < b)
    p.cursor('arrow',327,236)
    return p.image().convert('RGB')

def _delft(im):
    from delft import DelftTile
    d = DelftTile(*im.size,seed=19878,tile=270,joint=4.8,origin=(0,14),ss=1)
    d.layer('city')
    grey = im.convert('L')
    darkness=1-np.float32(grey.filter(ImageFilter.GaussianBlur(2)))/255
    line = np.maximum(0,(np.float32(grey.filter(ImageFilter.GaussianBlur(5)))-np.float32(grey))/135)
    yy,xx = np.ogrid[:1920,:1080]
    d.layers['city','wash'][:] = darkness**1.9 * (.66+.09*np.cos(yy*.5+xx*.1))
    d.layers['city','trek'][:] = line*.85
    for i,k in d.visible():
        x,y,x1,y1=d.rect(i,k)
        for cx,sx in [(x,1),(x1,-1)]:
            for cy,sy in [(y,1),(y1,-1)]:
                d.corner(cx+sx*7,cy+sy*7,sx,sy,size=30,width=2)
    d.fire()
    d.set_wall()
    d.age(craze=.54,chips=6)
    d.light(window=(160,160,180,270),strength=.44)
    return d.composite()

def _patch(im):
    from patch import Patch
    p = Patch(*im.size,seed=19873)
    p.denim('#17304f')
    p.seam([(10,15),(12,1900)])
    edge = p.arch_pts(540,74,932,1772,corner=130)
    blank = p.blank(edge,'#16273a')
    # Separate directional embroidery passes for broad colour families.
    swatches = _sample(im,(458,865)).quantize(24)
    indices = np.asarray(swatches.resize((916,1730),0))
    colours = np.array(swatches.getpalette()).reshape(-1,3)
    for j in np.unique(indices):
        mask = np.zeros_like(blank.mask)
        mask[95:1825,82:998] = indices == j
        p.fill(mask*blank.mask, np.float32(colours[j])/255, angle=(37+int(j)*53)%180, pitch=3.1)
    p.merrow(blank,'#f4b044',width=28,pitch=3.4)
    p.run(p.arch_pts(540,106,868,1708,corner=102),'#fff2cd',stitch=12,width=4,smooth=False)
    return p.composite()

def _glass(im):
    from stainedglass import StainedGlass
    g = StainedGlass(*im.size,seed=19861,record=False)
    g.wall()
    window = g.lancet(540,45,1878,1000,arch=.52,splay=18,sill=28)
    # Cut the glass along the contours of the palette masks. Make smaller
    # pieces of darker glass and leave skin-coloured areas undivided.
    inner = window.inner(32)>.5
    g.glass(window.inner(),['#e4442c','#dca128','#b7391e'],cell=58)
    g.glass(window.band(20,33),'#ffdf64',cell=94)
    design = Image.new('RGB',im.size)
    design.paste(im.resize((946,1770)),(67,78))
    stock = design.filter(ImageFilter.GaussianBlur(1.25)).quantize(24)
    palette = np.float32(stock.getpalette()).reshape(-1,3)
    labels = np.asarray(stock)
    for j in np.unique(labels[inner]):
        mask = (labels==j)&inner
        red,green,blue = palette[j]
        col = np.clip(palette[j]*1.3-20,12,255).astype(int)
        if max(col)<65:
            col = [24,36,68]
        tone = '#%02x%02x%02x'%tuple(col)
        cell = None if red>green*1.1 and green>blue and red>135 else 122
        g.glass(mask,tone,cell=cell,streak=.8)
    g.lead(width=3.1,rim=8)
    g.daylight(strength=1.28)
    return g.composite()

def _poly(im):
    # Triangle tree: large light planes in open regions, extra cuts on the
    # face, plaid and lettering. Sample each facet, then light it separately.
    src = np.float32(im.filter(ImageFilter.GaussianBlur(1)))
    rng = np.random.default_rng(19871)
    art = Image.new('RGB',im.size)
    draw = ImageDraw.Draw(art)
    x,y = np.meshgrid(np.linspace(0,1080,13),np.linspace(0,1920,21))
    pts = np.stack([x,y],axis=-1)
    pts[1:-1,1:-1] += rng.uniform(-25,25,pts[1:-1,1:-1].shape)
    a,b,c,d = [m.reshape(-1,2) for m in (pts[:-1,:-1],pts[:-1,1:],pts[1:,1:],pts[1:,:-1])]
    triangles = np.concatenate([np.stack([a,b,d],1),np.stack([b,c,d],1)])
    for level in range(6):
        centres=triangles.mean(axis=1,keepdims=True)
        sites=np.concatenate([centres, triangles*.86+centres*.14,
                              (triangles+np.roll(triangles,1,1))*.46+centres*.08],axis=1)
        x,y=np.int32(sites).transpose(2,0,1)
        samples=src[y.clip(0,1919),x.clip(0,1079)]
        split=(np.ptp(samples,axis=1).max(axis=1)>[12,19,29,60,106,256][level])
        cols = samples[~split].mean(axis=1)*.34+samples[~split,0]*.66
        cols *= rng.uniform(.84,1.14,(len(cols),1))
        for tri,col in zip(triangles[~split].reshape(-1,6).round().astype(int).tolist(),
                           cols.clip(0,255).astype(int).tolist()):
            draw.polygon(tri,tuple(col))
        a,b,c=triangles[split].transpose(1,0,2)
        ab,bc,ca=(a+b)/2,(b+c)/2,(a+c)/2
        triangles=np.concatenate([np.stack(t,1) for t in ((a,ab,ca),(ab,b,bc),(ca,bc,c),(ab,bc,ca))])
    return art

def craft(i,im):
    if i in (40,46):
        return _type(im,i==46)
    fn = {9:_pixel,12:_stitch,27:_beads,30:_mosaic,31:_glass,
          41:_poly,43:_patch,48:_delft,50:_mac}.get(i)
    return fn(im).convert('RGB') if fn else im
