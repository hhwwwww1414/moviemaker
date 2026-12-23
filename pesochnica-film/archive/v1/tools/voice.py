"""Голоса серии: say (Milena) → характер персонажа → реальные тайминги.
    ../flanders-film/.venv/bin/python tools/voice.py ep-01     (или intro)
Пишет audio/<id>/vo_NN.wav и remotion/src/film/<id>.timing.json (секунды от начала части).
"""
import json, pathlib, subprocess, sys
import numpy as np
from scipy.io import wavfile
ROOT = pathlib.Path(__file__).resolve().parent.parent
SER = ROOT.parent / 'scenario/series/pesochnica'
SR = 48000
# pitch — множитель высоты; tempo — итоговый темп относительно say
CHAR = {
 'zero': dict(rate=176, pitch=0.86, tempo=1.0, af='acompressor=threshold=-22dB:ratio=4:attack=5:release=90:makeup=2'),
 'vera': dict(rate=196, pitch=1.03, tempo=1.0, af='highpass=f=220,lowpass=f=5200,acompressor=threshold=-22dB:ratio=4:attack=4:release=70:makeup=2'),
 'gleb': dict(rate=186, pitch=0.74, tempo=1.0, af='equalizer=f=180:t=q:w=1:g=3,equalizer=f=3000:t=q:w=1:g=2,acompressor=threshold=-22dB:ratio=3:attack=6:release=90:makeup=2'),
}
def synth(who, text, out):
    c = CHAR[who]; tmp = out.with_suffix('.aiff')
    subprocess.run(['say', '-v', 'Milena', '-r', str(c['rate']), '-o', str(tmp), text], check=True)
    p = c['pitch']
    subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', str(tmp), '-af',
      f"aresample=48000,silenceremove=start_periods=1:start_threshold=-50dB,areverse,silenceremove=start_periods=1:start_threshold=-50dB,areverse,asetrate={int(48000*p)},aresample=48000,atempo={c['tempo']/p:.4f},{c['af']}",
      '-ar', '48000', '-ac', '1', str(out)], check=True)
    tmp.unlink()
    sr, x = wavfile.read(out); return len(x) / sr
def main(pid):
    vd = ROOT / 'audio' / pid; vd.mkdir(parents=True, exist_ok=True)
    if pid == 'intro':
        b = json.load(open(SER / 'bible.json'))['intro']
        parts = [s.strip() for s in b['say'].replace('закончен. ', 'закончен.|').split('|')]
        beats = [dict(role='INTRO', speaker='zero', say=p) for p in parts]; t = 0.35; gap = 0.42
    else:
        beats = json.load(open(SER / f'{pid}.json'))['beats']; t = 0.35; gap = 0.42
    out = []
    for i, b in enumerate(beats):
        t0 = t
        if b.get('say'):
            t += synth(b['speaker'], b['say'], vd / f'vo_{i:02d}.wav')
            sp = b['speaker']
        else:
            t += b['hold_s']; sp = None
        out.append(dict(i=i, speaker=sp, say=b.get('say', ''), t0=round(t0, 3), t1=round(t, 3)))
        t += gap + b.get('hold_after_s', 0)
    total = round(t, 3) if pid != 'intro' else 5.0
    json.dump(dict(beats=out, total=total), open(ROOT / f'remotion/src/film/{pid}.timing.json', 'w'), ensure_ascii=False, indent=1)
    for o in out: print(f"{o['i']:2} {o['t0']:6.2f}–{o['t1']:6.2f} {o['speaker'] or '—':5} {o['say']}")
    print('всего', total)
main(sys.argv[1])
