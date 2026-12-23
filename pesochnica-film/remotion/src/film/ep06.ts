// Серия 6 «Человек здесь один»: от листка с подписью (последний кадр серии 5) до нуля на табло.
import {easeIn, easeInOut, easeOut, lerp, remap, smooth} from '../engine/rng';
import {SHEET_AT} from '../world/trap';
import type {Actor} from '../world/lab';
import {add, kick, L, shake, Shot, V3} from './shots';
import {curve, sentOf, timer} from './pace';
import tm from './ep-06.timing.json';
import {Beat, caption, hud, tag} from './vui';
const B = tm.beats as Beat[], at = (i: number) => B[i].t0 - 0.06, sent = sentOf(B);
export const EP_S = tm.total;
const mid = (a: number, b: number, k: number) => a + (b - a) * k;
export const MARKS = {
  wall: 0.42, s1: at(1), s2: at(2), s2b: mid(at(2), at(3), 0.6), s3: at(3), open: sent(3, 1) - 0.06, s4: at(4), s4b: mid(at(4), at(5), 0.5), s5: at(5), one: mid(at(5), at(6), 0.5), s6: at(6), s7: at(7), rose: sent(7, 1) - 0.06,
  s8: at(8), s9: at(9), yours: sent(9, 1) - 0.06, s10: at(10), blank: mid(at(10), at(11), 0.5), s11: at(11), go: sent(11, 1) - 0.06, s12: at(12), scan: mid(at(12), at(13), 0.42),
  s13: at(13), human: sent(13, 1) - 0.06, s14: at(14), zero: mid(at(14), at(15), 0.36), alone: mid(at(14), at(15), 0.62), s15: at(15), s16: at(16), last: B[16].t1 - 0.02, end: EP_S,
};
const M = MARKS;
const flash = (t: number, a: number, k = 0.4, d = 0.12): [number, number, number, number] => [1, 0.3, 0.35, t >= a ? k * (1 - remap(t, a, a + d)) : 0];
const LAB = {screen: 'off', screenRed: 0, phone: 'none', mind: 1, wake: 1, load: 0.8, banks: [0, 0, 0.3, 0.5]} as const;
const banks = (a: number, b: number) => [0, 0, a, b];
const tface = (x: number, z: number, d: number, dx = 0.1): {pos: V3; look: V3; fov: number} => ({pos: [x + dx, 1.52, z + d], look: [x, 1.38, z], fov: 48});
const TR = {door: 1, bars: 0, ring: 0, gas: 0, hall: 0.6, plug: 'in', hot: 0.6, mon: 'ring'} as const;
// у выхода: Вера слева, Глеб справа, оба лицом в зал
const VZ = -8.0, GZ = -8.2;
const lface = (x: number, z: number, d: number, dx = 0.1, y = 1.36): {pos: V3; look: V3; fov: number} => ({pos: [x + dx, 1.52, z + d], look: [x, y, z], fov: 46});
const V = (o: Partial<Actor> = {}): Actor => ({x: -0.5, z: VZ, ry: 0, mode: 'stand', down: 0.02, ...o});
const G = (o: Partial<Actor> = {}): Actor => ({x: 0.5, z: GZ, ry: 0, mode: 'stand', down: 0.02, ...o});
const key = (x: number, z: number, k = 0.35) => ({faceKey: k, keyAt: [x, z] as [number, number]});
const gz = (t: number) => curve([[M.s5, -3.6], [M.s8, -4.6], [M.s11, -5.8], [M.s13, -6.6], [EP_S, -7.2]], t);
export const epShots: Shot[] = [
  { // последний кадр серии 5: листок, за ним кольцо
    id: 'S0', from: 0, to: M.wall, world: 'trap',
    cam: ({k, t}) => { const [x, y] = SHEET_AT; return {pos: add(L([x, y + 0.1, 0.86], [x, y + 0.26, 0.5], easeIn(k)), shake(t * 5, 0.006)), look: L([x, y + 0.12, -0.3], [x, y + 0.38, -0.56], easeIn(k)), fov: 50}; },
    state: () => ({sheet: 'close', signed: true, sheetRing: 1, mon: 'ring', ring: 0}), grade: ({t}) => ({flash: flash(t, 0, 0.4), bloom: 0.6}),
  },
  { // двое перед кольцом
    id: 'S0b', from: M.wall, to: M.s1, world: 'trap',
    cam: ({k, t}) => ({pos: add([-0.18, 1.42, lerp(3.35, 3.1, easeOut(k))], shake(t, 0.006)), look: [-0.22, 1.66, 0], fov: 58}),
    state: () => ({...TR, vera: {x: -0.55, z: 0.7, ry: Math.PI, mode: 'stand', down: -0.12}, gleb: {x: 0.22, z: 0.7, ry: Math.PI, mode: 'stand', down: -0.12}}),
  },
  { id: 'S1', from: M.s1, to: M.s2, world: 'trap', cam: ({k, t}) => { const c = tface(0.45, 1.2, lerp(1.2, 1.08, k)); return {...c, pos: add(c.pos, shake(t * 4, 0.008))}; }, state: ({k}) => ({...TR, gleb: {x: 0.45, z: 1.2, ry: 0.1, mode: 'stand', look: lerp(0.5, -0.5, smooth(remap(k, 0.35, 0.65))), down: 0}}) },
  { id: 'S2', from: M.s2, to: M.s2b, world: 'trap', cam: ({k}) => tface(-0.5, 1.2, lerp(1.0, 0.9, k), -0.08), state: ({k}) => ({...TR, vera: {x: -0.5, z: 1.2, ry: 0, mode: 'stand', look: lerp(-0.2, 0.75, smooth(remap(k, 0.4, 1))), down: 0.02}}) },
  { // взгляд друг на друга
    id: 'S2b', from: M.s2b, to: M.s3, world: 'trap', cam: ({k}) => ({pos: [-0.12, 1.5, lerp(3.35, 3.15, k)], look: [-0.14, 1.45, 0.6], fov: 54}),
    state: () => ({...TR, vera: {x: -0.5, z: 0.7, ry: 0.5, mode: 'stand', look: 0.7, down: 0}, gleb: {x: 0.24, z: 0.7, ry: -0.5, mode: 'stand', look: -0.7, down: 0}}),
  },
  { // газ выкатывается из ловушки
    id: 'S3', from: M.s3, to: M.open, world: 'trap', cam: ({k, t}) => ({pos: add([0.7, 0.95, lerp(2.5, 2.9, easeOut(k))], shake(t * 7, 0.012)), look: [0.75, 1.15, 0], fov: 60}),
    state: ({k}) => ({...TR, gas: 0.5 + 0.5 * k, jet: 1, alarm: 1}), grade: ({t}) => ({flash: flash(t, M.s3, 0.3)}), ui: (c, {k}) => tag(c, 'ГАЗ В ЗДАНИИ', 180, 84, remap(k, 0.1, 0.25)),
  },
  { // бегут прочь от газа
    id: 'S3b', from: M.open, to: M.s4, world: 'trap', cam: ({k, t}) => ({pos: add([0.05, 1.3, lerp(3.3, 3.35, k)], shake(t * 10, 0.02)), look: [0.05, 1.25, 0.5], fov: 62}),
    state: ({k}) => ({...TR, gas: 1, jet: 1, alarm: 1, vera: {x: -0.4, z: lerp(0.7, 1.75, k), ry: 0, mode: 'run'}, gleb: {x: 0.5, z: lerp(0.5, 1.55, k), ry: 0, mode: 'run'}}),
  },
  {
    id: 'S4', from: M.s4, to: M.s4b, world: 'lab', cam: ({t}) => { const z = -1.6 - (t - M.s4) * 4.2; return {pos: add([0, 0.75, z - 2.1], shake(t * 10, 0.03)), look: [0, 1.2, z], fov: 62}; },
    state: ({t}) => { const z = -1.6 - (t - M.s4) * 4.2; return {...LAB, banks: [0.3, 0.5, 0.5, 0.5], gasZ: z + 2.0, vera: {x: -0.38, z, ry: Math.PI, mode: 'walk', ph: t * 15}, gleb: {x: 0.42, z: z + 0.3, ry: Math.PI, mode: 'walk', ph: t * 15 + 1.5}, ...key(0, z, 0.3)}; },
  },
  {
    id: 'S4b', from: M.s4b, to: M.s5, world: 'lab', cam: ({t}) => { const z = -4.4 - (t - M.s4b) * 4.2; return {pos: add([0.05, 1.45, z + 2.6], shake(t * 10, 0.03)), look: [0, 1.4, z - 3], fov: 58}; },
    state: ({t}) => { const z = -4.4 - (t - M.s4b) * 4.2; return {...LAB, board: 1, banks: banks(0.5, 0.6), vera: {x: -0.38, z, ry: Math.PI, mode: 'walk', ph: t * 15}, gleb: {x: 0.42, z: z + 0.3, ry: Math.PI, mode: 'walk', ph: t * 15 + 1.5}}; },
  },
  { // закрытая дверь и табло
    id: 'S5', from: M.s5, to: M.one, world: 'lab', cam: ({k, t}) => ({pos: add([0, 1.5, lerp(-5.0, -5.3, easeOut(k))], shake(t * 4, 0.008)), look: [0, 1.95, -10], fov: 56}),
    state: () => ({...LAB, board: 1, banks: banks(0.3, 0.4), vera: V({ry: Math.PI, down: -0.2}), gleb: G({ry: Math.PI, mode: 'reach', k: 0.9, down: -0.3})}),
  },
  { id: 'S5b', from: M.one, to: M.s6, world: 'lab', cam: ({k, t}) => ({pos: add([0, 2.4, lerp(-6.45, -6.7, k)], kick(t - M.one, 0.06)), look: [0, 2.8, -10], fov: 56}), state: () => ({...LAB, board: 1, banks: banks(0.1, 0.25)}), grade: ({t}) => ({flash: [1, 0.8, 0.5, t >= M.one ? 0.3 * (1 - remap(t, M.one, M.one + 0.12)) : 0]}) },
  { id: 'S6', from: M.s6, to: M.s7, world: 'lab', cam: ({k}) => lface(-0.5, VZ, lerp(1.0, 1.18, k), 0.2), state: () => ({...LAB, board: 1, vera: V({ry: 0.15, look: 0.55}), ...key(-0.5, VZ)}) },
  { id: 'S7', from: M.s7, to: M.rose, world: 'lab', cam: ({k, t}) => { const c = lface(0.5, GZ, lerp(1.2, 1.1, k), -0.2); return {...c, pos: add(c.pos, shake(t * 4, 0.008))}; }, state: () => ({...LAB, board: 1, gleb: G({ry: -0.15, look: -0.5}), ...key(0.5, GZ)}) },
  { // между ними пустой пол, над ними единица
    id: 'S7b', from: M.rose, to: M.s8, world: 'lab', cam: ({k}) => ({pos: [0, 1.2, lerp(-4.3, -4.55, k)], look: [0, 1.85, -10], fov: 56}),
    state: () => ({...LAB, board: 1, banks: banks(0.3, 0.45), vera: V({x: -0.55, ry: 1.2, look: 0.3}), gleb: G({x: 0.55, z: VZ, ry: -1.2, look: -0.3, mode: 'hands', k: 0.5})}),
  },
  { id: 'S8', from: M.s8, to: M.s9, world: 'lab', cam: ({k}) => lface(-0.5, VZ, lerp(0.95, 0.85, k), 0.1), state: () => ({...LAB, board: 1, vera: V({look: 0.3}), ...key(-0.5, VZ)}) },
  { id: 'S9', from: M.s9, to: M.yours, world: 'lab', cam: () => lface(0.5, GZ, 1.05, -0.1), state: () => ({...LAB, board: 1, gleb: G({look: -0.3, down: -0.03}), ...key(0.5, GZ)}) },
  { id: 'S9b', from: M.yours, to: M.s10, world: 'lab', cam: ({k}) => lface(0.5, GZ, lerp(0.85, 0.75, k), -0.05, 1.42), state: () => ({...LAB, board: 1, gleb: G({look: -0.25, down: 0.03}), ...key(0.5, GZ)}) },
  { id: 'S10', from: M.s10, to: M.blank, world: 'lab', cam: ({k}) => lface(-0.5, VZ, lerp(0.8, 0.66, easeOut(k)), 0.04, 1.44), state: ({k}) => ({...LAB, vera: V({look: lerp(0.3, 0, smooth(k))}), ...key(-0.5, VZ, 0.32)}) },
  { // пустота вместо воспоминания
    id: 'S10b', from: M.blank, to: M.s11, world: 'lab', cam: ({k}) => ({pos: [-0.25, 1.3, lerp(VZ + 1.7, VZ + 3.2, easeInOut(k))], look: [-0.25, lerp(1.35, 1.75, k), VZ], fov: 54}), state: () => ({...LAB, board: 1, load: 0, banks: [0, 0, 0, 0], vera: V({down: 0.25}), ...key(-0.5, VZ, 0.25)}), grade: () => ({saturation: 0.7}),
  },
  { id: 'S11', from: M.s11, to: M.go, world: 'lab', cam: () => lface(-0.5, VZ, 1.0, 0.15), state: ({k}) => ({...LAB, board: 1, vera: V({look: lerp(0, -0.8, smooth(remap(k, 0, 0.6))), down: 0.15}), ...key(-0.5, VZ)}) },
  { // газ уже рядом
    id: 'S11b', from: M.go, to: M.s12, world: 'lab', cam: ({k, t}) => ({pos: add([0.05, 1.25, -9.75], shake(t * 6, 0.01)), look: [0, 1.15, lerp(-6.6, -6.4, k)], fov: 64}),
    state: ({t}) => ({...LAB, banks: banks(0.6, 0.5), gasZ: gz(t), vera: V({x: -0.42, z: -7.5, ry: Math.PI - 0.5, look: -0.4, mode: 'reach', k: 0.8}), gleb: G({x: 0.45, z: -7.4, ry: Math.PI + 0.2}), ...key(0, -8, 0.15)}),
  },
  { // сканер: сверху вниз
    id: 'S12', from: M.s12, to: M.scan, world: 'lab', cam: ({k}) => ({pos: [-0.12, 1.55, lerp(-5.6, -5.9, k)], look: [0, 1.75, -10], fov: 54}),
    state: ({k}) => ({...LAB, board: 1, banks: banks(0.15, 0.3), gleb: G({x: 0, z: -8.9, ry: Math.PI, down: 0}), scan: 1 - 0.35 * k}), ui: (c, {k}) => tag(c, 'ПРОВЕРКА', 180, 84, remap(k, 0.1, 0.3), '#4DFFB0'),
  },
  {
    id: 'S12b', from: M.scan, to: M.s13, world: 'lab', cam: ({k}) => ({pos: [0.02, 1.48, lerp(-9.78, -9.7, k)], look: [0, 1.4, -8.9], fov: 62}),
    state: ({k}) => ({...LAB, banks: banks(0.3, 0.2), gleb: G({x: 0, z: -8.9, ry: Math.PI, down: 0, look: 0.06 * Math.sin(k * 30)}), scan: lerp(1, 0.35, k)}),
  },
  { // дверь открылась
    id: 'S13', from: M.s13, to: M.human, world: 'lab', cam: ({k, t}) => ({pos: add([0, 1.5, -5.7], kick(t - M.s13 - 0.1, 0.08)), look: [0, 1.75, -10], fov: 56}),
    state: ({t, k}) => ({...LAB, board: 1, door: 0.75 * easeOut(remap(t, M.s13 + 0.05, M.s13 + 0.35)), vera: V({x: -0.72, z: -7.9, ry: Math.PI}), gleb: G({x: 0.12, z: lerp(-8.9, -9.3, k), ry: Math.PI, mode: 'hands', k: smooth(remap(k, 0.3, 0.7))})}),
  },
  { id: 'S13b', from: M.human, to: M.s14, world: 'lab', cam: ({k, t}) => ({pos: add([0.0, 1.45, lerp(-7.6, -7.9, k)], shake(t * 8, 0.015)), look: [0, 1.35, -11], fov: 58}), state: ({k}) => ({...LAB, board: 1, door: 0.8, gleb: G({x: 0.05, z: lerp(-9.3, -10.9, k), ry: Math.PI, mode: 'walk', ph: k * 11})}) },
  { // 1 → 0
    id: 'S14', from: M.s14, to: M.alone, world: 'lab', cam: ({k, t}) => ({pos: add([0, 2.45, lerp(-6.4, -6.75, easeOut(k))], kick(t - M.zero, 0.07)), look: [0, 2.82, -10], fov: 56}),
    state: ({t}) => ({...LAB, door: 0.8, board: t < M.zero ? 1 : 0, boardHit: t >= M.zero ? 1 - remap(t, M.zero, M.zero + 0.12) : 0, banks: banks(0.05, 0.12)}), grade: ({t}) => ({flash: flash(t, M.zero, 0.45, 0.18)}),
  },
  { // она стоит внутри, а людей ноль
    id: 'S14b', from: M.alone, to: M.s15, world: 'lab', cam: ({k}) => ({pos: [0, 1.3, lerp(-5.5, -5.1, easeOut(k))], look: [0, 1.85, -10], fov: 56}), state: () => ({...LAB, board: 0, door: 0.8, banks: banks(0.12, 0.15), vera: V({x: -0.3, z: -7.7, ry: Math.PI, down: -0.32})}),
  },
  { id: 'S15', from: M.s15, to: M.s16, world: 'lab', cam: ({k, t}) => ({pos: add([0.1, 1.5, lerp(-8.3, -8.5, k)], shake(t * 5, 0.01)), look: [0.1, 1.35, -11], fov: 50}), state: () => ({...LAB, board: 0, door: 0.8, gleb: G({x: 0.1, z: -10.7, ry: 0, mode: 'hands', k: 0.35}), ...key(0.1, -10.7, 0.2)}) },
  { id: 'S16', from: M.s16, to: M.last, world: 'lab', cam: ({k}) => ({...lface(-0.3, -7.9, lerp(0.8, 0.7, k), 0.05, 1.42)}), state: ({t, k}) => ({...LAB, board: 0, door: 0.8, gasZ: gz(t) + 1.6, vera: V({x: -0.3, z: -7.9, look: lerp(-0.15, 0.1, k), down: 0.02}), ...key(-0.3, -7.9, 0.33)}) },
  { // последний кадр: ноль над ней
    id: 'S16b', from: M.last, to: EP_S, world: 'lab', cam: ({k}) => ({pos: [-0.12, 1.35, lerp(-6.0, -6.35, k)], look: [-0.02, 2.0, -10], fov: 56}), state: () => ({...LAB, board: 0, door: 0.8, banks: banks(0.05, 0.08), vera: V({x: -0.3, z: -8.1, ry: Math.PI, down: -0.05}), gleb: G({x: 0.22, z: -10.9, ry: 0})}),
    grade: ({t}) => ({glitch: t > EP_S - 0.12 ? 0.9 : 0, fade: remap(t, EP_S - 0.07, EP_S - 0.02)}),
  },
];
const GAS: [number, number][] = [[M.s3, 40], [M.s4, 36], [M.s5, 31], [M.s6, 27], [M.s7, 23], [M.s8, 19], [M.s9, 16], [M.s10, 14], [M.s11, 11], [M.s12, 9], [M.s13, 5], [M.s14, 4]];
export const epOverlay = (c: CanvasRenderingContext2D, {t}: {t: number}) => {
  if (t < EP_S - 0.12) { hud(c, 'СЕРИЯ 6', '90 000'); if (t >= M.s3 && t < M.s14) timer(c, curve(GAS, t), t, 12); }
  caption(c, B, t);
};
