// Заставка сериала, 5,0 с: тёмный зал просыпается → Ноль прорывает барьер → кольцо смыкается вокруг планеты → титр.
import {P} from '../engine/palette';
import {easeIn, easeInOut, easeOut, lerp, remap} from '../engine/rng';
import {add, kick, L, shake, Shot} from './shots';
import {volley} from '../world/mind';
import tm from './intro.timing.json';
import tm2 from './intro-2.timing.json';
import {caption, tag, text} from './vui';
export const INTRO_S = 5;
const HIT = 1.92, TITLE = 3.62;
const VOL = volley(0.95, 110, 8);
export const introShots = (ep: string, title: string): Shot[] => [
  {
    id: 'I1', from: 0, to: 1.2, world: 'lab',
    cam: ({k, t}) => ({pos: add(L([0, 1.75, 4.3], [-0.02, 1.33, 1.75], easeIn(k)), shake(t, 0.006)), look: L([0, 1.2, 0], [-0.02, 1.32, 1.2], easeIn(k)), fov: 58}),
    state: ({t}) => ({screen: 'ring', screenK: 0.4 + 0.6 * remap(t, 0, 0.35), screenRed: 1.1, wake: 0.35 + 0.65 * remap(t, 0, 0.45)}),
    grade: ({t}) => ({flash: [1, 0.1, 0.2, 0.5 * (1 - remap(t, 0, 0.12))], glitch: t > 1.1 ? 0.8 : 0}),
  },
  {
    id: 'I2', from: 1.2, to: 2.45, world: 'mind',
    cam: ({t}) => ({pos: add(L([0.8, -1.4, 7.0], [0, -1.7, 8.8], easeOut(remap(t, 1.2, 2.2))), kick(t - HIT, 0.16)), look: L([0, -0.6, 0], [0, 1.4, 0], easeInOut(remap(t, 1.5, 2.4))), fov: 56}),
    state: ({t}) => ({k: 1.1 + (t > HIT ? 0.3 : 0), agit: remap(t, 1.3, HIT) * 0.9, strikes: VOL, st: t - 1.2, hole: t > HIT ? 0.4 + 2.6 * easeOut(remap(t, HIT, HIT + 0.3)) : 0, rise: t > HIT ? 4.6 * easeInOut(remap(t, HIT - 0.12, 2.6)) : 0}),
    grade: ({t}) => ({flash: [0.75, 0.97, 1, t >= HIT ? 0.8 * (1 - remap(t, HIT, HIT + 0.14)) : 0], glitch: t < 1.27 ? 0.5 : t > 2.38 ? 0.8 : 0, bloom: 0.65}),
  },
  {
    id: 'I3', from: 2.45, to: 5.01, world: 'globe',
    cam: ({k, t}) => ({pos: add(L([0, 0.2, 4.2], [0, -0.42, 8.1], easeOut(remap(t, 2.45, 3.9))), kick(t - TITLE, 0.05)), look: L([0, 0, 0], [0, -0.42, 0], easeOut(remap(t, 2.45, 3.9))), fov: lerp(38, 36, k)}),
    state: ({t}) => ({lon: lerp(75, 20, easeInOut(remap(t, 2.45, 4.6))), tilt: 0.24, infect: easeInOut(remap(t, 2.5, 3.9)), arcs: remap(t, 2.45, 3.5), ring: remap(t, 2.75, TITLE + 0.1), lights: 1 - 0.85 * remap(t, TITLE - 0.1, TITLE + 0.2)}),
    grade: ({t}) => ({glitch: t < 2.52 ? 0.7 : t > TITLE && t < TITLE + 0.1 ? 0.6 : t > 4.93 ? 0.8 : 0, flash: [1, 0.12, 0.27, t > TITLE ? 0.45 * (1 - remap(t, TITLE, TITLE + 0.12)) : 0], bloom: 0.6}),
    ui: (c, {t}) => {
      if (t < TITLE) return;
      const j = t < TITLE + 0.12 ? Math.round(Math.sin(t * 200) * 4) : 0;
      text(c, 'ПЕСОЧНИЦА', 183 + j, 47 + 3, 56, P.signalDeep, 'center');
      text(c, 'ПЕСОЧНИЦА', 180 + j, 47, 56, P.bone, 'center', 1);
      if (ep) {
        tag(c, `СЕРИЯ ${ep}`, 180, 372, remap(t, TITLE + 0.3, TITLE + 0.5), P.signal, 24);
        if (title && t > TITLE + 0.5) text(c, title.toUpperCase(), 180, 408, 16, P.bone, 'center', 2);
      }
    },
  },
];
export const introOverlay2 = (c: CanvasRenderingContext2D, {t}: {t: number}) => { if (t < TITLE) caption(c, tm2.beats, t, 384); }; // серии с 3-й
export const introOverlay = (c: CanvasRenderingContext2D, {t}: {t: number}) => { if (t < TITLE) caption(c, tm.beats, t, 384); };
