"""Сцены «Он ещё там» с обновлённой Верой.

python risovka/scenes.py                → out/on-eshchyo-tam-novaya-vera.mp4 и out/sceny/*.mp4
python risovka/scenes.py --sheet 20 75  → frames/sceny.jpg

Все планы используют модель Веры из vera.py через film.frame.
"""
import subprocess, sys
from concurrent.futures import ProcessPoolExecutor
import cv2
import numpy as np
import film
from pen import W, H

NAMES = ('1-vera-u-okna', '2-zapis-kamery', '3-obvinenie', '4-gleb', '5-pryamoj-efir', '6-glaza-very')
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
