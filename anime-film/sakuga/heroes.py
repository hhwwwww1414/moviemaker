"""Оригинальные герои: мечник Рэн и каменный дух Уголёк.

Рэн — тёмно-синий хвост, охристый дорожный плащ, шрам на подбородке. Уголёк — гранёный камень с бирюзовыми трещинами и гребнем.
Конечность вместе с сапогом или кистью — одна форма с одним контуром; одежда и обмотка — области внутри неё.
Меч ведёт кисти: сначала считается рукоять, потом обе руки дотягиваются до неё.
"""
from contextlib import contextmanager
import math
import numpy as np
import skia
from .pen import mix, sway, beziers
from .rig import ik, union

C = dict(line='#241a24', skin='#f0c6a0', skin2='#c98a72', blush='#e08f78', hair='#2f416e', hair2='#1d2848', hair3='#6d8fc4', cloak='#d49a3e', cloak2='#96602c', cloak3='#efc06c',
         coat='#4a4358', coat2='#2d2838', trim='#b8493a', trim2='#7a2a2c', pants='#75695f', pants2='#4a4040', boot='#4d3429', boot2='#2e1f1e', wrap='#d8c9ac', wrap2='#9a8672', eye='#c07a28', eye2='#5a2c18',
         stone='#56566a', stone2='#363647', stone3='#7f8299', glow='#5ff0df', glow2='#c9fff6')
V = lambda *a: np.array(a, 'f8')


@contextmanager
def space(p, at, scale, rot, flip=False):
    """Система координат части; толщина линии почти не зависит от масштаба."""
    lw = p.lw; p.lw = lw / scale ** .8
    p.c.save(); p.c.translate(*map(float, at)); p.c.rotate(float(rot)); p.c.scale(-scale if flip else scale, scale)
    try: yield
    finally: p.c.restore(); p.lw = lw


def tube(pts, prof, n=26, soft=.22):
    """Цельная конечность: осевая через суставы со скруглённым изгибом, prof = [(доля длины, слева, справа)]."""
    P = [V(*q) for q in pts]; L = []
    for i, q in enumerate(P):
        if 0 < i < len(P) - 1:
            a, b = q + (P[i - 1] - q) * soft, q + (P[i + 1] - q) * soft; T = np.linspace(0, 1, 7)[:, None]; L += list((1 - T) ** 2 * a + 2 * T * (1 - T) * q + T ** 2 * b)
        else: L.append(q)
    L = np.array(L); s = np.r_[0, np.cumsum(np.hypot(*np.diff(L, axis=0).T))]; s /= s[-1]; t = np.linspace(0, 1, n)
    c = np.stack([np.interp(t, s, L[:, k]) for k in (0, 1)], 1); d = np.gradient(c, axis=0); d /= np.maximum(np.hypot(*d.T), 1e-6)[:, None]; m = np.stack([d[:, 1], -d[:, 0]], 1)
    k = np.array(prof); w1, w2 = (np.interp(t, k[:, 0], k[:, j]) for j in (1, 2))
    # на внутренней стороне сгиба ширина не больше радиуса кривизны: иначе контур выворачивается петлёй
    an = np.unwrap(np.arctan2(d[:, 1], d[:, 0])); q = np.gradient(an) / np.maximum(np.hypot(*np.gradient(c, axis=0).T), 1e-6)
    w1 = np.where(q < 0, np.minimum(w1, .9 / np.maximum(-q, 1e-6)), w1)[:, None]; w2 = np.where(q > 0, np.minimum(w2, .9 / np.maximum(q, 1e-6)), w2)[:, None]
    return np.vstack([c + m * w1, (c - m * w2)[::-1]])


def limb(pts, prof):
    """Конечность с одним сгибом: два прямых сегмента и круглый сустав, слитые в форму. Складка на сгибе — чистый угол."""
    a, j, b = (V(*q) for q in pts); l1, l2 = np.hypot(*(j - a)), np.hypot(*(b - j)); s = l1 / (l1 + l2); k = np.array(prof); w = lambda t, i: float(np.interp(t, k[:, 0], k[:, i])); out = None
    def seg(p0, p1, t0, t1):
        T = sorted({t0, t1, *np.linspace(t0, t1, 9)}); d = (p1 - p0) / max(np.hypot(*(p1 - p0)), 1e-6); n = V(d[1], -d[0]); c = [p0 + (p1 - p0) * (t - t0) / (t1 - t0) for t in T]
        return np.array([q + n * w(t, 1) for q, t in zip(c, T)] + [q - n * w(t, 2) for q, t in zip(c[::-1], T[::-1])])
    r = max(w(s, 1), w(s, 2)); A = np.linspace(0, 2 * math.pi, 17)[:-1]; d1, d2 = (j - a) / l1, (b - j) / l2; o = cross2(d1, d2); r = w(s, 1) if o > 0 else w(s, 2)
    for q in (seg(a, j, 0, s), seg(j, b, s, 1), np.stack([j[0] + r * np.cos(A), j[1] + r * np.sin(A)], 1)):
        e = skia.Path(); bz = beziers(q, (False,) * len(q), True); e.moveTo(*map(float, bz[0][0]))
        for _, u, v, z in bz: e.cubicTo(*map(float, (*u, *v, *z)))
        e.close(); out = e if out is None else skia.Op(out, e, skia.PathOp.kUnion_PathOp)
    return out


