"""Звук заставки и серии 1:  python tools/sound.py intro | ep-01"""
import sys
from synth import *
def intro(pid='intro'):
    m = Mix(5.0); m.voice(pid); p = m.put
    p('sfx', core(.6), 0); p('sfx', boom(1.2, 100, 30, .7), 0); p('sfx', spin(1.25, True, .2), 0); p('sfx', whoosh(1.0, 200, 7000, .2), .3); p('sfx', glitch(.12, .5), 1.14)
    for k in range(9): p('sfx', zap(.14 + .03 * k), 1.24 + .66 * (k / 9) ** .6)
    p('sfx', thud(1.0), 1.92); p('sfx', zap(1.1), 1.92); p('sfx', boom(1.8, 110, 26, 1.1), 1.92); p('sfx', whoosh(1.4, 150, 6000, .55), 2.35)
    for i in range(16): p('sfx', beep(330 * 2 ** (rng.integers(0, 8) / 12), .05, .05), 2.55 + 1.05 * (i / 16) ** .7)
    p('sfx', braam(1.5, 1.05), 3.62); p('sfx', boom(1.4, 90, 24, 1.1), 3.62); p('sfx', core(.7, 1.4), 3.62); p('sfx', switch(.6), 3.95)
    m.drone((.1, .2)); m.pulse(.0, 3.5, 126, .2); m.write(pid + '.wav', .15, .06)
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
def ep03():
    M = json.load(open(ROOT / 'audio/marks-ep-03.json')); m = Mix(M['EP_S']); m.voice('ep-03'); p = m.put
    d = m.dur; tt = np.arange(m.n) / SR
    hum = sum(np.sin(2 * np.pi * f * tt) * a for f, a in ((50, .5), (100, .25), (150, .12), (300, .05))); fan = lp(pink(d), 420)
    m.bed('amb', hum * .05 + fan * .16, 0, M['s10']); m.bed('amb', hum * .06 + fan * .2, M['s11'], d)
    p('sfx', boom(1.5, 110, 28, 1.), 0); p('sfx', zap(.7), 0)
    for i in range(14): p('sfx', beep(520 * 2 ** (i / 12), .04, .1), .03 + .42 * i / 14)
    # тиканье таймера: удвоение темпа к концу, обрыв на последней цели
    t = M['face0']
    while t < M['lastTap'] - .06:
        u = t / M['lastTap']; p('sfx', bp(noise(.03), 1800, 7000) * np.exp(-T(.03) * 180) * (.35 + .5 * u), t); p('sfx', beep(1900 if u < .75 else 2300, .02, .06), t)
        t += .5 if u < .35 else .333 if u < .68 else .25 if u < .85 else .167
    for k in range(5): p('sfx', reverb(step(.55), .8, .3), M['s1'] + .05 + k * .23)
    p('sfx', glitch(.2, .5), M['split'] - .04); p('sfx', core(.7, 1.2), M['split'])
    def kill(c, g=1.): p('sfx', thud(.6 * g), c); p('sfx', spin(.45, False, .5), c); p('sfx', switch(.7 * g), c)
    p('sfx', core(.5, 1.), M['s3']); p('sfx', thud(.55), M['tap1']); p('sfx', beep(1318, .06, .2), M['tap1']); kill(M['die1'] + .06)
    for a, b, g in (('p0', 'k0', .9), ('p1', 'k1', 1.05), ('p2', 'k2', 1.2)): p('sfx', core(.5, .8), M[a]); p('sfx', zap(.35), M[a]); kill(M[b], g)
    for k in range(5): p('sfx', step(.8), M['rush'] + .02 + k * .1); p('sfx', beep(880 + 110 * k, .04, .16), M['rush'] + .02 + k * .1)
    # кольцо видит только зритель
    p('sfx', whoosh(.5, 3000, 300, .4), M['s7'] - .1); p('sfx', glitch(.14, .45), M['ghost'] - .02); p('sfx', core(1.1, 1.4), M['ghost'])
    p('sfx', boom(1., 80, 30, .5), M['who'])
    t = M['s8']; iv = .42
    while t < M['lastTap'] - .1: p('sfx', heart(.95), t); t += iv; iv = max(.27, iv * .93)
    p('sfx', whoosh(M['lastTap'] - M['see'], 200, 5000, .5), M['see']); p('sfx', thud(1.1), M['lastTap']); p('sfx', boom(.5, 120, 40, .8), M['lastTap'])
    p('sfx', bp(noise(.6), 500, 2600) * np.sin(np.linspace(0, np.pi, int(.6 * SR))) ** 2 * .035, M['ex'])  # выдох
    # развязка
    c = M['s11']; p('sfx', core(1.2), c); p('sfx', braam(1.5, .8), c); p('sfx', boom(1.8, 110, 26, 1.1), c)
    for k in range(24): p('sfx', zap(.16), M['guard'] + (M['s12'] - M['guard']) * .55 * k / 24)
    p('sfx', glitch(.15, .4), M['s12']); p('sfx', spin(1.6, True, .5), M['s12'])
    p('sfx', boom(1.4, 90, 26, .9), M['s13']); p('sfx', zap(.8), M['word']); p('sfx', core(1.), M['word'])
    for c, g in ((M['crash'], 1.), (M['crash'] + .3, .6)):
        p('sfx', thud(1.2 * g), c); p('sfx', boom(.9, 120, 36, g), c); x = T(.8)
        p('sfx', sum(np.sin(2 * np.pi * f * x) * np.exp(-x * q) for f, q in ((3120, 9), (4270, 12), (5630, 15), (7010, 19))) * .07 * g + hp(noise(.8), 3500) * np.exp(-x * 13) * .3 * g, c)
    for k in range(3): c = M[f'r{k}']; p('sfx', zap(.8), c); p('sfx', core(.8, 1.), c); p('sfx', boom(.7, 100 + 12 * k, 34, .8), c)
    # лифт
    m.bed('amb', (np.sin(2 * np.pi * 62 * tt) * .4 + lp(pink(d), 260) * .6) * .2, M['lift'], M['empty'])
    for k in range(5): p('sfx', beep(988, .05, .13), M['lift'] + (M['empty'] - M['lift']) * k / 5)
    c = M['empty']; x = T(1.4); p('sfx', reverb(sum(np.sin(2 * np.pi * f * x) * a for f, a in ((1318, 1), (2637, .3), (3300, .12))) * np.exp(-x * 3.2) * .3, 1.2, .3), c - .12)
    p('sfx', whoosh(d - c, 90, 1500, .6), c); p('sfx', braam(1.5, 1.), c + .12); p('sfx', core(1.2), c + .12)
    m.drone((.05, .17)); m.pulse(.0, M['s7'], 132, .2); m.pulse(M['s8'], M['lastTap'], 148, .2); m.pulse(M['s13'], M['empty'], 140, .2)
    k0, k1 = int(M['s10'] * SR), int((M['s11'] - .02) * SR); m.b['music'][k0:k1] *= .06  # тишина после последней цели
    m.write('ep-03.wav', .13, .03)
