"""Сцена «Скала», 10 секунд, 24 к/с: Аста и Либе идут по каньону, Аста достаёт катану и разрубает скалу.
Четыре плана, все движения на единицах и с разгоном/торможением, без монтажных рывков."""
import math
import numpy as np
from ..timeline import shot
from ..mathx import fbm, ramp_color, h1, jit, keys, smooth, ease_out, ease_in, ss, lerp
from ..pen import sway, bulge
from ..rig import walk, speed_of, mass, limb
from ..scenery import rock, smoke, speed
from ..anatomy import poly
from .. import cast as K
from ..cast import C

PERIOD, STRIDE = 26, 80                       # кадров на полный шаг, полушаг
SUN = (930, 300)
ROCKS = ((0, '#4a2a26'), (.3, '#7d4a35'), (.55, '#a96d47'), (.8, '#cf9a65'), (1, '#edc68e'))


# --------------------------------------------------------------------------- декорации
def sky(p, f, sun=SUN):
    y, x = np.mgrid[0:1:180j, 0:1:320j]
    g = np.clip(y * 1.25, 0, 1); p.image(ramp_color(g, [(0, '#3f5f86'), (.35, '#7f93a8'), (.6, '#e0b48c'), (.8, '#f6cf94'), (1, '#f8dca8')]))
    v = fbm(320, 180, 60, 21, ox=f * .004, sx=2.6, warp=1.1, octaves=5); m = ss(.5, .62, v) * (1 - y * .9)
    p.image(ramp_color(np.clip((v - .5) * 5 + y * .4, 0, 1), [(0, '#c98f7c'), (.5, '#f0c49b'), (1, '#fff0cf')]), alpha=m * .85)
    p.oval(*sun, 260, 260, '#ffd58a', a=.5, blur=70, blend='Screen'); p.oval(*sun, 52, 52, '#fff6dc', blur=3)


def mesas(p, x, y, c, seed, step, h, k=1.):
    """Гряда столовых гор; x — прокрутка."""
    i0 = int(math.floor(x / step)) - 1
    for i in range(i0, i0 + int(1500 / step) + 4):
        X = i * step - x; w = step * (.55 + .5 * h1(i, seed)); H = h * (.45 + .75 * h1(i, seed + 1)); d = w * .12
        pts = [(X - w * .62, y), (X - w * .5, y - H * .5), (X - w * .42, y - H * .56), (X - w * .36, y - H), (X + w * .2, y - H * (1 + .05 * jit(i, seed))), (X + w * .34, y - H * .93), (X + w * .4, y - H * .5), (X + w * .56, y - H * .42), (X + w * .7, y)]
        p.fill(poly(pts), c[0]); q = [(a, b) for a, b in pts[:4]] + [(X - w * .2, y - H * .97), (X - w * .26, y - H * .5), (X - w * .1, y)]
        p.fill(poly(q), c[1])
        for j in range(3): t = .25 + .22 * j; p.lines(f'{X - w * .3:.1f},{y - H * t:.1f} {X:.1f},{y - H * (t + .02):.1f} {X + w * .36:.1f},{y - H * (t - .01):.1f}', 3 * k, c[1])


def ground(p, y0, scroll, v0=.45, v1=1.35, seed=3):
    """Земля в перспективе: камни и трещины едут тем быстрее, чем ближе к камере."""
    p.fill(f'-40,{y0}! 1320,{y0}! 1320,760! -40,760!', ('lin', 0, y0, 0, 740, '#d9a26c', '#b97b4d', '#7c4c34'))
    for i in range(70):
        z = h1(i, seed) ** 1.5; y = y0 + 6 + (735 - y0) * z; s = lerp(v0, v1, z); W = 1700
        x = (h1(i, seed + 1) * W * 3 - scroll * s) % W - 200; r = lerp(5, 34, z) * (.5 + h1(i, seed + 2))
        if i % 3: p.lines(f'{x:.1f},{y:.1f} {x + r * 2.2:.1f},{y + r * .16:.1f} {x + r * 4.4:.1f},{y - r * .05:.1f}', 1.5 + 3.5 * z, '#8a563a', a=.7)
        else:
            p.oval(x + r * .3, y + r * .28, r * 1.35, r * .3, '#5a3428', a=.45, blur=2)
            p.fill(f'{x - r:.1f},{y + r * .25:.1f}! {x - r * .8:.1f},{y - r * .4:.1f}! {x - r * .1:.1f},{y - r * .75:.1f}! {x + r * .7:.1f},{y - r * .45:.1f}! {x + r:.1f},{y + r * .25:.1f}!', '#8d583c', 1 + 2 * z, '#3b211b')
            p.fill(f'{x - r * .1:.1f},{y - r * .75:.1f}! {x + r * .7:.1f},{y - r * .45:.1f}! {x + r:.1f},{y + r * .25:.1f}! {x + r * .2:.1f},{y - r * .1:.1f}!', '#d39a68')


