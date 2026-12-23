"""Синтез звука «Песочницы»: общие инструменты (всё — numpy, без сэмплов)."""
import json, pathlib
import numpy as np
from scipy import signal
from scipy.io import wavfile
ROOT = pathlib.Path(__file__).resolve().parent.parent
SR = 48000
rng = np.random.default_rng(11)
def T(d): return np.arange(int(d * SR)) / SR
def sos(x, f, kind, o=2): return signal.sosfilt(signal.butter(o, np.array(f) / (SR / 2), kind, output='sos'), x)
def lp(x, f, o=2): return sos(x, f, 'low', o)
def hp(x, f, o=2): return sos(x, f, 'high', o)
def bp(x, a, b, o=2): return sos(x, [a, b], 'band', o)
def env(n, a=.005, r=.2, p=2.):
    e = np.ones(n); na = min(n, int(a * SR)); nr = min(n, int(r * SR))
    if na: e[:na] = np.linspace(0, 1, na)
    if nr: e[-nr:] *= np.linspace(1, 0, nr) ** p
    return e
def noise(d): return rng.standard_normal(int(d * SR))
def pink(d):
    return signal.lfilter([.049922035, -.095993537, .050612699, -.004408786], [1, -2.494956002, 2.017265875, -.522189400], noise(d)) * 3
def reverb(x, secs=1.4, mix=.25, damp=3500):
    n = int(secs * SR); ir = lp(rng.standard_normal(n) * np.exp(-np.linspace(0, 7, n)), damp); ir /= np.sqrt((ir ** 2).sum())
    return x * (1 - mix) + signal.fftconvolve(x, ir)[:len(x)] * mix
def boom(d=1.8, f0=95, f1=32, g=1.):
    t = T(d); x = np.sin(2 * np.pi * np.cumsum(f1 + (f0 - f1) * np.exp(-t * 6)) / SR) * np.exp(-t * 2.4)
    return np.tanh((x + lp(noise(d), 900) * np.exp(-t * 18) * .5) * 1.6) * env(len(t), .001, .1) * g
def glitch(d=.12, g=1.):
    n = int(d * SR); x = np.repeat(np.round(noise(d) * 3)[::40] / 3, 40)[:n] + signal.square(2 * np.pi * rng.uniform(300, 1200) * T(d)) * .4
    return bp(x, 400, 8000) * env(n, .001, .03) * g
