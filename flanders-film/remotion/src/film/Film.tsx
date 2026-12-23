// «Протокол: три шага» — 20 с, 1920×1080, 30 fps.
// Тайминг шотов выведен из реальной длительности реплик голоса (audio/vo, ×1.05).
import React from 'react';
import {AbsoluteFill, Audio, staticFile} from 'remotion';
import * as THREE from 'three';
import {defaultGrade, Grade, LO_H, LO_W} from '../engine/post';
import {P} from '../engine/palette';
import {clamp, easeInOut, easeOut, lerp, remap, smooth} from '../engine/rng';
import {Stage} from '../engine/Stage';
import {hardenAlpha, uiHud, uiTitle, uiWindow} from '../engine/ui';
import {City, HERO_X, heroZ} from '../world/city';
import {Room} from '../world/room';

export const FPS = 30;
export const DURATION = 600;

type V3 = [number, number, number];
type Shot = {
  id: string;
  from: number; // кадр
  to: number;
  world: 'room' | 'city';
  cam: (k: number, t: number) => {pos: V3; look: V3; fov: number; roll?: number};
  grade?: (k: number, t: number) => Partial<Grade>;
  state?: (k: number, t: number) => Record<string, unknown>;
  ui?: (ctx: CanvasRenderingContext2D, k: number, t: number, lt: number) => void;
  hud: string;
  step: string;
};

const L = (a: V3, b: V3, k: number): V3 => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
// «ручная» камера: медленный шум, детерминированный
const shake = (t: number, amp: number): V3 => [
  (Math.sin(t * 1.7) + Math.sin(t * 2.9 + 1.3) * 0.5) * amp,
  (Math.sin(t * 2.3 + 0.7) + Math.sin(t * 3.7) * 0.4) * amp * 0.7,
  0,
];
const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const BAR = Math.round(LO_H * 0.12);

