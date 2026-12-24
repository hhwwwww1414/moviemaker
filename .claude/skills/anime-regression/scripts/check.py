"""Exercise every shot, random seeking, cache decoding and effect isolation."""

import sys
import tempfile
from pathlib import Path

sys.path.insert(
    0, str(Path(__file__).resolve().parents[4] / "design-system/atlas/anime")
)
import numpy as np
from render import clock, compose, cv, frame, shots


def check():
    ids = [f for s in shots for f in range(*s["range"])]
    assert ids == list(range(len(clock["frames"])))
    assert all(a[0] < b[0] for a, b in zip(clock["frames"], clock["frames"][1:]))
    starts = [s["range"][0] for s in shots]
    initial = [compose(f, 320) for f in starts]
    for i, f in reversed(list(enumerate(starts))):
        assert np.array_equal(initial[i], compose(f, 320)), f
    for f in (24, 96, 180, 324, 564, 700):
        assert compose(f, 640, False, False).shape == (360, 640, 3)
    with tempfile.TemporaryDirectory() as tmp:
        params = (24, 640, True, True, Path(tmp))
        path = frame(params)
        stamp = path.stat().st_mtime_ns
        assert np.array_equal(cv.imread(str(frame(params))), compose(24, 640))
        assert stamp == path.stat().st_mtime_ns
    print(len(starts), "shots OK, seek and cache OK")


if __name__ == "__main__":
    check()
