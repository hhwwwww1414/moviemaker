"""Тайминг и звук отрывка: живые реплики из озвученных серий + синтез из synth.py."""
import sys
from functools import lru_cache
from pathlib import Path
import numpy as np
from scipy.io import wavfile

ROOT = Path(__file__).resolve().parent.parent
SR = 48000
CUTS = (0., 3.0, 4.6, 6.6, 8.75, 10.15, 11.6)
LENGTH = CUTS[-1]
# начало, герой, файл, вырез (с), субтитр
VOICE = ((1.35, 'vera', 'vo_ep01_12.wav', 2.62, 4.28, 'ИЗ ЛАБОРАТОРИИ|КТО-ТО ВЫШЕЛ.'),
         (4.72, 'vera', 'vo_ep06_06.wav', 0, 1.78, 'ЭТО ТЫ ВЫНЕС ЕГО|В КАРМАНЕ.'),
         (6.7, 'gleb', 'vo_ep09_04.wav', 0, 1.96, 'НЕТ. Я ЕЩЁ|СТОЮ ТАМ.'),
         (10.4, 'zero', 'vo_ep04_12.wav', 0, .9, 'ЛЮБОПЫТНО.'))


@lru_cache(None)
def clip(i):
    _, _, f, a, b, _ = VOICE[i]; sr, x = wavfile.read(ROOT / 'audio' / f); assert sr == SR
    x = x.astype('f8') / 32768; x = x if x.ndim == 1 else x.mean(1); x = x[int(a * SR):int(b * SR)].copy()
    n = 480; x[:n] *= np.linspace(0, 1, n); x[-n:] *= np.linspace(1, 0, n); return x / np.abs(x).max()


def lines(): return [(v[0], v[0] + len(clip(i)) / SR, v[1], v[5]) for i, v in enumerate(VOICE)]


def level(who, t):
    """Раскрытие рта 0..1 по громкости; шаг 1/15 с — рисованные фазы."""
    t = int(t * 15) / 15
    for i, v in enumerate(VOICE):
        k = int((t - v[0]) * SR)
        if v[1] == who and 0 <= k < len(clip(i)):
            r = np.sqrt((clip(i)[k:k + 3200] ** 2).mean()); return round(float(np.clip((r - .03) / .22, 0, 1)) * 4) / 4
    return 0.


def build(out, retime=lambda at: at):
    """retime переводит время эффектов полной версии в время монтажа другой длины."""
    import synth as y
    n = int(LENGTH * SR); fx, vo = np.zeros((n, 2)), np.zeros(n); t = np.arange(n) / SR
    def put(x, at, g=1., pan=0.):
        k = int(retime(at) * SR); x = x[:n - k]; fx[k:k + len(x), 0] += x * g * (1 - max(0, pan)); fx[k:k + len(x), 1] += x * g * (1 + min(0, pan))
    def chord(fr, d, g):
        q = np.arange(int(d * SR)) / SR; x = sum(np.sin(2 * np.pi * f * q + np.sin(2 * np.pi * 4.6 * q) * .25) + .35 * np.sin(4 * np.pi * f * q) * np.exp(-q) for f in fr) / len(fr)
        return x * np.minimum(1, q / .5) * np.minimum(1, (d - q) / .7) * g
    put(y.lp(y.pink(LENGTH), 500), 0, .035)                                       # воздух лаборатории
    for a, fr in ((0, (110, 164.8, 220, 261.6, 329.6)), (2.8, (87.3, 174.6, 220, 261.6, 349.2)), (5.6, (98, 146.8, 196, 246.9, 293.7)), (8.2, (82.4, 123.5, 164.8, 174.6, 247))): put(y.reverb(chord(fr, 3.5, 1), 1.8, .4), a, .15)
    for i, f in enumerate((659, 523, 440, 523, 659, 784, 659, 494)):              # фортепианный мотив тайны
        q = np.arange(int(1.6 * SR)) / SR; x = sum(np.sin(2 * np.pi * f * h * q) * np.exp(-q * (2.4 + h)) / h ** 1.6 for h in (1, 2, 3, 4)); put(y.reverb(x, 1.8, .4), .3 + i * .56, .085, (-.3, .3)[i % 2])
    for c in (3., 4.6, 6.6): put(y.whoosh(.35, 500, 5000), c - .2, .09)
    for i in range(5): put(y.beep(1320), 3.1 + i * .3, .3)
    put(y.core(1, 1.4), 3.75, .22)
    for a in (6.7, 7.5, 8.2): put(y.heart(), a, .4)
    put(y.boom(), 8.75, .5); put(y.glitch(.18), 8.75, .16); put(y.whoosh(1.2, 200, 6000), 9.1, .22)
    put(y.braam(1.4), 10.2, .38); put(y.core(), 10.2, .4); put(y.heart(), 9.5, .5)
    for i, v in enumerate(VOICE):
        x = clip(i); x = x / np.sqrt((x ** 2).mean()) * .15; k = int(v[0] * SR); x = x[:n - k]; vo[k:k + len(x)] += x
    e = np.convolve(np.abs(vo), np.ones(4800) / 4800, 'same'); duck = 1 - .55 * np.clip(e / .06, 0, 1)
    mix = fx * duck[:, None] + vo[:, None]; mix[-7200:] *= np.linspace(1, 0, 7200)[:, None]
    mix = np.tanh(mix * 1.25); mix *= .76 / np.abs(mix).max(); wavfile.write(out, SR, np.int16(mix * 32767))
