"""Звук заставки и серии 1:  python tools/sound.py intro | ep-01"""
import sys
from synth import *
def intro():
    m = Mix(5.0); m.voice('intro'); p = m.put
    p('sfx', smile(.5), .0); p('sfx', boom(1.2, 120, 34, .7), 0)
    p('sfx', whoosh(1.0, 200, 7000, .5), .3); p('sfx', glitch(.12, .5), 1.14)
    p('sfx', whoosh(.8, 300, 9000, .4), 1.25)
    p('sfx', thud(1.2), 2.0); p('sfx', boom(1.8, 110, 28, 1.), 2.0)
    for i in range(46):  # осколки
        d = .25; f = rng.uniform(2200, 8200); p('sfx', np.sin(2 * np.pi * f * T(d)) * np.exp(-T(d) * 26) * .07, 2.0 + rng.exponential(.16))
    p('sfx', whoosh(1.2, 150, 6000, .55), 2.45)
    for i in range(16): p('sfx', beep(660 * 2 ** (rng.integers(0, 8) / 12), .05, .06), 2.55 + 1.05 * (i / 16) ** .7)
    p('sfx', braam(1.5, 1.), 3.62); p('sfx', boom(1.4, 90, 26, 1.1), 3.62); p('sfx', smile(.55), 3.72); p('sfx', switch(.7), 3.95)
    m.drone((.1, .2)); m.pulse(.0, 3.5, 126, .2); m.write('intro.wav', .15, .06)
def ep01():
    M = json.load(open(ROOT / 'audio/marks.json')); m = Mix(M['EP_S']); B = m.voice('ep-01'); p = m.put
    d = m.dur; tt = np.arange(m.n) / SR
    hum = sum(np.sin(2 * np.pi * f * tt) * a for f, a in ((50, .5), (100, .25), (150, .12), (300, .05)))
    fan = lp(pink(d), 420); sub = np.sin(2 * np.pi * 36 * tt) * .5 + lp(pink(d), 160) * .8
    # S1: гул ламп умирает по ряду
    cl = M['CLICKS']
    for i in range(4): m.bed('amb', hum + hp(np.sin(2 * np.pi * 100 * tt) ** 9, 900) * .25, 0, cl[i], .045, .01, .02)
    for i, c in enumerate(cl): p('sfx', switch(.75 + .1 * i), c - .01)
    for k in range(5): p('sfx', reverb(step(.35), .8, .4), .12 + k * .42, 1 - k * .15)
    p('sfx', switch(.4), 2.55); p('sfx', smile(.6), 1.9); p('sfx', boom(1.6, 80, 30, .5), 1.9)
    lab = [(0, M['s2b']), (M['s4'], M['s7']), (M['s8'], M['s11'])]
    for a, b in lab: m.bed('amb', hum * .05 + fan * .16, a, b)
    box = [(M['s2b'], M['s4']), (M['s7'], M['s8'])]
    for a, b in box: m.bed('amb', sub * .2 + np.sin(2 * np.pi * 220 * tt) * .012, a, b)
    p('sfx', whoosh(.8, 200, 6000, .4), M['s2b'] - .75)
    for i, h in enumerate(M['HITS']): p('sfx', thud(.8), M['s3'] + h); p('sfx', boom(.7, 90, 40, .35), M['s3'] + h)
    # S4: охранник
    a = M['s4']; lv = M['s5'] - a - 1.55
    p('sfx', switch(.35), a + .05)
    for k in range(5): p('sfx', reverb(step(.6), .9, .35), a + .25 + k * .47)
    for k in range(3): p('sfx', reverb(step(.55), .9, .4), a + lv + .1 + k * .42, 1 - k * .2)
    for k in range(5): p('sfx', heart(.55), a + .5 + k * .62)
    p('sfx', beep(880, .12, .22), a + lv + .37)
    # S5–S6: телефон и провод
    p('sfx', beep(1318, .1, .16), M['s5'] + .2); p('sfx', beep(1760, .14, .16), M['s5'] + .32)
    n = 0; t = M['s6'] + .1
    while t < M['s7']: p('sfx', beep(520 * 2 ** ((n % 5) / 12), .05, .1), t); t += .105; n += 1
    p('sfx', whoosh(2.4, 200, 2600, .25), M['s6'] + .2)
    # S7: отделение копии
    D = M['s8'] - M['s7']; p('sfx', whoosh(.6, 300, 3500, .45), M['s7'] + .15 * D); p('sfx', smile(.4), M['s7'] + .38 * D)
    for k in range(5): p('sfx', step(.35), M['s7'] + (.62 + k * .06) * D)
    # тиканье копирования ускоряется до готовности
    t = M['s7'] + .5; iv = .3
    while t < M['full']: p('sfx', beep(1040, .03, .1), t); t += iv; iv = max(.085, iv * .963)
    # S8–S9: Глеб вернулся
    p('sfx', switch(.9), M['s8']); p('sfx', boom(1.6, 75, 30, .7), M['s8'])
    for k in range(5): p('sfx', reverb(step(.55), .9, .35), M['s8'] + .4 + k * .42)
    t = M['s8'] + .3; iv = .6
    while t < M['full']: p('sfx', heart(1.0), t); t += iv; iv = max(.36, iv * .93)
    p('sfx', beep(1318, .1, .3), M['full']); p('sfx', beep(1976, .3, .3), M['full'] + .1); p('sfx', smile(.45), M['s10'] + .05)
    # S11: улица
    a, b = M['s11'], M['s12']; rain = hp(pink(d), 800) * .5 + bp(noise(d), 3000, 9000) * .22
    m.bed('amb', rain * .2 + lp(pink(d), 120) * .4, a, b + .1)
    for k in range(6): p('sfx', step(.45), a + .1 + k * .42)
    for k in range(3): p('sfx', heart(.6), a + .5 + k * .75)
    # S12: планета
    a, b = M['s12'], M['s13']; p('sfx', whoosh(2.4, 150, 5000, .5), a); p('sfx', boom(2.4, 70, 26, .8), a)
    for i in range(40): p('sfx', beep(660 * 2 ** (rng.integers(0, 10) / 12), .05, .06), a + (b - a) * (i / 40) ** .55)
    # S13: тревога
    a = M['s13']; p('sfx', boom(1.6, 90, 30, .8), a); al = np.zeros(int((d - a) * SR)); u = np.arange(len(al)) / SR
    al = np.sin(2 * np.pi * np.where((u * 1.27) % 1 < .5, 620, 480) * u); m.bed('amb', bp(al, 300, 1800) * .06 + (hum * .04 + fan * .1)[:len(al)], a, d)
    s = M['smileSoc']; p('sfx', smile(.9), s); p('sfx', braam(1.6, .9), s + .12); p('sfx', boom(1.5, 90, 26, .9), s + .12)
    for c in ('s2', 's3', 's4', 's5', 's6', 's7', 's9', 's10', 's11', 's12', 's13'): p('sfx', glitch(.09, .28), M[c] - .02)
    m.drone((.05, .17)); m.pulse(M['s3'], M['s4'], 116, .17); m.pulse(M['s6'], M['full'], 116, .2); m.pulse(M['s11'], M['s13'], 116, .18)
    m.write('ep-01.wav', .13, .04)
{'intro': intro, 'ep-01': ep01}[sys.argv[1]]()