def cross2(a, b): return a[0] * b[1] - a[1] * b[0]


def piece(p, shapes, c, shade, w=3., light=(7, -5), parts=(), ink=None):
    """Один силуэт: заливка, цветные области parts = [(форма, цвет, тень)], жёсткая тень и общий контур."""
    u = union(p, shapes); cv = p.c; cv.drawPath(u, p.paint(shade)); cv.save(); cv.clipPath(u, skia.ClipOp.kIntersect, True)
    lit = skia.Path(u); lit.offset(*map(float, light)); cv.drawPath(lit, p.paint(c))
    for s, a, b in parts:
        k = p.path(s); cv.drawPath(k, p.paint(b)); cv.save(); cv.clipPath(k, skia.ClipOp.kIntersect, True); cv.drawPath(lit, p.paint(a)); cv.restore(); line(p, k, w * .7, ink)
    cv.restore(); line(p, u, w, ink); return u


def line(p, path, w=3., ink=None):
    q = p.paint(ink or p.ink_color); q.setStyle(skia.Paint.kStroke_Style); q.setStrokeWidth(w * p.lw); q.setStrokeJoin(skia.Paint.kRound_Join); q.setStrokeCap(skia.Paint.kRound_Cap); p.c.drawPath(path, q)


def pt(*q): return ' '.join(f'{a[0]:.1f},{a[1]:.1f}' for a in q)


# --------------------------------------------------------------------------- Рэн: голова (3/4 вправо), центр черепа в (0, 0), подбородок y ≈ 200
FACE = '-98,-40! -96,20 -92,72 -80,118 -54,152 -12,180 30,197 56,198 76,186! 92,164 108,132 118,104 126,82 131,62 126,40 124,20! 132,-4 134,-34 126,-80! 40,-130 -60,-110'


def ren_head(p, at, scale=1., rot=0., mood='calm', blink=0., look=(0., 0.), wind=0., flip=False, near=False):
    """mood: calm | smile | focus | shout. near — крупный план: больше линий и бликов."""
    p.ink_color = C['line']
    with space(p, at, scale, rot, flip):
        # затылок: волосы стянуты назад к узлу
        p.fill('70,-150! 10,-186 -70,-178 -130,-132 -156,-70 -150,-6 -122,44! -96,72 -84,84! -70,40 -60,-40', C['hair2'], 4)
        # шея рисуется телом; лицо
        p.fill(FACE, C['skin'], 4.4)
        with p.clip(FACE):
            p.fill('-110,-60! 140,-90! 134,-8! 96,-20 60,-4 24,-14 -20,10 -52,4 -66,60 -60,106 -40,144 0,174 40,200! -110,200!', C['skin2'], a=.62)     # тень чёлки и щеки
            p.oval(18, 104, 30, 13, C['blush'], a=.22, blur=8); p.oval(104, 100, 14, 11, C['blush'], a=.22, blur=6)
        # ухо
        p.fill('-84,18! -104,-6 -124,2 -122,34 -108,66 -90,80 -80,72!', C['skin'], 4); p.fill('-90,20! -106,8 -112,24 -102,50 -90,60!', C['skin2']); p.lines('-88,18 -106,10 -110,30 -98,52', 2.4)
        eyes(p, mood, blink, look, near)
        # нос: короткая тень и кончик
        p.fill('102,92! 112,99 104,108! 96,106 92,102!', C['skin2']); p.lines('108,84 114,98 103,108', 3, taper=(.5, .15))
        mouth(p, mood)
        p.lines('38,172 50,179 61,191', 4, '#a5574a', taper=(.2, .2)); p.lines('46,186 56,176', 2.4, '#a5574a')      # шрам
        if near: p.lines('60,150 72,153 84,150', 2.4, C['skin2'], taper=(.4, .4))
        hair_front(p, wind, near)


