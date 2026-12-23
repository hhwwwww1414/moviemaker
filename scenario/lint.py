#!/usr/bin/env python3
"""Проверка сценария по правилам RULES.md. Только стандартная библиотека.

    python3 scenario/lint.py scenario/examples/explainer-nomer.json
    python3 scenario/lint.py episode.json --bible scenario/examples/series-bible.json

Сценарий — JSON (формат в scenario/schema/script.schema.json).
Время каждой реплики оценивается по темпу озвучки (wpm), если не задано явно.
Код выхода 1, если есть ошибки (ERROR); предупреждения (WARN) не валят проверку.
"""
import json, re, sys
from pathlib import Path

WORD = re.compile(r"[0-9A-Za-zА-Яа-яЁё][0-9A-Za-zА-Яа-яЁё\-.,]*")
BANNED_OPENERS = re.compile(
    r"^(привет|всем привет|здравствуйте|добрый день|сегодня (я )?(расскажу|поговорим)|"
    r"в этом (видео|ролике)|давайте|итак|меня зовут)", re.I)
CTA_WORDS = re.compile(r"\b(пиши|напиши|сохрани|отправь|подпишись|переходи|ссылк|коммент|смотри (вторую|следующую|часть))", re.I)

NUMWORD = re.compile(r"\b(один|одна|два|две|три|четыре|пять|шесть|семь|восемь|девять|десять|сто|тысяч\w*|миллион\w*|первый|второй|третий)\b", re.I)

def words(t): return len(WORD.findall(t))

class Report:
    def __init__(s): s.items = []
    def err(s, rule, msg): s.items.append(("ERROR", rule, msg))
    def warn(s, rule, msg): s.items.append(("WARN", rule, msg))
    def ok(s): return not any(k == "ERROR" for k, *_ in s.items)

def timeline(script):
    """Проставляет t0/t1 каждой реплике по темпу, если их нет."""
    wpm = script.get("wpm", 168)
    gap = script.get("gap_s", 0.14)
    t = 0.0
    for b in script["beats"]:
        n = words(b.get("say", ""))
        dur = b.get("dur_s") or (n * 60 / wpm if n else b.get("hold_s", 1.0))
        b["_t0"], b["_t1"], b["_words"] = round(t, 2), round(t + dur, 2), n
        t += dur + gap
    return round(t - gap, 2)