def ep04():
    M = json.load(open(ROOT / 'audio/marks-ep-04.json')); m = Mix(M['EP_S']); m.voice('ep-04'); p = m.put
    d = m.dur; tt = np.arange(m.n) / SR; q = pink(d)
    m.bed('amb', np.sin(2 * np.pi * 47 * tt) * .06 + lp(q, 300) * .22, 0, d)
    # лифт, рывок, бег, лампы гаснут
    p('sfx', core(1.), 0); p('sfx', core(1.2), M['down']); p('sfx', boom(1., 90, 28, .7), M['down'])
    p('sfx', whoosh(.4, 200, 3500, .9), M['s1']); p('sfx', thud(.7), M['s1'])
    t = M['s1'] + .3
    while t < M['s3']: p('sfx', step(.8), t); t += .21
    for i in range(4): p('sfx', switch(.9), M['s2'] + .1 + i * .2)
    c = M['slam']; p('sfx', whoosh(.25, 200, 2000, .8), c - .22); p('sfx', thud(1.4), c); p('sfx', boom(1.8, 120, 26, 1.3), c); p('sfx', switch(1.1), c + .05)
    t = M['s4']
    while t < M['lure']: p('sfx', step(.7), t); t += .21
    p('sfx', spin(max(.6, M['s5'] - M['lure'] - .2), True, .5), M['lure'] + .2); p('sfx', thud(.6), M['s5'] - .12)
    p('sfx', boom(1., 90, 28, .7), M['s6']); c = M['plug']; p('sfx', switch(1.1), c); p('sfx', zap(1.), c + .02)
    p('sfx', beep(330, .15, .2), M['rule']); p('sfx', boom(1.2, 80, 26, .8), M['s8'])
    # таймер замков тикает всё чаще
    t = c0 = M['slam'] + .5
    while t < M['s16']:
        k = (t - c0) / (M['s16'] - c0); p('sfx', bp(noise(.03), 1800, 7000) * np.exp(-T(.03) * 180) * (.35 + .4 * k), t); t += .5 if k < .5 else .333 if k < .8 else .25
    # он подходит, замирает, бросается по проводу
    p('sfx', whoosh(M['see'] - M['s10'], 150, 1400, .6), M['s10']); p('sfx', core(.9), M['s10']); p('sfx', core(1.), M['see'])
    t = M['see']
    while t < M['s12']: p('sfx', heart(1.), t); t += .5
    p('sfx', whoosh(M['form'] - M['s12'], 200, 6000, 1.2), M['s12'])
    for k in range(8): p('sfx', zap(.3), M['s12'] + (M['form'] - M['s12']) * k / 8)
    c = M['form']; p('sfx', core(1.3), c); p('sfx', boom(1.8, 110, 26, 1.2), c); p('sfx', braam(1.3, .9), c)
    c = M['cut'] + .1; p('sfx', zap(1.3), c); p('sfx', thud(.9), c); p('sfx', glitch(.2, .4), c); p('sfx', thud(.6), M['floor'])
    # решётку заклинило
    for k in range(6): p('sfx', thud(.5), M['s14'] + .05 + k * .14); p('sfx', zap(.35), M['s14'] + .08 + k * .14)
    for k in range(5): p('sfx', step(.8), M['s15'] + k * .13)
    for k in range(2): p('sfx', switch(1.1), M['lever'] + .05 + k * .22)
    p('sfx', core(1.3), M['s16']); p('sfx', boom(1.6, 80, 24, 1.1), M['s16']); p('sfx', core(1.1), M['s16b'])
    a = M['door']; n = M['EP_S'] - a; p('sfx', whoosh(n, 120, 1500, 1.2), a); p('sfx', braam(max(.5, n), .9), a); p('sfx', thud(1.2), M['EP_S'] - .16)
    for c in ('s4', 's5', 's6', 's7', 's9', 's11', 's13', 's14b', 's17'): p('sfx', glitch(.07, .2), M[c] - .02)
    m.drone((.06, .17)); m.pulse(M['s1'], M['s4'], 150, .21); m.pulse(M['s4'], M['s10'], 132, .19); m.pulse(M['s13'], M['s16'], 150, .22); m.pulse(M['s17'], M['EP_S'], 150, .2)
    k0, k1 = int(M['see'] * SR), int(M['s12'] * SR); m.b['music'][k0:k1] *= .15
    m.write('ep-04.wav', .13, .03)
