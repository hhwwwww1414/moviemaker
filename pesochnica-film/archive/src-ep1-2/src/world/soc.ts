// Мир «Центр кибербезопасности»: Вера лицом к камере, за ней стена экранов.
import * as THREE from 'three';
import {Human, poseStand} from '../engine/human';
import {P} from '../engine/palette';
import {clamp, mulberry32, smooth} from '../engine/rng';
import {canvas, concrete, metal, tiles, toTex} from '../engine/tex';
import {box, glow, lin, makeVera, std} from './cast';
import {LAND} from './land';
import {RingTex} from './mind';

export type SocState = {t: number; turn: number; alarm: number; found: number; ring: number};

const RX = 0.04, RY = 2.0; // центр кольца на стене: вокруг головы Веры
export class Soc {
  scene = new THREE.Scene();
  vera: Human = makeVera(0.018);
  map = canvas(180, 100);
  mapTex = toTex(this.map.c);
  small: RingTex[] = [];
  mapM!: THREE.MeshBasicMaterial;
  base: HTMLCanvasElement;
  alarmL = new THREE.PointLight(lin(P.signal), 0, 9, 1.5);
  beacon = glow(P.signal, 1);

  constructor() {
    const s = this.scene;
    s.background = lin('#05060E');
    s.fog = new THREE.FogExp2(lin('#081020').getHex(), 0.04);
    s.add(new THREE.HemisphereLight(lin('#3A5AA0'), lin('#0E0A14'), 1.0));
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(9, 9), std({map: toTex(tiles(9, '#2A3450', '#222A42', 64, 64), true, [3, 3]), roughness: 0.3}));
    fl.rotation.x = -Math.PI / 2;
    fl.receiveShadow = true;
    s.add(fl);
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(9, 5), std({map: toTex(concrete(25, '#3A4260', 64, 64, false), true, [3, 2])}));
    wall.position.set(0, 2.5, -2.6);
    s.add(wall);
    const frame = std({map: toTex(metal(26, '#2C3450')), metalness: 0.5});
    // большая карта
    s.add(box(2.6, 1.54, 0.12, frame, 0.35, 2.68, -2.5));
    this.mapM = new THREE.MeshBasicMaterial({map: this.mapTex, toneMapped: false, color: new THREE.Color(1.5, 1.5, 1.5)});
    const m = new THREE.Mesh(new THREE.PlaneGeometry(2.45, 1.36), this.mapM);
    m.position.set(0.35, 2.68, -2.43);
    s.add(m);
    // ряды малых экранов
    for (let r = 0; r < 2; r++) for (let i = 0; i < 4; i++) {
      const x = -1.29 + i * 0.86, y = 1.62 - r * 0.66;
      s.add(box(0.8, 0.6, 0.1, frame, x, y, -2.5));
      const f = new RingTex(48, 36, 1.5);
      const p = new THREE.Mesh(new THREE.PlaneGeometry(0.72, 0.52), f.mat);
      p.position.set(x, y, -2.44);
      s.add(p);
      this.small.push(f);
    }
    this.base = canvas(180, 100).c;
    const bx = this.base.getContext('2d')!;
    bx.fillStyle = '#04101C';
    bx.fillRect(0, 0, 180, 100);
    bx.fillStyle = '#1C6A8C';
    LAND.forEach((row, y) => { for (let x = 0; x < 180; x++) if (row[x] === '#' && (x + y) % 2 === 0) bx.fillRect(x, y + 6, 1, 1); });

    // маячок тревоги
    const bc = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 0.18, 10), this.beacon);
    bc.position.set(0.35, 3.68, -2.35);
    s.add(bc);
    this.alarmL.position.set(0, 3.4, -1.2);
    s.add(this.alarmL);

    s.add(this.vera.root);
    const key = new THREE.SpotLight(lin('#D8E8FF'), 26, 7, 0.5, 0.7, 1.5);
    key.position.set(-1.3, 2.3, 2.6);
    key.target.position.set(0, 1.4, 0);
    s.add(key, key.target);
    for (const [x, c, i] of [[-1.4, P.cyan, 26], [1.4, P.signal, 9]] as const) {
      const r = new THREE.SpotLight(lin(c), i, 5, 0.6, 0.6, 1.5);
      r.position.set(x, 2.4, -1.6);
      r.target.position.set(0, 1.35, 0);
      s.add(r, r.target);
    }
  }

  // Одно кольцо на всю стену: каждый экран показывает свой кусок
  private wallRing(c: CanvasRenderingContext2D, W: number, H: number, x0: number, y0: number, w: number, h: number, t: number, k: number) {
    c.fillStyle = '#0C0207';
    c.fillRect(0, 0, W, H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const wx = x0 + ((x + 0.5) / W - 0.5) * w, wy = y0 - ((y + 0.5) / H - 0.5) * h, dx = (wx - RX) / 0.86, dy = (wy - RY) / 1.16;
      const d = Math.hypot(dx, dy), a = Math.atan2(dy, dx);
      if (d < 0.83 || d > 1.75 || (a + Math.PI) / 6.2832 > k) continue;
      const n = Math.abs(Math.sin(Math.floor(wx * 70) * 12.9898 + Math.floor(wy * 70) * 78.233 + Math.floor(t * 9)) * 43758.5453) % 1;
      const e = d < 1 ? 1 : Math.pow(1 - (d - 1) / 0.75, 4.5), wv = Math.pow(0.5 + 0.5 * Math.sin(a * 2 - t * 4), 4) * 0.35;
      if (n > e + wv * 0.4) continue;
      c.fillStyle = d < 0.89 && n < 0.8 + wv ? '#FFE3C8' : d < 1.12 ? P.signal : '#A00C2A';
      c.fillRect(x, y, 1, 1);
    }
  }

  update(st: SocState) {
    const t = st.t;
    poseStand(this.vera, t, 0, 0.0);
    const k = smooth(st.turn);
    this.vera.root.rotation.y = Math.PI * (1 - k) * 0.95;
    this.vera.head.rotation.y = (1 - k) * -0.5 + 0.06 * Math.sin(t * 0.8);
    this.vera.foreL.rotation.x = -0.9; // планшет-поза: рука согнута
    this.vera.armL.rotation.x = -0.25;
    const bl = 0.5 + 0.5 * Math.sin(t * 8);
    this.alarmL.intensity = 16 * st.alarm * bl;
    this.beacon.color.copy(lin(P.signal, 0.6 + 7 * st.alarm * bl));
    const {ctx} = this.map;
    ctx.drawImage(this.base, 0, 0);
    const X = 109, Y = 23;
    ctx.fillStyle = P.signal;
    const f = clamp(st.found);
    if (f > 0) {
      ctx.fillRect(X - 1, Y - 1, 3, 3);
      const R = Math.round(4 + ((t * 14) % 22));
      ctx.strokeStyle = P.signal;
      ctx.strokeRect(X - R + 0.5, Y - R + 0.5, R * 2, R * 2);
      // вторая точка — копия ушла
      const d = Math.round(26 * f);
      for (let i = 0; i < d; i += 2) ctx.fillRect(X - i, Y + Math.round(i * 0.35), 1, 1);
      ctx.fillRect(X - d - 1, Y + Math.round(d * 0.35) - 1, 3, 3);
    }
    if (st.ring > 0) this.wallRing(ctx, 180, 100, 0.35, 2.68, 2.45, 1.36, t, st.ring);
    this.mapTex.needsUpdate = true;
    this.small.forEach((sc, i) => {
      if (st.ring > 0) { this.wallRing(sc.cv.ctx, 48, 36, -1.29 + (i % 4) * 0.86, 1.62 - Math.floor(i / 4) * 0.66, 0.72, 0.52, t, st.ring); sc.tex.needsUpdate = true; return; }
      const c = sc.cv.ctx, r = mulberry32(i * 31 + Math.floor(t * 4 + i));
      c.fillStyle = '#04101A';
      c.fillRect(0, 0, 48, 36);
      c.fillStyle = i % 3 === 0 ? '#2AA8D0' : '#1A6A90';
      if (i % 2) for (let y = 4; y < 34; y += 5) c.fillRect(4, y, 10 + Math.floor(mulberry32(i * 9 + y + Math.floor(t * 3))() * 28), 2);
      else for (let x = 4; x < 44; x += 5) { const h = 4 + Math.floor(r() * 24); c.fillRect(x, 32 - h, 3, h); }
      sc.tex.needsUpdate = true;
    });
  }
}
