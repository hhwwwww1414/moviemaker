"""Физика сцены: плавные дорожки поз, ткань, пряди и твёрдое тело.

Всё считается от первого кадра плана с фиксированным шагом, поэтому кадр по-прежнему зависит только от номера.
Масштаб: фигура 573 единицы ≈ 1,75 м, 24 к/с → g ≈ 5,6 ед./кадр².
"""
import hashlib, math, os, pathlib, pickle
from functools import wraps
import numpy as np
from scipy.interpolate import PchipInterpolator

G = 5.6


def baked(fn):
    """Результат расчёта хранится в out/cache и привязан к коду: процессы рендера не считают его заново."""
    mem = []
    @wraps(fn)
    def get():
        if not mem:
            here = pathlib.Path(__file__).parent; h = hashlib.sha1(fn.__name__.encode())
            for q in (here / 'physics.py', here / 'heroes.py', here / 'vista.py', here / 'rig.py', pathlib.Path(fn.__code__.co_filename)): h.update(q.read_bytes())
            q = here.parent / 'out' / 'cache' / f'sim-{fn.__name__}-{h.hexdigest()[:10]}.pkl'
            if q.exists(): mem.append(pickle.loads(q.read_bytes()))
            else: mem.append(fn()); q.parent.mkdir(parents=True, exist_ok=True); t = q.with_suffix(f'.{os.getpid()}.tmp'); t.write_bytes(pickle.dumps(mem[0])); os.replace(t, q)
        return mem[0]
    return get


class Track:
    """Ключевые позы с монотонной кубической кривой: скорость непрерывна, перелётов между ключами нет."""
    def __init__(self, *kf):
        self.t = np.array([k for k, _ in kf], 'f8'); self.f = PchipInterpolator(self.t, np.array([np.atleast_1d(v) for _, v in kf], 'f8'))

    def __call__(self, t):
        v = self.f(min(max(t, self.t[0]), self.t[-1])); return float(v[0]) if len(v) == 1 else v


def cloth(anchors, lengths, frames, wind, body=None, rows=8, gap=(.75, 1.5), sub=4, drag=.2, warm=50, stay=.12):
    """Полотно из колонок-верёвок. anchors(t) → (колонки, 2); wind(t) → (2,); body(t, точки) выталкивает ткань из тела.
    Возвращает массив (кадры, ряды + 1, колонки, 2)."""
    A = anchors(0.); n = len(A); L = np.array(lengths, 'f8'); seg = L / rows
    rest = np.linalg.norm(np.diff(A, axis=0), axis=1) if n > 1 else np.zeros(0)
    q = np.stack([A + np.array((0., 1.)) * (seg * r)[:, None] for r in range(rows + 1)]); old = q.copy(); out = []
    h = 1 / sub
    for i in range(-warm * sub, (frames - 1) * sub + 1):
        t = i * h; w = np.asarray(wind(max(t, t))); v = (q - old) / h
        # порывы бегут по ткани от плеч к подолу
        ph = np.arange(rows + 1)[:, None] * .55 + np.arange(n)[None] * .5
        gust = 1 + .45 * np.sin(t * .42 - ph) + .2 * np.sin(t * .97 - ph * 1.7)
        a = drag * (w[None, None] * gust[..., None] - v) - stay * (v - v[:1]) + np.array((0, G)) * .8
        new = q + (q - old) + a * h * h; old = q; q = new; q[0] = anchors(max(t, 0.))
        for _ in range(7):
            for r in range(rows):
                d = q[r + 1] - q[r]; l = np.maximum(np.linalg.norm(d, axis=1), 1e-6); c = d * ((l - seg) / l)[:, None]
                if r: q[r] += c * .5; q[r + 1] -= c * .5
                else: q[r + 1] -= c
            if n > 1:
                d = q[1:, 1:] - q[1:, :-1]; l = np.maximum(np.linalg.norm(d, axis=2), 1e-6); k = 1 + np.arange(1, rows + 1)[:, None] / rows * 2.4
                c = d * ((l - np.clip(l, rest * gap[0] * k, rest * gap[1] * k)) / l)[..., None] * .5; q[1:, :-1] += c; q[1:, 1:] -= c
            if body: q[1:] = body(max(t, 0.), q[1:])
        if i >= 0 and i % sub == 0: out.append(q.copy())
    return np.array(out)


def strand(anchor, length, frames, wind, rows=8, **k):
    """Одна прядь: (кадры, ряды + 1, 2)."""
    return cloth(lambda t: np.asarray(anchor(t), 'f8')[None], [length], frames, wind, rows=rows, **k)[:, :, 0]


def sheet(spine, frames, width=(46, 150), cols=6, amp=9.):
    """Полотнище вокруг посчитанной цепи: расширяется к подолу, по нему бегут волны. (кадры, ряды, 2) → (кадры, ряды, колонки, 2)."""
    m = spine.shape[1]; r = np.linspace(0, 1, m); d = np.gradient(spine, axis=1); d /= np.maximum(np.linalg.norm(d, axis=2), 1e-6)[..., None]
    for _ in range(3): d[:, 1:-1] = (d[:, :-2] + d[:, 1:-1] * 2 + d[:, 2:]) / 4
    n = np.stack([-d[..., 1], d[..., 0]], -1); out = []
    for j in range(cols):
        k = j / (cols - 1); t = np.arange(frames)[:, None]
        w = (width[0] + (width[1] - width[0]) * r ** .8) * k + amp * r * np.sin(t * .4 - r * 4.5 + j * 1.9) * (.35 + .65 * k); a = 7 * r * np.sin(t * .33 - r * 3 + j * 1.3) + 16 * r ** 2 * k * (1 - k) * 4 - 26 * k * r ** 3
        out.append(spine + n * w[..., None] + d * a[..., None])
    return np.stack(out, 2)


