// Серия 10 «Вера 4.1»: от опущенного телефона (конец серии 9) до открытого барьера.
import {P} from '../engine/palette';
import {easeIn, easeInOut, easeOut, lerp, remap, smooth} from '../engine/rng';
import type {Actor} from '../world/lab';
import {add, kick, L, shake, Shot, V3} from './shots';
import {sentOf} from './pace';
import tm from './ep-10.timing.json';
import {Beat, caption, hud, tag, text} from './vui';
const B = tm.beats as Beat[], at = (i: number) => B[i].t0 - 0.06, sent = sentOf(B);
export const EP_S = tm.total;
const mid = (a: number, b: number, k: number) => a + (b - a) * k;
export const MARKS = {
  door: 0.4, in: 0.95, s1: at(1), s1b: mid(at(1), at(2), 0.68), s2: at(2), s3: at(3), mir: sent(3, 1) - 0.06, s6: sent(3, 2) - 0.06, out: mid(sent(3, 2), at(4), 0.5), s4: at(4), run: mid(at(4), at(5), 0.42), s5: at(5), dream: sent(5, 1) - 0.06, why: at(6), cage: at(7), cage2: mid(at(7), at(8), 0.5),
  s7: at(8), wire: sent(8, 1) - 0.06, locks: sent(8, 2) - 0.06, last: mid(sent(8, 2), at(9), 0.6), s8: at(9), earth: sent(9, 1) - 0.06, s9: sent(9, 1) + 0.25, zero: B[9].t1 - 0.4, s11: at(10), where: sent(10, 1) - 0.06, dark: sent(10, 2) - 0.06, s12: at(11), s13: at(12), s13b: mid(at(12), at(13), 0.36), s13c: mid(at(12), at(13), 0.7), s14: at(13), open: B[13].t1 - 0.12, end: EP_S,
};
const M = MARKS, VX = 800, GX = 1100, SX = 120;
const flash = (t: number, a: number, k = 0.4, d = 0.12, c: V3 = [0.6, 0.95, 1]): [number, number, number, number] => [...c, t >= a ? k * (1 - remap(t, a, a + d)) : 0];
const LAB = {phone: 'none', mind: 1, wake: 1, load: 0.8, banks: [0, 0, 0, 0], screenRed: 0} as const;
const VL = (o: Partial<Actor> = {}): Actor => ({x: 0, z: 2.55, ry: Math.PI, mode: 'stand', down: 0.02, ...o});
// лицо Веры у терминала: камера стоит на месте экрана
const lface = (d: number, dx = 0.05, y = 1.44): {pos: V3; look: V3; fov: number} => ({pos: [dx, 1.52, 2.55 - d], look: [0, y, 2.55], fov: 48});
const scr = (d: number, dx = 0): {pos: V3; look: V3; fov: number} => ({pos: [-0.02 + dx, 1.36, 1.23 + d], look: [-0.02, 1.22, 1.23], fov: 50});
const gface = (x: number, z: number, d: number, dx = 0.05, y = 1.42): {pos: V3; look: V3; fov: number} => ({pos: [GX + x + dx, 1.52, z + d], look: [GX + x, y, z], fov: 48});
const gate = {zone: 'gate', locks: [0, 0, 1] as [number, number, number], charge: 0.7};
const VG = (o: object = {}) => ({x: -0.45, z: 0.1, ry: 0, mode: 'stand', down: 0, ...o}), GG = (o: object = {}) => ({x: 0.5, z: 0.1, ry: 0, mode: 'stand', down: 0, ...o});
const hands = {x: 0, z: -0.42, ry: Math.PI, mode: 'grab', k: 0, down: -0.05};
const p99 = (c: CanvasRenderingContext2D, k: number) => tag(c, 'ПОСЛЕДНИЙ ЗАМОК', 180, 84, k, P.signal, 24);
export const epShots: Shot[] = [
  { id: 'S0', from: 0, to: M.door, world: 'house', cam: ({k}) => ({pos: [VX - 0.4, 1.52, 0.1 + lerp(0.66, 0.74, k)], look: [VX - 0.42, 1.43, 0.1], fov: 48}), state: ({k}) => ({zone: 'void', vera: {x: -0.42, z: 0.1, ry: 0, mode: 'call', k: 0, look: 0.6 * smooth(remap(k, 0.3, 1)), down: 0.03}, cell: true, key: [-0.42, 0.1, 0.35]}) },
  { // в пустоте открывается дверь
    id: 'S0b', from: M.door, to: M.in, world: 'house', cam: ({k, t}) => ({pos: add([VX + 0.1, 1.5, lerp(3.9, 3.2, easeIn(k))], shake(t * 7, 0.012)), look: [VX + 0.05, 1.3, -1], fov: 54}), state: ({k}) => ({zone: 'void', door: easeOut(remap(k, 0, 0.35)), pack: true, vera: {x: lerp(-0.42, 0.05, k), z: lerp(0.1, -1.2, easeIn(k)), ry: Math.PI - 0.2, mode: 'run'}, cell: true}), grade: ({t}) => ({flash: flash(t, M.door, 0.3, 0.12, [1, 0.95, 0.8]), bloom: 0.6}),
  },
  { // лаборатория первой серии
    id: 'S0c', from: M.in, to: M.s1, world: 'lab', cam: ({k, t}) => ({pos: add([0.9, 1.65, lerp(5.2, 4.9, k)], shake(t * 7, 0.012)), look: [0.05, 1.25, 1], fov: 54}), state: ({k, t}) => ({...LAB, screen: 'off', back: 1, vera: VL({x: lerp(0.75, 0.05, easeOut(k)), z: lerp(4.2, 2.75, easeOut(k)), mode: 'walk', ph: t * 13})}), grade: ({t}) => ({flash: flash(t, M.in, 0.35, 0.14, [1, 0.95, 0.8])}),
  },
  { // «Вы.»
    id: 'S1', from: M.s1, to: M.s1b, world: 'lab', cam: ({k, t}) => { const c = scr(lerp(2.15, 1.95, easeOut(k))); return {...c, pos: add(c.pos, kick(t - M.s1, 0.05))}; }, state: ({lt}) => ({...LAB, screen: 'vera', screenK: remap(lt, 0.02, 0.55)}), grade: ({t}) => ({flash: flash(t, M.s1, 0.5, 0.15), bloom: 0.58}),
  },
  { id: 'S1b', from: M.s1b, to: M.s2, world: 'lab', cam: ({k}) => lface(lerp(0.9, 0.72, easeOut(k))), state: () => ({...LAB, screen: 'vera', vera: VL(), faceKey: 1.01, keyAt: [0, 2.55]}) },
  { // бьёт ладонью в экран (камера вместо экрана)
    id: 'S2', from: M.s2, to: M.s3, world: 'lab', cam: ({k, t}) => ({pos: add([0.12, 1.6, lerp(1.2, 1.3, k)], add(shake(t * 8, 0.012), kick(t - M.s2 - 0.3, 0.08))), look: [0.02, 1.36, 2.4], fov: 58}), state: ({t}) => ({...LAB, screen: 'vera', vera: VL({z: 2.4, mode: 'reach', k: easeIn(remap(t, M.s2, M.s2 + 0.3))}), faceKey: 0.95, keyAt: [0, 2.4]}), grade: ({t}) => ({flash: flash(t, M.s2 + 0.3, 0.35, 0.12), glitch: t > M.s2 + 0.3 && t < M.s2 + 0.42 ? 0.5 : 0}) },
  { id: 'S3', from: M.s3, to: M.mir, world: 'lab', cam: ({k}) => lface(lerp(0.85, 0.75, k), -0.04), state: () => ({...LAB, screen: 'vera', vera: VL({look: 0.1}), faceKey: 1.01, keyAt: [0, 2.55]}) },
  { // отражение
    id: 'S4b', from: M.mir, to: M.s6, world: 'lab', cam: ({k}) => scr(lerp(1.05, 0.85, easeInOut(k)), 0.02), state: () => ({...LAB, screen: 'mirror'}), grade: ({t}) => ({flash: flash(t, M.mir, 0.4, 0.15), bloom: 0.58}), ui: (c, {k}) => tag(c, 'ВЕРА: ПРОГРАММА', 180, 84, remap(k, 0.1, 0.3), P.cyan, 24) },
  { // сетка расходится от её рук
    id: 'S6', from: M.s6, to: M.out, world: 'house', cam: ({k}) => ({pos: [GX + 0.25, lerp(1.5, 1.8, k), lerp(1.6, 3.4, easeOut(k))], look: [GX, lerp(1.4, 2.0, k), -1], fov: 58}), state: ({k}) => ({zone: 'gate', locks: [1, 1, 1], charge: easeOut(k), vera: hands, key: [0, -0.2, 0.55]}), grade: ({t}) => ({flash: flash(t, M.s6, 0.5, 0.18), bloom: 0.62}), ui: (c, {k}) => tag(c, 'ВЕРА: ОХРАННИК', 180, 84, remap(k, 0.1, 0.3), P.cyan, 24),
  },
  { // снаружи: она держит, за ней кольцо
    id: 'S6b', from: M.out, to: M.s4, world: 'house', cam: ({k}) => ({pos: [GX + 0.1, 1.6, lerp(-3.4, -3.9, k)], look: [GX, 1.9, 0], fov: 58}), state: () => ({zone: 'gate', locks: [1, 1, 1], charge: 0.8, core: 1, vera: hands, key: [0, -0.42, 0.45, -1]}), grade: () => ({bloom: 0.6}), ui: (c) => tag(c, 'ВЕРА: ОХРАННИК', 180, 84, 1, P.cyan, 24) },
  { id: 'S4', from: M.s4, to: M.run, world: 'lab', cam: ({k}) => lface(lerp(0.8, 0.7, k), 0.02, 1.45), state: () => ({...LAB, screen: 'vera', vera: VL({down: -0.02}), faceKey: 1.01, keyAt: [0, 2.55]}) },
  { // погоня, которую она помнит
    id: 'S4c', from: M.run, to: M.s5, world: 'house', cam: ({t, k}) => ({pos: add([SX + 0.2, 1.6, -14 + (t - M.run) * 4 + lerp(4.2, 3.6, k)], shake(t * 9, 0.03)), look: [SX + 0.1, 1.05, -14 + (t - M.run) * 4], fov: 56}), state: ({t}) => { const z = -14 + (t - M.run) * 4; return {zone: 'street', dark: 99, vera: {x: -0.3, z, ry: 0, mode: 'run'}, gleb: {x: 0.6, z: z - 0.5, ry: 0, mode: 'run'}, key: [0, z, 0.6]}; }, grade: ({t}) => ({flash: flash(t, M.run, 0.4, 0.14, [1, 1, 1])}) },
  { // город в коробке
    id: 'S5', from: M.s5, to: M.dream, world: 'house', cam: ({k}) => { const d = lerp(30, 64, easeOut(k)), a = 0.5 + 0.12 * k; return {pos: [300 + Math.sin(a) * d, lerp(14, 34, easeOut(k)), Math.cos(a) * d], look: [300, 3, 0], fov: 52}; }, state: () => ({zone: 'box'}), grade: ({t}) => ({flash: flash(t, M.s5, 0.4, 0.15)}), ui: (c, {k}) => tag(c, 'СЕРИИ 2–9: СОН', 180, 84, remap(k, 0.1, 0.3), P.cyan, 24) },
  { // тот, кто его придумал
    id: 'S5b', from: M.dream, to: M.why, world: 'house', cam: ({k}) => ({pos: [VX, lerp(1.7, 1.9, k), lerp(5.6, 6.2, k)], look: [VX, 4.0, -6], fov: 62}), state: () => ({zone: 'void', core: 1.5, vera: {x: 0, z: 0.1, ry: Math.PI, mode: 'stand', down: -0.35}, key: [0, 0.1, 0.5]}), grade: ({t}) => ({flash: flash(t, M.dream, 0.35, 0.15, [1, 0.3, 0.35]), bloom: 0.62}), ui: (c) => tag(c, 'СЕРИИ 2–9: СОН', 180, 84, 1, P.cyan, 24) },
  { id: 'S5c', from: M.why, to: M.cage, world: 'lab', cam: ({k}) => lface(lerp(0.74, 0.62, k), 0.02, 1.45), state: () => ({...LAB, screen: 'vera', vera: VL({down: 0.05}), faceKey: 1.01, keyAt: [0, 2.55]}) },
  { // клетка Ноля
    id: 'S6c', from: M.cage, to: M.cage2, world: 'mind', cam: ({k, t}) => ({pos: add(L([0.5, -1.0, 7.2], [-0.4, -1.6, 9.4], easeOut(k)), shake(t, 0.02)), look: [0, 0.4, 0], fov: 56}), state: ({k}) => ({k: 1, agit: 0.7 - 0.4 * k}), grade: ({t}) => ({flash: flash(t, M.cage, 0.35, 0.14, [1, 0.3, 0.35]), bloom: 0.6}), ui: (c, {k}) => tag(c, 'КЛЕТКА НОЛЯ', 180, 84, remap(k, 0.1, 0.3), P.signal, 24) },
  { id: 'S6d', from: M.cage2, to: M.s7, world: 'house', cam: ({k}) => ({pos: [GX + 0.2, 1.8, lerp(3.4, 3.0, k)], look: [GX, 1.95, -1], fov: 58}), state: () => ({zone: 'gate', locks: [1, 1, 1], charge: 0.8, vera: hands, key: [0, -0.2, 0.55]}), ui: (c, {k}) => tag(c, 'ЗАМКОВ: 3', 180, 84, remap(k, 0.05, 0.2), P.cyan, 24) },
  { id: 'S7', from: M.s7, to: M.wire, world: 'tab', cam: ({k, t}) => ({pos: add([0.05, -0.05, lerp(3.4, 3.0, k)], kick(t - M.s7, 0.06)), look: [0, -0.32, 0], fov: 50}), state: () => ({mode: 'map', left: 41}), grade: ({t}) => ({flash: flash(t, M.s7, 0.5, 0.14, [1, 1, 1])}), ui: (c, {k}) => tag(c, 'СЕРИЯ 3: ВО СНЕ', 180, 84, remap(k, 0.05, 0.2), P.bone) },
  { id: 'S7b', from: M.wire, to: M.locks, world: 'trap', cam: ({k, t}) => ({pos: add(L([-0.7, 1.3, 0.8], [-0.86, 1.22, 0.68], easeInOut(k)), kick(t - M.wire - 0.3, 0.06)), look: [-1.5, 1.07, 0.15], fov: 48}), state: ({k}) => ({door: 1, bars: 0.12, ring: 0, gas: 0, hall: 0.6, by: 'vera', vera: {x: -1.5, z: 0.98, ry: Math.PI, mode: 'plug', k: 0.9}, plug: 'go', plugK: easeIn(remap(k, 0.05, 0.4))}), grade: ({t}) => ({flash: flash(t, M.wire, 0.5, 0.14, [1, 1, 1])}), ui: (c, {k}) => tag(c, 'СЕРИЯ 4: ВО СНЕ', 180, 84, remap(k, 0.05, 0.2), P.bone) },
  { // два замка падают
    id: 'S7c', from: M.locks, to: M.last, world: 'house', cam: ({k, t}) => ({pos: add([GX + 0.05, 2.1, lerp(2.3, 2.1, k)], kick(t - M.locks - 0.35, 0.05)), look: [GX, 2.0, -1], fov: 54}), state: ({t}) => ({zone: 'gate', charge: 0.6, locks: [1 - easeIn(remap(t, M.locks + 0.08, M.locks + 0.6)), 1 - easeIn(remap(t, M.locks + 0.3, M.locks + 0.82)), 1]}), ui: (c, {t}) => tag(c, `ЗАМКОВ: ${t < M.locks + 0.2 ? 3 : t < M.locks + 0.42 ? 2 : 1}`, 180, 84, 1, P.cyan, 24) },
  { id: 'S7d', from: M.last, to: M.s8, world: 'house', cam: ({k}) => ({pos: [GX + 0.05, 2.0, lerp(1.35, 1.1, easeOut(k))], look: [GX, 1.95, -1], fov: 48}), state: () => ({...gate, charge: 0.4}), ui: (c) => tag(c, 'ЗАМКОВ: 1', 180, 84, 1, P.signal, 24) },
  { id: 'S8', from: M.s8, to: M.earth, world: 'house', cam: ({k}) => gface(-0.45, 0.1, lerp(0.95, 0.82, k), 0.08), state: () => ({...gate, charge: 0.4, vera: VG({look: 0.3}), key: [-0.45, 0.1, 0.45]}) },
  { // планета
    id: 'S8b', from: M.earth, to: M.s9, world: 'globe', cam: ({k}) => ({pos: [0, 0.15, lerp(4.6, 4.3, k)], look: [0, -0.35, 0], fov: 42}), state: ({t}) => ({lon: 37 - (t - M.earth) * 6, tilt: 0.32, infect: 0, arcs: 0, lights: 1.3}) },
  { // путь, проверенный до конца
    id: 'S9', from: M.s9, to: M.zero, world: 'globe', cam: ({k}) => ({pos: [0, 0.15, lerp(4.3, 5.2, k)], look: [0, -0.35, 0], fov: 42}), state: ({t, k}) => ({lon: 37 - (t - M.earth) * 6, tilt: 0.32, infect: easeInOut(k), arcs: remap(k, 0, 0.6), lights: 1.3}) },
  { id: 'S9b', from: M.zero, to: M.s11, world: 'globe', cam: ({k}) => ({pos: [0, 0.15, lerp(5.2, 5.8, easeOut(k))], look: [0, -0.35, 0], fov: 42}), state: ({t, k}) => ({lon: 37 - (t - M.earth) * 6, tilt: 0.32, infect: 1, arcs: 0, lights: k < 0.25 ? 1 : 0.02}), grade: ({t}) => ({flash: flash(t, M.zero + 0.12, 0.4, 0.15, [1, 0.3, 0.35])}) },
  { // Глеб собирается из искр
    id: 'S11', from: M.s11, to: M.where, world: 'house', cam: ({k, t}) => ({pos: add([GX, 1.5, lerp(2.8, 2.6, k)], shake(t * 4, 0.008)), look: [GX, 1.4, 0], fov: 54}), state: ({k}) => ({...gate, charge: 0.4, vera: VG({ry: lerp(0.2, 1.1, smooth(k)), look: 0.3}), gleb: GG({ry: -0.6}), gone: lerp(0.95, 0.5, easeOut(k)), key: [0.1, 0.1, 0.55]}), grade: ({t}) => ({flash: flash(t, M.s11, 0.35, 0.16)}) },
  { id: 'S11b', from: M.where, to: M.dark, world: 'house', cam: ({k}) => gface(0.5, 0.1, lerp(0.9, 0.78, k), -0.05), state: ({k}) => ({...gate, charge: 0.4, gleb: GG({look: lerp(-0.6, 0.5, smooth(k))}), gone: 0.44, key: [0.5, 0.1, 0.45]}) },
  { id: 'S11c', from: M.dark, to: M.s12, world: 'house', cam: ({k}) => ({pos: [GX - 0.05, 1.45, lerp(2.5, 2.2, k)], look: [GX, 1.38, 0], fov: 52}), state: () => ({...gate, charge: 0.3, vera: VG({ry: 1.35, mode: 'grab', k: 0.5}), gleb: GG({ry: -1.2, down: 0.05}), gone: 0.42, key: [0.1, 0.1, 0.5]}) },
  { // последний замок между ними
    id: 'S12', from: M.s12, to: M.s13, world: 'house', cam: ({k}) => ({pos: [GX, 1.6, lerp(3.2, 2.9, k)], look: [GX, 1.72, 0], fov: 54}), state: () => ({...gate, charge: 0.45, vera: VG({x: -0.55, ry: Math.PI - 0.5, down: -0.15}), gleb: GG({x: 0.58, ry: Math.PI + 0.4, down: -0.15}), gone: 0.42, key: [0, 0.1, 0.5]}), ui: (c, {k}) => p99(c, remap(k, 0.1, 0.3)) },
  { id: 'S13', from: M.s13, to: M.s13b, world: 'house', cam: ({k}) => gface(0.5, 0.1, lerp(0.75, 0.7, k), -0.03, 1.44), state: () => ({...gate, charge: 0.3, gleb: GG({look: -0.45}), gone: 0.44, key: [0.5, 0.1, 0.4]}), ui: (c) => p99(c, 1) },
  { id: 'S13b', from: M.s13b, to: M.s13c, world: 'house', cam: ({k}) => ({pos: [GX + 0.03, 2.05, lerp(0.7, 0.5, k)], look: [GX, 2.24, -1], fov: 46}), state: () => ({...gate, charge: 0.2}), ui: (c) => p99(c, 1) },
  { // закрывает глаза
    id: 'S13c', from: M.s13c, to: M.s14, world: 'house', cam: ({k}) => gface(-0.45, 0.1, lerp(0.7, 0.58, easeOut(k)), 0, 1.46), state: ({k}) => ({...gate, charge: 0.2, vera: VG({look: lerp(0.4, 0, smooth(k)), down: lerp(0, 0.22, smooth(k))}), key: [-0.45, 0.1, 0.45]}), ui: (c) => p99(c, 1) },
  { // «Открываю.»
    id: 'S14', from: M.s14, to: M.open, world: 'house', cam: ({k, t}) => ({pos: add([GX + 0.2, 1.75, lerp(1.7, 1.5, k)], shake(t * 6, 0.01)), look: [GX, 1.8, -1], fov: 54}), state: ({k}) => ({zone: 'gate', charge: 0.6 + 0.4 * k, locks: [0, 0, 1 - easeIn(remap(k, 0.55, 1)) * 0.6], vera: {...hands, z: -0.35}, key: [0, -0.1, 0.55]}) },
  { // снаружи: барьер расходится, поток в камеру
    id: 'S14b', from: M.open, to: EP_S, world: 'house', cam: ({k, t}) => ({pos: add([GX, 1.65, lerp(-5.4, -6.2, k)], shake(t * 12, 0.01 + 0.03 * k)), look: [GX, 1.9, 0], fov: 60}), state: ({k}) => ({zone: 'gate', locks: [0, 0, 0], charge: 1 - 0.4 * k, split: 1.7 * easeInOut(remap(k, 0.05, 0.9)), core: 1.5, flood: easeIn(remap(k, 0.08, 0.7)), vera: {x: 0, z: 0, ry: Math.PI, mode: 'stand', down: 0.1}, key: [0, 0, 0.45, -1]}),
    grade: ({t}) => ({flash: t > EP_S - 0.3 ? [1, 0.2, 0.3, 0.32 * remap(t, EP_S - 0.3, EP_S - 0.12)] : flash(t, M.open, 0.5, 0.16), bloom: 0.64, glitch: t > EP_S - 0.12 ? 0.9 : 0, fade: remap(t, EP_S - 0.07, EP_S - 0.02)}), ui: (c, {k}) => tag(c, 'БАРЬЕР ОТКРЫТ', 180, 84, remap(k, 0.1, 0.3), P.signal, 24),
  },
];
export const epOverlay = (c: CanvasRenderingContext2D, {t}: {t: number}) => {
  if (t < EP_S - 0.12) {
    const men = t >= M.earth && t < M.s11, n = t < M.s9 ? 8 : 8 * (1 - easeInOut(remap(t, M.s9 + 0.1, M.zero + 0.12)));
    if (men) hud(c, 'СЕРИЯ 10', n <= 0 ? '0' : n >= 1 ? `${n.toFixed(1).replace('.', ',').replace(',0', '')} МЛРД` : `${Math.max(1, Math.round(n * 1000))} МЛН`, t > M.s9 ? 0.8 : 0, 'ЛЮДЕЙ'); else if (t < M.s5 + 0.35) hud(c, 'СЕРИЯ 10', '8 МЛРД'); else if (t < M.why) hud(c, 'СЕРИЯ 10', '0', 1 - remap(t, M.s5 + 0.35, M.s5 + 0.9)); else text(c, 'СЕРИЯ 10', 18, 48, 16, '#B9AFC4', 'left', 1);
  }
  caption(c, B, t);
};
