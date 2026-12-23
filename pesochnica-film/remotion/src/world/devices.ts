// Мир «Маршрут Глеба»: четыре устройства, мимо которых он прошёл утром. Один предмет — один кадр.
import * as THREE from 'three';
import {Human, poseStand, poseWalk} from '../engine/human';
import {P} from '../engine/palette';
import {binarize, canvas, concrete, FONT, metal, tiles, toTex} from '../engine/tex';
import {box, glow, lin, makeGleb, makeVera, pocketMark, std} from './cast';
import {drawMark, RingTex} from './mind';

export type DevState = {
  t: number; set: number; ring: number; k: number;
  // серия 3
  empty?: boolean; // без Глеба
  dead?: boolean; // экран погас
  text?: string; // этаж на табло лифта
  open?: number; // двери лифта 0..1
  crew?: boolean; // Вера и Глеб спиной к нам перед лифтом
  cabRing?: number; // Ноль внутри пустой кабины
};
const DX = 14;
const board = (s: string, w: number, h: number, size: number, col: string, bg: string) => {
  const {c, ctx} = canvas(w, h);
  ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);
  ctx.font = `${size}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'top'; ctx.fillStyle = col;
  ctx.fillText(s, w / 2, Math.round((h - size) / 2));
  binarize(ctx, w, h, bg);
  return new THREE.MeshBasicMaterial({map: toTex(c), color: new THREE.Color(1.5, 1.5, 1.5), toneMapped: false});
};
export class Devices {
  scene = new THREE.Scene();
  gleb: Human = makeGleb(0.02);
  pocket = pocketMark();
  vera: Human = makeVera(0.018);
  cabTex = new RingTex(110, 176, 1.8);
  cabM = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 2.4), this.cabTex.mat);
  cabL = new THREE.PointLight(lin(P.signal), 0, 9, 1.2);
  cab!: THREE.Mesh;
  warm!: THREE.PointLight;
  scr: {c: CanvasRenderingContext2D; tex: THREE.CanvasTexture; l: THREE.PointLight}[] = [];
  flaps: THREE.Mesh[] = [];
  doors: THREE.Mesh[] = [];
  constructor() {
    const s = this.scene;
    s.background = lin('#05060E');
    s.fog = new THREE.FogExp2(lin('#0A0C1A').getHex(), 0.05);
    s.add(new THREE.HemisphereLight(lin('#4A5AA0'), lin('#140E18'), 1.0));
    s.add(this.gleb.root);
    this.gleb.torso.add(this.pocket.g);
    const steel = std({map: toTex(metal(51, '#5A6684')), metalness: 0.5, roughness: 0.45}), dark = std({color: '#141824', roughness: 0.4});
    const room = (i: number, wall: string, warm: string) => {
      const g = new THREE.Group();
      g.position.x = i * DX;
      const w = new THREE.Mesh(new THREE.PlaneGeometry(9, 5), std({map: toTex(i === 0 ? tiles(52, wall, '#2A3450', 64, 64) : concrete(53 + i, wall, 64, 64, false), true, [4, 2.4])}));
      w.position.set(0, 2.5, -2.2); w.receiveShadow = true;
      const f = new THREE.Mesh(new THREE.PlaneGeometry(9, 9), std({map: toTex(tiles(57 + i, '#3A445E', '#2E3750', 64, 64), true, [3, 3]), roughness: 0.3}));
      f.rotation.x = -Math.PI / 2; f.receiveShadow = true;
      const l = new THREE.SpotLight(lin(warm), i === 1 ? 22 : 45, 9, 0.7, 0.7, 1.4);
      l.position.set(-1.4, 3.6, 2.4); l.target.position.set(0, 0.9, -0.2); l.castShadow = true;
      g.add(w, f, l, l.target);
      s.add(g);
      return g;
    };
    const screen = (g: THREE.Group, x: number, y: number, z: number, w: number, h: number) => {
      const {c, ctx} = canvas(40, 44), tex = toTex(c), m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({map: tex, color: new THREE.Color(1.8, 1.8, 1.8), toneMapped: false}));
      g.add(box(w + 0.08, h + 0.08, 0.06, dark, x, y, z - 0.035));
      m.position.set(x, y, z);
      const l = new THREE.PointLight(lin(P.signal), 0, 3.5, 1.5);
      l.position.set(x, y, z + 0.5);
      g.add(m, l);
      this.scr.push({c: ctx, tex, l});
    };
    // 0. турникет метро
    let g = room(0, '#5E7298', '#CFE0FF');
    for (const x of [-0.62, 0.62]) { g.add(box(0.34, 1.05, 1.2, steel, x, 0.525, 0)); g.add(new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.02, 1.1), glow(P.cyan, 1.5)).translateX(x).translateY(1.06)); }
    for (const sd of [-1, 1]) { const f = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.6, 0.03), new THREE.MeshStandardMaterial({color: '#9FE8FF', transparent: true, opacity: 0.45, emissive: lin(P.cyan, 0.4)})); f.position.set(sd * 0.23, 0.72, 0.1); f.userData.sd = sd; this.flaps.push(f); g.add(f); }
    const m0 = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 0.42), board('МЕТРО', 80, 20, 16, '#FFFFFF', '#B01030')); m0.position.set(0.1, 1.95, -2.1); g.add(m0);
    screen(g, 0.62, 0.72, 0.62, 0.3, 0.34);
    // 1. автомат с кофе
    g = room(1, '#6A5A58', '#FFD9A0');
    g.add(box(1.25, 2.15, 0.8, std({color: '#7A3A24', roughness: 0.5}), 0, 1.08, -0.5), box(1.1, 0.5, 0.04, dark, 0, 0.72, -0.1));
    const m1 = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.34), board('КОФЕ', 64, 20, 16, '#FFC060', '#2A1408')); m1.position.set(0, 1.93, -0.09); g.add(m1);
    g.add(box(0.2, 0.09, 0.14, steel, 0, 0.92, -0.02), box(0.13, 0.16, 0.13, std({color: '#F0E6D8'}), 0, 0.6, 0.02), box(0.5, 0.03, 0.26, steel, 0, 0.5, 0.02));
    screen(g, 0, 1.4, -0.07, 0.6, 0.62);
    // 2. лифт
    g = room(2, '#56607E', '#E4ECFF');
    g.add(box(2.6, 3.6, 0.2, std({map: toTex(concrete(60, '#6A7592', 64, 64, false), true, [2, 2])}), -1.95, 1.8, -0.6), box(2.6, 3.6, 0.2, std({map: toTex(concrete(61, '#6A7592', 64, 64, false), true, [2, 2])}), 1.95, 1.8, -0.6), box(1.3, 1.4, 0.2, std({color: '#6A7592'}), 0, 2.9, -0.6));
    const cab = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 2.4), glow('#FFE2B4', 0.75)); cab.position.set(0, 1.1, -1.7); g.add(cab);
    const cl = new THREE.PointLight(lin('#FFE2B4'), 6, 3, 1.5); cl.position.set(0, 2.0, -0.7); g.add(cl);
    this.cab = cab; this.warm = cl; this.cabM.position.set(0, 1.1, -1.68); this.cabL.position.set(0, 1.3, -1.1); g.add(this.cabM, this.cabL);
    for (const sd of [-1, 1]) { const d = box(0.66, 2.2, 0.05, steel, sd * 0.33, 1.1, -0.66); d.userData.sd = sd; this.doors.push(d); g.add(d); g.add(box(0.07, 2.25, 0.26, dark, sd * 0.68, 1.12, -0.58)); }
    screen(g, 0, 2.6, -0.48, 0.5, 0.54);
    // 3. проходная лаборатории
    g = room(3, '#4E5A7A', '#BFD4FF');
    for (const x of [-0.62, 0.62]) g.add(box(0.2, 2.2, 0.5, steel, x, 1.1, 0), new THREE.Mesh(new THREE.BoxGeometry(0.03, 2.0, 0.04), glow(P.cyan, 2)).translateX(x * 0.82).translateY(1.05).translateZ(0.26));
    g.add(box(1.44, 0.62, 0.5, steel, 0, 2.5, 0));
    const m3 = new THREE.Mesh(new THREE.PlaneGeometry(1.36, 0.28), board('ПРОХОДНАЯ', 96, 20, 16, '#BFF4FF', '#0A2030')); m3.position.set(0, 2.98, 0.2); g.add(box(1.44, 0.36, 0.3, dark, 0, 2.98, 0.03), m3);
    screen(g, 0, 2.48, 0.27, 0.48, 0.52);
    // 4. парковка: автомат и шлагбаум
    g = room(4, '#4A5468', '#FFD0A0');
    g.add(box(0.72, 1.75, 0.5, std({color: '#D8A020', roughness: 0.5}), -0.05, 0.875, -0.2), box(0.4, 0.1, 0.03, dark, -0.05, 0.62, 0.06), box(0.26, 1.0, 0.26, steel, 0.8, 0.5, -0.5));
    for (let i = 0; i < 6; i++) g.add(box(0.4, 0.12, 0.05, std({color: i % 2 ? '#F0E8E0' : '#C01A34', roughness: 0.5}), 0.8 - i * 0.4, 0.98, -0.62));
    const m4 = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 0.42), board('ПАРКОВКА', 88, 22, 16, '#FFFFFF', '#1450B0')); m4.position.set(-0.05, 2.2, -2.1); g.add(m4);
    screen(g, -0.05, 1.25, 0.09, 0.52, 0.56);
    s.add(this.vera.root);
  }
  update(st: DevState) {
    const {t, set, k} = st, h = this.gleb.root, x = set * DX;
    this.pocket.draw(t);
    this.gleb.root.visible = !st.empty; this.pocket.g.visible = !st.crew; this.vera.root.visible = !!st.crew;
    if (st.crew) { this.vera.root.position.set(x - 0.42, 0, 1.35); this.vera.root.rotation.y = Math.PI; poseStand(this.vera, t, 0, -0.06); h.position.set(x + 0.46, 0, 1.15); h.rotation.y = Math.PI; poseStand(this.gleb, t, 0, -0.08); }
    else if (set === 2) { h.position.set(x, 0, -1.15); h.rotation.y = 0; poseStand(this.gleb, t, 0, 0.1); }
    else if (set === 1) { h.position.set(x - 1.0 + k * 0.75, 0, 0.75); h.rotation.y = Math.PI / 2; poseWalk(this.gleb, t * 6, 0.85); }
    else { h.position.set(x, 0, set === 0 ? 0.5 - k * 1.3 : -1.3 + k * 1.2); h.rotation.y = set === 0 ? Math.PI : 0; poseWalk(this.gleb, t * 6, 0.85); }
    for (const f of this.flaps) f.position.x = f.userData.sd * (0.23 + 0.3 * Math.min(1, k * 8));
    for (const d of this.doors) d.position.x = d.userData.sd * (0.33 + 0.62 * (st.open ?? 1 - Math.min(1, k * 1.15)));
    const cr = st.cabRing ?? 0;
    this.cabM.visible = cr > 0; this.cab.visible = cr <= 0; this.cabL.intensity = 26 * cr; this.warm.intensity = cr > 0 ? 0 : 6;
    if (cr > 0) this.cabTex.ring(t, cr, '#12020A', 0.34);
    this.scr.forEach((q, i) => {
      const on = i === set && st.ring > 0;
      if (i === set && st.text) { q.c.fillStyle = '#12040A'; q.c.fillRect(0, 0, 40, 44); q.c.font = `32px ${FONT}`; q.c.textAlign = 'center'; q.c.textBaseline = 'top'; q.c.fillStyle = '#FFB43A'; q.c.fillText(st.text, 21, 5); }
      else if (i === set && st.dead) { q.c.fillStyle = '#05060A'; q.c.fillRect(0, 0, 40, 44); }
      else if (on) drawMark(q.c, 40, 44, t, '#2A0410');
      else { q.c.fillStyle = '#06222E'; q.c.fillRect(0, 0, 40, 44); q.c.fillStyle = P.cyan; for (let j = 0; j < 7; j++) q.c.fillRect(11 + j, 21 + j, 3, 3); for (let j = 0; j < 12; j++) q.c.fillRect(17 + j, 27 - j, 3, 3); }
      q.tex.needsUpdate = true;
      q.l.intensity = on ? 7 * st.ring : 0;
      q.l.color.copy(lin(P.signal));
    });
  }
}
