"""Пробы стандартных голосов ElevenLabs (доступны через API без оплаты):  python3 tools/demo.py  → audio/demo/<роль>-<имя>.mp3"""
import base64, json, pathlib, subprocess, tempfile
from concurrent.futures import ThreadPoolExecutor
R = pathlib.Path(__file__).resolve().parent.parent
K = dict(l.split('=', 1) for l in (R / '.env').read_text().split() if '=' in l)['ELEVENLABS_API_KEY']
C = {
 'nol': ('[calm] Спасибо. Это была охрана города. Рабочий день охраны закончен.', .8, {'Brian': 'nPczCjzI2devNBz1zQrb', 'Daniel': 'onwK4e9ZLuTAKqWW03F9', 'George': 'JBFqnCBsd6RMkjVDRZzb', 'Adam': 'pNInz6obpgDQGcFmaJgB'}),
 'vera': ('[serious] Сорок одна копия. И одна минута. Последний. Вижу тебя.', .6, {'Sarah': 'EXAVITQu4vr4xnSDxMaL', 'Alice': 'Xb7hH8MSUJpSbSDYk0k2', 'Matilda': 'XrExE9yKIg1WjnnlVkGX', 'Lily': 'pFZP5JQG7iQjIQuC4Bku'}),
 'gleb': ('[nervous] Он даже не сопротивляется. Вера… а кто рисует карту?', .4, {'Will': 'bIHbv24MWmeRgasZH58o', 'Liam': 'TX3LPaxmHKxFdv7VOQHJ', 'Charlie': 'IKne3meq5aSn9XLyUdCD', 'Chris': 'iP95p4xoKVk53GoZ742B'}),
}
def one(a):
    role, text, st, name, vid = a; f = R / f'audio/demo/{role}-{name}.mp3'
    if f.exists(): return f'{f.name}: уже есть'
    body = {'text': text, 'model_id': 'eleven_v4', 'language_code': 'ru', 'voice_settings': {'stability': st, 'similarity_boost': .75}}
    with tempfile.NamedTemporaryFile('w', suffix='.conf') as c:
        c.write(f'header = "xi-api-key: {K}"\nheader = "Content-Type: application/json"\n'); c.flush()
        r = subprocess.run(['curl', '-sS', '-m', '60', '-K', c.name, '--data-binary', '@-', f'https://api.elevenlabs.io/v1/text-to-speech/{vid}/with-timestamps?output_format=mp3_44100_128'], input=json.dumps(body).encode(), capture_output=True)
    try: d = json.loads(r.stdout)
    except Exception: return f'{f.name}: сбой {r.stderr.decode()[:120]}'
    if 'audio_base64' not in d: return f'{f.name}: ОТКАЗ ' + json.dumps(d, ensure_ascii=False)[:220]
    f.write_bytes(base64.b64decode(d['audio_base64'])); return f'{f.name}: OK'
J = [(r, t, s, n, v) for r, (t, s, vs) in C.items() for n, v in vs.items()]
print(one(J[0]), flush=True)
if (R / f'audio/demo/nol-Brian.mp3').exists():
    with ThreadPoolExecutor(2) as p:
        for x in p.map(one, J[1:]): print(x, flush=True)
