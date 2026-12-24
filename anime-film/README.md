# Рисованная анимация из кода: реконструкция референса

Все 725 кадров нарисованы программой: авторские контуры, деформации, камера и монтажный слой. Референс нужен только для анализа и сравнения. Рендер его не открывает; звук подключается отдельно.

## Запуск

```
pip install -r requirements.txt
python -m sakuga.render --audio ../refs/559658065_456239070.mp4    # финал 1920×1080 → out/reconstruction.mp4
python -m sakuga.render --preview --out out/preview.mp4            # черновик 640×360
python -m sakuga.render --frame 12 --out f.png                     # один кадр
python -m sakuga.render --shot roar --sheet out/roar.jpg           # контактный лист плана
python -m sakuga.render --range 0:66 --out out/part.mp4            # диапазон
python -m unittest discover -s tests                               # тесты
```

Слои отключаются отдельно: `--no-camera`, `--no-post`, `--no-fx`. Кадры кэшируются в `out/cache` по хешу кода плана, поэтому прерванный рендер продолжается, а правка одного модуля пересчитывает только его планы.

## Сцена «Скала» (10 секунд)

Аста и Либе идут по каньону, Аста достаёт катану и разрубает скалу. Звук синтезируется тоже кодом.

```
python tools/sfx_cliff.py out/cliff.wav
python -m sakuga.render --film cliff --audio out/cliff.wav         # → out/cliff.mp4, 1920×1080, 24 к/с
```

## Сцена «Перевал» (10 секунд)

Оригинальные герои: мечник Рэн и каменный дух Уголёк идут через перевал, Рэн достаёт катану и разрубает валун.

```
python tools/sfx_ridge.py out/ridge.wav
python -m sakuga.render --film ridge --audio out/ridge.wav         # → out/ridge.mp4, 1920×1080, 24 к/с
```

| Файл | Что внутри |
|---|---|
| `sakuga/heroes.py` | Рэн и Уголёк: головы, конечности одной формой, меч, плащ |
| `sakuga/physics.py` | плавные дорожки поз, пряди и плащ, твёрдое тело с трением, осколки; расчёт хранится в `out/cache` |
| `sakuga/vista.py` | небо, хребты, луг, валун и его разрез |
| `sakuga/shots/ridge.py` | четыре плана сцены |

## Устройство

| Модуль | Что делает |
|---|---|
| `sakuga/pen.py` | контуры, штрих переменной толщины, деформации узлов (`sway`, `jaw`, `bulge`, `ripple`, `squash`), промежуточный рисунок `mix` |
| `sakuga/rig.py` | скелет: суставы, цельный силуэт с одной тенью, цикл ходьбы без скольжения стоп |
| `sakuga/cast.py` | модели Асты и Либе: головы, фигуры, катана |
| `sakuga/anatomy.py` | палитры, глаза, зубы, трещины, ауры |
| `sakuga/scenery.py` | кладка, башни, скала, дым, осколки, линии скорости |
| `sakuga/mathx.py` | ключи, холды «на двойках», шум с фиксированным зерном |
| `sakuga/shots/` | рисунок и ключи каждого плана |
| `sakuga/timeline.py` | реестр планов, камера, параметры поста, `grade.json` |
| `sakuga/post.py` | камера с зеркальными краями и смазом, свечение, RGB-сдвиг, зерно |
| `sakuga/render.py` | командная строка, кэш, кодирование с исходными PTS |

## Анализ и сравнение

```
python tools/track_camera.py REF.mp4                                   # камера → analysis/keyframes.json
python tools/analyze.py REF.mp4                                        # планы, тайминг, движение, палитра
python tools/fit_grade.py REF.mp4                                      # цветокоррекция планов
python tools/compare.py keys REF.mp4 out/hero.jpg 180                  # Reference/Reconstruction/Difference/Overlay
python tools/compare.py video REF.mp4 out/reconstruction.mp4 out/side_by_side.mp4
python tools/compare.py metrics REF.mp4 out/reconstruction.mp4 analysis/metrics.json
```

Разбор референса и список расхождений: `analysis/reference_analysis.md`.
