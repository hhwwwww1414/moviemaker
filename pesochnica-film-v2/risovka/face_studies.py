"""Вера. Пробы лица на общей модели из vera.py. Запуск python risovka/face_studies.py."""
from dataclasses import dataclass
from pathlib import Path
from unittest.mock import patch
import math
import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFont
import film
import vera
from pen import Pen
from cast import P, M

DEST = film.ROOT / 'frames' / 'vera-faces'
TIME = 197/30


@dataclass(frozen=True)
class Study:
    title: str
    # Скулы, овал и подбородок. Вторая половина строится зеркально.
    profile: tuple
    # Центр, полуразмах, положение внешнего уголка, радиус радужки.
    eye: tuple
    # Контрольные точки верхнего и нижнего век от переносицы к виску.
    lids: tuple
    # Контур брови от начала до хвостика, толщина, тон.
    brow: tuple
    # Высота кончика, полуширина крыльев, переносица, вздёрнутость.
    nose: tuple
    # Линия смыкания, полуширина, высоты, лук Купидона, округлость.
    lips: tuple
    iris: tuple
    lip_color: tuple


STUDIES = [
    Study('Angelic Beauty',
          ((120,6),(119,44),(103,91),(79,129),(49,158),(21,175),(0,178)),
          (56,11,37,2,21),
          ((-23,-12),(-3,-21),(16,-17),(29,-9),(23,14),(1,19),(-24,15)),
          ((-36,0),(-16,-4),(7,-7),(26,-5),(43,4),5.4,'#925944'),
          (72,14,5,4.2), (119,38,12,16,.22,.46),
          ('#142e53','#347eb6','#8bcfdd'),('#bb5660','#ed9296')),
    Study('Soft European Supermodel',
          ((121,-3),(117,41),(99,89),(80,129),(54,162),(26,182),(0,187)),
          (58,7,40,-2,19.7),
          ((-25,-9),(1,-20),(19,-19),(32,-11),(23,12),(-4,19),(-27,13)),
          ((-40,1),(-13,-1),(15,-6),(28,-6),(46,2),5.9,'#895543'),
          (81,13.8,4,2.1), (127,43,11,14,.30,.57),
          ('#1c344f','#437d9e','#94c4c6'),('#ad5156','#e39089')),
    Study('Mediterranean Beauty',
          ((123,4),(122,38),(108,82),(81,129),(57,153),(25,174),(0,180)),
          (54,10,40.5,-1,20.5),
          ((-25,-10),(-5,-19),(14,-20),(31,-12),(22,15),(-5,19),(-28,12)),
          ((-36,0),(-13,-4),(12,-9),(26,-7),(48,5),6.6,'#79412f'),
          (77,17,6.1,2.8), (122,44,14.7,17.5,.28,.49),
          ('#0b2346','#165989','#54b1ca'),('#a44050','#e77e7b')),
    Study('Romantic Feminine Beauty',
          ((122,1),(122,48),(105,96),(79,129),(46,154),(18,170),(0,173)),
          (57,13,36.8,3,20.7),
          ((-24,-10),(-8,-20),(12,-18),(27,-10),(21,15),(-2,20),(-23,13)),
          ((-37,0),(-21,-5),(3,-9),(24,-6),(42,4),5.3,'#905140'),
          (70,15.8,4.6,5), (116,39.5,15,18,.24,.39),
          ('#192948','#35689e','#85bcd4'),('#b74865','#f58a9a')),
    Study('Luxury Beauty Campaign',
          ((120,-4),(121,32),(102,78),(78.5,129),(57,157),(30,176),(0,181)),
          (56,8,41.5,-2,20),
          ((-27,-8),(0,-19.5),(19,-18),(32,-10),(23,13),(2,19.5),(-27,14)),
          ((-39,0),(-20,-2),(14,-7),(28,-9),(47,1),5.8,'#834632'),
          (76,14.2,5.3,3.8), (121,45,13,19,.32,.56),
          ('#11294e','#205986','#5eb4d1'),('#ab4659','#e68888')),
    Study('Semi-realistic Anime Goddess',
          ((119,7),(118,44),(103,88),(78.7,129),(43,160),(17,178),(0,182)),
          (56.5,12,42,0,22.3),
          ((-29,-11),(-7,-22),(18,-20),(34,-11),(22,14),(-1,18),(-27,13)),
          ((-38,1),(-18,-5),(9,-8),(28,-4),(44,3),4.8,'#91503e'),
          (74,12,3.5,4.7), (123,36,11.3,15,.20,.43),
          ('#091e4c','#1d63ae','#71d7ee'),('#bc5267','#f1989e')),
]


