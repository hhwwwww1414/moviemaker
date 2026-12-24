"""python -m unittest discover -s tests   (из anime-film; референс не нужен)"""
import hashlib, json, pathlib, subprocess, sys, tempfile, unittest
from concurrent.futures import ProcessPoolExecutor
import numpy as np
ROOT = pathlib.Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from sakuga import timeline as T, render as R, pen, post, rig, heroes, vista

T.load()
MID = [(s.a + s.b) // 2 for s in T.SHOTS.values()]


def digest(f): return hashlib.sha1(R.frame(f, .5).tobytes()).hexdigest()


class Timeline(unittest.TestCase):
    def test_every_frame_has_exactly_one_shot(self):
        n = [sum(s.a <= f < s.b for s in T.SHOTS.values()) for f in range(T.FRAMES)]
        self.assertEqual(set(n), {1})

    def test_camera_keys_belong_to_shot(self):
        for s in T.SHOTS.values():
            for k in s.cam: self.assertTrue(s.a - 1 <= k <= s.b, (s.id, k))


class Render(unittest.TestCase):
    def test_reproducible_across_processes(self):
        """Каждый план: два независимых набора процессов дают побитно одинаковые кадры, и кадры не пустые."""
        with ProcessPoolExecutor(6) as a, ProcessPoolExecutor(6) as b:
            x, y = a.map(digest, MID), b.map(digest, MID[::-1])
            x, y = list(x), list(y)[::-1]
        self.assertEqual(x, y); self.assertEqual(len(set(x)), len(MID))

    def test_character_is_redrawn_not_only_moved(self):
        """Без камеры и эффектов рисунок внутри планов всё равно меняется."""
        for a, b in ((12, 40), (320, 326), (440, 446), (498, 508), (683, 691)):
            u, v = (R.frame(f, .5, cam=False, post=False, fx=False).astype(int) for f in (a, b))
            self.assertGreater((np.abs(u - v).max(2) > 24).mean(), .003, (a, b))

    def test_layers_switch_off(self):
        full = R.frame(580, .5)
        for k in ('cam', 'post', 'fx'):
            f = 577 if k == 'cam' else 580
            self.assertFalse(np.array_equal(R.frame(f, .5), R.frame(f, .5, **{k: False})), k)
        self.assertEqual(full.shape, (360, 640, 3))

    def test_no_reference_in_renderer(self):
        """Рендер не открывает ни видео, ни изображений: только собственный кэш в render.py."""
        for q in (ROOT / 'sakuga').rglob('*.py'):
            t = q.read_text('utf8')
            self.assertNotIn('VideoCapture', t, q)
            if q.name != 'render.py': self.assertNotIn('imread', t, q)
        self.assertEqual([q.name for q in (ROOT / 'sakuga').rglob('*') if q.suffix in ('.png', '.jpg', '.mp4', '.webp')], [])

    def test_resume_and_pts(self):
        """Прерванный рендер продолжается: удалённый кадр пересчитывается, остальные не трогаются."""
        import av
        old = R.OUT
        with tempfile.TemporaryDirectory() as d:
            R.OUT = pathlib.Path(d)
            try:
                p = R.render(range(4), scale=.5); t = {f: q.stat().st_mtime_ns for f, q in p.items()}; b = p[2].read_bytes(); p[2].unlink()
                q = R.render(range(4), scale=.5)
                self.assertEqual([f for f in q if q[f].stat().st_mtime_ns != t[f]], [2]); self.assertEqual(q[2].read_bytes(), b)
                R.encode(q, R.OUT / 'x.mp4')
                with av.open(str(R.OUT / 'x.mp4')) as c:
                    tb = c.streams.video[0].time_base; pts = [round(float(x.pts * tb) * T.TIME_BASE) for x in c.decode(video=0)]
                self.assertEqual(pts, [0, 7179, 10179, 13179])
            finally: R.OUT = old


class Cliff(unittest.TestCase):
    def tearDown(self): T.load('edit')

    def test_ten_seconds_without_gaps(self):
        T.load('cliff'); self.assertEqual(T.FRAMES / T.FILMS['cliff']['fps'], 10)
        self.assertEqual({sum(s.a <= f < s.b for s in T.SHOTS.values()) for f in range(T.FRAMES)}, {1})

    def test_reproducible(self):
        for f in (40, 110, 145, 206, 230): self.assertTrue(np.array_equal(R.frame(f, .5, film='cliff'), R.frame(f, .5, film='cliff')), f)

    def test_standing_foot_does_not_slide(self):
        v = rig.speed_of(80, 26); x = [rig.walk(f / 26)[0] + v * f for f in range(15)]
        self.assertLess(max(x) - min(x), 1e-6)

    def test_films_do_not_mix(self):
        T.load('cliff'); self.assertNotIn('brow', T.SHOTS); T.load('edit'); self.assertNotIn('walk', T.SHOTS); self.assertEqual(T.FRAMES, 725)


class Ridge(unittest.TestCase):
    """Физика и анатомия сцены «Перевал»."""
    @classmethod
    def setUpClass(cls):
        T.load('ridge'); from sakuga.shots import ridge; cls.r = ridge

    @classmethod
    def tearDownClass(cls): T.load('edit')

    def test_ten_seconds_without_gaps(self):
        self.assertEqual(T.FRAMES / T.FILMS['ridge']['fps'], 10); self.assertEqual({sum(s.a <= f < s.b for s in T.SHOTS.values()) for f in range(T.FRAMES)}, {1})

    def test_reproducible(self):
        for f in (30, 100, 135, 184, 215): self.assertTrue(np.array_equal(R.frame(f, .5, film='ridge'), R.frame(f, .5, film='ridge')), f)

    def test_boots_stay_on_legs(self):
        for pose, n in ((self.r.walk_pose, 82), (self.r.cut_pose, 94)):
            for t in np.arange(0, n, .5):
                P = pose(t); J = heroes.frame(P)
                for F, d in ((P['footN'], -13), (P['footF'], 13)):
                    L = np.hypot(*(heroes.sole(F)['ankle'] - J['hip'] - J['fw'] * d)); self.assertLessEqual(L, heroes.THIGH + heroes.SHIN + 1, (pose.__name__, t))

    def test_planted_foot_moves_with_ground(self):
        for t in np.arange(1, 15, .5):
            a, b = (heroes.foot(k / self.r.PERIOD, self.r.STRIDE) for k in (t, t + .5)); self.assertAlmostEqual(a[0] - b[0], self.r.SP * .5, 6); self.assertEqual(a[1], 0)

    def test_hands_reach_the_hilt(self):
        for t in np.arange(0, 94, .5):
            P = self.r.cut_pose(t); J = heroes.frame(P); H, a, _ = P['sword']; d = np.array((np.cos(np.radians(a)), np.sin(np.radians(a)))); m = heroes.UARM + heroes.FARM
            self.assertLessEqual(np.hypot(*(H + d * 13 * P['grip2'] - J['shN'])), m + 3, t)
            if P['grip2'] > .95: self.assertLessEqual(np.hypot(*(H - d * 19 - J['shF'])), m + 3, t)

    def test_blade_path_is_one_continuous_arc(self):
        q = [self.r.sword_at(t) for t in np.arange(19.5, 50, .25)]; a = np.array([s[1] for s in q]); H = np.array([s[0] for s in q])
        self.assertGreaterEqual(np.diff(a[24:]).min(), -1e-6); v = np.hypot(*np.diff(H, axis=0).T); self.assertLess(np.abs(np.diff(v)).max(), 14)

    def test_cutting_edge_leads_the_strike(self):
        edge, spine = np.array(heroes.EDGE[1]), np.array(heroes.SPINE[1])
        self.assertGreater(edge[1], heroes.TIP[1] * .5 + 8); self.assertGreater(edge[1], spine[1])          # выпукла сторона лезвия
        for t in np.arange(34.5, 38.5, .25):
            (H, a, _), (H2, a2, _) = self.r.sword_at(t), self.r.sword_at(t + .05); v = H2 + heroes.rot(edge, a2) - H - heroes.rot(edge, a)
            self.assertGreater(v @ heroes.rot(np.array((0., 1.)), a), 0, t)

    def test_cut_rock_accelerates_and_rests(self):
        X, c0, hits, *_ = self.r.fall(); v = np.diff(X[:, 0]); s = self.r.SLIP
        self.assertTrue((np.diff(v[s + 1:s + 12]) > 0).all()); self.assertTrue(hits); self.assertLess(np.abs(np.diff(X[-6:], axis=0)).max(), .5)
        a = X[-1, 2]; P = vista.UP - c0; low = (c0 + X[-1, :2] + P @ np.array(((np.cos(a), np.sin(a)), (-np.sin(a), np.cos(a)))))[:, 1].max(); self.assertLess(low, 7)


class Geometry(unittest.TestCase):
    def test_spline_stays_near_nodes(self):
        q = pen.flatten(pen.beziers(*pen.nodes('0,0 100,0 100,100! 0,100'), True))
        self.assertLess(np.abs(q - 50).max(), 75)

    def test_mix_endpoints(self):
        a, b = '0,0 10,0! 5,5', '0,10 10,10! 5,15'
        self.assertEqual(pen.mix(a, b, 0), a); self.assertEqual(pen.mix(a, b, 1), b); self.assertIn('10.0,5.0!', pen.mix(a, b, .5))

    def test_blur_only_on_fast_moves(self):
        im = np.zeros((360, 640, 3), 'f4'); im[:, 300:340] = 255
        slow = post.camera(im, [(-5, 0, 1, 0), (0, 0, 1, 0), (5, 0, 1, 0)], .5); fast = post.camera(im, [(-150, 0, 1, 0), (0, 0, 1, 0), (150, 0, 1, 0)], .5)
        self.assertTrue(np.array_equal(slow, im)); self.assertLess(fast.max(), 200)


if __name__ == '__main__': unittest.main()
