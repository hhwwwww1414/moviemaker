"""Перо: рисование по авторским контурам.

Контур записывается строкой узлов в системе 1080×1920: "x,y x,y! x,y".
Обычный узел — гладкий, с «!» — острый угол. Через узлы строится сплайн, у которого
длина рычагов ограничена длиной сегмента, поэтому кривая не выбрасывает петли.

Деформации (`warp`) двигают узлы ДО построения сплайна: челюсть, пряди и поворот головы
меняют сам рисунок, а не сдвигают готовую картинку.
"""
from contextlib import contextmanager
from functools import lru_cache
import math
import numpy as np
import skia

W, H = 1080, 1920


@lru_cache(8192)
def nodes(s):
    p, c = [], []
    for t in s.split():
        k = t.endswith('!')
        x, y = (t[:-1] if k else t).split(',')
        p.append((float(x), float(y))); c.append(k)
    a = np.array(p, 'f8'); a.setflags(write=False)
    return a, tuple(c)


def mix(a, b, t):
    """Промежуточный рисунок между двумя авторскими контурами с одинаковым числом узлов."""
    if t <= 0: return a
    if t >= 1: return b
    (p, c), (q, _) = nodes(a), nodes(b)
    return ' '.join(f'{x:.1f},{y:.1f}' + '!' * k for (x, y), k in zip(p + (q - p) * t, c))


def color(c, a=1.):
    if isinstance(c, int): return c
    n = c.lstrip('#')
    if len(n) == 8: a *= int(n[6:], 16) / 255
    return skia.Color(int(n[:2], 16), int(n[2:4], 16), int(n[4:6], 16), int(255 * max(0, min(1, a)) + .5))


def beziers(p, corner, closed):
    n = len(p)
    if closed: prv, nxt = np.roll(p, 1, 0), np.roll(p, -1, 0)
    else: prv, nxt = np.vstack([p[:1], p[:-1]]), np.vstack([p[1:], p[-1:]])
    T = nxt - prv
    T /= np.maximum(np.hypot(T[:, 0], T[:, 1]), 1e-6)[:, None]
    out = []
    for i in range(n if closed else n - 1):
        j = (i + 1) % n
        d = p[j] - p[i]; L = math.hypot(*d) / 3
        a = p[i] + (d / 3 if corner[i] else T[i] * L)
        b = p[j] - (d / 3 if corner[j] else T[j] * L)
        out.append((p[i], a, b, p[j]))
    return out


_t = np.linspace(0, 1, 9)[:-1, None]
_B = ((1 - _t) ** 3, 3 * _t * (1 - _t) ** 2, 3 * _t ** 2 * (1 - _t), _t ** 3)


def flatten(bz):
    pts = [sum(b * q for b, q in zip(_B, s)) for s in bz]
    return np.vstack(pts + [bz[-1][3][None]])


