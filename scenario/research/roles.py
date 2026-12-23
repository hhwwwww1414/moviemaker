"""Ручная разметка функций реплик в шести референсах + метрики. Запуск: python3 scenario/research/roles.py"""
import json, re, statistics as st
from pathlib import Path
V=json.loads(Path('analysis/speech/verified.json').read_text())
# HOOK крюк · PROMISE обещание выгоды · FRICTION снятие барьера (бесплатно/без ключей)
# PROOF авторитет/цифра · ITEM пункт списка (называние) · EXPLAIN что делает пункт · EXAMPLE конкретика
# TURN «но главное» · RECAP сведение · CTA призыв
R={
'01':'HOOK PROMISE FRICTION ITEM EXPLAIN EXPLAIN FRICTION ITEM EXPLAIN PROOF FRICTION ITEM EXPLAIN EXPLAIN RECAP CTA',
'02':'HOOK PROMISE FRICTION PROOF PROOF PROOF ITEM EXPLAIN EXPLAIN EXAMPLE EXAMPLE EXAMPLE EXPLAIN CTA',
'03':'HOOK PROMISE ITEM ITEM ITEM ITEM TURN EXPLAIN ITEM ITEM RECAP ITEM PROOF FRICTION CTA',
'04':'HOOK PROMISE ITEM EXPLAIN EXPLAIN ITEM EXPLAIN EXPLAIN EXPLAIN ITEM EXPLAIN EXAMPLE TURN CTA',
'05':'HOOK ITEM PROOF ITEM EXPLAIN PROOF PROOF ITEM EXPLAIN CTA CTA',
'06':'HOOK EXPLAIN EXPLAIN EXPLAIN EXPLAIN CTA',
}
rows=[];summary={}
for k,v in V.items():
    seg=v['segments'];roles=R[k].split();assert len(roles)==len(seg),(k,len(roles),len(seg))
    end=seg[-1]['end_s']
    for s,r in zip(seg,roles):
        w=len(re.findall(r"[\w\-,.]+",s['text']))
        rows.append(dict(v=k,role=r,t0=s['start_s'],t1=s['end_s'],words=w,text=s['text']))
    first=lambda r:next((s['start_s'] for s,x in zip(seg,roles) if x==r),None)
    summary[k]=dict(title=v['title'],dur=round(end,2),hook_words=rows[-len(seg)]['words'],
        hook_s=seg[0]['end_s'],first_item_s=first('ITEM'),first_item_pct=round(100*(first('ITEM') or 0)/end),
        cta_s=first('CTA'),cta_pct=round(100*first('CTA')/end),items=roles.count('ITEM'),
        numbers=len(re.findall(r'\d',' '.join(s['text'] for s in seg))) and len(re.findall(r'\d[\d ,.]*',' '.join(s['text'] for s in seg))),
        you=len(re.findall(r'\b(ты|тебе|твой|твои|твоих|твоего|твоё|твоя|даёшь|хочешь|пиши|напиши|сохрани|отправь|вставляешь|располагай|ставь|начинай)\b',' '.join(s['text'] for s in seg).lower())),
        max_words_line=max(r['words'] for r in rows[-len(seg):]),
        median_words_line=st.median(r['words'] for r in rows[-len(seg):]))
Path('scenario/research/roles.json').write_text(json.dumps(dict(summary=summary,lines=rows),ensure_ascii=False,indent=1))
for k,s in summary.items():print(k,s)
