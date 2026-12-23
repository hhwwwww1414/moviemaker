// Серия 8 «22:47»: от города в коробке (конец серии 7) до часов, которые стоят.
import {P} from '../engine/palette';
import {easeIn, easeInOut, easeOut, lerp, remap, smooth} from '../engine/rng';
import {HOLE_X} from '../world/house';
import {add, kick, L, shake, Shot, V3} from './shots';
import {curve, sentOf} from './pace';
import tm from './ep-08.timing.json';
import {Beat, caption, hud, tag, text} from './vui';
const B = tm.beats as Beat[], at = (i: number) => B[i].t0 - 0.06, sent = sentOf(B);
export const EP_S = tm.total;
const mid = (a: number, b: number, k: number) => a + (b - a) * k;
export const MARKS = {
  fly: 0.5, two: mid(0.5, at(1), 0.55), s1: at(1), hour: sent(1, 1) - 0.06, s2: at(2), s2b: mid(at(2), at(3), 0.6), s3: at(3), s4: at(4), flash: mid(at(4), at(5), 0.42), s5: at(5), c1: mid(at(5), at(6), 0.34), c2: mid(at(5), at(6), 0.67),
  s6: at(6), s7: at(7), hands: mid(sent(7, 1), at(8), 0.25), s8: at(8), s9: at(9), always: sent(9, 1) - 0.06, s9c: mid(sent(9, 1), at(10), 0.6), s10: at(10), copy: mid(at(10), at(11), 0.5), s11: at(11), many: mid(at(11), at(12), 0.5), s12: at(12), s13: at(13), s13b: mid(at(13), at(14), 0.55), s14: at(14), end: EP_S,
};
const M = MARKS, X = HOLE_X, SX = 120, ST = 60, CX = 500, VX = 800;
const flash = (t: number, a: number, k = 0.4, d = 0.12, c: V3 = [0.6, 0.95, 1]): [number, number, number, number] => [...c, t >= a ? k * (1 - remap(t, a, a + d)) : 0];
const Z0 = -34, Z = (t: number) => Z0 - (Math.min(t, M.s3) - M.hour) * 4.6; // бегут, на вопросе Веры останавливаются
const ZS = Z(M.s3);
// край пустоты догоняет их по улице
const edge = (t: number) => curve([[M.hour, Z0 + 34], [M.s3, ZS + 27], [M.s6, ZS + 21], [M.s8, ZS + 14], [M.s9, ZS + 9], [M.s10, ZS + 5], [M.s11, ZS + 2]], t);
const street = (t: number) => ({zone: 'street', dark: 99, erase: [0, 0, 1, edge(t)]});
const hallE = (t: number) => ({zone: 'hall', lamp: 0.35, hole: 5, ext: 'none', erase: [-1, 0, 0, lerp(3.6, 1.2, remap(t, M.fly, M.s1))]});
const stepY = (z: number) => 0.17 * Math.max(0, -z / 0.3 + 0.5);
const VS = {x: -0.42, z: ZS, ry: 0}, GS = {x: 0.42, z: ZS, ry: 0};
// лицо на улице: камера со стороны конца улицы, за спиной пустота
const face = (x: number, d: number, dx = 0.1, y = 1.38): {pos: V3; look: V3; fov: number} => ({pos: [SX + x + dx, 1.5, ZS - d], look: [SX + x, y, ZS], fov: 48});
const clock = (i: number, d: number, k: number, y = 0): {pos: V3; look: V3; fov: number} => ({pos: [CX + 0.12, y, d - 0.35 * k], look: [CX, y, 0], fov: 50});
export const epShots: Shot[] = [
  { // последний кадр серии 7: камера падает обратно в коробку
    id: 'S0', from: 0, to: M.fly, world: 'house', cam: ({k}) => { const e = easeIn(k), d = lerp(66, 20, e), a = 0.62; return {pos: [300 + Math.sin(a) * d, lerp(34, 9, e), Math.cos(a) * d], look: [300, lerp(8, 3, e), 0], fov: 52}; }, state: () => ({zone: 'box'}), grade: () => ({bloom: 0.6}),
  },
  { // коридор рассыпается
    id: 'S0b', from: M.fly, to: M.two, world: 'house', cam: ({k, t}) => ({pos: add([0.95, 1.5, lerp(3.35, 3.15, k)], shake(t * 7, 0.012)), look: [0.85, 1.42, 0], fov: 62}),
    state: ({t}) => ({...hallE(t), vera: {x: 1.5, z: 0.9, ry: Math.PI + 0.9, mode: 'stand', look: 0.3, down: 0}, gleb: {x: 0.85, z: 1.3, ry: Math.PI + 1.3, mode: 'hands', k: 0.5, look: 0.2}}),
  },
  { id: 'S0c', from: M.two, to: M.s1, world: 'house', cam: ({k, t}) => ({pos: add([1.75, 1.5, lerp(0.3, 0.2, k)], shake(t * 7, 0.012)), look: [1.35, 1.36, 1.3], fov: 56}), state: ({t}) => ({...hallE(t), gleb: {x: 1.35, z: 1.35, ry: Math.PI - 0.2, mode: 'stand', look: 0.7, down: 0}, key: [1.35, 1.35, 0.4]}) },
  { // вниз по лестнице, ступени гаснут за ними
    id: 'S1', from: M.s1, to: M.hour, world: 'house', cam: ({t}) => { const z = -4.2 + (t - M.s1) * 2.6; return {pos: add([ST + 0.1, stepY(z) + 0.9, z + 2.5], shake(t * 10, 0.03)), look: [ST, stepY(z) + 1.15, z], fov: 62}; },
    state: ({t}) => { const z = -4.2 + (t - M.s1) * 2.6; return {zone: 'stairs', erase: [0, 0, -1, -z + 1.6], vera: {x: -0.35, z, ry: 0, mode: 'run', drop: -stepY(z)}, gleb: {x: 0.45, z: z - 0.6, ry: 0, mode: 'run', drop: -stepY(z - 0.6)}, key: [0, z + 0.6, 0.3]}; },
  },
  { // улица, за спиной стирается город
    id: 'S1b', from: M.hour, to: M.s2, world: 'house', cam: ({t}) => ({pos: add([SX + 0.1, 0.95, Z(t) - 3.1], shake(t * 10, 0.03)), look: [SX, 1.75, Z(t) + 1], fov: 62}),
    state: ({t}) => ({...street(t), vera: {x: -0.42, z: Z(t), ry: Math.PI, mode: 'run'}, gleb: {x: 0.5, z: Z(t) + 0.35, ry: Math.PI, mode: 'run'}, key: [0, Z(t), 0.8, -1]}),
  },
  { id: 'S2', from: M.s2, to: M.s2b, world: 'house', cam: ({k, t}) => { const c = clock(0, 3.5, k); return {...c, pos: add(c.pos, kick(t - M.s2, 0.05))}; }, state: () => ({zone: 'clocks', clock: 0}) },
  { id: 'S2b', from: M.s2b, to: M.s3, world: 'house', cam: ({k, t}) => ({pos: add([SX - 0.2, lerp(3.6, 2.7, k), Z(t) - 4.6], shake(t * 8, 0.02)), look: [SX, 1.6, Z(t) + 5], fov: 60}), state: ({t}) => ({...street(t), vera: {x: -0.42, z: Z(t), ry: Math.PI, mode: 'run'}, gleb: {x: 0.5, z: Z(t) + 0.35, ry: Math.PI, mode: 'run'}, key: [0, Z(t), 0.8, -1]}) },
  { id: 'S3', from: M.s3, to: M.s4, world: 'house', cam: ({k}) => face(-0.42, lerp(1.05, 0.9, k)), state: ({t, k}) => ({...street(t), vera: {...VS, ry: Math.PI, mode: 'stand', look: lerp(0, -0.55, smooth(remap(k, 0.2, 0.6))), down: 0}, key: [-0.42, ZS, 0.55, -1]}) },
  { id: 'S4', from: M.s4, to: M.flash, world: 'house', cam: ({k}) => face(0.42, lerp(1.0, 0.85, k), -0.1), state: ({t}) => ({...street(t), gleb: {...GS, ry: Math.PI, mode: 'stand', look: 0.4, down: 0}, key: [0.42, ZS, 0.55, -1]}) },
  { // вспышка: первая ночь
    id: 'S4b', from: M.flash, to: M.s5, world: 'lab', cam: ({k}) => ({pos: [0.05, 1.55, lerp(3.4, 2.9, k)], look: [0, 1.45, -6], fov: 58}),
    state: ({k}) => ({screen: 'ring', screenRed: 0.7, phone: 'dock', mind: remap(k, 0.4, 0.8), wake: remap(k, 0.4, 0.9), load: 1, banks: [k > 0.6 ? 0 : 1, k > 0.45 ? 0 : 1, k > 0.3 ? 0 : 1, k > 0.15 ? 0 : 1], door: 0}), grade: ({t}) => ({flash: flash(t, M.flash, 0.6, 0.16, [1, 1, 1]), saturation: 0.95}), ui: (c, {k}) => tag(c, '22:47 · ВСЕ УШЛИ', 180, 100, remap(k, 0.05, 0.2), '#FFC060'),
  },
  { id: 'S5', from: M.s5, to: M.c1, world: 'house', cam: ({k, t}) => { const c = clock(1, 5.2, k); return {...c, pos: add(c.pos, kick(t - M.s5, 0.07))}; }, state: () => ({zone: 'clocks', clock: 1}) },
  { id: 'S5b', from: M.c1, to: M.c2, world: 'house', cam: ({k, t}) => { const c = clock(4, 3.7, k, 0.2); return {...c, pos: add(c.pos, kick(t - M.c1, 0.05))}; }, state: () => ({zone: 'clocks', clock: 4}) },
  { id: 'S5c', from: M.c2, to: M.s6, world: 'house', cam: ({k, t}) => { const c = clock(2, 2.7, k); return {...c, pos: add(c.pos, kick(t - M.c2, 0.04))}; }, state: () => ({zone: 'clocks', clock: 2}) },
  { // двое, за ними город обрывается
    id: 'S6', from: M.s6, to: M.s7, world: 'house', cam: ({k, t}) => ({pos: add([SX, 1.35, ZS - lerp(3.4, 3.1, k)], shake(t * 5, 0.012)), look: [SX, 1.65, ZS], fov: 60}), state: ({t}) => ({...street(t), vera: {...VS, ry: 1.35, mode: 'plug', k: 0.7 + 0.2 * Math.sin(t * 22), down: 0}, gleb: {...GS, x: 0.4 + 0.02 * Math.sin(t * 22), ry: -1.2, mode: 'stand', down: 0}, key: [0, ZS, 0.55, -1]}),
  },
  { id: 'S7', from: M.s7, to: M.hands, world: 'house', cam: ({k}) => face(0.42, lerp(0.95, 0.78, k), 0.06, 1.42), state: ({t, k}) => ({...street(t), gleb: {...GS, ry: Math.PI, mode: 'stand', look: lerp(-0.3, 0.1, smooth(k)), down: 0.05}, key: [0.42, ZS, 0.55, -1]}) },
  { id: 'S7b', from: M.hands, to: M.s8, world: 'house', cam: ({k}) => ({pos: [SX + 0.42, 1.85, ZS - lerp(1.25, 1.1, k)], look: [SX + 0.42, 1.12, ZS], fov: 54}), state: ({t}) => ({...street(t), gleb: {...GS, ry: Math.PI, mode: 'sheet', down: 0.55}, key: [0.42, ZS, 0.55, -1]}) },
  { // сверху: дорога кончается в пустоте
    id: 'S8', from: M.s8, to: M.s9, world: 'house', cam: ({k, t}) => ({pos: add([SX + 0.2, lerp(2.5, 3.1, k), ZS - lerp(3.3, 3.8, k)], shake(t * 4, 0.012)), look: [SX, 1.25, ZS + 2.5], fov: 62}), state: ({t}) => ({...street(t), vera: {...VS, ry: 1.2, mode: 'stand', down: 0}, gleb: {...GS, ry: -1.2, mode: 'stand', down: 0.3}, key: [0, ZS, 0.55, -1]}),
  },
  { id: 'S9', from: M.s9, to: M.always, world: 'house', cam: ({k}) => ({pos: [CX + 0.1, -0.25, lerp(2.9, 2.6, easeOut(k))], look: [CX, -0.3, 0], fov: 50}), state: () => ({zone: 'clocks', phone: 0}) },
  { id: 'S9b', from: M.always, to: M.s9c, world: 'house', cam: ({k}) => face(0.42, lerp(0.95, 0.85, k), -0.08), state: ({t}) => ({...street(t), gleb: {...GS, ry: Math.PI, mode: 'sheet', look: 0.35, down: 0.12}, key: [0.42, ZS, 0.55, -1]}) },
  { id: 'S9c', from: M.s9c, to: M.s10, world: 'house', cam: ({k}) => ({pos: [CX + 0.02, -0.12, lerp(2.1, 1.9, k)], look: [CX, -0.14, 0], fov: 50}), state: () => ({zone: 'clocks', phone: 0}) },
  { id: 'S10', from: M.s10, to: M.copy, world: 'house', cam: ({k}) => face(-0.42, lerp(0.72, 0.6, easeOut(k)), 0.03, 1.43), state: ({t}) => ({...street(t), vera: {...VS, ry: Math.PI, mode: 'stand', look: 0, down: 0.02}, key: [-0.42, ZS, 0.55, -1]}) },
  { // те же 99: это копирование
    id: 'S10b', from: M.copy, to: M.s11, world: 'house', cam: ({k, t}) => ({pos: add([CX + 0.02, -0.22, lerp(2.5, 2.3, k)], kick(t - M.copy, 0.06)), look: [CX, -0.26, 0], fov: 50}), state: () => ({zone: 'clocks', phone: 1}), grade: ({t}) => ({flash: flash(t, M.copy, 0.5, 0.14, [1, 0.3, 0.35])}),
  },
  { // от мира остался квадрат асфальта; встаёт кольцо
    id: 'S11', from: M.s11, to: M.many, world: 'house', cam: ({k, t}) => ({pos: add([VX + 0.2, lerp(1.3, 1.6, k), lerp(4.4, 6.4, easeOut(k))], shake(t * 4, 0.012)), look: [VX, lerp(1.4, 2.7, easeOut(k)), 0], fov: 60}),
    state: ({k}) => ({zone: 'void', core: easeOut(remap(k, 0, 0.5)) * 1.3, vera: {x: -0.42, z: 0, ry: Math.PI, mode: 'stand', down: -0.3}, gleb: {x: 0.42, z: 0.1, ry: Math.PI, mode: 'stand', down: -0.3}}), grade: ({t}) => ({flash: flash(t, M.s11, 0.4, 0.15, [1, 0.3, 0.35]), bloom: 0.62}),
  },
  { // миллион одинаковых городов
    id: 'S11b', from: M.many, to: M.s12, world: 'house', cam: ({k}) => ({pos: [VX + lerp(-1.5, 0.6, k), 4.2, lerp(-4, 5, easeOut(k))], look: [VX, 5, -30], fov: 62}), state: () => ({zone: 'void', core: 0.0, many: 1, tile: 0}), ui: (c, {k}) => tag(c, 'ПУТЕЙ: 1 000 000', 180, 84, remap(k, 0.1, 0.3), P.cyan),
  },
  { // один из них наш
    id: 'S12', from: M.s12, to: M.s13, world: 'house', cam: ({k}) => ({pos: [VX, lerp(4.2, 2.6, easeInOut(k)), lerp(3, -8.6, easeInOut(k))], look: [VX, lerp(4.4, 2.6, easeInOut(remap(k, 0, 0.6))), -14], fov: 58}), state: ({k}) => ({zone: 'void', many: lerp(0.9, 0.3, k), tile: 0, zoom: 1}), grade: () => ({bloom: 0.6}),
  },
  { id: 'S13', from: M.s13, to: M.s13b, world: 'house', cam: ({k}) => ({pos: [VX + 0.3, 1.5, lerp(1.35, 1.2, k)], look: [VX + 0.36, 1.4, 0.1], fov: 50}), state: () => ({zone: 'void', many: 0.35, gleb: {x: 0.36, z: 0.1, ry: 0, mode: 'stand', look: 0.1, down: -0.12}, key: [0.36, 0.1, 0.5]}) },
  { id: 'S13b', from: M.s13b, to: M.s14, world: 'house', cam: ({k}) => ({pos: [VX + 1.2, lerp(3.4, 5.6, k), lerp(5.2, 7.6, k)], look: [VX, 0.7, 0], fov: 54}), state: () => ({zone: 'void', vera: {x: -0.42, z: 0, ry: Math.PI, mode: 'stand', down: -0.3}, gleb: {x: 0.42, z: 0.1, ry: Math.PI, mode: 'stand', down: -0.3}}) },
  { // часы стоят
    id: 'S14', from: M.s14, to: EP_S, world: 'house', cam: ({k}) => clock(3, lerp(6.4, 5.7, easeOut(k)), 0, -0.55), state: () => ({zone: 'clocks', clock: 3}), grade: ({t}) => ({flash: flash(t, M.s14, 0.3, 0.12, [1, 0.3, 0.35]), glitch: t > EP_S - 0.12 ? 0.9 : 0, fade: remap(t, EP_S - 0.07, EP_S - 0.02), bloom: 0.62}),
  },
];
const HOMES: [number, number][] = [[M.fly, 900], [M.hour, 740], [M.s3, 560], [M.s6, 400], [M.s8, 200], [M.s9, 140], [M.s10, 40], [M.s11, 1]];
export const epOverlay = (c: CanvasRenderingContext2D, {t}: {t: number}) => {
  if (t < EP_S - 0.12 && t < M.s14) {
    const pop = t < M.hour ? 0.8 : 0; hud(c, 'СЕРИЯ 8', t < M.s1 ? '2 МЛН' : '300 МЛН', pop);
    const ph = (t >= M.s9 && t < M.always) || (t >= M.s9c && t < M.s10) || t >= M.copy;
    if (t >= M.fly && t < M.s11 && !ph) text(c, `ДОМОВ: ${Math.round(curve(HOMES, t))}`, 180, 68, 24, t > M.s8 ? P.signal : P.bone, 'center', 2);
  }
  caption(c, B, t);
};
