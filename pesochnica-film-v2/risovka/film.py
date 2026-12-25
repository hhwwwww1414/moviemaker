"""«Он ещё там» — отрывок в новой рисовке. Запуск из любой папки:

python risovka/film.py                  → out/otryvok-on-eshchyo-tam-vera.mp4 (1080×1920, со звуком)
python risovka/film.py --sheet 10 80    → frames/risovka.jpg, контактный лист кадров
"""
import math, subprocess, sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
import cv2
import numpy as np
from pen import Pen, W, H
import cast as c
import vera as v
import sets as s
import sound

ROOT = Path(__file__).resolve().parent.parent
FPS, N = 30, round(sound.LENGTH * 30)
CUTS = sound.CUTS
LINES = [(a, b, who, text) for a, b, who, text, *_ in sound.lines()]
TINT = {'vera': '#a8f2ff', 'gleb': '#ffc070', 'zero': '#fff0dc'}


def ease(x): x = min(1, max(0, x)); return x * x * (3 - 2 * x)
def talk(who, t): return sound.level(who, t)
def blink(t, *at): return min([1.] + [abs(t - a) / .09 for a in at if abs(t - a) < .09])


def backdrop(p, t, x, zoom, dx, dy, blur=9):
    with p.layer(blur=blur), p.move(dx, dy, zoom): s.lab(p, t, x)
    s.beams(p, t, .8)


def head(p, x, y, z, rot=0):
    p.c.save(); p.c.translate(x, y); p.c.rotate(rot); p.c.scale(z, z)


def shot_vera(p, t, u, d, framing=None):
    """Вера у панорамного окна поднимает планшет с уликой."""
    k = ease(u / d); L = ease(u / .9)
    with p.move(0, 0, 1.03 + .06 * k): s.lab(p, t, 40 - 80 * k)
    s.beams(p, t)
    p.oval(560, 1750, 300, 50, '#4a5a90', a=.35, blur=24)
    camera = framing or (24 - 30 * k, 1.0 + .07 * k)
    with p.move(0, *camera, at=(540, 900)):
        p.c.save(); p.c.translate(540, 830); v.body(p, t, L); p.c.restore()
        look = lambda q: ease((q - .95) / .45); turn = lambda q: .42 - .5 * look(q) + .05 * math.sin(q * 1.6); m = talk('vera', t); g = look(u)
        head(p, 540 + math.sin(t * 1.1) * 5.6, 678 - v.breath(t) * 1.6, v.HS, -5 + 2.5 * g + math.sin(t * 1.3) * .8)
        v.head(p, t, turn(u), turn(u) - turn(u - .16), open=blink(u, .98, 2.35) * (.8 + .1 * g), gaze=(.35 - .35 * g, .1 + 1.1 * (1 - g) - .1), smile=(.35 + .5 * g) * (1 - .45 * m), smirk=.35 * g, mouth=m, wide=1 - .1 * m)
        p.c.restore()
    if framing and framing[1] > 1:
        return
    with p.layer(blur=5):                                     # передний план: стол с папками и кружкой
        x = -120 * k
        p.fill(f'{-60+x},1800! {520+x},1800! {600+x},1980! {-60+x},1980!', ('lin', 0, 1800, 0, 1920, '#f6dcbc', '#c89a78'), line=4, ink='#8a5c48')
        for i, q in enumerate(('#5f82c0', '#ffb45c', '#e8eefc', '#d8506a')): p.fill(f'{-50+x+i*9},{1772-i*26}! {230+x-i*8},{1772-i*26}! {230+x-i*8},{1798-i*26}! {-50+x+i*9},{1798-i*26}!', q, line=3.4, ink='#40405c')
        p.fill(f'{300+x},1690! {396+x},1690! {388+x},1806 {348+x},1814 {308+x},1806', ('lin', 300 + x, 0, 396 + x, 0, '#ffffff', '#b8c6e2'), line=4, ink='#40507a'); p.ink(f'{394+x},1712 {436+x},1720 {430+x},1770 {390+x},1782', 13, '#c4d0e6', taper=(0, 0)); c.ring(p, 348 + x, 1750, 22, 0, .8, 3, 0); p.oval(348 + x, 1691, 46, 9, '#6a3c28', line=3, ink='#40507a')


