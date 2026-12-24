"""Горный перевал: небо, слоистые хребты, луг с живой травой и валун. x — мировая координата, scroll — положение камеры."""
import math
import numpy as np
import skia
from .mathx import fbm, ramp_color, ss, h1
from .rig import union
from .heroes import line

X0, X1 = -260, 1540          # поля за кадром: камера может отъехать


def sky(p, f, scroll=0.):
    y, x = np.mgrid[0:1:200j, 0:1:360j]; box = (X0, -160, X1, 720)
    p.image(ramp_color(y, [(0, '#2f6fa8'), (.3, '#5d9cc6'), (.55, '#a5cbd8'), (.72, '#f0dcc0'), (.85, '#fbe3bd')]), box=box)
    for sc, sd, lo, k, sp in ((34, 57, .56, .95, .014), (20, 23, .6, .7, .022)):
        v = fbm(360, 200, sc, sd, ox=f * sp * .25 + scroll * .00025, sx=2.1, warp=.9, octaves=5); up = fbm(360, 200, sc, sd, ox=f * sp * .25 + scroll * .00025 + .10, oy=-.2, sx=2.1, warp=.9, octaves=5)
        m = ss(lo, lo + .045, v) * ss(.02, .2, y) * (1 - ss(.55, .8, y)); lit = np.clip(.5 + (v - up) * 5, 0, 1); lit = np.floor(lit * 4) / 4 * .7 + lit * .3
        p.image(ramp_color(lit, [(0, '#9fb6cc'), (.45, '#dfe3e2'), (1, '#fffaf0')]), alpha=m * k, box=box)


def noise1(x, seed):
    i = np.floor(x); t = x - i; t = t * t * (3 - 2 * t); a = np.array([h1(int(j), seed) for j in i]); b = np.array([h1(int(j) + 1, seed) for j in i]); return a + (b - a) * t


def ridge(p, base, scroll, k, h, step, seed, top, low, shade=None):
    """Хребет: рваный силуэт с дымкой у подножия и теневыми гранями слева."""
    x = np.arange(X0, X1 + 1, 12.); w = (x + scroll * k) / step; y = base - h * (.25 + .9 * np.abs(noise1(w, seed) - .5) * 2 * .6 + .35 * noise1(w * 2.7, seed + 1) + .12 * noise1(w * 8, seed + 2))
    poly = ' '.join(f'{a:.1f},{b:.1f}!' for a, b in zip(x, y)); q = f'{poly} {X1},{base + 60}! {X0},{base + 60}!'; p.fill(q, ('lin', 0, base - h * 1.1, 0, base + 20, top, low))
    if shade:
        with p.clip(q):
            for i in range(2, len(x) - 2):
                if y[i] < y[i - 1] and y[i] <= y[i + 1]:
                    L = (base - y[i]) * .8; p.fill(f'{x[i]:.1f},{y[i]:.1f}! {x[i] - 16:.1f},{y[i] + L * .3:.1f}! {x[i] - 6:.1f},{y[i] + L * .45:.1f}! {x[i] - 34:.1f},{y[i] + L:.1f}! {x[i] - 130:.1f},{y[i] + L * 1.1:.1f}! {x[i] - 60:.1f},{y[i] + L * .4:.1f}!', shade, a=.42)


