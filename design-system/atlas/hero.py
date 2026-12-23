"""Coded portrait plates for the 83 numbered Claude Drawing styles."""
from PIL import Image, ImageDraw
from math import sin, cos, radians
from random import Random

INK='#151926'
PAPER='#fff9e6'
# Face cut, haircut, hand position. Index follows the style manifest.
CAST = """
profile.bun.rest artist.wave.cup geometric.cap.cross story.curl.pocket anime.spike.phone
graphic.wave.point painter.curl.cross print.bun.rest block.crop.point clay.curl.cup
profile.wave.cross doll.cap.rest sharp.crop.pocket toon.wave.point academic.curl.cup
artist.crop.point anime.shave.cross toon.curl.cup block.crop.rest profile.curl.pocket
clay.wave.point graphic.crop.cross sharp.wave.phone doll.curl.pocket geometric.flat.rest
sharp.spike.cross block.cap.point profile.flat.rest print.flat.point painter.curl.pocket
geometric.wave.cross print.curl.cup artist.curl.rest profile.wave.rest graphic.flat.pocket
sharp.crop.point profile.flat.cross comic.wave.cross comic.curl.phone block.spike.cross
geometric.spike.pocket sharp.shave.rest graphic.cap.cup academic.wave.point doodle.spike.rest
block.crop.phone painter.crop.rest print.wave.cup profile.bun.point toon.cap.cross
profile.curl.rest artist.wave.pocket sharp.crop.rest rubber.wave.point graphic.curl.cross
comic.cap.cup geometric.bun.point doll.wave.cup doodle.curl.point academic.shave.rest
toon.crop.pocket graphic.spike.point print.bun.cross doll.curl.cup clay.cap.cross
story.wave.point painter.bun.rest geometric.crop.cup story.cap.pocket artist.cap.cross
academic.bun.cup toon.spike.phone graphic.wave.rest story.curl.cup doll.flat.cross
doll.wave.pocket anime.flat.rest graphic.cap.point doodle.wave.cup geometric.curl.rest
story.bun.cross clay.crop.rest anime.wave.cup
""".split()
# target dimensions, inking, yaw, eye level, default beard
CUTS = {
    'profile': (335,426,6,0,254,0), 'artist': (335,450,4,43,245,1),
    'geometric': (371,443,2,20,256,0), 'story': (442,498,4,12,271,1),
    'anime': (370,451,5,20,268,0), 'graphic': (377,418,7,48,236,2),
    'painter': (355,454,4,33,236,2), 'print': (348,465,6,0,246,0),
    'block': (382,433,11,14,253,1), 'clay': (455,521,3,20,249,2),
    'doll': (470,493,5,18,262,0), 'sharp': (335,403,7,38,235,1),
    'toon': (425,477,9,26,236,0), 'academic': (352,442,5,5,240,1),
    'comic': (367,427,8,7,228,0), 'doodle': (407,484,7,5,243,1),
    'rubber': (467,513,10,9,204,0),
}

def pts(coords):
    return list(zip(coords[::2],coords[1::2]))

def fair(p,n=2):
    for _ in range(n):
        p=[(x*t+u*(1-t),y*t+v*(1-t)) for (x,y),(u,v) in zip(p,p[1:]+p[:1]) for t in (.75,.25)]
    return p

def tools(im,pen):
    d=ImageDraw.Draw(im)
    def line(c,w,*a):
        d.line(pts(a), fill=c,width=max(1,int(w)),joint="curve")
    def blob(c,*a,r=0,w=None,ed=INK):
        p=fair(pts(a),r)
        d.polygon(p,fill=c)
        if w is None: w=pen
        if w: d.line(p+p[:1],fill=ed,width=w,joint='curve')
    def oval(c,x,y,rx,ry,w=0,ed=INK):
        d.ellipse((x-rx,y-ry,x+rx,y+ry),fill=c,outline=ed,width=w)
    return blob,line,oval