def paint_skin(p, model):
    half = list(model.profile)
    face = P([(-114,-129)]+[(-x,y) for x,y in half]+half[-2::-1]+[(114,-129),(0,-187)])
    p.fill(face,('lin',-116,5,128,50,'#f8c9b0','#ffdfc8','#ffdbc4','#ebb099'),line=2.15,ink='#83423f')
    with p.clip(face):
        p.oval(-14,28,106,166,('rad',-26,32,144,'#ffecdb','#ffddc3','#f5b69d'),a=.62,blur=14)
        p.fill('-140,-190 140,-190 140,63 118,31 101,-17 64,-55 3,-85 -32,-112 -73,-84 -110,-26 -129,54',
               '#9c4b41',a=.43,blur=7)
        p.fill('141,-30 107,27 97,75 60,138 17,181 32,210 165,178',
               '#b2514b',a=.28,blur=12)
        p.ink(face[1:8],7,'#fff2cd',blur=3,a=.74)
        for s in (-1,1):
            p.oval(s*81,68,35,19,'#ef806e',a=.32,blur=13,rot=-s*19)
            p.oval(s*84,54,23,5,'#fff3dc',a=.62,blur=5,rot=-s*19)
            p.ink(M([(106,66),(90,85),(71,97)],s),15,'#af5e50',a=.21,blur=9)
        p.oval(-5,model.profile[-1][1]-22,21,9,'#fff5e0',blur=6,a=.62)
        p.oval(-24,-49,36,22,'#fff6e3',a=.38,blur=13)
        p.oval(84,80,1.9,1.9,'#884538',a=.83)
        # Мелкие полупрозрачные веснушки под основным светом.
        rng=np.random.default_rng(42)
        for _ in range(72):
            x=rng.uniform(-94,94)
            y=rng.normal(66-abs(x)*.04,6)
            r=rng.uniform(.25,.95)
            p.oval(x,y,r,r*.87,'#a34936',a=rng.uniform(.035,.13))


def paint_iris(p,x,y,r,colors):
    navy,blue,light=colors
    p.oval(x,y,r+1.25,r+1.6,'#162238')
    p.oval(x,y,r,r+.4,('lin',x,y-r,x,y+r,navy,navy,blue,light,blue))
    for j in range(67):
        a=j*math.tau/67
        points=[(x+r*q*math.cos(a+d),y+r*q*math.sin(a+d))
                for q,d in ((.42,0),(.62+.04*math.sin(j),.042),(.85+.12*math.sin(j*4),0))]
        p.ink(P(points),.72 if j%2 else 1.24,navy if j%3 else '#e4fbff',a=.44,rough=0)
    p.oval(x,y,r*.49,r*.50,('rad',x,y,r*.56,'#080e1b','#0a1125','#153050'))
    p.ink(P([(x-r*.76,y+r*.25),(x-r*.42,y+r*.66),(x+r*.05,y+r*.8),(x+r*.57,y+r*.52)]),
          2.4,'#a3edff',blur=1.2,a=.66)
    p.oval(x-6,y-7,7,5,'#c7e9ff',a=.49,blur=2,rot=-25)
    p.oval(x-6.8,y-7.4,3.2,3.5,'#fffefa')
    p.oval(x-11.7,y-2.2,1.25,1.25,'#ffffff')
    p.oval(x+8,y+7,2.6,1.45,'#ebffff',rot=-36,a=.92)