def blades(p, n, seed, y0, y1, depth, scroll, f, c, h, wind=1., W=2100., skip=None):
    """Трава одним контуром на цвет: наклон задаёт бегущая по лугу волна ветра."""
    r = np.random.default_rng(seed); z = np.sort(r.random(n) ** 1.3); y = y0 + (y1 - y0) * z; k = depth(y); x = (r.random(n) * W - scroll * k) % W + X0 - 120
    H = h * (.35 + 1. * z) * r.uniform(.55, 1.25, n); wx = x + scroll * k; b = (np.sin(wx * .011 - f * .19) * .5 + .5) ** 2 * .75 + .12 * np.sin(f * .5 + wx * .09) + r.normal(0, .16, n); b = b * wind; t = r.integers(0, len(c), n); w = 1.4 + 3.4 * z
    for j, col in enumerate(c):
        q = skia.Path()
        for X, Y, hh, s, ww in zip(*(v[t == j].tolist() for v in (x, y, H, b, w))):
            if skip and skip[0] < Y < skip[1]: continue
            tx, ty = X - hh * s * .9, Y - hh * (1 - .22 * abs(s)); q.moveTo(X - ww, Y); q.quadTo(X - ww * .5, Y - hh * .6, tx, ty); q.quadTo(X + ww * .9, Y - hh * .5, X + ww, Y); q.close()
        p.c.drawPath(q, p.paint(col))


def meadow(p, y0, gy, scroll, f, wind=1.):
    """Луг и утоптанная тропа. Скорость точки земли растёт к камере; на линии gy она равна скорости героев."""
    hz = y0 - 40; depth = lambda y: (y - hz) / (gy - hz)
    p.fill(f'{X0},{y0}! {X1},{y0}! {X1},860! {X0},860!', ('lin', 0, y0, 0, 760, '#b9bd72', '#8a9c4f', '#4f6b3c'))
    blades(p, 420, 5, y0 + 2, gy - 52, depth, scroll, f, ('#9aa957', '#7f9549', '#c9c67c', '#6c8645'), 30, wind)
    a, b = gy - 44, gy + 40; x = np.arange(X0, X1 + 1, 40.)
    e1 = a + 7 * np.sin((x + scroll * depth(a)) * .021) + 4 * np.sin((x + scroll * depth(a)) * .057); e2 = b + 8 * np.sin((x + scroll * depth(b)) * .017) + 5 * np.sin((x + scroll * depth(b)) * .049)
    path = np.vstack([np.stack([x, e1], 1), np.stack([x, e2], 1)[::-1]]); p.fill(path, ('lin', 0, a, 0, b, '#d3b27c', '#b98f5f'))
    r = np.random.default_rng(8)
    for u, v, s in zip(r.random(46), r.random(46), r.random(46)):
        Y = a + 12 + (b - a - 22) * v; X = (u * 2400 - scroll * depth(Y)) % 2400 + X0 - 100; q = 3 + 8 * s * (.5 + v)
        if s > .55: p.oval(X, Y + q * .35, q * 1.5, q * .4, '#8d6a48', a=.7); p.fill(f'{X - q},{Y + q * .3}! {X - q * .6},{Y - q * .5}! {X + q * .3},{Y - q * .7}! {X + q},{Y - q * .1}! {X + q * .9},{Y + q * .35}!', '#a08a78', 1.6, '#5a4538')
        else: p.lines(f'{X},{Y} {X + q * 5},{Y + 1} {X + q * 9},{Y - 1}', 2.2, '#94704c', a=.7)
    blades(p, 260, 9, a - 4, a + 4, depth, scroll, f, ('#7f9549', '#94a552', '#66803f'), 30, wind)
    blades(p, 520, 7, b - 2, 800, depth, scroll, f, ('#6c8a42', '#4f7038', '#86a04c', '#3f5f33'), 62, wind)


def backdrop(p, f, scroll, y0=520, gy=640, wind=1.):
    sky(p, f, scroll); ridge(p, y0 + 4, scroll, .03, 250, 210, 41, '#86a9c4', '#dcd9cc', '#6e93b4'); ridge(p, y0 + 6, scroll, .07, 170, 150, 52, '#648c9e', '#c9cfb8', '#4d7790'); ridge(p, y0 + 8, scroll, .15, 84, 96, 63, '#567c66', '#a9b987', '#41685a'); meadow(p, y0, gy, scroll, f, wind)


