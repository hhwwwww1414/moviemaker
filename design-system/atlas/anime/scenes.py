import json
from math import cos, pi, sin
from pathlib import Path

import arena
import asta
import cv2 as cv
import ink
import liebe
import numpy as np
from ink import draw, grad, lru_cache, oval, pose, random, rgba, sk, trace
from liebe import black, claw, devil, mask, wing
from stage import backdrop, finish, opening, vapor

data = Path(__file__).resolve().parents[3] / "analysis/frames/anime"
shots = json.loads((data / "shot_list.json").read_text())


def shot(f):
    return next(s for s in shots if s["range"][0] <= f < s["range"][1])


def arch(f, cam):
    backdrop(vapor(f))
    if cam:
        with pose((f - 215) * 11 - 182, -156, 0.73, 19):
            ink.canvas.clipRect(sk.Rect.MakeXYWH(-500, -50, 560, 1010))
            arena.blocks()
            draw("-500 -50 L60 -50 60 980 -500 980", "a1761568")
    with pose(338, -173, 0.63, 23 + sin(f * 0.24) * 3):
        liebe.profile(f, True)
    draw(
        "411 135 Q511 94 664 146 L616 142 652 167 601 159 593 173 561 154 532 186",
        black,
    )
    draw(
        "472 119 C351 107 294 258 348 379 L402 505 471 490 428 390 514 450 561 432 453 299 Q435 265 477 216 Q528 153 472 119",
        grad(325, 209, 490, 212, "2b1226", "120917", "090510"),
        black,
        3,
    )
    for k in (1, 0):
        with pose(473 - 47 * k, 161 + 26 * k, 0.98, 2 * sin(f * 0.25 + k)):
            draw(
                "-28 -22 Q16 -61 78 2 L126 47 188 130 163 154 87 70 14 29 -21 38", black
            )
            claw(177, 134, f, 0.88)
    trace(f"439 307 Q614 {361 + sin(f * 0.4) * 50} 726 491", black, 4)


def stains(f):
    v = vapor(f)[:, :, 1].astype("f")
    red = np.clip((v - 20) * 5, 0, 180)
    backdrop(np.uint8(np.stack([red + 12, red * 0.03, red * 0.04], 2)))
    rng = random.Random(1)
    for i in range(63):
        with pose(
            rng.randrange(760),
            rng.randrange(500) - f % 11 * 2,
            rng.random() * 1.7,
            -32 + sin(f * 0.3 + i) * 18,
        ):
            draw("0 0 Q15 -12 7 -33 L14 -24 17 -38 24 -13 14 4 Q10 26 1 36", "b2090308")