def canyon(p, f, scroll, horizon=540, near=True):
    sky(p, f); mesas(p, scroll * .05 + 300, horizon + 6, ('#c99a86', '#b48377'), 5, 330, 190); mesas(p, scroll * .14 + 90, horizon + 8, ('#b9785a', '#8f5546'), 11, 470, 290, 1.4)
    ground(p, horizon, scroll)


BOULDER = '-310,8! -345,-110 -292,-205! -318,-300 -236,-405! -205,-520 -92,-572! 10,-640 128,-590! 214,-548 232,-430! 318,-330 290,-210! 352,-100 322,8!'
CA, CB = (-460, -462), (460, -168)           # линия разреза в координатах скалы


def boulder(p, x, y, s=1., slide=None, glow=0.):
    """Скала; slide=None — целая, иначе (сдвиг вдоль среза, падение, поворот) верхней половины."""
    def body():
        with p.clip(BOULDER):
            rock(p, (-360, -660, 360, 20), 64, ROCKS, .9, 40)
            p.fill('-360,20! -360,-420! -236,-405! -150,-300! -205,-180! -110,-60! -150,20!', '#4a2a2c', a=.5); p.fill('-92,-572! 10,-640 128,-590! 70,-520! -20,-500!', '#c98a56'); p.fill('232,-430! 318,-330 290,-210! 352,-100 322,8! 240,8! 262,-120! 214,-230! 246,-330!', '#ffe0a6', a=.4)
            p.lines('-92,-572 -20,-500 -60,-390 10,-300|-236,-405 -150,-300 -205,-180 -110,-60 -150,10|128,-590 70,-520 120,-400 214,-230|10,-300 90,-190 60,-60 110,10|-292,-205 -205,-180|214,-230 290,-210|-60,-390 -150,-300', 7, '#3a201d'); p.lines('60,-360 110,-340 130,-300|-30,-180 -60,-130 -40,-90|170,-120 200,-90 190,-40', 4, '#3a201d')
        p.ink(BOULDER, 7, '#2a1715', closed=True)
    with p.move(x, y, s, 0, (0, 0)):
        p.oval(20, 6, 390, 34, '#3b211b', a=.55, blur=10)
        if slide is None: body()
        else:
            up = f'{CA[0]},{CA[1]}! {CB[0]},{CB[1]}! 460,-900! -460,-900!'; lo = f'{CA[0]},{CA[1]}! {CB[0]},{CB[1]}! 460,60! -460,60!'
            with p.clip(lo): body()
            u = np.array(CB, 'f8') - CA; u /= np.hypot(*u); d = u * slide[0]
            if slide[0] > 2:      # гладкий светлый срез
                p.fill('-262,-399! 262,-231! 214,-282 80,-346 -90,-402 -200,-420!', '#f3cf9b', 5, '#2a1715'); p.lines('-190,-398 -40,-368 120,-306|-90,-360 40,-330 190,-268', 3, '#c98f5f')
            with p.move(d[0], d[1] + slide[1], 1, slide[2], (60, -330)):
                with p.clip(up): body()
                p.lines('-268,-401 262,-231', 7, '#2a1715', taper=(0, 0))
            if glow > 0:
              with p.clip(BOULDER): p.ink(f'{CA[0]},{CA[1]} 0,-315 {CB[0]},{CB[1]}', 34 * glow, '#bfe6ff', a=.7, blur=12, blend='Screen', taper=(.3, .3)); p.ink(f'{CA[0]},{CA[1]} 0,-315 {CB[0]},{CB[1]}', 11 * glow, '#ffffff', taper=(.3, .3))


def shadow(p, x, y, w): p.oval(x, y, w, w * .13, '#3b1f1b', a=.5, blur=5)


