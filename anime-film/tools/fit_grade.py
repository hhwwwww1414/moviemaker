"""Измеряет цветокоррекцию плана: линейная посадка перцентилей RGB рендера на перцентили референса.
  python tools/fit_grade.py REF.mp4        → sakuga/grade.json (6 чисел на план, рисунок не трогает)
Берутся спокойные кадры середины плана: смаз и вспышки посадку не искажают."""
import json, pathlib, sys
from concurrent.futures import ProcessPoolExecutor
import cv2, numpy as np
HERE = pathlib.Path(__file__).resolve().parents[1]
sys.path[:0] = [str(HERE), str(HERE / 'tools')]
from sakuga import timeline as T, render
from compare import grab, MARK


def stats(im):
    im = cv2.GaussianBlur(im, (0, 0), 2).astype('f4'); im[MARK] = np.nan
    return np.nanpercentile(im.reshape(-1, 3), np.arange(3, 98, 5), axis=0)


def ours(f):
    cv2.setNumThreads(1); T.GRADE.clear()
    return stats(render.frame(f, 1.))


if __name__ == '__main__':
    T.load(); pick = {s.id: [round(s.a + (s.b - s.a) * k) for k in (.4, .5, .6)] for s in T.SHOTS.values() if s.id not in ('black', 'pupil')}
    fs = sorted({f for v in pick.values() for f in v}); R = {f: stats(im[..., ::-1]) for f, im in grab(sys.argv[1], fs)}
    with ProcessPoolExecutor(10) as ex: O = dict(zip(fs, ex.map(ours, fs)))
    out = {}
    for k, v in pick.items():
        x, y = (np.mean([Q[f] for f in v], 0) for Q in (O, R)); g, o = [], []
        for c in range(3):
            a = float(np.clip(np.polyfit(x[:, c], y[:, c], 1)[0], .7, 1.25)) if np.ptp(x[:, c]) > 8 else 1.
            g.append(round(a, 3)); o.append(round(float(np.clip((y[:, c] - a * x[:, c]).mean(), -14, 34)), 1))
        out[k] = [g, o]; print(f'{k:9}', g, o)
    # посадка упёрлась в ограничитель из-за разницы композиции, а не цвета: берём осторожные значения
    out['rush'] = out['grimace']; out['arch'] = [[.85, .85, .85], [14, 2, 12]]; out['abyss'] = [[.9, .9, .9], [4, 3, 2]]
    (HERE / 'sakuga' / 'grade.json').write_text(json.dumps(out), 'utf8')