# --------------------------------------------------------------------------- твёрдое тело
def cross(a, b): return a[0] * b[1] - a[1] * b[0]


def inertia(P):
    """Площадь, центр масс и удельный момент инерции многоугольника."""
    x, y = P.T; X, Y = np.roll(P, -1, 0).T; c = x * Y - X * y; A = c.sum() / 2
    m = np.array((((x + X) * c).sum(), ((y + Y) * c).sum())) / (6 * A); x, y, X, Y = x - m[0], y - m[1], X - m[0], Y - m[1]; c = x * Y - X * y
    return abs(A), m, abs((c * (x * x + x * X + X * X + y * y + y * Y + Y * Y)).sum() / 12) / abs(A)


def slab(poly, slope, ground, frames, start, g, mu_slope=.16, mu=.62, bounce=.1, sub=60):
    """Отрубленный верх: скользит по срезу slope = (верхняя точка, край), опрокидывается через край и падает на землю.
    Возвращает (кадры, 3): сдвиг центра масс и поворот в радианах; второе значение — центр масс; третье — удары (кадр, x, сила)."""
    P = np.array(poly, 'f8'); _, c0, I = inertia(P); R = P - c0; a, b = np.array(slope, 'f8'); u = (b - a) / np.hypot(*(b - a)); N = np.array((u[1], -u[0]))
    # нижнюю грань верха делим на точки: ими он и лежит на срезе
    x, v, th, w = c0.copy(), np.zeros(2), 0., 0.; out, hits = [], []; h = 1 / sub
    for i in range(frames * sub):
        if i % sub == 0: out.append((*(x - c0), th))
        if i * h < start: continue
        v = v + np.array((0, g)) * h; cs, sn = math.cos(th), math.sin(th); Q = R @ np.array(((cs, sn), (-sn, cs)))
        con = []
        for r in Q:
            q = x + r
            if q[1] > ground: con.append((r, np.array((0., -1.)), q[1] - ground, mu, True))
            s = (q - a) @ u; d = -(q - a) @ N
            if 0 < d < 60 and s < np.hypot(*(b - a)): con.append((r, N, d, mu_slope, False))
        # край нижней половины против нижней грани верха
        i0 = np.argsort((P - a) @ N)[:2]; e0, e1 = x + Q[i0[0]], x + Q[i0[1]]
        if (e1 - e0) @ u < 0: e0, e1 = e1, e0
        eu = (e1 - e0) / np.hypot(*(e1 - e0)); en = np.array((eu[1], -eu[0])); s = (b - e0) @ eu; d = (b - e0) @ en
        if 0 < s < np.hypot(*(e1 - e0)) and 0 < d < 60: con.append((b - x, en, d, mu_slope, False))
        for _ in range(6):
            for r, n, d, m, gr in con:
                vp = v + w * np.array((-r[1], r[0])); vn = vp @ n
                k = 1 + cross(r, n) ** 2 / I
                j = max(0, (-(1 + (bounce if vn < -6 else 0)) * vn + min(d, 6) * .06 * sub * .2) / k)
                if j <= 0: continue
                if gr and -vn > 5: hits.append((i * h, float((x + r)[0]), float(-vn)))
                v = v + n * j; w += cross(r, n) * j / I
                t = np.array((-n[1], n[0])); vt = (v + w * np.array((-r[1], r[0]))) @ t; jt = np.clip(-vt / (1 + cross(r, t) ** 2 / I), -m * j, m * j)
                v = v + t * jt; w += cross(r, t) * jt / I
        x = x + v * h; th += w * h
    return np.array(out), c0, hits


def debris(n, box, frames, start, ground, g, seed=0, push=(2., -5.), size=(5, 17)):
    """Осколки: баллистика, отскоки и трение о землю. Возвращает (кадры, n, 3) и размеры."""
    r = np.random.default_rng(seed); x = np.stack([r.uniform(box[0], box[2], n), r.uniform(box[1], box[3], n)], 1); s = r.uniform(*size, n)
    v = np.stack([r.normal(push[0], 3, n), r.normal(push[1], 3, n)], 1); a, w = r.uniform(0, 6, n), r.normal(0, .25, n); t0 = np.asarray(start) + r.uniform(0, 5, n); out = []; h = .25
    for i in range(frames * 4):
        if i % 4 == 0: out.append(np.column_stack([x, a]))
        on = i * h >= t0; v[on, 1] += g * h; x[on] += v[on] * h; a[on] += w[on] * h
        hit = (x[:, 1] > ground - s * .5) & (v[:, 1] > 0); x[hit, 1] = (ground - s * .5)[hit] if np.ndim(ground) else ground - s[hit] * .5
        v[hit, 1] *= -.32; v[hit, 0] *= .7; w[hit] *= .6
    return np.array(out), s, t0
