"""Четыре пробы с общей моделью Веры. Монтаж фильма не меняется."""
from concurrent.futures import ProcessPoolExecutor
import cv2
import numpy as np
from film import ROOT, frame

DEST = ROOT / 'frames' / 'vera-v2'
SHOTS = [('full',38), ('waist',38), ('portrait',197), ('reaction',320)]


def proof(item):
    name, f = item
    bgr = frame(f, proof=name)[:, :, ::-1]
    cv2.imwrite(str(DEST / (name+'.png')), bgr)
    return cv2.resize(bgr, (540,960), interpolation=cv2.INTER_AREA)


if __name__ == '__main__':
    DEST.mkdir(exist_ok=True, parents=True)
    with ProcessPoolExecutor(4) as pool:
        images = list(pool.map(proof, SHOTS))
    gap = np.full((960, 8, 3), (40,24,24), dtype='uint8')
    sheet = np.hstack([images[0], gap, images[1], gap, images[2], gap, images[3]])
    cv2.imwrite(str(DEST / 'collage.jpg'), sheet, [1,97])