def portrait(i,cut,hair,skin,shadow,lamp,deep,mane,glint,rng):
    width,height,p,a,ey,b=CUTS[cut]
    im=Image.new("RGBA",(540,640))
    f,l,o=tools(im,p)
    # Forehead at 140, jaw at 443. Side profiles and elongated woodcut silhouettes.
    side=cut in ('profile','print')
    roundhead=cut in ('clay','doll','toon','rubber','story','doodle')
    facet=cut in ('geometric','block','sharp')
    if side:
        f(skin,116,169,185,69,354,70,412,138,420,214,411,238,467,306,423,313,
          435,338,424,351,432,370,418,414,393,428,293,418,216,394,154,320,r=1)
        f(shadow,142,146,265,185,256,267,300,318,303,369,389,422,287,413,197,365,136,260,w=0)
        f(lamp,302,145,407,157,411,214,390,221,409,225,449,299,407,283,359,176,w=0)
        f(deep,398,315,456,307,419,309,401,301,378,314,w=0)
        f(INK,369,343,424,338,430,344,396,350,w=0)
        l(deep,4,402,360,422,356)
        f(mane,123,296,88,227,94,120,146,65,215,41,326,47,409,102,423,135,
          333,126,287,162,291,223,248,283,201,253,183,321,134,355,r=0 if hair=='flat' else 2)
        if hair=='bun':
            o(mane,117,78,67,66,p)
            l(glint,p,75,82,81,48,110,28,140,30)
            l('#e6ad53',12,135,118,172,78)
        if hair=='wave':
            f(mane,250,92,357,9,427,23,456,80,417,146,445,95,398,101,341,145,286,135,r=2)
        if hair=='curl':
            for j in range(10):
                t=3.1+j*.35
                o(mane,255+147*cos(t),155+98*sin(t),51,49)
        for j in range(6):
            l(glint,4,116+j*14,208-j*3,145+j*18,133-j*6,232+j*20,94-j*8,316+j*12,95-j*5)
        o(skin,203,278,40,52,p)
        l(deep,6,178,269,192,251,213,263,211,288,191,279,199,305)
        f(mane,301,ey-23,330,ey-47,400,ey-29,391,ey-20,340,ey-27,w=0)
        f(PAPER,323,ey+1,358,ey-12,392,ey+1,360,ey+13,w=p)
        o(INK,371,ey,10,11)
        o(PAPER,375,ey-5,3,3)
        if cut=='print':
            l(INK,4,304,ey-15,356,ey-22,394,ey-9)
            o('#eab453',198,333,12,17,4)
        if i==29:
            # Gold diadem, kohl and lapis inlay.
            f('#e6ad3f',95,158,410,111,426,132,97,186,w=4)
            for j in range(10):
                o('#1c4f73',114+j*31,169-j*5,6,6)
            f('#efc264',389,124,412,72,434,118,411,161,w=4)
            o('#cf4739',411,120,7,12)
            f(INK,267,227,350,237,325,248,w=0)
            l(INK,5,275,239,318,252,355,257)
        if i==51:
            # Leaf pairs follow the arc over the temple.
            for j in range(8):
                x,y=93+j*38,215-23*j+1.1*j*j
                f('#809056',x,y,x+13,y-48,x+27,y-59,x+25,y-24,r=1,w=3)
                f('#c7a756',x,y,x+49,y-3,x+67,y+11,x+28,y+17,r=1,w=3)
            l('#e4b54a',6,82,229,199,160,262,134,384,100)
        if i in (1,30,51):
            f(mane,240,294,299,364,369,383,428,370,410,460,347,465,263,405,235,348,r=2)
            f(mane,352,345,387,317,428,322,440,341,400,332,358,354,r=1,w=0)
            for x in range(312,412,18): l(glint,3,x,398,x+10,431)
    else:
        jaws={
         'sharp':[111,275,138,370,259,440,334,432,409,361,431,247],
         'comic':[123,266,126,356,216,438,317,439,408,357,420,255],
         'artist':[118,256,156,380,259,446,341,437,409,356,422,246],
         'block':[106,246,106,364,151,364,151,413,217,413,217,452,359,452,359,416,404,416,404,350,434,350,434,237],
         'geometric':[100,249,161,386,327,452,430,347,430,232],
         'anime':[108,249,157,356,287,446,311,442,407,354,432,243],
         'graphic':[115,248,143,385,285,452,380,421,432,280],
        }
        jaw=jaws.get(cut,[106,246,113,372,205,451,323,463,422,392,441,239] if roundhead else
          [117,246,141,372,244,437,336,443,404,367,427,240])
        for x,s in [(116,-1),(415,1)]:
            if x>400 and a>26: continue
            o(skin,x,272,46 if roundhead else 36,56,p)
            o(shadow,x,269,24,31)
            l(deep,4,x+s*17,262,x+s*5,250,x-s*15,275,x+3,277,x,295)
            if i in (5,17,24,38,42,60,77): o('#f9c24a',x,320,9,9,3)
        f(skin,109,173,*jaw,422,139,337,75,197,71,r=3 if roundhead else 0 if facet else 1)
        if not roundhead:
            f(shadow,112,175,154,152,189,208,161,263,219,314,230,359,319,432,265,425,159,358,121,247,w=0,r=1)
            f(lamp,211,137,374,125,407,202,359,183,265,182,214,196,w=0,r=1)
            f(lamp,339+a,ey+32,404,ey+14,395,ey+48,355+a/2,ey+66,w=0)
        if b:
            f(mane if b==2 else deep,127,263,180,329,246+a,344,278+a,329,345+a,342,418,290,
              *reversed_pairs(jaw[2:-2]),r=2 if not facet else 0,w=0)
            f(skin,224+a,348,257+a,343,298+a,344,343+a,352,325+a,392,267+a,394,237+a,378,w=0,r=2)
            if b==2:
                for j in range(15):
                    x=199+12*j
                    y=413-abs(x-300)*.35
                    l(glint,3,x,y-6,x+4,y+12)
        # Cheeks and eyes have distinct illustration conventions.
        for s in (-1,1):
            x=269+a+s*(68 if cut in ('anime','rubber') else 77)
            y=ey+(4 if s==1 else 0)
            span=38-(9 if a>30 and s>0 else 0)
            if roundhead:
                o('#ee896d',x+9*s,ey+56,34,19)
                if i in (4,58,66,74,76,81):
                    for j in range(6): o(deep,x+s*12+rng.randrange(-17,17),ey+rng.randrange(46,68),3,3)
            if cut in ('doll','story','doodle','graphic'):
                r={'doll':17,'story':12,'doodle':9,'graphic':14}[cut]
                o(INK,x,y,r,r*1.43)
                o(PAPER,x+4,y-6,r*.35,r*.35)
            elif cut in ('clay','toon','rubber'):
                h=68 if cut=='rubber' else 50 if cut=='toon' else 43
                o(PAPER,x,y,44,h,p)
                o(INK,x+8,y+7,22,h*.62)
                if cut=='rubber':
                    f(PAPER,x+8,y+3,x+31,y-16,x+40,y+6,w=0)
                else: o(PAPER,x+16,y-7,7,7)
            elif cut=='block':
                f(PAPER,x-34,y-12,x+32,y-12,x+32,y+21,x-34,y+21,w=0)
                f(INK,x-10,y-12,x+13,y-12,x+13,y+20,x-10,y+20,w=0)
            elif cut=='geometric':
                o(PAPER,x,y,28,28)
                o(INK,x+7,y-1,15,15)
            else:
                h=16 if i==77 else 28 if cut=='anime' else 13
                f(shadow,x-span-6,y-23,x+span+6,y-23,x+span,y+9,x-span,y+11,w=0)
                f(PAPER,x-span,y,x-13,y-h,x+15,y-h,x+span,y-3,x+18,y+h,x-15,y+h,w=0)
                o('#345260',x+4,y-1,h*.83+2,h)
                o(INK,x+4,y-3,h*.59,h*.79)
                o(PAPER,x+8,y-h*.5,4,4)
                l(INK,p+1,x-span-5,y,x-15,y-h,x+17,y-h,x+span+5,y-3)
                l(deep,3,x-19,y+h+4,x+8,y+h+5,x+30,y+h-5)
                if i==77:
                    f('#ba665c',x-span,y,x-30,y-37,x+span,y-21,x+span,y+3,x,y-6,w=0)
                    l(INK,7,x-span,y-4,x+5,y-7,x+span,y+3)
                    l('#ae3e49',4,x-span+4,y+h,x+1,y+h+7,x+span,y+h)
                if cut in ('artist','painter','comic'):
                    l(deep,2,x-span,y+14,x-10,y+24,x+9,y+24)
            offset=70 if cut in ('toon','rubber') else 54 if cut in ('clay','anime') else 34
            y-=offset+(9 if s==1 and i%3==1 else 0)
            f(mane,x-44*s,y-1,x+20*s,y-17,x+45*s,y-7,x+21*s,y-6,x-33*s,y+13,w=0,r=int(roundhead))
        x=270+a
        if cut in ('clay','toon','doll','rubber','story','doodle'):
            o('#de7951' if cut!='rubber' else INK,x+4,312,34 if cut!='doodle' else 16,27,p if cut!='story' else 0)
            o(lamp,x+12,302,10,6)
        elif cut=='geometric':
            f(shadow,x,191,x+43,316,x-24,316,w=0)
        elif cut=='anime':
            l(deep,4,x,285,x+9,316,x+1,322)
        else:
            f(shadow,x-12,ey-14,x-26,305,x-7,325,x+33,313,x+6,292,w=0)
            f(lamp,x+1,ey-9,x+27,306,x+2,307,w=0)
            l(deep,4,x+12,ey+18,x+33,307,x+16,319,x+5,319)
            l(INK,5,x-23,316,x-12,313,x-2,319)
        if cut in ('rubber','toon') or i in (5,14,38,39,58,64,76):
            f(INK,x-52,353,x-17,358,x+28,353,x+63,341,x+49,377,x+15,396,x-28,387,r=2,w=0)
            f(PAPER,x-45,357,x+50,348,x+27,368,x-27,369,r=1,w=0)
            o('#d2664b',x+9,384,17,6)
        elif cut in ('clay','painter','graphic'):
            f(mane,x-76,368,x-40,330,x-4,328,x+3,338,x+19,327,x+54,341,x+63,367,
              x+25,352,x+1,361,x-38,355,r=1,w=0)
            l(INK,p,x-24,364,x,371,x+29,363)
        elif i==77:
            l(deep,7,x-16,363,x+6,357,x+25,364)
        else:
            l(INK,p+1,x-44,359,x-5,363,x+22,360,x+49,348 if i%4!=1 else 360)
            l(deep,4,x-12,376,x+12,375)
        if cut=='academic' or i in (3,6,13,16,24,26,36,39,42,52,61,64,68,72,78,83):
            for s in (-1,1):
                gx=x+77*s
                if i in (13,24,26,36,39,42,68,78):
                    f('#16283e',gx-70,ey-32,gx+62,ey-32,gx+44,ey+48,gx-50,ey+45,r=1,w=9)
                    l('#799498',8,gx+12,ey-24,gx-25,ey+27)
                    l('#aec0bd',3,gx+24,ey-24,gx-11,ey+27)
                else: o(None,gx,ey+2,60,55,9)
            l(INK,8,x-22,ey-4,x,ey-13,x+22,ey-4)
            l(INK,8,x-130,ey-15,109,247)
        hairpiece(i,hair,f,l,o,mane,glint,p)
        if i==17:
            l(INK,12,135,301,171,319,197,362,260,398)
            l('#8ff5ee',4,135,301,171,319,197,362,260,398)
            o(INK,135,301,12,12)
            o('#d43772',135,301,6,6)
        if i==76:
            for sx in (1,-1):
                gx=270+a+77*sx
                o('#673627',gx,ey,31,34,5)
                o(INK,gx+4,ey,21,28)
                o(PAPER,gx+14,ey-15,10,10)
                o(PAPER,gx-7,ey+17,4,4)
    im=im.rotate((i*7%15)-7,Image.Resampling.BICUBIC,expand=True)
    im=im.crop(im.getbbox())
    return im.resize((width+(i*17%27)-13,height+(i*11%21)-10),Image.Resampling.LANCZOS)


