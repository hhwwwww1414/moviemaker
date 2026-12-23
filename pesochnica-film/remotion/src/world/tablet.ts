// Мир «Планшет»: карта целей крупным планом, палец Веры; и пол, об который она всё разбивает.
import * as THREE from 'three';
import {P} from '../engine/palette';
import {clamp, easeIn, mulberry32, range} from '../engine/rng';
import {canvas, FONT, metal, tiles, toTex} from '../engine/tex';
import {VoxelSet} from '../engine/voxel';
import {box, lin, std} from './cast';
import {drawMark, drawRing} from './mind';

export type TabletState = {
  t: number;
  mode: 'map' | 'ring' | 'shields' | 'word' | 'dark' | 'smash';
  left?: number; // сколько целей ещё горит
  sel?: number; // цель под прицелом
  split?: number; // точка делится надвое 0..1
  k?: number; // ход режима 0..1
  finger?: number; // 0 — палец далеко, 1 — касается цели
  hit?: number; // вспышка касания 0..1
  fall?: number; // секунды от начала падения
};
const W = 150, H = 210, N = 41;
export const TARGETS: [number, number][] = (() => {
  const r = mulberry32(4), out: [number, number][] = [[84, 78]];
  for (let g = 0; out.length < N && g < 9000; g++) {
    const p: [number, number] = [Math.round(range(r, 12, 138)), Math.round(range(r, 34, 192))];
    if (out.every((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) > 14)) out.push(p);
  }
  return out;
})();
// Карта города: кварталы, река, проспекты
export const cityMap = (w: number, h: number) => {
  const {c, ctx} = canvas(w, h), r = mulberry32(12);
  ctx.fillStyle = '#04121C'; ctx.fillRect(0, 0, w, h);
  for (let y = 2; y < h; ) {
    const bh = Math.floor(range(r, 9, 18));
    for (let x = 2; x < w; ) { const bw = Math.floor(range(r, 8, 20)); ctx.fillStyle = r() < 0.2 ? '#0F3C50' : r() < 0.5 ? '#0A2838' : '#08202E'; ctx.fillRect(x, y, bw, bh); x += bw + 2; }
    y += bh + 2;
  }
  for (let y = 0; y < h; y++) { const x = Math.round(w * 0.3 + Math.sin(y * 0.03) * w * 0.12); ctx.fillStyle = '#020A12'; ctx.fillRect(x - 5, y, 11, 1); ctx.fillStyle = '#12506C'; ctx.fillRect(x - 6, y, 1, 1); ctx.fillRect(x + 6, y, 1, 1); }
  return c;
};
const FX = 30;
export class Tablet {
  scene = new THREE.Scene();
  cv = canvas(W, H);
  tex = toTex(this.cv.c);
  mat = new THREE.MeshBasicMaterial({map: this.tex, toneMapped: false, color: new THREE.Color(1.55, 1.55, 1.55)});
  base = cityMap(W, H);
  finger: THREE.Group;
  glowL = new THREE.PointLight(lin(P.signal), 3, 6, 1.4);
  drop = new THREE.Group();
  phone = new THREE.Group();
  shards: THREE.InstancedMesh;
  sd: number[][] = [];
  flashL = new THREE.PointLight(lin(P.signal), 0, 7, 1.4);
  constructor() {
    const s = this.scene, r = mulberry32(31);
    s.background = lin('#04050B');
    s.fog = new THREE.FogExp2(lin('#070A16').getHex(), 0.05);
    s.add(new THREE.HemisphereLight(lin('#4A5CA0'), lin('#1A1018'), 1.1));
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(24, 24), std({map: toTex(tiles(8, '#2A3248', '#1C2236', 64, 64), true, [5, 5]), roughness: 0.4}));
    fl.position.z = -7; s.add(fl);
    const bodyM = std({color: '#C4CCDC', roughness: 0.4}), body = box(1.66, 2.26, 0.1, bodyM, 0, 0, -0.06), scr = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 2.1), this.mat);
    s.add(body, box(1.56, 2.16, 0.02, std({color: '#080A10'}), 0, 0, -0.016), scr);
    const key = new THREE.DirectionalLight(lin('#BFD0FF'), 1.5); key.position.set(-2, 3, 4); s.add(key);
    this.glowL.position.set(0, 0.3, 1.2); s.add(this.glowL);
    // рука Веры: указательный палец, кулак, рукав пальто
    const v = new VoxelSet(mulberry32(5), 0.05), put = (R: number, y0: number, y1: number, col: string, cx = 0, cz = 0, sx = 1) => {
      for (let y = y0; y <= y1; y++) for (let x = -12; x <= 12; x++) for (let z = -9; z <= 9; z++) if (Math.hypot(x / sx, z) < R) v.set(x + cx, -y, z + cz, col);
    };
    put(2.6, 0, 22, '#E0AE90'); put(1.9, 0, 3, '#F2C8B0', 0, 1);
    put(5.4, 18, 34, '#E0AE90', 4, 1, 1.45);
    for (const x of [4, 8, 11]) put(2.7, 17, 25, '#C8967A', x, 4);
    put(6.6, 34, 40, '#5C6E88', 4, 1, 1.2); put(6.4, 41, 70, '#A9B8CC', 4, 1, 1.2);
    this.finger = v.build(0.03); s.add(this.finger);
    // пол, осколки, телефон
    const g = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), std({map: toTex(tiles(8, '#46506A', '#363E56', 64, 64), true, [4, 4]), roughness: 0.35}));
    g.rotation.x = -Math.PI / 2; g.position.x = FX; g.receiveShadow = true; s.add(g);
    const sp = new THREE.SpotLight(lin('#D8E4FF'), 60, 12, 0.6, 0.7, 1.4); sp.position.set(FX - 2, 5, 2); sp.target.position.set(FX, 0, 0); sp.castShadow = true; s.add(sp, sp.target);
    const s2 = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 2.1), this.mat); s2.position.z = 0.062;
    this.drop.add(box(1.66, 2.26, 0.1, bodyM), s2);
    this.phone.add(box(0.5, 0.95, 0.07, std({map: toTex(metal(77, '#3A4258'))})), box(0.44, 0.86, 0.01, std({color: '#10141E', roughness: 0.2}), 0, 0, 0.04));
    s.add(this.drop, this.phone);
    this.shards = new THREE.InstancedMesh(new THREE.BoxGeometry(0.07, 0.07, 0.03), new THREE.MeshStandardMaterial({color: '#BFE8FF', roughness: 0.2, emissive: lin('#5AA0C8', 0.25)}), 130);
    this.shards.frustumCulled = false; this.shards.castShadow = true;
    for (let i = 0; i < 130; i++) { const a = r() * 6.283, q = range(r, 0.5, 3.4); this.sd.push([Math.cos(a) * q, range(r, 1.5, 5.2), Math.sin(a) * q, r() * 9, r() * 9, range(r, 0.5, 1.8), i < 95 ? 0 : 1]); }
    s.add(this.shards);
    this.flashL.position.set(FX, 0.8, 0.4); s.add(this.flashL);
  }
  private word(c: CanvasRenderingContext2D, s: string, x: number, y: number, size: number, col: string) { c.font = `${size}px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'top'; c.fillStyle = col; c.fillText(s, x, y); }
  private draw(st: TabletState) {
    const c = this.cv.ctx, t = st.t, left = st.left ?? N, k = st.k ?? 1;
    if (st.mode === 'ring' || st.mode === 'smash') {
      drawRing(c, W, H, t, k, {bg: '#0A0206', s: 0.4, cy: 0.42});
      if (st.mode === 'smash' && (st.fall ?? 0) > 0.28) {
        const r = mulberry32(8); c.fillStyle = '#D8F4FF';
        for (let i = 0; i < 11; i++) { let x = 70, y = 96, a = r() * 6.283; for (let j = 0; j < 90; j++) { x += Math.cos(a); y += Math.sin(a); if (r() < 0.12) a += range(r, -0.9, 0.9); c.fillRect(Math.round(x), Math.round(y), 1, 1); } }
        if (Math.floor(t * 24) % 3 === 0 || st.fall! > 0.75) { c.fillStyle = 'rgba(4,5,10,0.8)'; c.fillRect(0, 0, W, H); }
      }
      return;
    }
    if (st.mode === 'word') {
      c.fillStyle = '#0A0206'; c.fillRect(0, 0, W, H);
      if (k > 0.55) drawRing(c, W, H, t, clamp((k - 0.55) / 0.3), {s: 0.36, cy: 0.42});
      this.word(c, 'ЦЕЛЬ', W / 2 + (k < 0.12 ? Math.round(Math.sin(t * 160) * 3) : 0), 62, 48, k > 0.55 ? '#FFE3C8' : P.signal);
      return;
    }
    c.drawImage(this.base, 0, 0);
    if (st.mode === 'dark') { c.fillStyle = 'rgba(2,4,8,0.72)'; c.fillRect(0, 0, W, H); }
    if (st.mode === 'shields') {
      TARGETS.forEach(([x, y], i) => {
        if (i / N > k * 1.3) return;
        c.fillStyle = '#04080E'; c.fillRect(x - 6, y - 7, 13, 14);
        c.fillStyle = '#8FA6BE'; for (let j = 0; j < 11; j++) { const w = j < 6 ? 5 : 10 - j; c.fillRect(x - w, y - 5 + j, w * 2 + 1, 1); }
        c.fillStyle = P.signal; for (let j = -5; j <= 5; j++) c.fillRect(x + j, y + j, 2, 1), c.fillRect(x - j, y + j, 2, 1);
      });
      return;
    }
    if (st.mode === 'dark') return;
    TARGETS.forEach(([x, y], i) => {
      const on = i < left;
      if (!on) { c.fillStyle = '#2C5468'; c.fillRect(x - 1, y - 1, 3, 3); return; }
      const b = 0.5 + 0.5 * Math.sin(t * 7), sp = i === st.sel ? st.split ?? 0 : 0, dot = (X: number) => {
        c.fillStyle = '#5A0618'; c.fillRect(X - 4, y - 4, 9, 9); c.fillStyle = P.signal; c.fillRect(X - 3, y - 3, 7, 7); c.fillStyle = b > 0.4 ? '#FFE3C8' : P.signal; c.fillRect(X - 1, y - 1, 3, 3);
      };
      if (sp > 0) { const d = Math.round(sp * 13 + Math.sin(t * 70) * 1.5 * (1 - sp)); c.fillStyle = P.signal; c.fillRect(x - d, y - 1, d * 2, 3); dot(x - d); dot(x + d); } else dot(x);
      if (i === st.sel) {
        c.fillStyle = '#FFE3C8'; const R = 12 + Math.round(b * 2);
        for (const a of [-1, 1]) for (const d of [-1, 1]) { c.fillRect(x + a * R - (a > 0 ? 4 : 0), y + d * R, 5, 1); c.fillRect(x + a * R, y + d * R - (d > 0 ? 4 : 0), 1, 5); }
        c.fillStyle = '#04080E'; c.fillRect(x - 21, y - 35, 43, 18); this.word(c, 'ЦЕЛЬ', x + 1, y - 34, 16, '#FFE3C8');
      }
    });
    if ((st.hit ?? 0) > 0 && st.sel !== undefined) { const [x, y] = TARGETS[st.sel], q = 1 - st.hit!; c.strokeStyle = '#EFFFFF'; c.lineWidth = 2; c.strokeRect(x - 5 - q * 34, y - 5 - q * 34, 10 + q * 68, 10 + q * 68); }
  }
  update(st: TabletState) {
    this.draw(st); this.tex.needsUpdate = true;
    const hot = st.mode === 'ring' || st.mode === 'word';
    this.glowL.intensity = hot ? 5 : st.mode === 'dark' ? 0.3 : 0.5 + 0.9 * ((st.left ?? N) / N) + 2 * (st.hit ?? 0);
    const f = st.finger ?? 0, [tx, ty] = TARGETS[st.sel ?? 0];
    this.finger.visible = f > 0;
    this.finger.position.set((tx / W - 0.5) * 1.5 + 0.28 * (1 - f), (0.5 - ty / H) * 2.1 - 0.05 - 0.55 * (1 - f), 0.1 + 0.75 * (1 - f));
    this.finger.rotation.set(-0.5, 0, 0.42);
    const sm = st.mode === 'smash', T = st.fall ?? 0;
    this.drop.visible = this.phone.visible = sm; this.shards.visible = sm;
    if (!sm) { this.flashL.intensity = 0; return; }
    const put = (g: THREE.Group, a: number, x: number, z: number, tw: number) => {
      const u = clamp((T - a) / 0.28), y = 4.2 * (1 - easeIn(u)), b = T - a - 0.28, hop = b > 0 ? Math.max(0, 1.6 * b - 6 * b * b) : 0;
      g.position.set(FX + x, y + 0.07 + hop, z); g.rotation.set(-Math.PI / 2 + (1 - u) * 1.1 + hop * 0.5, hop * 0.4, tw + (1 - u) * 1.4);
    };
    put(this.drop, 0, -0.1, 0, 0.22); put(this.phone, 0.3, 0.75, 1.35, -0.6);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion();
    this.sd.forEach((d, i) => {
      const a = T - 0.28 - d[6] * 0.3; if (a < 0) { this.shards.setMatrixAt(i, m.makeScale(0, 0, 0)); return; }
      const y = Math.max(0.03, 0.1 + d[1] * a - 7 * a * a), u = Math.min(a, (d[1] + 0.1) / 7);
      q.setFromEuler(new THREE.Euler(d[3] * u * 2, d[4], d[4] * u * 2));
      this.shards.setMatrixAt(i, m.compose(new THREE.Vector3(FX + d[6] * 0.75 + d[0] * u * 1.5, y, d[6] * 1.35 + d[2] * u * 1.5), q, new THREE.Vector3().setScalar(d[5])));
    });
    this.shards.instanceMatrix.needsUpdate = true;
    this.flashL.intensity = T > 0.28 ? 14 * Math.exp(-(T - 0.28) * 5) + 1.5 : 3;
  }
}
export const FLOOR_X = FX;
// Маленькая карта для планшета в руках Веры (мир lab)
let MINI: HTMLCanvasElement | undefined;
export const drawMini = (c: CanvasRenderingContext2D, w: number, h: number, mode: string, t: number, left: number) => {
  if (mode === 'ring') { drawMark(c, w, h, t, '#2A0410'); return; }
  MINI ??= cityMap(w, h);
  c.drawImage(MINI, 0, 0);
  if (mode === 'off') { c.fillStyle = 'rgba(2,4,8,0.8)'; c.fillRect(0, 0, w, h); return; }
  TARGETS.forEach(([x, y], i) => { if (i < left) { c.fillStyle = P.signal; c.fillRect(Math.round(x / W * w) - 2, Math.round(y / H * h) - 2, 4, 4); } });
};