def lint(script, bible=None):
    r = Report()
    fmt = script.get("format")
    beats = script.get("beats") or []
    if fmt not in ("explainer", "episode"):
        r.err("F0", "format должен быть explainer или episode")
    if not beats:
        r.err("F0", "нет beats"); return r, 0
    total = timeline(script)
    roles = [b.get("role") for b in beats]
    first = beats[0]

    # --- Хук (H) ---
    if roles[0] != "HOOK": r.err("H1", "первая реплика должна иметь role=HOOK")
    if first["_words"] > 14: r.err("H2", f"хук {first['_words']} слов (> 14); в референсах 6–14, медиана 8")
    elif first["_words"] > 10: r.warn("H2", f"хук {first['_words']} слов (> 10); короче — сильнее, медиана референсов 8")
    if first["_t1"] > 4.5: r.err("H3", f"хук заканчивается на {first['_t1']} с (> 4.5 с)")
    if BANNED_OPENERS.search(first.get("say", "").strip()):
        r.err("H4", "хук начинается с приветствия/вступления — в референсах речь с первой секунды по делу")
    if not first.get("visual"): r.err("H5", "у хука нет visual: визуальный хук должен работать вместе с речевым")
    if not first.get("onscreen"): r.warn("H6", "у хука нет onscreen: текстовый хук не задан")
    elif words(first["onscreen"]) > 7: r.warn("H6", f"текст хука на экране {words(first['onscreen'])} слов (> 7)")

    # --- Темп и реплики (T) ---
    lo, hi = (140, 200)
    wpm = script.get("wpm", 168)
    if not lo <= wpm <= hi: r.err("T1", f"wpm={wpm} вне 140–200 (референсы 144–198)")
    for i, b in enumerate(beats):
        if b["_words"] > 18: r.err("T2", f"реплика {i+1}: {b['_words']} слов (> 18) — разбей")
        elif b["_words"] > 14: r.warn("T2", f"реплика {i+1}: {b['_words']} слов (> 14)")
        dur = b["_t1"] - b["_t0"]
        if dur > 4.5 and not b.get("visual_changes"):
            r.warn("T3", f"реплика {i+1} длится {dur:.1f} с без смены изображения (visual_changes) — визуальный бит > 4.5 с")
        if b.get("onscreen") and b.get("say"):
            o=[w.lower() for w in WORD.findall(b["onscreen"])]; v=" ".join(w.lower() for w in WORD.findall(b["say"]))
            run=max((k for k in range(1,len(o)+1) for j in range(len(o)-k+1) if " ".join(o[j:j+k]) in v),default=0)
            if run > 6: r.warn("T5", f"реплика {i+1}: экран дословно повторяет диктора ({run} слов подряд) — показывай ключевое слово или число (Майер, избыточность)")
        if b.get("role") == "ITEM" and dur > 4.0:
            r.warn("S6", f"реплика {i+1}: пункт списка называется {dur:.1f} с (> 4 с; TikTok)")
        if b.get("onscreen") and words(b["onscreen"]) > 7:
            r.warn("T4", f"реплика {i+1}: на экране {words(b['onscreen'])} слов (> 7; в референсах 2–7, медиана 5)")

    # --- Структура (S) ---
    if "PROMISE" not in roles[:3] and fmt == "explainer":
        r.warn("S1", "нет PROMISE в первых трёх репликах: что зритель получит к концу")
    if fmt == "explainer":
        items = [i for i, x in enumerate(roles) if x == "ITEM"]
        n_decl = script.get("items_declared")
        if n_decl and len(items) != n_decl:
            r.err("S2", f"обещано {n_decl} пунктов, в сценарии {len(items)}")
        core = {"ITEM", "EXPLAIN", "EXAMPLE"}
        if script.get("pattern") in ("myth-truth", "problem-mechanism-example", "story"): core |= {"TURN"}
        payload = next((i for i, x in enumerate(roles) if x in core), None)
        if payload is not None and beats[payload]["_t0"] > total * 0.38:
            r.err("S3", f"суть начинается на {beats[payload]['_t0']} с = {100*beats[payload]['_t0']/total:.0f}% ролика (> 38%)")
        elif payload is not None and beats[payload]["_t0"] > total * 0.25:
            r.warn("S3", f"суть начинается на {100*beats[payload]['_t0']/total:.0f}% ролика; в 9 референсах медиана ~18%")
        if "TURN" not in roles and len(beats) > 8:
            r.warn("S7", "нет TURN («А погоди…», «Но главное…»): в 7 из 9 голосовых референсов есть поворотная фраза")
        kw = script.get("keyword")
        if kw:
            n = sum((b.get("say", "") + " " + b.get("onscreen", "")).lower().count(kw.lower()) for b in beats)
            if n < 3: r.warn("S8", f"ключевое слово «{kw}» звучит/видно {n} раз (< 3)")
        if not any(x in ("EXAMPLE", "PROOF") for x in roles):
            r.warn("S4", "нет ни EXAMPLE, ни PROOF: в 5/6 референсов есть конкретная цифра или пример")
        if not any(re.search(r"\d", b.get("say", "") + b.get("onscreen", "")) or NUMWORD.search(b.get("say", "")) for b in beats):
            r.warn("S5", "ни одной цифры: конкретное число — главный носитель доверия в референсах")

    if any(re.search(r"\d", b.get("say", "")) for b in beats) and not script.get("sources") and not script.get("first_person_numbers"):
        r.warn("F1", "в тексте есть цифры, но нет sources (или first_person_numbers=true для личных цифр)")

    # --- Финал (E) ---
    if roles[-1] not in ("CTA", "LOOP", "CLIFF"):
        r.err("E1", "последняя реплика должна быть CTA, LOOP или CLIFF")
    cta = next((b for b, x in zip(beats, roles) if x in ("CTA", "CLIFF")), None)
    if cta:
        pct = cta["_t0"] / total
        if pct < 0.80: r.warn("E2", f"финальный призыв начинается на {pct:.0%} (< 80%; в референсах 84–93%)")
        if cta["_words"] > 14: r.warn("E3", f"призыв {cta['_words']} слов (> 14)")
        if cta.get("role") == "CTA" and not CTA_WORDS.search(cta.get("say", "")):
            r.warn("E4", "в CTA нет одного конкретного действия (написать слово, сохранить, отправить)")
    n_cta = roles.count("CTA")
    if n_cta > 2: r.err("E5", f"{n_cta} призыва: держи один")

    # --- Длительность (D) ---
    lim = {"explainer": (15, 60), "episode": (20, 90)}.get(fmt, (15, 90))
    if not lim[0] <= total <= lim[1]:
        r.err("D1", f"длительность {total} с вне {lim[0]}–{lim[1]} с")
    tgt = script.get("target_s")
    if tgt and abs(total - tgt) > max(3, tgt * 0.1):
        r.warn("D2", f"длительность {total} с, цель {tgt} с")

    # --- Серия (C) ---
    if fmt == "episode":
        lint_episode(script, bible, r)
    return r, total

