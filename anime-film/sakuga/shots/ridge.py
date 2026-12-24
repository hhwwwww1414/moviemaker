"""Сцена «Перевал», 10 секунд, 24 к/с: Рэн и Уголёк идут через перевал, Рэн достаёт катану и разрубает валун.

Меч — главный: его путь задан один раз, руки дотягиваются до рукояти, след строится из настоящих промежуточных положений клинка.
Плащ, хвост и отрубленный камень считает physics.py."""
from functools import lru_cache
import math
import numpy as np
from ..timeline import shot
from ..mathx import h1, jit, keys, smooth, lerp, ease_out
from ..physics import baked, Track, sheet, strand, slab, debris, G
from ..rig import speed_of
from .. import heroes as K, vista as W
from ..heroes import C, V, piece, tube

PERIOD, STRIDE, STANCE = 26, 80., .6
SP = 2 * STRIDE / (STANCE * PERIOD)                 # ед./кадр
SIMS = ('walk_soft', 'look_soft', 'cut_soft', 'fall')
TAILS = ((205, 1., 'hair', (0, 0)), (168, .72, 'hair2', (-3, 3)), (130, .55, 'hair', (3, -3)))


def blink(f, *at): return max([max(0, 1 - abs(f - a) / 2.4) for a in at] + [0])


def tip_of(sw): a = math.radians(sw[1]); return V(*sw[0]) + V(math.cos(a), math.sin(a)) * (K.HILT * .5 + 6 + K.BLADE)


def soft(pose, frames, wind):
    """Плащ и хвост для всего плана: (кадры, ряды, колонки, 2) и список прядей."""
    Q = sheet(strand(lambda t: K.cape_line(pose(t)), 262, frames, wind, rows=9, body=lambda t, q: K.cape_body(pose(t), q)), frames)
    T = [(strand(lambda t, o=o: K.knot(pose(t)) + V(*o), L, frames, lambda t, k=k: np.asarray(wind(t)) * (.72 + .05 * k), drag=.36, stay=.3), w, C[c]) for k, (L, w, c, o) in enumerate(TAILS)]
    return Q, T


def tails(T, n): return [(q[n], w, c) for q, w, c in T]


# --------------------------------------------------------------------------- 1. идут вдвоём
S1, GY1 = .8, 640
RX, EX = 690, 420                                    # Рэн и Уголёк на экране


def walk_pose(t):
    ph = t / PERIOD; g = GY1 / S1; x = RX / S1; n, q = K.foot(ph, STRIDE), K.foot(ph + .5, STRIDE); s = math.cos(2 * math.pi * ph)
    hip = V(x + 2 * math.sin(4 * math.pi * ph), g - 290 - 6.5 * math.cos(4 * math.pi * (ph - .3))); lean = 4 + 1.2 * math.cos(4 * math.pi * (ph - .1)); up = V(math.sin(math.radians(lean)), -math.cos(math.radians(lean)))
    m = hip + V(50, -48); sh = hip + up * 162 - V(22 + 7 * s, 0)
    a = 22 * math.cos(2 * math.pi * (ph - .04)); b = 16 + 16 * math.cos(2 * math.pi * (ph - .10))        # плечо и локоть с запаздыванием
    e = sh + K.rot(V(0, K.UARM), a + 6); h = e + K.rot(V(0, K.FARM), a + 6 - b)
    return dict(hip=hip, lean=lean, bend=-2, twist=-7 * s, head=-2 - 1.2 * math.cos(4 * math.pi * (ph - .16)), footN=(x + n[0], g, *n[1:]), footF=(x + q[0], g - 8, *q[1:]), saya=(m, -27 + 2 * s), sword=(m + V(math.cos(math.radians(-27 + 2 * s)), math.sin(math.radians(-27 + 2 * s))) * 37, 153 + 2 * s, 0.), handF=m - V(17, -9), handN=h, wrist=80 - (a + 6 - b), elN=-1, elF=-1)


@baked
def walk_soft(): return soft(walk_pose, 82, lambda t: V(-8.5 - 2.5 * math.sin(t * .13), 0))


