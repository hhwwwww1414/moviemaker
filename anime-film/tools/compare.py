"""Сравнение с референсом: лист Reference | Reconstruction | Difference | Overlay и измеренные метрики.
  python tools/compare.py keys  REF.mp4 OUT.jpg 12 100 ...     ключевые кадры
  python tools/compare.py video REF.mp4 RECON.mp4 OUT.mp4      side-by-side
  python tools/compare.py metrics REF.mp4 RECON.mp4 OUT.json   метрики по всем кадрам
Метрики только измеряют: оптимизировать рисунок под них нельзя (размытие и затемнение их «улучшает»).
"""
import json, pathlib, sys
from fractions import Fraction
from concurrent.futures import ProcessPoolExecutor
import cv2, numpy as np
from skimage.metrics import structural_similarity as ssim
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[1]))
MARK = (slice(605, 672), slice(430, 850))      # подпись монтажёра исключена из метрик


def grab(src, want=None):
    c = cv2.VideoCapture(src); i = 0; want = None if want is None else set(want)
    while True:
        ok = c.grab()
        if not ok: return
        if want is None or i in want:
            yield i, cv2.resize(c.retrieve()[1], (1280, 720), interpolation=cv2.INTER_AREA)
        i += 1


def measure(a, b):
    a, b = a.copy(), b.copy(); a[MARK] = b[MARK] = 0
    ga, gb = (cv2.resize(cv2.cvtColor(x, 6), (640, 360), interpolation=3) for x in (a, b))
    ea, eb = (cv2.Canny(cv2.GaussianBlur(x, (0, 0), 1.2), 40, 110) > 0 for x in (ga, gb))
    da, db = (cv2.dilate(np.uint8(e), np.ones((7, 7))) > 0 for e in (ea, eb))
    edge = ((ea & db).sum() + (eb & da).sum()) / max(ea.sum() + eb.sum(), 1)
    t, ma = cv2.threshold(ga, 0, 1, 8); _, mb = cv2.threshold(gb, 0, 1, 8)
    h = [cv2.calcHist([cv2.cvtColor(x, 44)], [0, 1, 2], None, [8, 16, 16], [0, 256] * 3) for x in (a, b)]
    for x in h: cv2.normalize(x, x, 1, 0, cv2.NORM_L1)
    return dict(ssim=round(float(ssim(ga, gb)), 4), edge_f=round(float(edge), 4),
                light_iou=round(float((ma & mb).sum() / max((ma | mb).sum(), 1)), 4),
                lab_hist_dist=round(float(cv2.compareHist(h[0], h[1], cv2.HISTCMP_BHATTACHARYYA)), 4))


def flow(p, q):
    v = cv2.calcOpticalFlowFarneback(*(cv2.resize(cv2.cvtColor(x, 6), (256, 144), interpolation=3) for x in (p, q)), None, .5, 3, 15, 3, 5, 1.2, 0)
    return v * 5


def chunk(j):
    A, B = j; cv2.setNumThreads(1); out = []
    for k in range(1, len(A)):
        m = measure(A[k], B[k]); u, v = flow(A[k - 1], A[k]), flow(B[k - 1], B[k])
        m['flow_ref'] = round(float(np.hypot(*np.moveaxis(u, 2, 0)).mean()), 2)
        m['flow_rec'] = round(float(np.hypot(*np.moveaxis(v, 2, 0)).mean()), 2)
        m['flow_epe'] = round(float(np.hypot(*np.moveaxis(u - v, 2, 0)).mean()), 2)
        out.append(m)
    return out


def main():
    mode, ref = sys.argv[1:3]
    if mode == 'keys':
        from sakuga.render import frame
        ks = [int(x) for x in sys.argv[4:]]; R = dict(grab(ref, ks)); rows = []
        for k in ks:
            a, b = R[k], frame(k, 1.)[..., ::-1]
            print(k, measure(a, b))
            t = [a, b, cv2.absdiff(a, b), cv2.addWeighted(a, .5, b, .5, 0)]
            rows.append(np.vstack([np.hstack(t[:2]), np.hstack(t[2:])]) if len(ks) == 1 else np.hstack([cv2.resize(x, (640, 360), interpolation=3) for x in (t if '--all' in sys.argv else t[:2])]))
        cv2.imwrite(sys.argv[3], np.vstack(rows), [1, 90])
    elif mode == 'video':
        import av
        o = av.open(sys.argv[4], 'w'); v = o.add_stream('libx264', rate=30); v.width, v.height, v.pix_fmt = 1920, 540, 'yuv420p'; v.options = {'crf': '18'}; v.codec_context.time_base = Fraction(1, 90000)
        src = av.open(ref); ai = src.streams.audio[0]; au = o.add_stream_from_template(ai)
        for (i, a), (_, b) in zip(grab(ref), grab(sys.argv[3])):
            im = np.hstack([cv2.resize(x, (960, 540), interpolation=3) for x in (a, b)])
            for t, x in (('REFERENCE', 14), ('RECONSTRUCTION', 974)):
                cv2.putText(im, t, (x, 26), 0, .6, (0, 0, 0), 4, 16); cv2.putText(im, t, (x, 26), 0, .6, (255, 255, 255), 1, 16)
            fr = av.VideoFrame.from_ndarray(im, format='bgr24'); fr.pts = i * 3000 + (4179 if i else 0); fr.time_base = Fraction(1, 90000)
            for k in v.encode(fr): o.mux(k)
        for k in v.encode(): o.mux(k)
        for k in src.demux(ai):
            if k.dts is not None: k.stream = au; o.mux(k)
        o.close()
    else:
        A = [x for _, x in grab(ref)]; B = [x for _, x in grab(sys.argv[3])]; n = min(len(A), len(B)); st = 40
        jobs = [(A[max(i - 1, 0):min(i + st, n)] if i else A[:1] + A[:st], B[max(i - 1, 0):min(i + st, n)] if i else B[:1] + B[:st]) for i in range(0, n, st)]
        with ProcessPoolExecutor(8) as ex: rows = [r for c in ex.map(chunk, jobs) for r in c]
        from sakuga import timeline as T; T.load()
        mean = lambda rs: {k: round(float(np.mean([r[k] for r in rs])), 4) for k in rs[0]}
        doc = dict(frames=n, frames_ref=len(A), overall=mean(rows), shots={s.id: mean(rows[s.a:s.b]) for s in T.SHOTS.values()}, per_frame=rows)
        pathlib.Path(sys.argv[4]).write_text(json.dumps(doc, indent=0), 'utf8')
        print(json.dumps(doc['overall']))
        for k, m in doc['shots'].items(): print(f'{k:9}', *m.values())


if __name__ == '__main__': main()
