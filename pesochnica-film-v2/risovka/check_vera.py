"""Проверка эталонов Веры без перезаписи кадров или экспорта видео."""
import cv2
import numpy as np
import film
import vera


def main():
    before = (vera.torso, vera.chest, vera.TOP, vera.V, vera.HEM)
    import scenes
    if scenes.frame is not film.frame or before != (vera.torso, vera.chest, vera.TOP, vera.V, vera.HEM):
        raise RuntimeError("scenes.py подменяет модель Веры")
    for shot, frame in [('waist', 38), ('portrait', 197), ('reaction', 320)]:
        path = film.ROOT / 'frames' / 'vera-row2' / (shot + '.png')
        expected = cv2.imdecode(np.fromfile(path, dtype=np.uint8), cv2.IMREAD_COLOR)
        actual = scenes.frame(frame, proof=shot)[:, :, ::-1]
        delta = cv2.absdiff(expected, actual)
        changed = np.mean(delta.max(axis=2) > 5)
        print(f'{shot}: {changed:.5%}')
        if changed > .001:
            raise RuntimeError(f'Проверь отличия от {path}')


if __name__ == '__main__':
    main()