def eyes(p, mood, blink, look, near):
    op = 1 - blink; sq = {'focus': .74, 'shout': .92, 'smile': .86}.get(mood, .9)
    # верхнее веко: внешний угол → внутренний; прикрытие опускает веко, а не сжимает глаз
    U1, S1 = '-42,38! -28,12 2,-2 34,6 58,30!', '-42,46! -26,52 2,58 34,56 58,46!'; U2, S2 = '94,30! 102,6 114,-2 126,6 131,24!', '94,46! 102,54 114,57 124,53 130,44!'
    lo1, lo2 = '58,46! 40,60 10,66 -18,60 -42,46!', '130,44! 124,58 112,63 102,58 94,46!'
    for U, S, lo, x, rx, ry, w in ((U1, S1, lo1, 11, 21, 31, 9.5), (U2, S2, lo2, 113, 12, 29, 8)):
        up = mix(S, U, op * sq + (0 if op < 1 else 0)); eye = up + ' ' + lo
        if op > .12:
            p.fill(eye, '#fbf6ee')
            with p.clip(eye):
                X, Y = x + look[0] * (1 if x < 60 else .6), 32 + look[1]
                p.oval(X, Y, rx, ry, C['eye2']); p.oval(X, Y + 6, rx * .84, ry * .78, ('lin', X, Y - 20, X, Y + 30, '#7a3d1c', C['eye'], '#f6c765')); p.oval(X, Y - 2, rx * .42, ry * .46, '#2a1210')
                p.oval(X - rx * .38, Y - ry * .42, rx * .32, ry * .24, '#ffffff'); p.oval(X + rx * .4, Y + ry * .42, rx * .16, ry * .13, '#fff2cf')
                p.c.drawPath(p.path(up, False), stroke(p, 17, '#7d6a7c', .5))           # тень века на белке
        p.ink(up, w, taper=(.16, .22), rough=.05); p.lines(lo.split(' ', 1)[1].rsplit(' ', 1)[0], 2.4, '#7a4a44', taper=(.3, .3))
        if near or op > .5: p.lines('-34,2 -8,-14 26,-10 48,6' if x < 60 else '102,-8 114,-14 126,-8', 2.2, '#9a5c50', taper=(.3, .4))
    p.ink('-42,40 -50,34 -57,24', 5, taper=(0, .8))
    b = {'focus': (9, 15), 'shout': (4, 15), 'smile': (-6, -5)}.get(mood, (0, 2))     # (опущение, наклон к переносице)
    p.fill(f'-52,{-22 + b[0]}! -24,{-42 + b[0]} 20,{-42 + b[0] + b[1] * .5} 62,{-26 + b[0] + b[1]}! 60,{-17 + b[0] + b[1]}! 20,{-31 + b[0] + b[1] * .5} -20,{-32 + b[0]}!', C['hair2'])
    p.fill(f'92,{-24 + b[0] + b[1]}! 108,{-37 + b[0] + b[1] * .4} 132,{-33 + b[0]}! 118,{-28 + b[0] + b[1] * .3} 94,{-15 + b[0] + b[1]}!', C['hair2'])


def stroke(p, w, c, a=1.):
    q = p.paint(c, a); q.setStyle(skia.Paint.kStroke_Style); q.setStrokeWidth(w); return q


def mouth(p, mood):
    if mood == 'shout':
        m = '46,134! 70,128 98,130! 96,150 82,170 64,170 52,156'; p.fill(m, '#6b2430', 3.4)
        with p.clip(m): p.fill('40,126! 100,122! 98,140! 70,141 46,144!', '#fff6ec'); p.oval(74, 168, 17, 9, '#d5706a')
    elif mood == 'smile': p.lines('40,136 58,148 80,147 98,134', 4, taper=(.12, .2)); p.lines('36,132 40,137 40,142', 2.6)
    elif mood == 'focus': p.lines('50,142 70,139 94,141', 4, taper=(.15, .25))
    else: p.lines('50,141 70,142 92,138', 3.6, taper=(.15, .3))


def hair_front(p, wind, near):
    H, D, L = C['hair'], C['hair2'], C['hair3']
    with p.warp(sway((0, -140), 260, wind, abs(wind) * -.12)):
        # прядь перед ухом
        p.fill('-104,-70! -112,-10 -100,50 -78,104 -58,134! -62,90 -58,40 -46,-10 -30,-60!', H, 4); p.fill('-104,-40! -106,10 -92,60 -66,116! -80,60 -84,0!', D)
        # шапка волос, гладко назад
        p.fill('136,-40! 146,-92 124,-146 92,-172! 108,-196 104,-214! 80,-206 52,-190! 34,-206 10,-222 -14,-224! -8,-210 -16,-196! -50,-200 -88,-200 -112,-190! -96,-180 -106,-170! -138,-142 -160,-84! -140,-66 -112,-50 -96,-32! -60,-60 0,-84 60,-86 104,-70!', H, 4.4)
        # чёлка: крупные пряди от пробора
        p.fill('70,-172! 30,-140 -16,-96 -52,-40 -66,20! -44,2 -30,-22! -34,8 -40,24! -8,0 10,-40 20,-60! 22,-34 16,-14! 48,-50 72,-100 84,-150!', H, 4)
        p.fill('66,-172! 62,-120 58,-60 74,12! 88,-10 90,-40! 98,-20 104,-6! 116,-30 116,-60! 128,-36 138,-20! 148,-70 134,-130 100,-164!', H, 4)
        p.fills('50,-140! 10,-90 -30,-40 -62,16! -36,-6 -6,-50 30,-100!|74,-150! 72,-90 72,-30 75,8! 86,-20 86,-80!|110,-140! 118,-90 124,-50 137,-24! 142,-70 132,-120!', D, a=.8)
        # блик полосой
        p.fill('-120,-128! -80,-152 -30,-160 20,-156! 14,-146 -4,-148! -10,-138 -22,-146! -50,-142 -62,-130! -72,-136 -100,-122 -112,-108!', L, a=.85); p.fill('84,-146! 104,-136 120,-114 126,-92! 114,-106 104,-112! 102,-122 90,-134!', L, a=.85)
        p.lines('-150,-80 -110,-110 -50,-128|-136,-50 -100,-80 -40,-104|60,-178 40,-150 10,-120', 2.6, '#141c36')
        if near: p.lines('-140,-104 -90,-134 -30,-146|100,-160 120,-120 128,-80|-20,-88 -44,-46 -56,-6|84,-130 80,-80 80,-30|-90,-30 -92,20 -76,70', 2.2, '#141c36'); p.lines('-66,-70 -80,-20 -82,30|30,-120 0,-80 -22,-44', 2, L, a=.7)