def ep05():
    M = json.load(open(ROOT / 'audio/marks-ep-05.json')); m = Mix(M['EP_S']); m.voice('ep-05'); p = m.put
    d = m.dur; tt = np.arange(m.n) / SR; q = pink(d)
    m.bed('amb', np.sin(2 * np.pi * 47 * tt) * .06 + lp(q, 300) * .22, 0, d)
    # дверь, решётки
    p('sfx', whoosh(.34, 150, 1600, .8), 0); c = M['slam']; p('sfx', thud(1.4), c); p('sfx', boom(1.8, 120, 26, 1.3), c); p('sfx', switch(1.2), c + .03)
    c = M['bars']; p('sfx', thud(1.), c); p('sfx', zap(1.), c); p('sfx', core(.8), c + .1)
    p('sfx', glitch(.08, .3), M['s1']); p('sfx', boom(1., 90, 28, .8), M['turn'])
    for k in ('hit1', 'hit2'): p('sfx', thud(1.), M[k])
    # газ: шипение живёт до открытия двери, сирена и таймер ускоряются
    a, b = M['s3'], M['s12']; h = bp(noise(d), 2500, 9000); m.bed('amb', h * .11, a, M['s4'], 1, .02, .3); m.bed('amb', h * .035, M['s4'] - .3, b, 1, .3, .05)
    p('sfx', whoosh(.8, 6000, 900, .8), a); u = np.arange(m.n) / SR
    m.bed('amb', bp(np.sin(2 * np.pi * np.where(((u - a) * 1.5) % 1 < .5, 690, 520) * u), 300, 1800) * .045, a, M['s7'], 1, .02, .5)
    t = a + .5
    while t < M['plug'] - .1:
        k = (t - a) / (M['plug'] - a); p('sfx', bp(noise(.03), 1800, 7000) * np.exp(-T(.03) * 180) * (.35 + .5 * k), t); p('sfx', beep(1900 if k < .7 else 2300, .02, .07), t)
        t += .5 if k < .4 else .333 if k < .72 else .25 if k < .9 else .167
    t = M['s6']; iv = .7
    while t < M['s11'] + .2: p('sfx', heart(.85), t); t += iv; iv = max(.34, iv * .955)
    for k in range(5): p('sfx', step(.7), M['s5'] + .05 + k * .18)
    p('sfx', beep(330, .22, .25), M['s5b']); p('sfx', beep(330, .22, .25), M['s5b'] + .3)
    p('sfx', switch(.4), M['cut']); p('sfx', core(1.), M['s7']); p('sfx', core(.7), M['s8']); p('sfx', whoosh(.45, 300, 4500, .7), M['wire'] - .12); p('sfx', zap(.4), M['wire'] + .2)
    for k in range(3): p('sfx', thud(.8), M['s10'] + .05 + k * .2)
    x = T(.6); p('sfx', bp(noise(.6), 900, 2600) * np.sin(np.pi * x / .6) ** 2 * .1 + np.sin(2 * np.pi * (520 - 180 * x) * x) * .03 * np.exp(-x * 4), M['slip'])  # ладонь по стеклу
    # щелчок разъёма, поток, дверь
    c = M['plug']; p('sfx', switch(1.1), c); p('sfx', zap(1.1), c + .02); p('sfx', core(1.2), c + .05)
    c = M['s12'] + .06; p('sfx', whoosh(1.5, 5000, 200, 1.1), c); p('sfx', boom(1.8, 110, 26, 1.1), c); p('sfx', thud(.8), c + .28)
    for k in range(16): p('sfx', zap(.22), M['breathe'] + (M['s13b'] - M['breathe']) * k / 16)
    p('sfx', spin(1.2, False, .6), M['s13b']); 
    for i in range(18): p('sfx', beep(440 * 2 ** (i / 12), .04, .09), M['s13b'] + .9 * i / 18)
    c = M['tear']; p('sfx', hp(noise(.22), 1500) * np.linspace(.2, 1, int(.22 * SR)) ** 2 * .4, c - .16); p('sfx', boom(.8, 80, 30, .5), M['whose'])
    p('sfx', whoosh(M['name'] - M['s15'], 200, 3000, .4), M['s15']); p('sfx', boom(1.2, 90, 28, .9), M['name'])
    c = M['mon']; p('sfx', core(1.3), c); p('sfx', braam(1.4, 1.1), c); p('sfx', boom(1.4, 110, 26, 1.2), c)
    for c in ('s4', 's5', 's6', 's7', 's9', 's10', 's11', 's13', 's14'): p('sfx', glitch(.07, .2), M[c] - .02)
    m.drone((.06, .17)); m.pulse(0, M['s3'], 120, .18); m.pulse(M['s3'], M['s7'], 138, .2); m.pulse(M['s8'], M['s11'], 150, .21); m.pulse(M['s13b'], M['mon'], 132, .18)
    k0, k1 = int((M['s11'] + .05) * SR), int((M['plug'] - .02) * SR); m.b['music'][k0:k1] *= .08; m.b['amb'][k0:k1] *= .3
    m.write('ep-05.wav', .13, .03)
