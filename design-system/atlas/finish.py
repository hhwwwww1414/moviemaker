"""Surface modelling, lettering and foreground props specific to a technique."""
from city import *
from core import height_normals,noise2d

def arr(im):return np.asarray(im,dtype=np.float32)
def byte(a):return Image.fromarray(a.clip(0,255).astype('uint8'))
def stock(im,seed,amp=7):
    n=np.random.default_rng(seed).standard_normal((1920,1080,1),dtype=np.float32)
    return byte(arr(im)+n*amp)
def volume(im,i):
    v=im.convert('L')
    h=arr(v.filter(ImageFilter.GaussianBlur(8)))*.21+arr(v.filter(ImageFilter.GaussianBlur(22)))*.34
    n=height_normals(h)
    sun=np.maximum(0,(n*np.float32([.46,.6,.66])).sum(2))
    sky=np.maximum(0,(n*np.float32([.19,.28,.94])).sum(2))**26
    flat=arr(im.filter(ImageFilter.GaussianBlur(2.2 if i==10 else 1.5)))
    return byte(flat*(.6+.58*sun[...,None])+(68 if i==21 else 27)*sky[...,None])
def press(im,i):
    a=arr(im)
    y,x=np.ogrid[:1920,:1080]
    lum=arr(im.convert('L'))/255
    blue=(a[:,:,2]>a[:,:,0]*1.3)&(a[:,:,2]>68)
    key=np.minimum(lum*1.1,1)
    if i in (6,23,35,36,42,49,51,63,34,29,8):
        dark,paper,accent,navy={
            6:('102c51','fff0c8','ff4b32','1450ab'),
            8:('233043','f5ddb1','c84223','226287'),
            23:('232329','eee4cb','df3823','244f81'),
            29:('3e271d','f6d69d','ad412c','21657c'),
            34:('151720','fbe3af','c49a53','183359'),
            35:('151919','ffedb2','bb2216','193c6c'),
            36:('13151c','f8eabd','d32d1d','263b69'),
            42:('101519','ebebde','ee2b22','194b8b'),
            49:('48271f','e0b37a','a24124','384a63'),
            51:('171622','e88946','aa3722','273656'),
            63:('3b1519','ffcc73','a92a12','223055')
        }[i]
        stops=np.float32([list(bytes.fromhex(t)) for t in (dark,paper,accent,navy)])
        q={8:9,29:6,34:1,35:3,36:3,42:3,49:4,51:2,63:3}.get(i,5)
        k=np.round(key*q)/q
        if i in (34,51,63):k=np.where(y>855,np.where(lum<.595,.02,.92),k)
        if i==42:k=np.clip(k+noise2d(1920,1080,4,3,i)*.07,0,1)
        if i in (34,51):blue=blue&(y>1120)&(x<610)
        red=(a[:,:,0]>a[:,:,1]*1.41)&(a[:,:,0]>124)
        if i in (34,51):red=red&(y<660)
        dark=np.where(blue[...,None],stops[3],stops[0])
        pigment=dark+(stops[1]-dark)*k[...,None]
        pigment=np.where(red[...,None],stops[2]*(.65+.65*lum[...,None]),pigment)
        if i==8:pigment=.7*pigment+.3*a
        if i in (6,23,35,36,42,49,63):
            pigment=np.where(blue[...,None],.65*pigment+.35*a,pigment)
        a=pigment
    if i in (6,23,36,38,39):
        per=11 if i in (38,39) else 8
        screen=np.cos(x*2*np.pi/per)+np.sin(y*2*np.pi/per)
        dots=(screen>1+lum*.6)&(lum>.16)&(lum<.87)
        a[dots]*=.49
        a[:,:,0]=np.roll(a[:,:,0],3,1)
    if i in (35,36,42,49):
        grit=noise2d(1920,1080,5,4,seed=i)
        a[grit>.78]*=.54
        a[grit<.2]=np.float32([229,203,159])
    if i==8:
        a*=1+.044*np.sin(y*.95+5*np.sin(x*.006+y*.056))[...,None]
    return stock(byte(a),i,10 if i!=34 else 4)