def stride(ph, x, gy, lean=3., arm=1.):
    """Поза ходьбы: стопы по циклу, таз и плечи в противофазе."""
    n, q = walk(ph, STRIDE), walk(ph + .5, STRIDE); s = math.cos(ph * 2 * math.pi)
    return dict(hip=(x, gy - 291 + 7 * math.cos(ph * 4 * math.pi + .5)), lean=lean, head=1.2 * math.sin(ph * 4 * math.pi), handN=np.array((-62 * s * arm + 14, 150 - 14 * abs(s))), handF=np.array((58 * s * arm + 14, 150 - 14 * abs(s))),
                footN=(x + n[0], gy + n[1], n[2]), footF=(x + q[0], gy - 7 + q[1], q[2]), wristN=90 + 22 * s, breath=1.5 * math.sin(ph * 6.283))


# --------------------------------------------------------------------------- 1. идут вдвоём
@shot('walk', 0, 84, '0:0,6,1.0 83:-26,-8,1.09', shutter=0, ca=.7, glow=.16, glow_at=205, vig=.22, grain=1.)
def walk_shot(p, f, n):
    S = .78; v = speed_of(STRIDE, PERIOD) * S; sc = f * v
    canyon(p, f, sc)
    boulder(p, 1560 - sc * .55, 566, .78)
    gy = 668; wind = 10 * math.sin(f * .13) - 16
    shadow(p, 345, gy - 22, 120); shadow(p, 640, gy, 135)
    with p.move(0, 0, S, 0, (0, 0)): K.liebe(p, stride(f / PERIOD + .3, 440, (gy - 22) / S, 1, .75), wind, .25 + .35 * smooth((f - 30) / 12), blink=blink(f, 52), f=f)
    with p.move(0, 0, S, 0, (0, 0)): K.asta(p, stride(f / PERIOD, 815, gy / S), wind, 'set', blink=blink(f, 24))
    if p.fx:                                       # пыль из-под пяток и песок на ветру
        for j in range(6):
            t0 = j * PERIOD / 2 + 2; a = f - t0
            if 0 <= a < 16: smoke(p, 690 - a * v, gy - 4, 16 + a * 1.4, '#e8c296', '#c4946a', a, j, .5 * (1 - a / 16), 5)
        for i in range(9): X = (h1(i, 7) * 3000 - f * (11 + 6 * h1(i, 8))) % 1500 - 100; Y = 430 + 280 * h1(i, 9); p.ink(f'{X:.1f},{Y:.1f} {X + 60:.1f},{Y - 5:.1f} {X + 130:.1f},{Y + 2:.1f}', 2.4, '#ffe9c4', a=.45)


def blink(f, *at):
    return max([max(0, 1 - abs(f - a) / 2.6) for a in at] + [0])


