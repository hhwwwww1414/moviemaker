import random
import re
from contextlib import contextmanager
from functools import lru_cache

import skia as sk


@lru_cache(2048)
def contour(s):
    it = iter(re.findall(r"[MLCQZ]|-?\d+(?:\.\d+)?", s))
    p = sk.Path()
    cmd = "M"
    for k in it:
        if k == "Z":
            p.close()
            continue
        if k in "MLQC":
            cmd = k
            k = next(it)
        args = [float(k)] + [
            float(next(it)) for _ in range(dict(M=1, L=1, Q=3, C=5)[cmd])
        ]
        getattr(p, dict(M="moveTo", L="lineTo", Q="quadTo", C="cubicTo")[cmd])(*args)
        if cmd == "M":
            cmd = "L"
    return p


def rgba(c):
    return int(("ff" if len(c) == 6 else "") + c, 16)


def grad(x, y, u, v, *colors):
    return sk.GradientShader.MakeLinear([(x, y), (u, v)], [rgba(c) for c in colors])


def paint(c, width=0):
    p = sk.Paint(AntiAlias=True)
    if isinstance(c, str):
        p.setColor(rgba(c))
    else:
        p.setShader(c)
    if width:
        p.setStyle(sk.Paint.kStroke_Style)
        p.setStrokeWidth(width)
    return p


@contextmanager
def pose(x=0, y=0, z=1, r=0, w=1):
    canvas.save()
    canvas.translate(x, y)
    canvas.rotate(r)
    canvas.scale(z * w, z)
    try:
        yield
    finally:
        canvas.restore()


def draw(s, c=None, line=None, b=1):
    p = contour(s) if isinstance(s, str) else s
    if c:
        canvas.drawPath(p, paint(c))
    if line:
        canvas.drawPath(p, paint(line, b))


def trace(s, c, b=1):
    draw(s, None, c, b)


def oval(x, y, a, b, c, line=None, d=1):
    draw(sk.Path().addOval(sk.Rect.MakeXYWH(x - a, y - b, 2 * a, 2 * b)), c, line, d)


def hatch(x, y, w, h, n, col="99512145", angle=-0.5):
    rng = random.Random(int(x * 23 + y))
    p = sk.Path()
    for _ in range(n):
        X = x + rng.uniform(-w, w)
        Y = y + rng.uniform(-h, h)
        a = rng.uniform(4, 19)
        b = a * (angle + rng.uniform(-0.24, 0.24))
        p.moveTo(X, Y).lineTo(X + a, Y + b).lineTo(
            X + 2, Y + rng.uniform(0.6, 2.2)
        ).close()
    draw(p, col)


def start(width=1280):
    global canvas, surface
    surface = sk.Surface(width, width * 9 // 16)
    canvas = surface.getCanvas()
    canvas.scale(width / 760, width / 760)
    canvas.clear(rgba("100916"))


def pixels():
    return surface.makeImageSnapshot().toarray()[:, :, :3].copy()
