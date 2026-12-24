"""Собирает данные анализа референса в analysis/: shot_list, timeline, motion_analysis, color_palette.
  python tools/analyze.py REF.mp4
Границы планов берутся из sakuga.timeline (проверены покадрово), камера — из track_camera.py (keyframes.json)."""
import json, pathlib, sys
import av, cv2, numpy as np
HERE = pathlib.Path(__file__).resolve().parents[1]
sys.path[:0] = [str(HERE), str(HERE / 'tools')]
from sakuga import timeline as T
from compare import flow

cv2.setNumThreads(8)


def save(name, doc): (HERE / 'analysis' / name).write_text(json.dumps(doc, ensure_ascii=False, indent=1), 'utf8')


def main():
    T.load(); c = av.open(sys.argv[1]); fr, pts = [], []
    for x in c.decode(video=0): fr.append(x.to_ndarray(format='bgr24')); pts.append(x.pts)
    tb = float(c.streams.video[0].time_base); shots = sorted(T.SHOTS.values(), key=lambda s: s.a)
    save('shot_list.json', [dict(id=s.id, start=s.a, end=s.b, frames=s.b - s.a, start_s=round(pts[s.a] * tb, 4), about=(s.draw.__doc__ or '').strip(),
                                 module=s.module.rsplit('.', 1)[-1], camera_keys=len(s.cam)) for s in shots])
    save('timeline.json', dict(fps=30, frames=len(fr), time_base='1/90000', first_frame_ticks=pts[1] - pts[0], last_pts=pts[-1],
                               entries=[dict(frame=i, pts=p, shot=T.at(i).id) for i, p in enumerate(pts)]))
    mot = []; small = [cv2.resize(cv2.cvtColor(x, 6), (320, 180), interpolation=3).astype('f4') for x in fr]
    for i in range(1, len(fr)):
        v = flow(fr[i - 1], fr[i]); m = np.hypot(v[..., 0], v[..., 1]); d = float(np.abs(small[i] - small[i - 1]).mean())
        mot.append(dict(frame=i, mad=round(d, 2), flow_mean=round(float(m.mean()), 2), flow_p95=round(float(np.percentile(m, 95)), 2),
                        dx=round(float(np.median(v[..., 0])), 2), dy=round(float(np.median(v[..., 1])), 2), hold=d < .8))
    save('motion_analysis.json', dict(units='px at 1280x720', cuts=[s.a for s in shots[1:]], frames=mot))
    pal = {}
    for s in shots:
        im = cv2.resize(fr[(s.a + s.b) // 2], (160, 90), interpolation=3).reshape(-1, 3).astype('f4')
        cv2.setRNGSeed(7); _, l, k = cv2.kmeans(im, 6, None, (3, 30, .5), 3, cv2.KMEANS_PP_CENTERS); n = np.bincount(l.ravel(), minlength=6) / len(im)
        pal[s.id] = [dict(hex='#%02x%02x%02x' % tuple(int(round(q)) for q in k[j][::-1]), share=round(float(n[j]), 3)) for j in np.argsort(-n)]
    save('color_palette.json', pal)
    print('кадров', len(fr), 'планов', len(shots), 'холдов', sum(m['hold'] for m in mot))


if __name__ == '__main__': main()
