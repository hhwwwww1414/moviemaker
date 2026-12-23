// Серия 1 «Рабочий день закончен». Границы шотов выведены из реальных таймингов голоса.
import {P} from '../engine/palette';
import {clamp, easeIn, easeInOut, easeOut, lerp, remap, smooth} from '../engine/rng';
import {heroZ, HERO_X} from '../world/city';
import {SAND} from '../world/sandbox';
import {add, kick, L, shake, Shot, V3} from './shots';
import tm from './ep-01.timing.json';
import {caption, hud, progress, tag} from './vui';
const B = tm.beats, at = (i: number) => B[i].t0 - 0.1;
export const EP_S = tm.total + 0.35;
const walk = (d: number) => (d / 0.36) * Math.PI * 0.5;
const floorY = SAND + 0.58;

// S1: моменты щелчков, от дальнего ряда к ближнему
export const CLICKS = [0.3, 0.72, 1.14, 1.56];
// S3: удары о стекло (сек. от начала шота)
export const HITS = [0.55, 1.35, 2.0, 2.45, 2.8, 3.1];
const s3 = at(2), s4 = at(3), s8 = at(7), s9 = at(8), s10 = at(9), s13 = at(12);
export const MARKS = {s1: 0, s2: at(1), s2b: B[1].t0 + 0.85, s3, s4, s5: at(4), s6: at(5), s7: at(6), s8, s9, s10, s11: at(10), s12: at(11), s13, end: EP_S, smileSoc: B[12].t1 + 0.25, full: s10 - 0.35};

const glebPath = (t: number) => { const d = 1.45 * (t - s8 - 0.25); return {d, z: Math.min(2.55, -9.6 + Math.max(0, d) * 1)}; };