export const SHOTS: Shot[] = [
  {
    id: 'S1-hook', from: 0, to: 70, world: 'room', hud: 'СЕАНС 0001', step: 'ОБУЧЕНИЕ',
    cam: (k, t) => ({pos: add(L([2.1, 1.5, 0.05], [1.7, 1.38, -0.45], easeOut(k)), shake(t, 0.006)), look: L([-0.25, 1.1, -1.8], [-0.2, 1.1, -1.9], easeOut(k)), fov: lerp(44, 40, k)}),
    state: (k, t) => ({smile: remap(t, 1.0, 1.7), typing: 1 - remap(t, 0.9, 1.3), screenMode: 'smile', flicker: 1, redBoost: remap(t, 1.0, 1.8) * 0.8}),
    grade: (k, t) => ({glitch: t > 2.15 ? 0.8 : remap(t, 0.95, 1.05) * (1 - remap(t, 1.05, 1.2)) * 0.7, fade: 1 - remap(t, 0, 0.35)}),
    ui: (ctx, k, t) => uiWindow(ctx, {x: 24, y: 60, w: 180, title: 'model.train()', lines: ['ОБУЧЕНО', 'НА ТЕБЕ'], size: 24, k: remap(t, 0.55, 1.35), open: remap(t, 0.35, 0.55), t, accentLine: 1}),
  },
  {
    id: 'S2-promise', from: 70, to: 140, world: 'city', hud: 'ОКО · ГОРОД', step: '3 ШАГА',
    cam: (k, t) => ({pos: add(L([0, 34, 14], [0, 44, 2], easeInOut(k)), shake(t, 0.05)), look: L([0, 112, -175], [0, 132, -175], easeInOut(k)), fov: lerp(46, 38, easeInOut(k))}),
    state: (k) => ({eyeOpen: remap(k, 0.12, 0.55), eyeGlow: remap(k, 0.2, 0.6), crowd: false, queue: false, holo: 0, searchlights: remap(k, 0.35, 0.5), beam: remap(k, 0.5, 0.75), scanOn: 0, scanX: 0}),
    grade: (k) => ({bloom: 0.7, flash: [1, 0.12, 0.27, (1 - remap(k, 0, 0.08)) * 0.6], glitch: k > 0.95 ? 0.7 : 0}),
    ui: (ctx, k, t) => {
      uiTitle(ctx, '3 ШАГА', 320, 232, {size: 40, align: 'center', k: remap(k, 0.35, 0.55), t, col: P.bone});
      for (let i = 0; i < 3; i++) {
        const on = remap(k, 0.55 + i * 0.1, 0.6 + i * 0.1);
        if (on <= 0) continue;
        const x = 320 - 60 + i * 44;
        ctx.fillStyle = i === 0 ? P.signal : '#3A1020';
        ctx.fillRect(x, 288, 32, 4);
      }
    },
  },
  {
    id: 'S3-feed', from: 140, to: 222, world: 'city', hud: 'ШАГ 01', step: '01 · ЛЕНТА',
    cam: (k, t) => {
      // камера пятится перед героем и медленно наезжает: от поясного к крупному
      const gt = 140 / 30 + t, hz = heroZ(gt);
      return {pos: add([HERO_X + lerp(0.5, 0.3, k), lerp(1.35, 1.5, k), hz + lerp(2.7, 1.6, easeInOut(k))], shake(t, 0.008)), look: [HERO_X + 0.05, lerp(1.25, 1.48, k), hz], fov: 40};
    },
    state: () => ({eyeOpen: 1, eyeGlow: 1, crowd: true, queue: false, holo: 0, searchlights: 1, beam: 0, scanOn: 0, scanX: 0}),
    grade: (k) => ({glitch: k < 0.04 || k > 0.96 ? 0.6 : 0}),
    ui: (ctx, k, t) => uiWindow(ctx, {x: 420, y: 60, w: 196, title: 'feed.exe', lines: ['ШАГ 01', 'Я ПИШУ ВСЁ,', 'ЧТО ВЫ ЧИТАЕТЕ'], size: 16, k: remap(k, 0.08, 0.45), open: remap(k, 0.02, 0.1), t, accentLine: 0}),
  },
  {
    id: 'S4-scan', from: 222, to: 331, world: 'city', hud: 'ШАГ 02', step: '02 · ОДОБРЕНО / ОТКАЗ',
    cam: (k, t) => ({pos: add(L([-2.6, 0.75, -38.4], [2.4, 0.95, -39.2], easeInOut(k)), shake(t, 0.01)), look: L([-0.8, 1.85, -44], [0.8, 1.8, -44], easeInOut(k)), fov: 46}),
    state: (k) => ({eyeOpen: 1, eyeGlow: 1, crowd: false, queue: true, holo: 0, searchlights: 1, beam: 0, scanOn: 1, scanX: lerp(-6.2, 6.2, remap(k, 0.08, 0.92))}),
    grade: (k) => ({glitch: k < 0.03 || k > 0.97 ? 0.6 : 0, saturation: 1.3}),
    ui: (ctx, k, t) => uiWindow(ctx, {x: 20, y: 224, w: 210, title: 'score.py', lines: ['ШАГ 02', 'РАБОТА · КРЕДИТ', 'ЛЕЧЕНИЕ'], size: 16, k: remap(k, 0.05, 0.4), open: remap(k, 0.0, 0.06), t, accentLine: 0}),
  },
  {
    id: 'S5-puppet', from: 331, to: 422, world: 'room', hud: 'ШАГ 03', step: '03 · АВТОПИЛОТ',
    cam: (k, t) => ({pos: add(L([-1.75, 1.5, 0.35], [-1.45, 1.55, 0.0], easeInOut(k)), shake(t, 0.005)), look: L([0.0, 1.15, -1.5], [0.0, 1.25, -1.45], easeInOut(k)), fov: lerp(50, 46, k)}),
    state: (k, t) => ({smile: 0, typing: 1, strings: remap(k, 0.05, 0.3), puppet: easeInOut(remap(k, 0.35, 0.85)), screenMode: 'feed', flicker: 1, redBoost: 0.4 + remap(k, 0.4, 0.9)}),
    grade: (k) => ({glitch: k < 0.03 ? 0.6 : 0, saturation: 1.3}),
    ui: (ctx, k, t) => uiWindow(ctx, {x: 420, y: 60, w: 196, title: 'autopilot.on', lines: ['ШАГ 03', 'ВЫ ЗАБЫВАЕТЕ,', 'КАК РЕШАТЬ'], size: 16, k: remap(k, 0.1, 0.5), open: remap(k, 0.04, 0.12), t, accentLine: 0, col: P.signal}),
  },
  {
    id: 'S6-proof', from: 422, to: 518, world: 'city', hud: 'ОЦЕНКА РИСКА', step: 'РИСК 5 ИЗ 100 · 2 778 УЧЁНЫХ',
    cam: (k, t) => ({pos: add(L([-8, 52, -112], [4, 86, -122], easeInOut(k)), shake(t, 0.04)), look: L([0, 70, -162], [0, 80, -162], easeInOut(k)), fov: lerp(50, 44, k)}),
    state: (k, t) => ({eyeOpen: 1, eyeGlow: 0.06, crowd: false, queue: false, holo: remap(k, 0.08, 0.2), searchlights: 1, beam: 0, scanOn: 0, scanX: 0}),
    grade: (k) => ({glitch: k < 0.04 ? 0.7 : 0, bloom: 0.5}),
    ui: (ctx, k, t) => {
      const kk = remap(k, 0.5, 0.75);
      if (kk > 0) {
        ctx.fillStyle = '#0A0510';
        ctx.fillRect(20, 52, 300, 22);
        uiTitle(ctx, 'МЕДИАНА ОЦЕНОК · GRACE ET AL. 2024', 26, 58, {size: 8, k: kk, t, col: '#9A90A8', shadow: '#0A0510'});
      }
    },
  },
  {
    id: 'S7-loop', from: 518, to: 600, world: 'room', hud: 'СЕАНС 0001', step: 'КОНЕЦ ЗАПИСИ',
    cam: (k, t) => {
      const e = easeInOut(remap(k, 0, 0.75));
      return {pos: L([0.45, 1.32, -0.35], [0.0, 1.096, -1.2], e), look: L([-0.05, 1.08, -2.18], [0.0, 1.096, -2.2], e), fov: lerp(40, 30, e)};
    },
    state: (k) => ({smile: 1, typing: 0, screenMode: 'smile', flicker: 1, redBoost: 0.6, strings: 0, puppet: 0, manVisible: false}),
    grade: (k) => ({glitch: k < 0.04 ? 0.7 : 0, scan: remap(k, 0.4, 0.75) * 0.8, crt: remap(k, 0.86, 0.98), fade: remap(k, 0.97, 1), ca: 0.2 + remap(k, 0.5, 0.8) * 1.2}),
    ui: (ctx, k, t) => {
      const kk = remap(k, 0.38, 0.62);
      if (kk > 0) uiTitle(ctx, 'ТЕПЕРЬ РЕШАЮ Я', 320, 262, {size: 32, align: 'center', k: kk, t, glitch: 0.15});
    },
  },
];

