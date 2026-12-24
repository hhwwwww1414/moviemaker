"""Самостоятельный пример: глаз и прядь, 4 фазы взгляда.  python example.py out.png"""
import math, pathlib, sys
import cv2, numpy as np
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[3] / 'anime-film'))
from sakuga.pen import Pen, sway, mix
from sakuga.anatomy import iris

OPEN, SHUT = '420,360! 560,230 760,220 900,330! 780,460 560,470', '420,380! 560,350 760,345 900,350! 780,400 560,410'


def draw(k):
    p = Pen(.5); p.bg('#c6b8a1'); lid = mix(SHUT, OPEN, k)
    p.fill(lid, '#0b0909', 8)
    with p.clip(lid): iris(p, 640 + 40 * k, 345, 44, 60, 0, '#d9443f')
    with p.warp(sway((700, -40), 500, 40 * math.sin(k * 3))): p.fill('560,-20! 600,160 560,330! 700,200 760,-20!', '#d6d2ba', 5)
    return p.array()


if __name__ == '__main__':
    cv2.imwrite(sys.argv[1] if len(sys.argv) > 1 else 'example.png', np.hstack([draw(k) for k in (.1, .4, .7, 1)])[..., ::-1])