# --------------------------------------------------------------------------- 2. остановились
@shot('pair', 84, 126, '84:-14,4,1.03 125:12,-4,1.09', shutter=0, ca=.8, glow=.14, glow_at=205, vig=.25, grain=1.)
def pair_shot(p, f, n):
    with p.layer(blur=5):
        sky(p, f, (640, 250)); mesas(p, 420, 640, ('#c99a86', '#b48377'), 5, 420, 330); mesas(p, 200, 760, ('#b9785a', '#8f5546'), 11, 620, 460, 2)
    w = 12 * math.sin(n * .16) - 14; br = 3 * math.sin(n * .15)
    # Либе справа, повернулся к Асте
    lt = keys(n, (0, 0), (10, 0), (20, 1)); p.ink_color = '#050406'
    with p.move(58, br * .8):
        p.fill('1010,420! 1120,250 1210,170! 1260,300 1300,330! 1300,740! 1040,740!', '#1f1b24', 6); p.lines('1040,430 1130,300 1206,184|1110,340 1200,470 1290,600', 5, '#443d4e'); p.fill('760,560! 690,480 640,420! 610,520 560,560! 600,600 600,680! 700,700!', '#17141b', 6)
        mass(p, ['780,470! 960,466! 980,560! 760,566!'], C['lskin'], C['lskin2'], 5, (-10, 8))
        mass(p, ['770,548! 700,574 650,620 628,740! 1130,740! 1104,628 1046,574 972,544! 900,596 840,590'], '#2a2630', '#121015', 6, (-12, -10))
        p.fill('772,540! 830,566 910,568 972,536! 1000,580 960,620! 950,660 924,694! 910,640 886,626! 872,680 846,712! 838,650 812,628! 790,660 768,668! 772,620 748,590!', C['lskin'], 5); p.fill('936,470! 962,476! 958,530! 980,580! 952,640! 936,600! 944,550! 930,510!', '#0b090c'); p.fill('800,500! 816,500! 822,560! 812,610! 796,560!', '#0b090c')
    K.liebe_head(p, (942, 500 + br), .92, lerp(2, -7, lt), -w, lt, blink=blink(n, 8), look=lerp(0, -6, lt), flip=True)
    # Аста ближе к камере
    p.ink_color = C['line']; t = keys(n, (0, 0), (22, 0), (30, 1))
    with p.move(0, br):
        mass(p, ['250,520! 440,500! 470,640! 230,650!'], C['skin'], C['skin2'], 5, (12, 12)); p.lines('300,560 330,610 372,640|432,560 412,610', 4)
        mass(p, ['60,740! 66,664 112,612 196,592! 250,640 250,740!'], C['skin'], C['skin2'], 5.4, (12, -8))
        mass(p, ['196,590! 250,560! 290,640 370,672 440,640 466,566! 520,590 556,640 566,740! 170,740! 176,660'], C['shirt'], C['shirt2'], 5.4, (14, -8)); mass(p, ['520,590! 580,612 610,664 616,740! 566,740! 556,650'], C['skin'], C['skin2'], 5, (10, -8))
        p.lines('330,690 370,704 420,690|230,660 250,700 244,740', 4); p.hatch('230,690,70,8,26,34|500,680,60,7,24,30', 2.4, '#7d7270', seed=8)
    K.asta_head(p, (352, 560 + br), .86, lerp(1, -3, t), w, 'smirk' if n >= 25 else 'set', blink=blink(n, 14), look=lerp(4, 0, t))
    if p.fx:
        for i in range(14): X = (h1(i, 7) * 2600 - f * (9 + 7 * h1(i, 8))) % 1500 - 100; Y = 60 + 640 * h1(i, 9) + 8 * math.sin(f * .2 + i); p.oval(X, Y, 3 + 4 * h1(i, 4), 2.4 + 3 * h1(i, 4), '#ffe2b0', a=.6, blur=1.5)