EP, ES = 11, .64                                     # шаг Уголька: короткий и частый


def ember_walk(t, v):
    r = v * STANCE * EP / 2 / ES; ph = t / EP; a, b = K.foot(ph, r, STANCE, 17), K.foot(ph + .5, r, STANCE, 17); y = math.cos(4 * math.pi * (ph - .3))
    return dict(feet=((a[0] - 10, a[1], a[2] * .5), (b[0] + 10, b[1], b[2] * .5)), squash=1 + .035 * y, lean=4 + 5 * math.cos(2 * math.pi * ph), arms=(-26 * math.cos(2 * math.pi * ph) + 10, 26 * math.cos(2 * math.pi * ph)))


@shot('path', 0, 82, '0:0,0,1.0 81:-10,2,1.06', shutter=0, ca=.4, glow=.1, glow_at=215, vig=.16, grain=.7)
def path_shot(p, f, n):
    v = SP * S1; sc = n * v
    W.backdrop(p, f, sc, 505, GY1); W.boulder(p, 1830 - sc, GY1 - 34, .82)
    for x, w in ((RX, 105), (EX, 62)): p.oval(x, GY1 + (0 if x == RX else -14), w, w * .13, '#4a3a2c', a=.45, blur=4)
    e = ember_walk(n, v); lookup = smooth((n - 28) / 8) - smooth((n - 62) / 8)
    K.ember(p, (EX, GY1 - 14), ES, blink=blink(n, 22, 60), look=(3 * lookup, -7 * lookup), mood='happy' if 38 <= n < 56 else 'calm', pulse=.5 + .5 * math.sin(n * .2), **e)
    Q, T = walk_soft(); p.lw *= 1 / S1 ** .5
    with p.move(0, 0, S1, 0, (0, 0)): K.ren(p, walk_pose(n), Q[n], tails(T, n), 'smile' if 44 <= n < 66 else 'calm', blink(n, 18, 58), (-4 * smooth((n - 36) / 5) + 4 * smooth((n - 62) / 5), 5 * smooth((n - 36) / 5) - 5 * smooth((n - 62) / 5)), -10 + 5 * math.sin(n * .24))
    for j in range(8):                               # пыль там и тогда, где пятка касается земли
        t0 = j * PERIOD / 2; W.dust(p, RX + STRIDE * S1 - 14 - (n - t0) * v, GY1 - (0 if j % 2 == 0 else 7), 13, n - t0, 15, j)
    W.petals(p, f)


# --------------------------------------------------------------------------- 2. смотрят на валун
S2 = 4.5


def look_pose(t):
    b = math.sin(t * .17); nod = keys(t, (0, 0.), (18, 0.), (24, 3.), (30, -1.)); m = V(150, 122)
    return dict(hip=(100, 170 + b * .5), lean=2, bend=0, twist=4, head=-3 + nod + .4 * b, footN=(70, 455, 0, 0, 0), footF=(130, 450, 0, 0, 0), saya=(m, -27), sword=(m + V(33, -17), 153, 0.), handF=m, handN=(75, 170), wrist=80)


@baked
def look_soft(): return soft(look_pose, 36, lambda t: V(-9 - 3 * math.sin(t * .16), -.6))


@shot('look', 82, 118, '82:10,0,1.02 117:-8,0,1.07', shutter=0, ca=.4, glow=.1, glow_at=215, vig=.2, grain=.7)
def look_shot(p, f, n):
    with p.layer(blur=5): W.backdrop(p, f, 660, 620, 900); W.boulder(p, 1010, 820, 1.35)
    k = smooth((n - 15) / 5); q = smooth((n - 25) / 4)
    Q, T = look_soft(); lw = p.lw
    with p.move(-60, 556, S2, 0, (0, 0)): p.lw = lw / S2 * 1.5; K.ren(p, look_pose(n), Q[n], tails(T, n), 'focus' if n >= 26 else 'calm', blink(n, 13, 26), (8 * (1 - k * (1 - q)), -4 * (1 - k) + 11 * k * (1 - q) - 3 * q), -12 + 7 * math.sin(n * .22), near=True)
    p.lw = lw; hop = keys(n, (0, 1.), (4, .9), (8, 1.05), (12, 1.), (24, 1.), (27, .93), (31, 1.02), (35, 1.))
    K.ember(p, (1010, 846), 1.75, lean=-4 + 6 * smooth((n - 22) / 5), squash=hop, blink=blink(n, 8), look=(1, -6), mood='stern' if n >= 24 else 'wow', arms=(-18, 18), pulse=.5 + .5 * math.sin(n * .3), flip=True)
    W.petals(p, f, 12, 9, 1.8)


