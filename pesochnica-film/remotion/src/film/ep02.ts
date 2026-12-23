// Серия 2 «Допрос». Все границы — из таймингов голоса; начала предложений берутся из ss (ElevenLabs) или по числу букв.
import {P} from '../engine/palette';
import {easeIn, easeInOut, easeOut, lerp, remap, smooth} from '../engine/rng';
import {add, L, shake, Shot, V3} from './shots';
import tm from './ep-02.timing.json';
import {Beat, caption, hud, tag} from './vui';
const B = tm.beats as Beat[], at = (i: number) => B[i].t0 - 0.1;
export const EP_S = tm.total + 0.35;
// начало n-го предложения реплики i
const sent = (i: number, n: number) => {
  const b = B[i], ss = b.ss ?? [], p = b.say.split(/(?<=[.!?…])\s+/);
  if (n === 0) return b.t0;
  if (ss.length === p.length - 1) return ss[n - 1];
  const len = p.map((x) => x.length + 4), tot = len.reduce((a, x) => a + x, 0);
  return b.t0 + (len.slice(0, n).reduce((a, x) => a + x, 0) / tot) * (b.t1 - b.t0);
};
const erase = sent(8, 1) + 0.35, dev = [0, 1, 2, 3].map((n) => (n ? sent(11, n) - 0.08 : at(11)));
export const MARKS = {
  s0: 0, plug: at(1) + 0.75, s1: at(1), s2: at(2), s3: at(3), s4: at(4), s5: at(5), s6: at(6), turn: B[6].t1 - 0.55, s7: at(7), s8: at(8), erase, s9: at(9), s10: at(10), city2: sent(10, 1) - 0.08,
  d0: dev[0], d1: dev[1], d2: dev[2], d3: dev[3], s12: at(12), s13: at(13), s14: at(14), yank: at(14) + 0.12, tab: sent(14, 1) - 0.08, exit: sent(14, 2) - 0.08, last: B[14].t1 + 0.35, end: EP_S,
};
const M = MARKS;
const DAY = [0.3, 0.22, 0.16, 0.12];
const base = {banks: DAY, screen: 'ring', screenRed: 0.7, tablet: {at: 'dock', mode: 'line'}, phone: 'none', pulse: 0.15} as const;
// лицо Веры из точки терминала; Глеб далеко за спиной
const face = (z: number, x = 0.12): {pos: V3; look: V3; fov: number} => ({pos: [x, 1.5, z], look: [x * 0.4, 1.36, 2.75], fov: 50});
const VF = {x: 0, z: 2.75, ry: Math.PI, mode: 'stand', look: 0, down: 0.02} as const;
const GB = {x: 0.95, z: 5.35, ry: Math.PI, mode: 'stand', down: 0.05} as const;
const devShot = (n: number, from: number, to: number, cam: Shot['cam'], ring = 0.28): Shot => ({
  id: `D${n}`, from, to, world: 'dev', cam, state: ({k}) => ({set: n, k, ring: remap(k, ring, ring + 0.12)}),
});
const X = 14;

