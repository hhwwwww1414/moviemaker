"""Decode every displayed frame. Run from any working directory. Needs ffprobe."""
import csv
import json
from pathlib import Path
import subprocess
from statistics import median

import cv2 as cv
import numpy as np


ROOT = Path(__file__).resolve().parent
SOURCES = ROOT.parents[1] / "learn"


def write_csv(path, headers, rows):
    with path.open('w', encoding='utf-8', newline='') as target:
        writer = csv.writer(target)
        writer.writerow(headers.split())
        writer.writerows(rows)


def save(path, image, quality=90):
    if not cv.imwrite(str(path), image, [cv.IMWRITE_JPEG_QUALITY, quality]):
        raise IOError(path)


def sheet(samples, columns, width, height):
    rows = (len(samples) + columns - 1) // columns
    canvas = np.full((rows * (height + 24), columns * (width + 4), 3), 24, np.uint8)
    for i, (frame, label) in enumerate(samples):
        x, y = (i % columns) * (width + 4), (i // columns) * (height + 24)
        dy = (height - frame.shape[0]) // 2
        canvas[y+dy:y+dy+frame.shape[0],x:x+frame.shape[1]] = frame
        cv.putText(canvas, label, (x + 3, y + height + 15), cv.FONT_HERSHEY_SIMPLEX,
                   .39, (187, 230, 240), 1, cv.LINE_AA)
    return canvas


def resize_width(frame, width):
    return cv.resize(frame, (width, round(width * frame.shape[0] / frame.shape[1])),
                     interpolation=cv.INTER_AREA)


def probe(path):
    data = subprocess.check_output([
        'ffprobe', '-v', 'error', '-select_streams', 'v:0',
        '-show_entries', 'stream=width,height,duration,nb_frames:frame=best_effort_timestamp_time,key_frame',
        '-of', 'json', str(path)])
    return json.loads(data)


def analyze(path, ix):
    clip = str(ix).zfill(2)
    folder = ROOT / clip
    (folder / 'atlas').mkdir(exist_ok=True, parents=True)
    metadata = probe(path)
    stream, stamps = metadata['streams'][0], metadata['frames']
    video = cv.VideoCapture(str(path))
    fps = video.get(cv.CAP_PROP_FPS)
    width, height = stream['width'], stream['height']
    thumb = 126
    thumb_h = round(height * thumb / width)
    prev, rows, seconds, examples, atlas, preview = None, [], [], [], [], []
    w = round(width * 256 / height)
    for i, stamp in enumerate(stamps):
        ok, frame = video.read()
        if not ok:
            raise RuntimeError(f'Cannot decode {clip} #{i}')
        t = float(stamp['best_effort_timestamp_time'])
        assert abs(i / fps - t) < .00001, 'Expected constant frame rate'
        rgb = cv.resize(frame, (w, 256), interpolation=cv.INTER_AREA)
        y = cv.cvtColor(rgb, cv.COLOR_BGR2GRAY)
        s = cv.cvtColor(rgb, cv.COLOR_BGR2HSV)[:, :, 1]
        delta = cv.absdiff(rgb, prev if prev is not None else rgb)
        changed = (delta.max(axis=2) > 24)
        zones = [a.mean() * 100 for a in np.array_split(changed, 3, axis=0)]
        rows.append([i, t, stamp['key_frame'], round(y.mean(), 2), round(y.std(), 2),
                     round(s.mean()/2.55, 2), round(delta.mean()/2.55, 4),
                     round(changed.mean()*100, 3), *[round(a, 3) for a in zones]])
        prev = rgb
        caption = f'#{i}  {t:.2f}s'
        if i % round(fps) == 0:
            seconds.append((resize_width(frame, 162), caption))
        if i in [round(t0 * fps) for t0 in PICKS[clip]]:
            examples.append((resize_width(frame, 270), f'{clip}    #{i}    {t:.3f}s'))
        if clip == "01" and i in (493, 600):
            save(folder / f'{i}.jpg', frame, 97)
        atlas.append((resize_width(frame, thumb), caption))
        if len(atlas) == 100 or i == len(stamps) - 1:
            save(folder / 'atlas' / f'{i//100:03}.jpg', sheet(atlas, 10, thumb, thumb_h), 83)
            atlas = []
    assert not video.grab(), "Frame stream longer than PTS list"
    video.release()
    metrics = ('frame pts_s keyframe luma_mean luma_sd saturation_pct mean_abs_delta_pct '
               'changed_pct changed_top_pct changed_middle_pct changed_bottom_pct')
    write_csv(folder / 'frames.csv', metrics, rows)
    # Isolate locally strong changes. These are candidates, not editing cuts.
    peaks = []
    for row in sorted(rows[1:], key=lambda f: -f[6]):
        if row[6] < 0.3:
            break
        if all(abs(row[0] - p[0]) >= fps*.4 for p in peaks):
            peaks.append(row)
    write_csv(folder / 'peaks.csv', metrics, sorted(peaks))
    save(folder / 'seconds.jpg', sheet(seconds, 7, 162, seconds[0][0].shape[0]))
    save(folder / 'examples.jpg', sheet(examples, 4, 270, examples[0][0].shape[0]), 94)
    preview = [(resize_width(f, 150), c) for f,c in examples[1:7]]
    return dict(id=clip, source=path.name, fps=fps, width=width, height=height,
                frames=len(rows), packets=int(stream['nb_frames']), duration=float(stream['duration']),
                last_pts=rows[-1][1], tile=[thumb,thumb_h], median_change=median(r[7] for r in rows[1:]),
                p90_change=round(float(np.percentile([r[7] for r in rows[1:]],90)),3),
                median_delta=median(r[6] for r in rows[1:]), peaks=len(peaks)), preview


PICKS = {
    '01': [1, 8, 10, 493/30, 20, 21, 24.6, 33],
    '02': [1, 8, 10, 13, 22, 27, 34, 39],
    '03': [1, 6, 10, 15, 22, 28, 30, 37],
    '04': [1, 5, 9, 15, 22, 27, 34, 37],
    '05': [1, 5, 9, 12, 15, 18, 21, 25],
    '06': [1, 4, 6, 7.5, 10, 12.5, 14, 16],
}


if __name__ == '__main__':
    data, overview = [], []
    for ix, path in enumerate(sorted(SOURCES.glob('*.mp4')), 1):
        info, preview = analyze(path, ix)
        data.append(info)
        overview.extend(preview)
        print(info, flush=True)
    save(ROOT / 'overview.jpg', sheet(overview, 6, 150, 267))
    (ROOT / 'index.json').write_text(json.dumps(data, ensure_ascii=False, indent=2))