def lint_episode(ep, bible, r):
    if not bible:
        r.err("C0", "для episode нужна библия сериала: --bible path"); return
    chars = {c["id"]: c for c in bible.get("characters", [])}
    for i, b in enumerate(ep["beats"]):
        who = b.get("speaker")
        if who and who not in chars and who != "narrator" and not who.startswith("guest_"):
            r.err("C1", f"реплика {i+1}: персонаж '{who}' не описан в библии")
    present = {b.get("speaker") for b in ep["beats"]} - {None, "narrator"}
    if len(present) > bible.get("max_speakers_per_episode", 3):
        r.warn("C2", f"говорят {len(present)} персонажей (> {bible.get('max_speakers_per_episode', 3)})")
    if not ep.get("want"): r.err("C3", "не задано want: чего хочет герой в этой серии")
    if not ep.get("obstacle"): r.err("C3", "не задано obstacle: что мешает")
    canon = set(bible.get("canon_facts_ids", [])) | {f["id"] for f in bible.get("canon", [])}
    for f in ep.get("uses_canon", []):
        if f not in canon: r.err("C4", f"факт канона '{f}' отсутствует в библии")
    gags = {g["id"] for g in bible.get("running_gags", [])}
    if gags and not set(ep.get("gags", [])) & gags:
        r.warn("C5", "в серии нет ни одного сквозного гэга из библии")
    for c in chars.values():
        tag = c.get("catchphrase")
        if tag and any(tag.lower() in (b.get("say", "").lower()) for b in ep["beats"]):
            break
    else:
        if any(c.get("catchphrase") for c in chars.values()):
            r.warn("C6", "ни одной коронной фразы персонажей")
    open_threads = [t for t in bible.get("open_threads", []) if t.get("status", "open") == "open"]
    opened = ep.get("opens_threads", [])
    if len(open_threads) + len(opened) - len(ep.get("closes_threads", [])) > bible.get("max_open_threads", 3):
        r.warn("C8", "открытых сюжетных линий больше max_open_threads — закрой одну, прежде чем открывать новую")
    if ep.get("series_mode", bible.get("series_mode")) == "serial" and ep["beats"][-1].get("role") != "CLIFF":
        r.err("C7", "в режиме serial серия заканчивается CLIFF (крючок на следующую)")

def main(argv):
    if not argv or argv[0] in ("-h", "--help"): print(__doc__); return 0
    path = Path(argv[0]); script = json.loads(path.read_text())
    bible = None
    if "--bible" in argv: bible = json.loads(Path(argv[argv.index("--bible") + 1]).read_text())
    r, total = lint(script, bible)
    print(f"{path.name}: {total} с, {len(script['beats'])} реплик, {sum(b['_words'] for b in script['beats'])} слов")
    for b in script["beats"]:
        print(f"  {b['_t0']:5.2f}–{b['_t1']:5.2f}  {b.get('role',''):8} {b['_words']:2}w  {b.get('say','')[:70]}")
    for kind, rule, msg in r.items: print(f"{kind:5} {rule:3} {msg}")
    print("OK" if r.ok() else "FAIL")
    return 0 if r.ok() else 1

if __name__ == "__main__": sys.exit(main(sys.argv[1:]))
