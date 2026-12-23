"""Сравнение голосов: ролик на роль, имя диктора на экране.  PY tools/demo_video.py шрифт.ttf"""
import pathlib, subprocess, sys, tempfile
from concurrent.futures import ThreadPoolExecutor
from PIL import Image, ImageDraw, ImageFont
R = pathlib.Path(__file__).resolve().parent.parent; D = R / 'audio/demo'
ROLE = {'nol': ('НОЛЬ', '#FF1F45', 'audio/ep-02/vo_03.wav'), 'vera': ('ВЕРА', '#7FE9FF', 'audio/ep-02/vo_02.wav'), 'gleb': ('ГЛЕБ', '#FFC060', 'audio/ep-02/vo_08.wav')}
import json
tm = json.load(open(R / 'remotion/src/film/ep-02.timing.json'))['beats']
sp = {'nol': 'zero', 'vera': 'vera', 'gleb': 'gleb'}
def make(role):
    name, col, _ = ROLE[role]; ref = max((b for b in tm if b['speaker'] == sp[role]), key=lambda b: b['t1'] - b['t0'])
    items = [('СЕЙЧАС В СЕРИАЛЕ', R / f"audio/ep-02/vo_{ref['i']:02d}.wav")] + [(f.stem.split('-')[1].upper(), f) for f in sorted(D.glob(f'{role}-*.mp3'))]
    with tempfile.TemporaryDirectory() as t:
        lst = []
        for i, (label, f) in enumerate(items):
            im = Image.new('RGB', (360, 202), '#06050A'); q = ImageDraw.Draw(im); ft = lambda s: ImageFont.truetype(sys.argv[1], s)
            q.text((180, 40), name, fill=col, font=ft(24), anchor='mm'); q.text((180, 100), label, fill='#F4EAD2', font=ft(48 if i else 32), anchor='mm')
            q.text((180, 160), f'{i} / {len(items) - 1}' if i else 'ДЛЯ СРАВНЕНИЯ', fill='#8A8298', font=ft(16), anchor='mm')
            im.resize((1080, 606), Image.NEAREST).save(f'{t}/{i}.png'); o = f'{t}/{i}.mp4'; lst.append(f"file '{o}'")
            dur = float(subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', str(f)]))
            subprocess.run(['ffmpeg', '-v', 'error', '-y', '-loop', '1', '-r', '25', '-i', f'{t}/{i}.png', '-i', str(f), '-af', 'loudnorm=I=-16,aresample=44100,adelay=350:all=1,apad=pad_dur=0.6', '-t', f'{dur + .95:.2f}', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-ac', '2', '-ar', '44100', '-b:a', '160k', o], check=True)
        pathlib.Path(f'{t}/l').write_text('\n'.join(lst)); out = D / f'СРАВНЕНИЕ-{name}.mp4'
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', f'{t}/l', '-c', 'copy', str(out)], check=True)
    return out.name
with ThreadPoolExecutor(3) as p: print(*p.map(make, ROLE), sep='\n')