def tail_of(p, at, scale, strands, wind=0):
    """Хвост: пряди-цепи, самая длинная задаёт массу, остальные — рваный край. Точки уже в мировых координатах."""
    k = scale
    for q, w, c in strands[::-1]:
        s = tube(q, [(0, 13 * w * k, 13 * w * k), (.12, 26 * w * k, 26 * w * k), (.45, 34 * w * k, 32 * w * k), (.8, 17 * w * k, 16 * w * k), (1, .6, .6)], 24, .5); p.fill(union(p, [s]), c); line(p, union(p, [s]), 3)
    q = strands[0][0]; m = len(q); o = V(5 * k, -7 * k); p.ink(q[1:m - 2] + o, 11 * k, C['hair3'], a=.75, taper=(.4, .7)); p.ink(q[1:] - o, 3, '#141c36', taper=(.2, .4))
    a, d = V(*at), V(*(q[1] - q[0])); d /= max(np.hypot(*d), 1e-6); n = V(-d[1], d[0]); p.fill(np.array([a - n * 17 * k - d * 9 * k, a + n * 17 * k - d * 9 * k, a + n * 18 * k + d * 9 * k, a - n * 18 * k + d * 9 * k]), C['trim'], 3)


# --------------------------------------------------------------------------- Рэн: тело
THIGH, SHIN, UARM, FARM, ANKLE = 139, 138, 94, 92, 27
HEAD = .235


def foot(ph, stride, stance=.6, lift=34.):
    """Перекат стопы: пятка → вся подошва → носок. Возвращает (x стоящей стопы, подъём, угол, сгиб носка)."""
    ph %= 1; v = 2 * stride / stance
    if ph < stance:
        k = ph / stance; a = -20 * max(0, 1 - k / .16) ** 1.4 + 46 * max(0, (k - .62) / .38) ** 1.6; return stride * (1 - 2 * k), 0., a, max(a, 0)
    k = (ph - stance) / (1 - stance); m = v * (1 - stance)          # на отрыве и касании скорость стопы равна скорости земли
    x = (2 * k ** 3 - 3 * k * k + 1) * -stride + (k ** 3 - 2 * k * k + k) * -m + (3 * k * k - 2 * k ** 3) * stride + (k ** 3 - k * k) * -m
    a = 46 + (-20 - 46) * (k * k * (3 - 2 * k)); return x, lift * math.sin(math.pi * k) ** 1.5, a, max(0, 46 * (1 - k * 2.2))


def rot(v, a): c, s = math.cos(math.radians(a)), math.sin(math.radians(a)); return V(v[0] * c - v[1] * s, v[0] * s + v[1] * c)


def sole(F):
    """F = (x, y земли, подъём, угол, сгиб) → опорные точки стопы. Наклон идёт вокруг носка или пятки, они остаются на земле."""
    x, y, up, a, bend = F; piv = V(30, 0) if a > 0 else V(-17, 0); o = V(x, y - up)
    f = lambda *q: o + piv + rot(V(*q) - piv, a)
    ball = f(30, 0); t = lambda *q: ball + rot(V(*q) - V(30, 0), a - bend)
    return dict(ankle=f(0, -ANKLE), pts=[f(-13, -34), f(-19, -16), f(-19, -4), f(-14, 0), f(8, -1), f(30, 0), t(44, 0), t(53, -3), t(52, -11), t(42, -17), f(27, -20), f(14, -34)], sole=[f(-19, -5), f(30, -5), t(53, -5), t(54, 2), f(30, 3), f(-19, 3)])


def leg(p, hip, F, far=False):
    """Нога одной формой: голень и сапог — общий силуэт, штанина напущена сверху."""
    S = sole(F); k, a = ik(hip, S['ankle'], THIGH, SHIN, 1); d = a - S['ankle']; q = np.array(S['pts']) + d
    b, b2, c, c2 = ('#3c2924', '#251a1b', '#5b5150', '#3a3337') if far else (C['boot'], C['boot2'], C['pants'], C['pants2'])
    s = (a - k) / max(np.hypot(*(a - k)), 1e-6); n = V(s[1], -s[0]); cut = lambda t, w=24: (k + (a - k) * t, w)
    m, _ = cut(.74); m2, _ = cut(.83)
    piece(p, [tube([k, a + s * 7], [(0, 20, 20), (.3, 21, 27), (.7, 15, 18), (1, 14, 14)]), q], b, b2, 3, (4, -4),
          parts=[(np.array(S['sole']) + d, '#2a1c1c', '#1a1114'), (np.array([m - n * 21, m + n * 21, m2 + n * 21, m2 - n * 21]), C['trim'] if not far else C['trim2'], C['trim2'])])
    e = k + (a - k) * .5
    piece(p, [limb([hip, k, e], [(0, 38, 42), (.35, 40, 40), (.68, 31, 31), (.86, 31, 37), (.95, 29, 35), (1, 17, 19)])], c, c2, 3, (8, -4))
    u = (k - hip) / max(np.hypot(*(k - hip)), 1e-6); m = V(u[1], -u[0])
    p.lines(pt(k - m * 26 - u * 10, k - m * 4 - u * 2, k + m * 12 - u * 8) + '|' + pt(k - m * 28 + s * 8, k - m * 8 + s * 14, k + m * 8 + s * 10) + '|' + pt(e - n * 26 - s * 16, e - n * 18 - s * 4), 2.2, c2 if far else '#3a3034')
    return k