def paint_eye(p,s,model):
    cx,y,w,corner,r=model.eye
    x=cx*s
    def at(points):
        return M(points,s)+P((x,y))
    top=[(-w,7),*model.lids[:4],(w,corner)]
    bottom=list(model.lids[4:])
    shape=at(top+bottom)
    crease=at([(u,v-7-.05*u) for u,v in top[1:-1]])
    p.ink(crease,19,'#ad5651',a=.36,blur=7)
    p.ink(crease,1.48,'#9b5651',a=.69,rough=0)
    p.ink(crease+P((0,3.3)),2.8,'#fff0ce',a=.74,blur=1.3)
    p.fill(at([(10,-19),(35,-25),(w+10,-19),(w,2),(17,-4)]),'#803e4b',a=.26,blur=5)
    p.fill(shape,('lin',x,y-20,x,y+19,'#b497a5','#f5f1f3','#fffcf6'))
    with p.clip(shape):
        paint_iris(p,x+s*.6,y+.1,r,model.iris)
        p.ink(at(top),10,'#261630',blur=3,a=.45,taper=(0,0))
        p.oval(x-s*w,y+6,5,3,'#e58a87',a=.82)
    lower=at([top[0]]+bottom[::-1]+[top[-1]])
    p.ink(lower,1.2,'#ac685c',a=.78,rough=0)
    p.ink(lower[2:],1.6,'#522b30',a=.74,rough=0)
    p.ink(lower+P((0,2.8)),2,'#fff5e8',a=.78,blur=.68)
    p.ink(lower+P((0,6)),3,'#d58d79',a=.22,blur=2.2)
    for i in range(5):
        u,v=bottom[0]
        u+=i*3.1-3
        v=np.interp(u,*zip(*(bottom[::-1]+[top[-1]])))
        p.ink(at([(u,v),(u+2,v+2),(u+4.4,v+4-.31*i)]),1.16,'#633536',taper=(0,.85),a=.78)
    p.ink(at(top),2.6,'#371d26',rough=0)
    edge=[(u,v-h) for (u,v),h in zip(top[1:-1],(1,2.5,3.8,4.6))]
    p.fill(at(top+[(w+6,corner-6),(w-1,corner-4)]+edge[::-1]),'#2a1721')
    # Отдельные ресницы растут из кривой века.
    arc=p.curve(at(top))
    for j,u in enumerate(np.linspace(-13,w-2,16)):
        v=arc[np.argmin(abs(arc[:,0]-x-s*u)),1]-y
        length=5.3+4.4*math.sin(j*.17)+2.4*math.cos(j*2.7)
        shift=1+j*.55+1.6*math.cos(j*3.1)
        p.ink(at([(u,v-1),(u+shift*.24,v-length*.52),(u+shift,v-length-1)]),
              1.45+.84*(j%3==0),'#311622',taper=(0,.88),a=.93,rough=0)
    p.oval(x-s*(w-4),y+5,2.3,1.15,'#fff6db',a=.96,rot=-s*29)


def paint_brow(p,s,model):
    cx,y,*_=model.eye
    *points,h,color=model.brow
    base=M(points,s)+P((cx*s,y-48))
    top=base-P([(0,k*h) for k in (.54,.7,.62,.40,0)])
    lower=base+P([(0,k*h) for k in (.29,.51,.47,.23,0)])
    path=np.vstack([top,lower[-2::-1]])
    p.fill(path,('lin',*base[0],*base[-1],'#bf8670',color,color,'#6a3830'),a=.93,blur=.53)
    for i in range(28):
        u=(i+.5+.22*math.sin(5*i))/29
        x=base[0,0]*(1-u)+base[-1,0]*u
        y0=np.interp(x*s,lower[:,0]*s,lower[:,1])
        y1=np.interp(x*s,top[:,0]*s,top[:,1])
        dx=(2+u*5+math.sin(i*2.7))*s
        p.ink(P([(x,y0),(x+dx*.38,(y0+y1)/2),(x+dx,y1+.3*math.sin(i))]),.75,'#633029',a=.27,rough=0)


def paint_nose(p,model):
    y,w,b,lift=model.nose
    p.fill(P([(b,-9),(22,-18),(b+6,10),(b+4,y-15),(w,y+3),
              (b,y+7),(b-1,y-10),(b-2,22)]),'#c57b69',a=.38,blur=4.5)
    p.ink(P([(-b-2,1),(-b,35),(-b-1,y-12),(-w,y+1)]),4,'#c17862',a=.17,blur=3)
    p.ink(P([(-2,9),(-2,y*.52),(-3,y-9)]),b*1.6,'#fff6df',a=.64,blur=3)
    arch=P([(-w,y+3),(-w*.6,y+5),(0,y+7+lift),(w*.6,y+5),(w,y+3)])
    p.ink(arch,7,'#ad5349',a=.44,blur=3.1)
    p.oval(-1,y-1,w*.74,7,('rad',-2,y-2,w,'#fff4dc','#ffd6b8','#d68b75'),a=.82,blur=2.3)
    for s in (-1,1):
        p.ink(M([(w-2,y-3),(w+1,y+3),(w*.81,y+6)],s),2.5,'#b56559',a=.53,blur=1.15)
        p.ink(M([(w*.32,y+7.5),(w*.57,y+5.7),(w*.85,y+6.6)],s),2.6,'#914436',a=.61,blur=.58)
    p.oval(-3,y-lift*.55,4,1.9,'#fffae9',a=.84,blur=1.25)
    p.ink(P([(1,y+12),(2,y+16),(1,y+22)]),4,'#b55b55',a=.2,blur=2.6)