# --------------------------------------------------------------------------- 3. рука ложится на рукоять
@shot('hilt', 118, 146, '118:0,0,1.0 145:-6,-4,1.07', shutter=0, ca=.4, glow=.14, glow_at=210, vig=.26, grain=.7)
def hilt_shot(p, f, n):
    p.ink_color = C['line']
    with p.layer(blur=8): W.backdrop(p, f, 760, 560, 900); W.boulder(p, 1130, 800, 1.3)
    br = 3 * math.sin(n * .2); o = Track((0, 0.), (15, 0.), (17, 40.), (28, 43.))(n); jolt = 5 * math.exp(-max(n - 9, 0) * .6) * (n >= 9)
    # плащ, штаны, куртка, пояс
    w = 14 * math.sin(n * .3); p.fill(f'-60,-60! 180,-60! 150,200 {110 + w},480 {60 + w * 2},800! -60,800!', C['cloak2'], 5); p.fill(f'-60,-60! 70,-60! 60,250 {24 + w},800! -60,800!', C['cloak']); p.lines(f'110,-20 96,260 {64 + w},700', 5, '#5f3420')
    piece(p, ['120,520! 640,470! 700,800! 60,800!'], C['pants'], C['pants2'], 5, (26, -10)); p.lines('330,560 350,680 340,780|520,540 560,660 570,780', 4, '#3a3034')
    piece(p, ['110,-60! 600,-60! 588,120 560,260 600,400! 130,450! 150,250 130,80'], C['coat'], C['coat2'], 5, (30, -10)); p.lines('470,-60 400,150 330,370', 26, C['trim'], taper=(0, 0)); p.lines('300,-30 330,150 290,340|180,40 200,220 180,390|540,60 510,200 520,330', 4, '#1f1a28')
    piece(p, ['118,408! 604,360! 652,510! 110,566!'], C['trim'], C['trim2'], 5, (10, -22)); p.lines('126,452 380,428 618,400|122,500 380,480 634,448', 4, C['trim2'])
    with p.move(610, 452 + br + jolt, 1, -14, (0, 0)):
        d = keys(n, (0, 0.), (9, 1.), ease=lambda t: 1 - (1 - t) ** 2.4)
        # клинок с золочёной муфтой, выдвинутый большим пальцем
        p.fill(f'-20,-23! {o + 6},-24! {o + 6},21! -20,20!', '#dfe9f2', 4); p.fill(f'-20,-23! {o + 6},-24! {o + 6},-4! -20,-4!', '#66708a'); p.fill(f'{o - 24},-25! {o + 6},-26! {o + 6},23! {o - 24},22!', '#d8a94a', 3.4)
        piece(p, ['-760,-36! 0,-38! 0,36! -760,36!'], '#2b2433', '#17131d', 5, (0, -18)); p.lines('-740,-20 -400,-22 -40,-22', 5, '#6d6280'); piece(p, ['-26,-43! 4,-43! 4,41! -26,41!'], '#e2b455', '#a5742c', 4, (0, -16))
        # левая кисть обхватывает устье ножен, большой палец давит на гарду
        for i in range(4): x = -176 + i * 40; piece(p, [tube([(x, -46), (x - 3, 6), (x + 2, 50)], [(0, 20, 20), (.5, 21, 21), (.9, 19, 19), (1, 11, 11)], 20, .4)], '#e0b08e', '#ad7560', 4.4, (4, -10))
        t = o * .8; piece(p, [tube([(-196, -50), (-96, -70), (4 + t, -52)], [(0, 34, 26), (.45, 24, 24), (.8, 20, 21), (1, 12, 13)], 26, .35)], '#e0b08e', '#ad7560', 4.4, (2, -10)); p.lines(f'{-10 + t},-66 {8 + t},-60 {9 + t},-48', 3)
        with p.move(o, 0):                           # рукоять
            piece(p, ['14,-32! 470,-35! 470,35! 14,32!'], '#8f333a', '#571d26', 5, (0, -16))
            for i in range(8): x = 60 + i * 52; p.fill(f'{x - 20},0! {x},-22! {x + 20},0! {x},22!', '#f3e3bf', 3); p.lines(f'{x - 26},-32 {x - 18},0 {x - 26},32', 3, '#571d26')
            piece(p, ['462,-39! 492,-37! 492,37! 462,39!'], '#e2b455', '#a5742c', 4, (0, -14)); p.oval(16, 0, 17, 84, '#e2b455', line=5); p.oval(11, 0, 9, 68, '#a5742c'); p.lines('10,-50 13,-20 10,10', 3, '#f6dc9a')
            big_hand(p, n, d)
    if p.fx and n >= 16:                             # короткий отблеск на открывшейся стали
        k = math.sin(min(1, (n - 15) / 8) * math.pi); x, y = 622 + o * .5, 440 - o * .12
        for a, L in ((-20, 230), (70, 130)): c, s = math.cos(math.radians(a)) * L * k, math.sin(math.radians(a)) * L * k; p.ink(f'{x - c:.1f},{y - s:.1f} {x:.1f},{y:.1f} {x + c:.1f},{y + s:.1f}', 8, '#ffffff', taper=(.5, .5), blend='Screen')
    W.petals(p, f, 8, 14, 2.4)


