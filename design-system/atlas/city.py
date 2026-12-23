"""Moscow street set. Logical units are halves of output pixels."""
from catalog import ROOT,styles
from PIL import Image,ImageDraw,ImageFont,ImageColor,ImageFilter,ImageOps
from functools import lru_cache
from math import sin,cos,pi
from random import Random
from pathlib import Path
import numpy as np

def rgb(c):return ImageColor.getrgb(c) if isinstance(c,str) else c
def mix(c,d,t):return tuple(round(a*(1-t)+b*t) for a,b in zip(rgb(c),rgb(d)))
@lru_cache(None)
def font(size,f=0):
    name=['Arial Bold','Georgia Bold','Arial Black','Arial Narrow Bold','Georgia Italic','Courier New Bold','Impact'][f]
    p=Path('/System/Library/Fonts/Supplemental')/(name+'.ttf')
    return ImageFont.truetype(str(p) if p.exists() else 'DejaVuSans-Bold.ttf',size)
def text(im,xy,s,c,w,h,f=0,rot=0):
    ft=font(120,f)
    l,t,r,b=ft.getbbox(s)
    stamp=Image.new('RGBA',(r-l+6,b-t+6))
    ImageDraw.Draw(stamp).text((3-l,3-t),s,c,font=ft)
    stamp=stamp.resize((int(2*w),int(2*h)),Image.Resampling.LANCZOS)
    if rot:stamp=stamp.rotate(rot,expand=True,resample=Image.Resampling.BICUBIC)
    im.paste(stamp,(round(xy[0]*2-stamp.width/2),round(xy[1]*2-stamp.height/2)),stamp)
def pts(p):return [(round(2*x),round(2*y)) for x,y in p]
def star(x,y,r,n=5):
    return [(x+sin(pi*j/n)*(r if j%2==0 else .44*r),y-cos(pi*j/n)*(r if j%2==0 else .44*r)) for j in range(2*n)]
def plate(i):return Image.open(ROOT/'grounds'/f'{i:02}.png').resize((1080,1920)).convert('RGB')
class Pen:
    def __init__(self,im):self.im=im;self.d=ImageDraw.Draw(im)
    def line(self,p,c,w=1):self.d.line(pts(p),fill=c,width=max(1,round(w*2)),joint='curve')
    def poly(self,p,c,edge=None,w=1):
        self.d.polygon(pts(p),fill=c)
        if edge:self.line(p+[p[0]],edge,w)
    def rect(self,x,y,r,b,c,edge=None,w=1,rad=0):
        self.d.rounded_rectangle(pts([(min(x,r),min(y,b)),(max(x,r),max(y,b))]),radius=rad*2,fill=c,outline=edge,width=round(w*2))
    def dot(self,x,y,r,c,ry=None,edge=None,w=1):
        v=ry or r
        self.d.ellipse(pts([(x-r,y-v),(x+r,y+v)]),fill=c,outline=edge,width=round(w*2))
    def label(self,*args):text(self.im,*args)