def panel(c,im):
    i=c.i; bg=c.bg.copy()
    p=Pen(bg);a=c.acc;ink=c.ink;l=c.warm
    def stick(x,y,w,h,tile=im,rad=0):
        m=Image.new('L',(2*w,2*h));ImageDraw.Draw(m).rounded_rectangle((0,0,w*2-1,h*2-1),radius=2*rad,fill=255)
        bg.paste(tile.resize((2*w,2*h),Image.Resampling.LANCZOS),(x*2,y*2),m)
    def screw(x,y):
        p.dot(x,y,7,'#313131',edge='#adac9b',w=1)
        p.line([(x-3,y+3),(x+3,y-3)],'#d4c7a6',1.5)
    if i==13:
        p.rect(16,18,524,942,'#b2a898','#362f29',4,13)
        p.rect(24,33,516,814,'#202120','#f0ead6',2,14)
        stick(36,50,468,750,rad=6)
        for x in range(49,503,7):
            p.line([(x,61),(x,61+(18 if x%5==0 else 8))],l,1)
        p.label((263,846),'МОСКВА   •   777',ink,184,18,3)
        for x in (29,511):
            for y in (28,930):screw(x,y)
        for x in (84,458):
            for R in range(42,0,-1):p.dot(x,877,R,mix('#252426','#cfcdc5',.44+.4*cos(R*.34)))
            p.line([(x,877),(x+19,853)],l,3)
        for x in range(169,376,6):p.line([(x,874),(x,910)],ink,3)
        p.dot(400,846,6,'#ff401e',edge=ink)
    if i==14:
        p.rect(68,23,470,942,'#fff6dd')
        for x in range(68,465,12):
            p.poly([(x,942),(x+6,950),(x+12,942)],'#fff6dd')
        p.label((269,63),'РЕСТОРАН   № 07',ink,283,21,5)
        p.label((269,98),'МОСКВА    /    20:30',ink,246,13,5)
        stick(29,128,482,692,rad=19)
        p.label((172,853),'СТОЛ 07',ink,136,18,5)
        for x in range(94,431,5):
            if c.r.random()>.3:p.line([(x,879),(x,916)],ink,c.r.randint(1,4))
        p.dot(414,842,61,a,edge='white',w=5)
        p.label((414,843),'777',l,80,40,6,12)
    if i in (15,60,62):
        p.rect(21,27,519,932,'#faf7e6',ink,1)
        if i==15:
            for x in range(38,520,16):p.line([(x,31),(x,932)],'#c4d1cd',.5)
            for y in range(36,930,16):p.line([(25,y),(515,y)],'#c4d1cd',.5)
            for y in range(57,924,24):
                p.dot(41,y,6,ink);p.line([(6,y-2),(40,y-2)],'#aa9789',5)
        if i==62:
            for x in range(39,501,12):p.rect(x,49,x+7,56,ink)
            for k in range(7):
                for v in range(5):p.dot(324+k*22,86+v*12,4,ink if k%4==v else None,edge=ink)
            p.label((162,98),'ВАРИАНТ  07',ink,192,17,5)
        else:
            p.label((213,88),'Москва, 20:30',ink,237,33,4,-3)
        stick(64,161,430,688)
        p.line([(80,880),(450,880)],ink,1)
        if i==60:
            for x in (52,504):
                for y in (147,859):
                    p.line([(x-11,y),(x+11,y)],ink);p.line([(x,y-11),(x,y+11)],ink)
            for j,f in enumerate(['#009eba','#d62a61','#ffc637','#191615']):p.rect(340+32*j,61,369+32*j,94,f)
        else:
            p.dot(402,868,59,None,ry=32,edge=a,w=3)
            p.label((401,868),'5+' if i==62 else '№ 7',a,49,25,4,9)
            p.line([(89,873),(103,888),(134,853)],a,5)
    if i==23:
        for x in (5,166,327,488):
            for j in range(167):
                p.rect(x,12+j*6,x+c.r.randint(80,146),15+j*6,'#66543e')
        p.rect(17,25,522,146,'#f9edce',ink,3)
        p.label((271,72),'ВЕЧЕРНЯЯ МОСКВА',ink,467,52,6)
        p.label((270,121),'ГОРОД    /    СРЕДА    /    УЛИЦЫ',ink,338,10,5)
        stick(0,167,540,730)
        p.rect(287,853,520,927,a)
        p.label((404,889),'ВЫПУСК  7',l,183,36,6)
    if i in (24,61,71,72,73):
        dark=i in (71,72)
        col='#efedf8' if dark else '#222037'
        face='#211f27' if dark else '#fffaf1'
        if i==72:
            for x in range(0,540,13):
                for y in range(0,960,13):p.dot(x,y,1,'#51505a')
        if i==24:
            p.rect(18,50,520,911,'#d9dafa','#fefeff',2,31)
            p.label((174,103),'Москва',col,202,41,0)
            p.label((414,105),'20:30',col,100,29,0)
            stick(36,157,466,652,rad=21)
            for k,s in enumerate(('Вечер','Центр','№ 07')):
                x=44+k*156
                p.rect(x,832,x+136,882,'#f5f3ff',rad=25)
                p.label((x+68,857),s,col,68,16,0)
        elif i==72:
            stick(52,137,436,689,rad=9)
            p.rect(52,137,488,826,None,'#e59665',2,9)
            for j,(x,y,title) in enumerate(((24,23,'Локация'),(300,45,'Москва'),(117,868,'Персонаж'))):
                c0=['#ffbe5a','#a995fa','#6acbc5'][j]
                p.rect(x,y,x+182,y+56,face,c0,2,9);p.label((x+91,y+28),title,col,118,20)
                y1,y2=(y+56,137) if j<2 else (y,826)
                p.line([(x+91,y1),(x+91,y2)],c0,2)
                p.dot(x+91,y2,4,c0)
        else:
            p.rect(23,33,517,929,face,col,1,16 if i!=73 else 0)
            if i!=73:
                for j,color in enumerate(['#f76352','#fcb940','#43ca64']):p.dot(51+j*17,56,5,color)
            p.label((343,61),'Москва / Сцена 01',col,233,17,5)
            p.line([(25,84),(515,84)],col,.75)
            p.label((185,123),'У ресторана',col,257,32,0)
            p.rect(50,150,155,155,a)
            stick(47,176,446,656,rad=7)
            p.rect(46,858,158,902,a,rad=20 if i==61 else 4)
            p.label((102,880),'09 × 16',face,74,14,0)
            p.label((337,881),'#Москва   #вечер',a if dark else col,246,18,5)
    return bg