class Pen:
    def __init__(self, scale=1., seed=1):
        self.s = scale
        self.surface = skia.Surface(int(round(W * scale)), int(round(H * scale)))
        self.c = self.surface.getCanvas()
        self.c.scale(scale, scale)
        self.warps = []
        self.seed = seed
        self.n = 0
        self.lw = .85         # общий множитель толщины линии
        self.ink_color = '#1a0f16'

    # --- контуры -----------------------------------------------------------
    def pts(self, path):
        p, c = nodes(path) if isinstance(path, str) else (np.asarray(path, 'f8'), (False,) * len(path))
        for w in reversed(self.warps): p = w(p)
        return p, c

    def curve(self, path, closed=False):
        return flatten(beziers(*self.pts(path), closed))

    def path(self, path, closed=True):
        if isinstance(path, skia.Path): return path
        bz = beziers(*self.pts(path), closed)
        k = skia.Path(); k.moveTo(*map(float, bz[0][0]))
        for _, a, b, q in bz: k.cubicTo(*map(float, (*a, *b, *q)))
        if closed: k.close()
        return k

    # --- краска ------------------------------------------------------------
    def paint(self, c, a=1., blur=0, blend=None):
        q = skia.Paint(AntiAlias=True)
        if isinstance(c, tuple):   # ('lin', x0,y0,x1,y1, c0, c1, ...) | ('rad', x,y,r, c0, c1, ...)
            if c[0] == 'lin': q.setShader(skia.GradientShader.MakeLinear([(c[1], c[2]), (c[3], c[4])], [color(x) for x in c[5:]]))
            else: q.setShader(skia.GradientShader.MakeRadial((c[1], c[2]), c[3], [color(x) for x in c[4:]]))
            q.setAlphaf(a)
        else: q.setColor(color(c, a))
        if blur: q.setMaskFilter(skia.MaskFilter.MakeBlur(skia.kNormal_BlurStyle, blur))
        if blend: q.setBlendMode(getattr(skia.BlendMode, 'k' + blend))
        return q

    def fill(self, path, c, line=0, ink=None, a=1., blur=0, blend=None):
        """Заливка; line > 0 добавляет живой контур."""
        self.c.drawPath(self.path(path), self.paint(c, a, blur, blend))
        if line: self.ink(path, line, ink, closed=True)

    def ink(self, path, w=3., c=None, taper=(.18, .3), closed=False, a=1., rough=.22, blur=0, blend=None):
        """Штрих переменной толщины: сходит на нет к концам, ширина «дышит» по длине."""
        q = self.curve(path, closed)
        d = np.gradient(q, axis=0)
        L = np.maximum(np.hypot(d[:, 0], d[:, 1]), 1e-6)
        n = np.stack([-d[:, 1], d[:, 0]], 1) / L[:, None]
        s = np.cumsum(L); s = (s - s[0]) / max(s[-1] - s[0], 1e-6)
        self.n += 1
        ph = (self.n * 2.399 + self.seed) % 6.283
        k = 1 + rough * (np.sin(s * 9.1 + ph) * .6 + np.sin(s * 23.7 + ph * 2.1) * .4)
        if not closed:
            if taper[0]: k *= np.clip(s / taper[0], 0, 1) ** .7
            if taper[1]: k *= np.clip((1 - s) / taper[1], 0, 1) ** .7
        else: k *= 1 + .3 * n[:, 1]          # линия тяжелее с теневой стороны
        o = n * (k * w * self.lw / 2)[:, None]
        poly = np.vstack([q + o, (q - o)[::-1]])
        pa = skia.Path()
        if closed:
            pa.addPoly([skia.Point(*r) for r in (q + o).tolist()], True)
            pa.addPoly([skia.Point(*r) for r in (q - o)[::-1].tolist()], True)
            pa.setFillType(skia.PathFillType.kEvenOdd)
        else: pa.addPoly([skia.Point(*r) for r in poly.tolist()], True)
        self.c.drawPath(pa, self.paint(c or self.ink_color, a, blur, blend))

    def lines(self, text, w=2.5, c=None, **k):
        """Несколько штрихов через «|»."""
        for t in text.split('|'):
            if t.strip(): self.ink(t.strip(), w, c, **k)

    def fills(self, text, c, line=0, ink=None, **k):
        for t in text.split('|'):
            if t.strip(): self.fill(t.strip(), c, line, ink, **k)

    def oval(self, x, y, rx, ry, c, rot=0, line=0, ink=None, **k):
        a = np.linspace(0, 2 * math.pi, 13)[:-1]
        u, v = rx * np.cos(a), ry * np.sin(a)
        r = math.radians(rot); cs, sn = math.cos(r), math.sin(r)
        self.fill(np.stack([x + u * cs - v * sn, y + u * sn + v * cs], 1), c, line, ink, **k)

    def hatch(self, spots, w=2.6, c=None, a=.85, seed=0):
        """Пучки коротких штрихов. spots: "x,y,угол,число,длина,разброс | ..." """
        for j, t in enumerate(spots.split('|')):
            x, y, ang, n, ln, sp = map(float, t.split(','))
            r = np.random.default_rng(1000 * seed + j)
            for i in range(int(n)):
                an = math.radians(ang + r.normal(0, 9)); L = ln * r.uniform(.55, 1.2) / 2
                k = (i / max(n - 1, 1) - .5) * sp
                px = x - math.sin(math.radians(ang)) * k + r.normal(0, ln * .35)
                py = y + math.cos(math.radians(ang)) * k + r.normal(0, sp * .06)
                dx, dy = math.cos(an) * L, math.sin(an) * L
                self.ink(np.array([(px - dx, py - dy), (px + dy * .06, py - dx * .06), (px + dx, py + dy)]),
                         w * r.uniform(.7, 1.2), c, a=a)

    # --- состояние ---------------------------------------------------------
    @contextmanager
    def warp(self, *fn):
        self.warps += fn
        try: yield
        finally: del self.warps[-len(fn):]

    @contextmanager
    def clip(self, path, out=False):
        self.c.save()
        self.c.clipPath(self.path(path), skia.ClipOp.kDifference if out else skia.ClipOp.kIntersect, True)
        try: yield
        finally: self.c.restore()

    @contextmanager
    def layer(self, a=1., blur=0, blend=None):
        q = skia.Paint(); q.setAlphaf(a)
        if blur: q.setImageFilter(skia.ImageFilters.Blur(blur, blur))
        if blend: q.setBlendMode(getattr(skia.BlendMode, 'k' + blend))
        self.c.saveLayer(None, q)
        try: yield
        finally: self.c.restore()

    @contextmanager
    def move(self, x=0, y=0, zoom=1., rot=0, at=(540, 960)):
        self.c.save()
        self.c.translate(at[0] + x, at[1] + y); self.c.rotate(rot); self.c.scale(zoom, zoom); self.c.translate(-at[0], -at[1])
        try: yield
        finally: self.c.restore()

    def bg(self, c): self.c.drawRect(skia.Rect.MakeWH(W, H), self.paint(c))

    def image(self, rgb, a=1., alpha=None, blend=None, box=(0, 0, W, H)):
        """Процедурная текстура (numpy RGB u8), растянутая в box."""
        al = np.full(rgb.shape[:2], 255, 'u1') if alpha is None else np.uint8(np.clip(alpha, 0, 1) * 255)
        im = skia.Image.fromarray(np.ascontiguousarray(np.dstack([rgb, al])), colorType=skia.kRGBA_8888_ColorType, copy=True)
        q = skia.Paint(); q.setAlphaf(a)
        if blend: q.setBlendMode(getattr(skia.BlendMode, 'k' + blend))
        self.c.drawImageRect(im, skia.Rect.MakeLTRB(*box), skia.SamplingOptions(skia.CubicResampler.Mitchell()), q)

    def array(self):
        return self.surface.makeImageSnapshot().toarray(colorType=skia.kRGBA_8888_ColorType)[..., :3]


