"""Звук заставки и серии 1:  python tools/sound.py intro | ep-01"""
import sys
from synth import *
def intro():
    m = Mix(5.0); m.voice('intro'); p = m.put
    p('sfx', core(.6), 0); p('sfx', boom(1.2, 100, 30, .7), 0); p('sfx', spin(1.25, True, .2), 0); p('sfx', whoosh(1.0, 200, 7000, .2), .3); p('sfx', glitch(.12, .5), 1.14)
    for k in range(9): p('sfx', zap(.14 + .03 * k), 1.24 + .66 * (k / 9) ** .6)
    p('sfx', thud(1.0), 1.92); p('sfx', zap(1.1), 1.92); p('sfx', boom(1.8, 110, 26, 1.1), 1.92); p('sfx', whoosh(1.4, 150, 6000, .55), 2.35)
    for i in range(16): p('sfx', beep(330 * 2 ** (rng.integers(0, 8) / 12), .05, .05), 2.55 + 1.05 * (i / 16) ** .7)
    p('sfx', braam(1.5, 1.05), 3.62); p('sfx', boom(1.4, 90, 24, 1.1), 3.62); p('sfx', core(.7, 1.4), 3.62); p('sfx', switch(.6), 3.95)
    m.drone((.1, .2)); m.pulse(.0, 3.5, 126, .2); m.write('intro.wav', .15, .06)
def ep01():
    M = json.load(open(ROOT / 'audio/marks-ep-01.json')); m = Mix(M['EP_S']); B = m.voice('ep-01'); p = m.put
    d = m.dur; tt = np.arange(m.n) / SR
    hum = sum(np.sin(2 * np.pi * f * tt) * a for f, a in ((50, .5), (100, .25), (150, .12), (300, .05)))
    fan = lp(pink(d), 420); sub = np.sin(2 * np.pi * 36 * tt) * .5 + lp(pink(d), 160) * .8
    # S1: гул ламп умирает по ряду
    cl = M['CLICKS']
    for i in range(4): m.bed('amb', hum + hp(np.sin(2 * np.pi * 100 * tt) ** 9, 900) * .25, 0, cl[i], .045, .01, .02)
    for i, c in enumerate(cl): p('sfx', switch(.75 + .1 * i), c - .01)
    for k in range(5): p('sfx', reverb(step(.35), .8, .4), .12 + k * .42, 1 - k * .15)
    p('sfx', switch(.12), 1.98); p('sfx', spin(.95, True, .2), 1.95); p('sfx', core(.9), 2.5); p('sfx', boom(1.6, 80, 28, .6), 2.5)
    lab = [(0, M['s2b']), (M['s4'], M['s7']), (M['s8'], M['s11'])]
    for a, b in lab: m.bed('amb', hum * .05 + fan * .16, a, b)
    box = [(M['s2b'], M['s4']), (M['s7'], M['s8'])]
    for a, b in box: m.bed('amb', sub * .2 + np.sin(2 * np.pi * 220 * tt) * .012, a, b)
    p('sfx', whoosh(.8, 200, 6000, .4), M['s2b'] - .75)
    for i, h in enumerate(M['HITS']): p('sfx', zap(.65 if i < 10 else .26), M['s3'] + h)
    p('sfx', core(.5), M['s2b']); p('sfx', boom(1.2, 80, 28, .7), M['s4'] - .4)
    # S4: охранник
    a = M['s4']; lv = M['s5'] - a - 1.55
    p('sfx', spin(.6, False, .8), a)
    p('sfx', spin(1.1, True, .7), a + lv + .35)
    for k in range(5): p('sfx', reverb(step(.6), .9, .35), a + .25 + k * .47)
    for k in range(3): p('sfx', reverb(step(.55), .9, .4), a + lv + .1 + k * .42, 1 - k * .2)
    for k in range(5): p('sfx', heart(.55), a + .5 + k * .62)
    p('sfx', core(.8), a + lv + .4)
    # S5–S6: телефон и провод
    p('sfx', beep(1318, .1, .16), M['s5'] + .2); p('sfx', beep(1760, .14, .16), M['s5'] + .32)
    n = 0; t = M['s6'] + .1
    while t < M['s7']: p('sfx', beep(520 * 2 ** ((n % 5) / 12), .05, .1), t); t += .105; n += 1
    p('sfx', whoosh(2.4, 200, 2600, .25), M['s6'] + .2)
    # S7: отделение копии
    D = M['s8'] - M['s7']; p('sfx', whoosh(.6, 300, 3500, .45), M['s7'] + .15 * D); p('sfx', whoosh(D * .9, 300, 4200, .4), M['s7'] + .08 * D); p('sfx', core(.6), M['s7'] + .7 * D)
    # тиканье копирования ускоряется до готовности
    t = M['s7'] + .5; iv = .3
    while t < M['full']: p('sfx', beep(1040, .03, .1), t); t += iv; iv = max(.085, iv * .963)
    # S8–S9: Глеб вернулся
    p('sfx', spin(.4, False, .5), M['s8'] - .05); p('sfx', switch(.9), M['s8']); p('sfx', boom(1.6, 75, 30, .7), M['s8'])
    for k in range(5): p('sfx', reverb(step(.55), .9, .35), M['s8'] + .4 + k * .42)
    t = M['s8'] + .3; iv = .6
    while t < M['full']: p('sfx', heart(1.0), t); t += iv; iv = max(.36, iv * .93)
    p('sfx', beep(1318, .1, .3), M['full']); p('sfx', beep(1976, .3, .3), M['full'] + .1); p('sfx', core(.7), M['s10'] + .3); p('sfx', spin(1.2, True, .4), M['s10'] + .25)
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
    s = M['ringSoc']; p('sfx', core(1.), s); p('sfx', braam(1.6, .9), s + .12); p('sfx', boom(1.5, 90, 26, .9), s + .12)
    for c in ('s2', 's3', 's4', 's5', 's6', 's7', 's9', 's10', 's11', 's12', 's13'): p('sfx', glitch(.09, .28), M[c] - .02)
    m.drone((.05, .17)); m.pulse(M['s3'], M['s4'], 116, .17); m.pulse(M['s6'], M['full'], 116, .2); m.pulse(M['s11'], M['s13'], 116, .18)
    m.write('ep-01.wav', .13, .04)
