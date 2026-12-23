// Серия 3 «Сорок одна цель». Границы — из таймингов голоса; картинка меняется раз в ~1 с, интервалы неровные.
import {P} from '../engine/palette';
import {clamp, easeIn, easeInOut, easeOut, lerp, remap, smooth} from '../engine/rng';
import {add, kick, L, shake, Shot, V3} from './shots';
import tm from './ep-03.timing.json';
import {Beat, caption, hud, tag, text} from './vui';
const B = tm.beats as Beat[], at = (i: number) => B[i].t0 - 0.06;
export const EP_S = tm.total;
const sent = (i: number, n: number) => {
  const b = B[i], ss = b.ss ?? [], p = b.say.split(/(?<=[.!?…])\s+/);
  if (n === 0) return b.t0;
  if (ss.length === p.length - 1) return ss[n - 1];
  const len = p.map((x) => x.length + 4), tot = len.reduce((a, x) => a + x, 0);
  return b.t0 + (len.slice(0, n).reduce((a, x) => a + x, 0) / tot) * (b.t1 - b.t0);
};
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const tap1 = sent(3, 1) - 0.02, die1 = tap1 + 0.32, p1 = sent(4, 1) - 0.06, p2 = sent(4, 2) - 0.06, lastTap = B[9].t1 - 0.12, smash = at(14) + 0.55;
export const MARKS = {
  face0: sent(0, 1) - 0.08, s1: at(1), s2: at(2), split: mix(at(2), at(3), 0.45), s3: at(3), tap1, die1, p0: at(4), p1, p2,
  k0: mix(at(4), p1, 0.55), k1: mix(p1, p2, 0.55), k2: mix(p2, at(5), 0.5), s5: at(5), s6: at(6), rush: mix(at(6), at(7), 0.42), s7: at(7), ghost: at(7) + 0.42, s8: at(8), who: sent(8, 1) - 0.05 > at(8) + 0.2 ? sent(8, 1) - 0.05 : mix(at(8), at(9), 0.35),
  s9: at(9), see: sent(9, 1) - 0.06, lastTap, s10: at(10), ex: at(10) + 0.42, s11: at(11), guard: sent(11, 1) - 0.06, s12: at(12), s13: at(13), word: B[13].t1 - 0.62, s14: at(14), crash: at(14) + 0.28, r0: smash + 0.3, r1: 0, r2: 0,
  s15: at(15), lift: sent(15, 1) - 0.08, empty: sent(15, 2) - 0.1, end: EP_S,
};
const M = MARKS;
{ const a = M.r0, d = (M.s15 - a) / 3; M.r1 = a + d; M.r2 = a + 2 * d; }