def shot_tablet(p, t, u, d):
    """Запись камеры: Глеб уносит Ноля в кармане."""
    backdrop(p, t, 0, 1.5, -60, 200, 14); k = ease(u / d); z = 1 + .3 * ease((u - .45) / .8)
    with p.move(-10, 20 - 30 * k, 1 + .05 * k, rot=-3 + 2 * k):
        c.thumb_hand(p, 112, 1190, c.VERA, 1, False); c.thumb_hand(p, 968, 1230, c.VERA, -1, False); p.fill('90,400! 990,400! 990,1500! 90,1500!', ('lin', 90, 400, 990, 1500, '#ffffff', '#dfe8f6', '#a8bad8'), line=7, ink='#40507a'); p.fill('102,1440! 978,1440! 978,1488! 102,1488!', '#aebfdc')
        with p.clip(s.R(120, 430, 960, 1440)):
            p.c.save(); p.c.translate(540, 1030 + 60 * (z - 1)); p.c.scale(.96 * z, 1.02 * z); p.c.translate(-450 - 52 * (z - 1), -500 - 60 * (z - 1)); s.feed(p, u + .5, 'rec'); p.c.restore()
            p.fill('120,430! 420,430! 180,1440! 120,1440!', '#ffffff', a=.09)
            p.c.drawPath(s.R(120, 430, 960, 520), p.paint('#24406e')); s.label(p, 'КАМЕРА 3', 144, 454, 64, '#ffffff'); s.label(p, 'ЗАПИСЬ 22:47', 936, 454, 64, '#ffe08a', anchor=1)
        c.thumb_hand(p, 112, 1190, c.VERA); c.thumb_hand(p, 968, 1230, c.VERA, -1)


def shot_accuse(p, t, u, d):
    """Крупно: Вера обвиняет."""
    k = ease(u / d); m = talk('vera', t); backdrop(p, t, 30 - 30 * k, 1.75, 60, 60)
    turn = lambda q: .32 - .5 * ease(q / d) + .06 * math.sin(q * 2.1)
    head(p, 540 - 14 * k, 790 + m * 4, 1.62 + .12 * k, -3 + 4 * k + math.sin(t * 1.4) * .6)
    v.bust(p, t); v.head(p, t, turn(u), turn(u) - turn(u - .16), open=blink(u, .1, 1.76) * (.86 - .06 * k), gaze=(-.08, 0), angry=.12, smirk=.75 * k, smile=.12 + .25 * k * (1 - m), mouth=m, wide=1 - .12 * m); p.c.restore()


def shot_gleb(p, t, u, d):
    """Крупно: Глеб отрицает и показывает взглядом на экран."""
    k = ease(u / d); m = talk('gleb', t); q = ease((u - .75) / .3); backdrop(p, t, -40, 1.7, -420, 80)
    head(p, 540 + 10 * math.sin(t * 9) * (1 - q) * .5, 815, 1.55 + .12 * k, 2 - 5 * q)
    c.gleb_bust(p, t); c.gleb_head(p, t, -.3 + .95 * q, sweat=ease(u / d), open=blink(u, .7) * 1.04, gaze=(-.2 + 1.1 * q, -.1), angry=-.45, shock=.35, mouth=m, wide=1 - .2 * m, **{'raise': .8}); p.c.restore()


def shot_live(p, t, u, d):
    """Оба смотрят на экран: там стоит ещё один Глеб."""
    k = ease(u / d); backdrop(p, t, 0, 1.4, 0, 120, 10)
    with p.move(0, 0, 1.0 + .1 * k, at=(540, 760)):
        p.fill('70,240! 1010,240! 1010,1290! 70,1290!', '#f4f8ff', line=8, ink='#40507a')
        with p.clip(s.R(92, 262, 988, 1268)): p.c.save(); p.c.translate(92, 262); p.c.scale(.996, 1.006); s.feed(p, t, 'live'); p.c.restore()
        p.oval(540, 760, 560, 620, '#9fd8ff', a=.14, blur=60, blend='Screen')
    head(p, 215 - 18 * k, 1490, 1.02, 2); c.vera_back(p, t); p.c.restore()
    head(p, 850 + 18 * k, 1470, 1.06, -2); c.gleb_back(p, t); p.c.restore()


def shot_eyes(p, t, u, d):
    """Глаза Веры: в зрачках загорается кольцо Ноля."""
    r = ease((u - .15) / .35); backdrop(p, t, 0, 2.2, 200, 0, 16); k = u / d
    head(p, 540 + math.sin(u * 60) * 5 * max(0, .35 - u), 930, 3.0 + .22 * k, 1.5)
    v.bust(p, t); v.head(p, t, .04 * math.sin(u * 3), open=.86 + .3 * r, shock=r, iris=r, red=r * .8, **{'raise': .8 * r}, mouth=.26 * r); p.c.restore()
    p.oval(1080, 960, 420, 1000, '#ff1f45', a=.4 * r, blur=120, blend='Screen')


SHOTS = (shot_vera, shot_tablet, shot_accuse, shot_gleb, shot_live, shot_eyes)
yy, xx = np.mgrid[-1:1:H * 1j, -1:1:W * 1j].astype('f4')
VIG = (1 - .16 * np.clip(xx ** 2 * .5 + yy ** 2 * .7 - .35, 0, 1))[..., None]


