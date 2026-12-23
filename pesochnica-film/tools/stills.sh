#!/bin/bash
# Контактный лист: tools/stills.sh имя кадр кадр ...  (бандл один раз, кадры параллельно по 4)
cd "$(dirname "$0")/../remotion"; name=$1; shift
B=${TMPDIR:-/tmp}/pes-bundle; npx remotion bundle src/index.ts --out-dir "$B" >/dev/null 2>&1 || exit 1
D=../frames/$name; mkdir -p $D
printf '%s\n' "$@" | xargs -P 4 -I{} sh -c 'npx remotion still "'$B'" '${COMP:-Silent}' '$D'/$(printf %05d {}).png --frame={} --gl=angle --log=error --scale=${SCALE:-0.5} 2>&1 | tail -3'
../../flanders-film/.venv/bin/python - $D "$@" <<'PY'
import sys
from PIL import Image, ImageDraw
d,*fs=sys.argv[1:]; W,H=270,480; n=len(fs); cols=min(7,n); rows=-(-n//cols)
s=Image.new('RGB',(W*cols,(H+14)*rows),'#111'); q=ImageDraw.Draw(s)
for i,f in enumerate(fs):
    im=Image.open(f'{d}/{int(f):05d}.png').convert('RGB').resize((W,H),Image.NEAREST); x,y=i%cols*W,i//cols*(H+14)
    s.paste(im,(x,y+14)); q.text((x+3,y+1),f'{f} ({int(f)/30:.1f}s)',fill='#ccc')
s.save(d+'.png')
PY
