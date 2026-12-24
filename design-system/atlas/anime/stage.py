import sys
from pathlib import Path

import cv2 as cv
import ink
import liebe
import numpy as np
from ink import lru_cache, pose, sk

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from graphic import _tones


@lru_cache(1)
def field():
    rng = np.random.default_rng(42)
    return sum(
        cv.resize(
            rng.standard_normal((i, i)).astype("f"),
            (768, 768),
            interpolation=cv.INTER_CUBIC,
        )
        * (0.57**j)
        for j, i in enumerate((9, 18, 36, 72, 144, 288))
    )


def vapor(t):
    y, x = np.mgrid[0:216, 0:384].astype("f")
    n = field()
    warp = cv.remap(
        n, x + 100, y + t * 0.62, cv.INTER_LINEAR, borderMode=cv.BORDER_WRAP
    )
    v = cv.remap(
        n,
        x * 0.94 + y * 0.7 + t * 1.17 + warp * 6,
        y * 1.72 - x * 0.89 + t * 1.68 + warp * 8,
        cv.INTER_LINEAR,
        borderMode=cv.BORDER_WRAP,
    )
    return np.uint8(
        _tones(
            0.48 + 0.19 * v + 0.07 * warp,
            ["0c0710", "271027", "551047", "922084", "c74ac6", "f49deb"],
        )
    )


def backdrop(rgb):
    ink.canvas.drawImageRect(
        sk.Image.fromarray(rgb, colorType=sk.ColorType.kRGB_888x_ColorType)
        if rgb.shape[-1] == 4
        else sk.Image.fromarray(
            cv.cvtColor(rgb, cv.COLOR_RGB2RGBA),
            colorType=sk.ColorType.kRGBA_8888_ColorType,
        ),
        sk.Rect.MakeWH(760, 428),
        sk.SamplingOptions(sk.FilterMode.kLinear),
    )


def opening(f, camera=True):
    backdrop(vapor(f) if f >= 66 else (vapor(f) * 0.24).astype("uint8"))
    if f < 66:
        # Timed head recoil. Offsets measured at the two eyes.
        beats = [0, 1, 3, 6, 8, 11, 13, 26, 29, 31, 33, 36, 38, 56, 59, 61, 63]
        indices = [1, 2, 3, 4, 5, 6, 0, 1, 2, 3, 4, 5, 0, 1, 2, 3, 4]
        k = indices[sum(f >= b for b in beats) - 1]
        x, y, r = [
            (0, 0, 0),
            (9, 7, 0.6),
            (16, 13, 1),
            (4, 3, 2.4),
            (-2, -2, 2.4),
            (-8, -7, 2.4),
            (-4, -3, 1.3),
        ][k]
        with pose(282 + x, 314 + y, 1, r):
            with pose(-282, -314):
                liebe.brow(f, k)
    elif f < 144:
        t = (f - 66) / 78 if camera else 0.4
        with pose(12 - 35 * t, 6 - 17 * t, 1 + 0.012 * t):
            liebe.profile(f)
    else:
        t = (f - 144) / 71 if camera else 0.5
        with pose(-404 - 13 * t, -137 - 16 * t, 1.92):
            liebe.profile(f)


def finish(a, f):
    small = cv.resize(a, (380, 214), interpolation=cv.INTER_AREA)
    glow = cv.resize(cv.GaussianBlur(small, (0, 0), 5), a.shape[1::-1])
    return cv.addWeighted(a, 0.91, glow, 0.1, 0)