def stamp(a, txt, x, y, n, col, anchor=0., box=None, edge=None):
    """Чёткая пиксельная надпись поверх поста; координаты — на сетке 540×960."""
    a = a.reshape(H, W, 3); m = s.text_mask(txt, n) > 0; h, w = m.shape; x = int(x - w * anchor); rgb = lambda q: [int(q[i:i + 2], 16) for i in (1, 3, 5)]
    def put(y0, y1, x0, x1, c, k=None):
        v = a[y0 * 2:y1 * 2, x0 * 2:x1 * 2]
        if k is None: v[:] = c
        else: v[k.repeat(2, 0).repeat(2, 1)] = c
    if box: put(y - 6, y + h + 6, x - 8, x + w + 8, rgb(box[1])); put(y - 5, y + h + 5, x - 7, x + w + 7, rgb(box[0]))
    if edge: put(y - 3, y + h + 3, x - 3, x + w + 3, rgb(edge), cv2.dilate(np.pad(m, 3).astype('u1'), np.ones((5, 5), 'u1')) > 0)
    put(y, y + h, x, x + w, rgb(col), m)


def frame(f, proof=None):
    t = f / FPS; i = max(j for j, a in enumerate(CUTS[:-1]) if t >= a - 1e-6); u = t - CUTS[i]; d = CUTS[i + 1] - CUTS[i]
    p = Pen(1, seed=3)
    if proof in ('full', 'waist'):
        shot_vera(p,t,u,d,(-366,.79) if proof=='full' else (146,1.83))
    elif proof=='portrait':
        with p.move(22,140,1.77,at=(540,790)):
            shot_accuse(p,t,u,d)
    else:
        SHOTS[i](p,t,u,d)
    a = p.array().astype('f4') / 255
    hi = np.clip(cv2.resize(a, None, fx=.25, fy=.25, interpolation=cv2.INTER_AREA) - .76, 0, 1) * 1.6; hi = cv2.GaussianBlur(hi, (0, 0), 2.5) * .3 + cv2.GaussianBlur(hi, (0, 0), 9) * .28
    a = 1 - (1 - a) * (1 - np.clip(cv2.resize(hi, (W, H)), 0, 1))
    g = a.mean(2, keepdims=True); a = np.clip((g + (a - g) * 1.12 - .5) * 1.06 + .5, 0, 1) * VIG
    if i and u < .07: a = a + (1 - u / .07) * .16                 # короткая вспышка на склейке
    if f >= N - 5: a = a * (1 - (f - N + 6) / 7)
    a = np.uint8(np.clip(a + np.random.default_rng(f // 2).normal(0, .007, (H, W, 1)).astype('f4'), 0, 1) * 255)
    red = i == 5 and u > .3
    stamp(a, 'ПЕСОЧНИЦА', 28, 62, 16, '#ffffff', edge='#2a3a68')
    stamp(a, 'КОПИЙ: 2' if red else 'КОПИЙ: 1', 512, 62, 16, '#fff4dc', 1, ('#c0183a' if red else '#24406e', '#ffffff'))
    for b, e, who, txt in LINES:
        if b - .05 <= t < min(e + .15, min(q for q in CUTS if q > b + .1)):
            for j, row in enumerate(txt.split('|')): stamp(a, row, 270, 762 + j * 38, 32, TINT[who], .5, edge='#141c3a')
    return a


def main():
    import imageio_ffmpeg
    v = sys.argv[1:]; (ROOT / 'frames').mkdir(exist_ok=True)
    with ProcessPoolExecutor(10) as ex:
        if v[:1] == ['--sheet']:
            fr = list(ex.map(frame, map(int, v[1:]))); k = 1 if len(fr) < 3 else 2; fr = [q[::k, ::k] for q in fr]; n = min(4, len(fr))
            while len(fr) % n: fr.append(np.zeros_like(fr[0]))
            sheet = np.vstack([np.hstack(fr[j:j + n]) for j in range(0, len(fr), n)])
            cv2.imencode('.jpg', sheet[..., ::-1], [1, 90])[1].tofile(str(ROOT / 'frames/risovka.jpg')); return
        source = ROOT / 'out/otryvok-on-eshchyo-tam.mp4'
        out = source.with_stem(source.stem + '-vera')
        # Сохраняем исходную дорожку AAC вместе с её временными метками.
        audio = ['-i', str(source), '-map', '0:v:0', '-map', '1:a:0', '-c:a', 'copy']
        if not source.exists():
            audio = ['-i', str(ROOT / 'audio/otryvok.wav'), '-c:a', 'aac', '-b:a', '256k']
        ff = subprocess.Popen([imageio_ffmpeg.get_ffmpeg_exe(), '-y', '-v', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-', *audio,
                               '-c:v', 'libx264', '-crf', '15', '-preset', 'medium', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', str(out)], stdin=subprocess.PIPE)
        for i, a in enumerate(ex.map(frame, range(N)), 1):
            ff.stdin.write(a.tobytes())
            if i % 30 == 0: print(i, '/', N, flush=True)
        ff.stdin.close(); assert ff.wait() == 0; print(out, N, 'кадров')


if __name__ == '__main__': main()