# --------------------------------------------------------------------------- 3. рука на рукояти
@shot('grip', 126, 156, '126:0,0,1.02 155:-8,-6,1.1', shutter=0, ca=.9, glow=.2, glow_at=200, vig=.32, grain=1.)
def grip_shot(p, f, n):
    p.ink_color = C['line']
    with p.layer(blur=8): sky(p, f, (1010, 200)); mesas(p, 100, 760, ('#b9785a', '#8f5546'), 11, 700, 520, 2)
    br = 2 * math.sin(n * .2)
    # бок: рубаха, пояс, штаны
    mass(p, ['-40,-40! 560,-40! 540,120 566,260 600,400! -40,470!'], C['shirt'], C['shirt2'], 7, (26, -14)); p.lines('120,40 160,180 150,330|320,-20 350,130 330,280|470,60 480,170 510,260|40,250 130,330 260,360', 5); p.hatch('240,140,70,10,40,60|60,120,80,8,40,50', 3, '#7d7270', seed=3)
    mass(p, ['-40,560! 640,500! 680,760! -40,760!'], C['pants'], C['pants2'], 7, (20, -14)); mass(p, ['-40,440! 604,372! 640,506! -40,580!'], C['belt'], C['belt2'], 7, (8, -20)); p.lines('-20,462 300,428 600,396|-20,556 300,526 626,486', 4, '#5a371f'); p.fill('330,412! 440,400! 456,536! 344,550!', '#cdb47a', 7); p.fill('362,440! 414,434! 424,508! 372,516!', C['belt2'], 5)
    # меч: ось наклонена, ножны слева-снизу, рукоять справа-сверху
    o = ease_out((n - 11) / 12, 3) * 118                       # насколько клинок вышел
    with p.move(560, 400 + br, 1, -24, (0, 0)):
        p.fill(f'-30,-24! {40 + o:.1f},-26! {40 + o:.1f},24! -30,22!', '#3a3843', 5); p.fill(f'-30,4! {40 + o:.1f},4! {40 + o:.1f},24! -30,22!', '#f2f7fa')
        if o > 4: k = (n - 11) / 14; X = lerp(-20, 40 + o, min(1, k)); p.fill(f'{X - 16:.1f},-24! {X:.1f},-24! {X + 14:.1f},22! {X - 4:.1f},22!', '#ffffff', a=.9)
        mass(p, ['-760,-38! -20,-40! 6,-34! 6,34! -20,40! -760,38!'], '#26222b', '#100e13', 7, (0, -16)); p.lines('-740,-22 -400,-24 -60,-24', 5, '#5a5262'); mass(p, ['-190,-46! -150,-46! -150,46! -190,46!'], '#a5302f', '#631a1c', 5, (0, -14)); mass(p, ['-26,-46! 8,-44! 8,44! -26,46!'], '#4a4450', '#2a2630', 5, (0, -14))
        with p.move(o, 0):
            mass(p, ['60,-34! 470,-36! 482,0 470,36! 60,34!'], '#2a262e', '#141217', 7, (0, -14))
            for i in range(8): p.fill(f'{92 + i * 48},0! {114 + i * 48},-24! {136 + i * 48},0! {114 + i * 48},24!', '#b8aa92', 3)
            p.oval(48, 0, 25, 92, '#17151a', line=7, ink='#4a4450'); p.oval(42, 0, 13, 74, '#2f2b35')
            for y in (-52, 52): p.fill(f'34,{y - 14}! 50,{y - 10}! 48,{y + 12}! 34,{y + 14}!', '#b98a4c', 3)
            # кисть обхватывает рукоять: ладонь сверху, четыре пальца спереди, большой упирается в гарду
            q = ease_out(n / 9, 2); dy = lerp(-120, 0, q); sp = lerp(1.35, 1, q)
            with p.move(0, dy):
                mass(p, ['150,-60! 330,-64! 420,-190 640,-420! 900,-420! 640,-120 440,20 380,40!'], C['skin'], C['skin2'], 7, (-10, -16))
                mass(p, ['300,-128! 420,-214 520,-316! 680,-200! 560,-74 440,14 360,30!'], '#3a332e', '#231e1b', 7, (-8, -14)); p.lines('352,-150 470,-60|420,-206 550,-90|480,-270 620,-150', 5, '#16110f')
                for i in range(4):
                    x = 128 + i * 57 * sp; r = 4 * i
                    mass(p, [f'{x - 24},-66 {x + 6},-82 {x + 32},-64 {x + 34},0 {x + 28},{58 - r} {x + 4},{72 - r} {x - 22},{58 - r} {x - 28},0'], C['skin'], C['skin2'], 6, (-5, -12)); p.lines(f'{x - 16},-22 {x + 4},-28 {x + 22},-20', 3.4); p.lines(f'{x - 14},{38 - r} {x + 3},{44 - r} {x + 18},{38 - r}', 3)
                th = ease_out((n - 7) / 5, 2) * 10
                mass(p, [f'262,-66! 200,-112 130,-108 {84 - th},-84 {78 - th},-58 110,-46 170,-58 230,-40!'], C['skin'], C['skin2'], 6, (-5, -10)); p.lines(f'{92 - th},-80 {90 - th},-66 {100 - th},-58', 3.4)
    if p.fx and n >= 12:
        k = math.sin(min(1, (n - 12) / 11) * math.pi); x, y = 610 + o * .9, 370 - o * .42
        for a, L in ((-24, 330), (66, 150), (20, 90), (110, 90)):
            c, d = math.cos(math.radians(a)) * L * k, math.sin(math.radians(a)) * L * k; p.ink(f'{x - c:.1f},{y - d:.1f} {x:.1f},{y:.1f} {x + c:.1f},{y + d:.1f}', 9, '#ffffff', taper=(.5, .5), blend='Screen')
        p.oval(x, y, 60 * k + 1, 60 * k + 1, '#dff2ff', a=.7, blur=20, blend='Screen')


