"""Pigment passes over separate, individually constructed drawing plates."""
from pathlib import Path
import sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

LIB = str(Path(__file__).resolve().parent / "claude-drawing" / "lib")
if LIB not in sys.path:
    sys.path.insert(0, LIB)
from core import noise2d

STYLES = (1, 2, 4, 7, 45, 64, 65, 66, 68, 70, 74, 76, 78, 79)
PAPER = np.float32((253, 247, 231))
INK = np.float32((24, 26, 34))


def image(a):
    return Image.fromarray(np.uint8(a.clip(0, 255)))


def lerp(a,b,t):
    if isinstance(t,np.ndarray) and t.ndim == 2:
        t = t[..., None]
    return a+(b-a)*t


def mono(a):
    return .26*a[...,0]+.6*a[...,1]+.14*a[...,2]


def blur(a,r):
    return np.float32(image(a).filter(ImageFilter.GaussianBlur(r)))


def value(a):
    return a.clip(0,1)


class Desk:
    def __init__(self, i, im):
        self.src = np.float32(im)
        self.w,self.h = im.size
        self.rng = np.random.default_rng(128*i)
        self.gray = mono(self.src)
        # Fine ink and small highlights survive the underpainting pass.
        self.edge = value(abs(self.gray-blur(self.gray,1.8))/49)
        self.tooth = self.rng.normal(0,1,(self.h,self.w)).astype('f')
        self.pulp = self.noise(3)*.65+self.noise(8)*.35
        self.grain = self.tooth*.67+self.pulp*1.3
        self.cloud = self.noise(75)
        self.blue = value((self.src[...,2]-self.src[...,0]-19)/80)
        self.warm = value((self.src[...,0]-self.src[...,2]-52)/96)

    def noise(self,scale):
        return noise2d(self.h,self.w,scale,3,self.rng.integers(2**30))-.5

    def wobble(self, a, scale, amp):
        # Slip pigment boundaries while retaining small interior details.
        iy,ix=np.ogrid[:self.h,:self.w]
        y=np.rint(iy+self.noise(scale)*amp).astype('i').clip(0,self.h-1)
        x=np.rint(ix+self.noise(scale)*amp).astype('i').clip(0,self.w-1)
        return a[y,x]

    def angle(self, default, sigma=4):
        # Tangents to the level sets of the local value field.
        gy,gx = np.gradient(blur(self.gray,sigma))
        drift = self.noise(111)*2.1
        return np.where(gx*gx+gy*gy>1.8, np.arctan2(-gx,gy), default+drift)

    def preserve(self, strokes, tones, min_mix, edge_mix):
        # Thin the load where a bristle has crossed a high-contrast boundary.
        contrast=value((abs(mono(strokes)-mono(tones))-42)/115)
        mix=np.maximum(min_mix+edge_mix*self.edge,.78*contrast)
        return lerp(strokes,tones,value(mix))

    def strokes(self, ref, angle, count, length, width, jitter, scatter, split=False):
        """Bowed, dragged marks. Sampling colours at the midpoint lets pigment
        cross a boundary. Small widths use single filaments, broad ones split."""
        rnd=self.rng
        y=rnd.integers(self.h,size=count)
        x=rnd.integers(self.w,size=count)
        phi=np.broadcast_to(angle,(self.h,self.w))[y,x]+rnd.normal(0,jitter,count)
        u,v=np.cos(phi),np.sin(phi)
        r=rnd.uniform(*length,count)*.5
        w=rnd.integers(width[0],width[1]+1,size=count)
        c=ref[y,x]+rnd.normal(0,scatter,(count,1))+rnd.normal(0,.35*scatter,(count,3))
        c=c.clip(0,255).astype('i')
        output=image(ref)
        d=ImageDraw.Draw(output)
        for cx,cy,dx,dy,radius,thick,rgb in zip(x.tolist(),y.tolist(),u.tolist(),v.tolist(),r.tolist(),w.tolist(),c.tolist()):
            color=tuple(rgb)
            bend=(cx%9-4)*.022*radius
            ax,ay=dx*radius,dy*radius
            path=[(cx-ax,cy-ay),(cx-dy*bend,cy+dx*bend),(cx+ax,cy+ay)]
            d.line(path,fill=color,width=thick,joint='curve')
            if split:
                for k in (-1,1):
                    offset=thick*.47*k
                    sx,sy=cx-dy*offset,cy+dx*offset
                    tip=1+k*.11
                    shade=tuple(min(255,max(0,a+k*17)) for a in rgb)
                    d.line([(sx-ax*tip,sy-ay*tip),(sx-dy*bend,sy+dx*bend),
                            (sx+ax*tip,sy+ay*tip)],fill=shade,width=max(1,thick//6))
        return np.float32(output)

    def wash(self, pen):
        from watercolor import Watercolor, hexc
        # Separate the neutral shadow wash and the warm / cool chromatic layers.
        w=Watercolor(self.w,self.h,seed=244 if pen else 36)
        w.paper()
        tone=self.gray/255
        stain=1-tone
        for mask,c,strength,r in (
            (stain,'#0f233e',.87,1.55),
            (self.blue,'#1256b4',.85,1.4),
            (self.warm,'#e55f23',.88,2.4)):
            ragged=self.wobble(mask,16,14 if pen else 6)
            density=blur(ragged*255,r)/255
            w.glaze(density,hexc(c),strength,edge=.82,gran=.48,bloom=4,variation=.38)
        pigment=w.img*255
        if pen:
            # Fine pen lines stay in register despite the shifted fill.
            nib=value(self.edge*1.7+.23*self.grain)
            loose=self.wobble(nib,22,10)
            marks=lerp(pigment,PAPER,value(.29-self.cloud))
            marks=lerp(marks,INK,value(.6*nib+.35*loose))
            return lerp(marks,self.src,.14+.43*self.edge)
        wash=lerp(pigment,self.src,.22+.29*self.edge)
        return wash+(self.grain*7+self.cloud*15)[...,None]

    def impasto(self):
        from oilpaint import OilPainting
        angle=self.angle(.3,5)
        ground=OilPainting(self.w,self.h,seed=789)
        ref=self.src/255
        ground.layer(ref,angle,(32,57),(11,19),density=1.6,value_jitter=.09)
        ground.layer(ref,angle,(13,27),(5,9),density=1.46,value_jitter=.09)
        ground.layer(ref,angle,(6,16),(2,5),density=3.2,mask=self.edge>.21)
        pigment=ground.render(relief=3, spec=.2)*255
        # Thin impasto follows ink contours. Hard small features have thinner paint.
        return lerp(pigment,self.src,.22+.58*value(self.edge*1.25))

    def ink(self):
        body=lerp(np.float32([10,22,27]),np.float32([246,244,232]),self.gray/255)
        vermilion=value((self.src[...,0]-self.src[...,1]-80)/38)
        body=lerp(body,self.src,value(.92*self.blue+.8*vermilion))
        # Tapered sumi-e ink flecks, denser on the dark side of each edge.
        hatch=self.strokes(body,self.angle(-.3,3),37000,(12,41),(1,4),.15,32,True)
        drag=value((1-self.gray/255)*.45+self.pulp*.95+.17)
        dry=lerp(body,hatch,drag)
        dry+=((self.cloud+.6*self.grain)*11)[...,None]
        return lerp(dry,body,self.edge*.81)

    def pens(self,i):
        if i==79:
            # Very little colour, interrupted pen contour with a displaced second line.
            dark=value((68-self.gray)/56)
            fill=lerp(PAPER,self.src,value(.14+self.blue*.52+self.warm*.31+self.cloud*.25+dark*.45))
            contour=value(self.edge*1.84+self.grain*.11)
            echo=self.wobble(contour,32,12)
            pencil=self.strokes(fill,self.angle(-.65),23000,(7,25),(1,1),.18,49)
            outline=value(.72*contour+.22*echo+.2*dark)
            sketch=lerp(pencil,INK,outline)
            # Keep fine white highlights and the white surround of black type.
            reserve=value((self.gray-192)/48)*value(self.edge*2.9)
            return lerp(sketch,self.src,reserve)+self.grain[...,None]*5
        if i==70:
            # Indigo shadows take the cool wind strokes, lit windows get warm sparks.
            dark=lerp(np.float32([9,13,35]),np.float32([97,122,196]),self.gray/255)
            warm=value(self.warm*1.27+(self.gray>233)*.43)
            tones=lerp(dark,self.src,.32+.65*warm)
            flow=self.noise(220)*.88-1.1
            base=self.strokes(tones,flow,68000,(11,34),(2,4),.12,24,True)
            sparks=self.strokes(base,flow,45000,(5,18),(1,1),.09,36)
            return self.preserve(sparks,tones,.28,.59)
        warm=(i==74)
        tones=lerp(self.src,PAPER,.13 if warm else .22)
        if warm:
            tones+=np.float32([16,4,-10])*value(self.gray/158)[...,None]
        angle=self.angle(-.78 if warm else 1.05,6)
        lead=self.strokes(tones,angle,62000,(13,44),(1,2),.12,24)
        cross=self.strokes(tones,angle+1.15,43000,(9,32),(1,1),.2,30)
        pencil=lerp(lead,cross,value((1-self.gray/255)*.54))
        tooth=value((self.grain-.77)*.42)
        pencil=lerp(pencil,PAPER,tooth)
        return lerp(pencil,tones,.1+.62*self.edge)+self.grain[...,None]*9

    def chalk(self,i):
        # Pigments only catch on the high points of the paper. Crayon leaves
        # broad skips. Pastel powder is blended locally before the final pass.
        if i==76:
            chalk=lerp(blur(self.src,3.8),self.src,.28+.55*self.edge)
            x,y=np.meshgrid(np.linspace(-1,1,self.w,dtype="f"),np.linspace(-1,1,self.h,dtype="f"))
            clear=value((x*x+y*y*.34-.72)*1.6+self.pulp*.32)
            clear*=1-self.edge*.85
            return lerp(chalk,PAPER,.12+.84*clear)+self.grain[...,None]*15
        if i==45:
            ground=self.wobble(self.src,29,17)
            scribble=self.strokes(ground,-.9,22000,(23,75),(3,10),.28,30,True)
            tooth=value((self.grain-.35)*.67)
            pigment=lerp(lerp(ground,scribble,.7),PAPER,tooth)
            return self.preserve(pigment,self.src,.25,.60)
        tones=lerp(self.src,mono(self.src)[...,None],-.29)
        wax=self.strokes(tones,self.angle(.27,8),13500,(24,71),(5,13),.07,20,True)
        drag=self.strokes(wax,-1.1,9000,(8,39),(1,3),.25,24)
        tooth=value((self.grain-.68)*.83)
        drag=lerp(drag,PAPER,tooth)
        return self.preserve(drag,tones,.29,.55)

    def opaque(self,i):
        if i==66:
            # Indigo, cornflower, powder blue, with coral reserved for warm details.
            ramp=np.float32([[11,26,54],[38,70,122],[66,133,203],[168,210,239],[251,249,232]])
            t=value((self.gray-17)/220)*3.999
            j=t.astype('i')
            tones=lerp(ramp[j],ramp[j+1],t-j)
            coral=lerp(np.float32([197,56,48]),np.float32([255,207,181]),self.gray/255)
            tones=lerp(tones,coral,value((self.warm-.56)*2))
            dry=self.strokes(tones,-1.07,42000,(4,26),(1,3),.25,25)
            return lerp(dry,tones,.21+.55*self.edge)+self.grain[...,None]*13
        if i==65:
            tones=np.float32(image(self.src).quantize(colors=54,dither=0).convert('RGB'))
            pigment=self.strokes(tones,self.angle(.2),32000,(11,28),(3,8),.15,13,True)
            surface=lerp(pigment,self.src,.3+.5*self.edge)
            return surface+(self.grain*9+self.cloud*14)[...,None]
        tones=np.float32(image(self.src).quantize(colors=28,dither=0).convert('RGB'))
        # Large bristle bundles align with the flat blocks of the cutout.
        direction=np.where(self.gray<102,1.39,-.07)
        load=self.strokes(tones,direction,7000,(40,102),(9,23),.04,18,True)
        scratch=self.strokes(load,direction,38000,(20,70),(1,1),.04,29)
        dry=value((self.grain-.78)*.7+self.cloud*.33)
        brush=lerp(scratch,PAPER,dry)
        return self.preserve(brush,self.src,.31,.52)


def paint(i,im):
    if i not in STYLES:
        return im
    drawing=Desk(i,im.convert("RGB"))
    if i==1:
        result=drawing.ink()
    elif i in (2,64):
        result=drawing.wash(i==64)
    elif i==7:
        result=drawing.impasto()
    elif i in (4,70,74,79):
        result=drawing.pens(i)
    elif i in (45,76,78):
        result=drawing.chalk(i)
    else:
        result=drawing.opaque(i)
    return image(result)
