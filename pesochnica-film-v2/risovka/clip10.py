"""«Он ещё там», монтаж ровно на 10 секунд, Вера из vera.py.

python risovka/clip10.py                → out/on-eshchyo-tam-10s.mp4
python risovka/clip10.py --sheet 20 75  → frames/clip10.jpg
"""
import subprocess, sys
from concurrent.futures import ProcessPoolExecutor
import cv2
import numpy as np
import sound

# Тайминг меняется до импорта film: он копирует CUTS и реплики при загрузке.
OLD, NEW = sound.CUTS, (0., 2.5, 3.8, 5.7, 7.75, 8.85, 10.)
STARTS = (.75, 3.87, 5.77, 9.03)
sound.CUTS, sound.LENGTH = NEW, NEW[-1]
sound.VOICE = tuple((a, *q[1:]) for a, q in zip(STARTS, sound.VOICE))

import film
import scenes
from pen import W, H


def render(f): return scenes.frame(f)


def main():
    import imageio_ffmpeg
    a, R = sys.argv[1:], film.ROOT
    with ProcessPoolExecutor(10) as ex:
        if a[:1] == ['--sheet']:
            fr = [q[::2, ::2] for q in ex.map(render, map(int, a[1:]))]; n = min(4, len(fr))
            while len(fr) % n: fr.append(np.zeros_like(fr[0]))
            sheet = np.vstack([np.hstack(fr[j:j + n]) for j in range(0, len(fr), n)])
            cv2.imencode('.jpg', sheet[..., ::-1], [1, 90])[1].tofile(str(R / 'frames/clip10.jpg')); return
        wav, out = R / 'audio/clip10.wav', R / 'out/on-eshchyo-tam-10s.mp4'
        sound.build(wav, lambda t: float(np.interp(t, OLD, NEW)))
        p = subprocess.Popen([imageio_ffmpeg.get_ffmpeg_exe(), '-y', '-v', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', str(film.FPS), '-i', '-', '-i', str(wav),
                              '-c:v', 'libx264', '-crf', '15', '-preset', 'medium', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '256k', '-t', '10', '-movflags', '+faststart', str(out)], stdin=subprocess.PIPE)
        for i, q in enumerate(ex.map(render, range(film.N), chunksize=4), 1):
            p.stdin.write(q.tobytes())
            if i % 60 == 0: print(i, '/', film.N, flush=True)
        p.stdin.close(); assert p.wait() == 0; print(out)


if __name__ == '__main__': main()