def ep06():
    M = json.load(open(ROOT / 'audio/marks-ep-06.json')); m = Mix(M['EP_S']); m.voice('ep-06'); p = m.put
    d = m.dur; tt = np.arange(m.n) / SR; q = pink(d)
    m.bed('amb', np.sin(2 * np.pi * 47 * tt) * .06 + lp(q, 300) * .22, 0, d)
    p('sfx', core(1.3), 0); p('sfx', boom(1.6, 110, 26, 1.1), 0); p('sfx', core(.8), M['wall'])
    p('sfx', boom(1., 80, 28, .7), M['s2b'])
    # газ и сирена до самой двери
    a, b = M['s3'], M['s13']; h = bp(noise(d), 2500, 9000); m.bed('amb', h * .1, a, M['s4'], 1, .02, .3); m.bed('amb', h * .03, M['s4'] - .3, M['s15'], 1, .3, .3)
    p('sfx', whoosh(.8, 6000, 900, .8), a); p('sfx', boom(1.4, 110, 26, 1.), a)
    m.bed('amb', bp(np.sin(2 * np.pi * np.where(((tt - a) * 1.5) % 1 < .5, 690, 520) * tt), 300, 1800) * .04, a, M['s6'], 1, .02, .5)
    t = M['open'] + .1
    while t < M['s5']: p('sfx', step(.8), t); t += .2
    c = M['s5']; p('sfx', thud(1.), c); c = M['one']; p('sfx', switch(1.), c); p('sfx', boom(1.2, 90, 28, .9), c)
    t = a + .5
    while t < b:
        k = (t - a) / (b - a)
        if not M['s10'] - .1 < t < M['s11']: p('sfx', bp(noise(.03), 1800, 7000) * np.exp(-T(.03) * 180) * (.35 + .4 * k), t)
        t += .5 if k < .5 else .333 if k < .8 else .25
    p('sfx', boom(1., 80, 28, .8), M['rose'])
    # она не помнит: всё смолкает, остаётся сердце
    t = M['s10'] + .1
    while t < M['s11']: p('sfx', heart(1.), t); t += .5
    p('sfx', whoosh(.7, 2500, 150, .5), M['blank'] - .1); p('sfx', whoosh(.6, 300, 3000, .6), M['go'])
    # сканер
    t = M['s12'] + .05
    while t < M['s13'] - .1: p('sfx', beep(880 + 500 * (t - M['s12']), .05, .12), t); t += .16
    c = M['s13'] + .05; p('sfx', beep(1320, .18, .2), c - .05); p('sfx', whoosh(.5, 300, 3500, 1.), c); p('sfx', thud(1.), c + .3)
    for k in range(4): p('sfx', step(.8), M['human'] + .05 + k * .17)
    # единица становится нулём
    c = M['zero']; p('sfx', switch(1.4), c); p('sfx', boom(2.2, 100, 22, 1.4), c + .02); p('sfx', braam(1.6, .9), c + .05)
    p('sfx', core(.6), M['alone']); p('sfx', core(1.2), M['last']); p('sfx', boom(1.2, 80, 24, 1.1), M['last'])
    for c in ('s1', 's2', 's6', 's7', 's8', 's9', 's11', 's15'): p('sfx', glitch(.07, .2), M[c] - .02)
    m.drone((.06, .17)); m.pulse(M['s3'], M['s5'], 150, .22); m.pulse(M['s5'], M['s10'], 126, .18); m.pulse(M['s11'], M['s14'], 144, .21)
    for a, b, g in ((M['s10'], M['s11'], .1), (M['s15'], M['last'], .15)):
        k0, k1 = int(a * SR), int(b * SR); m.b['music'][k0:k1] *= g; m.b['amb'][k0:k1] *= .4
    m.write('ep-06.wav', .13, .03)
