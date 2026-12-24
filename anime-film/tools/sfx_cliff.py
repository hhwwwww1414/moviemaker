"""Звук сцены «Скала» из синтеза: ветер, шаги, выход клинка, удар, обвал.   python tools/sfx_cliff.py out/cliff.wav"""
import sys, wave
import numpy as np
from scipy.signal import butter, sosfilt
SR, FPS, N = 48000, 24, 240
L = SR * N // FPS; rng = np.random.default_rng(24); mix = np.zeros((L, 2))


def band(x, lo, hi): return sosfilt(butter(2, [lo, hi], 'band', fs=SR, output='sos'), x)
def put(x, frame, gain=1., pan=0.):
    i = int(frame * SR / FPS); x = x[:max(0, L - i)]; mix[i:i + len(x)] += np.outer(x, (np.sqrt((1 - pan) / 2), np.sqrt((1 + pan) / 2))) * gain * 1.41
def noise(sec): return rng.normal(0, 1, int(sec * SR))
def env(n, att, dec): t = np.arange(n) / SR; return np.minimum(t / att, 1) * np.exp(-np.maximum(t - att, 0) / dec)


t = np.arange(L) / SR
for pan, ph in ((-.7, 0), (.7, 2)): put(band(noise(L / SR), 180, 900) * (.55 + .3 * np.sin(t * 1.1 + ph) + .15 * np.sin(t * 2.7 + ph)), 0, .10, pan)
for k in range(7):                                      # пятка касается земли каждые полцикла
    x = noise(.22); put(band(x, 70, 260) * env(len(x), .004, .04) + .3 * band(x, 1500, 5000) * env(len(x), .012, .05), k * 13, .75, -.1)
for k in range(6): x = noise(.18); put(band(x, 120, 420) * env(len(x), .004, .03), 5.2 + k * 13, .4, -.4)


def ring(sec, f0, dec): u = np.arange(int(sec * SR)) / SR; return sum(np.sin(2 * np.pi * f0 * r * u + i) * np.exp(-u / (dec / (1 + .5 * i))) / (1 + i) for i, r in enumerate((1, 1.51, 2.32, 3.17)))
x = noise(.10); put(band(x, 300, 1500) * env(len(x), .002, .02), 135, .5)                       # щелчок гарды
x = noise(.6); put(band(x, 2500, 9000) * env(len(x), .35, .08), 137, .16, .1); put(ring(1.3, 2350, .4), 146, .07, .2)
x = noise(.4); put(band(x, 2500, 9000) * env(len(x), .22, .06), 160, .2); put(ring(1.6, 2100, .5), 168, .08, .2)
u = np.arange(int(.75 * SR)) / SR; put(np.sin(2 * np.pi * (45 + 30 * u) * u) * (u / .75) ** 2, 187, .30); x = noise(.75); put(band(x, 200, 1100) * (u / .75) ** 3, 187, .22)
x = noise(.35); put(band(x, 700, 6000) * env(len(x), .06, .07), 202, .8, .1)                    # росчерк
u = np.arange(int(1.2 * SR)) / SR; put(np.sin(2 * np.pi * (38 * u + 55 * (1 - np.exp(-u * 14)) / 14)) * np.exp(-u / .28), 205, .8); put(ring(1.2, 1800, .35), 205, .07, .3)
x = noise(1.5); r = np.minimum(np.arange(len(x)) / len(x) * 1.6, 1) ** 2; put(band(x, 40, 300) * r * (.7 + .3 * np.sin(np.arange(len(x)) / SR * 57)), 214, .75, .3); put(band(noise(1.4), 500, 2600) * r[:int(1.4 * SR)], 216, .14, .4)
x = noise(.6); put(band(x, 35, 180) * env(len(x), .01, .25), 233, 1.3, .3)
for i in range(16): x = noise(.08); put(band(x, 600 + 900 * rng.random(), 4000) * env(len(x), .002, .015), 218 + 20 * rng.random(), .3 * rng.random(), rng.random())
f = int(.12 * SR); mix[-f:] *= np.linspace(1, 0, f)[:, None]; mix = np.tanh(mix * .9); mix *= .89 / np.abs(mix).max()
with wave.open(sys.argv[1], 'wb') as w: w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((mix * 32767).astype('<i2').tobytes())
print('секунд', L / SR, 'пик', round(float(np.abs(mix).max()), 3), 'rms', round(float(np.sqrt((mix ** 2).mean())), 3))
