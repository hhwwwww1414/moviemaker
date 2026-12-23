// Серия 9 «Кто такой Глеб»: от застывших 22:47 (конец серии 8) до собственного голоса в трубке.
import {P} from '../engine/palette';
import {easeIn, easeInOut, easeOut, lerp, remap, smooth} from '../engine/rng';
import {add, kick, L, shake, Shot, V3} from './shots';
import {curve, sentOf} from './pace';
import tm from './ep-09.timing.json';
import {Beat, caption, hud, tag, text} from './vui';
const B = tm.beats as Beat[], at = (i: number) => B[i].t0 - 0.06, sent = sentOf(B);
export const EP_S = tm.total;
const mid = (a: number, b: number, k: number) => a + (b - a) * k;
export const MARKS = {
  tile: 0.42, hand: mid(0.42, sent(0, 1), 0.5), fast: sent(0, 1) - 0.06, s1: at(1), s2: at(2), dock: sent(2, 1) - 0.06, s3: at(3), s4: at(4), stay: sent(4, 1) - 0.06, s5: at(5), s5b: mid(at(5), at(6), 0.5), s6: at(6), s7: at(7), bar: sent(7, 1) - 0.06,
  s8: at(8), s9: at(9), you: mid(at(9), at(10), 0.5), gone: at(10) - 0.12, s10: at(10) + 0.42, s11: at(11), s12: at(12), s13: at(13), ans: sent(13, 1) - 0.06, any: sent(13, 2) - 0.06, s14: at(14), voice: mid(at(14), sent(14, 1), 0.55), line: sent(14, 1) - 0.06, drop: B[14].t1 - 0.1, end: EP_S,
};
const M = MARKS, VX = 800;
const flash = (t: number, a: number, k = 0.4, d = 0.12, c: V3 = [1, 0.3, 0.35]): [number, number, number, number] => [...c, t >= a ? k * (1 - remap(t, a, a + d)) : 0];
// сколько Глеба осталось, 100 → 0; тело рассыпается снизу вверх
const LEFT: [number, number][] = [[M.tile, 97], [M.s1, 88], [M.s2, 82], [M.s4, 68], [M.s6, 52], [M.s7, 42], [M.s8, 32], [M.s9, 24], [M.you, 16], [M.gone, 9], [M.s10, 0]];
const left = (t: number) => curve(LEFT, t), gone = (t: number) => (t < M.s2 ? 0.02 : lerp(0.05, 0.66, Math.pow(1 - left(t) / 100, 1.1)));
const VP = {x: -0.42, z: 0.1}, GP = {x: 0.42, z: 0.1};
const V = (o: object = {}) => ({...VP, ry: 0, mode: 'stand', down: 0, ...o}), G = (o: object = {}) => ({...GP, ry: 0, mode: 'stand', down: 0, ...o});
const face = (x: number, d: number, dx = 0.1, y = 1.4): {pos: V3; look: V3; fov: number} => ({pos: [VX + x + dx, 1.52, 0.1 + d], look: [VX + x, y, 0.1], fov: 48});
const lit = (x: number, k = 0.45) => ({key: [x, 0.1, k]}), voidS = {zone: 'void', many: 0.22};
// застывшая секунда первой серии: рука в сантиметре от телефона
const FREEZE = 4.2;
const frozen = {t: FREEZE, door: 1, screen: 'norm', mind: 0, screenRed: 0.2, faceKey: 1.01, pulse: 1, phone: 'dock', phoneFace: 0, gleb: {x: -0.55, z: 1.98, ry: Math.PI, mode: 'reach', k: 0.68, down: 0.15}} as const;
const p99 = (c: CanvasRenderingContext2D, k: number) => tag(c, '99 ИЗ 100', 180, 100, k, P.signal, 24);
export const epShots: Shot[] = [
  { id: 'S0', from: 0, to: M.tile, world: 'house', cam: ({k}) => ({pos: [500.12, -0.55, lerp(5.7, 4.9, easeIn(k))], look: [500, -0.55 + 0.35 * k, 0], fov: 50}), state: () => ({zone: 'clocks', clock: 3}), grade: () => ({bloom: 0.62}) },
  { // последний квадрат
    id: 'S0b', from: M.tile, to: M.hand, world: 'house', cam: ({k, t}) => ({pos: add([VX + 0.5, lerp(2.5, 1.9, easeOut(k)), lerp(5.2, 3.7, easeOut(k))], shake(t * 5, 0.012)), look: [VX, 1.15, 0], fov: 54}),
    state: () => ({...voidS, vera: V({ry: 0.7}), gleb: G({ry: -0.5, mode: 'sheet', down: 0.3}), goneHand: 0.25, ...lit(0, 0.6)}),
  },
  { // рука рассыпается
    id: 'S0c', from: M.hand, to: M.fast, world: 'house', cam: ({k}) => ({pos: [VX + 0.3, 1.45, lerp(1.35, 1.2, k)], look: [VX + 0.36, 1.13, 0.2], fov: 50}), state: ({k}) => ({...voidS, gleb: G({mode: 'sheet', down: 0.5}), goneHand: lerp(0.35, 0.75, k), ...lit(0.42)}), grade: ({t}) => ({flash: flash(t, M.hand, 0.3, 0.12, [0.6, 0.95, 1])}),
  },
  { id: 'S0d', from: M.fast, to: M.s1, world: 'house', cam: ({k, t}) => { const c = face(0.42, lerp(1.05, 0.9, k), -0.08); return {...c, pos: add(c.pos, shake(t * 6, 0.01))}; }, state: () => ({...voidS, gleb: G({look: -0.35}), goneHand: 0.6, ...lit(0.42)}) },
  { id: 'S1', from: M.s1, to: M.s2, world: 'house', cam: ({k, t}) => ({pos: add([VX + 0.05, 1.45, lerp(2.7, 2.4, k)], shake(t * 6, 0.012)), look: [VX, 1.3, 0], fov: 54}), state: () => ({...voidS, vera: V({ry: 1.4, mode: 'grab', k: 0.5}), gleb: G({ry: -1.1}), gone: 0.12, ...lit(-0.2, 0.6)}) },
  { id: 'S2', from: M.s2, to: M.dock, world: 'house', cam: ({k}) => face(0.42, lerp(0.95, 0.8, k), 0.04, 1.42), state: ({k}) => ({...voidS, gleb: G({look: lerp(-0.3, 0, smooth(k)), down: 0.04}), gone: 0.2, ...lit(0.42)}) },
  { // телефон на зарядке, как в первой серии
    id: 'S2b', from: M.dock, to: M.s3, world: 'lab', cam: ({k}) => ({pos: L([-0.75, 1.3, 2.75], [-0.84, 1.13, 2.35], easeInOut(k)), look: L([-0.62, 0.9, 1.4], [-0.72, 0.88, 1.42], k), fov: 44}), state: () => ({screenRed: 1.2, pulse: 1}), grade: ({t}) => ({flash: flash(t, M.dock, 0.55, 0.16, [1, 1, 1]), saturation: 0.95}), ui: (c, {k}) => tag(c, 'ПЕРВАЯ НОЧЬ', 180, 100, remap(k, 0.1, 0.3), '#FFC060'),
  },
  { id: 'S3', from: M.s3, to: M.s4, world: 'house', cam: ({k}) => face(-0.42, lerp(1.0, 0.88, k), 0.1), state: () => ({...voidS, vera: V({look: 0.4}), ...lit(-0.42)}) },
  { id: 'S4', from: M.s4, to: M.stay, world: 'house', cam: ({k}) => face(0.42, lerp(0.8, 0.68, k), 0.02, 1.44), state: ({t}) => ({...voidS, gleb: G({look: -0.1}), gone: gone(t), ...lit(0.42)}) },
  { // он всё ещё тянется
    id: 'S4b', from: M.stay, to: M.s5, world: 'lab', cam: ({k}) => ({pos: L([-1.15, 1.45, 0.3], [-1.08, 1.42, 0.45], k), look: [-0.56, 1.12, 2.35], fov: 56}), state: () => frozen, grade: ({t}) => ({flash: flash(t, M.stay, 0.6, 0.18, [1, 1, 1]), saturation: 0.85}), ui: (c, {k}) => p99(c, remap(k, 0.15, 0.35)),
  },
  { id: 'S5', from: M.s5, to: M.s5b, world: 'lab', cam: ({k}) => ({pos: L([-1.3, 1.22, 1.0], [-1.18, 1.17, 1.06], k), look: [-0.66, 1.0, 1.56], fov: 44}), state: () => frozen, grade: () => ({saturation: 0.8}), ui: (c) => p99(c, 1) },
  { id: 'S5b', from: M.s5b, to: M.s6, world: 'lab', cam: ({k}) => ({pos: L([1.5, 1.9, 4.3], [1.15, 1.8, 4.5], k), look: [-0.35, 1.0, 1.2], fov: 50}), state: () => frozen, grade: () => ({saturation: 0.8}), ui: (c) => p99(c, 1) },
  { id: 'S6', from: M.s6, to: M.s7, world: 'house', cam: ({k}) => face(-0.42, lerp(0.85, 0.7, easeOut(k)), 0.05, 1.42), state: () => ({...voidS, vera: V({look: 0.25, down: -0.05}), ...lit(-0.42, 0.5)}) },
  { id: 'S7', from: M.s7, to: M.bar, world: 'house', cam: ({k, t}) => ({pos: add([VX + 0.1, 1.5, lerp(2.5, 2.3, k)], shake(t * 6, 0.012)), look: [VX, 1.35, 0], fov: 52}), state: ({t}) => ({...voidS, vera: V({ry: 1.0}), gleb: G({ry: -0.6, look: -0.3}), gone: gone(t), ...lit(0, 0.6)}) },
  { // барьер держит красное кольцо
    id: 'S7b', from: M.bar, to: M.s8, world: 'mind', cam: ({k, t}) => ({pos: add(L([0.5, -1.0, 7.2], [-0.4, -1.6, 9.4], easeOut(k)), shake(t, 0.02)), look: [0, 0.4, 0], fov: 56}), state: ({k}) => ({k: 1, agit: 0.7 - 0.4 * k}), grade: ({t}) => ({flash: flash(t, M.bar, 0.35, 0.14, [0.6, 0.95, 1]), bloom: 0.6}), ui: (c, {k}) => tag(c, 'БАРЬЕР ДЕРЖИТ', 180, 100, remap(k, 0.1, 0.3), P.cyan),
  },
  { id: 'S8', from: M.s8, to: M.s9, world: 'house', cam: ({k, t}) => { const c = face(-0.42, lerp(0.95, 0.82, k), 0.12); return {...c, pos: add(c.pos, shake(t * 7, 0.012))}; }, state: () => ({...voidS, vera: V({look: 0.4, mode: 'shout'}), ...lit(-0.42)}) },
  { // он понял
    id: 'S9', from: M.s9, to: M.you, world: 'house', cam: ({k}) => face(0.42, lerp(0.78, 0.62, k), 0.02, 1.45), state: ({t}) => ({...voidS, gleb: G({look: lerp(-0.1, -0.3, 0.5), down: -0.03}), gone: gone(t), ...lit(0.42, 0.5)}) },
  { id: 'S9b', from: M.you, to: M.gone, world: 'house', cam: ({k}) => ({pos: [VX - 0.75, 1.62, lerp(-0.55, -0.5, k)], look: [VX + 0.42, 1.42, 0.3], fov: 50}), state: ({t}) => ({...voidS, vera: V({x: -0.36, z: 0.0, ry: 1.2}), gleb: G({x: 0.42, z: 0.35, ry: -2.0, down: -0.02}), gone: gone(t), key: [0.42, 0.3, 0.5, -1]}) },
  { // и рассыпался
    id: 'S9c', from: M.gone, to: M.s10, world: 'house', cam: ({k, t}) => ({pos: add([VX + 0.05, 1.45, lerp(2.4, 2.65, k)], kick(t - M.gone, 0.06)), look: [VX, 1.25, 0], fov: 54}), state: ({k}) => ({...voidS, vera: V({ry: 1.2, mode: 'grab', k: 1}), gleb: G({ry: -0.9}), gone: lerp(0.6, 1, easeOut(k)), pack: k > 0.6, ...lit(0, 0.6)}), grade: ({t}) => ({flash: flash(t, M.gone, 0.5, 0.2, [0.6, 0.95, 1])}),
  },
  { // остался рюкзак
    id: 'S10', from: M.s10, to: M.s11, world: 'house', cam: ({k}) => ({pos: [VX + 0.5, lerp(0.75, 0.9, k), lerp(1.75, 2.1, easeOut(k))], look: [VX + 0.38, 0.42, 0.1], fov: 50}), state: () => ({...voidS, many: 0, pack: true, ...lit(0.42, 0.3)}) },
  { id: 'S11', from: M.s11, to: M.s12, world: 'house', cam: ({k, t}) => ({pos: add([VX, lerp(1.0, 0.85, k), 2.3], shake(t * 8, 0.015)), look: [VX - 0.15, 1.35, 0], fov: 54}), state: () => ({...voidS, vera: V({mode: 'shout', down: -0.3}), pack: true, ...lit(-0.42, 0.6)}) },
  { // кольцо от края до края
    id: 'S12', from: M.s12, to: M.s13, world: 'house', cam: ({k, t}) => ({pos: add([VX, lerp(1.7, 2.1, k), lerp(6.6, 7.4, easeOut(k))], kick(t - M.s12, 0.08)), look: [VX, 4.3, -6], fov: 64}), state: () => ({zone: 'void', core: 1.7, vera: V({ry: Math.PI, down: -0.35}), pack: true}), grade: ({t}) => ({flash: flash(t, M.s12, 0.5, 0.18), bloom: 0.64}) },
  { id: 'S13', from: M.s13, to: M.ans, world: 'house', cam: ({k}) => ({pos: [500.05, -0.25, lerp(2.9, 2.6, k)], look: [500, -0.3, 0], fov: 50}), state: () => ({zone: 'clocks', phone: 2}) },
  { id: 'S13b', from: M.ans, to: M.any, world: 'house', cam: ({k, t}) => { const c = face(-0.42, lerp(1.1, 1.0, k), -0.1); return {...c, pos: add(c.pos, shake(t * 6, 0.01))}; }, state: () => ({...voidS, vera: V({mode: 'call', k: 1, look: 0.15}), cell: true, ...lit(-0.42, 0.5)}) },
  { // одна на квадрате посреди пустоты
    id: 'S13c', from: M.any, to: M.s14, world: 'house', cam: ({k}) => ({pos: [VX + 1.0, lerp(2.7, 4.4, k), lerp(4.8, 7.6, easeOut(k))], look: [VX, 0.9, 0], fov: 54}), state: () => ({zone: 'void', vera: V({mode: 'call', k: 1}), cell: true, pack: true, ...lit(-0.42, 0.4)}) },
  { id: 'S14', from: M.s14, to: M.voice, world: 'house', cam: ({k, t}) => ({pos: add([500.02, -0.22, lerp(2.6, 2.3, k)], kick(t - M.s14, 0.05)), look: [500, -0.26, 0], fov: 50}), state: () => ({zone: 'clocks', phone: 3}), grade: ({t}) => ({flash: flash(t, M.s14, 0.35, 0.14, [0.6, 0.95, 1])}) },
  { // она узнаёт голос
    id: 'S14b', from: M.voice, to: M.line, world: 'house', cam: ({k}) => face(-0.42, lerp(0.85, 0.66, easeOut(k)), 0.02, 1.44), state: () => ({...voidS, many: 0, vera: V({mode: 'call', k: 1, look: 0, down: 0}), cell: true, ...lit(-0.42, 0.45)}) },
  { id: 'S14c', from: M.line, to: M.drop, world: 'house', cam: ({k}) => ({pos: [500.02, -0.12, lerp(2.2, 1.85, k)], look: [500, -0.14, 0], fov: 50}), state: () => ({zone: 'clocks', phone: 3}) },
  { // медленно опускает телефон
    id: 'S14d', from: M.drop, to: EP_S, world: 'house', cam: ({k}) => face(-0.42, lerp(0.8, 0.62, easeInOut(k)), 0.02, 1.43), state: ({k}) => ({...voidS, many: 0, vera: V({mode: 'call', k: 1 - easeInOut(remap(k, 0.05, 0.8)), down: 0.03}), cell: true, ...lit(-0.42, lerp(0.45, 0.25, k))}),
    grade: ({t}) => ({glitch: t > EP_S - 0.12 ? 0.9 : 0, fade: remap(t, EP_S - 0.07, EP_S - 0.02)}),
  },
];
export const epOverlay = (c: CanvasRenderingContext2D, {t}: {t: number}) => {
  if (t >= M.tile && t < EP_S - 0.12) {
    hud(c, 'СЕРИЯ 9', t < M.s12 ? '300 МЛН' : '8 МЛРД', t >= M.s12 && t < M.s13 ? 0.8 : 0);
    if (t < M.s11) text(c, `ГЛЕБ: ${Math.round(left(t))}`, 180, 68, 24, left(t) < 45 ? P.signal : P.bone, 'center', 2);
  }
  caption(c, B, t);
};