def petals(p, f, n=16, seed=4, k=1.):
    """Лепестки и травинки на ветру: у каждой своя скорость и вращение."""
    if not p.fx: return
    for i in range(n):
        v = 9 + 9 * h1(i, seed); X = 1420 - (h1(i, seed + 1) * 1700 + f * v) % 1700; Y = 90 + 540 * h1(i, seed + 2) + 26 * math.sin(f * .11 + i * 2) ; r = (4 + 5 * h1(i, seed + 3)) * k; a = f * (.12 + .2 * h1(i, seed + 5)) + i; s = abs(math.sin(a * 1.3)) * .75 + .2
        p.oval(X, Y, r, r * .5 * s, '#fff0d8' if i % 3 else '#e9b48f', rot=math.degrees(a), a=.9)


# --------------------------------------------------------------------------- валун; начало координат — середина подошвы
ROCK = '-246,10! -288,-86! -262,-196! -276,-292! -214,-400! -120,-470! 6,-506! 118,-470! 206,-384! 232,-270! 276,-168! 262,-50! 232,10!'
CUT = np.array([(-300., -296.), (300., -52.)])     # линия разреза


def poly_of(s): return np.array([[float(v) for v in q.strip('!').split(',')] for q in s.split()])


def half(P, a, b, upper=True):
    """Часть многоугольника по одну сторону прямой ab."""
    u = b - a; n = np.array((u[1], -u[0])) / np.hypot(*u) * (1 if upper else -1); d = (P - a) @ n; out = []
    for i in range(len(P)):
        j = (i + 1) % len(P)
        if d[i] >= 0: out.append(P[i])
        if d[i] * d[j] < 0: out.append(P[i] + (P[j] - P[i]) * d[i] / (d[i] - d[j]))
    return np.array(out)


UP, LOW = half(poly_of(ROCK), *CUT), half(poly_of(ROCK), *CUT, upper=False)


def rock_art(p):
    """Крупные грани: свет справа сверху, мох на полках, трещины."""
    with p.clip(ROCK):
        p.fill(ROCK, '#8b8177')
        p.fills('-246,10! -288,-86! -262,-196! -276,-292! -214,-400! -120,-470! -150,-372! -196,-280! -164,-176! -204,-84! -168,10!', '#544d55'); p.fills('-150,-372! -196,-280! -164,-176! -84,-214! -58,-318!|-164,-176! -204,-84! -168,10! -60,10! -92,-92!', '#6b6264')
        p.fill('-120,-470! 6,-506! 118,-470! 60,-430! -48,-416! -150,-372!', '#b9ab95'); p.fill('118,-470! 206,-384! 232,-270! 150,-300! 60,-430!', '#c9b696'); p.fill('232,-270! 276,-168! 262,-50! 232,10! 176,10! 200,-90! 164,-180! 150,-300!', '#dcc49a')
        p.fill('60,-430! 150,-300! 164,-180! 40,-226! -58,-318! -48,-416!', '#9c9083'); p.fill('-84,-214! 40,-226! 164,-180! 200,-90! 70,-60! -92,-92!', '#857b74'); p.fill('-92,-92! 70,-60! 200,-90! 176,10! -60,10!', '#716764')
        v = ss(.5, .7, fbm(200, 170, 26, 77, sx=1.8, angle=.6, warp=1.)); p.image(np.full((170, 200, 3), (46, 38, 48), 'u1'), alpha=v * .22, box=(-300, -520, 300, 20))
        p.lines('-120,-470 -150,-372 -196,-280 -164,-176 -204,-84 -168,10|-150,-372 -58,-318 40,-226 164,-180|60,-430 150,-300 164,-180 200,-90 176,10|-164,-176 -84,-214 -92,-92 70,-60', 3.4, '#3d3540'); p.lines('-58,-318 -84,-214|-48,-416 -58,-318|60,-430 90,-380 76,-340 104,-300|-20,-160 10,-130 0,-96 26,-80|-230,-130 -210,-110 -222,-60|210,-230 200,-200 214,-170', 2.6, '#3d3540')
        p.fill('-216,-400! -120,-472! 6,-508! 120,-472! 108,-452 84,-458 70,-440 40,-462 14,-446 -16,-466 -40,-438 -70,-446 -96,-420 -124,-430 -150,-398 -176,-400!', '#7d9150'); p.fill('-20,-502! 6,-508! 120,-472! 96,-468 60,-480 20,-484!', '#a9b565')
        p.fill('-250,10! -240,-26 -214,-14 -190,-40 -160,-10 -120,-24 -80,-2 -40,-18 0,2 60,-12 120,4 190,-16 236,10!', '#5f7a41')
    line(p, p.path(ROCK), 4.4, '#2a2230')


