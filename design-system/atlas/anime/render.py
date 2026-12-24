"""Generate, cache and mux a range of drawings. Frame endpoints are exclusive."""

import argparse
import hashlib
import subprocess
from concurrent.futures import ProcessPoolExecutor
from fractions import Fraction

import av
import imageio_ffmpeg
from scenes import Path, compose, cv, data, json, shots

cv.setNumThreads(1)
clock = json.loads((data / "timeline.json").read_text())
tb = Fraction(clock["time_base"])


def frame(task):
    f, w, cam, post, folder = task
    target = folder / f"{f:04}.png"
    if not target.exists():
        a = compose(f, w, cam, post)
        temp = target.with_suffix(".partial.png")
        if not cv.imwrite(str(temp), a, [cv.IMWRITE_PNG_COMPRESSION, 1]):
            raise IOError(temp)
        temp.replace(target)
    return target


def encode(paths, out, first, w):
    with av.open(str(out), "w", options={"video_track_timescale": "90000"}) as file:
        video = file.add_stream("libx264", rate=30)
        video.width = w
        video.height = w * 9 // 16
        video.pix_fmt = "yuv420p"
        video.codec_context.time_base = tb
        video.options = {"crf": "16", "preset": "veryfast", "bf": "0"}
        for i, path in enumerate(paths, first):
            if i % 50 == 0:
                print("frame", i, flush=True)
            pic = av.VideoFrame.from_ndarray(cv.imread(str(path)), format="bgr24")
            pic.pts = clock["frames"][i][0] - clock["frames"][first][0]
            pic.time_base = tb
            for packet in video.encode(pic):
                file.mux(packet)
        for packet in video.encode():
            file.mux(packet)


def main():
    p = argparse.ArgumentParser()
    p.add_argument("--width", type=int, default=1920)
    p.add_argument("--out", type=Path, default=Path("tmp/anime"))
    p.add_argument("--audio", type=Path)
    p.add_argument("--jobs", type=int, default=5)
    p.add_argument("--no-camera", action="store_true")
    p.add_argument("--no-post", action="store_true")
    g = p.add_mutually_exclusive_group()
    g.add_argument("--shot", choices=[s["id"] for s in shots])
    g.add_argument("--frames", type=int, nargs=2, default=(0, len(clock["frames"])))
    g.add_argument("--still", type=int)
    args = p.parse_args()
    w = args.width
    out = args.out
    if w % 32:
        p.error("width must be divisible by 32")
    first, end = args.frames
    if args.shot:
        first, end = next(s["range"] for s in shots if s["id"] == args.shot)
    if args.still is not None:
        first, end = args.still, args.still + 1
    if not 0 <= first < end <= len(clock["frames"]):
        p.error("invalid range")
    flags = (w, not args.no_camera, not args.no_post)
    key = hashlib.sha256(str(flags).encode())
    for file in sorted(Path(__file__).parent.glob("*.py")) + [
        data / "shot_list.json",
        data / "effects.json",
        Path(__file__).parent.parent / "graphic.py",
    ]:
        key.update(file.read_bytes())
    folder = out / key.hexdigest()[:14]
    folder.mkdir(exist_ok=True, parents=True)
    tasks = [(i, *flags, folder) for i in range(first, end)]
    if args.still is not None:
        print(frame(tasks[0]))
        return
    stem = (
        "visual"
        if (first, end) == (0, len(clock["frames"]))
        else f"frames-{first}-{end}"
    )
    silent = out / (stem + ".mp4")
    with ProcessPoolExecutor(args.jobs) as pool:
        encode(pool.map(frame, tasks), silent, first, w)
    if args.audio:
        ff = imageio_ffmpeg.get_ffmpeg_exe()
        audio = (
            ["-i", str(args.audio), "-c", "copy"]
            if stem == "visual"
            else [
                "-ss",
                str(float(clock["frames"][first][0] * tb)),
                "-i",
                str(args.audio),
                "-c:v",
                "copy",
                "-c:a",
                "aac",
                "-shortest",
            ]
        )
        subprocess.run(
            [
                ff,
                "-v",
                "error",
                "-y",
                "-i",
                str(silent),
                *audio,
                "-map",
                "0:v:0",
                "-map",
                "1:a:0",
                "-movflags",
                "+faststart",
                str(out / (stem + "-sound.mp4")),
            ],
            check=True,
        )


if __name__ == "__main__":
    main()
