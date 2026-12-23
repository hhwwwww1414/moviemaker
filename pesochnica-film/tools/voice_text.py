"""Тексты для сайта ElevenLabs: один блок на героя и серию, плюс замер длины черновым голосом.
   python3 tools/voice_text.py 3 4   → audio/eleven/ТЕКСТЫ-ДЛЯ-ОЗВУЧКИ.md"""
import json, subprocess, sys, tempfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
R = Path(__file__).resolve().parents[1]; S = R.parent/'scenario/series/pesochnica'
N = {'zero': ('Ноль', '[calm]'), 'vera': ('Вера', '[serious]'), 'gleb': ('Глеб', '[nervous]')}
F = {'zero': 'nol', 'vera': 'vera', 'gleb': 'gleb'}
def spoken(d, i, b):
    if not b['say']: return 0
    a = f'{d}/{i}.aiff'; w = f'{d}/{i}.wav'; f = 'silenceremove=start_periods=1:start_threshold=-45dB'
    subprocess.run(['say', '-v', 'Milena', '-r', '200', '-o', a, b['say']], check=True)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', a, '-af', f'{f},areverse,{f},areverse', w], check=True)
    return float(subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', w]))

def line(b, tag):
    v = b['visual']  # вторая Вера в серии 5: спокойный голос из трубки, крик из-за двери
    t = '[calm]' if v.startswith('Из трубки') or 'Голос из трубки' in v else '[shouting]' if 'из-за двери' in v.lower() else tag
    return f"{t} {b['say'].replace('«', '').replace('»', '')}\n"

out = ['# Тексты для озвучки', '']
for n in map(int, sys.argv[1:]):
    e = json.load(open(S/f'ep-{n:02d}.json')); t = 0; voice = 0; words = 0
    with tempfile.TemporaryDirectory() as d, ThreadPoolExecutor(4) as pool:
        D = list(pool.map(lambda ib: spoken(d, *ib), enumerate(e['beats'])))
    for b, x in zip(e['beats'], D):
        voice += x; words += len(b['say'].replace('—', '').split())
        t += (x or b.get('hold_s', 0)) + e['gap_s'] + b.get('hold_after_s', 0)
    print(f'серия {n}: {t:.1f} с, речь {voice:.1f} с, {words} слов, {words / voice * 60:.0f} слов/мин')
    out += [f"## Серия {n}. {e['title']}", '']
    for k, (name, tag) in N.items():
        L = [line(b, tag) for b in e['beats'] if b.get('speaker') == k]
        if L: out += [f'**{name}** → `audio/eleven/ep-{n:02d}/{F[k]}.mp3`', '', '```', *L, '```', '']
(R/'audio/eleven/ТЕКСТЫ-ДЛЯ-ОЗВУЧКИ.md').write_text('\n'.join(out))