def big_hand(p, n, d):
    """Правая кисть опускается сверху; пальцы смыкаются по очереди от мизинца к указательному."""
    x0, y0 = lerp(70, 0, d), lerp(-250, 0, d)
    with p.move(x0, y0, 1, lerp(-16, 0, d), (150, 0)):
        for i in range(4):
            c = smooth((n - 5 - (3 - i) * 1.1) / 4); x = 74 + i * 47; L = lerp(112, 46, c) - (6 if i == 3 else 0); s = lerp((i - 1.5) * 9, 0, c)
            piece(p, [tube([(x, -78), (x + s * .5, -14), (x + s - 3 * c, L)], [(0, 24, 24), (.35, 24, 24), (.75, 22, 22), (.93, 18, 18), (1, 9, 9)], 24, .5)], C['skin'], C['skin2'], 4.8, (5, -9)); p.lines(f'{x - 13:.0f},-22 {x:.0f},-27 {x + 13:.0f},-21', 2.8, C['skin2'])
        arm_ = tube([(150, -96), (120, -210), (20, -560)], [(0, 74, 74), (.22, 52, 52), (.45, 66, 66), (1, 96, 92)], 30, .25); piece(p, ['46,-104 60,-126 100,-146 170,-146 222,-124 242,-96 240,-66 214,-56 192,-68 168,-55 144,-68 120,-55 98,-68 70,-56 50,-70', arm_], C['skin'], C['skin2'], 5, (10, -8))
        p.lines('78,-88 84,-104 82,-122|124,-88 128,-106 126,-124|170,-88 172,-106 168,-122', 2.8, C['skin2'])
        wr = tube([(134, -178), (110, -262), (20, -560)], [(0, 57, 57), (.3, 68, 68), (1, 98, 96)], 26, .25); piece(p, [wr], C['wrap'], C['wrap2'], 5, (14, -8)); p.lines('74,-196 130,-216 184,-226|58,-250 120,-272 178,-290|34,-318 104,-338 164,-360|10,-390 84,-406 140,-430', 4.4, C['wrap2']); p.lines('76,-184 130,-176 192,-192', 5)


