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
 'zero': dict(rate=180, pitch=0.76, tempo=1.0, af='acompressor=threshold=-22dB:ratio=4:attack=5:release=90:makeup=2'),
 'vera': dict(rate=196, pitch=1.03, tempo=1.0, af='highpass=f=220,lowpass=f=5200,acompressor=threshold=-22dB:ratio=4:attack=4:release=70:makeup=2'),
 'gleb': dict(rate=186, pitch=0.74, tempo=1.0, af='equalizer=f=180:t=q:w=1:g=3,equalizer=f=3000:t=q:w=1:g=2,acompressor=threshold=-22dB:ratio=3:attack=6:release=90:makeup=2'),
}
def synth(who, text, out):
    c = CHAR[who]; tmp = out.with_suffix('.aiff')
    subprocess.run(['say', '-v', 'Milena', '-r', str(c['rate']), '-o', str(tmp), text.replace('«', '').replace('»', '')], check=True)
    p = c['pitch']
    subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', str(tmp), '-af',
      f"aresample=48000,silenceremove=start_periods=1:start_threshold=-50dB,areverse,silenceremove=start_periods=1:start_threshold=-50dB,areverse,asetrate={int(48000*p)},aresample=48000,atempo={c['tempo']/p:.4f},{c['af']}",
      '-ar', '48000', '-ac', '1', str(out)], check=True)
    tmp.unlink()
    sr, x = wavfile.read(out); return len(x) / sr
# Голоса ElevenLabs: режем готовые файлы по audio/eleven/cuts.json; чего там нет — озвучивает say
CUTS = json.load(open(ROOT / 'audio/eleven/cuts.json')) if (ROOT / 'audio/eleven/cuts.json').exists() else {}
AF = {'zero': 'highpass=f=50', 'gleb': 'highpass=f=80', 'vera': 'highpass=f=170,lowpass=f=8500'}
def eleven(who, cut, out):
    """→ длительность и начала предложений относительно начала реплики"""
    f, a, b, ss = cut; a0 = max(0, a - .03)
    sil = 'silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.02'
    tail = f'areverse,{sil},areverse'
    subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-ss', str(a0), '-t', str(b + .06 - a0), '-i', str(ROOT / 'audio/eleven' / f), '-af',
      f"aresample=48000,{tail},afade=t=in:d=0.008,{AF[who]},acompressor=threshold=-20dB:ratio=2.5:attack=6:release=90", '-ar', '48000', '-ac', '1', '-c:a', 'pcm_s16le', str(out)], check=True)
    sr, x = wavfile.read(out); return len(x) / sr, [s - a0 for s in ss]
def tighten(out, ss, tempo, keep=.16):
    """Быстрые серии: паузы внутри реплики не длиннее keep, речь быстрее в tempo раз без смены высоты"""
    sr, x = wavfile.read(out); w = sr // 100; n = len(x) // w
    e = np.sqrt((x[:n * w].astype(float).reshape(n, w) ** 2).mean(1)); q = e < .05 * e.max()
    cut = np.zeros(n, bool); i = 0
    while i < n:
        j = i
        while j < n and q[j]: j += 1
        if j - i > keep * 100 and j < n and i: h = int(keep * 50); cut[i + h:j - h] = True
        i = max(j, i + 1)
    parts, a = [], 0
    for i in range(1, n + 1):
        if i == n or cut[i] != cut[a]:
            if not cut[a]: parts.append(x[a * w:i * w].astype(float))
            a = i
    y = parts[0]; f = int(.004 * sr)
    for p in parts[1:]:
        y[-f:] = y[-f:] * np.linspace(1, 0, f) + p[:f] * np.linspace(0, 1, f); y = np.concatenate([y, p[f:]])
    tmp = out.with_suffix('.tmp.wav'); wavfile.write(tmp, sr, y.astype(np.int16))
    subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', str(tmp), '-af', f'atempo={tempo}', '-c:a', 'pcm_s16le', str(out)], check=True); tmp.unlink()
    kept = lambda s: (s - cut[:int(s * 100)].sum() / 100) / tempo
    return len(wavfile.read(out)[1]) / sr, [kept(s) for s in ss]
def main(pid):
    vd = ROOT / 'audio' / pid; vd.mkdir(parents=True, exist_ok=True)
    if pid.startswith('intro'):
        b = json.load(open(SER / 'bible.json'))['intro']
        parts = [s.strip() for s in b['say'].replace('закончен. ', 'закончен.|').split('|')]
        beats = [dict(role='INTRO', speaker='zero', say=p) for p in parts]; t = 0.35; gap = 0.42
    else:
        ep = json.load(open(SER / f'{pid}.json')); beats = ep['beats']
        # вышедшие серии 1–2 собраны с паузой 0.42; быстрые серии берут паузу из сценария
        t, gap = (0.12, ep['gap_s']) if ep['gap_s'] < 0.3 else (0.35, 0.42)
    fast = 1.18 if pid == 'intro-2' else 1.17 if gap < .3 else 0
    out = []
    for i, b in enumerate(beats):
        t0 = t
        if b.get('say'):
            cut = CUTS.get(pid, {}).get(str(i)); ss = []
            if cut:
                d, ss = eleven(b['speaker'], cut, vd / f'vo_{i:02d}.wav')
                if fast: d, ss = tighten(vd / f'vo_{i:02d}.wav', ss, fast)
                t += d
            else: t += synth(b['speaker'], b['say'], vd / f'vo_{i:02d}.wav')
            sp = b['speaker']
        else:
            t += b['hold_s']; sp = None; ss = []
        out.append(dict(i=i, speaker=sp, say=b.get('say', ''), t0=round(t0, 3), t1=round(t, 3), ss=[round(t0 + s, 3) for s in ss]))
        t += gap + b.get('hold_after_s', 0)
    total = round(t, 3) if not pid.startswith('intro') else 5.0
    json.dump(dict(beats=out, total=total), open(ROOT / f'remotion/src/film/{pid}.timing.json', 'w'), ensure_ascii=False, indent=1)
    for o in out: print(f"{o['i']:2} {o['t0']:6.2f}–{o['t1']:6.2f} {o['speaker'] or '—':5} {o['say']}")
    print('всего', total)
main(sys.argv[1])