# --------------------------------------------------------------------------- 4. удар
def pose(n):
    """Ключевые позы: рука на рукояти → клинок поднят → замах назад → рывок и удар → стойка после удара."""
    E = lambda t: ease_out(t, 3); I = lambda t: ease_in(t, 2)
    v = keys(n, (0, (350, 0, 6, 74, 104, 60, -70, 0, 0, 158)), (5, (350, 6, 8, 70, 108, 66, -72, 0, 0, 158)), (13, (354, -4, -2, 150, 0, -20, -66, 0, -4, 205)), (18, (354, -4, -4, 142, 6, 20, -66, 0, -6, 304), E), (28, (354, -4, -4, 142, 4, 18, -66, 0, -6, 308)),
             (41, (334, 56, 20, -96, 74, 70, -112, 0, -10, 196)), (45, (328, 62, 22, -104, 72, 74, -116, 0, -11, 194)), (50, (500, 68, 24, 150, 16, 120, -124, 0, -12, 352), I), (56, (512, 72, 24, 152, 30, 124, -128, 0, -12, 366), E), (84, (514, 68, 21, 150, 34, 124, -128, 0, -10, 368)))
    x, dn, lean, hx, hy, fF, fN, _, hd, ang = v
    return x, dn, lean, (hx, hy), fF, fN, hd, ang


@shot('cut', 156, 240, '156:10,0,1.05 183:0,0,1.0 200:0,0,1.0 206:-6,0,1.02 239:-20,4,1.05', shutter=0, ca=.9, vig=.22, grain=1., glow_at=205,
      glow=lambda f: keys(f, (204, .16), (206, .7), (212, .3), (239, .3)), flash=lambda f: keys(f, (204, 0), (206, .34), (211, 0)))
def cut_shot(p, f, n):
    S = .8; gy = 640; hit = 49; q = n - hit
    canyon(p, f, 900, 540)
    fall = max(0, n - 58); d = min(1., fall / 22) ** 2.2
    sl = None if n < hit else (d * 470 + min(6, max(0, q) * .5), max(0, d - .45) ** 2 * 620, d * 17)
    sh = (jit(n, 3) * 5, jit(n, 4) * 4) if 0 <= q < 5 else (jit(n, 3) * 4 * k, jit(n, 4) * 5 * k) if (k := max(0, 1 - abs(n - 79) / 6)) else (0, 0)
    with p.move(*sh):
        if d > .02 and p.fx:                              # солнце бьёт через срез
            for i in range(7): a = -2.95 + i * .3 + .02 * math.sin(n * .2 + i); p.fill(poly([(930, 300), (930 + 1300 * math.cos(a), 330 + 1300 * math.sin(a)), (930 + 1300 * math.cos(a + .1), 330 + 1300 * math.sin(a + .1))]), '#fff0c4', a=.22 * d, blur=8, blend='Screen')
        boulder(p, 930, 584, .9, sl, glow=keys(n, (hit - 1, 0), (hit, 1.3), (54, .7), (60, .25), (66, 0)) if n >= hit else 0)
        if p.fx and n >= 62:
            a = n - 62
            for i in range(6): smoke(p, 1010 + 60 * i - 90 * (i % 2), 560 + 12 * (i % 3) - a * 1.2, 40 + a * 3.4 + 10 * i, '#ecc79b', '#bd8a63', a * .6, i, min(.75, a * .06), 8)
            for i in range(26):
                a2 = n - 58 - 10 * h1(i, 5)
                if a2 > 0: X = 730 + 420 * h1(i, 1) + a2 * 5 * jit(i, 2); Y = 260 + 150 * h1(i, 3) - a2 * 4 * h1(i, 4) + .62 * a2 * a2; r = 6 + 13 * h1(i, 6); t = a2 * .2 * jit(i, 7); p.fill(poly([(X + r * m * math.cos(t + b), min(Y, 640) + r * m * math.sin(t + b)) for b, m in ((0, 1.2), (1.8, .8), (3.3, 1.), (4.9, .7))]), '#8d583c', 2.5, '#2a1715')
        # Либе сзади, руки скрещены
        lx = 152; w0 = -14 + 8 * math.sin(n * .15) - keys(n, (hit, 0), (hit + 5, 46), (hit + 24, 10))
        shadow(p, lx, gy - 52, 96)
        with p.move(0, 0, .66, 0, (0, 0)): g = (gy - 52) / .66; X = lx / .66; K.liebe(p, dict(hip=(X, g - 294 + 1.5 * math.sin(n * .15)), lean=-2, head=-2, handN=(0, 0), handF=(0, 0), footN=(X - 26, g, 0), footF=(X + 24, g - 6, 0)), w0, keys(n, (0, .35), (62, .35), (72, 1)), blink(n, 22), f=f, crossed=1)
        # Аста
        x, dn, lean, hand, fF, fN, hd, ang = pose(n); G = gy / S; X = x / S
        P = dict(hip=(X, G - 292 + dn), lean=lean, head=hd, handN=np.array(hand), handF=np.array(keys(n, (0, (34., 124.)), (13, (36., 124.)), (30, (30., 130.)), (41, (92., 66.)), (50, (-84., 88.)), (84, (-80., 92.)))), elbowN=-1 if n < 30 or n > 47 else 1, footF=(X + fF / S, G - 7, 0), footN=(X + fN / S, G, 24 if dn > 40 else 0), sheath=158)
        shadow(p, x + (fF + fN) / 2, gy - 2, 120 + dn)
        wind = -16 + 8 * math.sin(n * .2) - keys(n, (28, 0), (41, 24), (45, 24), (50, 95), (60, 16))
        if p.fx and 30 <= n < 48: flames(p, x, gy, n, smooth((n - 30) / 8))
        if p.fx and 46 <= n < 50:                         # след рывка
            for i in range(9): Y = 330 + 300 * h1(i, 12); L = 90 + 200 * h1(i, 13); p.ink(f'{x - 60 - L:.1f},{Y:.1f} {x - 40:.1f},{Y + 3:.1f}', 7, '#fff1d2', a=.75, taper=(.8, .05))
        if p.fx and hit - 2 <= q + hit < hit + 7: arc(p, x, q)
        with p.move(0, 0, S, 0, (0, 0)): R = K.asta(p, P, wind, 'set' if n < 32 else 'grit' if n < 47 else 'shout' if n < 60 else 'set', blink(n, 9, 66), sword=None if n < 4 else ang)
        if p.fx and 17 <= n < 27: glint(p, np.array(R['handN']) * S + np.array((math.cos(math.radians(ang)), math.sin(math.radians(ang)))) * 215, math.sin((n - 17) / 10 * math.pi))
        if p.fx and q >= 0: smoke(p, x - 120 - q * 1.5, gy - 6, 30 + min(q, 20) * 2.2, '#ecc79b', '#bd8a63', q, 3, max(0, .7 - q * .025), 8)


