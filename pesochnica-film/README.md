# «Песочница»: вертикальный сериал, 1080×1920

- Сценарий сезона: `../scenario/series/pesochnica/build.py` → `bible.json`, `ep-NN.json`, `СЕЗОН-1.md`
- Миры: `remotion/src/world/` — `lab` (лаборатория), `mind` (Ноль: кольцо, барьер сети, поток копии), `globe` (планета), `soc` (центр Веры), `city` (улица); герои — `cast.ts`
- Монтаж: `remotion/src/film/` — `intro.ts` (заставка), `ep01.ts` (серия), `shots.ts` (движок), `vui.ts` (субтитры и счётчик)

Порядок сборки серии (PY = `../flanders-film/.venv/bin/python`):
1. `$PY tools/voice.py ep-01` — голоса и тайминги
2. `node tools/marks.mjs ep-01 && $PY tools/sound.py ep-01` — звук по моментам монтажа
3. `COMP=Silent2 tools/stills.sh имя 30 90 150` (серия 1 — без COMP) — контактный лист в `frames/`
4. `cd remotion && npx remotion render src/index.ts Episode01 ../out/pesochnica-s01e01.mp4 --gl=angle --crf=18 --concurrency=5`

Заставка с номером: `npx remotion render src/index.ts Intro ../out/zastavka-02.mp4 --gl=angle --props='{"ep":"2","title":"Двое","audio":true}'`

Голоса: ElevenLabs, ID и настройки в `voices.json`. Исходники в `audio/eleven/<герой>/`, разметка нарезки в `audio/eleven/cuts.json`; реплики без разметки озвучивает системный голос.

Обложка сериала: `npx remotion still src/index.ts Cover ../out/oblozhka.png --gl=angle` (без текста: `--props='{"title":false}'`).

Быстрые серии (с 3-й): `tools/ep.sh 03 [имя-файла]` делает всё подряд — голос, тайминги, звук, видео. Настоящие голоса: `python3 tools/eleven.py ep-03` (Brian, Sarah, Will: работают на бесплатном тарифе; голоса серий 1–2 — `serii_1_2` в voices.json; заставка серий с 3-й — `intro-2`), затем снова `tools/ep.sh 03`. Код серий 1–2 до правок третьей: `archive/src-ep1-2/`.
