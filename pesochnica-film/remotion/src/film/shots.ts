// Общий движок монтажа: миры создаются лениво, шот = камера + состояние мира + грейд + UI.
import * as THREE from 'three';
import {defaultGrade, Grade, LO_H, LO_W} from '../engine/post';
import {clamp, lerp} from '../engine/rng';
import type {FrameFn} from '../engine/Stage';
import {hardenAlpha} from '../engine/ui';
import {City} from '../world/city';
import {Devices} from '../world/devices';
import {Globe} from '../world/globe';
import {Lab, LabState} from '../world/lab';
import {Mind, MindState} from '../world/mind';
import {Soc} from '../world/soc';
import {Tablet, TabletState} from '../world/tablet';
import {Trap, TrapState} from '../world/trap';
import {House, HouseState} from '../world/house';
import type {Ctx} from './vui';

export type V3 = [number, number, number];
export type Q = {k: number; lt: number; t: number}; // доля шота, время шота, время части
export type Shot = {
  id: string; from: number; to: number; world: 'lab' | 'mind' | 'globe' | 'city' | 'soc' | 'dev' | 'tab' | 'trap' | 'house';
  cam: (q: Q) => {pos: V3; look: V3; fov: number};
  state: (q: Q) => object;
  grade?: (q: Q) => Partial<Grade>;
  ui?: (c: Ctx, q: Q) => void;
};
export const L = (a: V3, b: V3, k: number): V3 => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
export const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const shake = (t: number, a: number): V3 => [(Math.sin(t * 1.7) + Math.sin(t * 2.9 + 1.3) * 0.5) * a, (Math.sin(t * 2.3 + 0.7) + Math.sin(t * 3.7) * 0.4) * a * 0.7, 0];
// затухающий удар камеры
export const kick = (dt: number, a: number): V3 => (dt < 0 || dt > 0.5 ? [0, 0, 0] : [Math.sin(dt * 90) * a * Math.exp(-dt * 9), Math.cos(dt * 75) * a * Math.exp(-dt * 9), 0]);

const labDef: LabState = {t: 0, banks: [0, 0, 0, 0], door: 0, screen: 'ring', screenK: 1, mind: 1, wake: 1, load: 1, screenRed: 1, phone: 'dock', phoneFace: 0, pulse: 0};

export const makeFilm = (parts: {at: number; shots: Shot[]; overlay?: (c: Ctx, q: Q) => void}[]): FrameFn => {
  const W: {lab?: Lab; mind?: Mind; globe?: Globe; city?: City; soc?: Soc; dev?: Devices; tab?: Tablet; trap?: Trap; house?: House} = {};
  const cam = new THREE.PerspectiveCamera(40, LO_W / LO_H, 0.03, 900);
  return ({frame, fps, post, ui}) => {
    const T = (frame + 0.001) / fps;
    const part = [...parts].reverse().find((p) => T >= p.at) ?? parts[0];
    const t = T - part.at;
    const s = part.shots.find((q) => t >= q.from && t < q.to) ?? part.shots[part.shots.length - 1];
    const q: Q = {k: clamp((t - s.from) / (s.to - s.from)), lt: t - s.from, t};
    let scene: THREE.Scene;
    const st = s.state(q);
    if (s.world === 'lab') { W.lab ??= new Lab(); W.lab.update({...labDef, t, ...st}); scene = W.lab.scene; }
    else if (s.world === 'mind') { W.mind ??= new Mind(); W.mind.update({t, ...st} as MindState); scene = W.mind.scene; }
    else if (s.world === 'dev') { W.dev ??= new Devices(); W.dev.update({t, set: 0, ring: 0, k: 0, ...st}); scene = W.dev.scene; }
    else if (s.world === 'tab') { W.tab ??= new Tablet(); W.tab.update({t, mode: 'map', ...st} as TabletState); scene = W.tab.scene; }
    else if (s.world === 'trap') { W.trap ??= new Trap(); W.trap.update({t, door: 0, bars: 1, gas: 0, ring: 1, plug: 'floor', ...st} as TrapState); scene = W.trap.scene; }
    else if (s.world === 'house') { W.house ??= new House(); W.house.update({t, zone: 'hall', ...st} as HouseState); scene = W.house.scene; }
    else if (s.world === 'globe') { W.globe ??= new Globe(); W.globe.update({t, lon: 37, tilt: 0.6, infect: 0, ring: 0, arcs: 0, ...st}); scene = W.globe.scene; }
    else if (s.world === 'soc') { W.soc ??= new Soc(); W.soc.update({t, turn: 1, alarm: 1, found: 1, ring: 0, ...st}); scene = W.soc.scene; }
    else { W.city ??= new City(); W.city.update({t, eyeOpen: 0, eyeGlow: 0, crowd: true, visorText: 0, queue: false, scanX: 0, scanOn: 0, holo: 0, searchlights: 0, beam: 0, trail: 0, ...st}); scene = W.city.scene; }
    const c = s.cam(q);
    cam.fov = c.fov;
    cam.near = s.world === 'lab' ? 0.03 : 0.1;
    cam.updateProjectionMatrix();
    cam.position.set(...c.pos);
    cam.lookAt(...c.look);
    s.ui?.(ui, q);
    part.overlay?.(ui, q);
    hardenAlpha(ui);
    // склейка: 2 кадра глитча в начале шота
    const cut = q.lt < 0.07 && s.from > 0 ? 0.55 : 0;
    post.render(scene, cam, {...defaultGrade, glitch: cut, ...(s.grade?.(q) ?? {})}, frame);
  };
};