# Each plan selects a facade, tower centre and tip, frontage height, portrait width, wheel contact and prop.
# a arch, b bistro, c colonnade, d deco, e curved marquee, f gable, g glass, h neon, j pavilion
PLANS="""
j 380 78 334 334 716 reed
b 361 68 308 324 736 vine
f 354 59 288 302 732 flags
a 395 90 325 344 701 bloom
g 372 48 319 366 720 wire
c 342 62 321 289 701 orbit
a 383 44 311 380 713 night
j 405 78 302 336 680 reed
h 379 66 302 316 746 wire
e 354 55 320 365 750 ball
a 358 78 331 311 761 reed
f 362 74 288 286 699 bloom
d 349 47 328 315 736 halo
e 376 72 298 350 700 ball
g 369 60 312 316 730 orbit
b 352 49 296 303 684 orbit
h 341 42 309 361 695 rain
e 398 99 314 329 762 flags
g 369 57 306 294 708 block
c 353 87 310 308 744 moon
e 335 67 310 336 739 ball
d 362 76 331 358 719 orbit
g 368 52 300 340 725 news
a 388 62 330 302 716 ball
g 351 67 285 296 743 bau
h 391 80 314 371 693 grid
f 395 50 326 297 692 halo
c 368 85 343 290 748 spiral
c 380 101 329 307 729 egypt
a 367 54 321 326 736 mosaic
d 344 60 332 323 702 glass
a 359 103 305 298 697 night
g 369 88 340 330 756 orbit
b 337 93 316 286 700 moon
e 392 111 314 334 734 press
c 391 65 292 329 700 red
d 338 53 302 317 699 deco
e 389 96 317 347 743 comic
g 346 65 316 324 702 halo
b 371 70 336 318 754 wire
f 369 57 303 347 702 block
g 348 64 302 360 700 spray
d 349 56 338 315 726 night
g 373 62 310 295 723 orbit
f 391 76 350 352 767 rainbow
h 357 62 320 316 696 wire
b 376 69 319 314 718 halo
a 366 90 318 325 742 bloom
c 395 87 331 291 729 spiral
b 350 53 310 341 704 moon
c 358 105 316 309 732 urn
a 378 78 303 328 710 wire
g 364 83 331 298 744 night
e 353 63 300 311 723 moon
b 388 50 291 350 700 reed
h 366 76 327 381 730 wire
g 378 46 323 302 715 bau
f 387 74 304 360 725 bloom
b 361 68 309 327 750 orbit
d 354 55 333 309 696 block
e 369 78 309 347 731 ball
g 359 65 316 324 720 orbit
j 367 80 314 328 741 night
b 375 74 298 312 723 vine
e 394 81 335 389 676 halo
f 377 58 338 345 717 flags
j 355 68 300 328 727 vine
g 381 47 330 360 682 bau
a 389 76 305 282 701 night
b 350 50 285 303 697 night
g 365 73 323 324 731 night
d 359 56 318 306 709 orbit
c 342 64 337 320 741 bau
b 383 60 312 372 747 vine
f 351 51 310 304 743 flags
a 380 101 322 383 720 bloom
j 387 65 319 351 689 autumn
e 396 71 306 367 708 halo
b 355 84 346 290 729 bloom
g 394 107 327 349 687 orbit
f 345 59 295 335 726 flags
e 361 56 337 350 700 night
a 374 58 305 342 713 leaf
""".strip().splitlines()
assert len(PLANS)==83
NIGHT={7,9,13,16,17,20,26,31,32,37,43,46,53,55,56,69,70,71,72,77}
class City(Pen):
    def __init__(self,i):
        self.i=i
        self.r=Random(styles[i]['seed'])
        self.sky,self.far,self.wall,self.acc=styles[i]['palette']
        self.night=i in NIGHT
        self.ink=mix(self.wall,'#080e20',.69)
        self.warm=('#ffdf90' if self.night else '#fff0c8')
        kind,x,y,front,pw,base,self.prop=PLANS[i-1].split()
        self.kind=kind
        self.x,self.y,self.front,self.pw,self.base=map(int,(x,y,front,pw,base))
        self.bg=plate(i)
        super().__init__(self.bg.copy())
        if i in (13,30,31,32,34,38,39,40,43,46,48,50,51,60,62,64,65,66,74,81):
            self.rect(0,0,540,960,self.sky)
        self.outline=self.ink if i in (3,8,18,29,31,38,45,54,58,63,75,79) else None

    def atmosphere(self):
        r=self.r; prop=self.prop; a=self.acc
        if prop in ('glass','comic','halo','bau','red','moon','spray','spiral','urn','mosaic','egypt','block','rainbow','autumn') or self.i in (22,23,32,69,74,81):
            if prop in ('glass','comic'):
                for j in range(32):
                    t=j*pi/16
                    self.poly([(148,150)]+[(148+610*cos(t+k),150+610*sin(t+k)) for k in (0,.18)],(self.ink if prop=='glass' else a) if j%2 else self.far)
            if prop=='red':
                self.poly([(0,17),(540,193),(0,128)],self.ink)
                self.poly([(0,290),(540,39),(540,94)],a)
            if prop=='bau':
                self.poly([(14,243),(96,35),(223,243)],self.far)
                self.line([(0,269),(540,114)],self.ink,6)
            if prop=='rainbow':
                for j,c in enumerate(('red','orange','gold','#73bc61','#68bdee','#9457b9')):
                    self.d.arc((38,175+j*21,998,868-j*21),181,359,fill=c,width=18)
            col=a if prop not in ('comic','moon','rainbow','autumn') else self.warm
            self.dot(143,161,99 if prop not in ('moon','rainbow') else 64,col,edge=self.outline,w=3)
            if prop=='rainbow':
                for x in (123,162):self.dot(x,156,4,self.ink,10)
                self.d.arc((220,311,357,390),0,180,fill=self.ink,width=5)
            if prop=='spiral':self.line([(143+u*.36*cos(.18*u),161+u*.36*sin(.18*u)) for u in range(240)],self.ink,4)
        if self.night or prop=='night':
            for j in range(106):
                x=r.randint(0,540);y=r.randint(0,299)
                self.poly(star(x,y,4 if j%13==0 else r.uniform(.4,1.4),4),self.warm)
        if prop in ('wire','flags'):
            for j in range(2):
                p=[(x,42+j*46+x*.06+(59+j*51)*sin(x*.006)) for x in range(-10,560,5)]
                self.line(p,self.ink,1.5)
                for k in range(3,len(p)-4,8):
                    x,y=p[k]
                    if prop=='flags':self.poly([(x,y),p[k+6],(x+10,y+32)],r.choice([a,self.far,self.wall,self.warm]))
                    else:self.dot(x,y+5,3,self.warm,5,self.ink)
        if prop=='orbit':
            for j in range(3):self.dot(136,161,43+32*j,None,edge=self.far,w=1)
            for x,y in [(47,91),(145,119),(181,215)]:self.dot(x,y,8,a)
        if prop=='ball':
            for x,y,R in [(421,84,21),(48,202,35),(224,114,28),(125,60,14),(474,197,47)]:
                for j in range(R,0,-1):
                    self.dot(x-(R-j)*.37,y-(R-j)*.47,j,mix(a,self.warm,1-(j/R)**.6))
        if self.i in (4,18,29,57,58,67,75,81,83):
            for x,y in [(81,121),(468,148),(194,191)]:
                for k in range(7):
                    self.dot(x+k*18-56,y-r.randrange(14),r.randint(16,34),'#fff7e2',r.randint(8,28))
        if self.i in (1,2,4,8,33,52,64,76,79,80):return
        for j in range(2):
            x=-1
            while x<540:
                w=r.randrange(16,61);y=r.randint(213,315)+41*j
                col=mix(self.far,self.sky,r.uniform(.22,.58)-j*.15)
                self.rect(x,y,x+w,548,col)
                if self.i in (58,75,81,45,66):
                    self.poly([(x-4,y),(x+w/2,y-r.randrange(14,68)),(x+w+4,y)],r.choice([self.wall,a,self.warm]),self.ink)
                for t in range(6):
                    for k in range(4):
                        if r.random()<.54:self.rect(x+4+k*w/4,y+6+t*12,x+6+k*w/4,y+10+t*12,self.warm if self.night else self.far)
                x+=w
    def tower(self):
        x,y=self.x,self.y
        r=self.r
        tint=mix(self.far,self.sky,.08)
        shade=mix(self.far,self.ink,.38)
        sun=mix(tint,self.warm,.47 if not self.night else .22)
        scale=self.r.uniform(.78,1.15)
        def block(cx,top,w,h,rows,n):
            w*=scale
            self.rect(cx-w,top,cx+w,top+h,tint,self.outline)
            self.rect(cx+w*.52,top,cx+w,top+h,shade)
            self.rect(cx-w,top,cx-w*.72,top+h,sun)
            self.rect(cx-w-2,top-4,cx+w+2,top,shade)
            self.rect(cx-w-4,top-6,cx+w+4,top-4,sun)
            for j in range(n):
                xx=cx-w+(j+.5)*w*2/n
                self.line([(xx-2,top+1),(xx-2,top+h)],sun,1)
                for k in range(rows):
                    yy=top+4+k*(h-5)/rows
                    self.rect(xx,yy,xx+w*.61/n,yy+(h-5)*.51/rows,self.warm if self.night and r.random()<.36 else shade)
        self.poly([(x-6,y+85),(x,y+6),(x+6,y+85)],shade)
        self.line([(x-2,y+65),(x,y+11)],self.warm,1)
        self.poly(star(x,y,10),self.acc if not self.night else self.warm,shade,.7)
        for h,w in ((49,3),(72,8),(80,13)):self.rect(x-w,y+h,x+w,y+h+3,sun,shade,.5)
        for t in (-1,1):
            block(x+t*99*scale,y+231,49,135,11,8)
            block(x+t*84*scale,y+192,16,68,6,3)
            self.poly([(x+t*84*scale-13,y+186),(x+t*84*scale,y+150),(x+t*84*scale+13,y+186)],shade)
            block(x+t*48*scale,y+183,26,147,12,5)
        for top,w,h,n in [(87,13,30,3),(116,21,36,4),(150,35,83,7),(226,49,98,10),(316,63,87,11)]:
            block(x,y+top,w,h,int(h/10),n)
            for t in (-1,1):
                xx=x+t*w*scale
                self.poly([(xx-4,y+top-6),(xx,y+top-19),(xx+4,y+top-6)],sun,shade,.6)
        for k in range(-2,3):self.rect(x+k*17-4,y+275,x+k*17+4,y+310,shade,rad=4)
        self.dot(x,y+184,13,sun,edge=shade,w=2)
        self.line([(x-6,y+181),(x,y+184),(x+4,y+175)],shade,1.5)
    def restaurant(self):
        r=self.r;f=self.front;k=self.kind
        a=self.acc;w=self.wall;ink=self.ink;l=self.warm
        light=mix(w,l,.5);dusk=mix(ink,w,.48)
        # Some studies have a corner restaurant. Others show the whole frontage.
        end= r.randint(276,345) if k in 'abghj' else 590
        self.rect(-1,f,end,596,w,self.outline,3)
        if end<540:
            self.poly([(end,f),(end+125,f+51),(end+125,572),(end,596)],dusk)
            for x in range(end+10,end+116,24):
                t=f+(x-end)*.42
                self.rect(x,t+64,x+16,557,ink)
                self.rect(x+2,t+66,x+13,514,light)
            self.line([(end,f+51),(end+125,f+94)],ink,6)
        for t in range(f+12,586,14):self.line([(0,t),(end,t)],dusk,.75)
        # Roof profile and structural frame
        if k=='f':
            for j in range(3):
                x=j*185;c=[self.wall,self.acc,self.far][j]
                self.rect(x,f-36,x+181,f+18,c,ink)
                self.poly([(x-10,f-36),(x+88,f-122+34*j),(x+190,f-36)],ink,self.outline,3)
                for z in range(3):
                    self.rect(x+22+49*z,f-33,x+51+49*z,f-6,l,ink,3)
                    self.line([(x+36+49*z,f-33),(x+36+49*z,f-6)],ink,2)
                self.rect(x+32,f-88+j*11,x+48,f-58+j*11,ink)
        if k=='j':
            for j in (1,0):
                p=[(-10,f-82-j*41),(93,f-48-j*41),(234-j*41,f-45-j*41),(end+33-j*24,f-82-j*41),(end-28-j*28,f-13-j*41),(150,f+4-j*41),(0,f-18-j*41)]
                self.poly(p,dusk,ink,4)
                for t in range(20):
                    x=t*(end-j*28)/20
                    self.line([(x,f-68+22*sin(t*pi/20)-j*41),(x-7,f-22+21*sin(t*pi/20)-j*41)],light,2)
        if k=='c':
            self.poly([(-10,f),(129,f-84),(304,f)],light,ink,4)
            self.poly([(16,f-8),(133,f-68),(260,f-8)],dusk)
            self.poly(star(136,f-33,20),a)
        if k=='d':
            for j in range(4):self.rect(35+j*26,f-15-j*17,292-j*26,f-12,w,a,2)
            for j in range(13):
                t=(j-6)*.18
                self.line([(162,f-7),(162+46*sin(t),f-8-46*cos(t))],a,2)
        if k=='g':
            for j in range(11):self.line([(j*30,f-54),(j*30+37,f)],ink,2)
            self.line([(0,f-54),(298,f-54),(343,f)],ink,4)
        if k=='h':
            for x in (11,43,246,272):
                self.rect(x,f-68,x+18,f+15,ink,a,1)
                for u in range(6):self.rect(x+5,f-63+u*11,x+12,f-57+u*11,a)
        if k=='e':
            self.rect(-64,f-31,369,f+71,dusk,a,4,50)
            for j in range(32):
                self.dot(9+10*j,f-19,2.2,l)
                self.dot(9+10*j,f+57,2.2,l)
        # A row of lit windows and visible dining room
        width={'b':81,'a':127,'d':61,'e':108,'f':92,'j':101}.get(k,96)
        for j,x in enumerate(range(6,end-width//2,width)):
            top=f+61+r.randint(0,4)
            X=x+width//2
            shade=mix(self.far,ink,.53)
            self.rect(x,top,x+width-10,573,ink,light,2,rad=width*.43 if k in 'ad' else 3)
            self.rect(x+5,top+6,x+width-15,571,shade,rad=width*.37 if k in 'ad' else 1)
            if k in 'ad':
                for z in range(7):
                    q=pi*z/6
                    self.line([(X-5,top+width*.47),(X-5+cos(q)*width*.36,top+width*.47-sin(q)*width*.36)],light,1.3)
            self.rect(x+6,top+64,x+width-16,534,mix(light,l,.58))
            for z in range(4):
                xx=x+10+z*(width-24)/4
                self.rect(xx,top+79,xx+9,top+109,mix(light,w,.45),rad=3)
                self.rect(xx+2,top+73,xx+7,top+88,w)
            self.line([(x+3,top+110),(x+width-10,top+110)],ink,3)
            self.line([(X,top+4),(X,top+49)],ink,2)
            self.dot(X,top+52,9,l,edge=dusk,w=1.5)
            self.poly([(X-17,top+49),(X-5,top+35),(X+5,top+35),(X+17,top+49)],a,ink)
            self.line([(x+1,top+61),(x+width-11,top+61)],ink,6)
            self.poly([(x+11,top+24),(X,top+22),(x+14,top+56)],mix(shade,l,.33))
            if k in 'cjd':
                self.rect(x-8,top-5,x+7,567,light,ink,1)
                for b in (-4,2):self.line([(x+b,top),(x+b,565)],w,1)
                self.rect(x-12,top-4,x+10,top+7,w,l)
        if k in 'abfj':
            for x in range(-20,end-5,22):
                c=a if (x+20)%44==0 or k=='j' else l
                self.poly([(x,f+52),(x+22,f+52),(x+11,f+89),(x-11,f+89)],c,ink,.5)
                self.dot(x,f+88,11,mix(c,ink,.1),9)
        self.rect(-8,f+1,end,f+49,ink if k not in 'cf' else a,self.outline)
        for y in (f,f+48):self.line([(0,y),(end,y)],a if k!='c' else l,2)
        fw=min(249,end-30)
        self.label((fw/2+17,f+23),'РЕСТОРАН', a if k in 'hd' else l,fw,28 if k in 'hegc' else 22,dict(a=1,b=4,c=1,d=3,e=6,f=2,g=0,h=6,j=1)[k])
        if k in 'bhaj':
            self.line([(end-3,f+5),(end+60,f+5),(end+60,f+21)],ink,4)
            self.dot(end+59,f+38,26,a,edge=ink,w=3)
            self.label((end+59,f+39),'№7',l,32,14,1)
        if k=='h':
            self.rect(457,136,500,394,ink,a,2,8)
            for j,s in enumerate('МОСКВА'):self.label((479,162+40*j),s,'#57fcf3',26,28,2)
        for x in range(0,530,93):
            self.rect(x+16,548,x+68,587,dusk,light,1)
            for j in range(26):
                y=542-r.randrange(36);xx=x+r.randrange(14,68)
                self.dot(xx,y,r.randrange(4,16),r.choice([self.far,ink,'#315544',w]))
                if j%3==0:self.dot(xx,y,3,a)
        self.rect(0,580,540,601,light)
        self.line([(0,593),(540,593)],ink,3)
    def street(self):
        r=self.r;a=self.acc;ink=self.ink;l=self.warm
        if self.i!=26:
            self.rect(0,594,540,960,mix(self.wall,ink,.42) if self.night else mix(self.sky,self.wall,.44))
            for j in range(11):
                y=600+4*j*j
                self.line([(0,y),(540,y)],self.far,1)
                for x in range(-200,750,92):self.line([(x+37*(j%2),y),(x+37*(j%2)+(x-300)/13,y+4*(2*j+1))],self.far,.8)
        if self.night or self.i in (2,47,67,75):
            for j in range(480):
                x=r.randint(0,546);y=r.randint(597,960)
                col=mix(ink,r.choice([self.far,self.wall,l,a]),r.uniform(.18,.65))
                self.line([(x,y),(x+r.randrange(4,39),y)],col,r.uniform(.5,3))
        if self.i in (18,25,36,38,57,80,81,3,68,6,35,22):
            self.poly([(0,899),(545,728),(545,780),(0,959)],a)
            self.line([(0,898),(545,727)],l,3)
        # street light, rail and cafe table
        for x,y,s in [(514,285,1),(32,421,.67)]:
            if self.kind=='h':continue
            self.line([(x,y+60*s),(x,609)],ink,7*s)
            self.poly([(x-17*s,y+21*s),(x+17*s,y+21*s),(x+11*s,y+65*s),(x-11*s,y+65*s)],l,ink,3)
            self.poly([(x-24*s,y+22*s),(x,y-6*s),(x+24*s,y+22*s)],ink)
            self.line([(x,y-10*s),(x,y+68*s)],ink,2)
            self.dot(x,y-10*s,4*s,ink)
        self.dot(85,529,57,l,7,ink,2)
        self.line([(86,534),(86,600)],ink,5)
        self.rect(74,503,92,528,a,rad=4)
        for j in range(9):self.dot(84+r.randint(-11,11),501-r.randint(2,20),5,r.choice([l,a,self.far]))
        if self.prop in ('vine','leaf','bloom','autumn','reed') or self.i in (5,11,45,58,75,82):
            for j in range(5):
                cx,cy=[(-31,30),(10,-24),(555,-12),(580,95),(567,798)][j]
                for b in range(7):
                    x,y=cx+r.uniform(-103,106),cy+r.uniform(12,169)
                    self.line([(cx,cy),((cx+x)/2,cy+63),(x,y)],ink,2.5)
                    for k in range(145 if self.prop!='reed' else 38):
                        dx=x+r.gauss(0,18);dy=y+r.gauss(0,17)
                        col=r.choice(['#508253','#9eb75e','#25473c','#759648',self.far])
                        if self.prop=='autumn':col=r.choice([a,'#9b3b20','#d5622b',ink])
                        if self.prop in ('vine','bloom') and k%4==0:col=r.choice([l,a,'#f8c0ab'])
                        if self.prop=='reed':col=r.choice([self.ink,self.wall,self.far])
                        if self.prop=='reed':self.line([(dx,dy),(dx+r.uniform(-5,6),dy+r.uniform(4,19))],col,r.uniform(1,4))
                        else:
                            s=r.uniform(2,11)
                            self.poly([(dx-s,dy-.8*s),(dx+.6*s,dy-s),(dx+s,dy+.8*s),(dx-.5*s,dy+.4*s)],col)
        if self.i in (2,4,5,8,10,14,18,24,45,57,58,64,65,66,67,74,75,76,77,79,81,82,83):
            for b in range(21):
                x=r.randrange(299,563);y=r.randrange(768,965)
                self.line([(x-26,980),(x-22,y+72),(x,y)],'#173933',3)
                for j in range(7):
                    z=r.randrange(25,70)
                    t=r.choice([-1,1])*r.uniform(.3,1.3)
                    v=x-8;u=y+22+j*11
                    self.poly([(v,u),(v+z*t*.4-10,u-z*.6),(v+z*t,u-z),(v+z*t*.6+6,u-z*.38)],r.choice(['#376948','#528846','#233e42',self.far]))
                if b%2==0:
                    c=r.choice([a,l,'#f8a36a'])
                    for j in range(6):self.dot(x+9*cos(j*1.05),y+9*sin(j*1.05),6,c)
                    self.dot(x,y,5,ink)
    def assemble(self):
        from wagen import wagen
        from hero import hero
        self.atmosphere();self.tower();self.restaurant();self.street()
        i=self.i
        def put(art,x,y,width):
            b=art.resize((width*2,round(width*2*art.height/art.width)),Image.Resampling.LANCZOS)
            pos=(round(x*2),round(y*2))
            if i in (3,14,23,60,61):
                m=b.getchannel('A')
                p=Image.new('L',(m.width+44,m.height+44))
                p.paste(m,(22,22))
                p=p.resize((p.width//4,p.height//4)).filter(ImageFilter.MaxFilter(9)).resize(p.size)
                self.im.paste(self.ink,(pos[0]-12,pos[1]-8,pos[0]-12+p.width,pos[1]-8+p.height),p.filter(ImageFilter.GaussianBlur(8)))
                if i!=3:self.im.paste('#fffdf3',(pos[0]-22,pos[1]-22,pos[0]-22+p.width,pos[1]-22+p.height),p)
            if i==22:
                for j in (3,2,1):
                    self.im.paste(mix(self.acc,self.sky,.17*j),(pos[0]+j*32,pos[1]-j*31,pos[0]+j*32+b.width,pos[1]-j*31+b.height),b.getchannel('A'))
            self.im.paste(b,pos,b)
        cw=self.r.randrange(338,404)
        if i in (13,25,31,43,54,70):cw=327
        left=527-cw
        self.dot(left+cw*.49,self.base-8,cw*.51,mix(self.ink,'black',.21),cw*.073)
        put(wagen(i),left,self.base-cw*.64,cw)
        put(hero(i),int(124-self.pw*.5),961-self.pw*1.4,self.pw)
        return self.im
