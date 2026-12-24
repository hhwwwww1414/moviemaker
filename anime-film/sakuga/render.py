"""Рендер реконструкции. Референс не нужен; звук подключается отдельно через --audio.

  python -m sakuga.render --frame 12 --out f.png        один кадр
  python -m sakuga.render --shot roar --sheet s.jpg     контактный лист плана
  python -m sakuga.render --range 0:66 --preview        быстрый черновик диапазона
  python -m sakuga.render --audio ../refs/x.mp4         полный финальный рендер 1080p
Готовые кадры лежат в out/cache и привязаны к хешу кода плана: прерванный рендер продолжается сам.
"""
import argparse, hashlib, os, pathlib, sys, time
from concurrent.futures import ProcessPoolExecutor
from fractions import Fraction
import cv2
import numpy as np
from . import timeline as T
from .pen import Pen
from .post import camera, finish

HERE = pathlib.Path(__file__).resolve().parent
OUT = HERE.parent / 'out'


def frame(f, scale=1.5, cam=True, post=True, fx=True, film=None):
    if film or not T.SHOTS: T.load(film or 'edit')
    s = T.at(f)
    p = Pen(scale, seed=s.a if s else 0)
    p.fx = fx
    if s is None:
        p.bg('#000000'); return p.array().copy()
    p.c.save(); s.draw(p, f, f - s.a); p.c.restore()
    im = p.array()
    if cam and s.cam:
        h = s.shutter
        path = [s.camera_at(f + d) for d in (-h, 0, h)] if h else [s.camera_at(f)]
        im = camera(np.float32(im), path, scale)
    if post: im = finish(np.float32(im), scale, f, **s.post_at(f))
    return np.uint8(np.clip(im, 0, 255))


def digest(module):
    h = hashlib.sha1()
    for q in sorted(HERE.glob('*.py')):
        if q.name != 'render.py': h.update(q.read_bytes())
    if (HERE / 'grade.json').exists(): h.update((HERE / 'grade.json').read_bytes())
    if module: h.update((HERE / 'shots' / (module.rsplit('.', 1)[-1] + '.py')).read_bytes())
    return h.hexdigest()[:10]


def _bake(j):
    import importlib
    getattr(importlib.import_module(j[0]), j[1])(); return j


def _job(j):
    f, path, kw = j
    cv2.setNumThreads(1)
    tmp = path.with_suffix('.tmp.png')
    cv2.imwrite(str(tmp), frame(f, **kw)[..., ::-1], [cv2.IMWRITE_PNG_COMPRESSION, 1])
    os.replace(tmp, path)
    return f


def render(frames, workers=None, **kw):
    """Рендерит недостающие кадры в кэш и возвращает {кадр: путь}."""
    film = kw.get('film') or T.FILM or 'edit'; kw['film'] = film; T.load(film)
    root = OUT / 'cache'; root.mkdir(parents=True, exist_ok=True)
    sig = f"{kw.get('scale', 1.5):g}" + ''.join(k[0] for k in ('cam', 'post', 'fx') if not kw.get(k, True))
    for m in {s.module for s in T.SHOTS.values()}:            # физика считается до рендера, по процессу на расчёт
        sims = getattr(sys.modules[m], 'SIMS', ())
        if sims:
            with ProcessPoolExecutor(len(sims)) as ex: list(ex.map(_bake, [(m, n) for n in sims]))
    dg, res = {}, {}
    for f in frames:
        s = T.at(f); m = s.module if s else ''
        if m not in dg: dg[m] = digest(m)
        res[f] = root / f'{f:04d}-{sig}-{dg[m]}.png'
    todo = [(f, q, kw) for f, q in res.items() if not q.exists()]
    t = time.time()
    if len(todo) > 2:
        with ProcessPoolExecutor(min(workers or max(1, (os.cpu_count() or 4) - 4), len(todo))) as ex:
            for i, _ in enumerate(ex.map(_job, todo, chunksize=2)):
                if i % 100 == 99: print(f'  {i + 1}/{len(todo)}  {time.time() - t:.0f} c', flush=True)
    else:
        for j in todo: _job(j)
    print(f'кадров: {len(res)}, новых: {len(todo)}, {time.time() - t:.1f} c')
    return res