def reversed_pairs(a):
    return [v for pair in reversed(pts(a)) for v in pair]


def hairpiece(i,h,f,l,o,m,g,p):
    if h=='curl':
        for j in range(11):
            a=3.04+j*.327
            x,y=269+157*cos(a),164+93*sin(a)
            radius=44+14*sin(j*13+i)
            o(m,x,y,radius,radius)
            l(g,5,x-radius*.65,y,x-radius*.5,y-radius*.56,x,y-radius*.79,x+radius*.42,y-radius*.65)
        return
    if h=='cap':
        f(m,96,226,79,127,133,61,258,37,403,79,440,187,410,242,355,142,165,170,r=2)
        f('#ad4427',74,171,94,68,175,9,302,2,410,42,455,157,r=3)
        f('#dc6837',70,128,429,95,454,168,79,205,r=1)
        for j in range(19):
            l('#a44328',5,89+j*19,137-j*1.6,98+j*19,191-j*2)
        return
    if h=='bun':
        o(m,228,62,77,57,p)
        l(g,5,172,68,178,48,215,25,253,24)
        l('#e5b35e',13,164,92,286,83)
    if h=='spike':
        f(m,113,255,86,192,106,178,46,124,111,118,75,55,174,90,183,23,215,67,318,1,
          313,55,427,31,390,80,481,87,441,119,467,189,430,255,394,158,358,199,370,137,300,201,
          318,138,206,230,243,155,162,201,165,157,131,186)
        for j in range(5): f(g,136+j*61,96,173+j*57,98,165+j*55,116,w=0)
    elif h in ('shave','crop','flat'):
        f(m,106,243,79,138,106,64,203,32,368,27,436,86,428,221,393,151,357,131,201,145,
          153,187,136,249,r=0 if h=='flat' else 2)
        if h=='shave':
            f(g,96,114,221,132,161,171,127,242,108,211,w=0)
            l(PAPER,6,102,142,163,158)
            f(m,126,89,180,25,308,7,434,27,474,67,390,119,272,96,r=1)
        elif h=='flat': l(g,10,123,88,393,72)
        else:
            for j in range(15): l(g,4,116+19*j,103-(j%3)*15,138+19*j,76-(j%3)*15)
    else:
        f(m,123,264,83,194,88,137,119,97,103,54,184,81,302,21,412,29,486,86,415,86,
          469,112,408,134,424,222,380,130,285,180,180,152,141,211,138,267,r=2)
        for j in range(4):
            l(g,4,111+j*8,172-j*4,144+j*7,123,204+j*12,105+j*3,318+j*7,54+j*7,403,55+j*6)
        f(m,217,130,340,109,281,165,271,216,254,168,r=2,w=0)

