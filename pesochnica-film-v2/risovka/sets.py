"""Декорации: лаборатория на рассвете, экран камеры, надписи."""
import math
from functools import lru_cache
from pathlib import Path
import numpy as np
import skia
from PIL import Image, ImageDraw, ImageFont
from pen import W, H
from cast import P, ring, man, fold, stitch

FONTS = Path(__file__).resolve().parent / 'fonts'


def R(x0, y0, x1, y1): return skia.Path().addRect(skia.Rect.MakeLTRB(x0, y0, x1, y1))
def quad(*q): return skia.Path().addPoly([skia.Point(*a) for a in q], True)


@lru_cache(None)
def _font(k, n): return ImageFont.truetype(str(FONTS / f'Tiny5-{k}.woff2'), n)


@lru_cache(256)
def text_mask(s, n):
    """Пиксельная надпись Tiny5; кириллица и латиница лежат в разных файлах."""
    im = Image.new('L', (len(s) * n + 8, n * 2), 0); d = ImageDraw.Draw(im); d.fontmode = '1'; x = 2
    for c in s:
        f = _font('cyr' if 'Ѐ' <= c <= 'ӿ' else 'lat', n)
        d.text((x, n * 1.4), c, 255, f, anchor='ls'); x += f.getlength(c)
    a = np.array(im); ys, xs = np.nonzero(a)
    return a[ys.min():ys.max() + 1, xs.min():xs.max() + 1] if len(ys) else a[:1, :1]


