"""G-Class. Parametric geometry in metres, projected by a pinhole camera.

The 83 design studies share a registration plate and silhouette landmarks.
Each has its own styling brief: azimuth, camera height, lens, coachwork,
wheel spokes and radiator grille. All strokes and lettering are procedural.
"""
from math import sin, cos, radians, pi
from random import Random

from PIL import Image, ImageDraw

# body variants: L limousine, C short wheelbase, X trail, S sport,
# B heavy guards, K caricature, V vintage, F angular/faceted.
# grille: V vertical, H horizontal, M mesh, T twin, D dark.
BRIEFS = [
    (28,1.3,9,'V',5,'H'), (37,1.8,11,'L',8,'V'), (41,2.4,18,'C',4,'T'),
    (22,2.5,10,'K',5,'H'), (27,.49,5.6,'S',10,'V'), (44,.91,12,'F',6,'T'),
    (17,1.15,7,'B',7,'M'), (31,2,18,'V',8,'H'), (40,2.8,22,'F',4,'V'),
    (24,2.5,7,'K',3,'H'), (7,1.5,12,'L',10,'V'), (33,1.5,35,'C',6,'T'),
    (0,1.1,14,'V',8,'H'), (23,1.7,6,'X',5,'V'), (39,2,9,'B',5,'H'),
    (13,1.5,10,'C',4,'T'), (18,.46,5.2,'S',12,'D'), (30,.74,5.6,'K',5,'M'),
    (46,6.3,17,'C',6,'V'), (37,1.32,25,'V',3,'T'), (16,2.6,6,'K',5,'D'),
    (26,1.12,8,'C',6,'H'), (35,.81,12,'L',8,'M'), (10,2.55,9,'S',10,'V'),
    (0,2.25,8,'F',3,'T'), (25,.34,7,'S',8,'H'), (32,2.1,25,'K',4,'H'),
    (51,1.5,45,'X',3,'H'), (58,1.2,70,'V',5,'T'), (22,3.8,18,'B',6,'M'),
    (4,1.2,24,'F',8,'V'), (36,2.2,14,'V',9,'T'), (41,3.5,12,'X',10,'V'),
    (45,1.3,20,'L',5,'D'), (29,.7,9,'B',6,'T'), (13,.3,5,'F',5,'V'),
    (7,.55,7,'L',12,'V'), (32,.55,6,'B',8,'H'), (16,.77,5.5,'C',5,'V'),
    (0,1.55,13,'B',4,'V'), (29,3.8,9,'F',6,'M'), (36,.35,7,'X',5,'D'),
    (9,2,7,'C',7,'T'), (48,2.6,35,'S',10,'V'), (31,1.89,6,'K',4,'H'),
    (17,2,9,'F',5,'T'), (23,.87,8,'L',9,'V'), (39,1.31,18,'V',6,'M'),
    (50,.9,35,'C',4,'T'), (12,1.3,12,'X',8,'H'), (54,1.1,40,'L',7,'T'),
    (31,2.73,9,'S',10,'V'), (46,1.62,13,'B',8,'M'), (10,.79,5.9,'K',3,'T'),
    (22,.56,7,'V',6,'H'), (34,1.65,8,'L',5,'T'), (42,2,50,'F',5,'H'),
    (37,2.34,8,'K',4,'V'), (27,1.47,6.5,'X',6,'M'), (40,1.76,16,'S',8,'H'),
    (16,3.11,7,'C',6,'T'), (28,2.6,10,'B',5,'V'), (49,1.23,80,'V',5,'D'),
    (25,1.68,6.6,'K',7,'H'), (36,1.13,9,'C',4,'T'), (42,1.28,12,'K',5,'H'),
    (32,2.43,10,'L',10,'M'), (29,1,16,'F',4,'V'), (24,2.2,14,'V',6,'H'),
    (16,.71,6.8,'B',8,'V'), (38,2.9,17,'L',9,'T'), (8,2.1,8,'X',6,'H'),
    (37,1.46,22,'S',6,'M'), (29,2.55,8,'C',7,'H'), (45,4.2,11,'V',8,'H'),
    (18,1.21,6,'K',6,'V'), (24,.68,9,'V',4,'M'), (35,1.2,10,'B',8,'T'),
    (32,1.76,7,'K',3,'T'), (40,1.63,20,'C',5,'V'), (22,1,7,'K',4,'D'),
    (20,3.25,8,'C',6,'M'), (33,1.53,7,'S',10,'V'),
]


