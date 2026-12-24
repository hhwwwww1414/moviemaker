"""Validate complete decoded streams and export diagnostic images."""

import json
import subprocess
import sys
from pathlib import Path

import av
import cv2 as cv
import imageio_ffmpeg
import numpy as np
from measure import flow, root
from skimage.metrics import structural_similarity

sys.path.insert(0, str(root.parent))
from analyze import resize_width, save, sheet

cv.setNumThreads(1)


def landmark(im):
    pts = []
    b, g, r = cv.split(im.astype("f"))
    for x, y in [(176, 288), (389, 340)]:
        ys, xs = np.where(
            ((r - b > 36) & (r - g > 47))[y - 24 : y + 24, x - 24 : x + 24]
        )
        if not len(xs):
            return None
        pts.append([xs.mean() + x - 24, ys.mean() + y - 24])
    return np.array(pts)


def stats(a, b):
    e, f = [cv.Canny(x, 35, 90) > 0 for x in (a, b)]

    def within(e, f):
        return (
            e & (cv.dilate(f.astype("uint8"), np.ones((3, 3), "uint8")) > 0)
        ).sum() / max(1, e.sum())

    hist = [np.histogram(x, 32, (0, 256))[0] / x.size for x in (a, b)]
    masks = [a > 90, b > 90]
    return [
        structural_similarity(a, b),
        0.5 * (within(e, f) + within(f, e)),
        np.logical_and(*masks).sum() / max(1, np.logical_or(*masks).sum()),
        abs(hist[0] - hist[1]).sum() / 2,
    ]


def compare(src, folder):
    out = folder / "visual-sound.mp4"
    refs = av.open(src)
    renders = av.open(str(out))
    assert renders.streams.audio and renders.streams.video[0].width >= 1280
    shots = json.loads((root / "shot_list.json").read_text())
    samples = []
    summary = []
    prev = None
    eyes = []
    for i, (r, v) in enumerate(
        zip(refs.decode(video=0), renders.decode(video=0), strict=True)
    ):
        assert r.pts * r.time_base == v.pts * v.time_base, (i, r.pts, v.pts)
        pair = [resize_width(x.to_ndarray(format="bgr24"), 760) for x in (r, v)]
        if i < 66:
            p, q = map(landmark, pair)
            if p is not None and q is not None:
                eyes.append(np.linalg.norm(p - q, axis=1).mean())
        if i in (24, 96, 180, 228, 324, 444, 564, 578, 597, 687, 700):
            a, b = pair
            samples.append(
                (
                    resize_width(np.hstack(pair), 800),
                    str(i)
                    + "    Reference                                     Reconstruction",
                )
            )
            if i == 24:
                save(
                    folder / "hero.jpg",
                    sheet(
                        [
                            (a, "Reference"),
                            (b, "Reconstruction"),
                            (cv.absdiff(a, b), "Absolute difference"),
                            (cv.addWeighted(a, 0.5, b, 0.5, 0), "Overlay 50/50"),
                        ],
                        2,
                        760,
                        428,
                    ),
                    97,
                )
        grays = [cv.cvtColor(resize_width(x, 256), cv.COLOR_BGR2GRAY) for x in pair]
        row = stats(*grays)
        if prev is None:
            prev = grays
        row.extend([flow(x, y)[0] for x, y in zip(prev, grays)])
        row.extend([float(cv.absdiff(x, y).mean()) for x, y in zip(prev, grays)])
        summary.append(row)
        prev = grays
    assert len(summary) == 725
    save(folder / "keyframes.jpg", sheet(samples, 2, 800, 226), 94)
    m = np.array(summary)
    report = dict(
        count=len(m),
        pts_match=True,
        eye_error_px=float(np.mean(eyes)),
        eye_frames=len(eyes),
        columns="SSIM edge_proximity bright_IoU histogram_TV source_flow render_flow source_MAD render_MAD",
        averages=m.mean(0).round(5).tolist(),
        flow_MAE=float(abs(m[:, 4] - m[:, 5]).mean()),
        motion_correlation=float(np.corrcoef(m[:, 4], m[:, 5])[0, 1]),
        per_shot={
            s["id"]: m[slice(*s["range"])].mean(0).round(4).tolist() for s in shots
        },
    )
    print(
        report["averages"],
        report["eye_error_px"],
        report["motion_correlation"],
        flush=True,
    )
    (folder / "metrics.json").write_text(json.dumps(report, indent=2))
    side_by_side(src, folder)


def side_by_side(src, folder):
    """Preserve variable PTS while signalling nominal 30fps in the encoder."""
    silent = folder / "pair-silent.mp4"
    with (
        av.open(str(src)) as left,
        av.open(str(folder / "visual.mp4")) as right,
        av.open(str(silent), "w", options={"video_track_timescale": "90000"}) as out,
    ):
        video = out.add_stream("libx264", rate=30)
        video.width = 1920
        video.height = 540
        video.pix_fmt = "yuv420p"
        video.codec_context.time_base = left.streams.video[0].time_base
        video.options = {"crf": "17", "preset": "veryfast", "bf": "0"}
        for ref, art in zip(left.decode(video=0), right.decode(video=0), strict=True):
            pair = np.hstack(
                [
                    pic.to_ndarray(format="bgr24", width=960, height=540)
                    for pic in (ref, art)
                ]
            )
            frame = av.VideoFrame.from_ndarray(pair, format="bgr24")
            frame.pts = ref.pts
            frame.time_base = ref.time_base
            for packet in video.encode(frame):
                out.mux(packet)
        for packet in video.encode():
            out.mux(packet)
    subprocess.run(
        [
            imageio_ffmpeg.get_ffmpeg_exe(),
            "-y",
            "-loglevel",
            "error",
            "-i",
            str(silent),
            "-i",
            str(src),
            "-map",
            "0:v:0",
            "-map",
            "1:a:0",
            "-c",
            "copy",
            "-movflags",
            "+faststart",
            str(folder / "comparison.mp4"),
        ],
        check=True,
    )
    silent.unlink()


if __name__ == "__main__":
    compare(sys.argv[1], Path(sys.argv[2]))
