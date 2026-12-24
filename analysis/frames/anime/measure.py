"""Source measurements only. No drawing dependencies."""

import hashlib
import json
import sys
from pathlib import Path

import av
import cv2 as cv
import numpy as np
from scipy.signal import find_peaks

root = Path(__file__).parent


def dump(name, obj):
    (root / (name + ".json")).write_text(
        json.dumps(obj, ensure_ascii=False, indent=1) + "\n", encoding="utf8"
    )


def flow(a, b):
    v = cv.calcOpticalFlowFarneback(a, b, None, 0.5, 3, 15, 3, 5, 1.2, 0)
    y, x = np.mgrid[4 : a.shape[0] : 8, 4 : a.shape[1] : 8]
    p = np.float32(np.stack((x, y), -1).reshape(-1, 2))
    q = p + v[y, x].reshape(-1, 2)
    M, inl = cv.estimateAffinePartial2D(p, q, ransacReprojThreshold=1.5)
    d = np.linalg.norm(v, axis=2)
    if M is None:
        M = np.eye(2, 3)
        inl = np.zeros(len(q))
    return np.round(
        [d.mean(), np.percentile(d, 90), *M.flatten(), inl.mean()], 5
    ).tolist()


def main(src):
    f = av.open(src)
    s = f.streams.video[0]
    audio = np.concatenate(
        [x.to_ndarray().mean(0) for x in av.open(src).decode(audio=0)]
    )
    amp = np.abs(
        np.fft.rfft(
            np.lib.stride_tricks.sliding_window_view(audio, 2048)[::441]
            * np.hanning(2048)
        )
    )
    flux = np.maximum(np.diff(np.log1p(amp), axis=0), 0).mean(1)
    peaks = find_peaks(flux, distance=14, prominence=np.std(flux))[0] * 0.01 + 0.023
    rows = []
    motion = []
    hist = []
    seen = set()
    for i, fr in enumerate(f.decode(video=0)):
        rgb = fr.to_ndarray(format="rgb24")
        seen.add(hashlib.sha256(rgb).digest())
        small = cv.resize(rgb, (256, 144), interpolation=cv.INTER_AREA)
        g = cv.cvtColor(small, cv.COLOR_RGB2GRAY)
        if not i:
            prev = g
        diff = cv.absdiff(g, prev).mean()
        rows.append(
            [fr.pts, fr.duration, round(diff, 3), round(g.mean(), 2), int(diff < 1)]
        )
        motion.append(flow(prev, g))
        hist.append(small[::6, ::6].reshape(-1, 3))
        prev = g
    dump(
        "timeline",
        dict(
            time_base=str(s.time_base),
            rate=str(s.base_rate),
            unique_rgb=len(seen),
            fields="pts duration MAD luma near_hold",
            frames=rows,
            audio_onsets_s=peaks.round(3).tolist(),
        ),
    )
    dump(
        "motion_analysis",
        dict(
            fields="mean_px p90_px a b tx c d ty inliers",
            size=[256, 144],
            frames=motion,
        ),
    )
    print(len(seen), sorted(range(len(rows)), key=lambda i: -rows[i][2])[:65])
    if not (root / "shot_list.json").exists():
        return
    palette = {}
    for shot in json.loads((root / "shot_list.json").read_text()):
        i, j = shot["range"]
        cv.setRNGSeed(32)
        _, labels, colors = cv.kmeans(
            np.float32(np.concatenate(hist[i:j])),
            7,
            None,
            (3, 20, 0.25),
            1,
            cv.KMEANS_PP_CENTERS,
        )
        palette[i] = [
            "#" + bytes(np.uint8(colors[k])).hex()
            for k in np.argsort(-np.bincount(labels.flatten()))
        ]
    dump("color_palette", palette)


if __name__ == "__main__":
    main(sys.argv[1])
