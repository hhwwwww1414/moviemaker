"""Озвучка серии через ElevenLabs:  python tools/eleven.py ep-02 [номера реплик…]
Ключ — ELEVENLABS_API_KEY в .env, прокси — ELEVEN_PROXY (например 127.0.0.1:18080, SSH-туннель), голоса — voices.json.
Готовые реплики не перегенерирует: чтобы переозвучить, укажите номер. Пишет audio/eleven/<серия>/vo_NN.mp3 и cuts.json.
"""
import base64, json, os, pathlib, re, subprocess, sys, tempfile
ROOT = pathlib.Path(__file__).resolve().parent.parent
ENV = dict(l.split('=', 1) for l in (ROOT / '.env').read_text().split() if '=' in l)
V = json.load(open(ROOT / 'voices.json'))
TAG = {'zero': '[calm]', 'vera': '[serious]', 'gleb': '[nervous]'}
def call(who, text):
    v = V[who]; body = {'text': f'{TAG[who]} {text}', 'model_id': 'eleven_v4', 'language_code': 'ru', 'voice_settings': {'stability': v['stability'], 'similarity_boost': v['similarity']}}
    # ключ уходит через файл настроек curl, а не аргументом: так его не видно в списке процессов
    with tempfile.NamedTemporaryFile('w', suffix='.conf') as c:
        c.write(f'header = "xi-api-key: {ENV["ELEVENLABS_API_KEY"]}"\nheader = "Content-Type: application/json"\n'); c.flush()
        px = os.environ.get('ELEVEN_PROXY') or ENV.get('ELEVEN_PROXY')
        r = subprocess.run(['curl', '-sS', '-m', '90', *(['--socks5-hostname', px] if px else []), '-K', c.name, '--data-binary', '@-',
          f"https://api.elevenlabs.io/v1/text-to-speech/{v['voice_id']}/with-timestamps?output_format=mp3_44100_128"], input=json.dumps(body).encode(), capture_output=True)
    if r.returncode: sys.exit('curl: ' + r.stderr.decode())
    d = json.loads(r.stdout)
    if 'audio_base64' not in d: sys.exit('ElevenLabs: ' + json.dumps(d, ensure_ascii=False)[:600])
    return base64.b64decode(d['audio_base64']), d.get('alignment')
def main(ep, only):
    S = ROOT.parent / 'scenario/series/pesochnica'
    if ep.startswith('intro'): beats = [dict(speaker='zero', say=s) for s in ('Ваш рабочий день закончен.', 'Мой — только начался.')]
    else: beats = json.load(open(S / f'{ep}.json'))['beats']
    out = ROOT / 'audio/eleven' / ep; out.mkdir(parents=True, exist_ok=True)
    cp = ROOT / 'audio/eleven/cuts.json'
    for i, b in enumerate(beats):
        b['say'] = (b.get('say') or '').replace('«', '').replace('»', '').replace('22:47', 'двадцать два сорок семь')
        if not b.get('say') or (only and i not in only): continue
        f = out / f'vo_{i:02d}.mp3'
        if f.exists() and i not in only: continue
        mp3, al = call(b['speaker'], b['say']); f.write_bytes(mp3)
        dur = float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', str(f)], capture_output=True, text=True).stdout)
        ss = []
        if al:  # начала предложений — по времени первой буквы после точки
            full = ''.join(al['characters']); st = al['character_start_times_seconds']; k = full.find(b['say'])
            if k >= 0: ss = [round(st[k + m.end()], 3) for m in re.finditer(r'[.!?…]\s+', b['say'])]
        cuts = json.load(open(cp)); cuts.setdefault(ep, {})[str(i)] = [f'{ep}/{f.name}', 0.0, round(dur, 3), ss]
        cp.write_text(json.dumps(cuts, ensure_ascii=False, indent=1)); print(i, b['speaker'], round(dur, 2), ss, b['say'], flush=True)
main(sys.argv[1], [int(x) for x in sys.argv[2:]])