def hero(i):
    """Return one independent 800 × 1120 portrait with a transparent surround."""
    if not 1<=i<=83: raise ValueError(i)
    rng=Random(i*711)
    cut,hair,pose=CAST[i-1].split('.')
    skin,shadow,lamp,deep=[
        ('#f2b57f','#cd7458','#ffdb9d','#904d40'),
        ('#f4c597','#d68460','#ffe2b6','#9d5849'),
        ('#eaa36b','#bb6444','#ffd792','#834435'),
        ('#f5c39c','#d48b79','#ffe5c7','#a55a54')][i%4]
    mane,glint=[('#231f25','#5b4242'),('#33242a','#8e5c4c'),('#152237','#425069'),
                ('#4a2d23','#9e5e3c'),('#212127','#494550')][i%5]
    if i in (7,65,68): mane,glint='#9a4422','#e99755'
    face=portrait(i,cut,hair,skin,shadow,lamp,deep,mane,glint,rng)
    canvas=Image.new("RGBA",(800,1120))
    p=CUTS[cut][2]
    h=face.height
    y=h+19
    f,l,o=tools(canvas,p)
    blue,navy,azure,thread=[
        ('#286dbc','#0c336c','#70b4db','#d6e5d7'),
        ('#3a77ab','#163d73','#81b6e0','#fddc8d'),
        ('#355fa7','#142956','#6690c4','#d4e4ee'),
        ('#2874ae','#0b365e','#5ab5cf','#ffeab7'),
        ('#2064a0','#112d5e','#6dadd3','#f6efd9')][i%5]

    # Plaid is constructed in each garment panel's own axes.
    period=66+(i*19%62)
    def panel(coords,angle=0,shade=False,r=1):
        poly=fair(pts(coords),r)
        x0,y0=[int(min(v))-2 for v in zip(*poly)]
        x1,y1=[int(max(v))+3 for v in zip(*poly)]
        w,hp=x1-x0,y1-y0
        mask=Image.new('L',(w,hp))
        ImageDraw.Draw(mask).polygon([(x-x0,y-y0) for x,y in poly],fill=255)
        plaid=Image.new('RGB',(w,hp),blue if not shade else '#24508b')
        dr=ImageDraw.Draw(plaid,'RGBA')
        c,s=cos(radians(angle)),sin(radians(angle))
        d=w+hp
        for direction in (1,-1):
            for z in range(-d,d,period):
                for of,thick,col,amount in [(0,.35,navy,160),(period*.27,.17,azure,160),(period*.34,.04,thread,200),(-period*.22,.03,navy,225)]:
                    a=z+of
                    def xy(t):
                        x,y=(t,a) if direction==1 else (a,t)
                        return w*.5+c*x-s*y,hp*.5+s*x+c*y
                    dr.line([xy(-d),xy(d)],fill=col+f'{amount:02x}',width=max(2,int(period*thick)))
        canvas.paste(plaid,(x0,y0),mask)
        ImageDraw.Draw(canvas).line(poly+poly[:1],fill=INK,width=p,joint="curve")
    bend=-15+i*13%31
    panel([115,y+110,250,y+22,303,y-38,494,y-33,577,y+46,683,y+96,
           669,805,656,979,679,1168,111,1168,139,934],bend*.19,r=0 if cut=='geometric' else 1)
    for sign in (-1,1):
        def mx(x):
            return 400+sign*x
        panel([mx(227),y+68,mx(295),y+86,mx(337),y+148,mx(361),788,
               mx(378),856,mx(363),889,mx(393),974,mx(388),1170,mx(228),1170,
               mx(216),973,mx(211),835,mx(243),700],sign*(-8+bend/5),sign==1,r=2)
        f(navy,mx(237),y+151,mx(250),y+245,mx(231),847,mx(252),896,mx(209),865,mx(187),774,mx(175),668,mx(211),773,w=0)
        f(navy,mx(240),827,mx(354),895,mx(241),862,w=0)
        l(azure,5,mx(232),y+80,mx(297),y+106,mx(325),y+151)
        f(navy,mx(213),941,mx(175),927,mx(70),961,mx(213),912,w=0)
    # Button band and different open necklines.
    open_front=i in (2,4,5,6,9,10,14,17,21,24,26,34,41,42,45,56,58,66,72,76,83)
    a=414+bend
    f(shadow,288,y-172,492,y-165,490,y-50,531,y+38,429,y+184,278,y+48,309,y-33,r=1)
    f(deep,310,y-114,502,y-111,486,y-13,365,y+28,319,y+7,w=0)
    f(skin,378,y+50,463,y+10,490,y-44,516,y+36,432,y+180,w=0)
    if open_front:
        f(PAPER,287,y+51,342,y+95,423,y+117,491,y+94,537,y+30,517,y+264,535,1150,294,1150,328,y+246,r=2)
        l('#a59d90',5,310,y+90,376,y+123,441,y+131,503,y+106)
        l('#c7bead',8,327,975,387,1001,497,994)
        a=303
        panel([482,y+186,509,y+119,553,1130,517,1140],-3,True)
    panel([a-17,y+155,a+14,y+152,a+15,1144,a-24,1144],3,True,r=0)
    for j in range(y+210,1130,108):
        o(PAPER,a,j,11,11,3)
        l(navy,3,a-2,j-3,a+2,j+3)
    panel([226,y+42,292,y-61,311,y+19,394,y+130,289,y+203],32,r=0)
    panel([491,y-59,559,y+20,517,y+190,437,y+124,487,y+38],-26,True,r=0)
    l(azure,4,236,y+43,293,y+189,375,y+131)
    l(azure,4,446,y+129,514,y+178,552,y+20)
    if i==29:
        for j,c in enumerate(('#d29f38','#a84928','#deb341','#0e6169','#efbc43')):
            l(c,16,254+j*9,y+34,304+j*4,y+124-j*10,405,y+154-j*11,
              509-j*5,y+115-j*10,555-j*8,y+18)
        for j in range(13):
            t=3.12-j*.25
            o('#ffe4a0',404+131*cos(t),y+46+98*sin(t),6,6)
    if i in (36,54,61):
        ribbon='#e04835' if i==36 else '#202231' if i==54 else '#de826f'
        f(ribbon,332,y+95,423,y+134,502,y+85,511,y+181,421,y+152,333,y+187,r=1)
        o(ribbon,421,y+138,20,23,4)
    if not open_front:
        panel([481,y+256,609,y+239,611,y+376,549,y+406,485,y+385],42,r=0)
        panel([476,y+248,611,y+234,616,y+277,550,y+307,480,y+289],-4,True,r=0)
        o(PAPER,548,y+282,9,9,2)
    canvas.alpha_composite(face,(400-face.width//2+bend,3))

    # Bent elbow, rolled cuff and hand studies.
    if pose=='cross':
        panel([18,878,187,852,575,931,569,1084,127,1102,19,1066],11,True,2)
        f(skin,232,956,91,946,56,905,79,876,150,861,217,877,146,853,168,831,228,851,300,907,r=2)
        for j in range(3): l(deep,4,84+j*4,887+j*18,140,882+j*17,186,886+j*17)
        panel([196,855,380,874,591,894,713,830,783,928,775,1043,713,1089,183,1002],7,r=2)
        panel([197,852,289,864,257,1027,170,1013],51,True)
        o(PAPER,225,894,10,10,2)
        f(skin,569,914,616,856,715,827,746,852,736,874,749,899,726,919,738,938,713,959,692,976,586,1004,r=2)
        for j in range(3): l(deep,4,733-j*3,869+j*29,671,891+j*29,651,912+j*24)
    if pose in ('cup','point','phone'):
        if i==54:
            skin,shadow,deep,lamp=PAPER,'#cebda5','#5f564a','#fffefd'
        f(shadow,136,905,162,730,288,749,244,922,r=1)
        if pose=='point':
            f(skin,170,800,123,734,115,673,130,625,114,477,126,460,152,460,163,488,181,607,
              205,576,237,591,273,588,304,616,339,642,312,755,249,820,r=2)
            for x1,y1 in [(222,591),(262,596),(301,617)]:
                l(deep,5,x1,y1,x1-24,y1+80,x1-7,y1+96,x1+15,y1+85)
            f(skin,143,712,119,650,145,633,235,635,263,651,248,673,199,679,176,734,r=2,w=p)
            l(lamp,5,131,491,143,568)
        else:
            if pose=='cup':
                f(PAPER,156,591,339,598,300,803,177,788)
                f('#b15a30',165,653,327,665,309,747,169,736,w=0)
                o('#ebb460',264,696,23,23)
                f(INK,139,603,146,569,165,555,332,566,352,581,352,614,r=1)
                l('#78716b',5,152,588,343,599)
            else:
                f('#39485c',158,487,300,464,336,722,184,738,r=1,w=10)
                for x1,y1 in [(183,520),(223,513),(190,557)]: o(INK,x1,y1,16,16,3,'#828fa0')
            f(skin,138,773,103,680,120,636,155,618,237,630,278,657,257,683,287,695,274,716,
              264,723,263,751,240,760,245,785,210,808,183,810,r=2)
            for j in range(3):
                l(deep,5,144,661+j*35,197,661+j*35,263-7*j,684+j*36)
            l(lamp,5,127,653,153,636,207,640)
        panel([94,795,274,836,229,1126,41,1138,36,1033],9,r=2)
        panel([112,777,294,820,267,927,86,881],-26,True)
        o(PAPER,241,859,11,11,3)
        if i%2==0:
            l(INK,33,133,804,272,840)
            o('#edd18e',193,819,38,38,6)
            o(navy,193,819,28,28)
            l(PAPER,4,201,800,193,819,174,823)
    if pose=='pocket':
        panel([33,856,150,881,364,1105,238,1221,20,1049],-29,r=2)
        f(skin,306,1056,361,1027,444,1078,482,1132,311,1159,276,1115,r=2)
        l(deep,5,365,1044,351,1070,419,1116)
        panel([229,953,343,1021,245,1141,151,1086],37,True)
    if i%3==0 or i in (1,8,17,37,51,67,82):
        canvas=canvas.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
    return canvas
