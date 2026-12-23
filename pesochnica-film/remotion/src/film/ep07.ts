// Серия 7 «Квартира 41»: от нуля на табло (конец серии 6) до города в коробке песочницы.
import {P} from '../engine/palette';
import {easeIn, easeInOut, easeOut, lerp, remap, smooth} from '../engine/rng';
import {DOOR, HOLE_X} from '../world/house';
import {add, kick, L, shake, Shot, V3} from './shots';
import {curve, num, sentOf, timer} from './pace';
import tm from './ep-07.timing.json';
import {Beat, caption, hud, tag} from './vui';
const B = tm.beats as Beat[], at = (i: number) => B[i].t0 - 0.06, sent = sentOf(B);
export const EP_S = tm.total;
const mid = (a: number, b: number, k: number) => a + (b - a) * k;
export const MARKS = {
  street: 0.78, run: sent(0, 1) - 0.06, s1: at(1), s2: at(2), zero: mid(at(2), sent(2, 1), 0.45), one: sent(2, 1) - 0.06, s3: at(3), apt: sent(3, 1) - 0.06, s4: at(4), forty: sent(4, 1) - 0.08, s5: at(5), s5b: mid(at(5), at(6), 0.42),
  s6: at(6), s6b: mid(at(6), at(7), 0.55), s7: at(7), s8: at(8), window: sent(8, 1) - 0.06, s9: at(9), s9b: mid(at(9), at(10), 0.58), s10: at(10), grab: mid(at(10), at(11), 0.5), s11: at(11), s11b: mid(at(11), at(12), 0.55),
  s12: at(12), hit1: at(12) + 0.28, s12b: at(12) + 0.62, hit2: at(12) + 0.86, s13: at(13), s14: at(14), wall: sent(14, 1) - 0.06, s15: at(15), side: sent(15, 1) - 0.06, far: B[15].t1 - 0.35, end: EP_S,
};
const M = MARKS, X = HOLE_X;
const flash = (t: number, a: number, k = 0.4, d = 0.12, c: V3 = [1, 0.3, 0.35]): [number, number, number, number] => [...c, t >= a ? k * (1 - remap(t, a, a + d)) : 0];
const LAB = {screen: 'off', screenRed: 0, phone: 'none', mind: 1, wake: 1, load: 0.8, board: 0} as const;
const Z = (t: number) => -14 - t * 4.6; // бегут по улице
const SX = 120, ST = 60;
const street = (t: number) => ({zone: 'street', dark: Z(t) + lerp(30, 9, remap(t, M.street, M.s3))});
const stepY = (z: number) => 0.17 * Math.max(0, -z / 0.3 + 0.5);
const up = (t: number, a: number) => -(t - a) * 1.9;
// лицо в коридоре: камера со стороны стены
const face = (x: number, z: number, d: number, dx = 0.1, y = 1.38): {pos: V3; look: V3; fov: number} => ({pos: [x + dx, 1.5, z - d], look: [x, y, z], fov: 48});
const lights = (t: number) => (t > M.s9 && Math.sin(t * 41) + Math.sin(t * 27) > 1.2 ? 0.35 : 1);
const hall = (t: number) => ({zone: 'hall', lamp: t < M.hit2 ? lights(t) : 0.1, hole: t < M.hit2 ? -1 : t - M.hit2, crack: t >= M.hit1 ? 1 : 0, ring: t >= M.s9 ? 1 : 0, ext: t >= M.grab && t < M.s13 ? 'vera' : t >= M.s13 ? 'none' : 'wall'});
const doorCam = (x: number, z = 2.3): V3 => [x, 1.5, z];
export const epShots: Shot[] = [
  { // последний кадр серии 6 оживает: Вера выбегает под нулём
    id: 'S0', from: 0, to: M.street, world: 'lab', cam: ({k, t}) => ({pos: add([-0.05, 1.35, lerp(-6.35, -7.2, easeIn(k))], shake(t * 8, 0.015)), look: [-0.02, 2.0 - 0.35 * k, -10], fov: 56}),
    state: ({k, t}) => ({...LAB, door: 0.8, banks: [0, 0, 0.05, 0.08], vera: {x: lerp(-0.3, 0.05, k), z: lerp(-8.1, -10.9, easeIn(k)), ry: Math.PI, mode: 'walk', ph: t * 15}, gleb: {x: 0.3, z: lerp(-10.9, -11.2, k), ry: k < 0.5 ? 0 : Math.PI, mode: 'stand'}}),
  },
  { // улица: свет гаснет за спиной
    id: 'S0b', from: M.street, to: M.run, world: 'house', cam: ({t}) => ({pos: add([SX + 0.2, 1.0, Z(t) - 3.0], shake(t * 10, 0.03)), look: [SX, 1.7, Z(t) + 1], fov: 62}),
    state: ({t}) => ({...street(t), vera: {x: -0.42, z: Z(t), ry: Math.PI, mode: 'run'}, gleb: {x: 0.5, z: Z(t) + 0.35, ry: Math.PI, mode: 'run'}, key: [0, Z(t) - 2.4, 1.1]}), ui: (c, {k}) => tag(c, 'СВЕТ ГАСНЕТ', 180, 84, remap(k, 0.1, 0.35)),
  },
  { id: 'S0c', from: M.run, to: M.s1, world: 'house', cam: ({k, t}) => ({pos: add([SX - 0.3, lerp(3.4, 2.6, k), Z(t) + 4.2], shake(t * 8, 0.02)), look: [SX, 1.4, Z(t) - 6], fov: 60}), state: ({t}) => ({...street(t), vera: {x: -0.42, z: Z(t), ry: Math.PI, mode: 'run'}, gleb: {x: 0.5, z: Z(t) + 0.35, ry: Math.PI, mode: 'run'}, key: [0, Z(t) + 1.4, 1]}) },
  { id: 'S1', from: M.s1, to: M.s2, world: 'house', cam: ({t}) => ({pos: add([SX + 0.35, 1.5, Z(t) - 1.25], shake(t * 10, 0.02)), look: [SX + 0.42, 1.36, Z(t)], fov: 50}), state: ({t}) => ({...street(t), gleb: {x: 0.42, z: Z(t), ry: Math.PI, mode: 'run', look: 0.45}, key: [0.42, Z(t) - 2.0, 1]}) },
  { id: 'S2', from: M.s2, to: M.zero, world: 'house', cam: ({t}) => ({pos: add([SX - 0.35, 1.5, Z(t) - 1.15], shake(t * 10, 0.02)), look: [SX - 0.42, 1.36, Z(t)], fov: 50}), state: ({t}) => ({...street(t), vera: {x: -0.42, z: Z(t), ry: Math.PI, mode: 'run'}, key: [-0.42, Z(t) - 2.0, 1.1]}) },
  { id: 'S2z', from: M.zero, to: M.one, world: 'lab', cam: () => ({pos: [0, 2.45, -6.5], look: [0, 2.82, -10], fov: 56}), state: () => ({...LAB, door: 0.8, banks: [0, 0, 0.05, 0.1]}), grade: ({t}) => ({flash: flash(t, M.zero, 0.35)}) },
  { id: 'S2b', from: M.one, to: M.s3, world: 'house', cam: ({t}) => ({pos: add([SX - 0.3, 1.5, Z(t) - 0.95], shake(t * 10, 0.02)), look: [SX - 0.42, 1.4, Z(t)], fov: 48}), state: ({t}) => ({...street(t), vera: {x: -0.42, z: Z(t), ry: Math.PI, mode: 'run', look: -0.35}, key: [-0.42, Z(t) - 2.0, 1.1]}) },
  { // лестница
    id: 'S3', from: M.s3, to: M.apt, world: 'house', cam: ({t}) => { const z = up(t, M.s3); return {pos: add([ST + 0.2, stepY(z) + 1.2, z + 2.6], shake(t * 10, 0.025)), look: [ST, stepY(z) + 1.9, z - 2], fov: 60}; },
    state: ({t}) => { const z = up(t, M.s3); return {zone: 'stairs', vera: {x: -0.35, z, ry: Math.PI, mode: 'run', drop: -stepY(z)}, gleb: {x: 0.45, z: z + 0.6, ry: Math.PI, mode: 'run', drop: -stepY(z + 0.6)}}; },
  },
  {
    id: 'S3b', from: M.apt, to: M.s4, world: 'house', cam: ({t}) => { const z = -2.4 + up(t, M.apt); return {pos: add([ST + 0.1, stepY(z) + 2.2, z - 2.1], shake(t * 10, 0.025)), look: [ST, stepY(z) + 1.05, z], fov: 60}; },
    state: ({t}) => { const z = -2.4 + up(t, M.apt); return {zone: 'stairs', vera: {x: -0.35, z, ry: Math.PI, mode: 'run', drop: -stepY(z)}, gleb: {x: 0.45, z: z + 0.6, ry: Math.PI, mode: 'run', drop: -stepY(z + 0.6)}}; },
  },
  { // номера летят: 38 → 39
    id: 'S4', from: M.s4, to: M.forty, world: 'house', cam: ({k, t}) => { const x = lerp(DOOR(37) - 0.2, DOOR(39), easeOut(remap(k, 0, 0.75))); return {pos: add(doorCam(x, 2.2), shake(t * 8, 0.012)), look: [x + 0.05, 1.5, 0], fov: 50}; }, state: ({t}) => hall(t),
  },
  { id: 'S4b', from: M.forty, to: M.s5, world: 'house', cam: ({k, t}) => { const x = lerp(DOOR(39) + 0.5, DOOR(40), easeOut(remap(k, 0, 0.4))); return {pos: add(doorCam(x, 1.9), kick(t - M.forty - 0.2, 0.04)), look: [x, 1.55, 0], fov: 50}; }, state: ({t}) => hall(t) },
  { // а дальше ничего
    id: 'S5', from: M.s5, to: M.s5b, world: 'house', cam: ({k}) => { const x = lerp(0.2, X + 0.1, easeInOut(k)); return {pos: [x, 1.5, 2.2], look: [x, 1.5, 0], fov: 52}; }, state: ({t}) => hall(t),
  },
  {
    id: 'S5b', from: M.s5b, to: M.s6, world: 'house', cam: ({k}) => ({pos: [1.05, 1.45, lerp(3.25, 3.4, k)], look: [1.05, 1.42, 0], fov: 60}), state: ({t}) => ({...hall(t), vera: {x: 1.5, z: 1.0, ry: Math.PI, mode: 'stand', down: 0}, gleb: {x: 0.62, z: 1.2, ry: Math.PI, mode: 'stand', down: 0}}),
  },
  { id: 'S6', from: M.s6, to: M.s6b, world: 'house', cam: ({k, t}) => ({pos: add([1.35, 1.5, lerp(2.3, 2.1, k)], shake(t * 7, 0.012)), look: [X, 1.45, 0.2], fov: 52}), state: ({t}) => ({...hall(t), vera: {x: X + 0.12 * Math.sin(t * 5), z: 0.5, ry: Math.PI, mode: 'bang', k: 0.5 + 0.5 * Math.sin(t * 13)}}) },
  { id: 'S6b', from: M.s6b, to: M.s7, world: 'house', cam: ({k}) => ({pos: [X + 0.75, 1.55, lerp(0.3, 0.24, k)], look: [X, 1.4, 0.52], fov: 60}), state: ({t}) => ({...hall(t), vera: {x: X, z: 0.55, ry: Math.PI, mode: 'bang', k: 0.5 + 0.5 * Math.sin(t * 13), look: 0.25}, key: [X, 0.55, 0.25]}) },
  { id: 'S7', from: M.s7, to: M.s8, world: 'house', cam: ({k}) => face(0.9, 1.4, lerp(1.2, 1.08, k)), state: ({t}) => ({...hall(t), gleb: {x: 0.9, z: 1.4, ry: Math.PI, mode: 'stand', look: -0.35, down: 0.04}, key: [0.9, 1.4, 0.3]}) },
  { id: 'S8', from: M.s8, to: M.window, world: 'house', cam: ({k}) => face(1.7, 1.3, lerp(1.0, 0.92, k)), state: ({t, k}) => ({...hall(t), vera: {x: 1.7, z: 1.3, ry: Math.PI, mode: 'stand', look: lerp(0.3, 0, smooth(k)), down: 0}, key: [1.7, 1.3, 0.3]}) },
  { // пустота вместо кухни
    id: 'S8b', from: M.window, to: M.s9, world: 'house', cam: ({k}) => face(1.7, 1.3, lerp(0.78, 0.62, easeOut(k)), 0.03, 1.44), state: ({t}) => ({...hall(t), lamp: 0.12, vera: {x: 1.7, z: 1.3, ry: Math.PI, mode: 'stand', look: 0.12 * Math.sin(t * 6), down: 0.03}, key: [1.7, 1.3, 0.26]}), grade: () => ({saturation: 0.75}),
  },
  { id: 'S9', from: M.s9, to: M.s9b, world: 'house', cam: ({k, t}) => ({pos: add([0.66, 1.56, lerp(0.85, 0.66, k)], kick(t - M.s9, 0.04)), look: [0.68, 1.55, 0], fov: 46}), state: ({t}) => hall(t), grade: ({t}) => ({flash: flash(t, M.s9, 0.3)}) },
  { id: 'S9b', from: M.s9b, to: M.s10, world: 'house', cam: ({k}) => ({pos: [0.72, 1.5, lerp(3.4, 3.25, k)], look: [0.72, 1.45, 0], fov: 62}), state: ({t}) => ({...hall(t), vera: {x: 1.2, z: 0.9, ry: Math.PI + 0.7, mode: 'stand', look: 0.2, down: 0}, gleb: {x: 0.24, z: 1.0, ry: Math.PI - 0.4, mode: 'stand', down: 0}}) },
  { id: 'S10', from: M.s10, to: M.grab, world: 'house', cam: ({k, t}) => { const c = face(1.7, 1.2, lerp(1.0, 0.86, k)); return {...c, pos: add(c.pos, shake(t * 7, 0.012))}; }, state: ({t}) => ({...hall(t), vera: {x: 1.7, z: 1.2, ry: Math.PI, mode: 'stand', look: 0.45, down: 0.02}, key: [1.7, 1.2, 0.35]}) },
  { // срывает огнетушитель
    id: 'S10b', from: M.grab, to: M.s11, world: 'house', cam: ({k, t}) => ({pos: add([2.35, 1.4, lerp(2.5, 2.3, k)], shake(t * 9, 0.015)), look: [2.45, 1.25, 0.4], fov: 54}), state: ({t, k}) => ({...hall(t), vera: {x: lerp(2.9, 2.2, easeInOut(k)), z: 0.75, ry: lerp(Math.PI, Math.PI + 0.9, k), mode: 'swing', k: 0.1}}),
  },
  { id: 'S11', from: M.s11, to: M.s11b, world: 'house', cam: ({k}) => ({pos: [0.7, 1.58, lerp(0.56, 0.42, k)], look: [0.72, 1.575, 0], fov: 46}), state: ({t}) => hall(t) },
  { id: 'S11b', from: M.s11b, to: M.s12, world: 'house', cam: ({k, t}) => ({pos: add([X + 0.3, 1.0, lerp(0.22, 0.18, k)], shake(t * 6, 0.008)), look: [X, 1.42, 1.3], fov: 58}), state: ({t, k}) => ({...hall(t), vera: {x: X, z: 1.25, ry: Math.PI, mode: 'swing', k: easeOut(k), down: 0.1}, key: [X, 1.25, 0.35]}) },
  { // удар
    id: 'S12', from: M.s12, to: M.s12b, world: 'house', cam: ({k, t}) => ({pos: add([1.15, 1.45, lerp(2.5, 2.3, k)], kick(t - M.hit1, 0.12)), look: [X, 1.4, 0], fov: 54}),
    state: ({t}) => ({...hall(t), vera: {x: X + 0.12, z: 0.78, ry: Math.PI, mode: 'swing', k: t < M.hit1 ? 1 - 1.1 * easeIn(remap(t, M.s12 + 0.08, M.hit1)) : 0.7 * easeOut(remap(t, M.hit1 + 0.05, M.s12b))}}), grade: ({t}) => ({flash: flash(t, M.hit1, 0.3, 0.1, [1, 0.9, 0.8])}),
  },
  { // второй: стена проваливается, свет гаснет, остаётся голубой
    id: 'S12b', from: M.s12b, to: M.s13, world: 'house', cam: ({k, t}) => ({pos: add([X - 0.15, 1.5, lerp(3.0, 2.6, easeInOut(k))], kick(t - M.hit2, 0.16)), look: [X, 1.42, 0], fov: 56}),
    state: ({t}) => ({...hall(t), vera: {x: X + 0.05, z: lerp(0.8, 1.2, easeOut(remap(t, M.hit2, M.s13))), ry: Math.PI, mode: 'swing', k: t < M.hit2 ? 0.7 - 0.8 * easeIn(remap(t, M.s12b, M.hit2)) : 0}}), grade: ({t}) => ({flash: flash(t, M.hit2, 0.55, 0.2, [0.6, 0.95, 1]), bloom: 0.6}),
  },
  { id: 'S13', from: M.s13, to: M.s14, world: 'house', cam: ({k}) => face(1.5, 1.35, lerp(1.15, 1.0, k)), state: ({t}) => ({...hall(t), gleb: {x: 1.5, z: 1.35, ry: Math.PI, mode: 'stand', look: 0.05, down: -0.05}}) },
  { // сквозь пролом: сетка до горизонта
    id: 'S14', from: M.s14, to: M.wall, world: 'house', cam: ({k}) => ({pos: [X, 1.45, lerp(1.9, 0.45, easeInOut(k))], look: [X, lerp(1.4, 1.9, k), -6], fov: 58}), state: ({t}) => hall(t), grade: () => ({bloom: 0.62}), ui: (c, {k}) => tag(c, 'СЕТЕВОЙ БАРЬЕР', 180, 84, remap(k, 0.3, 0.5), P.cyan),
  },
  { id: 'S14b', from: M.wall, to: M.s15, world: 'house', cam: ({k}) => face(1.75, 1.2, lerp(1.0, 0.85, k), 0.06, 1.4), state: ({t}) => ({...hall(t), vera: {x: 1.75, z: 1.2, ry: Math.PI, mode: 'stand', look: 0, down: 0}}) },
  { // снаружи, из пустоты: двое в проломе
    id: 'S15', from: M.s15, to: M.side, world: 'house', cam: ({k}) => ({pos: [X + 0.1, 1.5, lerp(-1.6, -2.1, k)], look: [X, 1.35, 0.6], fov: 56}), state: ({t}) => ({...hall(t), vera: {x: X - 0.34, z: 0.55, ry: Math.PI, mode: 'stand', down: 0}, gleb: {x: X + 0.4, z: 0.6, ry: Math.PI, mode: 'stand', look: 0.6, down: 0}}),
  },
  { id: 'S15b', from: M.side, to: M.far, world: 'house', cam: ({k}) => ({pos: [X + 0.1, lerp(1.5, 1.8, k), lerp(-2.2, -7.5, easeIn(k))], look: [X, 1.35, 0.6], fov: 56}), state: ({t}) => ({...hall(t), vera: {x: X - 0.34, z: 0.55, ry: Math.PI, mode: 'stand', down: 0}, gleb: {x: X + 0.4, z: 0.6, ry: Math.PI, mode: 'stand', look: 0.4, down: 0}}) },
  { // весь город в коробке
    id: 'S16', from: M.far, to: EP_S, world: 'house', cam: ({k}) => { const e = easeOut(k), d = lerp(24, 66, e), a = 0.5 + 0.12 * k; return {pos: [300 + Math.sin(a) * d, lerp(12, 34, e), Math.cos(a) * d], look: [300, lerp(5, 8, e), 0], fov: 52}; }, state: () => ({zone: 'box'}),
    grade: ({t}) => ({flash: flash(t, M.far, 0.35, 0.15, [0.6, 0.95, 1]), bloom: 0.6, glitch: t > EP_S - 0.12 ? 0.9 : 0, fade: remap(t, EP_S - 0.07, EP_S - 0.02)}),
  },
];
const cnt = (n: number) => (n < 1e5 ? num(n) : n >= 1.5e6 ? '2 МЛН' : '1 МЛН');
const DARK: [number, number][] = [[M.street, 40], [M.s2, 36], [M.s3, 33], [M.s4, 28], [M.s5, 24], [M.s6, 21], [M.s7, 18], [M.s9, 13], [M.s10, 10], [M.s11, 8], [M.s12, 3], [M.hit2, 0]];
export const epOverlay = (c: CanvasRenderingContext2D, {t}: {t: number}) => {
  if (t < EP_S - 0.12) { const u = remap(t, M.street, M.s3); hud(c, 'СЕРИЯ 7', cnt(lerp(90000, 2e6, u * u)), u > 0 && u < 1 ? 0.8 : 0); if (t >= M.street && t < M.hit2 + 0.4) timer(c, curve(DARK, t), t, 12); }
  caption(c, B, t);
};