def ep07():
    M = json.load(open(ROOT / 'audio/marks-ep-07.json')); m = Mix(M['EP_S']); m.voice('ep-07'); p = m.put
    d = m.dur; tt = np.arange(m.n) / SR; q = pink(d)
    m.bed('amb', np.sin(2 * np.pi * 47 * tt) * .05 + lp(q, 300) * .2, 0, d); m.bed('amb', bp(q, 300, 1200) * .12, M['street'], M['s3'], 1, .1, .2)
    p('sfx', core(1.), 0); t = .1
    while t < M['s4']: p('sfx', step(.8), t); t += .2
    # кварталы гаснут
    t = M['street'] + .15
    while t < M['s3']: p('sfx', switch(.7), t); p('sfx', boom(.5, 70, 30, .35), t); t += .45
    p('sfx', switch(1.2), M['zero']); p('sfx', boom(1.2, 90, 26, .9), M['zero'])
    # двери мимо, потом пустота
    p('sfx', whoosh(.45, 300, 3500, .8), M['s4']); p('sfx', thud(.9), M['s4'] + .4); p('sfx', whoosh(.3, 300, 3500, .8), M['forty']); p('sfx', thud(1.), M['forty'] + .25)
    p('sfx', whoosh(.6, 2500, 150, .5), M['s5']); p('sfx', boom(1.4, 70, 24, .9), M['s5'] + .4)
    for k in range(6): p('sfx', thud(.55), M['s6'] + .1 + k * .24)
    t = M['s8'] + .1
    while t < M['s9'] - .1: p('sfx', heart(.95), t); t += .5
    c = M['s9']; p('sfx', beep(620, .16, .22), c); p('sfx', beep(620, .16, .22), c + .22); p('sfx', core(1.1), c); p('sfx', boom(1., 90, 28, .7), c)
    p('sfx', thud(.6), M['grab'] + .1); p('sfx', whoosh(.4, 200, 2500, .7), M['grab']); p('sfx', core(1.), M['s11']); p('sfx', whoosh(.5, 200, 1800, .7), M['s11b'])
    # таймер
    a, b = M['street'], M['hit2']; t = a + .3
    while t < b:
        k = (t - a) / (b - a)
        if not M['s8'] - .1 < t < M['s9']: p('sfx', bp(noise(.03), 1800, 7000) * np.exp(-T(.03) * 180) * (.3 + .4 * k), t)
        t += .5 if k < .5 else .333 if k < .85 else .25
    # удары, стена проваливается
    c = M['hit1']; p('sfx', thud(1.4), c); p('sfx', boom(1., 120, 30, .9), c)
    c = M['hit2']; p('sfx', thud(1.5), c); p('sfx', boom(2.2, 120, 22, 1.5), c); r = np.random.default_rng(5)
    for k in range(16): p('sfx', thud(.35 + .3 * r.random()), c + .06 + .8 * r.random())
    p('sfx', whoosh(1.4, 200, 5000, .8), c + .05); p('sfx', spin(1.2, False, .5), c)
    n = d - M['s13']; x = T(n); m.bed('amb', sum(np.sin(2 * np.pi * f * tt) for f in (110, 165, 220.7, 330.4)) * .022 * (1 + .4 * np.sin(2 * np.pi * .7 * tt)), M['hit2'] + .2, d, 1, .5, .05)
    p('sfx', core(.7), M['s14']); p('sfx', boom(1.4, 80, 24, .9), M['wall'])
    p('sfx', whoosh(M['far'] - M['side'], 150, 1500, .8), M['side']); c = M['far']; p('sfx', boom(2., 100, 22, 1.4), c); p('sfx', braam(1.3, 1.), c)
    for c in ('s1', 's2', 's3', 's7', 's8', 's9b', 's10', 's13', 's15'): p('sfx', glitch(.07, .2), M[c] - .02)
    m.drone((.06, .17)); m.pulse(M['street'], M['s5'], 150, .21); m.pulse(M['s6'], M['s8'], 126, .17); m.pulse(M['s10'], M['hit2'], 150, .22)
    k0, k1 = int(M['s8'] * SR), int(M['s9'] * SR); m.b['music'][k0:k1] *= .1; m.b['amb'][k0:k1] *= .4
    m.write('ep-07.wav', .13, .03)
def ep08():
    M = json.load(open(ROOT / 'audio/marks-ep-08.json')); m = Mix(M['EP_S']); m.voice('ep-08'); p = m.put
    d = m.dur; tt = np.arange(m.n) / SR; q = pink(d); r = np.random.default_rng(8)
    m.bed('amb', np.sin(2 * np.pi * 44 * tt) * .055 + lp(q, 260) * .2, 0, d)
    p('sfx', whoosh(M['fly'] + .1, 1500, 200, 1.), 0); p('sfx', boom(1.6, 110, 24, 1.2), M['fly'])
    # мир рассыпается: россыпь щелчков, гуще к концу
    a, b = M['fly'], M['s11']; t = a
    while t < b:
        k = (t - a) / (b - a)
        if not M['s2'] - .05 < t < M['s2b'] and not M['s5'] - .1 < t < M['s6']: p('sfx', bp(noise(.05), 1500 + 4000 * r.random(), 9000) * np.exp(-T(.05) * 90) * (.12 + .22 * k), t)
        t += .05 + .1 * r.random()
    m.bed('amb', bp(q, 700, 3500) * .05, a, b, 1, .2, .1)
    t = M['s1']
    while t < M['s3']: p('sfx', step(.8), t) if not M['s2'] - .05 < t < M['s2b'] else None; t += .2
    # часы: удар, а тиканья нет
    for k, g in (('s2', 1.), ('s5', 1.1), ('c1', 1.1), ('c2', 1.1)): p('sfx', thud(g), M[k]); p('sfx', boom(1.1, 100, 28, .8), M[k]); p('sfx', beep(1175, .5, .06), M[k])
    c = M['flash']; p('sfx', zap(1.), c); p('sfx', whoosh(.5, 4000, 300, .8), c - .05)
    for i in range(4): p('sfx', switch(1.), c + .12 + i * .12)
    p('sfx', boom(1., 80, 28, .7), M['s3'])
    t = M['s7'] + .1
    while t < M['s8']: p('sfx', heart(.9), t); t += .55
    p('sfx', whoosh(.8, 2500, 150, .7), M['s8']); p('sfx', beep(880, .12, .18), M['s9']); p('sfx', beep(880, .12, .16), M['s9c'])
    c = M['copy']; p('sfx', core(1.2), c); p('sfx', boom(1.4, 110, 26, 1.1), c); p('sfx', beep(330, .2, .2), c)
    # кольцо и миллион городов
    c = M['s11']; p('sfx', whoosh(1.4, 100, 3000, 1.2), c - .2); p('sfx', core(1.3), c); p('sfx', boom(2.2, 110, 22, 1.4), c); p('sfx', braam(1.6, 1.), c)
    p('sfx', spin(1.6, False, .6), M['many']); p('sfx', whoosh(1., 300, 5000, .8), M['many']); p('sfx', whoosh(M['s13'] - M['s12'], 3000, 150, .9), M['s12']); p('sfx', core(1.), M['s12'])
    p('sfx', boom(1.4, 70, 22, .9), M['s13b'])
    c = M['s14']; p('sfx', thud(1.4), c); p('sfx', boom(2.2, 100, 20, 1.4), c); p('sfx', switch(1.3), M['EP_S'] - .45)
    for c in ('two', 's3', 's4', 's6', 's7', 's10', 's13'): p('sfx', glitch(.07, .2), M[c] - .02)
    m.drone((.06, .17)); m.pulse(M['fly'], M['s2'], 150, .22); m.pulse(M['s2b'], M['s3'], 150, .22); m.pulse(M['s6'], M['s11'], 138, .19)
    for a, b, g in ((M['s5'], M['s6'], .12), (M['s13'], M['EP_S'], .2)):
        k0, k1 = int(a * SR), int(b * SR); m.b['music'][k0:k1] *= g; m.b['amb'][k0:k1] *= .4
    m.write('ep-08.wav', .13, .03)