def boulder(p, x, y, s=1., slip=None, glow=0., c0=None):
    """slip = (dx, dy, рад) из физики; верх и низ — один рисунок, разрезанный линией CUT."""
    a, b = CUT; g = lambda q: ' '.join(f'{u:.1f},{v:.1f}!' for u, v in q)
    with p.move(x, y, s, 0, (0, 0)):
        p.oval(10, 4, 330, 30, '#2f3a26', a=.45, blur=9)
        if slip is None: rock_art(p)
        else:
            e = LOW[np.argsort(-((LOW - a) @ np.array(((b - a)[1], -(b - a)[0]))))[:2]]; e = e[np.argsort(e[:, 0])]
            if slip[0] > 1: p.fill(np.array([e[0], e[0] + (34, -22), e[0] * .5 + e[1] * .5 + (24, -34), e[1] + (-14, -26), e[1]]).tolist() and g([e[0], e[0] + (42, -20), (e[0] + e[1]) / 2 + (26, -36), e[1] + (-26, -34), e[1]]), '#e3d3b4', 3.4, '#2a2230'); p.lines(pt2(e[0] + (50, 2), (e[0] + e[1]) / 2 + (20, -20), e[1] + (-40, -34)), 2.4, '#b8a586')
            with p.clip(g([a, b, (420, 60), (-420, 60)])): rock_art(p)
            p.c.save(); p.c.translate(float(c0[0] + slip[0]), float(c0[1] + slip[1])); p.c.rotate(math.degrees(slip[2])); p.c.translate(*map(float, -c0))
            with p.clip(g([a, b, (700, -900), (-700, -900)])): rock_art(p)
            if slip[0] > .4: line(p, p.path(g(UP[np.argsort(np.abs((UP - a) @ np.array(((b - a)[1], -(b - a)[0]))))[:2]]), False), 4, '#2a2230')
            p.c.restore()
        if glow > 0:
            with p.clip(ROCK):
                q = pt2(a, (a + b) / 2, b); p.ink(q, 30 * glow, '#9fe8ff', a=.8, blur=10, blend='Screen', taper=(.1, .2)); p.ink(q, 8 * glow, '#ffffff', taper=(.05, .15), rough=0)


def pt2(*q): return ' '.join(f'{u:.1f},{v:.1f}' for u, v in q)


def dust(p, x, y, r, age, life, seed=0, drift=0.):
    """Пыль: рождается быстро, тормозит о воздух, всплывает и редеет — без контуров."""
    if not p.fx or age < 0 or age > life: return
    k = age / life; e = 1 - math.exp(-age * .16)
    for i in range(12):
        an = math.pi * (1.02 + .96 * h1(i, seed)); d = r * e * (.5 + 1.1 * h1(i, seed + 1)); X = x + math.cos(an) * d * 1.7 + drift * age; Y = y + math.sin(an) * d * .55 - age * .5 * h1(i, seed + 2); q = r * (.24 + .3 * h1(i, seed + 3)) * (.5 + .7 * e); a = (1 - k) ** 1.2
        p.oval(X, Y, q, q * .8, '#b59468', a=a * .55, blur=5); p.oval(X + q * .18, Y - q * .2, q * .74, q * .56, '#f0ddb6', a=a * .7, blur=5)
