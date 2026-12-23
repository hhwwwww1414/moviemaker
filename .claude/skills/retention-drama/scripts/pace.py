"""Оценка темпа сценария:  python3 pace.py ep-01.json …   (2.75 слова/с голоса, пауза gap_s)"""
import json, sys
for f in sys.argv[1:]:
    e = json.load(open(f)); t = 0; w = 0; pics = 0; bad = []
    for i, b in enumerate(e['beats']):
        n = len([x for x in b.get('say', '').split() if x.strip('—-')]); d = n / 2.75 + .15 if n else b.get('hold_s', 0)
        v = b.get('visual_changes', 1); full = d + e['gap_s'] + b.get('hold_after_s', 0)
        if full / v > 2.5: bad.append(f'кадр {full / v:.1f} с в реплике {i}')
        if n > 10: bad.append(f'{n} слов в реплике {i}')
        t += full; w += n; pics += v
    print(f"{e['episode']}. {e['title']}: {t:.0f} с, {w / t * 60:.0f} слов/мин, кадр {t / pics:.1f} с", '| ' + '; '.join(bad) if bad else '| OK')
