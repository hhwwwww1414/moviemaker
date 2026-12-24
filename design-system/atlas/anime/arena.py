from math import sin

import cv2 as cv
import ink
import numpy as np
from ink import draw, grad, lru_cache, oval, pose, random, trace


def blocks(floor=False):
    rng = random.Random(12)
    for j in range(-4, 10):
        for i in range(-5, 10):
            x = i * 113 + (j % 2) * 52
            y = j * 67
            g = rng.choice(["3b2b21", "453327", "2d211b", "413226", "36281f"])
            draw(
                f"{x} {y}"
                + f" {x + 114} {y} {x + 113} {y + 66} {x + 7} {y + 67} {x} {y + 60}Z",
                grad(x, y, x + 14, y + 88, g, "221a16" if not floor else "66492f"),
                "1e1713",
                2,
            )


@lru_cache(6)
def hall(mode):
    old = ink.canvas, ink.surface
    ink.start(1140)
    blocks(mode == 1)
    if mode != 1:
        for x in (-123, 159, 454, 734):
            with pose(x, 41):
                draw(
                    "0 334 L0 52 Q0 0 43 0 L156 0 Q205 1 205 51 L205 339Z",
                    grad(0, 0, 20, 333, "110e0d", "452e1e"),
                    "201916",
                    7,
                )
        for x in (23, 93, 605, 685):
            with pose(x, -3):
                draw(
                    "-9 -100 L55 -100 58 357 -7 367Z",
                    grad(-7, 0, 54, 0, "493020", "c49659", "604128"),
                )
                for j in range(18):
                    for i in range(3):
                        with pose(i * 18, j * 21):
                            draw("0 0 15 0 15 17 0 17Z", "2c2118", "ceaa71", 1.8)
                            oval(7, 11, 4, 5, "ceb37d")
                            oval(6, 11, 2, 2, "433024")
                for j in (73, 215, 342):
                    draw(
                        f"-13 {j} 59 {j} 59 {j + 12} -13 {j + 12}",
                        grad(0, 0, 40, 0, "26170f", "9a7045"),
                    )
        draw(
            "-300 352 L1150 352 1150 640 -300 640Z",
            grad(0, 350, 0, 510, "543e2b", "9f794e"),
        )
        for i in range(10):
            trace(
                f"{80 * i} 352 {180 * i - 520} 630 M-300 {352 + i * i * 3} 1100 {352 + i * i * 3}",
                "302217",
                1.2,
            )
    a = ink.pixels()
    ink.canvas, ink.surface = old
    rng = np.random.default_rng(42)
    noise = sum(
        cv.resize(
            rng.standard_normal((j, j)).astype("f"),
            (1140, 641),
            interpolation=cv.INTER_CUBIC,
        )
        * v
        for j, v in [(16, 8), (67, 5), (270, 4), (640, 4)]
    )
    return cv.GaussianBlur(
        np.uint8(np.clip(a.astype("f") + noise[..., None], 0, 255)), (5, 5), 1.2
    )


def setpiece(f, cam=True):
    mode = int(301 <= f < 316 or 558 <= f < 574 or 513 <= f < 529 or 649 <= f < 664)
    a = hall(mode)
    r = (
        -12
        if 271 <= f < 286
        else 12
        if 301 <= f < 316
        else -24
        if 467 <= f < 483
        else 10
        if 590 <= f < 604
        else 0
    )
    z = 1.54 if 316 <= f < 467 else 1
    tx = sin(f * 0.24) * 15 if cam else 0
    if 558 <= f < 574:
        r = 24 - (f - 558) * 1.1
    if 574 <= f < 590:
        tx = 48
        r = 9
    if 590 <= f < 604:
        tx = -33
        r = 17
    if 529 <= f < 544:
        z = 2.3
        r = -26
    if 679 <= f < 695:
        z = 1.48
    if 695 <= f < 709:
        z = 1.21
    if 467 <= f < 483:
        tx = -96
    if 695 <= f < 709:
        tx = -74
    m = cv.getRotationMatrix2D((570, 320), -r if cam else 0, z * 0.67)
    m[:, 2] += [tx - 190, -106 - (90 if 695 <= f < 709 else 0)]
    a = cv.warpAffine(a, m, (760, 428), borderMode=cv.BORDER_REFLECT)
    if 558 <= f < 574 or 695 <= f < 709:
        a = cv.convertScaleAbs(a, alpha=1.65, beta=16)
    return cv.cvtColor(
        cv.GaussianBlur(a, (9, 9), 2.3 if mode or 529 <= f < 544 else 1.65),
        cv.COLOR_BGR2RGB,
    )