def demon(f, cam):
    if f < 257 or 331 <= f < 347:
        stains(f)
    elif 392 <= f < 407:
        ink.canvas.clear(rgba("170b22"))
    else:
        backdrop(arena.setpiece(f, cam))
    s = sin(f * 0.53)
    if f < 257:
        with pose(524, 215, 1.14, 1):
            mask(f, 0, 0.25 + 0.12 * s)
        draw(
            "0 0 760 0 760 428 0 428",
            grad(237, 0, 624, 0, "00ed1e0a", "90680d10", "e111030b"),
        )
        for x in (428, 620):
            liebe.slit(x, 208, 0.72)
    elif f < 271:
        with pose(331, 167, 1.17, -2):
            mask(f, 0, 0)
    elif f < 286:
        with pose(222, 306, 0.198, -10):
            devil(f)
        with pose(524, 141, 0.98, -10):
            for w in (-1, 1):
                asta.segment((w * 48, 221), (w * 97, 384), 52, 38, leg=True)
            asta.torso(f, True)
            asta.segment((-79, 14), (-118, 102), 34, 24)
            asta.segment((-118, 102), (-141, 200), 25, 15)
            with pose(-146, 205, 0.57):
                asta.fist(f)
            with pose(0, -29, 0.53):
                asta.head(f)
            draw("-48 -64 L-12 -73 39 -66 43 -28 30 -1 -26 -2 -39 -16", "403729")
        with pose(202, 145, 0.6, 159):
            asta.sword(0, 0, 0)
    elif f < 293:
        with pose(233, 43, 2.92, 14):
            mask(f, 0.44, 0, True)
    elif f <= 300:
        p = (f - 293) / 7 if cam else 0.3
        with pose(273, 184, 1.9 + 10 * p**3, 16):
            with pose(80, 10):
                mask(f, 0, 0, True)
        if f == 300:
            ink.canvas.clear(rgba("090809"))
            liebe.slit(294, 197, 5.9, 17)
    elif f < 316:
        with pose(396, 306, 0.54, -9):
            devil(f)
        for x, y, r in [(102, 269, 210), (377, 161, 227), (543, 329, 246)]:
            with pose(x, y, 0.76, r + (f - 310) * 3):
                draw(
                    "-9 -86 9 -86 10 3 55 6 55 17 11 19 39 48 39 318 0 376 -36 318 -36 41 -10 15 -53 15 -53 5 -11 4",
                    "080906",
                    black,
                    2,
                )
                trace("33 50 36 306 0 369", "37332c", 2)
    elif f < 331:
        with pose(364, 216, 1.26, 14):
            mask(f, 0.69, 0.57 if f < 324 else 0)
    elif f < 347:
        with pose(367, 318, 1.3, -4 + s * 2):
            devil(f, 0.77)
        draw("0 0 760 0 760 428 0 428", grad(0, 155, 0, 313, "00090007", "f4090007"))
    elif f < 362:
        with pose(311, 123, 1.36, 8):
            mask(f, 0.66, 0.6 if 355 <= f < 359 else 0)
    elif f < 376:
        with pose(271, 328, 1.1):
            wing(f, 1)
            wing(f, -1)
            draw("-210 200 L-180 25 -63 -76 66 -21 148 164", black)
        with pose(282, 161, 0.82, 10):
            mask(f, 0.95, 0, True)
    elif f < 392:
        with pose(376, 123, 3.04, 1):
            mask(f, 0.07, 0, True)
    elif f < 407:
        with pose(314, 42, 1.86, 14):
            mask(f, 0.3, 0.04)
        draw(
            "0 0 760 0 760 428 0 428",
            grad(50, 200, 684, 65, "f5120719", "cf291337", "88280535"),
        )
        trace(
            "117 31 Q231 16 302 -14 M202 356 Q429 340 541 239 M671 -33 Q562 135 705 271",
            "ffb1d6",
            4,
        )
    elif f < 422:
        with pose(379, 113, 1.64, 5):
            mask(f, 0.27, 0.12)
    elif f < 437:
        with pose(388, 287, 1.48, -9):
            mask(f, -0.03, 0, True, 1)
    elif f < 452:
        with pose(353, -17, 1.76, 31):
            mask(f, 0.68, 0.88 + 0.1 * s)
    elif f < 467:
        with pose(309, 147, 3.04, 9):
            mask(f, 0.62, 0, True)
    else:
        with pose(327, 239, 0.237, -22):
            devil(f)
        if f >= 474:
            with pose(207, 271, 1, 14):
                r = (f - 473) * 12
                oval(
                    0,
                    0,
                    r * 0.78,
                    r,
                    "fffff4" if f == 474 else None,
                    "fff5db",
                    max(1, 11 - (f - 474) * 1.32),
                )
                for i in range(18):
                    with pose(0, 0, 1, i * 20):
                        draw(f"0 {r - 4} 3 {r} 0 {r + 20}", "d0ecdcca")
        if f >= 481:
            with pose(852, 259, 1, 92):
                asta.sword(0, 0, 0, 0.45)


