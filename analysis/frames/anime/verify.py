"""Cross-check stream integrity, AAC packets and annotated profile silhouettes."""

import av
import cv2 as cv
import numpy as np
from pathlib import Path
import sys, hashlib, json

# Independently marked profile boundaries on 760 px frame 96, including the neck.
profile_ref = [
    (327, 0),
    (300, 49),
    (297, 79),
    (303, 105),
    (327, 141),
    (319, 155),
    (296, 168),
    (271, 169),
    (270, 192),
    (275, 209),
    (262, 241),
    (271, 250),
    (270, 280),
    (274, 323),
    (282, 344),
    (298, 357),
    (338, 368),
    (391, 373),
    (402, 428),
    (546, 428),
    (540, 342),
    (603, 382),
    (646, 392),
    (618, 333),
    (661, 372),
    (717, 397),
    (679, 289),
    (760, 301),
    (760, 0),
]
profile_render = [
    (320, 0),
    (300, 48),
    (296, 78),
    (303, 105),
    (326, 146),
    (316, 160),
    (291, 170),
    (271, 170),
    (270, 192),
    (275, 209),
    (261, 245),
    (271, 253),
    (272, 293),
    (273, 326),
    (284, 347),
    (296, 359),
    (341, 371),
    (383, 374),
    (394, 428),
    (562, 428),
    (563, 362),
    (648, 394),
    (625, 338),
    (663, 373),
    (717, 401),
    (677, 291),
    (760, 302),
    (760, 0),
]


def silhouette(poly):
    a = np.zeros((428, 760), np.uint8)
    cv.fillPoly(a, [np.array(poly, dtype=np.int32)], 1)
    return a


def audio(path):
    h = hashlib.sha256()
    with av.open(str(path)) as clip:
        for packet in clip.demux(audio=0):
            h.update(bytes(packet))
    return h.hexdigest()


def audit(src, out):
    info = {}
    expected = json.loads(Path(__file__).with_name("timeline.json").read_text())
    for name, p in [
        ("source", src),
        ("render", out / "visual-sound.mp4"),
        ("comparison", out / "comparison.mp4"),
    ]:
        with av.open(str(p)) as clip:
            v = clip.streams.video[0]
            pts = [f.pts * f.time_base * 90000 for f in clip.decode(video=0)]
            assert pts == [r[0] for r in expected["frames"]], name
            info[name] = dict(
                width=v.width,
                height=v.height,
                frames=len(pts),
                duration_us=clip.duration,
                nominal=str(v.base_rate),
                average=str(v.average_rate),
                audio_payload=audio(p),
            )
    assert len({row["duration_us"] for row in info.values()}) == 1
    assert len({row["audio_payload"] for row in info.values()}) == 1
    a, b = map(silhouette, [profile_ref, profile_render])
    info["manual_profile_IoU_frame96"] = float((a & b).sum() / (a | b).sum())
    print(info)
    (out / "streams.json").write_text(json.dumps(info, indent=2))


if __name__ == "__main__":
    audit(Path(sys.argv[1]), Path(sys.argv[2]))
