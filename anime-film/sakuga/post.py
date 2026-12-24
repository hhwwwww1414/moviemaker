"""Монтажный слой: камера с зеркальными краями, смаз по пути камеры, RGB-сдвиг, свечение, зерно.

Смаз не рисуется отдельным фильтром: кадр усредняется по положениям камеры внутри выдержки,
поэтому панорама, наезд и поворот сами дают направленный, радиальный и круговой смаз.
"""
import math
import cv2
import numpy as np

CRISP, LONGEST = 60, 230
REST = (0., 0., 1., 0.)          # dx, dy, zoom, roll — в пикселях 1280×720


def matrix(c, s):
    dx, dy, z, r = c
    a = math.radians(r); k, n = z * math.cos(a), z * math.sin(a)
    x, y = 640 * s, 360 * s
    return np.float32([[k, -n, x + dx * s - k * x + n * y], [n, k, y + dy * s - n * x - k * y]])


def camera(im, path, s):
    """path — положения камеры внутри выдержки (первое … последнее)."""
    h, w = im.shape[:2]
    if len(path) == 1 and path[0] == REST: return im
    a, b = matrix(path[0], s), matrix(path[-1], s)
    corners = np.float32([[0, 0, 1], [w, 0, 1], [0, h, 1], [w, h, 1]]).T
    travel = np.abs(a @ corners - b @ corners).max()
    # до CRISP пикселей за выдержку кадр остаётся резким: в референсе смазаны только сами рывки
    P = np.array(path); mid = P[len(P) // 2]
    rest = min(max(travel - CRISP * s, 0), LONGEST * s)      # и не длиннее LONGEST: дальше рисунок не читается
    P = mid + (P - mid) * rest / max(travel, 1e-6)
    n = int(np.clip(rest / (4 * s), 1, 58))
    acc = 0
    for t in (np.linspace(0, 1, n) if n > 1 else [.5]):
        c = [np.interp(t * (len(P) - 1), range(len(P)), P[:, k]) for k in range(4)]
        acc = acc + cv2.warpAffine(im, matrix(c, s), (w, h), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT_101)
    return acc / n


def finish(im, s, f, glow=.12, glow_at=150, ca=0., grain=1.3, vig=.0, gain=1., soft=0., flash=0., grade=None):
    h, w = im.shape[:2]
    if soft: im = cv2.GaussianBlur(im, (0, 0), soft * s)
    if glow:
        q = cv2.resize(im, (w // 4, h // 4), interpolation=cv2.INTER_AREA)
        q = np.clip(q - glow_at, 0, None) * (255 / (255 - glow_at))
        q = cv2.GaussianBlur(q, (0, 0), 5 * s) * .6 + cv2.GaussianBlur(q, (0, 0), 16 * s) * .4
        im = im + cv2.resize(q, (w, h)) * glow
    if ca:
        d = ca * s
        im = np.dstack([cv2.warpAffine(im[..., k], np.float32([[1, 0, o], [0, 1, 0]]), (w, h), borderMode=cv2.BORDER_REFLECT_101)
                        for k, o in ((0, d), (1, 0), (2, -d))])
    if vig:
        y, x = np.mgrid[-1:1:h * 1j, -1:1:w * 1j].astype('f4')
        im = im * (1 - vig * np.clip((x * x + y * y) / 2, 0, 1)[..., None] ** 1.3)
    if flash: im = im + (255 - im) * flash
    if grade: im = im * np.float32(grade[0]) + np.float32(grade[1])
    if gain != 1: im = im * gain
    if grain:
        g = np.random.default_rng(900 + f).normal(0, grain, (h // 2, w // 2)).astype('f4')
        im = im + cv2.resize(g, (w, h), interpolation=cv2.INTER_LINEAR)[..., None] * 1.4
    return np.clip(im, 0, 255).astype('u1')
