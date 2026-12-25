# «Песочница», новая рисовка

Утверждённый образ Веры закреплён в [CLAUDE.md](CLAUDE.md). [Эталонные кадры](frames/vera-row2/collage.jpg). Ранее экспортированные MP4 и контактные листы показывают предыдущие версии.

Рисованный 2D-стиль, всё из кода (Python + skia), кадр 1080×1920, 30 к/с. Прежняя 3D-версия сериала лежит в `../pesochnica-film`.

Отрывок «Он ещё там», 11,6 с: `python risovka/film.py` → `out/otryvok-on-eshchyo-tam-vera.mp4`.
При экспорте дорожка AAC копируется из исходного `out/otryvok-on-eshchyo-tam.mp4`. Если исходного ролика нет, используется готовый микс `audio/otryvok.wav`.
Нужны пакеты numpy, scipy, opencv, pillow, skia-python, imageio-ffmpeg; Node не нужен.
Контактный лист: `python risovka/film.py --sheet 60 130 240 285` → `frames/risovka.jpg`. Один-два кадра выводятся в полном размере.

- `risovka/vera.py` — Вера: лицо, причёска, торс (общий для крупного и общего плана), фигура, дыхание
- `risovka/cast.py` — Глеб, виды со спины, руки, кольцо Ноля, цвета (`VERA`, `GLEB`)
- `risovka/sets.py` — лаборатория на рассвете, картинка камеры, надписи
- `risovka/film.py` — планы, камера, свет, субтитры, рендер
- `risovka/sound.py` — тайминг, реплики, музыка; `risovka/synth.py` — синтез звука
- `risovka/pen.py` — перо: контуры, штрих переменной толщины, деформации
- `audio/vo_*.wav` — четыре реплики из озвученных серий

Проверка фигур: рост — 7–7,5 головы; на затылке и спине не ставить симметричных пар штрихов и бликов, иначе читаются глаза.

`do-redizajna/` — ролик и код до редизайна Веры, для сравнения; можно удалить.

Сцены с обновлённой Верой: `python risovka/scenes.py` → `out/on-eshchyo-tam-novaya-vera.mp4` и шесть отдельных файлов в `out/sceny/`.
Монтаж на 10 секунд: `python risovka/clip10.py` → `out/on-eshchyo-tam-10s.mp4`.
Контактный лист: `python risovka/scenes.py --sheet 30 80 196 325` → `frames/sceny.jpg`. Все три варианта монтажа используют одну модель Веры из `risovka/vera.py`.