def hand(p, at, ang, far=False, k=1.):
    """Кулак на рукояти: ang — направление рукояти к гарде."""
    c, c2 = ('#c99a80', '#96624f') if far else (C['skin'], C['skin2'])
    with p.move(at[0], at[1], k, ang, (0, 0)):
        piece(p, ['-19,-9 -12,-16 2,-17 15,-14 19,-5 18,8 12,14 -10,14 -18,9'], c, c2, 2.8, (2, -3)); p.lines('-9,-3 -10,13|0,-4 0,14|9,-4 10,13', 1.7)


def arm(p, sh, h, side, far=False):
    """Рукав до локтя, обмотанное предплечье — в одном силуэте с запястьем."""
    e, w = ik(sh, h, UARM, FARM, side); c, c2 = ('#3b3547', '#262130') if far else (C['coat'], C['coat2']); b, b2 = ('#a99a84', '#746456') if far else (C['wrap'], C['wrap2'])
    piece(p, [limb([sh, e, w], [(0, 24, 24), (.1, 27, 27), (.3, 24, 23), (.5, 18, 18), (.62, 20, 18), (.85, 13, 12), (1, 11, 11)])], b, b2, 3, (4, -5))
    u = (w - e) / max(np.hypot(*(w - e)), 1e-6); n = V(u[1], -u[0]); L = lambda t, s: e + (w - e) * t + n * s
    p.lines('|'.join(pt(L(t, 17), L(t + .05, 0), L(t + .13, -16)) for t in (.42, .56, .7, .83)), 1.8, b2)
    m = e + u * 24
    piece(p, [limb([sh, e, m], [(0, 25, 25), (.14, 29, 29), (.5, 26, 26), (.8, 25, 25), (1, 27, 29)])], c, c2, 3, (5, -5)); p.lines(pt(m + n * 24 - u * 7, m - u * 5, m - n * 26 - u * 7), 3.4, C['trim'] if not far else C['trim2'])
    d = (e - sh) / max(np.hypot(*(e - sh)), 1e-6); q = V(d[1], -d[0]); p.lines(pt(e - q * 18 - d * 16, e - d * 9, e + q * 6 - d * 14) + '|' + pt(e - q * 14 - d * 30, e + q * 2 - d * 25), 2, '#1f1a28')
    return w


BLADE, HILT = 214., 62.


G0 = HILT * .5 + 6                                   # где начинается клинок
TIP = (G0 + BLADE, -9.)
# местные координаты: +y — сторона, которой клинок идёт в ударе. Лезвие выпуклое и смотрит туда, обух вогнутый — сзади
SPINE = ((G0, -6.), (G0 + BLADE * .5, -.5), (G0 + BLADE * .82, -4.), TIP)
EDGE = ((G0, 6.), (G0 + BLADE * .5, 10.5), (G0 + BLADE * .8, 7.), (G0 + BLADE - 13, 1.5), TIP)
RIDGE = ((G0, .5), (G0 + BLADE * .5, 4.5), (G0 + BLADE * .82, .5), (G0 + BLADE - 17, -2.8), TIP)      # грань между обухом и лезвием


def katana(p, H, ang, k=1.):
    """Меч целиком. H — середина рукояти, ang — направление острия."""
    s = lambda q: ' '.join(f'{x:.1f},{y:.1f}' for x, y in q)
    with p.move(H[0], H[1], k, ang, (0, 0)):
        g = G0; shape = lambda low: s(SPINE[:1]) + '! ' + s(SPINE[1:-1]) + ' ' + s(SPINE[-1:]) + '! ' + s(low[1:-1][::-1]) + ' ' + s(low[:1]) + '!'
        p.fill(shape(EDGE), '#eef5fa'); p.fill(shape(RIDGE), '#66708a'); line(p, p.path(shape(EDGE)), 2.2)
        p.fill(f'{g},-8! {g + 13},-9! {g + 13},7! {g},8!', '#d8a94a', 2)
        handle(p)


def handle(p):
    a, b = -HILT * .5 - 4, HILT * .5 + 2
    p.fill(f'{a},-7! {b},-7.5! {b},7.5! {a},7!', '#7e2a30', 2.6)
    for i in range(5): x = a + 9 + i * 12.5; p.fill(f'{x - 5},0! {x},-5! {x + 5},0! {x},5!', '#f0dfb8')
    p.fill(f'{a - 5},-8! {a + 3},-8! {a + 3},8! {a - 5},8!', '#d8a94a', 2); p.oval(b + 3, 0, 4.5, 17, '#d8a94a', line=2.4)