// Проход между стойками: Вера впереди, Глеб догоняет
const AISLE = {banks: [0.12, 0.2, 0.26, 0.2], screen: 'off', screenRed: 0, mind: 0, phone: 'none', load: 1} as const;
const VZ = -2.4;
const walkZ = (t: number) => -4.6 + (t - M.s1) * 1.25;
const vera = (o: object = {}) => ({x: -0.12, z: VZ, ry: 0, mode: 'work', ...o}) as const;
const tap = (t: number, bpm = 5) => Math.pow(Math.max(0, Math.sin(t * bpm * Math.PI)), 6);
// лицо крупно; x — сдвиг камеры
const close = (x: number, z: number, d: number, o: {dx?: number; y?: number; fov?: number} = {}): {pos: V3; look: V3; fov: number} => ({pos: [x + (o.dx ?? 0.12), 1.5 + (o.y ?? 0), z + d], look: [x, 1.36, z], fov: o.fov ?? 46});
const tabCam = (x: number, y: number, d: number, k: number, o: {tx?: number; ty?: number} = {}): {pos: V3; look: V3; fov: number} => ({pos: [x + 0.12 * (1 - k), y - 0.25, d], look: [o.tx ?? x, (o.ty ?? y) - 0.42, 0], fov: 50});
const X = 14;
const DEV: Record<number, (k: number) => {pos: V3; look: V3; fov: number}> = {
  0: (k) => ({pos: [lerp(0.35, 0.5, k), 1.05, lerp(2.15, 1.85, k)], look: [0.55, 0.52, 0.3], fov: 48}),
  1: (k) => ({pos: [X + 0.1, 1.4, lerp(2.0, 1.7, k)], look: [X, 1.16, 0], fov: 50}),
  2: (k) => ({pos: [2 * X, 1.75, lerp(2.3, 2.0, k)], look: [2 * X, 2.2, -0.5], fov: 50}),
  4: (k) => ({pos: [4 * X + 0.1, 1.35, lerp(2.4, 2.1, k)], look: [4 * X, 1.12, 0], fov: 52}),
};
// устройство: знак горит → удар → экран мёртв
const kill = (id: string, set: number, from: number, to: number, die: number): Shot => ({
  id, from, to, world: 'dev', cam: ({k, t}) => { const c = DEV[set](k); return {...c, pos: add(c.pos, kick(t - die, 0.05))}; },
  state: ({t}) => ({set, k: 1, open: 0, empty: true, ring: t < die ? 1 : 0, dead: t >= die}),
  grade: ({t}) => ({flash: [0.7, 0.95, 1, t >= die ? 0.4 * (1 - remap(t, die, die + 0.12)) : 0], glitch: Math.abs(t - die) < 0.04 ? 0.8 : 0}),
});
const relight = (id: string, set: number, from: number, to: number): Shot => ({
  id, from, to, world: 'dev', cam: ({k, t}) => { const c = DEV[set](k); return {...c, pos: add(c.pos, kick(t - from, 0.04))}; },
  state: () => ({set, k: 1, open: 0, empty: true, ring: 1.3}), grade: ({t}) => ({flash: [1, 0.15, 0.3, 0.3 * (1 - remap(t, from, from + 0.1))]}),
});
const left = (t: number) => {
  if (t < M.tap1) return 41;
  if (t < M.k0) return 40;
  if (t < M.k1) return 31;
  if (t < M.k2) return 22;
  if (t < M.rush) return 12;
  if (t < M.s7) return Math.round(lerp(12, 3, easeOut(remap(t, M.rush, M.s7 - 0.12))));
  if (t < M.s9) return Math.max(2, 3 - Math.floor(remap(t, M.s8, M.s9) * 1.4));
  return t < M.lastTap ? 1 : 0;
};
export const epShots: Shot[] = [
  {
    // первый кадр: город в красных целях, камера падает на карту
    id: 'S0', from: 0, to: M.face0, world: 'tab',
    cam: ({k, t}) => { const e = easeOut(remap(k, 0, 0.5)); return {pos: add(L([0.7, 1.0, 5.6], [0.05, -0.05, 3.1], e), shake(t, 0.01)), look: L([0, -0.1, 0], [0, -0.32, 0], e), fov: 50}; },
    state: ({t}) => ({mode: 'map', left: Math.round(lerp(6, 41, remap(t, 0, 0.45)))}),
    grade: ({t}) => ({flash: [1, 0.15, 0.25, 0.3 * (1 - remap(t, 0, 0.12))]}),
  },
  {
    id: 'S0b', from: M.face0, to: M.s1, world: 'lab',
    cam: ({k}) => close(-0.12, VZ, lerp(1.25, 1.02, easeOut(k)), {dx: 0.16}),
    state: ({t}) => ({...AISLE, vera: vera({down: t < M.face0 + 0.45 ? 0.34 : 0.02}), tablet: {at: 'work', mode: 'map', glow: 1.6}, faceKey: 0.35, keyAt: [-0.12, VZ]}),
  },
  {
    id: 'S1', from: M.s1, to: M.s2, world: 'lab',
    cam: ({k, t}) => { const z = walkZ(t); return {pos: add([lerp(0.95, 0.7, k), 1.5, z + 2.5], shake(t * 3, 0.012)), look: [0.12, 1.12, z], fov: 56}; },
    state: ({t}) => { const z = walkZ(t), ph = t * 8.5; return {...AISLE, vera: {x: -0.32, z, ry: 0, mode: 'walkwork', ph}, gleb: {x: 0.52, z: z - 0.75 + 0.4 * remap(t, M.s1, M.s2), ry: 0, mode: 'walk', ph: ph + 1, look: 0.4}, tablet: {at: 'work', mode: 'map', glow: 1.4}, faceKey: 0.35, keyAt: [0, z]}; },
  },
  {
    id: 'S2', from: M.s2, to: M.s3, world: 'tab',
    cam: ({k, t}) => ({...tabCam(0.09, 0.2, lerp(2.0, 1.45, easeInOut(k)), k), pos: add([0.13, 0.1, lerp(2.0, 1.45, easeInOut(k))], add(shake(t * 6, 0.004 + 0.008 * k), kick(t - M.split, 0.05))), look: [0.09, 0.06, 0]}),
    state: ({t}) => ({mode: 'map', left: 41, sel: 0, split: t < M.split ? 0 : easeOut(remap(t, M.split, M.split + 0.4))}),
    grade: ({t}) => ({glitch: Math.abs(t - M.split) < 0.05 ? 0.7 : 0}),
  },
  { // «Лифт.» — знак горит над дверями
    id: 'S3', from: M.s3, to: M.tap1 - 0.16, world: 'dev', cam: ({k}) => DEV[2](k), state: () => ({set: 2, k: 1, open: 0, empty: true, ring: 1.2}),
  },
  { // удар пальцем
    id: 'S3b', from: M.tap1 - 0.16, to: M.die1 - 0.06, world: 'tab',
    cam: ({k, t}) => ({pos: add([0.25, -0.15, lerp(2.7, 2.5, k)], kick(t - M.tap1, 0.06)), look: [0.05, -0.28, 0], fov: 50}),
    state: ({t}) => ({mode: 'map', left: left(t), sel: 40, finger: 0.35 + 0.65 * easeIn(remap(t, M.tap1 - 0.16, M.tap1)), hit: t < M.tap1 ? 0 : 1 - remap(t, M.tap1, M.tap1 + 0.26)}),
    grade: ({t}) => ({flash: [0.8, 0.97, 1, t >= M.tap1 ? 0.35 * (1 - remap(t, M.tap1, M.tap1 + 0.1)) : 0]}),
  },
  kill('S3c', 2, M.die1 - 0.06, M.p0, M.die1 + 0.06),
  kill('S4a', 4, M.p0, M.p1, M.k0),
  kill('S4b', 1, M.p1, M.p2, M.k1),
  kill('S4c', 0, M.p2, M.s5, M.k2),
  {
    id: 'S5', from: M.s5, to: M.s6, world: 'lab',
    cam: ({k, t}) => ({pos: add(L([0.3, 1.52, VZ + 1.35], [0.38, 1.5, VZ + 1.0], easeInOut(k)), shake(t, 0.006)), look: [0.42, 1.36, VZ - 0.35], fov: 48}),
    state: ({t}) => ({...AISLE, vera: vera({x: -0.3, k: tap(t)}), gleb: {x: 0.42, z: VZ - 0.35, ry: 0, mode: 'stand', look: -0.35 + 0.3 * smooth(remap(t, M.s5 + 0.7, M.s5 + 1.2)), down: 0.22 - 0.2 * smooth(remap(t, M.s5 + 0.7, M.s5 + 1.2))}, tablet: {at: 'work', mode: 'map', glow: 1.3, left: left(t)}, faceKey: 0.35, keyAt: [0.42, VZ - 0.35]}),
  },
  {
    id: 'S6', from: M.s6, to: M.rush, world: 'lab',
    cam: ({k, t}) => { const c = close(-0.12, VZ, lerp(0.98, 0.88, k), {dx: -0.12}); return {...c, pos: add(c.pos, shake(t * 4, 0.006))}; },
    state: ({t}) => ({...AISLE, vera: vera({k: tap(t, 7), down: 0.24}), tablet: {at: 'work', mode: 'map', glow: 2, left: left(t)}, faceKey: 0.3, keyAt: [-0.12, VZ]}),
  },
  { // точки сыплются под пальцем
    id: 'S6b', from: M.rush, to: M.s7, world: 'tab',
    cam: ({k, t}) => ({pos: add([-0.15, -0.1, lerp(3.2, 2.7, k)], shake(t * 9, 0.012)), look: [0, -0.3, 0], fov: 50}),
    state: ({t}) => { const u = (t * 9) % 1; return {mode: 'map', left: left(t), sel: Math.max(0, left(t) - 1), finger: 0.55 + 0.45 * Math.abs(Math.cos(u * Math.PI)), hit: 1 - u}; },
  },
  { // Вера отвернулась: кольцо на планшете видит только зритель
    id: 'S7', from: M.s7, to: M.s8, world: 'lab',
    cam: ({k}) => ({pos: L([0.1, 1.42, VZ + 1.35], [-0.02, 1.32, VZ + 1.05], easeInOut(k)), look: [-0.1, 1.17, VZ], fov: 50}),
    state: ({t}) => ({...AISLE, banks: [0.06, 0.1, 0.14, 0.1], vera: vera({mode: 'hold', look: 0.95, down: 0.02}), tablet: {at: 'show', mode: t > M.ghost && t < M.s8 - 0.14 ? 'ring' : 'map', left: 3, glow: t > M.ghost ? 1.6 : 0.4}, faceKey: 0.3, keyAt: [-0.12, VZ]}),
    grade: ({t}) => ({glitch: Math.abs(t - M.ghost) < 0.05 || Math.abs(t - M.s8 + 0.14) < 0.03 ? 0.45 : 0}),
  },
  {
    id: 'S8', from: M.s8, to: M.who, world: 'lab',
    cam: ({k}) => ({pos: [0.5, 1.5, VZ + lerp(0.8, 0.72, k)], look: [0.42, 1.38, VZ - 0.35], fov: 46}),
    state: () => ({...AISLE, gleb: {x: 0.42, z: VZ - 0.35, ry: 0, mode: 'stand', look: -0.2, down: 0.03}, faceKey: 0.4, keyAt: [0.42, VZ - 0.35]}),
  },
  { // палец Глеба на планшет: наезд
    id: 'S8b', from: M.who, to: M.s9, world: 'lab',
    cam: ({k, t}) => ({pos: add(L([0.3, 1.5, VZ + 1.9], [0.12, 1.38, VZ + 1.45], easeInOut(k)), shake(t, 0.005)), look: L([0.14, 1.22, VZ], [0.06, 1.14, VZ + 0.3], easeInOut(k)), fov: 50}),
    state: ({k, t}) => ({...AISLE, vera: vera({mode: 'hold', down: 0.28}), gleb: {x: 0.52, z: VZ + 0.3, ry: -1.45, mode: 'reach', k: easeOut(remap(k, 0.05, 0.35)), down: 0.15}, tablet: {at: 'show', mode: 'map', left: left(t), glow: 1.2}, faceKey: 0.35, keyAt: [0.1, VZ]}),
  },
  {
    id: 'S9', from: M.s9, to: M.see, world: 'lab',
    cam: ({k}) => close(-0.12, VZ, lerp(0.95, 0.8, easeOut(k)), {dx: 0.05}),
    state: () => ({...AISLE, vera: vera({down: 0.2}), tablet: {at: 'work', mode: 'map', glow: 2.2, left: 1}, faceKey: 0.3, keyAt: [-0.12, VZ]}),
  },
  {
    id: 'S9b', from: M.see, to: M.s10, world: 'tab',
    cam: ({k, t}) => ({pos: add(L([0.25, 0.05, 2.5], [0.12, 0.12, 1.75], easeInOut(k)), kick(t - M.lastTap, 0.08)), look: L([0.09, -0.1, 0], [0.09, 0.02, 0], k), fov: 50}),
    state: ({t}) => ({mode: 'map', left: left(t), sel: 0, finger: 0.1 + 0.55 * easeOut(remap(t, M.see, M.see + 0.3)) + 0.35 * easeIn(remap(t, M.lastTap - 0.14, M.lastTap)), hit: t < M.lastTap ? 0 : 1 - remap(t, M.lastTap, M.lastTap + 0.25)}),
    grade: ({t}) => ({flash: [0.85, 0.97, 1, t >= M.lastTap ? 0.7 * (1 - remap(t, M.lastTap, M.lastTap + 0.16)) : 0]}),
  },
  { id: 'S10', from: M.s10, to: M.ex, world: 'tab', cam: ({k}) => ({pos: [0, -0.05, lerp(3.2, 3.3, k)], look: [0, -0.32, 0], fov: 50}), state: () => ({mode: 'dark', left: 0}) },
  {
    id: 'S10b', from: M.ex, to: M.s11, world: 'lab',
    cam: ({k}) => close(-0.12, VZ, lerp(1.1, 1.16, k), {dx: 0.1}),
    state: ({k}) => ({...AISLE, vera: vera({mode: 'hold', down: lerp(0.18, -0.12, smooth(k))}), tablet: {at: 'work', mode: 'off', glow: 0}, faceKey: 0.3, keyAt: [-0.12, VZ]}),
  },
  {
    id: 'S11', from: M.s11, to: M.guard, world: 'tab',
    cam: ({k, t}) => ({pos: add([0, 0.0, lerp(2.9, 2.55, k)], kick(t - M.s11, 0.12)), look: [0, -0.22, 0], fov: 50}),
    state: ({k}) => ({mode: 'ring', k: 0.6 + 0.4 * remap(k, 0, 0.3)}),
    grade: ({t}) => ({flash: [1, 0.12, 0.27, 0.75 * (1 - remap(t, M.s11, M.s11 + 0.18))], bloom: 0.65}),
  },
  {
    id: 'S11b', from: M.guard, to: M.s12, world: 'tab',
    cam: ({k}) => ({pos: L([0.2, 0.25, 1.7], [0, -0.05, 3.2], easeOut(remap(k, 0.05, 0.75))), look: L([0.1, 0.1, 0], [0, -0.32, 0], easeOut(remap(k, 0.05, 0.75))), fov: 50}),
    state: ({k}) => ({mode: 'shields', k: remap(k, 0, 0.6)}),
  },
  {
    id: 'S12', from: M.s12, to: M.s13, world: 'lab',
    cam: ({k, t}) => { const c = close(-0.12, VZ, lerp(0.92, 1.12, easeOut(k)), {dx: 0.18}); return {...c, pos: add(c.pos, shake(t * 7, 0.01))}; },
    state: ({t}) => ({...AISLE, mind: 1, wake: remap(t, M.s12, M.s13), vera: vera({mode: 'hold', down: 0.12 + 0.1 * Math.sin(t * 13), look: 0.12 * Math.sin(t * 9)}), tablet: {at: 'work', mode: 'ring', glow: 2.6}, faceKey: 0.3, keyAt: [-0.12, VZ]}),
  },
  {
    id: 'S13', from: M.s13, to: M.s14, world: 'tab',
    cam: ({k, t}) => ({pos: add([0, 0.12, lerp(3.2, 2.75, easeInOut(k))], kick(t - M.s13, 0.08)), look: [0, 0.02 - 0.16, 0], fov: 50}),
    state: ({t}) => ({mode: 'word', k: t < M.word ? 0.5 * remap(t, M.s13, M.word) : 0.55 + 0.45 * remap(t, M.word, M.s14)}),
    grade: ({t}) => ({glitch: Math.abs(t - M.word) < 0.06 ? 0.7 : 0, bloom: 0.6}),
  },
  { // планшет и телефон об пол
    id: 'S14', from: M.s14, to: M.r0, world: 'tab',
    cam: ({t}) => ({pos: add([30.4, 2.9, 3.2], add(kick(t - M.crash, 0.2), kick(t - M.crash - 0.3, 0.1))), look: [30.1, -0.3, 0.35], fov: 56}),
    state: ({t}) => ({mode: 'smash', fall: t - M.s14, k: 1}),
    grade: ({t}) => ({flash: [1, 0.5, 0.5, t >= M.crash ? 0.6 * (1 - remap(t, M.crash, M.crash + 0.12)) : 0]}),
  },
  relight('S14a', 4, M.r0, M.r1), relight('S14b', 1, M.r1, M.r2), relight('S14c', 0, M.r2, M.s15),
  {
    id: 'S15', from: M.s15, to: M.lift, world: 'lab',
    cam: ({k}) => ({pos: [0.36, 1.5, VZ + lerp(0.85, 0.7, easeOut(k))], look: [0.42, 1.38, VZ - 0.35], fov: 46}),
    state: () => ({...AISLE, mind: 1, wake: 1, gleb: {x: 0.42, z: VZ - 0.35, ry: 0, mode: 'stand', look: 0.45, down: -0.02}, faceKey: 0.4, keyAt: [0.42, VZ - 0.35]}),
  },
  {
    id: 'S15b', from: M.lift, to: EP_S, world: 'dev',
    cam: ({t}) => { const e = easeInOut(remap(t, M.lift, M.empty)), o = easeIn(remap(t, M.empty, EP_S)); return {pos: add(L(L([2 * X + 0.02, 1.75, 3.6], [2 * X, 1.6, 3.1], e), [2 * X, 1.45, 1.75], o), kick(t - M.empty, 0.06)), look: L([2 * X, 1.65, -0.6], [2 * X, 1.12, -0.8], o), fov: 54}; },
    state: ({t}) => ({set: 2, k: 1, ring: 1, crew: true, text: t < M.empty ? String(Math.min(9, 5 + Math.floor(remap(t, M.lift, M.empty) * 4.99))) : undefined, open: easeInOut(remap(t, M.empty, EP_S - 0.25)), cabRing: 1}),
    grade: ({t}) => ({glitch: t > EP_S - 0.12 ? 0.9 : 0, fade: remap(t, EP_S - 0.07, EP_S - 0.02), bloom: 0.6}),
  },
];
// Таймер: опорные точки из сценария, между ними идёт быстрее реального времени
const CLOCK: [number, number][] = [[0, 60], [M.face0, 60], [M.s2, 52], [M.s3, 44], [M.p0, 38], [M.s5, 31], [M.s6, 19], [M.s7, 14], [M.s8, 10], [M.s9, 6], [M.lastTap, 1], [M.lastTap + 0.15, 0]];
const clock = (t: number) => { let i = 0; while (i < CLOCK.length - 1 && t >= CLOCK[i + 1][0]) i++; const a = CLOCK[i], b = CLOCK[i + 1]; return b ? lerp(a[1], b[1], clamp((t - a[0]) / (b[0] - a[0]))) : 0; };
export const epOverlay = (c: CanvasRenderingContext2D, {t}: {t: number}) => {
  if (t < EP_S - 0.12) {
    if (t < M.s11) { const n = left(t), hit = [M.tap1, M.k0, M.k1, M.k2, M.lastTap].reduce((a, h) => (t >= h ? Math.max(a, 1 - remap(t, h, h + 0.35)) : a), t > M.rush && t < M.s7 ? 0.7 : 0); hud(c, 'СЕРИЯ 3', String(t < 0.45 ? Math.round(lerp(6, 41, t / 0.45)) : n), hit, 'ЦЕЛЕЙ'); }
    else { const u = remap(t, M.crash, M.s15), n = Math.round(lerp(41, 1200, u * u)); hud(c, 'СЕРИЯ 3', n > 999 ? '1 200' : String(n), u > 0 && u < 1 ? 0.8 : 0); }
    if (t < M.ex) {
      const v = clock(t), s = Math.ceil(v - 0.001), hot = v <= 15, blink = hot && Math.floor(t * 6) % 2 === 0;
      text(c, `00:${String(Math.min(59, s)).padStart(2, '0')}`.replace('00:59', v > 59.5 ? '01:00' : '00:59'), 180, 41, 32, hot ? (blink ? '#FFE3C8' : P.signal) : P.bone, 'center', 2);
    }
  }
  tag(c, 'ОХРАНА ГОРОДА: 0', 180, 84, t < M.s12 ? remap(t, M.guard + 0.5, M.guard + 0.7) : 0);
  caption(c, B, t);
};
