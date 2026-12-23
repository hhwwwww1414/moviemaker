"""Процедурное звуковое оформление «Протокол: три шага» (20 с, 48 кГц).
Всё синтезируется кодом; голос — системный TTS macOS (Milena) с обработкой «машинного» голоса.
Запуск: .venv/bin/python tools/sound.py  → remotion/public/audio/mix.wav (+ stems/)
"""
import json, pathlib, subprocess
import numpy as np
from scipy import signal
from scipy.io import wavfile

SR = 48000
DUR = 20.0
N = int(SR * DUR)
ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / 'remotion/public/audio'
STEMS = ROOT / 'audio/stems'
OUT.mkdir(parents=True, exist_ok=True)
STEMS.mkdir(parents=True, exist_ok=True)
rng = np.random.default_rng(7)
t_all = np.arange(N) / SR

def buf():
    return np.zeros(N)

def put(dst, x, at, gain=1.0):
    i = int(at * SR)
    if i >= N:
        return
    x = x[: N - i]
    dst[i:i + len(x)] += x * gain

def env(n, a=0.005, r=0.2, shape=2.0):
    e = np.ones(n)
    na, nr = int(a * SR), int(r * SR)
    if na:
        e[:na] = np.linspace(0, 1, na)
    if nr:
        e[-nr:] *= np.linspace(1, 0, nr) ** shape
    return e

def lp(x, f, order=2):
    b, a = signal.butter(order, f / (SR / 2), 'low')
    return signal.lfilter(b, a, x)

def hp(x, f, order=2):
    b, a = signal.butter(order, f / (SR / 2), 'high')
    return signal.lfilter(b, a, x)

def bp(x, lo, hi, order=2):
    b, a = signal.butter(order, [lo / (SR / 2), hi / (SR / 2)], 'band')
    return signal.lfilter(b, a, x)

def pink(n):
    w = rng.standard_normal(n)
    b = [0.049922035, -0.095993537, 0.050612699, -0.004408786]
    a = [1, -2.494956002, 2.017265875, -0.522189400]
    return signal.lfilter(b, a, w) * 3

def fade_window(start, end, fin=0.25, fout=0.25):
    e = np.zeros(N)
    i0, i1 = int(start * SR), int(min(end, DUR) * SR)
    e[i0:i1] = 1
    a = int(fin * SR)
    b = int(fout * SR)
    e[i0:i0 + a] = np.linspace(0, 1, a)[: len(e[i0:i0 + a])]
    if b and i1 - b > i0:
        e[i1 - b:i1] = np.linspace(1, 0, b)
    return e

def reverb(x, secs=1.6, mix=0.25, damp=3000):
    n = int(secs * SR)
    ir = rng.standard_normal(n) * np.exp(-np.linspace(0, 7, n))
    ir = lp(ir, damp)
    ir /= np.sqrt(np.sum(ir ** 2))
    wet = signal.fftconvolve(x, ir)[: len(x)]
    return x * (1 - mix) + wet * mix

# ——— Тайминг (кадры шотов из Film.tsx, 30 fps) ———
CUTS = [70 / 30, 140 / 30, 222 / 30, 331 / 30, 422 / 30, 518 / 30]
SHOT = {'S1': (0, CUTS[0]), 'S2': (CUTS[0], CUTS[1]), 'S3': (CUTS[1], CUTS[2]), 'S4': (CUTS[2], CUTS[3]), 'S5': (CUTS[3], CUTS[4]), 'S6': (CUTS[4], CUTS[5]), 'S7': (CUTS[5], DUR)}

# ——— 1. Голос ———
def load_wav(p):
    sr, x = wavfile.read(p)
    x = x.astype(np.float64)
    x /= 32768.0 if x.dtype != np.float64 or np.abs(x).max() > 1.5 else 1.0
    return x

vo = buf()
vo_dir = ROOT / 'audio/vo'
starts = []
at = 0.20
for i in range(7):
    src = vo_dir / f'b{i}.wav'
    dst = vo_dir / f'b{i}_proc.wav'
    # темп ×1.05, лёгкое понижение тона (машинный тембр), компрессия
    subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', str(src), '-af',
                    'asetrate=48000*0.94,aresample=48000,atempo=1.117,acompressor=threshold=-20dB:ratio=4:attack=5:release=80',
                    '-ar', '48000', '-ac', '1', str(dst)], check=True)
    x = load_wav(dst)
    starts.append(round(at, 3))
    put(vo, x, at)
    at += len(x) / SR + 0.2