def book(f):
    with pose(-123, -135, 4):
        asta.torso(f)
    with pose(444, 242, 1, -7):
        draw(
            "-124 -144 0 -190 159 -267 170 244 -130 250Z",
            grad(-120, 0, 158, 0, "130e09", "534638", "2b291e", "0b0805"),
            black,
            8,
        )
        for k in (-1, 1):
            with pose(0, 0, 1, -14, 1):
                for i in range(10):
                    for j in range(11):
                        with pose(k * (12 + 12 * j), i * 30 - 136, 0.48, 18):
                            trace(
                                "0 0 L14 0 8 19 3 2 4 25 M-4 9 L19 7 M11 28 L18 3",
                                "18120b",
                                3,
                            )
                            if (j + i) % 2:
                                trace("0 19 L19 16 M-3 15 L12 26", "161009", 3)
    draw(
        "493 231 L495 310 95 306 Q80 273 95 233Z",
        grad(0, 239, 0, 311, "1c1711", "342e21", "10100d"),
        black,
        3,
    )


def hero(f, cam):
    if 604 <= f < 649:
        backdrop(np.uint8(vapor(f).astype("f") * 0.28))
    else:
        backdrop(arena.setpiece(f, cam))
    if f < 498:
        with pose(395, 136, 3.8, 4):
            asta.head(f, 0.09, 0, infected=True)
        for k in range(48):
            with pose(361 + sin(k * 57 + f * 0.08) * 41, k * 10):
                oval(0, 0, 28, 21, "98221727")
        draw(
            "0 0 760 0 760 428 0 428",
            grad(0, 100, 0, 427, "c9030616", "738375bc", "eee9faff"),
        )
    elif f < 513:
        with pose(515, 461, 2, -23):
            asta.torso(f)
        with pose(399, 148, 2.88, -13):
            asta.head(f, -0.94, 0.04 if f < 501 else 0.33 + 0.18 * sin(f * 1.35))
    elif f < 529:
        with pose(373, 338, 2):
            asta.torso(f)
        with pose(379, 201, 1.52, 0):
            asta.head(f, 0, 0)
    elif 544 <= f < 558:
        book(f)
    elif f < 604 or 664 <= f < 709:
        asta.action(f)
    elif f < 618:
        with pose(458, 370, 2.65, 7):
            asta.torso(f)
        with pose(452, 176, 2.18, 13):
            asta.head(f, 0, 0.2, infected=True)
        draw("0 330 L79 283 760 403 760 460 0 460", "1e1b21")
        draw(
            "0 0 760 0 760 428 0 428",
            grad(0, 0, 0, 475, "d2080c22", "7d244976", "924f6991"),
        )
    elif f < 649:
        with pose(394, 225, 1 if f < 634 else 0.45):
            wing(f, -1)
            asta.torso(f)
            with pose(24, -97, 0.92, -9):
                asta.head(f, -0.53, 0, infected=True)
            draw("-165 -92 12 -3 110 -105 156 71 34 107 -128 69", "28181b")
            asta.segment((102, -5), (177, -58), 33, 27)
            asta.segment((177, -58), (171, -168), 29, 18)
            with pose(167, -177, 1, -31):
                draw(
                    "-47 -13 Q-33 -54 23 -43 L43 -21 29 22 1 43 -28 30",
                    asta.skin,
                    black,
                    2,
                )
                for k in range(5):
                    with pose((k - 2) * 18, -17, 1, (k - 2) * 39 + sin(f * 0.39) * 5):
                        draw("-10 6 L-8 -55 Q-3 -73 6 -58 L11 4", asta.skin, black, 2)
            asta.sword(-234, -54, 233, 1.7)
        if f >= 634:
            for x in [220, 450]:
                asta.sword(x, 321, 7, 0.66)
            for i in range(4):
                p = sk.Path().moveTo(115 + i * 150, -60)
                for j in range(30):
                    p.lineTo(
                        115
                        + i * 150
                        + sin(j * 0.37 + f * 0.46 + i) * 72
                        + cos(j * 32 + f) * 15,
                        j * 18,
                    )
                for c, d in [("76341b", 15), ("0b070b", 9)]:
                    draw(p, None, c, float(d))
    elif f < 664:
        with pose(439, 216, 1.18, 11):
            asta.torso(f)
            with pose(0, -29, 1, 5):
                asta.head(f, 0, 0, infected=True)
        for k in range(7):
            with pose(370, 213, 1, k * 53 + f * 2):
                trace("0 -91 Q315 -114 584 -51", "94ffe9bf", 8)
    else:
        ink.canvas.clear(rgba("3e181b"))
        with pose(378, 242, 1):
            for d in (-1, 1):
                with pose(0, 0, 1, 0, d):
                    draw(
                        "-4 -300 527 -301 Q397 -135 236 -112 Q258 32 399 -84 Q409 27 227 -12 Q236 41 344 86 Q267 40 177 63 L76 241 -7 232",
                        "0c090a",
                    )
                    draw(
                        "28 -22 Q82 -165 187 -168 Q149 -77 28 -22 M-4 105 L155 22 53 131 0 161",
                        "9d3039",
                    )
            with pose(0, 0, 0.14):
                asta.torso(f)
                asta.head(f)