def saya(p, mouth_, ang, L=226.):
    """Ножны: устье в mouth_, хвост в сторону, обратную ang."""
    with p.move(mouth_[0], mouth_[1], 1, ang, (0, 0)):
        p.fill(f'2,-9! -{L * .5},-13 -{L},-7! -{L + 5},2 -{L},8! -{L * .5},3 2,9!', '#2b2433', 3); p.lines(f'-14,-5 -{L * .5},-8 -{L - 12},-2', 2.6, '#6d6280'); p.fill('4,-10! -10,-10.6! -10,8.6! 4,10!', '#d8a94a', 2.2); p.fill('-46,-12! -62,-13! -62,7! -46,8!', C['trim'], 2.4)


def frame(P):
    """Опорные точки корпуса по позе."""
    hip = V(*P['hip']); t = math.radians(P['lean']); t2 = math.radians(P['lean'] + P.get('bend', 0)); up, up2 = V(math.sin(t), -math.cos(t)), V(math.sin(t2), -math.cos(t2)); fw, fw2 = V(math.cos(t), math.sin(t)), V(math.cos(t2), math.sin(t2)); tw = P.get('twist', 0.)
    waist = hip + up * 62; chest = waist + up2 * 70; neck = chest + up2 * 50
    return dict(hip=hip, waist=waist, chest=chest, neck=neck, up=up, fw=fw, up2=up2, fw2=fw2, shN=neck - up2 * 20 - fw2 * (22 - tw), shF=neck - up2 * 18 + fw2 * (24 - tw), a2=P['lean'] + P.get('bend', 0),
                head=neck + up2 * 56 + fw2 * 8 + rot(V(0, 0), 0), headrot=(P['lean'] + P.get('bend', 0)) * .35 + P.get('head', 0))


def knot(P): J = frame(P); return J['head'] + rot(V(-140, -96) * HEAD, J['headrot'])


def cape_line(P):
    """Точка крепления переднего края плаща; остальное полотнище расходится от него за спину."""
    J = frame(P); return J['neck'] - J['up2'] * 12 + J['fw2'] * 2


def cape_body(P, q):
    """Плащ не проходит сквозь спину и бёдра: точки остаются позади линии тела."""
    J = frame(P); r = q.reshape(-1, 2).copy()
    for a, b, off, n in ((J['neck'], J['hip'], 2, 0), ):
        d = (b - a); L = np.hypot(*d); d = d / L; m = V(d[1], -d[0])
        if m[0] < 0: m = -m
        s = (r - a) @ d; x = (r - a) @ m; lim = np.where(s < 40, 14, -2 + np.clip(s - 150, 0, 200) * .1); over = np.clip(x - lim, 0, None); r -= over[:, None] * m
    return r.reshape(q.shape)


def cape(p, Q):
    """Q — (ряды, колонки, 2): контур по краям полотна, складки по внутренним колонкам, тень там, где ткань собралась."""
    edge = np.vstack([Q[:, 0], Q[-1, 1:-1], Q[::-1, -1], Q[0, 1:-1][::-1]]); u = union(p, [edge]); p.c.drawPath(u, p.paint(C['cloak'])); p.c.save(); p.c.clipPath(u, skia.ClipOp.kIntersect, True)
    n = Q.shape[1]
    for i in range(n - 1):
        a, b = Q[:, i], Q[:, i + 1]; m = a + (b - a) * .55; p.fill(np.vstack([a[1:], m[1:][::-1]]), C['cloak2'], a=.9)
        if i % 2: p.ink(b[2:] - (b[2:] - a[2:]) * .18, 7, C['cloak3'], taper=(.6, .1), a=.8)
    k = Q[-1] + (Q[-2] - Q[-1]) * .28; line(p, p.path(k, False), 5, C['trim']); p.c.restore()
    for i in range(1, n - 1): p.ink(Q[1:, i], 2.6, '#5f3420', taper=(.5, .06))
    line(p, u, 3.2)


def cowl(p, J, k=1.):
    """Ворот плаща: закрывает плечи и низ шеи."""
    with space(p, J['neck'], k, J['a2']):
        piece(p, ['-46,16 -44,-2 -30,-16 -10,-22 14,-20 32,-10 40,8 36,26 14,40 -16,42 -40,32'], C['cloak'], C['cloak2'], 3, (7, -6)); p.fill('-26,-10! -10,2 14,2 30,-6! 26,-18 6,-24 -16,-22', C['cloak2'], 2.4)
        p.lines('-34,4 -14,18 14,18 34,8|-38,20 -16,32 10,32', 2.2, '#5f3420'); p.oval(20, 17, 6, 6, '#e9d9a8', line=2.4)