def label(p, s, x, y, n=48, c='#fff4dc', a=1., anchor=0.):
    """Надпись внутри сцены; n — кегль в единицах кадра, шрифт строится на сетке 540×960."""
    m = text_mask(s, max(8, n // 2)); h, w = m.shape; x -= w * 2 * anchor
    from pen import color
    q = color(c); rgb = np.zeros((h, w, 3), 'u1'); rgb[:] = (skia.ColorGetR(q), skia.ColorGetG(q), skia.ColorGetB(q))
    p.image(rgb, a, m / 255., box=(x, y, x + w * 2, y + h * 2))


def sky(p, t, x=0):
    p.bg(('lin', 0, 150, 0, 1080, '#4f9fdc', '#8fd0ea', '#ffe0b4', '#ffb98c'))
    p.oval(330 + x * .1, 800, 330, 330, '#fff0b8', a=.75, blur=90); p.oval(330 + x * .1, 800, 74, 74, '#fffbe6')
    g = np.random.default_rng(4)
    for i in range(9):
        cx, cy, s = g.uniform(-60, 1140) + t * 7 + x * .15, g.uniform(230, 640), g.uniform(.6, 1.4)
        for dx, dy, r in ((-70, 6, 38), (-20, -12, 52), (44, 0, 44), (96, 12, 28)): p.oval(cx + dx * s, cy + dy * s, r * 1.5 * s, r * .55 * s, '#fff6e6', a=.62)
        p.oval(cx + 10, cy + 18 * s, 140 * s, 12 * s, '#ffb8a0', a=.45)
    for lay, (c, lit, y0, sc, par) in enumerate((('#9cc0dc', '#ffe6c0', 850, 90, .25), ('#7a9ccc', '#ffd8a0', 900, 150, .4), ('#5a78b0', '#ffd080', 1000, 130, .6))):
        g = np.random.default_rng(20 + lay); bx = -120.
        while bx < 1240:
            bw, bh = g.uniform(50, 120), g.uniform(.3, 1.6) * sc; X = bx + x * par
            p.c.drawPath(R(X, y0 - bh, X + bw, 1300), p.paint(c)); p.c.drawPath(R(X, y0 - bh, X + 9, 1300), p.paint(lit, .8))
            if g.random() < .35: p.c.drawPath(R(X + bw * .5, y0 - bh - 50, X + bw * .5 + 5, y0 - bh), p.paint(c))
            for wy in np.arange(y0 - bh + 14, 1080, 24):
                for wx in np.arange(X + 18, X + bw - 12, 19):
                    if g.random() < .42: p.c.drawPath(R(wx, wy, wx + 8, wy + 11), p.paint('#fff0c0' if g.random() < .6 else '#d8f2ff', .75))
            bx += bw + g.uniform(-4, 22)


def rack(p, x, y0, y1, w, t, seed, side=1):
    p.c.drawPath(R(x, y0, x + w, y1), p.paint('#5e78ac')); p.c.drawPath(R(x + 8, y0 + 10, x + w - 8, y1), p.paint('#31456f'))
    p.c.drawPath(R(x, y0, x + w, y0 + 10), p.paint('#dcecff')); g = np.random.default_rng(seed)
    for i, y in enumerate(np.arange(y0 + 24, y1 - 30, 34)):
        p.c.drawPath(R(x + 14, y, x + w - 14, y + 26), p.paint('#455f94')); p.c.drawPath(R(x + 14, y, x + w - 14, y + 4), p.paint('#8fb0e4'))
        for j in range(int((w - 40) // 15)):
            r = g.random(); on = math.sin(t * (3 + r * 6) + r * 40) > -.3
            if r < .6: p.c.drawPath(R(x + 22 + j * 15, y + 11, x + 31 + j * 15, y + 18), p.paint(('#5ff4ff', '#7dffb8', '#ffd36a')[int(r * 5) % 3] if on else '#2a5a80'))


def screen(p, x, y, w, h, t, kind):
    p.c.drawPath(R(x - 9, y - 9, x + w + 9, y + h + 9), p.paint('#dfe7f2')); p.c.drawPath(R(x, y, x + w, y + h), p.paint(('lin', x, y, x, y + h, '#145a88', '#0f3a68')))
    if kind == 0:
        for i in range(9):
            v = .3 + .6 * abs(math.sin(i * 1.7 + t * .8)); p.c.drawPath(R(x + 14 + i * (w - 28) / 9, y + h - 14 - v * h * .6, x + 14 + (i + .6) * (w - 28) / 9, y + h - 14), p.paint('#62f0ff'))
    elif kind == 1:
        g = np.random.default_rng(int(t * 3));
        for i in range(int(h // 18)): p.c.drawPath(R(x + 12, y + 12 + i * 18, x + 12 + g.uniform(.2, .85) * (w - 24), y + 19 + i * 18), p.paint('#8ff5d4' if i % 3 else '#ffd36a'))
    else:
        q = [(x + 10 + i * (w - 20) / 24, y + h * .55 + math.sin(i * .9 + t * 5) * h * .2 * math.exp(-((i - 12) / 7) ** 2)) for i in range(25)]
        p.ink(P(q), 5, '#ff8f9c', taper=(0, 0))


def board(p, x, y, s=1.):
    """Доска улик: фото, стикеры, красная нить."""
    p.c.save(); p.c.translate(x, y); p.c.scale(s, s)
    p.c.drawPath(R(-8, -8, 318, 398), p.paint('#8a5a3c')); p.c.drawPath(R(4, 4, 306, 386), p.paint('#e0b07c'))
    for i, (a, b, r, c) in enumerate(((60, 70, -5, '#f7a24c'), (196, 60, 4, '#9cc6f0'), (250, 190, -4, '#c3d6ee'), (70, 220, 6, '#8fd8c0'), (170, 300, -3, '#ff6a78'))):
        p.c.save(); p.c.translate(a, b); p.c.rotate(r)
        p.c.drawPath(R(-42, -46, 42, 52), p.paint('#fffaf0')); p.c.drawPath(R(-34, -38, 34, 26), p.paint('#3c5484'))
        if i < 4: p.oval(0, -10, 13, 15, '#efc4a4'); p.fill('-26,26 -18,8 18,8 26,26', c)
        else: ring(p, 0, -6, 17, 0, 1, 3, 6)
        p.c.restore()
    for a in ('60,24 196,14 250,144|196,14 70,174 170,254|250,144 170,254 60,24').split('|'): p.ink(a, 5, '#e02846', taper=(0, 0))
    for a, b in ((60, 24), (196, 14), (250, 144), (70, 174), (170, 254)): p.oval(a, b, 8, 8, '#ff5468')
    p.c.drawPath(R(230, 268, 290, 326), p.paint('#ffe66a')); p.lines('240,284 280,284|240,300 274,300', 4, '#8a6a20', taper=(0, 0)); p.c.restore()


def lab(p, t, x=0.):
    """Лаборатория на рассвете: панорамные окна, стойки, стол, доска улик. x — параллакс."""
    sky(p, t, x)
    X = x * .75                                               # рамы окон
    for i in range(-1, 6):
        a = i * 236 + X; p.c.drawPath(R(a, 180, a + 22, 1190), p.paint('#eef4fa')); p.c.drawPath(R(a + 15, 180, a + 22, 1190), p.paint('#8aa2c8')); p.c.drawPath(R(a, 180, a + 4, 1190), p.paint('#ffe2ac'))
    for y in (460, 1130): p.c.drawPath(R(0, y, W, y + 14), p.paint('#dfe9f4')); p.c.drawPath(R(0, y + 10, W, y + 16), p.paint('#8aa2c8'))
    p.c.drawPath(quad((0, 0), (W, 0), (W, 200), (0, 200)), p.paint(('lin', 0, 0, 0, 200, '#7f98c8', '#c8d8ee')))     # потолок
    for i in range(-3, 5): p.c.drawPath(quad((540 + i * 190 + X, 200), (540 + i * 340 + X, 0), (552 + i * 340 + X, 0), (546 + i * 190 + X, 200)), p.paint('#6480b4'))
    for i in (-1, 1):
        a = 540 + i * 270 + X; p.c.drawPath(quad((a - 60, 150), (a + 60, 150), (a + 100 + i * 50, 50), (a - 100 + i * 50, 50)), p.paint('#fffdf0')); p.oval(a, 110, 130, 60, '#fff6d8', a=.5, blur=30)
    # пол с отражением окон
    p.c.drawPath(R(0, 1190, W, H), p.paint(('lin', 0, 1190, 0, H, '#f2c8a4', '#a8b4d8', '#7088bc')))
    for i in range(-1, 6): a = i * 236 + X + 120; p.c.drawPath(quad((a - 95, 1190), (a + 95, 1190), (a + 95 + (a - 330) * .9, H), (a - 95 + (a - 330) * .9 - 60, H)), p.paint(('lin', 0, 1190, 0, H, '#fff2ce', '#ffe0b4'), .55))
    for i in range(-9, 10): p.ink(P([(540 + i * 110 + X, 1190), (540 + i * 230 + X, 1520), (540 + i * 380 + X, H)]), 3, '#7c90bc', taper=(0, 0), a=.6)
    for y in (1216, 1254, 1312, 1398, 1520, 1690): p.c.drawPath(R(0, y, W, y + 3), p.paint('#7c90bc', .6))
    X = x * 1.05                                              # стойки слева, табло, доска и стол справа
    for i, (a, w, y0, y1) in enumerate(((-40, 150, 250, 1420), (116, 104, 330, 1330), (226, 74, 390, 1270))): rack(p, a + X, y0, y1, w, t, 60 + i)
    p.c.drawPath(R(760 + X, 300, 1300 + X, 1200), p.paint(('lin', 760, 0, 1100, 0, '#dce6f4', '#b4c4e0'))); p.c.drawPath(R(760 + X, 300, 770 + X, 1200), p.paint('#ffe9c4'))
    board(p, 792 + X, 420, .95)
    p.c.drawPath(R(790 + X, 336, 1168 + X, 398), p.paint('#24406e')); label(p, 'КИБЕРЗАЩИТА', 806 + X, 353, 48, '#7ff4ff')
    p.c.drawPath(R(700 + X, 1120, 1300 + X, 1150), p.paint('#f4e2c8')); p.c.drawPath(R(700 + X, 1146, 1300 + X, 1160), p.paint('#b08a6c')); p.c.drawPath(R(730 + X, 1160, 1300 + X, 1420), p.paint('#8094c0'))
    for i in range(3): p.c.drawPath(R(760 + X, 1180 + i * 78, 930 + X, 1246 + i * 78), p.paint('#a4b6da')); p.c.drawPath(R(820 + X, 1204 + i * 78, 870 + X, 1212 + i * 78), p.paint('#f4f8ff'))
    screen(p, 800 + X, 900, 180, 170, t, 0); screen(p, 1000 + X, 880, 200, 190, t, 1); p.c.drawPath(R(880 + X, 1078, 900 + X, 1120), p.paint('#c4d0e4'))
    p.c.drawPath(R(738 + X, 1076, 776 + X, 1120), p.paint('#ff7a5c')); p.ink(P([(776 + X, 1084), (792 + X, 1096), (776 + X, 1110)]), 6, '#ff7a5c')
    for i in range(3): p.ink(P([(752 + X + i * 7, 1070), (746 + X + i * 9 + math.sin(t * 2 + i) * 8, 1030), (756 + X + i * 7, 990)]), 6, '#ffffff', a=.45, blur=3)
    for i in range(9):                                        # монстера у стоек
        a = -1.57 + (i - 4) * .3 + math.sin(t * 1.1 + i) * .02; r = 150 + (i % 3) * 40; bx, by = 330 + X, 1250
        q = (bx + math.cos(a) * r, by + math.sin(a) * r); n = (-math.sin(a) * 26, math.cos(a) * 26); m = (bx + math.cos(a) * r * .62, by + math.sin(a) * r * .62)
        p.fill(P([(bx, by), (m[0] + n[0], m[1] + n[1]), q, (m[0] - n[0], m[1] - n[1])]), ('#4fb88a', '#2f9478', '#8fdc94')[i % 3], line=3, ink='#1f6a60')
    p.fill(P([(286 + X, 1240), (374 + X, 1240), (362 + X, 1340), (298 + X, 1340)]), '#fff4e4', line=4, ink='#9c86a0')


def beams(p, t, k=1.):
    """Солнечные столбы и пыль: тёплый воздух сцены."""
    for i, (a, w) in enumerate(((60, 120), (290, 150), (560, 110))):
        p.c.drawPath(quad((a, 200), (a + w, 200), (a + w + 620, H), (a + 380, H)), p.paint('#ffe7b0', (.13 + .03 * math.sin(t + i)) * k, blur=16, blend='Screen'))
    g = np.random.default_rng(9)
    for i in range(70):
        x, y, s, v = g.uniform(0, W), g.uniform(200, H), g.uniform(1.5, 4.2), g.uniform(6, 26)
        p.oval((x + t * v + 14 * math.sin(t + i)) % W, (y - t * v * .7) % H, s, s, '#fff6d4', a=k * (.35 + .35 * math.sin(t * 2 + i)))


def feed(p, t, mode):
    """Картинка камеры 3 в координатах 900×1000. mode: 'rec' — Глеб уходит, 'live' — Глеб стоит у терминала."""
    p.c.drawPath(R(0, 0, 900, 1000), p.paint(('lin', 0, 0, 0, 760, '#2c4680', '#5474b4')))
    for x in range(0, 900, 150): p.c.drawPath(R(x, 0, x + 3, 720), p.paint('#2a4078', .8)); p.c.drawPath(R(x + 3, 0, x + 6, 720), p.paint('#7c9cd8', .4))
    p.c.drawPath(R(0, 700, 900, 720), p.paint('#233766')); p.c.drawPath(R(0, 720, 900, 1000), p.paint(('lin', 0, 720, 0, 1000, '#5a78b4', '#8ca6d8')))
    for i in range(-6, 7): p.ink(P([(450 + i * 90, 720), (450 + i * 130, 860), (450 + i * 180, 1000)]), 3, '#46629c', taper=(0, 0))
    for y in (752, 812, 900): p.c.drawPath(R(0, y, 900, y + 3), p.paint('#46629c'))
    p.oval(450, 60, 420, 60, '#dff0ff', a=.4, blur=40)
    for i, x in enumerate((8, 120) if mode == 'live' else (8, 120, 680, 794)):
        p.c.drawPath(R(x - 6, 760, x + 108, 782), p.paint('#1c2c54', .5, 8)); rack(p, x, 130, 768, 100, t, 80 + i)
        for j in range(4): p.ink(P([(x + 20 + j * 18, 130), (x + 26 + j * 20, 90 - j * 9), (x + 60 + j * 34, 40)]), 5, ('#ff8a5c', '#5fd8f0', '#ffd36a', '#8fa6d8')[j], taper=(0, 0))
    if mode == 'rec':
        p.c.drawPath(R(282, 84, 628, 744), p.paint(('lin', 282, 0, 628, 0, '#f4f8ff', '#a8bce0'))); p.c.drawPath(R(312, 112, 598, 744), p.paint(('lin', 0, 112, 0, 744, '#fffdf0', '#ffe2a8')))
        p.c.drawPath(quad((598, 112), (664, 92), (664, 800), (598, 744)), p.paint(('lin', 598, 0, 664, 0, '#7f98cc', '#4a68a4'))); p.oval(612, 440, 6, 12, '#ffe6a0'); p.ink('598,112 598,440 598,744', 4, '#2a4078', taper=(0, 0))
        p.c.drawPath(quad((312, 744), (598, 744), (740, 1000), (170, 1000)), p.paint('#fff0c4', .75, 10)); p.c.drawPath(R(372, 30, 538, 78), p.paint('#14785c')); label(p, 'ВЫХОД', 455, 38, 48, '#d8ffe8', anchor=.5)
        z = 1 - .03 * t; p.c.save(); p.c.translate(455, 950 - 10 * t); p.c.scale(.74 * z, .74 * z); p.oval(0, 6, 170, 26, '#2a3a68', a=.5, blur=12)
        man(p, t); p.fill('30,-572! 80,-576! 78,-488! 32,-484!', '#101a38', line=4, ink='#ff9aa4'); ring(p, 55, -532, 19, t, 1, 2, 50)
        p.fill('24,-508 54,-500 82,-508 80,-470 52,-456 26,-470', '#4a659a', line=3, ink='#1c2546'); p.ink('26,-504 54,-496 80,-504', 3, '#ff8a96', taper=(0, 0)); p.c.restore()
    else:
        p.c.drawPath(R(612, 232, 900, 506), p.paint('#e4ecf8')); p.c.drawPath(R(612, 232, 900, 238), p.paint('#ffffff')); p.c.drawPath(R(628, 250, 900, 486), p.paint(('rad', 772, 366, 200, '#2c1230', '#0b1a34')))
        for i in range(9): p.c.drawPath(R(642, 266 + i * 22, 642 + (37 * (i + int(t * 4))) % 52 + 14, 270 + i * 22), p.paint('#ff7a88', .7))
        ring(p, 780, 366, 74, t, 1, 7, 70); p.c.drawPath(R(748, 506, 804, 548), p.paint(('lin', 748, 0, 804, 0, '#dfe7f6', '#8fa4cc'))); p.fill('716,560 730,544 822,544 836,560', '#c4d0e6', line=3, ink='#40507a')
        p.c.drawPath(R(548, 560, 900, 584), p.paint(('lin', 0, 560, 0, 584, '#ffffff', '#b8c6e2'))); p.c.drawPath(R(566, 584, 900, 1000), p.paint(('lin', 566, 0, 900, 0, '#a4b8e0', '#6c88c0'))); p.c.drawPath(R(566, 584, 900, 600), p.paint('#40588e', .5, 5))
        for i in range(3): p.c.drawPath(R(590, 622 + i * 112, 760, 716 + i * 112), p.paint('#40588e', .55)); p.c.drawPath(R(594, 622 + i * 112, 760, 712 + i * 112), p.paint('#8ea6d6')); p.c.drawPath(R(650, 648 + i * 112, 704, 656 + i * 112), p.paint('#eef3ff'))
        p.fill('712,538! 880,538! 892,558! 700,558!', '#eef3ff', line=3, ink='#40507a')
        for i in range(3): p.ink(P([(712 - i * 4, 543 + i * 5), (790, 543 + i * 5), (880 + i * 4, 543 + i * 5)]), 2.4, '#7f94c0', taper=(0, 0))
        p.ink(P([(640, 552), (672, 566), (690, 540), (720, 520)]), 5, '#ff5468', taper=(0, 0))                       # провод зарядки
        p.oval(612, 562, 46, 6, '#40588e', a=.5, blur=4); p.fill('578,548! 636,536! 644,548! 586,561!', '#14203e', line=3, ink='#0b1026'); p.fill('584,548! 634,538! 638,547! 588,557!', '#6ff6ff'); p.oval(610, 544, 60, 26, '#6ff6ff', a=.35, blur=14, blend='Screen')
        p.c.save(); p.c.translate(300, 1140); p.c.scale(.84, .84); man(p, 0, 'front', False); p.c.restore()
    for y in range(0, 1000, 8): p.c.drawPath(R(0, y, 900, y + 2), p.paint('#0c1c40', .1))
    if mode == 'live':
        p.c.drawPath(R(0, 0, 900, 112), p.paint(('lin', 0, 0, 0, 112, '#f03050', '#c4183a'))); label(p, 'ПРЯМОЙ ЭФИР', 480, 14, 88, '#fff6e6', anchor=.5); label(p, 'КАМЕРА 3', 880, 140, 64, '#ffffff', anchor=1)
        if int(t * 4) % 2: p.oval(80, 62, 18, 18, '#fff6e6')