def compose(f, width=1280, cam=True, post=True):
    ink.start(width)
    if f < 215:
        opening(f, cam)
    elif f < 240:
        arch(f, cam)
    elif f < 483:
        demon(f, cam)
    elif f < 723:
        hero(f, cam)
    else:
        ink.canvas.clear(sk.ColorBLACK)
    a = ink.pixels()
    if cam:
        a = camera(a, f)
    if post:
        a = composite(a, f)
    return a


fx = json.loads((data / "effects.json").read_text())


def camera(a, f):
    if f < 240 or f == 300:
        return a
    i, j = shot(f)["range"]
    p = (f - i) / (j - i)
    h, w = a.shape[:2]
    dx = dy = roll = 0
    z = 1.08 - 0.078 * (1 - (1 - p) ** 3)
    if i == 301:
        roll = 18 * (1 - p) ** 3
    if i == 240:
        dx = -40 * p
    if i in (316, 362, 437):
        dx = 36 * (1 - p)
    if i == 376:
        z = 1.32 - 0.32 * sin(pi * p)
    if i == 709:
        z = 1 + 1.6 * (1 - p) ** 5
    if i == 483:
        z = 1 + 0.1 * p
    if i == 558:
        roll = -19 * (1 - p) ** 6
    if i == 649:
        roll = 19 * (1 - p) ** 3
    if i in (331, 574, 634, 695):
        dx = 5 * sin(f * 2.7)
        dy = 4 * cos(f * 1.6)
    smear = 0
    for kind in ("pan", "vertical", "spin", "zoom"):
        for cut in fx[kind]:
            strength = max(0, 1 - abs(f - cut + 0.5) / 3.7) ** 2
            if not strength:
                continue
            sign = 1 if f >= cut else -1
            if kind == "pan":
                dx += sign * strength * 464
                smear += strength * 53
            if kind == "vertical":
                dy += sign * strength * 195
                smear -= strength * 34
            if kind == "spin":
                roll += strength * sign * 31
            if kind == "zoom":
                z += strength * 0.6
            if kind in ("zoom", "spin") and strength > 0.1:
                parts = []
                for b in (-1, 0, 1):
                    m = cv.getRotationMatrix2D(
                        (w / 2, h / 2),
                        b * strength * 4 if kind == "spin" else 0,
                        1 + b * 0.084 * strength,
                    )
                    parts.append(
                        cv.warpAffine(a, m, (w, h), borderMode=cv.BORDER_REFLECT)
                    )
                a = cv.addWeighted(
                    cv.addWeighted(parts[0], 0.5, parts[2], 0.5, 0), 0.55, a, 0.45, 0
                )
    m = cv.getRotationMatrix2D((w / 2, h / 2), roll, z)
    m[:, 2] += [dx * w / 760, dy * w / 760]
    a = cv.warpAffine(a, m, (w, h), borderMode=cv.BORDER_REFLECT)
    if abs(smear) > 1:
        k = int(abs(smear) * w / 760) | 1
        a = cv.blur(a, (k, 1) if smear > 0 else (1, k))
    return a