def ren(p, P, Q=None, tails=None, mood='calm', blink=0., look=(0, 0), wind=0., near=False):
    """P: hip, lean, bend, twist, head, footN, footF = (x, y, подъём, угол, сгиб);
    sword = (рукоять, угол, доля в ножнах 0..1) или None; saya = (устье, угол); handN/handF — точки, если рука не на мече; grip2 — вторая рука на рукояти."""
    p.ink_color = C['line']; J = frame(P); fw, up = J['fw'], J['up']; sa = P['saya']; sw = P.get('sword'); two = P.get('grip2', 0.)
    if tails: tail_of(p, knot(P), HEAD, tails)
    if Q is not None: cape(p, Q)
    d = V(math.cos(math.radians(sw[1])), math.sin(math.radians(sw[1])))
    hF = V(*P['handF']); hF = hF + (sw[0] - d * 19 - hF) * two
    hN = V(*P['handN']) if P.get('handN') is not None else sw[0] + d * 13 * two
    if two < .5: arm(p, J['shF'], hF, P.get('elF', 1), True)
    leg(p, J['hip'] + fw * 13, P['footF'], True)
    back = sw[2] >= 1 and P.get('far')          # на замахе клинок проходит с дальней стороны головы
    if back: katana(p, *sw[:2])
    # меч в ножнах или ещё выходит из них — под корпусом и ножнами
    if sw[2] < 1: katana(p, *sw[:2]); saya(p, *sa); hand(p, sa[0] - V(math.cos(math.radians(sa[1])), math.sin(math.radians(sa[1]))) * 20 if two < .5 and P.get('hold', 1) else hF, sa[1], True)
    else:
        saya(p, *sa)
        if two < .5: hand(p, hF, sa[1], True)
    if two >= .5: arm(p, J['shF'], hF, P.get('elF', 1), True)
    leg(p, J['hip'] - fw * 13, P['footN'])
    # шея, корпус: талия и таз одной формой, полы куртки
    hd = J['head'] + rot(V(-30, 120) * HEAD, J['headrot']); piece(p, [tube([J['neck'] - J['up2'] * 14, hd], [(0, 17, 17), (1, 15, 15)])], C['skin'], C['skin2'], 3, (5, 8))
    f = lambda o, a, b, x, y: o + b * x + a * y
    h, w, c, n, u2, f2 = J['hip'], J['waist'], J['chest'], J['neck'], J['up2'], J['fw2']
    piece(p, [np.array([f(n, u2, f2, -30, -6), f(n, u2, f2, -44, -26), f(c, u2, f2, -46, 0), f(w, up, fw, -35, 6), f(h, up, fw, -42, 14), f(h, up, fw, -50, -34), f(h, up, fw, -10, -44), f(h, up, fw, 14, -34), f(h, up, fw, 48, -40), f(h, up, fw, 43, 12), f(w, up, fw, 36, 6), f(c, u2, f2, 50, 6), f(n, u2, f2, 44, -28), f(n, u2, f2, 26, -6)])], C['coat'], C['coat2'], 3.2, (10, -4))
    p.lines(pt(f(n, u2, f2, 14, -26), f(c, u2, f2, 20, 0), f(w, up, fw, 2, 14)), 5, C['trim'], taper=(0, 0)); p.lines(pt(f(c, u2, f2, -30, -14), f(c, u2, f2, -8, -24), f(w, up, fw, 6, 18)) + '|' + pt(f(h, up, fw, 12, 20), f(h, up, fw, 8, -6), f(h, up, fw, 14, -32)) + '|' + pt(f(h, up, fw, -28, 14), f(h, up, fw, -32, -24)), 2.2, '#1f1a28')
    piece(p, [np.array([f(w, up, fw, -38, -8), f(w, up, fw, 0, -14), f(w, up, fw, 40, -8), f(h, up, fw, 45, 20), f(h, up, fw, 0, 13), f(h, up, fw, -43, 20)])], C['trim'], C['trim2'], 3, (4, -5)); p.lines(pt(f(w, up, fw, -34, -20), f(w, up, fw, 0, -27), f(w, up, fw, 38, -20)), 2, C['trim2'])
    cowl(p, J)
    ren_head(p, J['head'], HEAD, J['headrot'], mood, blink, look, wind, near=near)
    if sw[2] >= 1:
        if not back: katana(p, *sw[:2])
        if two >= .5: hand(p, hF, sw[1], True)
    w = arm(p, J['shN'], hN, P.get('elN', -1)); hand(p, w, sw[1] if P.get('handN') is None else P.get('wrist', 80))
    # край ворота ложится на плечо ближней руки
    with space(p, J['neck'], 1, J['a2']): p.fill('-44,-2 -30,-14 -10,-10 6,8 4,26 -14,40 -38,34 -48,16', C['cloak']); p.fill('-48,17! -36,29 -14,33 5,22! 3,28 -14,40 -38,34', C['cloak2']); p.lines('8,10 6,28 -14,41 -39,35 -48,16 -44,-2', 3, taper=(.2, .1)); p.lines('-38,2 -28,12 -14,16|-22,-8 -10,4 2,10|-30,22 -18,26 -8,25', 1.8, '#7d4a24')
    return J


