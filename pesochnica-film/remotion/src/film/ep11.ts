// Серия 11 «И это не человек»: от открытого барьера (конец серии 10) до фразы, которой закончилась первая.
import {P} from '../engine/palette';
import {easeIn, easeInOut, easeOut, lerp, remap, smooth} from '../engine/rng';
import {add, kick, L, shake, Shot, V3} from './shots';
import {sentOf} from './pace';
import tm from './ep-11.timing.json';
import {Beat, caption, hud, tag, text} from './vui';
const B = tm.beats as Beat[], at = (i: number) => B[i].t0 - 0.06, sent = sentOf(B);
export const EP_S = tm.total;
const mid = (a: number, b: number, k: number) => a + (b - a) * k;
export const MARKS = {
  face: mid(at(0), at(1), 0.55), s1: at(1), city: mid(at(1), at(2), 0.45), pass: at(2), trap: mid(at(2), B[2].t1, 0.62), bars: B[2].t1 - 0.12, s4: B[2].t1 + 0.22, s6: at(3), n99: mid(sent(3, 1), at(4), 0.4), wide: at(4), grid0: mid(at(4), at(5), 0.42), s7: at(5), slot: mid(at(5), sent(5, 1), 0.42), s8: sent(5, 1) - 0.06,
  gone: at(6), wave: at(6) + 1.05, full: at(6) + 2.0, dark: at(6) + 2.3, s10: at(7) - 0.12, take: at(7) + 1.0, forgot: Math.max(at(7) + 1.45, sent(7, 1) - 0.06), s11: at(8), read: at(8) + 1.05, off: at(8) + 1.6, s12: at(9), pocket: sent(9, 1) - 0.06, out: sent(9, 2) - 0.06, soc: at(10), near: sent(10, 1) - 0.06, s13: at(12), spark: B[13].t0 - 0.6, iya: B[13].t0, tail: B[13].t1 + 0.7, end: EP_S,
};
const M = MARKS, VX = 800, GX = 1100, SX = 120, CX = 500;
const flash = (t: number, a: number, k = 0.4, d = 0.12, c: V3 = [0.6, 0.95, 1]): [number, number, number, number] => [...c, t >= a ? k * (1 - remap(t, a, a + d)) : 0];
const RED: V3 = [1, 0.3, 0.35], WHITE: V3 = [1, 1, 1];
const open = {zone: 'gate', locks: [0, 0, 0] as [number, number, number], charge: 0.6, split: 1.7, core: 1.5, flood: 1};
const VO = (o: object = {}) => ({x: 0, z: 0, ry: Math.PI, mode: 'stand', down: 0.1, ...o});
// лицо Веры снаружи барьера (она смотрит в сторону −z)
const vf = (d: number, dx = 0.04, y = 1.43): {pos: V3; look: V3; fov: number} => ({pos: [GX + dx, 1.52, -d], look: [GX, y, 0], fov: 48});
const vk: [number, number, number, number] = [0, 0, 0.5, -1];
const room = {door: 0, bars: 0, ring: 1.5, gas: 0, hall: 0.3, plug: 'floor'} as const;
const frozen = {t: 4.2, door: 1, screen: 'norm', mind: 0, screenRed: 0.2, faceKey: 1.01, pulse: 1, phone: 'dock', phoneFace: 0, gleb: {x: -0.55, z: 1.98, ry: Math.PI, mode: 'reach', k: 0.68, down: 0.15}} as const;
const real = {door: 1, mind: 1, wake: 1, load: 0.8, screenRed: 0.2, faceKey: 0.5, pulse: 0};
const GL = (o: object = {}) => ({x: -0.5, z: 2.35, ry: Math.PI, mode: 'stand', down: 0.05, ...o});
const p99 = (c: CanvasRenderingContext2D, k: number) => tag(c, '99 ИЗ 100', 180, 84, k, P.signal, 24);
// сто мест в телефоне: 99 красных, последнее пустое; w — голубая волна от него
const cells = (c: CanvasRenderingContext2D, t: number, w: number, shown = 1) => {
  for (let i = 0; i < 100; i++) {
    const x = i % 10, y = Math.floor(i / 10), X = 58 + x * 25, Y = 122 + y * 25, last = i === 99, d = Math.hypot(9 - x, 9 - y) / 12.8, blue = w > 0 && w >= d;
    if (i / 100 > shown && !last) continue;
    if (blue) { const e = w - d < 0.1; c.fillStyle = e ? '#E8FCFF' : P.cyan; c.fillRect(X, Y, 20, 20); }
    else if (last) { c.strokeStyle = Math.floor(t * 6) % 2 ? '#E8FCFF' : P.cyan; c.lineWidth = 2; c.strokeRect(X + 1, Y + 1, 18, 18); c.lineWidth = 1; }
    else { c.fillStyle = P.signal; c.fillRect(X, Y, 20, 20); c.fillStyle = '#7A0A22'; c.fillRect(X + 7, Y + 5, 6, 10); }
  }
};
const empty = {zone: 'void', tile: 0};
const emptyCam = {pos: [VX, 1.5, 4] as V3, look: [VX, 1.5, 0] as V3, fov: 50};
const Z = (t: number) => -14 + (t - M.s12) * 1.15; // Глеб идёт на камеру
const GW = (t: number, o: object = {}) => ({x: 0.3, z: Z(t), ry: 0, mode: 'walk', down: 0.05, ...o});
export const epShots: Shot[] = [
  { // последний кадр серии 10, поток накрывает камеру
    id: 'S0', from: 0, to: M.face, world: 'house', cam: ({k, t}) => ({pos: add([GX, 1.65, lerp(-6.2, -5.0, easeIn(k))], shake(t * 12, 0.03)), look: [GX, 1.9, 0], fov: 60}), state: () => ({...open, vera: VO(), key: [0, 0, 0.45, -1]}), grade: () => ({bloom: 0.62}), ui: (c, {t}) => tag(c, 'БАРЬЕР ОТКРЫТ', 180, 84, 1 - remap(t, M.face - 0.1, M.face), P.signal, 24) },
  { id: 'S0b', from: M.face, to: M.s1, world: 'house', cam: ({k, t}) => { const f = vf(lerp(1.0, 0.86, k), 0.1); return {...f, pos: add(f.pos, shake(t * 12, 0.012))}; }, state: () => ({...open, vera: VO({down: 0.2}), key: vk}) },
  { // не отступает
    id: 'S1', from: M.s1, to: M.city, world: 'house', cam: ({k}) => vf(lerp(0.84, 0.72, easeOut(k)), 0.02), state: ({k}) => ({...open, flood: 0.8, vera: VO({down: lerp(0.2, -0.04, smooth(remap(k, 0, 0.5)))}), key: vk}) },
  { // город-сон
    id: 'S1c', from: M.city, to: M.pass, world: 'house', cam: ({k}) => { const d = lerp(40, 64, easeOut(k)), a = 0.5 + 0.12 * k; return {pos: [300 + Math.sin(a) * d, lerp(20, 34, easeOut(k)), Math.cos(a) * d], look: [300, 3, 0], fov: 52}; }, state: () => ({zone: 'box'}), grade: ({t}) => ({flash: flash(t, M.city, 0.4, 0.14)}), ui: (c, {k}) => tag(c, 'ГОРОД: СОН', 180, 84, remap(k, 0.05, 0.2), P.cyan, 24) },
  { // кольцо проходит сквозь проём, вокруг неё
    id: 'S1b', from: M.pass, to: M.trap, world: 'house', cam: ({k, t}) => ({pos: add([GX, 1.9, lerp(-9.5, -13, easeOut(k))], shake(t * 10, 0.02 + 0.03 * k)), look: [GX, 2.0, 0], fov: 60}), state: ({k}) => ({...open, split: lerp(1.7, 3.4, easeOut(k)), coreZ: lerp(7.5, -2.2, easeIn(k)), vera: VO({down: 0}), key: vk}), grade: () => ({bloom: 0.62}), ui: (c, {k}) => tag(c, 'ВЫХОД?', 180, 84, remap(k, 0.1, 0.3), P.signal, 24) },
  { // за барьером не мир, а стальная комната
    id: 'S3b', from: M.trap, to: M.s4, world: 'trap', cam: ({k, t}) => ({pos: add([-0.4, 1.5, lerp(0.7, 0.45, easeOut(k))], add(shake(t * 8, 0.01), kick(t - M.bars, 0.1))), look: [-0.38, 1.4, -2.4], fov: 62}), state: ({t}) => ({...room, agit: 0.6, ringForm: easeOut(remap(t, M.trap, M.bars - 0.05)), bars: easeIn(remap(t, M.bars - 0.2, M.bars))}), grade: ({t}) => ({flash: flash(t, M.bars, 0.6, 0.16), bloom: 0.6}), ui: (c, {t}) => tag(c, 'ЛОВУШКА', 180, 84, remap(t, M.bars, M.bars + 0.15), P.cyan, 24) },
  { id: 'S4', from: M.s4, to: M.s6, world: 'trap', cam: ({k, t}) => ({pos: add([-0.35, 1.45, lerp(0.1, -0.05, k)], shake(t * 14, 0.02)), look: [-0.35, 1.4, -2.9], fov: 58}), state: () => ({...room, bars: 1, agit: 1.4}), grade: () => ({bloom: 0.6}), ui: (c) => tag(c, 'ЛОВУШКА', 180, 84, 1, P.cyan, 24) },
  { // настоящая рука в сантиметре от телефона
    id: 'S6', from: M.s6, to: M.n99, world: 'lab', cam: ({k}) => ({pos: L([-1.3, 1.22, 1.0], [-1.2, 1.18, 1.05], k), look: [-0.66, 1.0, 1.56], fov: 44}), state: () => frozen, grade: ({t}) => ({flash: flash(t, M.s6, 0.5, 0.15, WHITE), saturation: 0.85}), ui: (c, {k}) => tag(c, 'НА САМОМ ДЕЛЕ', 180, 84, remap(k, 0.05, 0.25), P.bone) },
  { id: 'S6b', from: M.n99, to: M.wide, world: 'house', cam: ({k, t}) => ({pos: add([CX + 0.02, -0.22, lerp(2.5, 2.2, k)], kick(t - M.n99, 0.06)), look: [CX, -0.26, 0], fov: 50}), state: () => ({zone: 'clocks', phone: 1}), grade: ({t}) => ({flash: flash(t, M.n99, 0.45, 0.14, RED)}) },
  { // настоящий Глеб всё ещё тянется
    id: 'S6d', from: M.wide, to: M.grid0, world: 'lab', cam: ({k}) => ({pos: L([1.5, 1.9, 4.3], [1.2, 1.8, 4.4], k), look: [-0.35, 0.85, 1.2], fov: 50}), state: () => frozen, grade: () => ({saturation: 0.85}), ui: (c) => tag(c, 'НА САМОМ ДЕЛЕ', 180, 84, 1, P.bone) },
  { // сто мест
    id: 'S6c', from: M.grid0, to: M.s7, world: 'house', cam: () => emptyCam, state: () => empty, ui: (c, {t, k}) => { cells(c, t, 0, easeOut(remap(k, 0, 0.5))); p99(c, 1); } },
  { id: 'S7', from: M.s7, to: M.slot, world: 'house', cam: ({k}) => vf(lerp(0.74, 0.64, k), 0.02, 1.44), state: () => ({...open, flood: 0, vera: VO({down: 0.02}), key: vk}) },
  { id: 'S7b', from: M.slot, to: M.s8, world: 'house', cam: () => emptyCam, state: () => empty, ui: (c, {t}) => { cells(c, t, 0); tag(c, 'СВОБОДНО: 1', 180, 84, 1, P.cyan, 24); } },
  { // она и огромное кольцо
    id: 'S8', from: M.s8, to: M.gone, world: 'house', cam: ({k}) => ({pos: [VX, lerp(1.7, 1.9, k), lerp(5.6, 6.2, k)], look: [VX, 4.0, -6], fov: 62}), state: ({k}) => ({zone: 'void', core: lerp(1.6, 1.0, k), vera: {x: 0, z: 0.1, ry: Math.PI, mode: 'stand', down: -0.35}, key: [0, 0.1, 0.5]}), grade: ({t}) => ({flash: flash(t, M.s8, 0.35, 0.15, RED), bloom: 0.62}) },
  { // рассыпается на голубые искры
    id: 'S9', from: M.gone, to: M.wave, world: 'house', cam: ({k}) => ({pos: [VX + 0.05, 1.5, lerp(2.3, 1.9, k)], look: [VX, 1.35, 0], fov: 52}), state: ({k}) => ({zone: 'void', vera: {x: 0, z: 0.1, ry: 0, mode: 'stand', down: lerp(0.1, -0.05, smooth(k))}, goneV: Math.max(0.01, lerp(0.05, 0.86, easeInOut(k))), key: [0, 0.1, 0.5]}), grade: () => ({bloom: 0.6}) },
  { // занимает последнее место, волна идёт по красным
    id: 'S9b', from: M.wave, to: M.dark, world: 'house', cam: () => emptyCam, state: () => empty, grade: ({t}) => ({flash: t > M.full ? [0.75, 0.97, 1, easeIn(remap(t, M.full, M.dark))] : flash(t, M.wave, 0.35, 0.14)}), ui: (c, {t}) => { cells(c, t, 0.001 + 1.12 * easeIn(remap(t, M.wave + 0.1, M.full))); tag(c, t > M.wave + 0.1 ? '100 ИЗ 100' : '99 ИЗ 100', 180, 84, 1, P.cyan, 24); } },
  { id: 'S9c', from: M.dark, to: M.s10, world: 'house', cam: () => emptyCam, state: () => empty, grade: ({k}) => ({flash: [0.75, 0.97, 1, 1 - easeOut(remap(k, 0, 0.6))], fade: remap(k, 0.2, 0.6)}) },
  { // секунда кончилась
    id: 'S10', from: M.s10, to: M.take, world: 'house', cam: ({k}) => ({pos: [CX, 0.02, lerp(3.4, 3.2, k)], look: [CX, -0.45, 0], fov: 50}), state: ({t}) => ({zone: 'clocks', clock: t < M.s10 + 0.3 ? 0 : 5}), grade: ({t}) => ({flash: flash(t, M.s10 + 0.3, 0.3, 0.12, [1, 0.8, 0.5])}), ui: (c, {t}) => tag(c, 'ПРОШЛА 1 СЕКУНДА', 180, 84, remap(t, M.s10 + 0.3, M.s10 + 0.45), P.amber, 24) },
  { // рука берёт телефон
    id: 'S10b', from: M.take, to: M.forgot, world: 'lab', cam: ({k}) => ({pos: L([-1.3, 1.24, 1.0], [-1.25, 1.3, 0.95], k), look: [-0.64, 1.04, 1.6], fov: 46}), state: ({k, t}) => ({...frozen, t, pulse: 1 - k, gleb: {...frozen.gleb, k: lerp(0.68, 1, easeOut(remap(k, 0, 0.45)))}, phone: k > 0.5 ? 'hand' : 'dock', phoneFace: k > 0.5 ? 2 : 0}) },
  { id: 'S10c', from: M.forgot, to: M.s11, world: 'lab', cam: ({k}) => ({pos: [-0.35, 1.52, lerp(1.5, 1.42, k)], look: [-0.46, 1.34, 2.6], fov: 58}), state: ({k}) => ({...real, screen: 'off', phone: 'hand', phoneFace: 2, gleb: GL({z: 2.6, mode: 'hold', look: -0.4 * smooth(remap(k, 0.5, 0.9)), down: lerp(0.25, 0, smooth(remap(k, 0.5, 0.9)))})}) },
  { // три слова
    id: 'S11', from: M.s11, to: M.read, world: 'lab', cam: ({k}) => ({pos: [-0.02, 1.36, 1.23 + lerp(2.1, 1.9, easeOut(k))], look: [-0.02, 1.2, 1.23], fov: 50}), state: ({lt}) => ({...real, faceKey: 0, phone: 'none', screen: 'msg', screenK: remap(lt, 0.05, 0.5)}), grade: ({t}) => ({flash: flash(t, M.s11, 0.35, 0.14)}) },
  { id: 'S11b', from: M.read, to: M.off, world: 'lab', cam: ({k}) => ({pos: [-0.42, 1.55, lerp(1.62, 1.72, k)], look: [-0.5, 1.5, 2.35], fov: 48}), state: () => ({...real, screen: 'msg', screenK: 1, phone: 'none', gleb: GL({down: 0.02})}) },
  { // стойки гаснут
    id: 'S11c', from: M.off, to: M.s12, world: 'lab', cam: ({k, t}) => ({pos: add([0, 1.7, lerp(5.4, 5.0, k)], kick(t - M.off - 0.12, 0.05)), look: [0, 1.35, 0], fov: 60}), state: ({t}) => { const o = t > M.off + 0.12, d = 1 - easeIn(remap(t, M.off + 0.12, M.off + 0.85)); return {...real, faceKey: 0.5, keyAt: [-0.3, 2.3], screen: o ? 'off' : 'msg', screenK: 1, screenRed: 0, cut: o ? 1 : 0, wake: d, load: 0.8 * d, phone: 'none', gleb: GL({x: -0.3, z: 2.2, mode: 'reach', k: o ? 0.4 : 1, down: 0.3})}; }, ui: (c, {t}) => tag(c, 'НОЛЬ ОТКЛЮЧЁН', 180, 84, remap(t, M.off + 0.85, M.off + 1.0), P.cyan) },
  { // ночная улица
    id: 'S12', from: M.s12, to: M.pocket, world: 'house', cam: ({t, k}) => ({pos: [SX + 0.1, 1.5, Z(t) + lerp(3.3, 2.9, k)], look: [SX + 0.22, 0.98, Z(t)], fov: 54}), state: ({t}) => ({zone: 'street', dark: 99, gleb: GW(t), pocket: true, key: [0.3, Z(t), 0.5]}) },
  { id: 'S12b', from: M.pocket, to: M.out, world: 'house', cam: ({t, k}) => ({pos: [SX + 0.36, 1.2, Z(t) + lerp(0.95, 0.75, easeOut(k))], look: [SX + 0.3, 0.98, Z(t)], fov: 48}), state: ({t}) => ({zone: 'street', dark: 99, gleb: GW(t), pocket: true, key: [0.3, Z(t), 0.25]}) },
  { id: 'S12c', from: M.out, to: M.soc, world: 'house', cam: ({t, k}) => ({pos: [SX + lerp(-0.5, -0.2, k), 1.6, Z(t) + lerp(1.9, 4.6, easeInOut(k))], look: [SX + 0.25, 1.0, Z(t)], fov: 54}), state: ({t}) => ({zone: 'street', dark: 99, gleb: GW(t, {look: -0.2}), pocket: true, key: [0.3, Z(t), 0.5]}) },
  { // последний кадр первой серии: теперь ясно, о ком это
    id: 'S14', from: M.soc, to: M.near, world: 'soc', cam: ({k, t}) => ({pos: add(L([0.4, 1.6, 3.0], [0.3, 1.58, 2.5], easeOut(k)), shake(t, 0.006)), look: [0.2, 1.52, 0], fov: 50}), state: () => ({turn: 1, alarm: 1, found: 1, ring: 0}), grade: ({t}) => ({flash: flash(t, M.soc, 0.6, 0.18, WHITE)}), ui: (c, {k}) => tag(c, 'КОНЕЦ СЕРИИ 1', 180, 84, remap(k, 0.02, 0.15), P.bone, 24) },
  { id: 'S14b', from: M.near, to: M.s13, world: 'soc', cam: ({k, t}) => ({pos: add(L([0.3, 1.6, 1.75], [0.12, 1.58, 1.15], easeInOut(k)), shake(t, 0.005)), look: L([0.06, 1.47, 0], [0.03, 1.5, 0], k), fov: 50}), state: () => ({turn: 1, alarm: 1, found: 1, ring: 0}), ui: (c) => tag(c, 'КОНЕЦ СЕРИИ 1', 180, 84, 1, P.bone, 24) },
  { // голубое кольцо, внутри красная искра
    id: 'S13', from: M.s13, to: EP_S, world: 'house', cam: ({k, t}) => ({pos: add([VX, 7.0, lerp(-3.5, -7.5, easeInOut(k))], kick(t - M.spark, 0.12)), look: [VX, 5.6, -24], fov: 60}), state: ({t}) => ({...empty, core: 1.5, blue: true, spark: t < M.spark ? 0 : 0.42 + 0.3 * Math.exp(-(t - M.spark) * 5) + 0.05 * Math.sin(t * 14)}),
    grade: ({t}) => ({flash: t < M.spark ? flash(t, M.s13, 0.35, 0.15) : flash(t, M.spark, 0.45, 0.16, RED), bloom: 0.62, glitch: (t > M.spark && t < M.spark + 0.1) || t > EP_S - 0.12 ? 0.9 : 0, fade: remap(t, EP_S - 0.07, EP_S - 0.02)}), ui: (c, {t}) => { if (t < M.spark) tag(c, 'ЭТО ВЕРА', 180, 84, remap(t, M.s13 + 0.05, M.s13 + 0.2), P.cyan, 24); else tag(c, 'ВЕРА И НОЛЬ', 180, 84, remap(t, M.spark + 0.05, M.spark + 0.2), P.signal, 24); if (t > M.tail) tag(c, 'КОНЕЦ СЕЗОНА', 180, 420, remap(t, M.tail, M.tail + 0.2), P.bone, 24); } },
];
export const epOverlay = (c: CanvasRenderingContext2D, {t}: {t: number}) => {
  if (t < EP_S - 0.12 && !(t > M.full && t < M.s10)) {
    if (t < M.s12) text(c, 'СЕРИЯ 11', 18, 48, 16, '#B9AFC4', 'left', 1);
    else hud(c, 'СЕРИЯ 11', t < M.spark ? '1' : '2', t >= M.spark && t < M.spark + 0.5 ? 1 : 0);
  }
  caption(c, B, t);
};
