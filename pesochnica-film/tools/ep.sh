#!/bin/bash
# Серия целиком: tools/ep.sh 03 имя-файла   (голос → тайминги → звук → видео)
set -e; cd "$(dirname "$0")/.."; PY=../flanders-film/.venv/bin/python; n=$1; out=${2:-pesochnica-s01e$n}
$PY tools/voice.py ep-$n && node tools/marks.mjs ep-$n && $PY tools/sound.py ep-$n
cd remotion && npx remotion render src/index.ts Episode$n ../out/$out.mp4 --gl=angle --crf=19 --concurrency=4 --timeout=120000 --log=error
