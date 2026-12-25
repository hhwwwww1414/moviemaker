"""Сцены «Он ещё там» с обновлённой Верой.

python risovka/scenes.py                → out/on-eshchyo-tam-novaya-vera.mp4 и out/sceny/*.mp4
python risovka/scenes.py --sheet 20 75  → frames/sceny.jpg

Лицо, волосы, фигура, халат берутся из vera.py. Отличие одно: у топа для фильма более высокий V-вырез.
"""
import subprocess, sys
from concurrent.futures import ProcessPoolExecutor
import cv2
import numpy as np
import film
import vera as v
from cast import P, M, stitch
from pen import W, H

NAMES = ('1-vera-u-okna', '2-zapis-kamery', '3-obvinenie', '4-gleb', '5-pryamoj-efir', '6-glaza-very')
CHEST = v.V                                                      # прежний край топа: от него строим новый
V = '-165,305 -122,344 -60,396 0,440! 60,396 122,344 163,306'
v.TOP = V + v.TOP[len(CHEST):]
v.V = V
v.HEM = '-150,324 -114,356 -55,406 0,452! 55,406 114,356 150,324'


def chest(p):
    """Шея и ключицы, ровный мягкий свет."""
    line, sh, deep, lit = v.C['line'], v.SH, v.DEEP, v.LIT
    p.fill(v.NECK, ('lin', -132, 230, 155, 340, '#ffefda', '#ffd8bd', '#f3bfa2', '#d08a82'), line=2.3, ink=line)
    with p.clip(v.NECK):
        p.fill('-66,126 66,126 60,246 26,226 -8,217 -47,191', '#993e50', a=.45, blur=8)
        p.fill('42,197 59,238 111,277 174,316 108,333 32,301 22,248', deep, a=.46, blur=9)
        for s in (-1, 1):
            p.ink(M([(39, 204), (31, 244), (12, 302)], s), 8, deep, a=.41, blur=3); p.ink(M([(32, 226), (24, 254), (8, 302)], s), 4, lit, a=.57, blur=2)
            p.fill(M([(11, 326), (42, 315), (92, 307), (138, 293), (82, 318), (32, 328)], s), deep, a=.43, blur=3); p.ink(M([(13, 320), (38, 311), (80, 305), (118, 295)], s), 6, lit, a=.7, blur=3)
        p.ink(V, 16, '#863e40', a=.5, blur=6)
    p.ink('-54,256 -41,308 -22,340 0,361! 22,340 41,308 54,256', 2.3, '#b67a36', rough=0); p.ink('-43,302 -31,327 -7,354', 1.6, '#fffac9')
    p.fill('0,359! 8,371 0,382 -8,371', ('lin', -6, 366, 6, 377, '#ffffff', '#67dffc', '#215ca4'), line=2, ink='#bd813a'); p.oval(-2, 369, 2, 3, '#ffffff')


def torso(p, t):
    """Чёрный облегающий топ под халатом из vera.py."""
    chest(p); black = '#0d0b19'
    p.fill(v.TOP, ('lin', -200, 360, 190, 640, '#4a4860', '#2a293c', '#171625', black), line=3.6, ink=black)
    with p.clip(v.TOP):
        p.fill('-160,400 -96,430 -84,540 -112,650 -170,640 -190,520', '#8f8aae', a=.26, blur=24); p.fill('90,330 260,330 250,980 90,980 130,820 160,620', black, a=.55, blur=20)
        p.fill('-210,650 -110,690 0,680 110,690 210,650 150,770 0,790 -150,770', black, a=.4, blur=24)
        p.ink('-148,660 -106,745 -81,900', 15, '#737ba2', a=.24, blur=8)
        for q in ('-196,590 -140,626 -84,634', '196,590 144,628 92,638', '-132,693 -59,715 23,719', '117,758 67,777 -18,781', '-119,807 -22,837 90,830', '-114,861 -32,880 33,876'):
            p.ink(q, 12, '#656885', a=.24, blur=5, taper=(.2, .6)); p.ink(q, 3.4, black, a=.75, taper=(.1, .6))
        p.ink(V, 15, black, rough=0); stitch(p, v.HEM, '#8a809c', 1.25)
    p.ink(V, 2.1, '#c8afac', a=.7, rough=0)
    v.coat_front(p, t)


v.torso = torso
frame = film.frame


def main():
    import imageio_ffmpeg
    a, R = sys.argv[1:], film.ROOT; ff = imageio_ffmpeg.get_ffmpeg_exe()
    with ProcessPoolExecutor(10) as ex:
        if a[:1] == ['--sheet']:
            fr = list(ex.map(render, map(int, a[1:]))); k = 1 if len(fr) < 3 else 2; fr = [q[::k, ::k] for q in fr]; n = min(4, len(fr))
            while len(fr) % n: fr.append(np.zeros_like(fr[0]))
            cv2.imencode('.jpg', np.vstack([np.hstack(fr[j:j + n]) for j in range(0, len(fr), n)])[..., ::-1], [1, 90])[1].tofile(str(R / 'frames/sceny.jpg')); return
        out = R / 'out/on-eshchyo-tam-novaya-vera.mp4'
        p = subprocess.Popen([ff, '-y', '-v', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', '30', '-i', '-', '-i', str(R / 'audio/otryvok.wav'), '-c:a', 'aac', '-b:a', '256k',
                              '-c:v', 'libx264', '-crf', '15', '-preset', 'medium', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', str(out)], stdin=subprocess.PIPE)
        for q in ex.map(render, range(film.N), chunksize=4): p.stdin.write(q.tobytes())
        p.stdin.close(); assert p.wait() == 0; print(out)
    (R / 'out/sceny').mkdir(exist_ok=True)                       # каждая сцена отдельным файлом
    for name, b, e in zip(NAMES, film.CUTS, film.CUTS[1:]):
        subprocess.run([ff, '-y', '-v', 'error', '-i', str(out), '-ss', f'{b:.3f}', '-t', f'{e - b:.3f}', '-c:v', 'libx264', '-crf', '15', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '256k', str(R / f'out/sceny/{name}.mp4')], check=True); print(name, round(e - b, 2), 'с')


def render(f): return frame(f)


if __name__ == '__main__': main()