def ep02():
    M = json.load(open(ROOT / 'audio/marks-ep-02.json')); m = Mix(M['EP_S']); m.voice('ep-02'); p = m.put
    d = m.dur; tt = np.arange(m.n) / SR
    hum = sum(np.sin(2 * np.pi * f * tt) * a for f, a in ((50, .5), (100, .25), (150, .12), (300, .05))); fan = lp(pink(d), 420)
    for a, b in ((0, M['s10']), (M['s12'], d)): m.bed('amb', hum * .05 + fan * .16, a, b)
    p('sfx', core(.7), .0); p('sfx', boom(1.4, 80, 28, .5), 0)
    # кабель детектора; ровный писк детектора живёт, пока кабель подключён
    p('sfx', switch(.6), M['plug']); p('sfx', beep(880, .09, .2), M['plug'] + .12); p('sfx', beep(1318, .12, .2), M['plug'] + .24)
    t = M['plug'] + .7
    while t < M['turn']: p('sfx', beep(740, .04, .05), t); t += .55
    p('sfx', beep(1175, .1, .22), M['s3'] - .5); p('sfx', beep(1568, .18, .22), M['s3'] - .4)
    p('sfx', whoosh(.9, 200, 3000, .35), M['s4'] + .4); p('sfx', core(.7), M['s4'] + .8)
    # Глеб за спиной
    t = M['s5']; iv = .5
    while t < M['turn']: p('sfx', heart(.7), t); t += iv; iv = max(.34, iv * .94)
    p('sfx', boom(1.8, 100, 26, 1.), M['turn'] + .15); p('sfx', braam(1.3, .5), M['turn'] + .15)
    # стирание
    p('sfx', step(.8), M['s8'] + .05); p('sfx', glitch(.25, .5), M['erase'] - .25); p('sfx', beep(620, .25, .2), M['erase']); p('sfx', beep(330, .4, .2), M['erase'] + .14)
    p('sfx', thud(.8), M['erase'] + .48); p('sfx', switch(.8), M['erase'] + .48)
    p('sfx', core(.55), M['s9'] + .5)
    # город и захваченные вывески
    a, b = M['s10'], M['d0']; rain = hp(pink(d), 800) * .5 + bp(noise(d), 3000, 9000) * .22
    m.bed('amb', rain * .16 + lp(pink(d), 120) * .4, a, b + .05); p('sfx', whoosh(.7, 5000, 200, .5), a - .1)
    for k in range(int((b - a) / .42)): p('sfx', step(.35), a + .15 + k * .42)
    for k in range(6): p('sfx', zap(.3), a + (b - a) * (.3 + .68 * (k + .5) / 6))
    # четыре устройства: удар и знак
    for k in range(4):
        c, n = M[f'd{k}'], M[f'd{k + 1}'] if k < 3 else M['s12']; p('sfx', boom(.8, 100, 34, .7), c); p('sfx', zap(.55), c + .3 * (n - c)); p('sfx', core(.6, 1.2), c + .3 * (n - c))
    m.bed('amb', lp(pink(d), 300) * .25, M['d0'], M['s12'])
    # кабель: пульс нарастает до рывка
    a, b = M['s13'], M['yank']; t = a + .3 * (b - a); iv = .3
    p('sfx', whoosh(b - a, 120, 2400, .35), a + .2)
    while t < b - .05: p('sfx', beep(520, .05, .13), t); p('sfx', heart(.5), t); t += iv; iv = max(.1, iv * .9)
    p('sfx', zap(1.1), b); p('sfx', thud(.7), b + .02); p('sfx', spin(.5, False, .5), b)
    p('sfx', beep(1175, .1, .2), M['tab'] + .05); p('sfx', beep(1568, .2, .2), M['tab'] + .17)
    # финал: планшет в руках
    s = M['last']; p('sfx', core(1.1), s); p('sfx', braam(1.6, .95), s + .06); p('sfx', boom(1.5, 90, 26, .95), s + .06); p('sfx', beep(1318, .05, .25), s)
    for c in ('s1', 's2', 's3', 's4', 's5', 's6', 's7', 's8', 's9', 's12', 's13', 'exit'): p('sfx', glitch(.08, .22), M[c] - .02)
    m.drone((.05, .17)); m.pulse(M['s4'], M['turn'], 108, .15); m.pulse(M['s10'], M['s12'], 124, .22); m.pulse(M['s13'], M['yank'], 132, .2)
    m.write('ep-02.wav', .13, .04)
{'intro': intro, 'ep-01': ep01, 'ep-02': ep02}[sys.argv[1]]()