# --------------------------------------------------------------------------- 4. удар
S4, GY4 = .78, 640
g4 = GY4 / S4; HIT = 38; SLIP = 48; RK = (905, GY4 - 30, .93)
HIP = Track((0, (402, 236)), (9, (396, 208)), (19, (390, 203)), (22, (398, 206)), (25, (412, 214)), (31, (420, 236)), (34, (418, 238)), (36, (462, 222)), (38, (528, 214)), (42, (542, 206)), (50, (543, 207)), (66, (541, 212)), (78, (532, 232)), (93, (526, 244)))
LEAN = Track((0, 14), (9, 25), (19, 29), (22, 27), (25, 26), (31, 0), (34, -7), (36, 6), (38, 22), (42, 27), (50, 26), (66, 23), (78, 9), (93, 5))
BEND = Track((0, 6), (19, 13), (25, 8), (31, -6), (34, -10), (36, 2), (38, 8), (42, 9), (66, 8), (80, 2), (93, 0))
TWIST = Track((0, 0), (19, -8), (25, 44), (34, 4), (38, 16), (93, 8))
MOUTH = Track((0, (47, -34)), (19, (49, -34)), (25, (-14, -30)), (31, (18, -36)), (93, (30, -36)))
SANG = Track((0, -20), (19, -17), (25, -14), (31, -24), (93, -28))
OUT_ = lambda t: 0. if t < 19.5 else min(1., (t - 19.5) / 5.5) ** 1.6                      # доля вышедшего клинка
BLD = Track((25, 166), (28, 196), (31, 234), (34, 244), (35.6, 276), (36.8, 326), (38, 372), (41, 385), (50, 387), (64, 387), (80, 402), (93, 404))
GRIP2 = Track((26, 0), (31, 1), (72, 1), (80, 0), (93, 0))


@lru_cache(1)
def free_path():
    e = K.rot(V(37 + K.BLADE, 0), SANG(25)) + MOUTH(25)
    return Track((25, e), (28, (178, -186)), (31, (92, -252)), (34, (66, -262)), (35.6, (112, -258)), (36.8, (186, -196)), (38, (216, -148)), (41, (214, -92)), (50, (213, -88)), (64, (208, -88)), (80, (112, -64)), (93, (104, -56)))


def sword_at(t):
    """(рукоять, угол, доля вне ножен). В ножнах клинок движется только вдоль их оси."""
    x, h = HIP(t); hip = V(x, g4 - h)
    if t < 25: return hip + MOUTH(t) + K.rot(V(37 + K.BLADE * OUT_(t), 0), SANG(t)), SANG(t) + 180, OUT_(t) * .999
    return hip + free_path()(t), BLD(t), 1.


def step(t, a, b, t0, t1, lift):
    k = min(max((t - t0) / (t1 - t0), 0), 1); e = k * k * (3 - 2 * k); return lerp(a, b, e), lift * math.sin(math.pi * k)


def cut_pose(t):
    x, h = HIP(t); hip = V(x, g4 - h); fx, fl = step(t, 470, 652, 34, 38, 26); bx, bl = step(t, 318, 412, 36.5, 41, 3); heel = Track((0, 0), (31, 6), (36, 34), (38, 46), (42, 40), (66, 36), (80, 18), (93, 14))(t); toe = -14 * math.sin(math.pi * min(max((t - 34.5) / 4, 0), 1))
    bx2, bl2 = step(t, 0, 40, 68, 78, 8); m = hip + MOUTH(t); f = Track((0, 0), (72, 0), (80, 1), (93, 1))(t)
    return dict(hip=hip, lean=LEAN(t), bend=BEND(t), twist=TWIST(t), head=keys(t, (0, 2.), (19, -8.), (34, 2.), (41, -12.), (66, -10.), (80, -2.)), footN=(fx, g4, fl, toe, 0), footF=(bx + bx2, g4 - 10, bl + bl2, heel, heel), saya=(m, SANG(t)), sword=sword_at(t), handF=lerp(m - K.rot(V(20, 0), SANG(t)), m - K.rot(V(20, 0), SANG(t)), f), grip2=GRIP2(t), far=t < 35.4, elN=-1, elF=-1)