def glint(p, c, k):
    for a, L in ((-20, 90), (70, 60)): x, y = math.cos(math.radians(a)) * L * k, math.sin(math.radians(a)) * L * k; p.ink(f'{c[0] - x:.1f},{c[1] - y:.1f} {c[0]:.1f},{c[1]:.1f} {c[0] + x:.1f},{c[1] + y:.1f}', 8, '#ffffff', taper=(.5, .5))
    p.oval(c[0], c[1], 24 * k + 1, 24 * k + 1, '#ffffff', a=.6, blur=9, blend='Screen')


def flames(p, x, gy, n, k):
    """Антимагия: чёрные языки с красной кромкой поднимаются от земли."""
    for i in range(12):
        t = (n * .07 + h1(i, 3)) % 1; X = x - 150 + 290 * h1(i, 4) + 12 * math.sin(n * .3 + i); Y = gy - 10 - 330 * t; L = (110 + 110 * h1(i, 5)) * (1 - t * .5); w = 38 * math.sin(math.pi * min(1, t * 1.1 + .08)) * k
        q = f'{X:.1f},{Y:.1f} {X + 14 * math.sin(n * .4 + i):.1f},{Y - L * .5:.1f} {X - 12 * math.cos(n * .3 + i):.1f},{Y - L:.1f}'; p.ink(q, w + 7, '#b3282c', a=.55, blur=3, taper=(.3, .7)); p.ink(q, w, '#0d0a10', a=.92, taper=(.3, .7))


def arc(p, x, q):
    """Росчерк удара: полумесяц, который истончается за 6 кадров."""
    k = max(0, 1 - max(0, q) / 7); c = np.array((x + 40, 420)); a0, a1 = 3.5, 3.5 + 3.1 * min(1, (q + 3) / 3); T = np.linspace(a0, a1, 22); r = 270 + 8 * q
    o = np.stack([c[0] + r * 1.25 * np.cos(T), c[1] + r * .78 * np.sin(T)], 1); th = 46 * k * np.sin(np.linspace(.05, 1, 22) * math.pi * .93); u = (o - c) / np.hypot(*(o - c).T)[:, None]; sh = np.vstack([o, (o - u * th[:, None])[::-1]])
    p.fill(sh, '#8fd0ff', a=.5 * k, blur=12, blend='Screen'); p.fill(sh, '#ffffff', a=min(1, k * 1.4)); p.ink(o, 5 * k, '#141216', a=k)