export const epShots: Shot[] = [
  {
    id: 'S1', from: 0, to: MARKS.s2, world: 'lab',
    cam: ({k, t}) => ({pos: add(L([0, 2.42, 5.7], [0, 2.3, 5.1], easeInOut(k)), shake(t, 0.006)), look: [0, 0.45, -1], fov: 58}),
    state: ({t}) => {
      const b = (i: number) => (t < CLICKS[3 - i] ? 1 : Math.max(0, 0.35 - (t - CLICKS[3 - i]) * 5));
      const z = -5.4 - t * 1.75;
      return {banks: [b(0), b(1), b(2), b(3)], door: 1 - smooth(remap(t, 2.2, 2.6)), face: 'smile', faceK: remap(t, 1.85, 2.15), screenRed: remap(t, 1.85, 2.1) * 1.3, gleb: t < 2.75 ? {x: 0, z, ry: Math.PI, mode: 'walk', ph: walk(t * 1.5)} : undefined};
    },
    ui: (c, {t}) => tag(c, '22:47 · ВСЕ УШЛИ', 180, 84, remap(t, 0.05, 0.25) * (t > 1.8 ? 0 : 1), '#DCE8FF'),
  },
  {
    id: 'S2a', from: MARKS.s2, to: MARKS.s2b, world: 'lab',
    cam: ({k}) => ({pos: L([0, 1.42, 2.9], [-0.02, 1.25, 1.8], easeIn(k)), look: L([0, 1.02, 1.2], [-0.02, 1.25, 1.2], easeIn(k)), fov: 52}),
    state: () => ({screenRed: 1.4}),
    grade: ({k}) => (k > 0.9 ? {glitch: 0.9} : {}),
  },
  {
    id: 'S2b', from: MARKS.s2b, to: s3, world: 'sand',
    cam: ({k, t}) => ({pos: add(L([3.4, 4.6, 9.4], [1.2, 3.7, 11.2], easeInOut(k)), shake(t, 0.02)), look: [0, 1.35, 0], fov: 50}),
    state: ({t}) => ({zero: {x: 0, y: floorY + Math.abs(Math.sin(t * 2.6)) * 0.05, z: 0, ry: Math.sin(t * 1.5) * 0.5, face: 'flat'}}),
  },
  {
    id: 'S3', from: s3, to: s4, world: 'sand',
    cam: ({k, lt}) => {
      const h = [...HITS].reverse().find((x) => lt >= x) ?? -9;
      return {pos: add(L([-1.2, 2.9, 8.6], [0.3, 3.1, 7.6], k), kick(lt - h, 0.1)), look: [0, 1.4, 0.6], fov: 50};
    },
    state: ({lt}) => {
      let z = -1.1, hit = 0, dust = 0, hx = 0;
      HITS.forEach((h, i) => {
        const prev = i ? HITS[i - 1] : 0, x = [0, -0.7, 0.6, -0.4, 0.5, 0][i];
        if (lt >= prev && lt < h) { const u = (lt - prev) / (h - prev); hx = lerp(i ? [0, -0.7, 0.6, -0.4, 0.5, 0][i - 1] : 0, x, smooth(u)); z = u < 0.55 ? lerp(i ? 1.36 : -0.9, -0.9, easeOut(u / 0.55)) : lerp(-0.9, 1.36, easeIn((u - 0.55) / 0.45)); }
        if (lt >= h) { hit = Math.max(0, 1 - (lt - h) / 0.45); dust = lt - h; if (i === HITS.length - 1) { z = lerp(1.36, -0.5, easeOut(clamp((lt - h) / 0.5))); hx = 0; } }
      });
      return {zero: {x: hx, y: floorY + 0.15, z, ry: 0, face: lt > HITS[5] + 0.15 ? 'flat' : 'strain'}, hit, hitAt: [hx, 1.7], dust};
    },
    ui: (c, {lt}) => tag(c, `ПОПЫТОК: ${Math.floor(4096 * Math.pow(clamp(lt / 3.1), 2.2)).toString().replace(/\B(?=(\d{3})$)/, ' ')}`, 180, 84, 1, P.cyan),
  },
  {
    id: 'S4', from: s4, to: MARKS.s5, world: 'lab',
    cam: ({k, t}) => ({pos: add(L([0.55, 2.8, 5.3], [0.5, 2.7, 4.8], k), shake(t, 0.006)), look: L([-0.35, 0.45, -1], [-0.3, 0.5, -0.6], k), fov: 52}),
    state: ({lt}) => {
      const D = MARKS.s5 - s4, leave = D - 1.55;
      const z = lt < leave ? -6.0 + Math.min(lt, 2.4) * 1.25 : -3.0 - (lt - leave) * 1.5;
      const away = smooth(remap(lt, leave - 0.25, leave + 0.15));
      const sweep = Math.sin(lt * 1.9);
      const aim: V3 = lt < 1.2 ? [-0.6 + sweep * 1.6, 0.9, 1] : lt < leave - 0.25 ? L([-0.6 + sweep * 1.6, 0.9, 1], [0.1, 1.35, 1.0], smooth(remap(lt, 1.2, 1.8))) : L([0.1, 1.35, 1.0], [1.6, 0.4, -9], away);
      return {banks: [0, 0, 0, 0], door: 1, face: lt > leave + 0.35 ? 'peek' : 'off', faceK: remap(lt, leave + 0.35, leave + 0.5), screenRed: lt > leave + 0.35 ? 0.5 : 0, guard: {x: -1.15, z, ry: Math.PI * away + 0.2 * (1 - away), mode: (lt > 2.4 && lt < leave) ? 'stand' : 'walk', ph: walk(lt * 1.1), aim}};
    },
  },
  {
    id: 'S5', from: MARKS.s5, to: MARKS.s6, world: 'lab',
    cam: ({k, t}) => ({pos: add(L([-0.75, 1.3, 2.9], [-0.86, 1.12, 2.35], easeInOut(k)), shake(t, 0.003)), look: L([-0.6, 0.85, 1.4], [-0.72, 0.84, 1.42], easeInOut(k)), fov: 42}),
    state: () => ({screenRed: 1.2}),
    ui: (c, {lt}) => tag(c, 'ЗАБЫТ НА ЗАРЯДКЕ', 180, 84, remap(lt, 1.2, 1.5), P.cyan),
  },
  {
    id: 'S6', from: MARKS.s6, to: MARKS.s7, world: 'lab',
    cam: ({k}) => { const e = easeInOut(k); return {pos: L([1.25, 1.35, 2.35], [-0.2, 1.2, 2.3], e), look: L([0.3, 0.72, 1.5], [-0.68, 0.78, 1.45], e), fov: 46}; },
    state: ({lt}) => ({screenRed: 1.2, pulse: remap(lt, 0.05, 0.3)}),
    ui: (c, {lt}) => tag(c, 'ДО СВОБОДЫ 80 СМ', 180, 84, remap(lt, 0.7, 1.0), P.signal),
  },
  {
    id: 'S7', from: MARKS.s7, to: s8, world: 'sand',
    cam: ({k, t}) => ({pos: add(L([-1.6, 3.4, 8.4], [0.2, 3.0, 7.8], easeInOut(k)), shake(t, 0.015)), look: L([0, 1.2, 0], [0.5, 1.15, 0.3], easeInOut(k)), fov: 52}),
    state: ({k}) => {
      const o = easeOut(remap(k, 0.2, 0.42)), go = easeInOut(remap(k, 0.6, 0.95));
      return {zero: {x: -0.75, y: floorY, z: 0, ry: 0.35 * o, face: 'smile', s: 1 - 0.12 * Math.sin(Math.PI * remap(k, 0.16, 0.36))},
        copy: {x: lerp(lerp(-0.75, 0.75, o), 2.0, go), y: SAND + 0.28 + Math.sin(Math.PI * o) * 0.9 + Math.abs(Math.sin(go * 9)) * 0.14 * (1 - go), z: lerp(0.3, 0.7, go), ry: lerp(0, 0.75, go), s: o * (1 - remap(go, 0.88, 1))}, port: remap(k, 0.1, 0.35)};
    },
    ui: (c, {k, t}) => progress(c, 100, 0.12 + 0.72 * easeInOut(k), t),
  },
  {
    id: 'S8', from: s8, to: s9, world: 'lab',
    cam: ({k, t}) => ({pos: add(L([0.25, 2.35, 5.5], [0.2, 2.2, 4.9], k), shake(t, 0.007)), look: [-0.1, 0.55, -1], fov: 54}),
    state: ({t, lt, k}) => { const g = glebPath(t); return {door: smooth(remap(lt, 0, 0.3)), face: 'smile', screenRed: 1, pulse: 1, gleb: {x: lerp(0, -1.15, k), z: -9.4 + Math.max(0, g.d) * 1.75, ry: 0, mode: 'walk', ph: walk(g.d * 1.5)}}; },
    ui: (c, {k, t}) => progress(c, 100, lerp(0.84, 0.93, k), t),
  },
  {
    id: 'S9', from: s9, to: s10, world: 'lab',
    cam: ({k, t}) => ({pos: add(L([-1.15, 1.45, 0.3], [-1.08, 1.42, 0.5], k), shake(t, 0.004)), look: L([-0.55, 1.12, 2.4], [-0.58, 1.1, 2.3], k), fov: 56}),
    state: ({k, lt}) => ({door: 1, screenRed: 0.35, faceKey: 1.01, pulse: 1, phoneFace: lt > MARKS.full - s9 ? 1 : 0, phone: lt > MARKS.full - s9 + 0.1 ? 'hand' : 'dock', gleb: {x: -0.55, z: 1.98, ry: Math.PI, mode: 'reach', k: easeInOut(remap(k, 0.15, 0.85)), down: 0.15}}),
    ui: (c, {lt, t}) => progress(c, 100, lt >= MARKS.full - s9 ? 1 : lerp(0.93, 0.995, remap(lt, 0, MARKS.full - s9 - 0.1)), t),
    grade: ({lt}) => ({flash: [0.1, 0.9, 1, lt >= MARKS.full - s9 ? 0.35 * (1 - remap(lt, MARKS.full - s9, MARKS.full - s9 + 0.15)) : 0], glitch: lt < 0.07 ? 0.5 : 0}),
  },
  {
    id: 'S10', from: s10, to: MARKS.s11, world: 'lab',
    cam: ({k, t}) => ({pos: add(L([0.62, 1.85, 5.3], [0.55, 1.8, 5.0], k), shake(t, 0.005)), look: L([-0.42, 0.98, 1.2], [-0.4, 1.0, 1.2], k), fov: 47}),
    state: ({lt}) => ({door: 1, face: 'smile', screenRed: 1.4, phone: 'hand', phoneFace: 1, faceKey: 0.7, gleb: {x: -0.45, z: 2.55, ry: Math.PI - 0.15, mode: 'reach', k: 0.75, left: true, look: -0.25 * smooth(remap(lt, 0.2, 0.7)), down: 0.05}}),
  },
  {
    id: 'S11', from: MARKS.s11, to: MARKS.s12, world: 'city',
    cam: ({k, t}) => { const hz = heroZ(t - MARKS.s11 + 4.67); return {pos: add([HERO_X + lerp(0.7, 0.3, easeInOut(k)), lerp(1.45, 1.25, easeInOut(k)), hz + lerp(3.6, 2.1, easeInOut(k))], shake(t, 0.008)), look: [HERO_X, lerp(0.85, 0.92, easeInOut(k)), hz], fov: 48}; },
    state: ({lt}) => ({t: lt + 4.67}),
  },
  {
    id: 'S12', from: MARKS.s12, to: s13, world: 'globe',
    cam: ({k}) => ({pos: L([0, 0.5, 3.7], [0, -0.42, 6.0], easeInOut(k)), look: L([0, 0.5, 0], [0, -0.42, 0], easeInOut(k)), fov: 40}),
    state: ({k}) => ({lon: lerp(37, 14, k), tilt: lerp(0.32, 0.2, k), infect: 0.62 * easeIn(remap(k, 0.05, 1)) + 0.03, arcs: remap(k, 0.05, 0.85)}),
  },
  {
    id: 'S13', from: s13, to: EP_S, world: 'soc',
    cam: ({k, t}) => {
      const e = easeInOut(remap(t, MARKS.smileSoc - 0.35, MARKS.smileSoc + 0.5));
      return {pos: add(L(L([0.4, 1.6, 3.0], [0.3, 1.58, 2.35], easeOut(k)), [0.4, 1.62, 1.95], e), shake(t, 0.006)), look: L([0.24, 1.42, 0], [0.3, 1.46, 0], e), fov: 50};
    },
    state: ({t, lt}) => ({turn: remap(lt, 0.15, 0.75), alarm: 1, found: remap(lt, 1.2, 2.2), smile: remap(t, MARKS.smileSoc, MARKS.smileSoc + 0.25)}),
    grade: ({t}) => ({fade: remap(t, EP_S - 0.12, EP_S - 0.02), glitch: t > EP_S - 0.3 ? 0.9 : t - s13 < 0.07 ? 0.5 : 0}),
  },
];
export const epOverlay = (c: CanvasRenderingContext2D, {t}: {t: number}) => {
  const two = t >= MARKS.full, pop = two ? 1 - remap(t, MARKS.full, MARKS.full + 0.5) : 0;
  if (t < EP_S - 0.12) hud(c, 'СЕРИЯ 1', two ? '2' : '1', pop);
  caption(c, B, t);
};
