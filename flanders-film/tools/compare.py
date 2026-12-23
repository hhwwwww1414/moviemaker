"""Сверка кадров ролика с референсами flanders по замеренным метрикам.
Запуск: .venv/bin/python tools/compare.py out/protokol.mp4 [--refs 30,31,32,33,34,35,08,09]
Кадры берутся каждые 1.5 с; летербокс отрезается (сравниваем «картинку»).
Целевые коридоры: семейство референсов ±; насыщенность — выше референсов (бриф: «ярче и насыщеннее»).
"""
import json, subprocess, sys, tempfile, pathlib
import numpy as np
from PIL import Image

ROOT = pathlib.Path(__file__).resolve().parent.parent
refs_json = json.load(open(ROOT / 'analysis/refs.json'))

def metrics(a):
    v = a.max(-1)
    c = v - a.min(-1)
    s = np.where(v > 0, c / np.maximum(v, 1e-6), 0)
    lum = a @ np.array([0.2126, 0.7152, 0.0722])
    return {
        'dark_share': float((lum < 0.12).mean()),
        'lum_p50': float(np.median(lum)),
        'lum_p95': float(np.percentile(lum, 95)),
        'mean_sat': float(s.mean()),
        'accent_share': float(((s > 0.55) & (v > 0.35)).mean()),
    }

def grid_period(full):
    """Шаг пиксельной сетки: для p=2..8 и каждой фазы сравниваем перепады внутри ячейки и на её границе.
    Сетка = p, где перепады внутри ячеек минимальны относительно границ (устойчиво к блюру h264)."""
    g = full.mean(-1)
    d = np.abs(np.diff(g, axis=1)).mean(0)  # средний перепад между столбцами x и x+1
    best, score = None, 1.0
    for p in range(2, 9):
        for ph in range(p):
            idx = np.arange(len(d))
            edge = (idx - ph) % p == p - 1
            r = d[~edge].mean() / (d[edge].mean() + 1e-9)
            if r < score * 0.9:
                best, score = p, r
    return best if score < 0.6 else None

video = sys.argv[1]
fam = sys.argv[sys.argv.index('--refs') + 1].split(',') if '--refs' in sys.argv else ['30', '31', '32', '33', '34', '35', '08', '09']
R = [r for r in refs_json if r['file'][:2] in fam]
target = {
    'dark_share': (np.percentile([r['dark_share'] for r in R], 20), np.percentile([r['dark_share'] for r in R], 85)),
    'lum_p50': (np.percentile([r['lum_p5_p50_p95'][1] for r in R], 15), np.percentile([r['lum_p5_p50_p95'][1] for r in R], 85)),
    'mean_sat': (np.mean([r['mean_sat'] for r in R]) * 1.1, 0.75),  # насыщеннее референсов
    'accent_share': (np.percentile([r['accent_share'] for r in R], 20), np.percentile([r['accent_share'] for r in R], 90) * 1.5),
}

tmp = pathlib.Path(tempfile.mkdtemp())
subprocess.run(['ffmpeg', '-loglevel', 'error', '-i', video, '-vf', 'fps=1/1.5', str(tmp / 'f%03d.png')], check=True)
rows = []
for p in sorted(tmp.glob('f*.png')):
    full = np.asarray(Image.open(p).convert('RGB')).astype(np.float32) / 255
    h = full.shape[0]
    pic = full[int(h * 0.125): int(h * 0.875)]  # без летербокса
    m = metrics(pic[::2, ::2])
    m['grid_px'] = grid_period(pic)
    m['frame'] = p.name
    rows.append(m)

agg = {k: float(np.mean([r[k] for r in rows])) for k in ('dark_share', 'lum_p50', 'mean_sat', 'accent_share')}
print(f"референсы: {', '.join(r['file'][:2] for r in R)}")
print(f"{'метрика':14} {'ролик':>8}   {'коридор':>16}  статус")
report = {}
for k, (lo, hi) in target.items():
    v = agg[k]
    ok = lo <= v <= hi
    report[k] = {'value': v, 'lo': lo, 'hi': hi, 'ok': bool(ok)}
    print(f"{k:14} {v:8.3f}   [{lo:6.3f} … {hi:6.3f}]  {'OK' if ok else 'ВНЕ'}")
gp = np.median([r['grid_px'] for r in rows if r['grid_px']])
print(f"{'grid_px':14} {gp:8.1f}   [   3.0 …    6.0]  {'OK' if 3 <= gp <= 6 else 'ВНЕ'}   (реф. 30–35: шаг 3 px; 08–09: 4–5 px)")
print('\nпо кадрам:')
for r in rows:
    print(f"  {r['frame']}  dark {r['dark_share']:.2f}  p50 {r['lum_p50']:.3f}  sat {r['mean_sat']:.2f}  acc {r['accent_share']:.3f}  grid {r['grid_px']}")
json.dump({'aggregate': report, 'grid_px': float(gp), 'frames': rows}, open(ROOT / 'analysis/compare.json', 'w'), ensure_ascii=False, indent=1)
