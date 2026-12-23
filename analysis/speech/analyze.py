"""Generate audio and timing reports. Optional second pass with a local faster-whisper model."""
import argparse
from dataclasses import asdict
import hashlib
import json
import os
from pathlib import Path
import re
import statistics
import subprocess
import wave

BASE = Path(__file__).resolve().parent
LEARN = BASE.parents[1] / "learn"
SOURCES = sorted(LEARN.glob("*.mp4"))
SPEECH = json.loads((BASE / "verified.json").read_text())


def timestamp(seconds):
    millis = round(seconds * 1000)
    minutes, millis = divmod(millis, 60_000)
    seconds, millis = divmod(millis, 1000)
    return f"{minutes//60:02d}:{minutes%60:02d}:{seconds:02d},{millis:03d}"


def extract(src, code):
    wav = BASE / f"{code}.wav"
    temp = BASE / f"{code}.tmp.wav"
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", src, "-map", "0:a:0", "-ar", "16000",
                    "-ac", "1", "-c:a", "pcm_s16le", temp], check=True)
    with wave.open(str(temp)) as stream:
        samples = stream.readframes(stream.getnframes())
        duration = stream.getnframes() / stream.getframerate()
    if hashlib.sha256(samples).hexdigest() != SPEECH[code]["pcm_sha256"]:
        temp.unlink()
        raise ValueError(f"{src.name}: different PCM stream, verify before using old captions")
    temp.replace(wav)
    return wav, duration


def recognize(model, wav):
    import numpy as np
    with wave.open(str(wav)) as stream:
        samples = np.frombuffer(stream.readframes(stream.getnframes()), dtype="<i2")
    segments, _ = model.transcribe(samples.astype(np.float32) / 32768, language="ru", beam_size=3,
                                    temperature=0, word_timestamps=True,
                                    condition_on_previous_text=False)
    result = []
    for seg in segments:
        result.append(dict(start_s=seg.start, end_s=seg.end, text=seg.text.strip(),
                           words=[asdict(w) for w in seg.words]))
    wav.with_suffix(".asr.json").write_text(json.dumps(result, ensure_ascii=False, indent=2) + "\n")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--model", type=Path, help="Local directory with a faster-whisper model")
    args = parser.parse_args()
    model = None
    if args.model:
        os.environ["HF_HUB_OFFLINE"] = "1"
        from faster_whisper import WhisperModel
        model = WhisperModel(str(args.model.expanduser().resolve(strict=True)), local_files_only=True,
                             device="cpu", compute_type="int8", cpu_threads=4)
    if [v.name for v in SOURCES] != [entry["source"] for entry in SPEECH.values()]:
        raise ValueError("Check file order and inventory in verified.json")
    report = ["# Речь в шести роликах", "", "Время отсчитано от начала каждой дорожки. Имена уточнены по титрам. Утверждения и числа авторов переданы как речь.", ""]
    metrics = {}
    for code, src in zip(SPEECH, SOURCES):
        wav, seconds = extract(src, code)
        if model:
            recognize(model, wav)
        entry = SPEECH[code]
        cues = entry["segments"]
        srt = []
        report += [f'## {code} · {entry["title"]}', "", f'[{src.stem[:8]}](../../learn/{src.name}) · [Звук]({code}.wav) · [Субтитры]({code}.srt)', "", "| Интервал, с | Речь |", "|---|---|"]
        prev = 0
        for num, cue in enumerate(cues, 1):
            start, end, text = cue["start_s"], cue["end_s"], cue["text"]
            if not prev <= start < end <= seconds:
                raise ValueError(f"Invalid timestamps for {code} segment {num}")
            prev = end
            srt.append(f"{num}\n{timestamp(start)} --> {timestamp(end)}\n{text}\n")
            report.append(f"| {start:.2f}–{end:.2f} | {text} |")
        report.append("")
        wav.with_suffix(".srt").write_text("\n".join(srt) + "\n")
        text = " ".join(c["text"] for c in cues)
        wav.with_suffix(".txt").write_text(text + "\n")
        words = re.findall(r"\w+(?:[-,]\w+)*", text)
        lengths = [c["end_s"] - c["start_s"] for c in cues]
        metrics[code] = {"audio_s": round(seconds, 3), "word_count": len(words),
                         "wpm": round(60 * len(words) / seconds, 1), "cue_count": len(cues),
                         "median_cue_s": round(statistics.median(lengths), 2),
                         "opening_s": cues[0]["end_s"], "ending_s": cues[-1]["start_s"],
                         "tail_s": round(seconds - prev, 3)}
        print(code, metrics[code], flush=True)
    (BASE / "TRANSCRIPTS.md").write_text("\n".join(report))
    (BASE / "timing.json").write_text(json.dumps(metrics, ensure_ascii=False, indent=2) + "\n")


if __name__ == "__main__":
    main()