def ep09():
    M = json.load(open(ROOT / 'audio/marks-ep-09.json')); m = Mix(M['EP_S']); m.voice('ep-09'); p = m.put
    # её голос из трубки: узкая полоса и лёгкий хрип линии
    k0 = int((M['s14'] - .02) * SR); v = m.b['vo'][k0:].copy(); f = bp(v, 420, 3000); f = np.tanh(f * 9) / 5; m.b['vo'][k0:] = f * np.sqrt((v ** 2).mean() / ((f ** 2).mean() + 1e-9)) * .95
    d = m.dur; tt = np.arange(m.n) / SR; q = pink(d); r = np.random.default_rng(9)
    m.bed('amb', np.sin(2 * np.pi * 41 * tt) * .06 + lp(q, 220) * .2, 0, d)
    p('sfx', switch(1.2), .02); p('sfx', whoosh(.5, 200, 3000, .8), .1)
    # Глеб рассыпается, гуще к концу
    a, b = M['tile'], M['s10']; t = a
    while t < b:
        k = (t - a) / (b - a)
        if not M['dock'] - .05 < t < M['s3'] and not M['stay'] - .05 < t < M['s6'] and not M['bar'] < t < M['s8']: p('sfx', bp(noise(.05), 2000 + 4000 * r.random(), 9500) * np.exp(-T(.05) * 90) * (.12 + .25 * k), t)
        t += .06 + .1 * r.random()
    p('sfx', zap(.6), M['hand'])
    c = M['dock']; p('sfx', whoosh(.5, 4000, 300, .8), c - .05); p('sfx', beep(880, .15, .16), c + .1); p('sfx', core(.8), c)
    # застывшая секунда: удар и тишина
    c = M['stay']; p('sfx', thud(1.4), c); p('sfx', boom(2., 100, 22, 1.3), c); p('sfx', beep(1175, 1.6, .05), c)
    c = M['bar']; p('sfx', zap(1.1), c); p('sfx', core(1.2), c); p('sfx', boom(1.4, 110, 26, 1.), c)
    t = M['s9']; iv = .5
    while t < M['gone']: p('sfx', heart(1.), t); t += iv; iv = max(.3, iv * .9)
    c = M['gone']; p('sfx', whoosh(.9, 6000, 300, 1.2), c); p('sfx', spin(.8, False, .5), c); p('sfx', thud(.5), M['s10'] + .05)
    c = M['s12']; p('sfx', core(1.3), c); p('sfx', boom(2.2, 110, 22, 1.4), c); p('sfx', braam(1.3, .9), c)
    # гудки
    for c in (M['s13'] + .55, M['any'] + .55): p('sfx', beep(425, .42, .1), c)
    p('sfx', switch(1.1), M['s14'] - .1); p('sfx', boom(1.6, 90, 24, 1.1), M['s14']); p('sfx', core(.7), M['voice'])
    c = M['drop'] + .12; p('sfx', switch(1.3), c); p('sfx', beep(425, .14, .09), c + .25); p('sfx', beep(425, .14, .09), c + .55); p('sfx', boom(1.6, 70, 20, 1.3), c)
    for c in ('s1', 's3', 's4', 's6', 's7', 's8', 's11'): p('sfx', glitch(.07, .2), M[c] - .02)
    m.drone((.06, .17)); m.pulse(M['tile'], M['stay'], 144, .2); m.pulse(M['s6'], M['s9'], 144, .2)
    for a, b, g in ((M['stay'], M['s6'], .08), (M['s10'], M['s11'], .1), (M['s14'], M['drop'], .2)):
        k0, k1 = int(a * SR), int(b * SR); m.b['music'][k0:k1] *= g; m.b['amb'][k0:k1] *= .25
    m.write('ep-09.wav', .13, .03)
