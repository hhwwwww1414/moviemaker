"""Камера референса: подобие каждого кадра относительно ключевого кадра плана (ORB + RANSAC).
Измерение, не трассировка: на выходе только dx, dy, масштаб, поворот и число опорных точек.
  python anime-film/tools/track_camera.py refs/<video>.mp4
"""
import json, sys, pathlib
from concurrent.futures import ProcessPoolExecutor
import cv2, numpy as np

ROOT = pathlib.Path(__file__).resolve().parents[1]
KEYS = dict(brow=12, profile=100, iris=180, arch=222, crimson=250, grin=264, standoff=280, grimace=290,
            rush=295, pupil=301, blades=310, laugh=325, eruption=340, smirk=354, wings=370, stare=384,
            shadow=400, teeth=414, crouch=430, roar=446, recoil=460, ring=476, vision=492, alarm=508,
            resolve=521, grasp=536, hilt=552, slash=570, clash=580, guard=598, ice=612, reach=628,
            rift=642, burst=656, pivot=672, brace=686, sweep=702, abyss=718, black=723)


def track(job):
    name, key, a, frames = job
    cv2.setNumThreads(1); cv2.setRNGSeed(7)
    orb = cv2.ORB_create(1500, fastThreshold=5)
    kp, d = orb.detectAndCompute(frames[key - a], None)
    out = []
    for i, g in enumerate(frames):
        k, e = orb.detectAndCompute(g, None)
        row = None
        if e is not None and d is not None and len(k) > 12:
            m = cv2.BFMatcher(cv2.NORM_HAMMING, crossCheck=True).match(d, e)
            if len(m) > 10:
                p = np.float32([kp[x.queryIdx].pt for x in m]); q = np.float32([k[x.trainIdx].pt for x in m])
                M, inl = cv2.estimateAffinePartial2D(p, q, ransacReprojThreshold=4)
                n = 0 if inl is None else int(inl.sum())
                if M is not None and n >= 12:
                    c = M @ np.float32([640, 360, 1])
                    row = [a + i, round(float(c[0] - 640)), round(float(c[1] - 360)),
                           round(float(np.hypot(M[0, 0], M[1, 0])), 3),
                           round(float(np.degrees(np.arctan2(M[1, 0], M[0, 0]))), 1), n]
        out.append(row or [a + i, None, None, None, None, 0])
    return name, key, out


def main(src):
    cap = cv2.VideoCapture(src); F = []
    while True:
        ok, f = cap.read()
        if not ok: break
        g = cv2.cvtColor(f, cv2.COLOR_BGR2GRAY)
        g[600:675, 430:860] = 0  # подпись монтажёра неподвижна и сбивает оценку
        F.append(g)
    shots = json.loads((ROOT.parent / 'analysis/frames/anime/shot_list.json').read_text('utf8'))
    jobs = [(s['id'], KEYS[s['id']], s['range'][0], F[s['range'][0]:s['range'][1]]) for s in shots]
    with ProcessPoolExecutor(10) as ex: res = list(ex.map(track, jobs))
    doc = dict(fields='frame dx dy scale rotation_deg inliers (null = смаз, оценка ненадёжна)', size=[1280, 720],
               shots=[dict(id=n, key_pose=k, camera=c) for n, k, c in res])
    (ROOT / 'analysis/keyframes.json').write_text(json.dumps(doc, ensure_ascii=False), encoding='utf8')
    for n, k, c in res:
        print(n, k, ' '.join(f'{r[0]}:{r[1]},{r[2]},{r[3]},{r[4]}' for r in c[::max(1, len(c) // 14)] if r[1] is not None))


if __name__ == '__main__': main(sys.argv[1])
