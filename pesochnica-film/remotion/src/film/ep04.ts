// Серия 4 «Вам вниз?»: от открытого лифта (конец серии 3) до закрывающейся двери ловушки (начало серии 5).
import {P} from '../engine/palette';
import {clamp, easeIn, easeInOut, easeOut, lerp, remap, smooth} from '../engine/rng';
import {SHEET_AT} from '../world/trap';
import {add, kick, L, shake, Shot, V3} from './shots';
import {curve, sentOf, timer} from './pace';
import tm from './ep-04.timing.json';
import {Beat, caption, hud, tag} from './vui';
const B = tm.beats as Beat[], at = (i: number) => B[i].t0 - 0.06, sent = sentOf(B);
export const EP_S = tm.total;
const mid = (a: number, b: number, k: number) => a + (b - a) * k;
export const MARKS = {
  down: sent(0, 2) - 0.06, s1: at(1), s2: at(2), s2b: mid(at(2), at(3), 0.55), s3: at(3), slam: at(3) + 0.22, s3b: mid(at(3), at(4), 0.45), s4: at(4), lure: sent(4, 1) - 0.06, s5: at(5), s6: at(6), wire: sent(6, 1) - 0.06, plug: B[6].t1 - 0.3,
  s7: at(7), rule: mid(at(7), at(8), 0.42), s8: at(8), s9: at(9), hey: sent(9, 1) - 0.06, here: sent(9, 2) - 0.06, s10: at(10), see: sent(10, 1) - 0.06, s11: at(11), s12: at(12), form: mid(at(12), at(13), 0.5),
  s13: at(13), cut: sent(13, 1) - 0.04, floor: mid(sent(13, 1), at(14), 0.55), s14: at(14), s14b: mid(at(14), at(15), 0.5), s15: at(15), lever: mid(at(15), at(16), 0.55), s16: at(16), s16b: mid(at(16), at(17), 0.55), s17: at(17), door: sent(17, 1) - 0.1, end: EP_S,
};
const M = MARKS, X = 28;
const flash = (t: number, a: number, k = 0.4, d = 0.12): [number, number, number, number] => [1, 0.3, 0.35, t >= a ? k * (1 - remap(t, a, a + d)) : 0];
const flick = (t: number) => (Math.sin(t * 47) + Math.sin(t * 31) > 1.1 ? 0.25 : 1);
const hallV = {x: 0.35, z: 1.35, ry: 0} as const;
const face = (x: number, z: number, d: number, dx = 0.1): {pos: V3; look: V3; fov: number} => ({pos: [x + dx, 1.52, z + d], look: [x, 1.36, z], fov: 48});
const room = {door: 1, bars: 0.12, ring: 0, gas: 0, hall: 0.6} as const;
const LAB = {screen: 'off', screenRed: 0, phone: 'none', mind: 1, wake: 1, load: 1} as const;
export const epShots: Shot[] = [
  { // тот же кадр, на котором оборвалась серия 3
    id: 'S0', from: 0, to: M.down, world: 'dev',
    cam: ({k, t}) => ({pos: add(L([X, 1.45, 1.75], [X, 1.5, 2.5], easeOut(k)), shake(t, 0.006)), look: L([X, 1.12, -0.8], [X, 1.22, -0.8], k), fov: 54}),
    state: () => ({set: 2, k: 1, ring: 1, crew: true, open: 1, cabRing: 1.2}), grade: ({t}) => ({flash: flash(t, 0, 0.35), bloom: 0.6}),
  },
  {
    id: 'S0b', from: M.down, to: M.s1, world: 'dev',
    cam: ({k, t}) => ({pos: add([X, 1.25, lerp(0.7, 0.25, easeIn(k))], kick(t - M.down, 0.05)), look: [X, 1.06, -1.7], fov: 56}),
    state: () => ({set: 2, k: 1, ring: 1, empty: true, open: 1, cabRing: 1.5}), grade: () => ({bloom: 0.65}),
  },
  {
    id: 'S1', from: M.s1, to: M.s2, world: 'lab',
    cam: ({k, t}) => ({pos: add([0.0, 1.5, -1.5 + 0.1 * k], add(shake(t * 8, 0.02), kick(t - M.s1, 0.08))), look: [-0.12, 1.36, -2.4], fov: 46}),
    state: ({t}) => ({...LAB, banks: [0.2, 0.3, 0.3, 0.3].map((b) => b * flick(t)), vera: {x: -0.12, z: -2.4, ry: 0.5 * smooth(remap(t, M.s1 + 0.2, M.s2)), mode: 'stand', look: 0.3, down: 0}, faceKey: 0.35, keyAt: [-0.12, -2.4]}),
  },
  { // бегут к выходу, лампы гаснут за ними
    id: 'S2', from: M.s2, to: M.s2b, world: 'lab',
    cam: ({t}) => { const z = -1.2 - (t - M.s2) * 4.2; return {pos: add([0.1, 1.25, z + 2.9], shake(t * 10, 0.03)), look: [0, 1.15, z - 1.5], fov: 60}; },
    state: ({t}) => { const z = -1.2 - (t - M.s2) * 4.2; return {...LAB, door: 0.4, banks: [0, 1, 2, 3].map((i) => (t > M.s2 + 0.1 + i * 0.2 ? 0 : 0.8)), vera: {x: -0.35, z, ry: Math.PI, mode: 'walk', ph: t * 15}, gleb: {x: 0.42, z: z + 0.35, ry: Math.PI, mode: 'walk', ph: t * 15 + 1.5}}; },
  },
  {
    id: 'S2b', from: M.s2b, to: M.s3, world: 'lab',
    cam: ({t}) => { const z = -3.4 - (t - M.s2b) * 4.2; return {pos: add([0.0, 0.55, z - 1.9], shake(t * 10, 0.03)), look: [0, 1.15, z], fov: 62}; },
    state: ({t}) => { const z = -3.4 - (t - M.s2b) * 4.2; return {...LAB, banks: [0, 0, 0.1, 0.5], vera: {x: -0.35, z, ry: Math.PI, mode: 'walk', ph: t * 15}, gleb: {x: 0.42, z: z + 0.35, ry: Math.PI, mode: 'walk', ph: t * 15 + 1.5}, faceKey: 0.3, keyAt: [0, z]}; },
  },
  { // выход захлопывается
    id: 'S3', from: M.s3, to: M.s3b, world: 'lab',
    cam: ({k, t}) => ({pos: add([0.1, 1.55, lerp(-5.9, -6.2, k)], kick(t - M.slam, 0.14)), look: [0, 1.4, -10], fov: 56}),
    state: ({t}) => ({...LAB, door: 1 - easeIn(remap(t, M.s3, M.slam)), banks: [0, 0, 0.35, t < M.slam ? 0.7 : 0.4 * flick(t)], faceKey: 0.5, keyAt: [0, -8.2], vera: {x: -0.42, z: -8.3, ry: Math.PI, mode: 'stand', down: 0}, gleb: {x: 0.42, z: -8.4, ry: Math.PI, mode: 'reach', k: 0.9, down: 0}}), grade: ({t}) => ({flash: flash(t, M.slam, 0.45)}),
  },
  {
    id: 'S3b', from: M.s3b, to: M.s4, world: 'lab',
    cam: ({k, t}) => ({pos: add([0.45, 1.52, -6.35 + 0.1 * k], shake(t * 5, 0.01)), look: [0.4, 1.37, -7.4], fov: 48}),
    state: ({t}) => ({...LAB, banks: [0, 0, 0.05, 0.15 * flick(t)], gleb: {x: 0.4, z: -7.4, ry: 0, mode: 'stand', look: 0.4 * Math.sin(t * 5), down: 0}, faceKey: 0.35, keyAt: [0.4, -7.4]}),
  },
  { // комната с пустой клеткой
    id: 'S4', from: M.s4, to: M.lure, world: 'trap',
    cam: ({k, t}) => ({pos: add(L([0.7, 1.7, 4.2], [0.45, 1.62, 3.6], easeOut(k)), shake(t, 0.006)), look: L([0, 1.35, 0], [-0.1, 1.4, -1], k), fov: 60}),
    state: ({t}) => ({...room, mon: 'open', vera: {x: 0.1, z: lerp(2.0, 1.0, remap(t, M.s4, M.lure)), ry: Math.PI, mode: 'run'}, gleb: {x: 0.78, z: lerp(2.5, 1.35, remap(t, M.s4, M.lure)), ry: Math.PI, mode: 'run'}}), ui: (c, {k}) => tag(c, 'КОМНАТА БЕЗ СЕТИ', 180, 84, remap(k, 0.3, 0.45), P.cyan),
  },
  { // решётка уходит под потолок: клетка открыта и ждёт
    id: 'S4b', from: M.lure, to: M.s5, world: 'trap',
    cam: ({k}) => ({pos: [-0.4, 1.5, lerp(0.5, 0.2, easeInOut(k))], look: [-0.38, 1.35, -2.4], fov: 62}), state: ({k}) => ({...room, bars: lerp(1, 0.3, easeInOut(remap(k, 0.3, 0.95)))}), ui: (c, {k}) => tag(c, 'ЛОВУШКА', 180, 84, remap(k, 0.2, 0.35), P.cyan, 24),
  },
  {
    id: 'S5', from: M.s5, to: M.s6, world: 'trap',
    cam: ({k, t}) => { const c = face(0.4, 1.0, lerp(1.25, 1.1, k)); return {...c, pos: add(c.pos, shake(t * 3, 0.008))}; }, state: ({t}) => ({...room, chase: 0.15 + 0.15 * remap(t, M.s5, M.s6), gleb: {x: 0.4, z: 1.0, ry: 0, mode: 'stand', look: 0.3, down: 0}}),
  },
  {
    id: 'S6', from: M.s6, to: M.wire, world: 'trap', cam: ({k}) => face(-0.5, 1.1, lerp(1.1, 0.98, k), -0.1), state: () => ({...room, vera: {x: -0.5, z: 1.1, ry: 0, mode: 'stand', down: 0.04}, chase: 0.2}),
  },
  {
    id: 'S6b', from: M.wire, to: M.s7, world: 'trap',
    cam: ({k, t}) => ({pos: add(L([-0.7, 1.3, 0.8], [-0.88, 1.22, 0.66], easeInOut(k)), kick(t - M.plug, 0.07)), look: [-1.5, 1.07, 0.15], fov: 48}),
    state: ({t}) => ({...room, by: 'vera', vera: {x: -1.5, z: 0.98, ry: Math.PI, mode: 'plug', k: 0.9}, plug: 'go', plugK: easeIn(remap(t, M.wire + 0.1, M.plug))}), grade: ({t}) => ({flash: [0.6, 0.95, 1, t >= M.plug ? 0.4 * (1 - remap(t, M.plug, M.plug + 0.12)) : 0]}),
    ui: (c, {t}) => tag(c, 'СЕТЬ ПОДКЛЮЧЕНА', 180, 84, remap(t, M.plug, M.plug + 0.15), P.cyan),
  },
  { // листок на стене
    id: 'S7', from: M.s7, to: M.rule, world: 'trap',
    cam: ({k, t}) => ({pos: add(L([-0.35, 1.6, 1.75], [-0.6, 1.62, 1.45], k), shake(t, 0.005)), look: [-1.2, 1.5, 0.2], fov: 52}), state: () => ({...room, plug: 'in', vera: {x: -0.98, z: 0.72, ry: Math.PI + 0.5, mode: 'point', k: 0.2, look: -0.3, down: 0}}),
  },
  { id: 'S7b', from: M.rule, to: M.s8, world: 'trap', cam: ({k}) => ({pos: [SHEET_AT[0], SHEET_AT[1] + 0.02, lerp(0.66, 0.56, k)], look: [SHEET_AT[0], SHEET_AT[1] - 0.02, 0], fov: 50}), state: () => ({...room, sheet: 'close', mon: 'off'}) },
  {
    id: 'S8', from: M.s8, to: M.s9, world: 'trap',
    cam: ({k}) => ({pos: L([-0.55, 1.56, 1.5], [-0.75, 1.56, 1.25], k), look: [-1.2, 1.46, 0.3], fov: 50}), state: ({k}) => ({...room, plug: 'in', chase: 0.35, gleb: {x: -1.0, z: 0.78, ry: Math.PI + 0.45, mode: 'plug', k: 0.4 + 0.6 * easeInOut(k), look: 0.4, down: 0.0}}),
  },
  {
    id: 'S9', from: M.s9, to: M.hey, world: 'trap', cam: ({t}) => { const c = face(-0.3, 1.1, 1.0, 0.12); return {...c, pos: add(c.pos, kick(t - M.s9, 0.07))}; }, state: () => ({...room, plug: 'in', chase: 0.4, vera: {x: -0.3, z: 1.1, ry: 0, mode: 'stand', look: -0.35, down: 0}}),
  },
  { // кричит в темноту
    id: 'S9b', from: M.hey, to: M.s10, world: 'trap', cam: ({k, t}) => ({pos: add([0.1, lerp(1.1, 1.0, k), lerp(2.7, 3.15, easeOut(k))], shake(t * 4, 0.008)), look: [-0.1, 1.22, 0.8], fov: 56}),
    state: ({t}) => ({...room, plug: 'in', hall: 0.6, chase: 0.45 + 0.1 * Math.sin(t * 9), vera: {x: -0.15, z: 0.9, ry: 0, mode: 'shout'}, gleb: {x: 0.75, z: 0.55, ry: -0.2, mode: 'stand', look: 0.2, down: 0}}),
  },
  { // красное ползёт по кабелю и замирает
    id: 'S10', from: M.s10, to: M.see, world: 'trap', cam: ({k}) => ({pos: L([-0.2, 0.42, 1.0], [-0.35, 0.36, 1.15], k), look: [-0.75, 0.05, 2.5], fov: 54}),
    state: ({k}) => ({...room, plug: 'in', hall: 0.35, hot: 1.2, flow: -1, reach: 0.5 * easeOut(remap(k, 0, 0.6)), chase: 0.25}),
  },
  {
    id: 'S10b', from: M.see, to: M.s11, world: 'trap', cam: ({k, t}) => ({pos: add([0.55, 0.32, lerp(2.9, 2.75, k)], shake(t, 0.004)), look: [-0.35, 0.8, 0.6], fov: 58}),
    state: () => ({...room, plug: 'in', hall: 0.4, hot: 1.2, flow: -0.15, reach: 0.5, chase: 0.6, vera: {x: -0.15, z: 0.75, ry: 0, mode: 'stand', down: 0.25}, gleb: {x: 0.65, z: 0.5, ry: -0.2, mode: 'stand', down: 0.3}}),
  },
  { id: 'S11', from: M.s11, to: M.s12, world: 'trap', cam: ({k}) => face(-0.15, 1.0, lerp(0.82, 0.68, easeOut(k)), 0.03), state: () => ({...room, plug: 'in', chase: 0.55, hall: 0.6, vera: {x: -0.15, z: 1.0, ry: 0, mode: 'stand', down: 0.02}}) },
  { // бросок по кабелю
    id: 'S12', from: M.s12, to: M.form, world: 'trap', cam: ({k, t}) => { const e = easeIn(k); return {pos: add(L([-0.5, 0.5, 2.7], [-1.15, 1.15, 0.95], e), shake(t * 12, 0.012)), look: L([-0.8, 0.1, 1.4], [-1.52, 1.06, 0.1], e), fov: 60}; },
    state: () => ({...room, plug: 'in', hot: 2, flow: -2.4, hall: 0.3, chase: 0.8}),
  },
  {
    id: 'S12b', from: M.form, to: M.s13, world: 'trap', cam: ({k, t}) => ({pos: add([-0.35, 1.5, lerp(-0.6, -0.1, easeOut(k))], kick(t - M.form, 0.1)), look: [-0.35, 1.4, -2.9], fov: 56}),
    state: ({k}) => ({...room, plug: 'in', hot: 2, ring: 1.6, ringForm: easeOut(remap(k, 0, 0.7)), agit: 1 - k}), grade: ({t}) => ({flash: flash(t, M.form, 0.6, 0.18), bloom: 0.65}), ui: (c, {k}) => tag(c, 'ОН ВОШЁЛ', 180, 84, remap(k, 0.35, 0.5), P.signal, 24),
  },
  {
    id: 'S13', from: M.s13, to: M.cut, world: 'trap', cam: ({k}) => ({pos: [0.15, 1.55, lerp(1.7, 1.55, k)], look: [-0.45, 1.42, -1.2], fov: 54}), state: () => ({...room, plug: 'in', hot: 1.4, ring: 1.5, vera: {x: -0.85, z: 0.62, ry: Math.PI, mode: 'stand', look: 0.3, down: 0}}),
  },
  { // рвёт штекер
    id: 'S13b', from: M.cut, to: M.floor, world: 'trap', cam: ({t}) => ({pos: add([-0.8, 1.25, 0.72], kick(t - M.cut - 0.1, 0.1)), look: [-1.5, 1.07, 0.2], fov: 50}),
    state: ({t}) => ({...room, by: 'vera', vera: {x: -1.5, z: 0.98, ry: Math.PI, mode: 'plug', k: 0.9}, plug: 'go', plugK: 1 - 1.4 * easeOut(remap(t, M.cut + 0.08, M.cut + 0.3)), ring: 1.2, spark: t - M.cut - 0.1}), grade: ({t}) => ({flash: [1, 0.85, 0.5, t >= M.cut + 0.1 ? 0.5 * (1 - remap(t, M.cut + 0.1, M.cut + 0.22)) : 0]}),
  },
  { id: 'S13c', from: M.floor, to: M.s14, world: 'trap', cam: ({k, t}) => ({pos: add(L([-0.95, 0.7, 1.45], [-1.0, 0.5, 1.25], k), kick(t - M.floor, 0.05)), look: [-1.15, 0.1, 0.8], fov: 50}), state: () => ({...room, ring: 1}), ui: (c, {k}) => tag(c, 'СЕТЬ ОТКЛЮЧЕНА', 180, 84, remap(k, 0.05, 0.25), P.cyan) },
  { // решётка висит под потолком
    id: 'S14', from: M.s14, to: M.s14b, world: 'trap', cam: ({k, t}) => ({pos: add([-0.35, 1.0, lerp(-0.4, -0.5, k)], shake(t * 9, 0.008)), look: [-0.35, 2.15, -2.3], fov: 62}), state: ({t}) => ({...room, bars: 0.3 + 0.03 * Math.sin(t * 60), jam: 1, ring: 1.4}),
  },
  { id: 'S14b', from: M.s14b, to: M.s15, world: 'trap', cam: ({k, t}) => { const c = face(0.4, 0.85, lerp(1.05, 0.95, k)); return {...c, pos: add(c.pos, shake(t * 6, 0.01))}; }, state: () => ({...room, chase: 0.1, gleb: {x: 0.4, z: 0.85, ry: 0.2, mode: 'stand', look: -0.5, down: -0.03}}) },
  { // ныряет в дверь
    id: 'S15', from: M.s15, to: M.lever, world: 'trap', cam: ({k, t}) => ({pos: add([0.75, 1.45, lerp(2.5, 2.1, k)], shake(t * 9, 0.018)), look: [0.85, 1.2, 0], fov: 56}), state: ({k}) => ({...room, bars: 0.3, jam: 1, ring: 1.3, vera: {x: 1.0, z: lerp(0.95, -1.3, k), ry: Math.PI, mode: 'run'}}),
  },
  { id: 'S15b', from: M.lever, to: M.s16, world: 'trap', cam: ({t}) => ({pos: add([0.15, 1.5, -0.55], shake(t * 8, 0.01)), look: [1.2, 1.32, -1.5], fov: 58}), state: ({t}) => { const k = 0.5 + 0.5 * Math.sin(t * 16); return {...room, bars: 0.3, jam: 1, ring: 1.2, lever: 0.2 * k, vera: {x: 1.02, z: -1.5, ry: Math.PI / 2, mode: 'lever', k: k * 0.5}}; } },
  { // маленькая Вера и огромное кольцо
    id: 'S16', from: M.s16, to: M.s16b, world: 'trap', cam: ({k}) => ({pos: L([0.75, 1.3, -0.25], [0.6, 1.3, -0.3], k), look: [-0.05, 1.32, -2.9], fov: 64}), state: () => ({...room, bars: 0.3, ring: 1.6, vera: {x: 0.36, z: -1.6, ry: Math.PI + 0.35, mode: 'stand', look: 0.15, down: -0.02}}),
  },
  { id: 'S16b', from: M.s16b, to: M.s17, world: 'trap', cam: ({k}) => ({pos: [-0.35, 1.48, lerp(-0.6, -1.05, easeIn(k))], look: [-0.35, 1.38, -2.9], fov: 56}), state: () => ({...room, bars: 0, ring: 1.8}), grade: () => ({bloom: 0.62}) },
  { id: 'S17', from: M.s17, to: M.door, world: 'trap', cam: ({k, t}) => { const c = face(0.5, 0.9, lerp(1.0, 0.85, k)); return {...c, pos: add(c.pos, shake(t * 9, 0.015))}; }, state: () => ({...room, chase: 0.12, gleb: {x: 0.5, z: 0.9, ry: 0.15, mode: 'shout', look: -0.2}}) },
  { // щель закрывается: лицо Веры
    id: 'S17b', from: M.door, to: EP_S, world: 'trap', cam: ({k, t}) => ({pos: add([1.05, 1.5, lerp(1.9, 1.35, easeIn(k))], shake(t * 7, 0.012)), look: [0.9, 1.34, -0.6], fov: 54}),
    state: ({k}) => ({...room, bars: 0.12, ring: 1.4, door: lerp(1, 0.2, easeIn(remap(k, 0, 0.98))), mon: 'lock', vera: {x: lerp(0.8, 0.92, k), z: lerp(-1.2, -0.3, easeOut(k)), ry: 0.1, mode: 'stand', down: 0}}), grade: ({t}) => ({glitch: t > EP_S - 0.12 ? 0.9 : 0, fade: remap(t, EP_S - 0.07, EP_S - 0.02)}),
  },
];
const LOCK: [number, number][] = [[M.slam, 30], [M.s4, 26], [M.s5, 22], [M.s6, 19], [M.s7, 15], [M.s9, 11], [M.s10, 8], [M.s12, 6], [M.s13, 5], [M.s14, 3], [M.s16, 2], [M.s17, 1], [EP_S, 0]];
export const epOverlay = (c: CanvasRenderingContext2D, {t}: {t: number}) => {
  if (t < EP_S - 0.12) { hud(c, 'СЕРИЯ 4', '1 200'); if (t >= M.slam) timer(c, curve(LOCK, t), t, 9); }
  if (t >= M.slam && t < M.s4) tag(c, 'ЗДАНИЕ ЗАКРЫВАЕТСЯ', 180, 84, clamp(remap(t, M.slam + 0.05, M.slam + 0.25)));
  caption(c, B, t);
};
