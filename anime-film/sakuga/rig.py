"""Скелет и цельный силуэт: части тела сначала объединяются в одну форму, потом получают один контур и одну тень.
Так фигура не распадается на пятна даже на общем плане."""
import math
import numpy as np
import skia


def ik(a, b, l1, l2, side=1):
    """Сустав двухзвенной конечности от a к b; side задаёт, куда смотрит колено или локоть. Возвращает (сустав, конец)."""
    a, b = np.array(a, 'f8'), np.array(b, 'f8'); d = b - a; L = max(np.hypot(*d), 1e-6)
    m = min(L, (l1 + l2) * .999); u = d / L; b = a + u * m
    x = (l1 * l1 - l2 * l2 + m * m) / (2 * m); y = math.sqrt(max(l1 * l1 - x * x, 0)) * side
    return a + u * x + np.array((u[1], -u[0])) * y, b


def limb(a, b, prof):
    """Мышца между суставами: prof = [(t, ширина слева, ширина справа), ...] по ходу a → b."""
    a, b = np.array(a, 'f8'), np.array(b, 'f8'); d = b - a; L = max(np.hypot(*d), 1e-6); u = d / L; n = np.array((u[1], -u[0]))
    left = [a + d * t + n * l for t, l, _ in prof]; right = [a + d * t - n * r for t, _, r in prof[::-1]]
    return np.array(left + right)


def union(p, shapes):
    out = None
    for s in shapes:
        q = p.path(s) if not isinstance(s, skia.Path) else s
        out = q if out is None else skia.Op(out, q, skia.PathOp.kUnion_PathOp)
    return out


def mass(p, shapes, c, shade, w=4., light=(7, -6), ink=None, rim=None):
    """Форма с одним контуром. light — сдвиг светлой области: остаток становится жёсткой тенью."""
    u = union(p, shapes); p.c.drawPath(u, p.paint(shade))
    p.c.save(); p.c.clipPath(u, skia.ClipOp.kIntersect, True)
    lit = skia.Path(u); lit.offset(*light); p.c.drawPath(lit, p.paint(c))
    if rim:
        q = p.paint(rim); q.setStyle(skia.Paint.kStroke_Style); q.setStrokeWidth(5); r = skia.Path(u); r.offset(-1, 1); p.c.drawPath(r, q)
    p.c.restore(); outline(p, u, w, ink); return u


def outline(p, path, w=4., ink=None):
    q = p.paint(ink or p.ink_color); q.setStyle(skia.Paint.kStroke_Style); q.setStrokeWidth(w * p.lw); q.setStrokeJoin(skia.Paint.kMiter_Join); q.setStrokeMiter(3)
    p.c.drawPath(path, q)


def frame_of(a, b):
    """Положение и поворот системы координат части: начало в a, ось −y смотрит на b."""
    d = np.array(b, 'f8') - np.array(a, 'f8'); return dict(x=a[0], y=a[1], rot=math.degrees(math.atan2(d[0], -d[1])), at=(0, 0))


def walk(ph, stride=80., lift=34., stance=.58):
    """Стопа в цикле ходьбы, ph ∈ [0,1): (x, y, наклон). Опорная стопа едет назад ровно со скоростью земли."""
    ph %= 1
    if ph < stance:
        k = ph / stance; r = -18 * max(0, 1 - k * 6) + 34 * max(0, (k - .72) / .28) ** 1.5
        return stride * (1 - 2 * k), -10 * max(0, (k - .72) / .28) ** 1.4, r
    k = (ph - stance) / (1 - stance); e = k * k * (3 - 2 * k)
    return stride * (2 * e - 1), -10 * (1 - k) - lift * math.sin(math.pi * k) ** 1.2, 34 * (1 - e) - 18 * e + 14 * math.sin(math.pi * k)


def speed_of(stride, period, stance=.58): return 2 * stride / (stance * period)
