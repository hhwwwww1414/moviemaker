"""Повторяемые части персонажа: радужка, зубы, трещина-метка, рог, свечение, грязь на коже."""
import math
import numpy as np

# палитры сцен: свет/тень кожи и волос, контур
VIOLET = dict(skin='#d6a2d0', skin2='#a869a6', hair='#dcaeda', hair2='#6a3d6c', line='#3b1c3b', tooth='#e6bfe4')
NIGHT = dict(skin='#cdbfa9', skin2='#5b5145', hair='#d3ceb4', hair2='#6f6850', line='#15110d', tooth='#dfe0cc')
ASTA = dict(skin='#c9a678', skin2='#6e5135', hair='#b9b394', hair2='#4d4a3a', line='#1a130d', tooth='#e8e2cf', cloth='#d6d0bc', cloth2='#6d6553')


def rev(path): return ' '.join(reversed(path.split()))


def along(q, n):
    """n+1 равномерных по длине точек кривой."""
    d = np.r_[0, np.cumsum(np.hypot(*np.diff(q, axis=0).T))]
    t = np.linspace(0, d[-1], n + 1)
    return np.stack([np.interp(t, d, q[:, 0]), np.interp(t, d, q[:, 1])], 1)


def poly(a): return ' '.join(f'{x:.1f},{y:.1f}!' for x, y in a)


def iris(p, x, y, rx, ry, rot=0, c='#d8343a', slit=.42, glow=0., dark='#5e0f16'):
    """Красная радужка с вертикальным зрачком; glow — излучение глаза."""
    if glow and p.fx: p.oval(x, y, rx * 1.5, ry * 1.4, c, rot, a=.55 * glow, blur=max(rx, 6) * .8, blend='Screen')
    p.oval(x, y, rx, ry, c, rot, line=max(1., rx * .1), ink=dark)
    p.oval(x, y, rx * .74, ry * .8, '#b3242c', rot, a=.55)
    if rx > 20:
        for i in range(26):
            a = i / 26 * 2 * math.pi
            r0, r1 = .62 + .07 * math.sin(i * 5.1), .84
            u = [(x + rx * r * math.cos(a), y + ry * r * math.sin(a)) for r in (r0, r1)]
            p.ink(poly(u), 2, dark, a=.5)
    p.oval(x, y, rx * slit * .55, ry * .62, '#1a0206', rot)
    p.oval(x + rx * .1, y, rx * slit * .16, ry * .5, '#e8686a', rot, a=.7)


def mouth(p, up, lo, inner='#4b1518'):
    p.fill(up + ' ' + rev(lo), inner)


def clench(p, up, lo, n=9, c='#dfe0cc', ink='#15110d', w=3., lean=.25, wedge=.32, shade=None):
    """Сжатый оскал: верхние и нижние клыки сцеплены зигзагом, между ними тёмные клинья.
    lean — перекос зигзага (0.5 — равнобедренный, 0 — вертикальные пластины)."""
    p.fill(up + ' ' + rev(lo), c)
    U, L = along(p.curve(up), n * 4), along(p.curve(lo), n * 4)
    save, p.warps = p.warps, []
    pick = lambda q, k: q[int(max(0, min(n * 4, round(k))))]
    for i in range(n):
        k = 4 * i + .6 * math.sin(i * 4.3)
        a, b, d = pick(U, k + 1), pick(L, k + 1 + 4 * lean + .8), pick(U, k + 4)
        s = (pick(U, k + 2) - pick(U, k)) * wedge * (.62 if i % 3 != 1 else .3)
        p.fill(poly([a - s, b, a + s]), ink)
        p.ink(poly([b, d]), w * .8, ink, taper=(0, .25))
        if i % 2: p.fill(poly([b - s * .5, b + (d - b) * .45, b + s * .8]), ink, a=.8)
    p.warps = save


def fangs(p, base, tips, n, c='#dfe0cc', ink='#15110d', w=2.6, gap=.06, curl=.15, shade='#9c9682'):
    """Ряд клыков от линии десны base к линии остриёв tips."""
    B, Tp = along(p.curve(base), n), along(p.curve(tips), n * 2)
    save, p.warps = p.warps, []
    for i in range(n):
        a, b = B[i], B[i + 1]; d = b - a
        a, b = a + d * gap, b - d * gap
        k = .82 + .3 * abs(math.sin(i * 2.7 + 1))
        m = (a + b) / 2
        t = m + (Tp[2 * i + 1] - m) * k
        la, lb = a + (t - a) * .5 - d * curl, b + (t - b) * .5 + d * curl
        s = f'{a[0]:.1f},{a[1]:.1f}! {la[0]:.1f},{la[1]:.1f} {t[0]:.1f},{t[1]:.1f}! {lb[0]:.1f},{lb[1]:.1f} {b[0]:.1f},{b[1]:.1f}!'
        p.fill(s, c, w, ink)
        if shade: p.fill(poly([b, lb, t, m + (t - m) * .3 + d * .25]), shade, a=.75)
    p.warps = save


def crack(p, path, c='#0a070a', edge=None, w=2):
    """Чёрная метка демона: рваная лента, идущая через глаз."""
    path = ' '.join(k if k.endswith('!') else k + '!' for k in path.split())
    p.fill(path, c)
    if edge: p.ink(path, w, edge, closed=True)


def aura(p, path, c, w=26, blur=16, a=.8):
    if p.fx: p.ink(path, w, c, closed=True, a=a, blur=blur, blend='Screen')


def glow_edge(p, path, c, w=7, blur=5):
    """Светящийся контур: ореол + горячая сердцевина."""
    if p.fx: p.ink(path, w * 2.4, c, a=.75, blur=blur, blend='Screen', taper=(.1, .1))
    p.ink(path, w * .55, '#ffe6f2', taper=(.1, .1))
