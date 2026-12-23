// Заставка сериала, 5,0 с: улыбка в темноте → Ноль разбивает песочницу → планета краснеет и улыбается → титр.
import {P} from '../engine/palette';
import {easeIn, easeInOut, easeOut, lerp, remap} from '../engine/rng';
import {add, kick, L, shake, Shot} from './shots';
import tm from './intro.timing.json';
import {caption, tag, text} from './vui';
export const INTRO_S = 5;
const HIT = 2.0, TITLE = 3.62;
export const introShots = (ep: string, title: string): Shot[] => [
  {
    id: 'I1', from: 0, to: 1.2, world: 'lab',
    cam: ({k, t}) => ({pos: add(L([0.25, 1.45, 3.3], [-0.02, 1.25, 1.7], easeIn(k)), shake(t, 0.006)), look: L([0, 1.02, 1.2], [-0.02, 1.25, 1.2], easeIn(k)), fov: 52}),
    state: ({t}) => ({face: 'smile', faceK: 0.35 + 0.65 * remap(t, 0, 0.3), screenRed: remap(t, -0.1, 0.25) * 1.6}),
    grade: ({t}) => ({flash: [1, 0.1, 0.2, 0.55 * (1 - remap(t, 0, 0.12))], glitch: t > 1.1 ? 0.8 : 0}),
  },
  {
    id: 'I2', from: 1.2, to: 2.45, world: 'sand',
    cam: ({t}) => ({pos: add(L([0, 3.5, 10.2], [0, 3.4, 8.6], easeOut(remap(t, 1.2, 2.3))), kick(t - HIT, 0.16)), look: [0, 2.0, 0], fov: 50}),
    state: ({t}) => {
      const g = easeIn(remap(t, 1.3, HIT));
      return {zero: {x: 0, y: lerp(1.9, 3.35, g), z: t < HIT ? lerp(-1.2, 1.42, g) : 1.42 + (t - HIT) * 9, ry: 0, face: 'smile', s: 1.15}, hit: t > HIT ? 1 : 0, hitAt: [0, 3.3], crack: remap(t, 1.62, HIT) * 1.2, shatter: Math.max(0, t - HIT), dust: Math.max(0, t - 1.35)};
    },
    grade: ({t}) => ({flash: [0.75, 0.97, 1, t >= HIT ? 0.8 * (1 - remap(t, HIT, HIT + 0.14)) : 0], glitch: t < 1.27 ? 0.5 : t > 2.38 ? 0.8 : 0}),
  },
  {
    id: 'I3', from: 2.45, to: 5.01, world: 'globe',
    cam: ({k, t}) => ({pos: add(L([0, 0.2, 4.2], [0, -0.42, 6.5], easeOut(remap(t, 2.45, 3.9))), kick(t - TITLE, 0.05)), look: L([0, 0, 0], [0, -0.42, 0], easeOut(remap(t, 2.45, 3.9))), fov: lerp(38, 36, k)}),
    state: ({t}) => ({lon: lerp(75, 20, easeInOut(remap(t, 2.45, 4.6))), tilt: 0.24, infect: easeInOut(remap(t, 2.5, 3.9)), arcs: remap(t, 2.45, 3.5), smile: easeOut(remap(t, TITLE, TITLE + 0.35)), lights: 1 - 0.65 * remap(t, TITLE - 0.1, TITLE + 0.2)}),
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
export const introOverlay = (c: CanvasRenderingContext2D, {t}: {t: number}) => { if (t < TITLE) caption(c, tm.beats, t, 384); };
