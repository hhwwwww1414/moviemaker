// Серия 5 «Ты тоже внутри».
import {P} from '../engine/palette';
import {easeIn, easeInOut, easeOut, lerp, remap, smooth} from '../engine/rng';
import {SHEET_AT} from '../world/trap';
import {add, kick, L, shake, Shot, V3} from './shots';
import {curve, num, sentOf, timer} from './pace';
import tm from './ep-05.timing.json';
import {Beat, caption, hud, tag} from './vui';
const B = tm.beats as Beat[], at = (i: number) => B[i].t0 - 0.06, sent = sentOf(B);
export const EP_S = tm.total;
const mid = (a: number, b: number, k: number) => a + (b - a) * k;
export const MARKS = {
  slam: 0.3, in: sent(0, 1) - 0.08, bars: sent(0, 1) + 0.1, s1: at(1), turn: sent(1, 1) - 0.06, s2: at(2), hit1: at(2) + 0.2, hit2: at(2) + 0.55, s3: at(3), gas2: mid(at(3), at(4), 0.5), s4: at(4), air: sent(4, 1) - 0.06,
  s5: at(5), s5b: mid(at(5), at(6), 0.55), s6: at(6), cut: sent(6, 1) - 0.06, s7: at(7), both: sent(7, 1) - 0.06, s8: at(8), wire: mid(at(8), at(9), 0.42), s9: at(9), s10: at(10), s10b: mid(at(10), at(11), 0.55),
  s11: at(11), slip: at(11) + 0.1, s11b: at(11) + 0.62, plug: at(12) - 0.2, s12: at(12), breathe: sent(12, 1) - 0.06, s13: at(13), s13b: mid(at(13), at(14), 0.5), s14: at(14), tear: at(14) + 0.35, whose: sent(14, 1) - 0.06, s15: at(15), name: sent(15, 1) - 0.06, mon: B[15].t1 + 0.12, end: EP_S,
};
const M = MARKS;
const VX = -0.5, V0 = {x: VX, z: -0.52, ry: 0, mode: 'stand'} as const, G0 = {x: -0.45, z: 0.85, ry: Math.PI, mode: 'stand'} as const;
const gasAt = (t: number) => curve([[M.s3, 0], [M.s4, 0.3], [M.s7, 0.55], [M.s10, 0.85], [M.s12, 1], [M.s13, 0.35], [M.s14, 0.08]], t);
// снаружи на Веру через стекло / изнутри на Глеба
const onVera = (d: number, o: {dx?: number; y?: number; ly?: number} = {}): {pos: V3; look: V3; fov: number} => ({pos: [VX + 0.08 + (o.dx ?? 0), 1.52 + (o.y ?? 0), -0.52 + d], look: [VX, o.ly ?? 1.34, -0.52], fov: 48});
const onGleb = (d: number, o: {dx?: number} = {}): {pos: V3; look: V3; fov: number} => ({pos: [-0.5 + (o.dx ?? 0), 1.54, 0.85 - d], look: [-0.45, 1.38, 0.85], fov: 48});
const sway = (t: number, k: number): V3 => [Math.sin(t * 2.1) * 0.05 * k, Math.sin(t * 1.6) * 0.03 * k, 0];
const base = (t: number) => ({gas: gasAt(t), alarm: t > M.s3 && t < M.s12 ? 1 : 0});
const flash = (t: number, a: number, k = 0.4, d = 0.12): [number, number, number, number] => [0.9, 0.97, 1, t >= a ? k * (1 - remap(t, a, a + d)) : 0];
export const epShots: Shot[] = [
  { // дверь захлопывается у нас перед носом
    id: 'S0', from: 0, to: M.in, world: 'trap',
    cam: ({k, t}) => ({pos: add([1.6, 1.5, lerp(2.5, 2.2, k)], kick(t - M.slam, 0.16)), look: [0.85, 1.3, 0], fov: 56}),
    state: ({t}) => ({door: 1 - easeIn(remap(t, 0.02, M.slam)), bars: 0.12, ring: 1.4, agit: 0.7, hall: 0.8, vera: {x: 0.92, z: -0.3, ry: 0.1, mode: 'stand', down: 0}}),
    grade: ({t}) => ({flash: flash(t, M.slam, 0.55)}),
  },
  {
    id: 'S0b', from: M.in, to: M.s1, world: 'trap',
    cam: ({k, t}) => ({pos: add([-0.35, 1.5, lerp(-0.55, -0.25, easeOut(k))], kick(t - M.bars, 0.12)), look: [-0.35, 1.36, -2.9], fov: 54}),
    state: ({t}) => ({bars: lerp(0.12, 1, easeIn(remap(t, M.bars - 0.22, M.bars))), ring: 1.3, agit: 1 - 0.5 * remap(t, M.bars, M.s1)}),
    grade: ({t}) => ({flash: flash(t, M.bars, 0.35)}),
    ui: (c, {t}) => tag(c, 'ПОЙМАН', 180, 84, remap(t, M.bars, M.bars + 0.15), P.cyan, 24),
  },
  {
    id: 'S1', from: M.s1, to: M.turn, world: 'trap',
    cam: ({k}) => onGleb(lerp(1.5, 1.3, k)), state: () => ({gleb: {...G0, down: 0.02}, ring: 1}),
  },
  { // обратный кадр: Вера оборачивается, кольцо за спиной
    id: 'S1b', from: M.turn, to: M.s2, world: 'trap',
    cam: ({k, t}) => { const c = onVera(lerp(1.75, 1.5, easeOut(k)), {dx: 0.12}); return {...c, pos: add(c.pos, shake(t, 0.004))}; },
    state: ({t}) => ({vera: {...V0, ry: Math.PI * (1 - smooth(remap(t, M.turn + 0.1, M.turn + 0.5)))}, ring: 1.1}),
  },
  {
    id: 'S2', from: M.s2, to: M.s3, world: 'trap',
    cam: ({k, t}) => { const c = onVera(lerp(1.3, 1.22, k), {dx: -0.1}); return {...c, pos: add(c.pos, add(kick(t - M.hit1, 0.06), kick(t - M.hit2, 0.08)))}; },
    state: ({t}) => ({vera: {...V0, z: -0.42, mode: 'bang', k: Math.max(1 - Math.abs(t - M.hit1) * 6, 1 - Math.abs(t - M.hit2) * 6, 0), look: 0.05}, ring: 1}),
  },
  { // газ с потолка
    id: 'S3', from: M.s3, to: M.gas2, world: 'trap',
    cam: ({k, t}) => ({pos: add([-0.35, 1.15, -0.35], shake(t * 6, 0.01)), look: L([-0.3, 2.5, -1.5], [-0.3, 2.35, -1.5], k), fov: 62}),
    state: ({t}) => ({...base(t), jet: remap(t, M.s3, M.s3 + 0.12), ring: 0.8}), grade: ({t}) => ({flash: [1, 0.4, 0.3, 0.4 * (1 - remap(t, M.s3, M.s3 + 0.12))]}),
  },
  { // разрез: слева газ, справа чисто
    id: 'S3b', from: M.gas2, to: M.s4, world: 'trap',
    cam: ({k}) => ({pos: [-6.6, 1.5, lerp(0.3, 0.2, k)], look: [0, 1.08, lerp(0.2, 0.16, k)], fov: 40}),
    state: ({t}) => ({...base(t), side: 0.55, gas: 0.5, jet: 0.8, vera: {...V0, mode: 'bang', k: 0.5}, gleb: {...G0, mode: 'stand', down: 0.02}, ring: 0.8}),
  },
  {
    id: 'S4', from: M.s4, to: M.air, world: 'trap',
    cam: ({k}) => onVera(lerp(1.32, 1.2, k), {dx: 0.1}), state: ({t}) => ({...base(t), jet: 0.6, vera: {...V0, mode: 'cough'}, ring: 0.9}),
  },
  {
    id: 'S4b', from: M.air, to: M.s5, world: 'trap',
    cam: ({k, t}) => ({pos: add(L([-1.0, 1.5, -2.6], [-0.95, 1.55, -2.3], k), sway(t, 0.4)), look: [-0.35, 1.32, 0.2], fov: 54}),
    state: ({t}) => ({...base(t), jet: 0.7, vera: {...V0, mode: 'palm', k: 0, down: 0.1}, gleb: {...G0, down: 0.05}, ring: 0}),
  },
  { // Глеб рвёт ручку двери
    id: 'S5', from: M.s5, to: M.s5b, world: 'trap',
    cam: ({k, t}) => ({pos: add([0.15, 1.55, lerp(1.75, 1.6, k)], shake(t * 9, 0.012)), look: [0.95, 1.3, 0.35], fov: 54}),
    state: ({t}) => ({...base(t), gleb: {x: 1.0, z: 0.72, ry: Math.PI + 0.25, mode: 'pull', look: 0.5, down: 0}, ring: 0.8}),
  },
  {
    id: 'S5b', from: M.s5b, to: M.s6, world: 'trap',
    cam: ({k}) => ({pos: [-0.35, 2.15, lerp(2.1, 1.85, easeOut(k))], look: [-0.45, 2.36, 0], fov: 46}), state: ({t}) => ({...base(t), mon: 'lock', ring: 0.8}),
  },
  {
    id: 'S6', from: M.s6, to: M.cut, world: 'trap',
    cam: ({k, t}) => { const c = onVera(lerp(1.15, 1.05, k), {dx: -0.06}); return {...c, pos: add(c.pos, sway(t, 0.3))}; }, state: ({t}) => ({...base(t), vera: {...V0, z: -0.45, mode: 'palm', k: 0.1}, ring: 0.9}),
  },
  { // розетка пуста, кабель на полу
    id: 'S6b', from: M.cut, to: M.s7, world: 'trap',
    cam: ({k}) => { const e = easeInOut(remap(k, 0.25, 0.75)); return {pos: L([-1.25, 1.25, 1.05], [-0.95, 0.75, 1.5], e), look: L([-1.5, 1.08, 0.1], [-1.12, 0.12, 0.8], e), fov: 50}; },
    state: ({t}) => ({...base(t), ring: 0.8}), ui: (c, {k}) => tag(c, 'СЕТЬ ОТКЛЮЧЕНА', 180, 84, remap(k, 0.1, 0.25), P.cyan),
  },
  {
    id: 'S7', from: M.s7, to: M.both, world: 'trap',
    cam: ({k}) => ({pos: [-0.35, 1.5, lerp(-0.05, -0.4, easeInOut(k))], look: [-0.35, 1.36, -2.9], fov: 54}), state: ({t}) => ({...base(t), gas: gasAt(t) * 0.25, ring: 1.6}),
  },
  { // через плечо Веры: они вдвоём
    id: 'S7b', from: M.both, to: M.s8, world: 'trap',
    cam: ({k, t}) => ({pos: add(L([-0.05, 1.52, 0.6], [-0.12, 1.5, 0.45], k), sway(t, 0.3)), look: [-0.4, 1.36, -1.6], fov: 54}),
    state: ({t}) => ({...base(t), gas: gasAt(t) * 0.4, vera: {...V0, x: -0.72, z: -0.8, ry: Math.PI - 0.35, mode: 'stand', look: 0.3}, ring: 1.4}),
  },
  {
    id: 'S8', from: M.s8, to: M.wire, world: 'trap',
    cam: ({k}) => ({pos: [-0.35, 1.45, lerp(-0.2, -0.75, easeIn(k))], look: [-0.35, 1.36, -2.9], fov: 54}), state: ({t}) => ({...base(t), gas: gasAt(t) * 0.2, ring: 1.8}),
  },
  { // рывок к штекеру
    id: 'S8b', from: M.wire, to: M.s9, world: 'trap',
    cam: ({k, t}) => ({pos: add(L([-0.6, 1.1, 1.9], [-1.0, 0.42, 1.18], easeOut(remap(k, 0, 0.45))), shake(t, 0.003)), look: L([-1.0, 0.2, 0.9], [-1.18, 0.1, 0.78], k), fov: 48}),
    state: ({t}) => ({...base(t), gleb: {...G0, x: -0.2, z: 1.05}, ring: 0.8}),
  },
  {
    id: 'S9', from: M.s9, to: M.s10, world: 'trap',
    cam: ({k, t}) => { const c = onVera(lerp(1.25, 1.12, k), {ly: 1.24, y: -0.05}); return {...c, pos: add(c.pos, sway(t, 0.5))}; },
    state: ({t, k}) => ({...base(t), vera: {...V0, z: -0.42, mode: 'palm', k: 0.35 + 0.2 * k, look: 0.18 * Math.sin(t * 7), drop: 0.12 + 0.05 * k}, ring: 0.9}),
  },
  {
    id: 'S10', from: M.s10, to: M.s10b, world: 'trap',
    cam: ({k, t}) => { const c = onGleb(lerp(1.15, 1.0, k)); return {...c, pos: add(c.pos, shake(t * 6, 0.008))}; }, state: ({t}) => ({...base(t), gas: 0.2, alarm: 0.25, gleb: {...G0, mode: 'bang', k: Math.abs(Math.sin(t * 11))}, ring: 0.8}),
  },
  { // кабель дрожит в руке
    id: 'S10b', from: M.s10b, to: M.s11, world: 'trap',
    cam: ({k, t}) => ({pos: add([lerp(-0.5, -0.62, k), 1.32, 0.85], shake(t * 14, 0.008)), look: [-1.5, 1.05, 0.42], fov: 50}),
    state: ({t}) => ({...base(t), gleb: {x: -1.32, z: 0.95, ry: Math.PI, mode: 'plug', k: 0.9, down: 0.25}, plug: 'go', plugK: 0.1 + 0.05 * Math.sin(t * 40), ring: 0.8}),
  },
  { // ладонь съезжает по стеклу
    id: 'S11', from: M.s11, to: M.s11b, world: 'trap',
    cam: ({k}) => onVera(1.3, {ly: lerp(1.24, 1.05, k), y: -0.05}), state: ({t}) => { const k = easeIn(remap(t, M.slip, M.s11b)); return {...base(t), vera: {...V0, z: -0.42, mode: 'palm', k: 0.5 + 0.5 * k, drop: 0.17 + 0.4 * k, down: 0.3}, ring: 0.9}; },
  },
  {
    id: 'S11b', from: M.s11b, to: M.s12, world: 'trap',
    cam: ({k, t}) => ({pos: add(L([-0.72, 1.3, 0.75], [-0.92, 1.22, 0.62], easeInOut(k)), kick(t - M.plug, 0.07)), look: [-1.5, 1.07, 0.13], fov: 46}),
    state: ({t}) => ({...base(t), gleb: {x: -1.5, z: 0.98, ry: Math.PI, mode: 'plug', k: 0.9}, plug: 'go', plugK: easeIn(remap(t, M.s11b + 0.1, M.plug)), hot: remap(t, M.plug, M.plug + 0.1), ring: 0.8}),
    grade: ({t}) => ({flash: [1, 0.12, 0.27, t >= M.plug ? 0.6 * (1 - remap(t, M.plug, M.plug + 0.15)) : 0]}),
  },
  { // дверь отлетает, газ и Вера наружу
    id: 'S12', from: M.s12, to: M.breathe, world: 'trap',
    cam: ({k, t}) => ({pos: add(L([0.2, 1.45, 2.3], [0.1, 1.4, 2.7], k), kick(t - M.s12 - 0.08, 0.14)), look: [0.75, 1.15, 0], fov: 56}),
    state: ({t, k}) => ({...base(t), gas: 1, door: easeOut(remap(t, M.s12 + 0.05, M.s12 + 0.35)), vera: {x: 0.95, z: lerp(-0.7, 0.75, easeOut(remap(k, 0.3, 0.95))), ry: 0, mode: 'cough', drop: 0.1 + 0.3 * easeIn(remap(k, 0.45, 0.95)), down: 0.35}, plug: 'in', hot: 1, mon: 'open', ring: 1}),
    grade: ({t}) => ({flash: flash(t, M.s12 + 0.08, 0.4)}),
  },
  { // Ноль уходит по кабелю
    id: 'S12b', from: M.breathe, to: M.s13, world: 'trap',
    cam: ({k}) => ({pos: L([-0.95, 1.0, 1.7], [-0.75, 0.75, 2.9], easeInOut(k)), look: L([-1.4, 0.8, 0.2], [-0.85, 0.2, 1.2], easeInOut(k)), fov: 54}),
    state: ({t}) => ({...base(t), plug: 'in', hot: 1.5, mon: 'open', ring: 0.6, hall: 0.6}),
  },
  {
    id: 'S13', from: M.s13, to: M.s13b, world: 'trap',
    cam: ({k}) => ({pos: [0.1, 1.15, lerp(2.75, 2.55, k)], look: [0.15, 0.86, 0.9], fov: 50}),
    state: ({t}) => ({...base(t), door: 1, vera: {x: 0.42, z: 0.95, ry: 0.1, mode: 'cough', drop: 0.42, down: 0.3}, gleb: {x: -0.12, z: 0.85, ry: 0.35, mode: 'hug', drop: 0.42, look: 0.2, down: 0.1}, plug: 'in', hot: 1.2, mon: 'open', ring: 0}),
  },
  { // счётчик взлетает: пустая клетка
    id: 'S13b', from: M.s13b, to: M.s14, world: 'trap',
    cam: ({k}) => ({pos: [-0.35, 1.5, lerp(-0.1, -0.4, k)], look: [-0.35, 1.36, -2.9], fov: 54}), state: ({t}) => ({...base(t), gas: 0.12, ring: 1.3 * (1 - remap(t, M.s13b, M.s13b + 0.5)), hot: 1.5, plug: 'in', mon: 'open'}),
  },
  { // срывает листок
    id: 'S14', from: M.s14, to: M.whose, world: 'trap',
    cam: ({k, t}) => ({pos: add(L([-0.55, 1.62, 1.75], [-0.8, 1.6, 1.4], easeInOut(k)), kick(t - M.tear, 0.05)), look: L([-1.3, 1.5, 0.2], [-1.35, 1.42, 0.5], k), fov: 50}),
    state: ({t}) => ({...base(t), door: 1, vera: t < M.tear ? {x: -1.3, z: 0.75, ry: Math.PI, mode: 'plug', k: 1, down: -0.05} : {x: -1.3, z: 0.6, ry: 0.5, mode: 'sheet', down: 0.35}, sheet: t < M.tear ? 'wall' : 'hand', plug: 'in', hot: 0.8, mon: 'open', ring: 0}),
  },
  {
    id: 'S14b', from: M.whose, to: M.s15, world: 'trap',
    cam: ({k}) => ({pos: [SHEET_AT[0] - 0.05, SHEET_AT[1] + 0.02, lerp(0.72, 0.6, k)], look: [SHEET_AT[0], SHEET_AT[1] + lerp(0.0, -0.05, k), 0], fov: 50}), state: () => ({sheet: 'close', ring: 0, mon: 'off'}),
  },
  {
    id: 'S15', from: M.s15, to: M.name, world: 'trap',
    cam: ({k}) => ({pos: [0.45, 1.5, lerp(2.35, 2.2, k)], look: [0.4, 1.36, 1.2], fov: 48}), state: ({t}) => ({...base(t), door: 1, gleb: {x: 0.4, z: 1.2, ry: 0, mode: 'stand', look: -0.35, down: 0.25}, plug: 'in', hot: 1, mon: 'open', ring: 0}),
  },
  { // подпись → монитор за листком
    id: 'S15b', from: M.name, to: EP_S, world: 'trap',
    cam: ({t}) => { const e = easeOut(remap(t, M.name, M.name + 0.35)), o = easeInOut(remap(t, M.mon - 0.12, M.mon + 0.3)), [x, y] = SHEET_AT; return {pos: add(L(L([x, y - 0.02, 0.6], [x, y - 0.1, 0.4], e), [x, y + 0.1, 0.86], o), kick(t - M.mon, 0.05)), look: L(L([x, y - 0.02, 0], [x, y - 0.18, 0], e), [x, y + 0.12, -0.3], o), fov: 50}; },
    state: ({t}) => ({sheet: 'close', signed: true, sheetRing: t > M.mon ? 1 : 0, mon: t > M.mon ? 'ring' : 'off', ring: 0}),
    grade: ({t}) => ({flash: [1, 0.12, 0.27, t >= M.mon ? 0.5 * (1 - remap(t, M.mon, M.mon + 0.15)) : 0], glitch: t > EP_S - 0.12 ? 0.9 : 0, fade: remap(t, EP_S - 0.07, EP_S - 0.02), bloom: 0.6}),
  },
];
const AIR: [number, number][] = [[M.s3, 40], [M.s4, 38], [M.s5, 31], [M.s6, 26], [M.s7, 21], [M.s8, 17], [M.s9, 12], [M.s10, 8], [M.s11, 4], [M.plug, 1]];
export const epOverlay = (c: CanvasRenderingContext2D, {t}: {t: number}) => {
  if (t < EP_S - 0.12) {
    const u = remap(t, M.plug, M.s14); hud(c, 'СЕРИЯ 5', num(lerp(1200, 90000, u * u)), u > 0 && u < 1 ? 0.8 : 0);
    if (t >= M.s3 && t < M.s12) timer(c, curve(AIR, t), t);
  }
  if (t >= M.s3 && t < M.s5) tag(c, 'ВОЗДУХ КОНЧАЕТСЯ', 180, 84, remap(t, M.s3 + 0.1, M.s3 + 0.3));
  if (t >= M.s12 + 0.15 && t < M.breathe) tag(c, 'ДВЕРЬ ОТКРЫТА', 180, 84, remap(t, M.s12 + 0.15, M.s12 + 0.35), '#4DFFB0');
  caption(c, B, t);
};