PANEL=(13,14,15,23,24,60,61,62,71,72,73)
PRESS=(6,8,23,29,34,35,36,38,39,42,49,51,63)
VOLUME=(10,21)

def glow(im,r=14,k=.55,th=170):
    a=arr(im);l=arr(im.convert('L'))
    hi=byte(a*(l>th)[...,None]).filter(ImageFilter.GaussianBlur(r))
    return byte(a+arr(hi)*k)

def popart(im):
    """Four silkscreen pulls of one scene, each with its own ink set."""
    small=im.resize((540,960),Image.Resampling.LANCZOS)
    l=arr(small.convert('L'))/255
    sets=[('1b1530','ffd23f','ff3b6b'),('10204a','5ef2c8','ff8a00'),
          ('2a0f3c','ff5ec4','3fd0ff'),('112a1b','f6f04a','e6302c')]
    out=Image.new('RGB',(1080,1920))
    for j,(d,m,h) in enumerate(sets):
        s=np.float32([list(bytes.fromhex(t)) for t in (d,m,h)])
        q=np.digitize(l,[.33,.62])
        out.paste(byte(s[q]),((j%2)*540,(j//2)*960))
    d=ImageDraw.Draw(out)
    d.line([(540,0),(540,1920)],'#f4efe2',10);d.line([(0,960),(1080,960)],'#f4efe2',10)
    return out

def film(c,im):
    """1930s cartoon reel: monochrome, gate vignette, scratches and dust."""
    l=arr(im.convert('L'))
    l=(l-128)*1.25+128
    y,x=np.ogrid[:1920,:1080]
    v=((x-540)/620)**2+((y-960)/1100)**2
    l*=np.clip(1.18-v*.55,0,1)
    r=np.random.default_rng(c.i)
    for _ in range(9):
        cx=r.integers(0,1080);l[:,cx:cx+2]+=r.choice([-70,90])
    for _ in range(260):
        px,py=r.integers(0,1076),r.integers(0,1916);l[py:py+r.integers(2,5),px:px+r.integers(2,5)]=r.choice([12,240])
    a=np.repeat(l[...,None],3,2)*np.float32([1.02,1,.93])
    out=stock(byte(a),c.i,9)
    p=Pen(out)
    p.rect(0,0,540,22,'#0c0c0c');p.rect(0,938,540,960,'#0c0c0c')
    for x in range(14,540,40):p.rect(x,5,x+20,16,'#e9e4d6',rad=3);p.rect(x,944,x+20,955,'#e9e4d6',rad=3)
    return out

def vhs(c,im):
    a=arr(im)
    a[:,:,0]=np.roll(a[:,:,0],5,1);a[:,:,2]=np.roll(a[:,:,2],-4,1)
    y=np.arange(1920)[:,None]
    a*=(.9+.1*(y%4<2))[...,None]
    band=(y>1310)&(y<1352)
    a=np.where(band[...,None],np.roll(a,23,1)*1.15+18,a)
    a=a*.93+10
    out=stock(byte(a),c.i,12)
    p=Pen(out)
    for s,xy,w in (('PLAY',(104,70),84),('SP',(482,70),44),('ДЕК 22 2026',(122,880),196),('21:47:09',(452,880),130)):
        p.label(xy,s,'#ffffff',w,26,0)
    p.poly([(46,58),(46,82),(66,70)],'#ffffff')
    return out

def illuminated(c,im):
    out=Image.new('RGB',(1080,1920),'#f1e2bf')
    inner=im.resize((880,1560),Image.Resampling.LANCZOS)
    out.paste(inner,(100,190))
    p=Pen(out);gold='#c99a2e';ink='#3a2414';red='#a8281d'
    p.rect(46,91,494,876,None,gold,5,0);p.rect(38,83,502,884,None,ink,1.5,0)
    for k in range(18):
        y=105+k*43
        for x in (21,519):
            p.dot(x,y,7,gold,edge=ink);p.line([(x,y+8),(x+(7 if k%2 else -7),y+21)],'#3d6b3a',2.5)
    for x in range(64,480,46):
        p.poly(star(x,48,9),gold,ink,1)
    p.rect(52,898,488,944,red,ink,1.5)
    p.label((270,921),'MOSCOVIA · ANNO MMXXVI',gold,380,24,1)
    return stock(out,c.i,5)

def deco_frame(c,im):
    p=Pen(im);gold='#d9b25a'
    p.rect(10,10,530,950,None,gold,3);p.rect(20,20,520,940,None,gold,1)
    for x,y,sx,sy in ((20,20,1,1),(520,20,-1,1),(20,940,1,-1),(520,940,-1,-1)):
        for k in range(1,4):p.line([(x,y+sy*k*16),(x+sx*k*16,y)],gold,1.5)
    return im

def finish(c):
    i=c.i;im=c.im
    if i in VOLUME:im=volume(im,i)
    if i in PRESS:im=press(im,i)
    if i==39:return popart(im)
    if i==54:return film(c,im)
    if i==56:return vhs(c,im)
    if i==32:return illuminated(c,im)
    if i in (17,26,77,69):im=glow(im,16 if i in (17,26) else 10,.5 if i in (17,26) else .3)
    if i==37:im=deco_frame(c,im)
    if i in PANEL:return stock(panel(c,im),i,4)
    if i in PRESS:return im
    return stock(im,i,{81:16,3:6,80:5,82:7,58:6}.get(i,4))