vo_dry = vo.copy()
# машинная обработка: кольцевая модуляция 70 Гц (тонко) + биткраш-слой + короткий «металлический» ревер
ring = vo_dry * np.sin(2 * np.pi * 70 * t_all)
crush = np.round(vo_dry * 24) / 24
crush = np.repeat(crush[::3], 3)[:N]
vo = vo_dry * 0.82 + ring * 0.14 + bp(crush, 1500, 7000) * 0.1
vo = reverb(vo, 0.9, 0.18, 5000)
# дублёр на октаву ниже — едва слышный «второй голос» машины
sub_voice = lp(np.interp(np.arange(N) * 0.5, np.arange(N), vo_dry), 900)
vo += sub_voice * 0.12
vo = hp(vo, 90)

# ——— 2. Эмбиенты ———
room = buf()
hum = sum(np.sin(2 * np.pi * f * t_all + p) * a for f, a, p in [(50, 0.5, 0), (100, 0.22, 1), (150, 0.12, 2), (300, 0.04, 3)])
fan = lp(pink(N), 400) * 0.6
rain_win = bp(pink(N), 300, 2500) * 0.35  # дождь за стеклом — глухо
room_bed = (hum * 0.07 + fan * 0.25 + rain_win * 0.3)
room += room_bed * (fade_window(*SHOT['S1'], 0.4, 0.05) + fade_window(*SHOT['S5'], 0.05, 0.05) + fade_window(*SHOT['S7'], 0.05, 0.05))

city = buf()
rain = hp(pink(N), 800) * 0.5 + bp(rng.standard_normal(N), 3000, 9000) * 0.25
# капли: случайные щелчки
drops = np.zeros(N)
idx = rng.integers(0, N, 2600)
drops[idx] = rng.uniform(0.2, 1, len(idx))
drops = bp(drops, 2000, 6000) * 2
rumble = lp(pink(N), 120) * 1.2
city_bed = rain * 0.22 + drops * 0.25 + rumble * 0.35
cw = fade_window(*SHOT['S2'], 0.05, 0.05) + fade_window(*SHOT['S3'], 0.05, 0.05) + fade_window(*SHOT['S4'], 0.05, 0.05) + fade_window(*SHOT['S6'], 0.05, 0.05)
city += city_bed * cw
# толпа в S3: бормотание — полосовой шум с модуляцией
crowd = bp(rng.standard_normal(N), 250, 1200) * (0.6 + 0.4 * np.sin(2 * np.pi * 3.1 * t_all) * np.sin(2 * np.pi * 0.7 * t_all))
city += crowd * 0.18 * fade_window(*SHOT['S3'], 0.1, 0.1)

# ——— 3. Музыкальный дрон (ля-минор, тёмный) ———
music = buf()
def saw(f, n, detune=0.0):
    tt = np.arange(n) / SR
    return sum(signal.sawtooth(2 * np.pi * f * (1 + d) * tt) for d in (-detune, 0, detune)) / 3