# --- деформации ------------------------------------------------------------
def sway(root, length, dx, dy=0., power=1.6):
    """Инерция пряди: чем дальше узел от корня, тем сильнее отстаёт."""
    r = np.array(root, 'f8')
    def f(p):
        k = np.clip(np.hypot(*(p - r).T) / length, 0, 1.4) ** power
        return p + np.stack([k * dx, k * dy], 1)
    return f


def jaw(y0, soft, dy, dx=0., slope=0., x0=640):
    """Открытие челюсти: узлы ниже линии y0 + slope·(x−x0) уходят вниз с плавным затуханием."""
    def f(p):
        t = np.clip((p[:, 1] - y0 - slope * (p[:, 0] - x0)) / soft, 0, 1); t = t * t * (3 - 2 * t)
        return p + np.stack([t * dx, t * dy], 1)
    return f


def bulge(cx, cy, r, dx=0., dy=0., zoom=0.):
    """Локальный сдвиг/раздувание с гауссовым спадом: поворот головы, мимика, мышцы."""
    c = np.array((cx, cy), 'f8')
    def f(p):
        k = np.exp(-((p - c) ** 2).sum(1) / (r * r))[:, None]
        return p + k * (np.array((dx, dy)) + zoom * (p - c))
    return f


def ripple(amp, wave, phase, ang=0.):
    """Бегущая волна: ткань, щупальца, рваные края."""
    c, s = math.cos(ang), math.sin(ang)
    def f(p):
        k = np.sin((p[:, 0] * c + p[:, 1] * s) / wave + phase) * amp
        return p + np.stack([-s * k, c * k], 1)
    return f


def squash(cx, cy, sx, sy, rot=0.):
    r = math.radians(rot); c, s = math.cos(r), math.sin(r)
    def f(p):
        u, v = p[:, 0] - cx, p[:, 1] - cy
        a, b = (u * c + v * s) * sx, (-u * s + v * c) * sy
        return np.stack([cx + a * c - b * s, cy + a * s + b * c], 1)
    return f
