"""Время, кривые и шум. Всё детерминировано: значение зависит только от кадра и seed."""
from functools import lru_cache
import math
import cv2
import numpy as np


def clamp(x, a=0., b=1.): return max(a, min(b, x))
def lerp(a, b, t): return a + (b - a) * t
def smooth(t): t = clamp(t); return t * t * (3 - 2 * t)
def ease_out(t, p=3): return 1 - (1 - clamp(t)) ** p
def ease_in(t, p=3): return clamp(t) ** p
def ramp(x, a, b): return clamp((x - a) / (b - a))


def on(f, n, phase=0):
    """Анимация «на двойках/тройках»: рисунок держится n кадров."""
    return ((f + phase) // n) * n - phase


def keys(f, *kf, ease=smooth):
    """Интерполяция поз: keys(f, (0, a), (6, b), ...). Значения — числа или кортежи.
    Третий элемент ключа задаёт кривую подхода к нему ('hold' — резкая смена позы)."""
    if f <= kf[0][0]: return kf[0][1]
    for p, q in zip(kf, kf[1:]):
        if f < q[0]:
            e = q[2] if len(q) > 2 else ease
            t = 0 if e == 'hold' else e((f - p[0]) / (q[0] - p[0]))
            if isinstance(p[1], tuple): return tuple(lerp(a, b, t) for a, b in zip(p[1], q[1]))
            return lerp(p[1], q[1], t)
    return kf[-1][1]


def spring(t, freq=2.2, damp=3.5):
    """Отклик с перелётом: 0 → 1. Для волос, ткани, отдачи."""
    return 0. if t <= 0 else 1 - math.exp(-damp * t) * math.cos(2 * math.pi * freq * t)


def h1(i, seed=0):
    """Хеш → [0,1)."""
    s = math.sin(i * 127.1 + seed * 311.7) * 43758.5453
    return s - math.floor(s)


def jit(i, seed=0): return h1(i, seed) * 2 - 1


@lru_cache(64)
def _lattice(seed, n):
    return np.random.default_rng(seed).random((n, n), 'f4')


def fbm(w, h, scale, seed=0, ox=0., oy=0., octaves=5, sx=1., sy=1., angle=0., warp=0., gain=.5):
    """Фрактальный шум [0,1] со сдвигом, анизотропией (sx, sy, angle) и искажением области."""
    y, x = np.mgrid[0:h, 0:w].astype('f4')
    c, s = math.cos(angle), math.sin(angle)
    u, v = (x * c + y * s) / scale / sx + ox, (-x * s + y * c) / scale / sy + oy
    if warp:
        a = _oct(u * .8 + 5.2, v * .8 + 1.3, seed + 91, 3, .5) - .5
        b = _oct(u * .8 + 9.7, v * .8 + 8.1, seed + 92, 3, .5) - .5
        u, v = u + warp * a, v + warp * b
    return _oct(u, v, seed, octaves, gain)


def _oct(u, v, seed, octaves, gain):
    out, amp, tot = 0, 1., 0.
    for o in range(octaves):
        L = _lattice(seed * 17 + o, 128)
        k = 2 ** o
        mx = np.float32(np.mod(u * k + o * 13.7, 128)); my = np.float32(np.mod(v * k + o * 7.3, 128))
        # билинейная выборка со сглаженными долями = value noise
        ix, iy = np.floor(mx), np.floor(my)
        fx, fy = mx - ix, my - iy
        fx, fy = fx * fx * (3 - 2 * fx), fy * fy * (3 - 2 * fy)
        out = out + amp * cv2.remap(L, ix + fx, iy + fy, cv2.INTER_LINEAR, borderMode=cv2.BORDER_WRAP)
        tot += amp; amp *= gain
    return out / tot


def ss(a, b, x):
    """smoothstep для массивов."""
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def ramp_color(v, stops):
    """Карта градиента: stops = [(позиция, '#hex'), ...] → uint8 RGB."""
    P = [p for p, _ in stops]
    C = np.array([[int(c[i:i + 2], 16) for i in (1, 3, 5)] for _, c in stops], 'f4')
    return np.stack([np.interp(v, P, C[:, k]) for k in range(3)], -1).astype('u1')
