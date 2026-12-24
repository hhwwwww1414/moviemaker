"""Декорации: каменная кладка, светящиеся решётки, пол, скала, дым. Всё процедурно."""
import math
import numpy as np
from .mathx import fbm, ss, h1, jit, ramp_color
from .anatomy import poly


def quad(q, u, v):
    """Билинейная точка внутри четырёхугольника q = [лв, пв, пн, лн]."""
    q = np.array(q, 'f8')
    a, b = q[0] + (q[1] - q[0]) * u, q[3] + (q[2] - q[3]) * u
    return a + (b - a) * v


def texture(p, seed, a=.35, scale=60, sx=1., sy=1., angle=0., dark='#000000', f=0., lo=.4, hi=.85, warp=.8):
    """Живописная неоднородность: тёмная маска из шума."""
    m = ss(lo, hi, fbm(320, 180, scale, seed, sx=sx, sy=sy, angle=angle, warp=warp, ox=f))
    c = tuple(int(dark[i:i + 2], 16) for i in (1, 3, 5))
    p.image(np.full((180, 320, 3), c, 'u1'), alpha=m * a)


def stones(p, q, nx, ny, base=('#3a3026', '#2c241d', '#44392b'), mortar='#17111a', seed=1, w=5, light=.12, hi='#5a4c38'):
    """Кладка с перспективой: неровные блоки, фаски, пятна."""
    p.fill(poly(q), mortar)
    for r in range(ny):
        off = h1(r, seed) * .8
        for c in range(-1, nx + 1):
            u0 = (c + off + jit(r * 31 + c, seed) * .13) / nx; u1 = (c + 1 + off + jit(r * 31 + c + 1, seed) * .13) / nx
            u0, u1 = max(u0, 0), min(u1, 1)
            if u1 - u0 < .01: continue
            v0, v1 = r / ny, (r + 1) / ny
            e = w / 720
            P = [quad(q, *t) for t in ((u0 + e, v0 + e), ((u0 + u1) / 2, v0 + e * (1 + h1(c, r))), (u1 - e, v0 + e), (u1 - e, v1 - e), ((u0 + u1) / 2, v1 - e * (1 + h1(c, r + 9))), (u0 + e, v1 - e))]
            path = ' '.join(f'{x:.1f},{y:.1f}' + '!' * (i not in (1, 4)) for i, (x, y) in enumerate(P))
            p.fill(path, base[int(h1(r * 57 + c, seed + 3) * len(base)) % len(base)])
            p.ink(poly(P[:3]), 2.5, hi, a=light * 3 * h1(c * 7 + r, seed))


def lattice(p, q, nx, ny, lit='#c9a45c', frame='#4a3520', back='#2a1c12', bar=.3, glow=.25, seed=2):
    """Золочёная решётка-окно с тёплым светом изнутри."""
    if glow and p.fx: p.fill(poly(q), lit, a=glow, blur=26, blend='Screen')
    p.fill(poly(q), frame)
    for r in range(ny):
        for c in range(nx):
            b = bar / 2
            P = [quad(q, (c + u) / nx, (r + v) / ny) for u, v in ((b, b), (1 - b, b), (1 - b, 1 - b), (b, 1 - b))]
            k = h1(r * 13 + c, seed)
            p.fill(poly(P), back if k < .12 else lit, a=.62 + .38 * k)
            p.ink(poly([P[0], P[1]]), 2, back, a=.6)


def planks(p, q, n, c=('#5a4630', '#4d3b28', '#66503a'), line='#241a12', seed=3, grain=6):
    """Пол/доски: полосы вдоль перспективы со штрихами волокон."""
    for i in range(n):
        P = [quad(q, *t) for t in ((0, i / n), (1, i / n), (1, (i + 1) / n), (0, (i + 1) / n))]
        p.fill(poly(P), c[int(h1(i, seed) * len(c)) % len(c)])
        p.ink(poly(P[:2]), 2.5, line, taper=(0, 0))
        for j in range(grain):
            u = h1(i * 19 + j, seed + 1) * .85; v = (i + h1(i * 7 + j, seed + 2)) / n
            p.ink(poly([quad(q, u, v), quad(q, u + .05 + .1 * h1(j, i), v + .004)]), 2, line if j % 2 else c[-1], a=.5)