# --------------------------------------------------------------------------- Уголёк
def ember(p, at, scale=1., lean=0., squash=1., feet=((-24, 0, 0), (22, 0, 0)), arms=(20., 20.), blink=0., look=(0., 0.), mood='calm', pulse=.5, flip=False):
    """Каменный дух. at — точка на земле под центром; feet = (x, подъём, угол) от неё, arms — углы рук от вертикали.
    squash < 1 — присел: объём сохраняется, тело становится шире."""
    p.ink_color = '#1c1a28'; S, D, L = C['stone'], C['stone2'], C['stone3']; sx = squash ** -.5
    with space(p, at, scale, 0, flip):
        for i, (x, y, a) in enumerate(feet):
            c = (D, '#262635') if i else (S, D)
            piece(p, [tube([(x * .55, -58), (x, -y - 12)], [(0, 17, 17), (1, 15, 15)]), np.array([V(x, -y) + rot(V(*q), a) for q in ((-19, 0), (-18, -20), (0, -26), (18, -18), (27, -6), (26, 0))])], *c, 3.4, (4, -4))
        with p.move(0, -44, 1, lean, (0, 0)):
            p.c.scale(sx, squash)
            far_arm(p, arms[1], 46, True)
            body = '-62,-10! -78,-62! -70,-118! -38,-158! 14,-166! 56,-140! 76,-92! 70,-36! 44,-4! -14,8!'
            for q in ('-54,-138! -72,-196! -30,-164!', '-30,-156! -26,-228! 12,-160!', '6,-162! 30,-208! 42,-146!'): p.fill(q, S, 3.6); x = [t.split(',') for t in q.replace('!', '').split()]; p.fill(f'{x[0][0]},{x[0][1]}! {x[1][0]},{x[1][1]}! {(float(x[0][0]) + float(x[2][0])) / 2},{x[2][1]}!', D)
            p.fill(body, S); p.fills('-62,-10! -78,-62! -70,-118! -38,-158! -40,-104! -52,-54! -30,-14! -14,8!|-14,8! -30,-14! 20,-24! 70,-36! 44,-4!', D); p.fill('-38,-158! 14,-166! 56,-140! 30,-126! -14,-132!', L); p.fill('56,-140! 76,-92! 70,-36! 58,-66! 60,-104! 44,-128!', L, a=.75)
            p.lines('-38,-158 -40,-104 -52,-54 -30,-14 -14,8', 2, D); p.c.drawPath(p.path(body), stroke(p, 3.6 * p.lw, p.ink_color))
            g = .55 + .45 * pulse
            for q, w in (('-64,-96 -50,-88 -54,-70 -38,-58 -42,-40', 5), ('-54,-70 -66,-60', 3.4), ('28,-34 38,-22 30,-10 38,-2', 4.4), ('10,-160 4,-146 12,-138', 4), ('60,-120 66,-100 60,-90', 3.6)):
                if p.fx: p.ink(q, w * 3, C['glow'], a=.5 * g, blur=6, blend='Screen')
                p.ink(q, w, C['glow'], taper=(.1, .35)); p.ink(q, w * .4, C['glow2'], taper=(.2, .5))
            ember_face(p, blink, look, mood, g)
            far_arm(p, arms[0], -58, False)


def far_arm(p, a, x, far):
    c = (C['stone2'], '#262635') if far else (C['stone'], C['stone2']); o = V(x, -84); h = o + rot(V(0, 58), a)
    piece(p, [tube([o, o + rot(V(-3 if not far else 3, 30), a), h], [(0, 12, 12), (.6, 11, 11), (1, 14, 14)]), np.array([h + rot(V(*q), a) for q in ((-15, -10), (-19, 6), (-10, 20), (6, 21), (18, 9), (15, -9))])], *c, 3.2, (3, -4))
    k = h + rot(V(2, 20), a); m = h + rot(V(1, 8), a); p.lines(pt(k, m), 2)


def ember_face(p, blink, look, mood, g):
    """Лицо из двух светящихся глаз в тёмной впадине: эмоцию дают веки."""
    p.fill('-24,-118! 10,-124 50,-118! 64,-92! 52,-62! 10,-56 -20,-64! -32,-92!', '#1b1a28', 2.6)
    for x, rx in ((4, 15), (42, 12)):
        X, Y, ry = x + look[0], -91 + look[1], 19 * max(.08, 1 - blink)
        if mood == 'happy': p.ink(f'{X - rx},{Y + 7} {X - rx * .6},{Y - 5} {X},{Y - 11} {X + rx * .6},{Y - 5} {X + rx},{Y + 7}', 8, C['glow'], taper=(.15, .15)); continue
        if mood == 'wow': rx, ry = rx * 1.15, ry * 1.18
        if p.fx: p.oval(X, Y, rx * 1.5, ry * 1.4, C['glow'], a=.5 * g, blur=9, blend='Screen')
        p.oval(X, Y, rx, ry, C['glow']); p.oval(X + 1, Y + 3, rx * .62, ry * .62, C['glow2'])
        if blink < .5:
            p.oval(X + 2, Y, rx * .34, ry * .5, '#12313c'); p.oval(X - rx * .3, Y - ry * .4, rx * .26, ry * .2, '#ffffff')
        if mood == 'stern':
            with p.clip('-24,-118! 10,-124 50,-118! 64,-92! 52,-62! 10,-56 -20,-64! -32,-92!'): p.fill('-40,-130! 70,-130! 70,-104! 26,-88! -40,-112!', '#1b1a28')