def gust(t):
    """Ветер в плане: штиль перед ударом, волна воздуха после него."""
    return V(-6 + 3.5 * smooth((t - 8) / 8) * (t < 34) - 13 * math.exp(-max(t - HIT, 0) / 5) * (t >= HIT - 1) - 4 * smooth((t - 60) / 10) + 1.5 * math.sin(t * .2), 0.)


@baked
def cut_soft(): return soft(cut_pose, 94, gust)


@baked
def fall():
    a, b = W.LOW[np.argsort(-((W.LOW - W.CUT[0]) @ V((W.CUT[1] - W.CUT[0])[1], -(W.CUT[1] - W.CUT[0])[0])))[:2]]; s = np.array(sorted([tuple(a), tuple(b)])); g = G * S4 / RK[2]
    X, c0, hits = slab(W.UP, s, 4., 94, SLIP, g, mu_slope=.06); D = debris(18, (-200, -330, 230, -180), 94, SLIP + 2, np.random.default_rng(1).uniform(6, 40, 18), g, 3, (1.5, -3.5), (5, 20)); t = hits[0][0] if hits else 80
    B = debris(16, (260, -20, 520, 0), 94, t, np.random.default_rng(2).uniform(4, 46, 16), g, 7, (3, -13), (5, 22)); return X, c0, hits, D, B


def trail(p, n, span=1.9):
    """След — площадь, которую клинок действительно прошёл за последние кадры."""
    if not 35 <= n <= 39 or not p.fx: return
    T = np.linspace(max(33.5, n - span), n, 15); q = [sword_at(t) for t in T]; tips = np.array([tip_of(s) for s in q]); hs = np.array([s[0] for s in q]); far = np.hypot(*(tips[-1] - tips[0]))
    if far < 40: return
    k = min(1., far / 260); s = np.linspace(0, 1, 15)[:, None] ** .8; inner = tips + (hs - tips) * (.06 + .66 * s)
    sh = np.vstack([tips, inner[::-1]]); p.fill(sh, '#8fe0ff', a=.55 * k, blur=9, blend='Screen'); p.fill(sh, '#f4fcff', a=.88 * k); p.ink(tips, 5, '#ffffff', taper=(.7, .02), rough=0)


CAM = Track((0, (-10, 1.05)), (19, (-28, 1.11)), (31, (-4, 1.04)), (38, (40, 1.0)), (48, (50, 1.0)), (72, (118, .89)), (93, (132, .88)))