def wagen(i):
    if i < 1 or i > len(BRIEFS):
        raise ValueError('Style must be between 1 and 83')
    az, elev, d, body, spokes, grille = BRIEFS[i-1]
    rng = Random(i)
    line_art = i in (1, 15, 16, 20, 33, 44, 52, 59, 60, 64, 79)
    flat = i in (3, 6, 9, 12, 20, 25, 27, 28, 29, 34, 36, 40, 42, 49, 51, 57, 63, 68, 80)
    rugged = body in 'XB'
    cute = body == 'K'
    sport = body == 'S'
    thin = 1.6 if line_art else 5.2 if flat or cute else 2.8
    # floor, glass line, roof, length, wheel radius
    floor, belt, roof, L, r = {
        'L': (.34,1.32,2,4.79,.415), 'C': (.35,1.27,1.98,3.62,.415),
        'X': (.52,1.48,2.17,4.45,.51), 'S': (.235,1.22,1.82,4.58,.41),
        'B': (.41,1.36,2.04,4.56,.46), 'K': (.36,1.49,2.48,3.31,.51),
        'V': (.37,1.3,2.04,4.27,.41), 'F': (.33,1.28,1.9,4.13,.435)
    }[body]
    if az>40:
        # Keep a generous front plane for the registration even on a long lens.
        az = 32 + (az % 8)
    a = radians(az)
    ca, sa = cos(a), sin(a)
    tilt = (elev-1)/d
    ink = '#080a11'
    black = '#131722'
    base = '#1c212b'
    shade = '#2c3441'
    face = '#353f4d'
    steel = '#697a89'
    chrome = '#bbccd0'
    lamp = '#fff9e4'
    amber = '#ffa444'
    glass, sky = rng.choice([('#304957','#819da2'),('#304051','#8599b0'),
                             ('#38343e','#b7a191'),('#263948','#6b92a2')])
    if line_art:
        steel, chrome = '#83919c','#d6e0d9'
    if i in (20, 44, 60, 79):
        base, black, face, shade = '#262d39','#0e1016','#414b55','#333e47'
        thin = 3.2
    if i in (28, 34, 49, 51, 63):
        base = black = face = shade = glass = ink
        steel, chrome, sky = ('#706550','#e7c89c','#4f4a45')
    if i in (13,31,32,37,43,77):
        chrome, steel = '#fadd9c','#ad8752'
    if i in (17,26,46):
        chrome, amber, lamp, sky = '#61daf1','#ed549b','#b6fbff','#635489'
    strokes = []
    def project(p):
        x,y,z = p
        horizon = x*sa+(z-L/2)*ca
        f = d / (d + horizon - tilt*(y-1))
        return f*(x*ca-(z-L/2)*sa), f*(1-y-tilt*horizon)

    def form(points, color=None, outline=None, width=thin):
        strokes.append(([project(p) for p in points], color, outline, width))

    def line(points, color=chrome, w=thin):
        form(points, None, color, w)

    def across(x1,x2,y1,y2,z,c,o=None,w=thin):
        form([(x1,y1,z),(x2,y1,z),(x2,y2,z),(x1,y2,z)],c,o,w)

    def side(y1,y2,z1,z2,x,c,o=None):
        form([(x,y1,z1),(x,y2,z1),(x,y2,z2),(x,y1,z2)],c,o)

    def top(z1,z2,x1,x2,y,c,o=None):
        form([(x1,y,z1),(x2,y,z1),(x2,y,z2),(x1,y,z2)],c,o)

    def circular(x,y,z,rad,c,o=None,w=thin,plane='front',n=None):
        n = n or (10 if body=='F' else 48)
        pts = [(rad*cos(j*2*pi/n), rad*sin(j*2*pi/n)) for j in range(n)]
        form([(x+u,y+v,z) if plane=='front' else (x,y+v,z+u) for u,v in pts],c,o,w)

    def wheel(z, near=True):
        x = -1.055 if near else .71
        def disc(rad,c,o=None,w=thin):
            circular(x,r,z,rad*r,c,o,w,'side')
        disc(1,ink,ink)
        if not near or d*sa <= 1.055:
            return
        disc(.96,black,shade,2)
        disc(.91,ink,shade,2)
        rim = .81 if sport else .59 if rugged else .71
        if not flat:
            for j in range(32):
                phi = j*pi/16
                line([(x,r+r*t*sin(phi+u),z+r*t*cos(phi+u))
                      for t,u in [(.94,0),(.99,.035)]],face,3 if rugged else 1.5)
        disc(rim,black,steel,4)
        disc(rim*.89,face,ink)
        if sport or rugged:
            side(r-.14,r+.11,z+.11,z+.20,x,'#d14e32')
        for j in range(spokes):
            phi = j*2*pi/spokes
            span = .72/spokes
            form([(x,r+r*t*sin(phi+u),z+r*t*cos(phi+u)) for t,u in [
                (.10,-span*2),(rim,-span),(rim,span),(.16,span*2)]],
                steel if body in 'LCV' else black, chrome if sport else shade, 1.5)
        disc(.22,shade,ink)
        disc(.12,ink,steel,2)
        if not flat:
            for j in range(5):
                phi = j*2*pi/5
                circular(x,r+.17*r*sin(phi),z+.17*r*cos(phi),.012,chrome,plane='side',n=6)

    def tyre(z,near):
        x = -1.055 if near else .71
        for j in range(26):
            pts = []
            for t,xx in [(j,x),(j,x+.33),(j+1,x+.33),(j+1,x)]:
                phi = pi*(.48+t/25)
                pts.append((xx,r+r*sin(phi),z+r*cos(phi)))
            form(pts,ink if not rugged or j%2 else base)
            if not flat and j%2:
                line(pts[:2],shade,2)
        wheel(z,near)
    zf, zr = (.78, L-.72)
    # chassis, running boards, spare wheel
    if az>16:
        tyre(zr,False)
    tyre(zf,False)
    if az>10:
        for z in [zr,zf]:
            across(-.86,.86,r*.56,r*1.11,z,ink)
        side(r*.58,floor+.1,zf,zr,-.82,ink)
        top(zf,zr,-.81,.81,r*.58,ink)
    side(floor-.05,belt,.06,L,-.88,ink,ink)
    across(-.94,.94,floor-.05,belt,.05,ink,ink)
    if az>12 and body in 'VXLBC':
        side(floor+.19,belt+.11,L-.05,L+.22,-.4,black,ink)
        side(floor+.28,belt,L+.17,L+.22,-.4,shade)
    # Greenhouse. Keep the rear, side and windshield on separate planes.
    cab = 1.17 if body in 'KC' else 1.39
    rake = .12 if body in 'XV' else .34 if sport else .21
    lip = cab+rake
    s0 = -.875
    form([(s0,belt,cab),(s0,roof,lip),(s0,roof,L),
          (s0,roof-.06,L),(s0,belt,L)],black,ink)
    top(lip,L,-.875,.875,roof,shade,ink)
    if elev>roof:
        for j in range(-3,4):
            line([(j*.2,roof,lip+.2),(j*.2,roof,L-.18)],steel,2)
        if sport or body=='L':
            top(lip+.1,lip+1.15,-.66,.66,roof,glass,ink)
    if rugged:
        for x in [.81,-.81]:
            for z in [lip+.05,L-.1]:
                line([(x,roof,z),(x,roof+.12,z)],ink,8)
            line([(x,roof+.12,L-.04),(x,roof+.12,lip)],ink,12)
            line([(x,roof+.135,L-.04),(x,roof+.135,lip)],steel,2)
        across(-.82,.82,roof+.02,roof+.13,lip,ink)
        for j in range(15):
            across(-.77+j*.104,-.7+j*.104,roof+.045,roof+.105,lip,lamp if body=='B' else steel)
    joints = [cab,cab+1.05,L] if body in 'CK' else [cab,cab+1.01,L-.95,L]
    for j,(start,end) in enumerate(zip(joints,joints[1:])):
        z1,z2 = start+.06,end-.065
        z3 = z1+(rake if j==0 else .03)
        ya, yb = belt+.045, roof-.1
        form([(s0,ya,z1),(s0,yb,z3),(s0,yb,z2),(s0,ya,z2)],glass,ink,6)
        form([(s0,ya,z1),(s0,yb,z3),(s0,yb,z2),(s0,yb-.12,z2)],sky)
        line([(s0,ya,z1),(s0,yb,z3),(s0,yb,z2)],steel,2)
        if not flat:
            line([(s0,yb,z3+.12),(s0,ya,z3+.3)],sky,6)
    line([(s0,roof,L),(s0,roof,lip)],chrome,3)
    form([(-.875,belt,cab),(.875,belt,cab),(.875,roof,lip),(-.875,roof,lip)],black,ink)
    lo, hi = belt+.04,roof-.08
    pane = [(-.815,lo,cab),(.815,lo,cab),(.78,hi,lip),(-.78,hi,lip)]
    form(pane,glass,steel,3)
    if not flat:
        for x in [-.48,.46]:
            across(x-.16,x+.16,lo,lo+(hi-lo)*.54,cab,shade)
            across(x-.115,x+.115,lo+(hi-lo)*.49,lo+(hi-lo)*.72,cab,shade)
        circular(-.46,lo,cab,.17,None,ink,5)
    form([pane[3],pane[2],(.81,hi-.1,lip),(-.81,lo+.09,cab)],sky)
    form([(-.71,hi-.02,lip),(-.41,hi-.02,lip),(-.76,lo+.07,cab),(-.8,lo+.07,cab)],chrome)
    if body in 'KCSL':
        form([(.60,hi-.03,lip),(.72,hi-.03,lip),(.35,lo+.03,cab),(.23,lo+.03,cab)],sky)
    across(-.11,.11,hi-.1,hi-.04,lip,ink)
    line([(-.85,roof-.02,lip),(.85,roof-.02,lip)],steel,3)
    for x in [-.69, .03]:
        line([(x,lo+.08,cab),(x+.65,lo+.035,cab)],ink,5)
        line([(x+.29,lo+.053,cab),(x+.61,lo-.04,cab)],ink,4)
    for k in [1,-1]:
        line([(k*.84,belt+.08,cab),(k*1.075,belt+.16,cab)],black,12)
        across(k*.93,k*1.195,belt+.12,belt+.305,cab,black,ink)
        across(k*.97,k*1.17,belt+.235,belt+.27,cab,steel)
        across(k*.96,k*1.19,belt+.155,belt+.18,cab,amber if sport else chrome)
    # Hard shoulder line, doors, exposed hinges, rocker trim.
    side(floor,belt,0,L,-.93,base,ink)
    side(belt-.03,belt,.01,L,-.93,steel)
    side(belt-.17,belt-.08,.07,L-.04,-.93,shade)
    side(floor,floor+.14,.12,L,-.93,black)
    side(floor-.035,floor+.02,zf,zr,-1.02,steel,ink)
    line([(-1.02,floor+.015,zf),(-1.02,floor+.015,zr)],chrome,3)
    for z in joints[:-1]:
        line([(-.93,floor,z),(-.93,belt,z)],ink,4)
        if z!=joints[0]:
            side(belt-.185,belt-.125,z-.35,z-.08,-.93,ink)
            line([(-.93,belt-.13,z-.33),(-.93,belt-.13,z-.105)],steel,3)
        for y in [floor+.23,belt-.19]:
            side(y,y+.07,z-.048,z+.035,-.93,face,ink)
    if len(joints)==3:
        line([(-.93,belt-.155,joints[1]-.34),(-.93,belt-.155,joints[1]-.08)],chrome,5)
    side(belt-.34,belt-.25,0,L,-.93,ink)
    side(belt-.29,belt-.275,0,L,-.93,steel)
    for z in ([zr,zf] if az>12 else [zf]):
        arch = [(z+dz*(r+.10),r+dy*(r+.10)) for dz,dy in
                [(-1,-.28),(-1,.50),(-.67,.96),(.69,.96),(1,.5),(1,-.28)]]
        if d*sa > 1.055:
            form([(-1.02,y,u) for u,y in arch],ink)
        tyre(z,True)
        if d*sa <= 1.055:
            continue
        rim = [(-1.09,y,u) for u,y in arch]
        for u,v in zip(rim,rim[1:]):
            form([u,v,(-.92,*v[1:]),(-.92,*u[1:])],shade)
        form(rim+[(-1.09,y-.085,z+(u-z)*.88) for u,y in reversed(arch)],base,ink)
        line(rim,steel,5)
        line(rim[2:4],chrome,3)
    # Hood with pressed creases, raised indicators.
    nose = belt-.06
    form([(-.94,nose,0),(.94,nose,0),(.92,belt,cab),(-.92,belt,cab)],face if elev>nose else base,ink)
    if elev>nose:
        form([(-.64,nose,.015),(.64,nose,.015),(.71,belt,cab),(-.71,belt,cab)],base)
    for k in (-1,1):
        if elev>nose:
            line([(k*.65,nose,.01),(k*.71,belt,cab-.04)],steel,4)
        across(.69*k,.855*k,nose,nose+.062,.12,amber,ink)
        line([(.705*k,nose+.053,.12),(.83*k,nose+.053,.12)],lamp,2)
    # Front clip
    joint = floor+(nose-floor)*.43
    center = (nose+joint)/2
    across(-.96,.96,joint,nose,0,base,ink)
    across(-.95,.95,nose-.035,nose,0,steel)
    across(-.94,.94,nose-.023,nose-.015,0,chrome)
    across(-.555,.555,joint+.015,nose-.05,0,ink,steel)
    if grille == 'V':
        for j in range(-6,7):
            x = j*.082
            across(x-.014,x+.014,joint+.045,nose-.076,0,steel)
            line([(x-.014,joint+.045,0),(x-.014,nose-.08,0)],chrome,2)
    elif grille == 'M':
        for j in range(12):
            x = j*.086-.5
            for k in range(5):
                y = joint+.082+k*.073
                form([(x-.03,y,0),(x,y+.024,0),(x+.03,y,0),(x,y-.024,0)],steel)
        across(-.55,.55,center-.03,center+.03,0,chrome)
    else:
        for j in {'H':[-1,0,1], 'T':[-.5,.5], 'D':[0]}[grille]:
            y = center + .12*j
            across(-.53,.53,y-.028,y+.028,0,steel if grille!='D' else shade)
            line([(-.53,y+.022,0),(.53,y+.022,0)],chrome,4)
    # Three-pointed star. The ring and radial facets share a centre.
    R = .205 if cute else .175
    circular(0,center,0,R,ink,chrome,7)
    circular(0,center,0,.026,chrome)
    for j in range(3):
        t = 2*pi*j/3
        tip = (R*sin(t),center+R*cos(t),0)
        foot = (.026*sin(t+pi/2),center+.026*cos(t+pi/2),0)
        form([(0,center,0),tip,foot],steel)
        form([(-foot[0],2*center-foot[1],0),tip,(0,center,0)],lamp)
    for k in (-1,1):
        x = k*.755
        radius = .206 if cute else .15 if sport else .171
        circular(x,center,0,radius+.025,ink,shade,4)
        circular(x,center,0,radius,glass,chrome,3)
        circular(x,center,0,radius*.84,shade,lamp,10 if not flat else 8)
        if not flat:
            circular(x,center,0,radius*.61,ink,steel,3)
        circular(x,center+.018,0,radius*(.52 if cute else .42),lamp)
        if not cute:
            line([(x-radius*.71,center-.042,0),(x+radius*.71,center-.042,0)],chrome,3)
        if body in 'VSXB':
            across(x-.14,x+.14,joint+.023,joint+.05,0,amber)
    # Bumper, skid plate, vents, guards.
    across(-1.005,1.005,floor,joint,-.055,black,ink)
    across(-1.005,1.005,joint-.055,joint,-.055,face,ink)
    across(-.57,.57,floor+.05,joint-.087,-.055,ink,shade)
    across(-.51,.51,floor-.015,floor+.045,-.055,steel,ink)
    for k in (-1,1):
        across(.60*k,.932*k,floor+.06,joint-.085,-.055,ink,steel)
        if body in 'VCK':
            circular(k*.77,(floor+joint)/2,-.055,.066,lamp,steel)
        else:
            for j in range(3):
                y = floor+.108+j*.061
                line([(.63*k,y,-.055),(.90*k,y,-.055)],steel,3.5)
        if rugged:
            line([(.57*k,floor-.02,-.08),(.57*k,center-.08,-.08),
                  (.48*k,center+.16,-.08)],ink,20)
            line([(.56*k,floor,-.08),(.56*k,center-.08,-.08),
                  (.47*k,center+.16,-.08)],steel,4)
    # Plate glyphs drawn as paths on the same plane, including 777 / RUS.
    pw = min(.55,.426+az*.0025)
    py = (floor+joint)/2
    def plate(u,v):
        return ((u-.5)*2*pw,py+(.5-v)*.231,-.095)
    form([plate(x,y) for x,y in [(0,0),(1,0),(1,1),(0,1)]], '#faf9ec',ink,5)
    line([plate(.728,0),plate(.728,1)],ink,2.6)
    paths = {
        '7': [(0,0),(1,0),(.28,1)],
        'A': [(0,1),(.41,0),(.59,0),(1,1),(.87,.64),(.14,.64)],
        'R': [(0,1),(0,0),(.9,0),(1,.48),(0,.48),(.47,.48),(1,1)],
        'U': [(0,0),(0,1),(1,1),(1,0)],
        'S': [(1,0),(0,0),(0,.5),(1,.5),(1,1),(0,1)],
    }
    def letter(c,x,y,ww,hh,sw):
        line([plate(x+u*ww,y+v*hh) for u,v in paths[c]],ink,sw)
    for j,c in enumerate('A777AA'):
        letter(c,.038+.113*j,.17 if c=='7' else .29,.083,.66 if c=='7' else .54,6.0)
    for j,c in enumerate('777'):
        letter(c,.76+.074*j,.14,.052,.39,4.2)
    for j,c in enumerate('RUS'):
        letter(c,.752+.044*j,.65,.028,.17,1.7)
    for j,color in enumerate(['#cbd2d6','#2c4f98','#d33134']):
        line([plate(.895,.65+.08*j),plate(.963,.65+.08*j)],color,2.2)

    # Fit the projected geometry after framing, then supersample once.
    xs,ys = zip(*(p for shape,*_ in strokes for p in shape))
    scale = 2
    canvas = Image.new('RGBA',(1000*scale,640*scale))
    draw = ImageDraw.Draw(canvas)
    left,right,up,down = min(xs),max(xs),min(ys),max(ys)
    for pts,fill,border,weight in strokes:
        coords = [((13+974*(x-left)/(right-left))*scale,
                   (13+614*(y-up)/(down-up))*scale) for x,y in pts]
        if fill:
            draw.polygon(coords,fill)
        if border:
            draw.line(coords+coords[:1] if fill else coords,border,
                      max(1,round(scale*weight)),joint='curve')
    return canvas.resize((1000,640),Image.Resampling.LANCZOS)