@lru_cache(4)
def coords():
    return np.mgrid[0:428:2, 0:760:2].astype("f")


def composite(a, f):
    if f >= 723:
        return a
    h, w = a.shape[:2]
    y, x = coords()
    if 483 <= f < 498:
        patch = cv.resize(a, (int(w * 0.52), int(h * 0.52)))
        a[h // 4 : h // 4 + patch.shape[0], w // 4 : w // 4 + patch.shape[1]] = patch
    if f >= 240:
        k = max(1, round(w / 540))
        a[:, :, 0] = np.roll(a[:, :, 0], k, 1)
        a[:, :, 2] = np.roll(a[:, :, 2], -k, 1)
    if 574 <= f < 590 or 474 <= f < 481 or 709 <= f < 715:
        xx, yy = (399, 284) if f >= 574 else (206, 272)
        if f >= 709:
            xx, yy = 370 + sin(f * 3) * 337, 390
        q = np.exp(-((x - xx) ** 2 + (y - yy) ** 2) / (110000 if f >= 709 else 4400))
        c = [310, 290, 280] if f >= 709 else [20, 167, 241]
        a = cv.add(a, cv.resize(np.uint8(np.minimum(q[..., None] * c, 255)), (w, h)))
    if 634 <= f < 664 or 679 <= f < 709:
        v = cv.resize(vapor(f)[:, :, 1], (380, 214)).astype("f")
        dust = np.clip((v - 9) * 0.007, 0, 0.74)
        if f >= 679:
            dust = np.minimum(1, dust * 1.8) * np.exp(
                -((x - 542 + sin(f * 0.24) * 97) ** 2 + (y - 168) ** 2) / 56013
            )
        alpha = cv.resize(np.uint8(dust * 255), (w, h))
        color = (116, 112, 106) if f < 649 else (153, 184, 204)
        a = cv.blendLinear(
            a,
            np.full_like(a, color),
            1 - alpha.astype("f") / 255,
            alpha.astype("f") / 255,
        )
    if 695 <= f < 709:
        # Fast wind ribbons trail the blade in front of the floor.
        streaks = np.zeros_like(a)
        for k in range(3):
            start = int((410 + 103 * k - (f - 695) * 9) * w / 760)
            cv.line(
                streaks, (0, start), (w, start - int(0.32 * w)), (95, 105, 107), w // 40
            )
        a = cv.add(
            a,
            cv.resize(
                cv.GaussianBlur(cv.resize(streaks, (380, 214)), (0, 0), 6), (w, h)
            ),
        )
    if f >= 240:
        vignette = 1 - 0.31 * ((x - 380) ** 2 / 380**2 + (y - 215) ** 2 / 400**2)
        if 679 <= f < 695:
            vignette *= 1 - 0.32 * np.exp(-((y - 244) ** 2 + (x - 202) ** 2) / 12000)
        if f >= 709:
            vignette *= min(1, (723 - f) / 10)
        if 618 <= f < 634:
            vignette *= 0.78
        a = cv.multiply(
            a,
            cv.cvtColor(cv.resize(np.uint8(255 * vignette), (w, h)), cv.COLOR_GRAY2BGR),
            scale=1 / 255,
        )
    if f >= 66:
        noise = np.random.default_rng(f // 2).integers(
            0, 8, (h // 3, w // 3), dtype=np.uint8
        )
        a = cv.addWeighted(
            a, 1, cv.cvtColor(cv.resize(noise, (w, h)), cv.COLOR_GRAY2BGR), 1, -3
        )
    return finish(a, f)