def whoosh(d, lo, hi, g=1.):
    n = int(d * SR); x = noise(d); o = np.zeros(n)
    for k in range(30):
        s = slice(k * n // 30, (k + 1) * n // 30); f = lo + (hi - lo) * (k / 30) ** 2; o[s] = bp(x, max(60, f * .7), min(20000, f * 1.3))[s]
    return o * np.sin(np.linspace(0, np.pi, n)) ** 2 * g
def braam(d=2.4, g=1.):
    t = T(d); x = sum(signal.sawtooth(2 * np.pi * f * t) for f in (41.2, 41.5, 61.7, 82.4, 82.9)) / 5; y = np.zeros(len(t))
    for i in range(0, len(t), SR // 20): s = slice(i, i + SR // 20); y[s] = lp(x, 120 + 2200 * np.exp(-t[i] * 1.3), 3)[s]
    return np.tanh(y * 3) * env(len(t), .03, d * .5, 1.5) * g
def switch(g=1.):  # щелчок рубильника: щелчок + низкий «кланк» + хвост зала
    d = .7; t = T(d); x = bp(noise(d), 1500, 7000) * np.exp(-t * 90) * 1.2 + np.sin(2 * np.pi * 118 * t) * np.exp(-t * 16) + np.sin(2 * np.pi * 412 * t) * np.exp(-t * 34) * .4
    return reverb(np.concatenate([x, np.zeros(int(.6 * SR))]), 1.1, .35) * g
def thud(g=1.):  # удар о стекло: тело + звон
    d = .9; t = T(d); x = np.sin(2 * np.pi * (70 + 50 * np.exp(-t * 20)) * t) * np.exp(-t * 9)
    for f, a in ((1890, .16), (2710, .11), (3940, .07)): x += np.sin(2 * np.pi * f * t) * np.exp(-t * 9) * a
    return np.tanh(x * 1.5 + bp(noise(d), 800, 5000) * np.exp(-t * 60) * .5) * g
def step(g=1.):
    d = .16; t = T(d); return (np.sin(2 * np.pi * 85 * t) * np.exp(-t * 35) + bp(noise(d), 300, 2200) * np.exp(-t * 55) * .5) * g
def beep(f, d=.09, g=.2): t = T(d); return np.sin(2 * np.pi * f * t) * env(len(t), .002, d * .7) * g
def heart(g=1.):
    t = T(.5); x = np.zeros(len(t))
    for o, a in ((0, 1), (.17, .6)): m = t >= o; u = t[m] - o; x[m] += np.sin(2 * np.pi * (58 - 20 * u) * u) * np.exp(-u * 20) * a
    return x * g
def core(g=1., d=2.2):  # знак Ноля: низкий чистый тон с медленным биением, без «игрушечной» мелодии
    t = T(d); x = sum(np.sin(2 * np.pi * f * t) * a for f, a in ((55, 1), (55.7, .8), (110, .35), (164.8, .22), (165.6, .18), (1318, .012)))
    return reverb(np.tanh(x * .8) * np.minimum(1, t / .06) * np.exp(-t * 1.5), 1.6, .35) * g
def zap(g=1.):  # разряд о барьер: сухой электрический щелчок и низкий ответ поля
    d = .5; t = T(d); f = 1700 * np.exp(-t * 22) + 90; x = signal.sawtooth(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 13) * .5
    return np.tanh((bp(noise(d), 1800, 9000) * np.exp(-t * 55) * .9 + lp(x, 3000) + np.sin(2 * np.pi * 62 * t) * np.exp(-t * 9)) * 1.3) * g
def spin(d, up=True, g=1.):  # вентиляторы стоек: раскручиваются или замирают
    t = T(d); u = t / d; k = u if up else 1 - u; f = 60 + 170 * k ** 1.5
    x = signal.sawtooth(2 * np.pi * np.cumsum(f) / SR) * .25 + bp(noise(d), 200, 1800) * .35
    return lp(x, 1600) * k ** 1.2 * env(len(t), .03, .08) * g

class Mix:
    def __init__(s, dur): s.dur, s.n = dur, int(round(dur * SR)); s.b = {k: np.zeros(s.n) for k in ('vo', 'music', 'amb', 'sfx')}
    def put(s, bus, x, at, g=1.):
        i = int(max(0, at) * SR)
        if i < s.n: x = x[:s.n - i]; s.b[bus][i:i + len(x)] += x * g
    def bed(s, bus, x, a, b, g=1., fi=.05, fo=.08):
        n = int((min(b, s.dur) - a) * SR); y = x[:n].copy(); s.put(bus, y * env(len(y), fi, fo, 1), a, g)
    def voice(s, pid):
        tm = json.load(open(ROOT / f'remotion/src/film/{pid}.timing.json'))
        for b in tm['beats']:
            if not b['speaker']: continue
            x = wavfile.read(ROOT / f"audio/{pid}/vo_{b['i']:02d}.wav")[1].astype(float) / 32768; x *= .11 / (np.sqrt((x ** 2).mean()) + 1e-9)
            x = np.concatenate([x, np.zeros(int(.7 * SR))])
            if b['speaker'] == 'zero':
                # множество процессоров говорит хором: основной голос, две копии с миллисекундным сдвигом и октава ниже
                k1, k2 = int(.011 * SR), int(.019 * SR); a1 = np.roll(x, k1); a2 = np.roll(x, k2); a1[:k1] = 0; a2[:k2] = 0
                sub = lp(x * np.sign(np.sin(np.pi * 92 * np.arange(len(x)) / SR)), 260)
                x = hp(reverb(x * .9 + a1 * .1 + a2 * .06 + sub * .13, 1.4, .1, 4200), 60)
            elif b['speaker'] == 'gleb': x = reverb(x, 1.0, .16) * 1.1
            else: x = reverb(x, .6, .1) * 1.05
            s.put('vo', x, b['t0'])
        return tm['beats']
    def drone(s, grow=(.08, .2), root=55.):
        d = s.dur; t = np.arange(s.n) / SR
        x = sum(signal.sawtooth(2 * np.pi * root * m * (1 + k) * t) * a for m, a in ((1, .5), (1.4983, .3)) for k in (-.004, 0, .004)) / 3 + .6 * np.sin(2 * np.pi * root / 2 * t)
        lo, hi = lp(x, 240), lp(x, 1100); w = np.clip(t / d, 0, 1); s.b['music'] += (lo * (1 - w * .6) + hi * w * .6) * (grow[0] + (grow[1] - grow[0]) * w)
    def pulse(s, a, b, bpm=100, g=.2, f=55.):  # пульс-бас, держит темп
        st = 60 / bpm / 2; i = 0
        while a + i * st < b:
            t = T(.22); s.put('music', lp(signal.sawtooth(2 * np.pi * f * (1 if i % 8 < 6 else 1.189) * t), 420 + 300 * (i % 2)) * np.exp(-t * 14), a + i * st, g * (1 if i % 2 == 0 else .55)); i += 1
    def write(s, path, target=.13, tail=.05):
        v = lp(np.abs(s.b['vo']), 7); duck = 1 - .55 * np.clip(v / (v.max() + 1e-9) * 3, 0, 1)
        bg = (s.b['music'] + s.b['amb'] + s.b['sfx'] * .9)
        L = s.b['vo'] * 1.25 + (s.b['music'] + s.b['amb']) * duck + s.b['sfx'] * (.35 + .65 * duck)
        k = int(.011 * SR); R = L.copy(); R[k:] += (s.b['amb'] + s.b['music'])[:-k] * .15
        st = np.stack([L, R], 1); st *= target / np.sqrt((st ** 2).mean()); st = np.tanh(st * 1.25) / np.tanh(1.25); st *= .89 / np.abs(st).max()
        st *= env(s.n, .004, tail, 1)[:, None]
        out = ROOT / 'remotion/public/audio' / path; out.parent.mkdir(parents=True, exist_ok=True); wavfile.write(out, SR, (st * 32767).astype(np.int16)); print(out.name, s.dur, 'с')