def rock(p, box, seed=5, cols=((0, '#2e1c10'), (.35, '#6a4527'), (.6, '#97683d'), (.85, '#c39a66'), (1, '#dcbb8c')), angle=.5, scale=26, f=0):
    """Скальная порода: тон квантуется в 5 ступеней, как мазки гуаши."""
    v = fbm(300, 170, scale, seed, sx=2.2, angle=angle, warp=1.1, octaves=5, ox=f)
    r = 1 - np.abs(fbm(300, 170, scale * 1.4, seed + 5, sx=2.6, angle=angle, warp=.9, octaves=3, ox=f) * 2 - 1)
    v = np.clip((v - .28) * 1.75 - ss(.86, .97, r) * .4, 0, 1)
    v = np.floor(v * 7) / 7 * .75 + v * .25
    p.image(ramp_color(v, cols), box=box)


def smoke(p, x, y, r, c='#8c8574', c2='#5d574b', f=0, seed=0, a=.8, puffs=9):
    """Клубы «ракушками»: слои кругов с теневой стороной и рваным краем."""
    if not p.fx: return
    for i in range(puffs):
        k = h1(i, seed); an = i * 2.4 + seed; d = r * (.25 + .6 * k)
        cx, cy = x + math.cos(an) * d * 1.15, y + math.sin(an) * d * .8 - f * (1 + k) * 1.3
        q = r * (.34 + .28 * h1(i, seed + 4)) * (1 + .012 * f)
        t = np.linspace(0, 2 * math.pi, 11)[:-1]
        w = q * (1 + .13 * np.sin(t * 3 + i + f * .12) + .08 * np.sin(t * 5 - i))
        pt = np.stack([cx + np.cos(t) * w, cy + np.sin(t) * w * .86], 1)
        p.fill(pt, c2, a=a, blur=2); p.fill(pt * .9 + np.array([cx, cy]) * .1 - np.array([q * .1, q * .13]), c, a=a, blur=2.5)


def speed(p, cx, cy, n, r0, r1, c='#ffffff', w=6, seed=0, f=0, a=.7, spread=6.283, ang=0.):
    """Линии скорости от точки схода; меняются каждые два кадра."""
    if not p.fx: return
    for i in range(n):
        t = ang + spread * h1(i, seed + f // 2); a0 = r0 * (.8 + .7 * h1(i, seed + 7)); u = np.array([math.cos(t), math.sin(t)])
        p.ink(poly([(cx, cy) + u * r1, (cx, cy) + u * a0]), w * (.4 + h1(i, seed + 2)), c, taper=(0, .8), a=a)


def shards(p, cx, cy, n, r, c, f, seed=0, size=12, grav=.5, vel=1.):
    """Обломки: разлёт с торможением, вращение и гравитация."""
    if not p.fx: return
    for i in range(n):
        an = 6.283 * h1(i, seed); v = r * (.35 + .65 * h1(i, seed + 1)) * (1 - math.exp(-f * .16 * vel))
        x, y = cx + math.cos(an) * v, cy + math.sin(an) * v * .75 + grav * f * f * .1
        s = size * (.4 + h1(i, seed + 2)); t = f * .25 * jit(i, seed + 3) + i
        p.fill(poly([(x + s * k * math.cos(t + j), y + s * k * math.sin(t + j)) for j, k in ((0, 1.2), (1.9, .7), (3.4, 1.), (5., .55))]), c)


def bones(p, pts, n, r=16, c='#9b917a', dark='#2a251f'):
    """Цепь позвонков вдоль ломаной."""
    q = p.curve(pts)
    for i in range(n):
        k = int(i / n * (len(q) - 2)); x, y = q[k]; d = q[k + 1] - q[k]; a = math.degrees(math.atan2(d[1], d[0]))
        p.oval(x, y, r * .75, r * 1.1, dark, a); p.oval(x, y, r * .5, r * .85, c, a); p.oval(x - 2, y - 2, r * .2, r * .4, '#c7bea6', a)