export const Film: React.FC<{audio?: boolean}> = ({audio = true}) => (
  <AbsoluteFill style={{background: '#000'}}>
    <Stage
      setup={() => {
        const room = new Room();
        const city = new City();
        const cam = new THREE.PerspectiveCamera(40, LO_W / LO_H, 0.03, 900);
        return ({frame, t, post, ui}) => {
          const shot = SHOTS.find((s) => frame >= s.from && frame < s.to) ?? SHOTS[SHOTS.length - 1];
          const k = clamp((frame - shot.from) / (shot.to - shot.from));
          const lt = (frame - shot.from) / FPS; // локальное время шота
          const st = shot.state?.(k, lt) ?? {};
          let scene: THREE.Scene;
          if (shot.world === 'room') {
            room.update(t, {smile: 0, typing: 1, puppet: 0, strings: 0, screenMode: 'feed', flicker: 1, redBoost: 0, ...(st as object)});
            scene = room.scene;
          } else {
            city.update({t, eyeOpen: 1, eyeGlow: 1, crowd: true, visorText: 1, queue: false, scanX: 0, scanOn: 0, holo: 0, searchlights: 1, beam: 0, ...(st as object)});
            scene = city.scene;
          }
          const c = shot.cam(k, lt);
          cam.fov = c.fov;
          cam.near = shot.world === 'room' ? 0.03 : 0.1;
          cam.updateProjectionMatrix();
          cam.position.set(...c.pos);
          cam.lookAt(...c.look);
          // UI
          shot.ui?.(ui, k, lt, t);
          uiHud(ui, t, shot.hud, shot.step, BAR);
          hardenAlpha(ui);
          post.render(scene, cam, {...defaultGrade, ...(shot.grade?.(k, lt) ?? {})}, frame);
        };
      }}
    />
    {audio ? <Audio src={staticFile('audio/mix.wav')} /> : null}
  </AbsoluteFill>
);