def ep10():
    M = json.load(open(ROOT / 'audio/marks-ep-10.json')); m = Mix(M['EP_S']); m.voice('ep-10'); p = m.put
    d = m.dur; tt = np.arange(m.n) / SR; q = pink(d); r = np.random.default_rng(10)
    m.bed('amb', np.sin(2 * np.pi * 41 * tt) * .06 + lp(q, 220) * .2, 0, d)
    # первая фраза ещё идёт из трубки, потом линия пропадает
    k1 = int(M['door'] * SR); v = m.b['vo'][:k1].copy(); f = bp(v, 420, 3000); f = np.tanh(f * 9) / 5; m.b['vo'][:k1] = f * np.sqrt((v ** 2).mean() / ((f ** 2).mean() + 1e-9)) * .95
    c = M['door']; p('sfx', whoosh(.55, 300, 5000, 1.), c - .05); p('sfx', core(.7), c)
    p('sfx', thud(.8), M['in']); [p('sfx', thud(.35), M['in'] + .22 * i) for i in (1, 2)]
    # «Вы.»: удар и тишина
    c = M['s1']; p('sfx', thud(1.4), c); p('sfx', boom(2.2, 110, 22, 1.4), c); p('sfx', braam(1.3, .9), c + .05)
    for i in range(9): p('sfx', beep(1175, .03, .07), c + .1 + .055 * i)
    p('sfx', thud(1.2), M['s2'] + .3); p('sfx', glitch(.12, .3), M['s2'] + .3)
    p('sfx', whoosh(.5, 400, 3500, .8), M['run'] - .1); [p('sfx', thud(.4), c) for c in np.arange(M['run'] + .05, M['s5'] - .05, .2)]
    c = M['s5']; p('sfx', zap(.8), c); p('sfx', spin(.9, False, .5), c); p('sfx', boom(1.8, 100, 22, 1.2), c); p('sfx', core(1.1), M['dream'])
    c = M['cage']; p('sfx', core(1.2), c); p('sfx', boom(1.2, 90, 26, .9), c); p('sfx', zap(.6), M['cage2'])
    c = M['mir']; p('sfx', zap(.8), c); p('sfx', boom(1.8, 90, 22, 1.2), c); p('sfx', beep(1175, 1., .04), c)
    c = M['s6']; p('sfx', core(1.3), c); p('sfx', zap(.9), c); p('sfx', whoosh(.6, 300, 4500, .9), c); p('sfx', boom(1.4, 80, 24, .9), M['out'])
    p('sfx', switch(1.2), M['s7']); p('sfx', zap(.8), M['wire'] + .25); p('sfx', thud(.8), M['wire'] + .3)
    for c in (M['locks'] + .08, M['locks'] + .3): p('sfx', switch(1.4), c); p('sfx', thud(.9), c + .3)
    p('sfx', boom(1.2, 90, 26, .9), M['last'])
    # планета гаснет
    c = M['s9']; p('sfx', whoosh(M['zero'] - c, 200, 5000, .9), c); p('sfx', core(.9), c)
    t = c
    while t < M['zero']: p('sfx', beep(660 + 500 * r.random(), .03, .05), t); t += .07
    c = M['zero'] + .12; p('sfx', spin(.8, False, .5), c); p('sfx', thud(1.2), c); p('sfx', boom(1.8, 90, 20, 1.3), c)
    # Глеб собирается из искр
    t = M['s11']
    while t < M['where']: p('sfx', bp(noise(.05), 2000 + 4000 * r.random(), 9500) * np.exp(-T(.05) * 90) * .25, t); t += .04 + .05 * r.random()
    p('sfx', core(.6), M['s11'])
    # решение: только сердце
    t = M['s12']; iv = .55
    while t < M['s14']: p('sfx', heart(1.15), t); t += iv; iv = max(.36, iv * .94)
    c = M['s14'] + .45; p('sfx', switch(1.4), c)
    c = M['open']; p('sfx', thud(1.4), c); p('sfx', zap(1.1), c); p('sfx', boom(2.2, 120, 20, 1.5), c); p('sfx', braam(1.1, 1.), c); p('sfx', whoosh(M['EP_S'] - c, 200, 6500, 1.4), c)
    for c in ('s1b', 's4', 'why', 's7', 'wire', 's8', 's12'): p('sfx', glitch(.07, .2), M[c] - .02)
    m.drone((.06, .18)); m.pulse(M['s2'], M['s3'], 144, .2); m.pulse(M['s4'], M['s5'], 144, .22); m.pulse(M['cage'], M['zero'], 144, .22)
    for a, b, g in ((M['s1'] + .3, M['s2'], .12), (M['mir'], M['s6'], .15), (M['why'], M['cage'], .1), (M['zero'] + .12, M['s11'], .15), (M['s13'], M['open'], .08)):
        k0, k1 = int(a * SR), int(b * SR); m.b['music'][k0:k1] *= g; m.b['amb'][k0:k1] *= .25
    m.write('ep-10.wav', .13, .03)