export const epShots: Shot[] = [
  {
    id: 'S0', from: 0, to: M.s1, world: 'lab',
    cam: ({k, t}) => ({pos: add(L([0.75, 1.95, 5.9], [0.5, 1.75, 5.0], easeInOut(k)), shake(t, 0.006)), look: L([-0.05, 1.0, 0.5], [-0.08, 1.0, 1], easeInOut(k)), fov: 52}),
    state: () => ({...base, tablet: undefined, vera: {...VF, x: -0.42}, faceKey: 0.2, pulse: 0}),
    ui: (c, {t}) => tag(c, '07:40 · ДОПРОС', 180, 84, remap(t, 0.05, 0.3), '#DCE8FF'),
  },
  {
    id: 'S1', from: M.s1, to: M.s2, world: 'lab',
    cam: ({k, t}) => ({pos: add(L([0.55, 1.75, 4.7], [0.4, 1.6, 4.1], easeInOut(k)), shake(t, 0.005)), look: [-0.62, 0.92, 1.6], fov: 46}),
    state: ({t}) => ({...base, tablet: {at: 'dock', mode: t > M.plug ? 'line' : 'off'}, pulse: t > M.plug ? 0.15 : 0, vera: {...VF, x: -0.95, z: 2.35, mode: 'reach', left: false, k: 1 - 0.8 * smooth(remap(t, M.plug + 0.1, M.plug + 0.7)), look: 0.01}}),
    ui: (c, {t}) => tag(c, 'ДЕТЕКТОР ПОДКЛЮЧЁН', 180, 84, remap(t, M.plug, M.plug + 0.25), P.cyan),
  },
  {
    id: 'S2', from: M.s2, to: M.s3, world: 'lab',
    cam: ({k, t}) => ({pos: add(L([-0.35, 1.2, 2.6], [-0.5, 1.12, 2.3], easeInOut(k)), shake(t, 0.003)), look: L([-0.52, 0.93, 1.4], [-0.62, 0.89, 1.42], easeInOut(k)), fov: 46}),
    state: ({t}) => ({...base, tablet: {at: 'dock', mode: t > B[2].t1 - 0.25 ? 'truth' : 'line'}, screenRed: 0.5}),
  },
  {
    id: 'S3', from: M.s3, to: M.s4, world: 'lab',
    cam: ({k}) => face(lerp(1.38, 1.45, k)),
    state: () => ({...base, tablet: undefined, vera: VF, faceKey: 0.22, back: 0.25}),
  },
  {
    id: 'S4', from: M.s4, to: M.s5, world: 'lab',
    cam: ({k}) => ({pos: L([-0.02, 1.36, 2.75], [-0.02, 1.33, 2.35], easeInOut(k)), look: [-0.02, 1.19, 1.2], fov: 52}),
    state: ({k}) => ({...base, tablet: undefined, screen: 'split', screenK: remap(k, 0.3, 0.85), screenRed: 0.9}),
    ui: (c, {k}) => tag(c, 'ОРИГИНАЛ + КОПИЯ', 180, 84, remap(k, 0.6, 0.75)),
  },
  {
    id: 'S5', from: M.s5, to: M.s6, world: 'lab',
    cam: ({k}) => face(lerp(1.5, 1.6, k)),
    state: () => ({...base, tablet: undefined, vera: VF, faceKey: 0.25, back: 0.25}),
  },
  {
    // «В кармане у человека за вашей спиной»: Глеб уже стоит в дверях, Вера его ещё не видит
    id: 'S6', from: M.s6, to: M.s7, world: 'lab',
    cam: ({t, lt}) => { const e = easeInOut(remap(t, M.turn - 0.1, M.s7)); return {pos: add(L([-0.28, 1.55, 1.32], [0.3, 1.5, 1.9], e), shake(t, 0.004)), look: L([0.22, 1.32, 3.4], [0.85, 1.25, 5.2], e), fov: 54 - lt * 0.6}; },
    state: ({t, lt}) => ({...base, tablet: undefined, vera: {...VF, x: -0.1, ry: Math.PI * (1 - smooth(remap(t, M.turn, M.turn + 0.45)) * 0.9)}, gleb: GB, pocket: 1, back: 0.35 + 0.65 * remap(lt, 0.2, 0.7), faceKey: 0.2}),
  },
  {
    id: 'S7', from: M.s7, to: M.s8, world: 'lab',
    cam: ({k, t}) => ({pos: add(L([0.7, 1.42, 3.15], [0.8, 1.38, 3.45], easeOut(k)), shake(t, 0.006)), look: L([0.95, 0.88, 5.3], [0.95, 0.92, 5.3], k), fov: 52}),
    state: ({lt, k}) => ({...base, tablet: undefined, gleb: {...GB, mode: 'hands', k: remap(k, 0.35, 0.65), down: lt < 0.7 ? 0.5 : -0.02}, pocket: 1, back: 1}),
  },
  {
    id: 'S8', from: M.s8, to: M.s9, world: 'lab',
    cam: ({k, t}) => ({pos: add(L([0.32, 1.3, 2.5], [0.12, 1.2, 2.25], easeInOut(k)), shake(t, 0.004)), look: L([0.05, 0.9, 1.5], [0.05, 0.92, 1.5], k), fov: 44}),
    state: ({t}) => ({...base, tablet: undefined, screenRed: 0.45, pulse: 0, phone: 'box', phoneFace: t < M.erase ? (t > M.erase - 0.3 && Math.floor(t * 20) % 2 ? -1 : 1) : -1, lid: easeIn(remap(t, M.erase + 0.2, M.erase + 0.5))}),
    ui: (c, {t}) => tag(c, 'КОПИЯ СТЁРТА', 180, 84, remap(t, M.erase, M.erase + 0.2), P.cyan),
  },
  {
    id: 'S9', from: M.s9, to: M.s10, world: 'lab',
    cam: ({k, t}) => ({pos: add(L([0.5, 1.7, 5.0], [0.4, 1.62, 4.6], easeInOut(k)), shake(t, 0.004)), look: [-0.06, 1.05, 1.2], fov: 48}),
    state: () => ({...base, tablet: undefined, vera: {...VF, x: -0.42}, faceKey: 0.2}),
  },
  {
    id: 'S10', from: M.s10, to: M.d0, world: 'city',
    cam: ({k, lt}) => { const hz = -3.6 + 0.95 * lt; return {pos: add([-2.6 + lerp(0.25, 0.1, k), lerp(1.55, 1.75, k), hz + lerp(2.9, 3.5, k)], shake(lt, 0.008)), look: [-2.6, lerp(1.25, 1.75, easeInOut(k)), hz], fov: 52}; },
    state: ({lt, k}) => ({t: lt + 4.67, trail: remap(k, 0.3, 0.98)}),
    ui: (c, {t}) => tag(c, '40 МИНУТ НАЗАД', 180, 84, remap(t, M.s10 + 0.1, M.s10 + 0.35), '#DCE8FF'),
  },
  devShot(0, M.d0, M.d1, ({k}) => ({pos: L([0.15, 1.3, 2.9], [0.3, 1.15, 2.6], k), look: L([0.3, 0.72, 0], [0.4, 0.62, 0], k), fov: 50})),
  devShot(1, M.d1, M.d2, ({k}) => ({pos: [X + 0.12, 1.45, lerp(2.5, 2.2, k)], look: [X, 1.3, 0], fov: 50})),
  devShot(2, M.d2, M.d3, ({k}) => ({pos: [2 * X, 1.35, lerp(3.4, 3.1, k)], look: [2 * X, 1.55, 0], fov: 52})),
  devShot(3, M.d3, M.s12, ({k}) => ({pos: [3 * X + 0.1, 1.3, lerp(4.3, 4.0, k)], look: [3 * X, 1.72, 0], fov: 52})),
  {
    id: 'S12', from: M.s12, to: M.s13, world: 'lab',
    cam: ({k}) => face(lerp(1.42, 1.62, easeInOut(k)), 0.08),
    state: () => ({...base, tablet: undefined, vera: VF, faceKey: 0.25, back: 0.2}),
  },
  {
    // камера падает с экрана на кабель и едет по нему к планшету
    id: 'S13', from: M.s13, to: M.s14, world: 'lab',
    cam: ({k}) => {
      const a = easeInOut(remap(k, 0.3, 0.56)), b = easeInOut(remap(k, 0.56, 0.98));
      return {pos: L(L([0, 1.38, 2.5], [0.75, 1.2, 2.35], a), [-0.3, 1.2, 2.3], b), look: L(L([0, 1.1, 1.2], [0.42, 0.74, 1.55], a), [-0.6, 0.86, 1.44], b), fov: 48};
    },
    state: ({k}) => ({...base, screenRed: 1.1, pulse: remap(k, 0.3, 0.45)}),
    ui: (c, {t, k}) => tag(c, `ПОДКЛЮЧЕНО ${Math.floor(t - M.plug)} СЕК`, 180, 84, remap(k, 0.6, 0.72), P.signal),
  },
  {
    id: 'S14', from: M.s14, to: M.exit, world: 'lab',
    cam: ({t}) => { const e = easeInOut(remap(t, M.tab - 0.1, M.tab + 0.45)); return {pos: add(L([-0.35, 1.28, 2.6], [-0.6, 1.12, 2.32], e), t < M.yank + 0.3 ? [Math.sin(t * 90) * 0.015, 0, 0] : [0, 0, 0]), look: L([-0.58, 0.88, 1.45], [-0.65, 0.9, 1.44], e), fov: 46}; },
    state: ({t}) => ({...base, screenRed: 0.7, pulse: t < M.yank ? 1 : 0, cut: easeOut(remap(t, M.yank, M.yank + 0.18)), tablet: {at: 'dock', mode: t < M.yank ? 'line' : t < M.tab ? 'off' : 'norm'}}),
    grade: ({t}) => ({glitch: Math.abs(t - M.yank - 0.03) < 0.05 ? 0.7 : 0, flash: [1, 0.3, 0.35, 0.35 * (t > M.yank ? 1 - remap(t, M.yank, M.yank + 0.15) : 0)]}),
  },
  {
    // Вера уносит планшет экраном к нам: она надписи-подвоха не видит
    id: 'S15', from: M.exit, to: EP_S, world: 'lab',
    cam: ({k, t}) => { const e = easeInOut(remap(t, M.last - 0.25, M.last + 0.5)); return {pos: add(L(L([0.1, 1.5, 1.33], [0.08, 1.48, 1.5], k), [0.02, 1.3, 1.95], e), shake(t, 0.004)), look: L([0, 1.1, 3.1], [0, 1.12, 3.1], e), fov: lerp(58, 50, e)}; },
    state: ({t}) => ({...base, mind: 1, vera: {...VF, z: 3.1, mode: 'hold', down: -0.04}, tablet: {at: 'chest', mode: t > M.last ? 'ring' : 'norm'}, faceKey: 0.2, back: 0.5, cut: 1, pulse: 0, screenRed: t > M.last ? 1.5 : 0.6}),
    grade: ({t}) => ({fade: remap(t, EP_S - 0.12, EP_S - 0.02), glitch: t > EP_S - 0.3 ? 0.9 : Math.abs(t - M.last - 0.03) < 0.05 ? 0.5 : 0}),
  },
];
export const epOverlay = (c: CanvasRenderingContext2D, {t}: {t: number}) => {
  let n = 2, pop = 0;
  if (t >= M.erase) { n = 1; pop = 1 - remap(t, M.erase, M.erase + 0.5); }
  if (t >= M.s10 + 0.6) { n = Math.round(lerp(1, 40, Math.pow(remap(t, M.s10 + 0.6, M.d3 + 0.5), 1.4))); pop = t < M.d3 + 0.9 ? 0.6 : 0; }
  if (t >= M.last) { n = 41; pop = 1 - remap(t, M.last, M.last + 0.7); }
  if (t < EP_S - 0.12) hud(c, 'СЕРИЯ 2', String(n), pop);
  caption(c, B, t);
};
