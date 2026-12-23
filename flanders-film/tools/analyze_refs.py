"""Измерения референсов flanders: палитра, контраст, доля акцента, шаг дизеринга/растра.
Запуск: .venv/bin/python tools/analyze_refs.py ../learn/flanders > analysis/refs.json
"""
import sys, json, pathlib
import numpy as np
from PIL import Image
from sklearn.cluster import KMeans

def load(p, w=640):
    im = Image.open(p).convert("RGB")
    s = w / im.width
    return np.asarray(im.resize((w, max(1, int(im.height * s))), Image.LANCZOS)).astype(np.float32) / 255, np.asarray(im).astype(np.float32) / 255

def hsv(a):
    mx, mn = a.max(-1), a.min(-1)
    c = mx - mn
    return mx, np.where(mx > 0, c / np.maximum(mx, 1e-6), 0), c

def period(full):
    """Шаг повторяющейся текстуры (дизеринг/растр) по автокорреляции лапласиана, в пикселях исходника."""
    g = full.mean(-1)
    h, w = g.shape
    g = g[h // 4: 3 * h // 4, w // 4: 3 * w // 4]
    hp = g - (np.roll(g, 1, 0) + np.roll(g, -1, 0) + np.roll(g, 1, 1) + np.roll(g, -1, 1)) / 4
    F = np.fft.fft2(hp)
    ac = np.fft.ifft2(F * np.conj(F)).real
    ac /= ac[0, 0] + 1e-9
    row = ac[0, 1:40]
    # первый локальный максимум после спада
    for i in range(1, len(row) - 1):
        if row[i] > row[i - 1] and row[i] >= row[i + 1] and row[i] > 0.05:
            return i + 1, float(row[i])
    return None, float(row.max())

out = []
for p in sorted(pathlib.Path(sys.argv[1]).iterdir()):
    if p.suffix.lower() not in (".jpg", ".jpeg", ".png", ".webp"):
        continue
    a, full = load(p)
    px = a.reshape(-1, 3)
    km = KMeans(6, n_init=3, random_state=0).fit(px[:: max(1, len(px) // 40000)])
    cnt = np.bincount(km.predict(px), minlength=6) / len(px)
    order = np.argsort(-cnt)
    pal = [{"hex": "#%02X%02X%02X" % tuple((km.cluster_centers_[i] * 255).round().astype(int)), "share": round(float(cnt[i]), 3)} for i in order]
    v, s, c = hsv(a)
    lum = (a @ np.array([0.2126, 0.7152, 0.0722]))
    accent = float(((s > 0.55) & (v > 0.35)).mean())
    per, strength = period(full)
    out.append({
        "file": p.name, "size": list(Image.open(p).size),
        "palette": pal,
        "lum_p5_p50_p95": [round(float(np.percentile(lum, q)), 3) for q in (5, 50, 95)],
        "dark_share": round(float((lum < 0.12).mean()), 3),
        "mean_sat": round(float(s.mean()), 3),
        "accent_share": round(accent, 3),
        "texture_period_px": per, "texture_strength": round(strength, 3),
        "unique_colors_q": int(len(np.unique((px * 15).round(), axis=0))),
    })
json.dump(out, sys.stdout, ensure_ascii=False, indent=1)