def encode(paths, out, audio=None, crf=15):
    import av
    fs = sorted(paths); h, w = cv2.imread(str(paths[fs[0]])).shape[:2]
    o = av.open(str(out), 'w')
    F = T.FILMS[T.FILM]; step = T.TIME_BASE // F['fps']
    v = o.add_stream('libx264', rate=F['fps'])
    v.width, v.height, v.pix_fmt = w, h, 'yuv420p'
    v.options = {'crf': str(crf), 'preset': 'medium', 'tune': 'animation'}
    tb = Fraction(1, T.TIME_BASE)
    v.codec_context.time_base = tb
    src = av.open(audio) if audio else None
    pcm = src and src.streams.audio[0].codec_context.name.startswith('pcm')      # WAV кодируем, готовую дорожку копируем
    if src: a_in = src.streams.audio[0]; a = o.add_stream('aac', rate=a_in.rate, layout='stereo', bit_rate=192000) if pcm else o.add_stream_from_template(a_in)
    for f in fs:
        im = cv2.imread(str(paths[f]))
        fr = av.VideoFrame.from_ndarray(im, format='bgr24').reformat(
            format='yuv420p', dst_colorspace='ITU709', dst_color_range='MPEG')
        fr.pts = 0 if f == fs[0] else (f - fs[0]) * step + (F['first'] - step if fs[0] == 0 else 0)
        fr.time_base = tb
        for k in v.encode(fr): o.mux(k)
    for k in v.encode(): o.mux(k)
    if pcm and fs[0] == 0:
        for fr in src.decode(a_in):
            for k in a.encode(fr): o.mux(k)
        for k in a.encode(None): o.mux(k)
    elif src and fs[0] == 0:
        for k in src.demux(a_in):
            if k.dts is not None: k.stream = a; o.mux(k)
    o.close(); print(out)


def sheet(paths, out, cols=4, w=480):
    T_ = []
    for f in sorted(paths):
        im = cv2.imread(str(paths[f])); im = cv2.resize(im, (w, w * 9 // 16), interpolation=cv2.INTER_AREA)
        cv2.putText(im, str(f), (4, 16), 0, .5, (0, 255, 255), 1, 16); T_.append(im)
    while len(T_) % cols: T_.append(np.zeros_like(T_[0]))
    cv2.imwrite(str(out), np.vstack([np.hstack(T_[i:i + cols]) for i in range(0, len(T_), cols)]))


def main():
    a = argparse.ArgumentParser()
    a.add_argument('--film', default='edit', choices=list(T.FILMS)); a.add_argument('--frame', type=int); a.add_argument('--shot'); a.add_argument('--range')
    a.add_argument('--step', type=int, default=1); a.add_argument('--scale', type=float, default=1.5)
    a.add_argument('--preview', action='store_true', help='масштаб 0.5')
    a.add_argument('--no-camera', action='store_true'); a.add_argument('--no-post', action='store_true')
    a.add_argument('--no-fx', action='store_true', help='без частиц, дыма и ауры')
    a.add_argument('--audio'); a.add_argument('--out'); a.add_argument('--sheet'); a.add_argument('--workers', type=int)
    o = a.parse_args(); T.load(o.film)
    kw = dict(scale=.5 if o.preview else o.scale, cam=not o.no_camera, post=not o.no_post, fx=not o.no_fx, film=o.film)
    if o.frame is not None:
        cv2.imwrite(o.out or str(OUT / f'frame-{o.frame:04d}.png'), frame(o.frame, **kw)[..., ::-1]); return
    r = range(T.FRAMES)
    if o.shot: s = T.SHOTS[o.shot]; r = range(s.a, s.b)
    if o.range: x, y = map(int, o.range.split(':')); r = range(x, y)
    paths = render(r[::o.step], o.workers, **kw)
    if o.sheet: sheet(paths, o.sheet)
    elif o.step == 1: encode(paths, o.out or OUT / f"{o.shot or ('reconstruction' if o.film == 'edit' else o.film)}.mp4", o.audio)


if __name__ == '__main__': main()