def ep11():
    M = json.load(open(ROOT / 'audio/marks-ep-11.json')); m = Mix(M['EP_S']); m.voice('ep-11'); p = m.put
    # после «секунды» Вера говорит из телефона в кармане
    k0, k1 = int((M['s12'] - .02) * SR), int((M['soc'] - .02) * SR); v = m.b['vo'][k0:k1].copy(); f = bp(v, 300, 4200); m.b['vo'][k0:k1] = f * np.sqrt((v ** 2).mean() / ((f ** 2).mean() + 1e-9))
    d = m.dur; tt = np.arange(m.n) / SR; q = pink(d); r = np.random.default_rng(11)
    m.bed('amb', np.sin(2 * np.pi * 41 * tt) * .06 + lp(q, 220) * .2, 0, d)
    # поток
    for c in np.arange(0, M['city'] - .3, .55): p('sfx', whoosh(.9, 300, 3800, .5), c)
    p('sfx', boom(1.6, 110, 24, 1.1), .02); p('sfx', core(.9), .05)
    c = M['pass']; p('sfx', whoosh(M['trap'] - c, 150, 6000, 1.1), c); p('sfx', core(1.1), c)
    c = M['city']; p('sfx', zap(.7), c); p('sfx', spin(.8, False, .45), c)
    # решётка
    p('sfx', whoosh(.4, 3000, 200, .8), M['bars'] - .35); c = M['bars']; p('sfx', thud(1.5), c); p('sfx', switch(1.4), c); p('sfx', boom(2., 110, 22, 1.5), c); p('sfx', braam(1.1, .8), c)
    for c in np.arange(M['s4'], M['s6'], .3): p('sfx', thud(.45), c); p('sfx', zap(.35), c + .03)
    c = M['s6']; p('sfx', thud(1.1), c); p('sfx', beep(1175, 1.2, .05), c)
    p('sfx', zap(.7), M['n99']); p('sfx', beep(880, .12, .12), M['n99'] + .05)
    for i in range(14): p('sfx', beep(440 + 30 * i, .03, .06), M['grid0'] + .025 * i)
    c = M['slot']; p('sfx', beep(1320, .1, .1), c); p('sfx', beep(1320, .1, .1), c + .33)
    c = M['s8']; p('sfx', core(1.2), c); p('sfx', boom(1.8, 100, 22, 1.2), c)
    # Вера рассыпается, волна, обрыв в тишину
    t = M['gone']
    while t < M['wave']: k = (t - M['gone']) / 1.05; p('sfx', bp(noise(.05), 2000 + 4000 * r.random(), 9500) * np.exp(-T(.05) * 90) * (.15 + .3 * k), t); t += .03 + .05 * r.random()
    for i, fr in enumerate((523, 659, 784, 1047)): p('sfx', beep(fr, 1.1 - .2 * i, .06), M['gone'] + .22 * i)
    c = M['wave']; p('sfx', switch(1.3), c + .08); p('sfx', beep(1568, .3, .12), c + .1); p('sfx', whoosh(M['dark'] - c, 200, 7000, 1.3), c)
    for i in range(24): p('sfx', beep(500 + 45 * i, .03, .08), c + .15 + (M['full'] - c - .15) * (i / 24) ** .6)
    # секунда кончилась: тиканье
    c = M['s10'] + .3; p('sfx', switch(1.5), c); p('sfx', thud(.5), c)
    for i in range(1, 6): p('sfx', switch(.5), c + .5 * i)
    p('sfx', switch(1.), M['take'] + .45)
    c = M['s11']; p('sfx', core(.6), c); [p('sfx', beep(1175, .03, .07), c + .05 + .05 * i) for i in range(11)]
    c = M['off'] + .12; p('sfx', switch(1.5), c); p('sfx', zap(.7), c); p('sfx', spin(1., False, .7), c); p('sfx', boom(1.8, 80, 18, 1.2), c + .1)
    # шаги по улице
    for i, c in enumerate(np.arange(M['s12'] + .1, M['soc'] - .1, .52)): p('sfx', thud(.22 + .05 * (i % 2)), c)
    p('sfx', core(.5), M['pocket']); p('sfx', thud(1.), M['soc']); p('sfx', beep(660, .3, .1), M['soc'] + .1); p('sfx', whoosh(.5, 300, 4000, .7), M['s13'] - .35); p('sfx', core(.9), M['s13']); p('sfx', boom(1.6, 90, 24, 1.), M['s13'])
    c = M['spark']; p('sfx', thud(1.5), c); p('sfx', boom(.6, 110, 24, 1.5), c); p('sfx', glitch(.1, .3), c); e = M['iya'] + .75; p('sfx', boom(1.6, 80, 20, 1.2), e); p('sfx', heart(1.3), e + .5); k0 = int((M['iya'] - .03) * SR); m.b['vo'][k0:] *= 1.5
    for c in ('face', 's4', 'wide', 's7', 'read', 'near'): p('sfx', glitch(.07, .2), M[c] - .02)
    m.drone((.06, .18)); m.pulse(0, M['bars'], 144, .22); m.pulse(M['bars'], M['s6'], 144, .2)
    for a, b, g in ((M['s6'], M['n99'], .12), (M['s8'] + .6, M['wave'], .35), (M['dark'], M['s11'], 0.), (M['off'] + .9, M['s12'], .05), (M['s12'], M['soc'], .4), (M['s13'] + .7, M['iya'] + .7, .06)):
        k0, k1 = int(a * SR), int(b * SR); m.b['music'][k0:k1] *= g; m.b['amb'][k0:k1] *= .25
    k0, k1 = int((M['dark'] + .02) * SR), int((M['s10'] + .28) * SR); [b.__setitem__(slice(k0, k1), b[k0:k1] * .04) for n, b in m.b.items() if n != 'vo']
    m.write('ep-11.wav', .13, .03)
{'intro': intro, 'intro-2': lambda: intro('intro-2'), 'ep-01': ep01, 'ep-02': ep02, 'ep-03': ep03, 'ep-04': ep04, 'ep-05': ep05, 'ep-06': ep06, 'ep-07': ep07, 'ep-08': ep08, 'ep-09': ep09, 'ep-10': ep10, 'ep-11': ep11}[sys.argv[1]]()