@shot('split', 146, 240, shutter=0, ca=.4, vig=.18, grain=.7, glow_at=212, glow=lambda f: keys(f, (182, .1), (184, .5), (192, .12)), flash=lambda f: keys(f, (183, 0), (184, .42), (188, 0)))
def split_shot(p, f, n):
    pan, z = CAM(n); X, c0, hits, D, B = fall(); amp = 9 * math.exp(-(n - HIT) / 2.2) if n >= HIT else 0
    for t in {int(h[0]) for h in hits if h[2] > 9}: amp = max(amp, 10 * math.exp(-(n - t) / 3) if n >= t else 0)
    with p.move(amp * jit(n, 3), amp * jit(n, 4), z, 0, (560, GY4 - 60)):
        W.backdrop(p, f, 1500 + pan, 505, GY4, 1. if n < 8 or n > HIT else .45)
        rx, ry, rs = RK; rx -= pan
        W.boulder(p, rx, ry, rs, X[n] if n >= HIT else None, 0 if n < HIT else keys(n, (HIT, 1.4), (42, .8), (47, 0.)), c0)
        for A, col in ((D, '#8b8177'), (B, '#a3957f')):
            q, s, t0 = A
            for i in range(len(s)):
                if n > t0[i] and p.fx: x, y, a = q[n, i]; r = s[i]; x *= rs; y *= rs; p.fill(' '.join(f'{rx + x + r * m * math.cos(a + b):.1f},{ry + y + r * m * math.sin(a + b):.1f}!' for b, m in ((0, 1.1), (1.7, .8), (3.2, 1.), (4.8, .75))), col, 2, '#2a2230')
        seen = []
        for t, x, v in hits:                         # каждый удар о землю поднимает пыль по своей силе
            if v > 7 and all(abs(t - a) > 2 or abs(x - b) > 60 for a, b in seen): seen.append((t, x)); [W.dust(p, rx + x * rs + o, ry + 6, min(170, 40 + v * 8) * k, n - t - abs(o) / 40, 34, len(seen) + i, .5 + o * .01) for i, (o, k) in enumerate(((-90, .7), (70, .8), (0, 1.)))]
        # Уголёк: сжимается перед ударом, его качает волной, потом он подпрыгивает
        w = math.exp(-(n - HIT - 1) / 5) if n > HIT else 0; j = max(0, math.sin(math.pi * min(max((n - 78) / 9, 0), 1))); sq = keys(n, (0, 1.), (14, .93), (HIT, .9), (HIT + 4, .84), (HIT + 12, 1.02), (HIT + 17, 1.), (74, 1.), (78, .84), (81, 1.1), (87, .88), (91, 1.))
        run = smooth((n - 60) / 16); ex = 118 + 92 * run - pan; rf = [K.foot((n - 60) / 8 + o, 34, .6, 18) for o in (0, .5)] if 60 <= n < 76 else None; p.oval(ex, GY4 - 34, 62 * (1 - .3 * j), 8, '#4a3a2c', a=.45, blur=4)
        K.ember(p, (ex, GY4 - 34 - 44 * j), .64, lean=-13 * w, squash=sq, feet=((rf[0][0] - 8, rf[0][1], rf[0][2] * .5), (rf[1][0] + 8, rf[1][1], rf[1][2] * .5)) if rf else ((-22, 0, 0), (20, 0, 0)), arms=(lerp(18, 60, w) + 120 * smooth((n - 77) / 4), lerp(-14, -50, w) - 120 * smooth((n - 77) / 4)), blink=max(blink(n, 12, 66), keys(n, (HIT - 1, 0.), (HIT, .85), (HIT + 6, .8), (HIT + 9, 0.))), look=(4, -2), mood='stern' if n < HIT else 'wow' if n < 76 else 'happy', pulse=.6 + .4 * math.sin(n * .3))
        P = cut_pose(n); Q, T = cut_soft(); lw = p.lw; p.oval((P['footN'][0] + P['footF'][0]) / 2 * S4 - pan, GY4 - 2, 75 + abs(P['footN'][0] - P['footF'][0]) * .4, 13, '#4a3a2c', a=.5, blur=4)
        if n >= HIT: W.dust(p, 652 * S4 - pan - 10, GY4 - 2, 30, n - HIT, 22, 3)
        if n >= 35: W.dust(p, 330 * S4 - pan, GY4 - 6, 26, n - 35, 18, 8, -1)
        with p.move(-pan, 0, S4, 0, (0, 0)):
            p.lw = lw / S4 ** .5; trail(p, n); K.ren(p, P, Q[n], tails(T, n), 'shout' if 35 <= n < 44 else 'focus' if n < 74 else 'calm', max(blink(n, 70), keys(n, (6, 0.), (10, .95), (15, .95), (18, 0.))), (5, 2 if n < 60 else -3), keys(n, (HIT - 2, -4.), (HIT + 2, -42.), (HIT + 14, -6.)) + 4 * math.sin(n * .2))
        p.lw = lw
        if p.fx and HIT <= n < HIT + 5:              # волна воздуха от удара прижимает траву
            k = (n - HIT) / 5; p.ink(f'{560 - pan - 60 * k},{GY4 + 14} {740 - pan},{GY4 + 26} {940 - pan + 90 * k},{GY4 + 14}', 16 * (1 - k), '#fffbe8', a=.7 * (1 - k), blur=3)
        W.petals(p, f, 16, 4)
    if n < 20 and p.fx:                              # тишина перед ударом: края кадра темнеют
        p.image(np.full((2, 2, 3), (18, 22, 40), 'u1'), a=.16 * smooth((n - 6) / 10), box=(0, 0, 1280, 720))