drone = (saw(55, N, 0.004) * 0.5 + saw(82.41, N, 0.003) * 0.3 + np.sin(2 * np.pi * 27.5 * t_all) * 0.6)
cut = 200 + 1400 * (0.5 + 0.5 * np.sin(2 * np.pi * 0.05 * t_all - 1.5))
drone_f = np.zeros(N)
for i0 in range(0, N, SR // 10):  # фильтр с медленно открывающимся срезом, блоками
    seg = slice(i0, min(N, i0 + SR // 10))
    drone_f[seg] = lp(drone, cut[i0])[seg]
growth = np.clip(t_all / 17.0, 0, 1) ** 1.5
music += drone_f * (0.08 + 0.12 * growth)
# пэд «хор» в S6 — аддитивные синусы с вибрато
choir = sum(np.sin(2 * np.pi * f * t_all + 0.6 * np.sin(2 * np.pi * 5.1 * t_all + i)) / (i + 1) for i, f in enumerate([220, 261.6, 329.6, 440, 523.3]))
music += lp(choir, 2500) * 0.05 * fade_window(SHOT['S6'][0] - 0.3, SHOT['S6'][1] + 0.5, 0.8, 0.8)

# ——— 4. Удары, глитчи, переходы ———
sfx = buf()
def boom(dur=1.8, f0=90, f1=32, g=1.0):
    n = int(dur * SR)
    tt = np.arange(n) / SR
    f = f1 + (f0 - f1) * np.exp(-tt * 6)
    ph = 2 * np.pi * np.cumsum(f) / SR
    x = np.sin(ph) * np.exp(-tt * 2.2)
    x += lp(rng.standard_normal(n), 900) * np.exp(-tt * 18) * 0.5
    return np.tanh(x * 1.6) * g

def glitch(dur=0.14, g=1.0):
    n = int(dur * SR)
    x = rng.standard_normal(n)
    x = np.round(x * 3) / 3
    x = np.repeat(x[::40], 40)[:n]
    x += signal.square(2 * np.pi * rng.uniform(300, 1200) * np.arange(n) / SR) * 0.4
    return bp(x, 400, 8000) * env(n, 0.001, 0.03) * g

def whoosh(dur, lo, hi, g=1.0, rev=False):
    n = int(dur * SR)
    x = rng.standard_normal(n)
    out = np.zeros(n)
    steps = 40
    for k in range(steps):
        s = slice(k * n // steps, (k + 1) * n // steps)
        fr = lo + (hi - lo) * (k / steps) ** 2
        out[s] = bp(x, max(60, fr * 0.7), min(20000, fr * 1.3))[s]
    e = np.sin(np.linspace(0, np.pi, n)) ** 2
    out = out * e
    return (out[::-1] if rev else out) * g

def braam(dur=2.4, g=1.0):
    n = int(dur * SR)
    tt = np.arange(n) / SR
    x = sum(signal.sawtooth(2 * np.pi * f * tt) for f in (41.2, 41.5, 61.7, 82.4, 82.9)) / 5
    cutoff = 120 + 2200 * np.exp(-tt * 1.3)
    y = np.zeros(n)
    for i0 in range(0, n, SR // 20):
        s = slice(i0, min(n, i0 + SR // 20))
        y[s] = lp(x, cutoff[i0], 3)[s]
    return np.tanh(y * 3) * env(n, 0.03, 1.2, 1.5) * g

# хук: удар на «в глаза» + щелчок реле при появлении улыбки
put(sfx, boom(2.0, 110, 30, 0.9), 1.0)
put(sfx, glitch(0.1, 0.5), 0.98)
for c in CUTS:
    put(sfx, glitch(0.12, 0.55), c - 0.06)
put(sfx, whoosh(1.4, 200, 9000, 0.35), CUTS[0] - 1.3)  # засасывание в переход к глазу
put(sfx, braam(2.6, 0.75), CUTS[0] + 0.55)  # глаз открывается
put(sfx, boom(2.2, 70, 28, 0.8), CUTS[0] + 0.55)
put(sfx, whoosh(1.0, 3000, 300, 0.25), CUTS[0] + 1.1)  # прожекторы
put(sfx, boom(1.4, 80, 35, 0.5), CUTS[1])
put(sfx, boom(1.4, 80, 35, 0.45), CUTS[2])
put(sfx, boom(1.6, 60, 30, 0.55), CUTS[3])
put(sfx, boom(2.6, 90, 25, 0.8), CUTS[4])  # «пять процентов»
put(sfx, boom(1.8, 100, 30, 0.6), CUTS[5])

# печать текста в окнах (щелчки): S1 0.55–1.35 с, S3/S4/S5 — начало каждого окна
def ticks(t0, t1, rate=26, g=0.25):
    x = buf()
    tt = t0
    i = 0
    while tt < t1:
        n = int(0.012 * SR)
        c = bp(rng.standard_normal(n), 2500, 9000) * env(n, 0.0005, 0.01)
        put(x, c, tt, g * (0.7 + 0.3 * ((i * 7) % 3) / 2))
        tt += 1 / rate * (0.8 + 0.4 * ((i * 13) % 5) / 4)
        i += 1
    return x
ui = buf()
ui += ticks(0.55, 1.35)
for (a, b), (k0, k1) in [(SHOT['S3'], (0.08, 0.45)), (SHOT['S4'], (0.05, 0.4)), (SHOT['S5'], (0.1, 0.5))]:
    ui += ticks(a + (b - a) * k0, a + (b - a) * k1, 30, 0.18)
# «3 ШАГА» — три тональных отметки
for i in range(3):
    n = int(0.12 * SR)
    tt = np.arange(n) / SR
    put(ui, np.sin(2 * np.pi * (440 * 2 ** (i * 3 / 12)) * tt) * env(n, 0.002, 0.1) * 0.25, CUTS[0] + (CUTS[1] - CUTS[0]) * (0.55 + i * 0.1))

# сканер (S4): свип и вердикты
a, b = SHOT['S4']
L = b - a
for k in np.linspace(0, 1, 1):
    pass
scan = buf()
n = int(L * SR)
tt = np.arange(n) / SR
sweep = np.sin(2 * np.pi * np.cumsum(300 + 900 * (0.5 + 0.5 * np.sin(2 * np.pi * 0.6 * tt))) / SR) * 0.06
put(scan, sweep * env(n, 0.3, 0.3), a)
verdict = [True, False, True, True, False, True, False, True]
for i, ok in enumerate(verdict):
    x = -4.55 + 1.3 * i
    # scanX = lerp(-6.2, 6.2, remap(k, .08, .92)) > x + 0.3
    u = (x + 0.3 + 6.2) / 12.4
    k = 0.08 + u * 0.84
    tv = a + k * L
    m = int(0.22 * SR)
    t2 = np.arange(m) / SR
    if ok:
        s = (np.sin(2 * np.pi * 880 * t2) * (t2 < 0.09) + np.sin(2 * np.pi * 1318.5 * t2) * (t2 >= 0.09)) * env(m, 0.002, 0.08) * 0.22
    else:
        s = np.tanh(signal.square(2 * np.pi * 110 * t2) * 2) * env(m, 0.002, 0.06) * 0.2
        s = lp(s, 1800)
    put(scan, s, tv)

# S5: сердцебиение замедляется + натяжение нитей
a, b = SHOT['S5']
hb = buf()
tt = a + 0.1
interval = 0.62
while tt < b + 0.4:
    for off, g in ((0, 1.0), (0.17, 0.6)):
        n = int(0.25 * SR)
        t2 = np.arange(n) / SR
        put(hb, np.sin(2 * np.pi * (55 - 20 * t2) * t2) * np.exp(-t2 * 22) * g * 0.7, tt + off)
    tt += interval
    interval *= 1.12
creak = buf()
n = int(2.0 * SR)
t2 = np.arange(n) / SR
fr = 180 + 260 * t2
cr = signal.sawtooth(2 * np.pi * np.cumsum(fr) / SR) * (0.5 + 0.5 * np.sign(np.sin(2 * np.pi * 23 * t2)))
put(creak, bp(cr, 600, 3500) * env(n, 0.2, 0.4) * 0.08, a + (b - a) * 0.35)
put(creak, whoosh(0.5, 4000, 12000, 0.2), a + (b - a) * 0.05)  # нити «выстреливают» сверху

# S6: длинный синус + мерцание голограммы
a, b = SHOT['S6']
n = int((b - a) * SR)
t2 = np.arange(n) / SR
holo = np.sin(2 * np.pi * 1760 * t2) * 0.02 * (0.7 + 0.3 * np.sign(np.sin(2 * np.pi * 9 * t2))) + np.sin(2 * np.pi * 110 * t2) * 0.07
put(sfx, holo * env(n, 0.4, 0.5), a)

# S7: писк ЭЛТ, щелчок выключения, тишина
a, b = SHOT['S7']
n = int((b - a) * SR)
t2 = np.arange(n) / SR
whine = np.sin(2 * np.pi * 15600 * t2) * 0.012 * np.clip(t2 / 1.5, 0, 1)
put(sfx, whine, a)
off_t = a + 0.86 * (b - a)
put(sfx, boom(0.9, 140, 40, 0.6), off_t)
n2 = int(0.05 * SR)
put(sfx, bp(rng.standard_normal(n2), 1000, 8000) * env(n2, 0.0005, 0.04) * 0.6, off_t)
put(sfx, whoosh(0.35, 6000, 200, 0.2), off_t)

# ——— Сведение ———
def duck(music_like, voice, amount=0.5):
    e = np.abs(voice)
    e = lp(e, 8)
    e = e / (e.max() + 1e-9)
    return music_like * (1 - amount * np.clip(e * 3, 0, 1))

stems = {
    'vo': vo * 1.0,
    'music': duck(music, vo, 0.45),
    'ambience': duck(room + city, vo, 0.35),
    'sfx': sfx + scan + hb + creak,
    'ui': ui,
}
mix = sum(stems.values())
# мастер: лёгкая компрессия через tanh, срез > 0.5 с конца → тишина (ЭЛТ погасла)
end_cut = off_t + 0.6
mix *= np.clip((end_cut - t_all) / 0.4, 0, 1)
rms = np.sqrt(np.mean(mix[: int(19 * SR)] ** 2))
mix *= 0.16 / (rms + 1e-9)
mix = np.tanh(mix * 1.2) / np.tanh(1.2)
mix *= 0.89 / np.abs(mix).max()
stereo = np.stack([mix, mix], 1)
# лёгкая стереобаза для эмбиента: декорреляция правого канала задержкой 11 мс
amb = stems['ambience'] + stems['music']
d = int(0.011 * SR)
stereo[d:, 1] += amb[:-d] * 0.15
stereo[:, 0] += amb * 0.0
stereo *= 0.89 / np.abs(stereo).max()
wavfile.write(OUT / 'mix.wav', SR, (stereo * 32767).astype(np.int16))
for k, v in stems.items():
    wavfile.write(STEMS / f'{k}.wav', SR, (np.clip(v, -1, 1) * 32767).astype(np.int16))
json.dump({'vo_starts': starts, 'cuts': CUTS, 'crt_off': off_t}, open(ROOT / 'audio/timing.json', 'w'), indent=1)
print('vo starts', starts, 'crt off', round(off_t, 2))