def paint_lips(p,model):
    y,w,h,d,bow,curve=model.lips
    upper,lower=model.lip_color
    def path(points):
        return P([(w*u,y+v) for u,v in points])
    seam=path([(-1,-5),(-.74,-2),(-.38,.2),(-.16,-.3),(0,1.1),
               (.16,-.3),(.38,.2),(.74,-2),(1,-5)])
    cupid=path([(-1,-5),(-.65,-h*.64),(-bow,-h),(0,-h*.77),(bow,-h),(.65,-h*.64),(1,-5)])
    bottom=path([(-1,-5),(-.76,d*.28),(-curve,d*(1-curve**2)),(0,d),(curve,d*(1-curve**2)),(.76,d*.28),(1,-5)])
    p.oval(1,y+d+4,w*.54,3.8,'#a9504e',a=.33,blur=3.8)
    p.ink(cupid,4,upper,a=.33,blur=3)
    p.fill(np.vstack([cupid,seam[-2:0:-1]]),('lin',0,y-h,0,y+1,lower,upper,'#a84350'))
    q=np.vstack([seam,bottom[-2:0:-1]])
    p.fill(q,('lin',0,y-3,0,y+d,upper,lower,lower,upper))
    with p.clip(q):
        p.oval(-4,y+d*.64,w*.48,d*.38,'#ffb4a3',a=.62,blur=3.3)
        p.ink(path([(-.51,d*.46),(-.3,d*.63),(-.03,d*.65)]),2,'#fff3dc',blur=.78,a=.93)
        p.oval(3,y+d*.65,1.6,.9,'#ffeadd',a=.9)
        p.oval(9,y+d*.58,.9,.72,'#fff1ea',a=.74)
    p.ink(cupid[1:-1]+P((0,-.8)),1.6,'#fff3dc',a=.73,blur=.55)
    p.ink(seam,1.85,'#84293c',rough=0,taper=(.08,.08))
    for side in (-1,1):
        p.oval(w*side,y-5,2.7,1.6,'#974342',blur=1.5,a=.74,rot=-side*24)


def draw(p,model):
    paint_skin(p,model)
    for side in (-1,1):
        paint_eye(p,side,model)
        paint_brow(p,side,model)
    paint_nose(p,model)
    paint_lips(p,model)
    p.n=500  # Одинаковая фаза штрихов волос во всех пробах.


def render(model):
    p=Pen(1,seed=3)
    film.backdrop(p,TIME,0,1.75,60,60)
    film.head(p,540,918,3.13,0)
    vera.bust(p,TIME)
    with patch.object(vera,'face',lambda pen,*args: draw(pen,model)):
        vera.head(p,TIME)
    p.c.restore()
    a=p.array().astype('f4')/255
    hi=np.clip(cv2.resize(a,None,fx=.25,fy=.25,interpolation=cv2.INTER_AREA)-.76,0,1)*1.6
    hi=cv2.GaussianBlur(hi,(0,0),2.5)*.3+cv2.GaussianBlur(hi,(0,0),9)*.28
    a=1-(1-a)*(1-cv2.resize(hi,(1080,1920)))
    g=a.mean(2,keepdims=True)
    a=np.clip((g+(a-g)*1.12-.5)*1.06+.5,0,1)*film.VIG
    a+=np.random.default_rng(98).normal(0,.007,(1920,1080,1)).astype('f4')
    return Image.fromarray(np.uint8(np.clip(a,0,1)*255))


def main():
    DEST.mkdir(exist_ok=True,parents=True)
    sheet=Image.new('RGB',(3336,2720),'#faf6f0')
    ink=ImageDraw.Draw(sheet)
    fonts=Path('C:/Windows/Fonts')
    label=ImageFont.truetype(str(fonts/'georgia.ttf'),47)
    numeral=ImageFont.truetype(str(fonts/'georgiai.ttf'),48)
    for i,m in enumerate(STUDIES):
        portrait=render(m)
        portrait.save(DEST/f'{i+1:02}.png')
        x=24+(i%3)*1104
        y=24+(i//3)*1344
        sheet.paste(portrait.crop((0,382,1080,1594)),(x,y))
        ink.text((x+15,y+1263),f'{i+1:02}',font=numeral,fill='#975d42',anchor='lm')
        ink.line((x+107,y+1242,x+107,y+1290),fill='#caaa95',width=2)
        ink.text((x+142,y+1263),m.title,font=label,fill='#30202a',anchor='lm')
    sheet.save(DEST/'faces-3x2.jpg',quality=97,subsampling=0)
    sheet.resize((1668,1360), Image.Resampling.LANCZOS).save(DEST/'preview.jpg',quality=95)


if __name__=='__main__':
    main()

