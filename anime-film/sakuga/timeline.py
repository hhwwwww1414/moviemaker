"""Реестр планов: диапазон кадров, камера, постобработка, функция рисунка."""
from dataclasses import dataclass, field
import importlib, json, pathlib
from .mathx import lerp

FRAMES = 725
FIRST_HOLD = 7179          # первый кадр референса длится 7179/90000 с, остальные — 3000
TIME_BASE = 90000
SHOTS = {}                 # планы активного фильма
REG = {}                   # все объявленные планы по модулям
FILM = None
FILMS = {
    'edit': dict(frames=725, fps=30, first=7179, modules=('violet', 'demon', 'chamber', 'berserk', 'asta', 'battle', 'finale')),
    'cliff': dict(frames=240, fps=24, first=3750, modules=('cliff',)),
    'ridge': dict(frames=240, fps=24, first=3750, modules=('ridge',)),
}
# цветокоррекция плана: 3 множителя и 3 сдвига RGB, измерены tools/fit_grade.py
_g = pathlib.Path(__file__).with_name('grade.json')
GRADE = json.loads(_g.read_text('utf8')) if _g.exists() else {}


@dataclass
class Shot:
    id: str
    a: int
    b: int
    draw: callable
    cam: dict = field(default_factory=dict)      # {кадр: (dx, dy, zoom, roll)}
    post: dict = field(default_factory=dict)
    shutter: float = .3
    module: str = ''

    def camera_at(self, f):
        """Линейно между измеренными ключами, за краями — экстраполяция последнего шага."""
        if not self.cam: return (0., 0., 1., 0.)
        k = sorted(self.cam)
        if len(k) == 1: return tuple(map(float, self.cam[k[0]]))
        i = max(0, min(len(k) - 2, next((j for j in range(len(k) - 1) if f < k[j + 1]), len(k) - 2)))
        a, b = k[i], k[i + 1]; t = (f - a) / (b - a)
        c = [lerp(x, y, t) for x, y in zip(self.cam[a], self.cam[b])]
        c[2] = max(c[2], .3)
        return tuple(c)

    def post_at(self, f):
        q = {k: (v(f) if callable(v) else v) for k, v in self.post.items()}
        if self.id in GRADE: q['grade'] = GRADE[self.id]
        return q


def cam(text):
    """'кадр:dx,dy,zoom,roll ...' → словарь ключей."""
    out = {}
    for t in text.split():
        k, v = t.split(':'); v = [float(x) for x in v.split(',')]
        out[int(k)] = tuple(v + [0, 0, 1, 0][len(v):])
    return out


def shot(id, a, b, camera='', shutter=.3, **post):
    def deco(fn):
        REG.setdefault(fn.__module__.rsplit('.', 1)[-1], {})[id] = Shot(id, a, b, fn, cam(camera), post, shutter, fn.__module__)
        return fn
    return deco


def load(film='edit'):
    """Делает фильм активным; повторный вызов с тем же именем ничего не меняет."""
    global FILM, FRAMES
    if film != FILM:
        FILM, FRAMES = film, FILMS[film]['frames']; SHOTS.clear()
        for m in FILMS[film]['modules']:
            importlib.import_module(f'.shots.{m}', __package__); SHOTS.update(REG[m])
    return SHOTS


def at(f):
    for s in SHOTS.values():
        if s.a <= f < s.b: return s
    return None
