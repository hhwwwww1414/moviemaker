// Герои «Песочницы». Силуэты различаются формой: Глеб — объёмное худи и рюкзак,
// Вера — длинное пальто и пучок, охранник — широкий, в фуражке; Ноль — куб с улыбкой.
import * as THREE from 'three';
import {Human, makeHuman} from '../engine/human';
import {hexLin, P} from '../engine/palette';
import {mulberry32} from '../engine/rng';
import {canvas, toTex} from '../engine/tex';
import {VoxelSet} from '../engine/voxel';

export const lin = (hex: string, k = 1) => {
  const [r, g, b] = hexLin(hex);
  return new THREE.Color(r * k, g * k, b * k);
};
export const std = (o: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial({roughness: 0.85, metalness: 0.05, ...o});
export const glow = (hex: string, k: number) => new THREE.MeshBasicMaterial({color: lin(hex, k), toneMapped: false});
export const box = (w: number, h: number, d: number, mat: THREE.Material | THREE.Material[], x = 0, y = 0, z = 0) => {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.castShadow = m.receiveShadow = true;
  return m;
};

export const makeGleb = (vs = 0.02) =>
  makeHuman({seed: 41, vs, coat: '#D9762A', coat2: '#8A4416', pants: '#2A3350', shoes: '#D8D2C8', skin: '#D9A07E', hair: '#3A2212', hairStyle: 'short', scarf: '#B85A1C', backpack: '#35507A', build: 1.12});

export const makeVera = (vs = 0.02): Human => {
  const h = makeHuman({seed: 52, vs, coat: '#A9B8CC', coat2: '#5C6E88', pants: '#1E2230', skin: '#E0AE90', hair: '#2A1510', hairStyle: 'short', longCoat: true, build: 0.9, height: 0.98});
  const bun = new VoxelSet(mulberry32(3), 0.06);
  for (let x = -3; x <= 3; x++) for (let y = -3; y <= 3; y++) for (let z = -3; z <= 3; z++) if (Math.hypot(x, y, z) < 3.2) bun.set(x, y, z, '#3A1E16');
  const g = bun.build(vs);
  g.position.set(0, 0.25, -0.075);
  h.head.add(g);
  return h;
};

export const makeGuard = (vs = 0.024) =>
  makeHuman({seed: 63, vs, coat: '#3C5C94', coat2: '#1E2E50', pants: '#1C2438', skin: '#C98A68', hairStyle: 'cap', cap: '#24386A', build: 1.25, height: 1.04});

// ——— Лицо Ноля ———
export type Face = 'smile' | 'flat' | 'closed' | 'peek' | 'strain' | 'off';
export const drawFace = (ctx: CanvasRenderingContext2D, W: number, H: number, face: Face, k: number, col: string = P.bone, bg = '#08020A') => {
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  if (face === 'off' || k <= 0) return;
  const u = Math.min(W / 80, H / 60), cx = W / 2, cy = H / 2;
  const R = (x: number, y: number, w: number, h: number) => ctx.fillRect(Math.round(cx + x * u), Math.round(cy + y * u), Math.max(1, Math.round(w * u)), Math.max(1, Math.round(h * u)));
  ctx.fillStyle = col;
  const eye = (x: number, h: number) => R(x - 3.5, -8 - h / 2, 7, h);
  if (face === 'peek') {
    eye(12, 18 * k);
    R(-16, -8, 8, 2);
    return;
  }
  if (face === 'closed') {
    R(-16, -8, 8, 2);
    R(8, -8, 8, 2);
    return;
  }
  if (face === 'strain') {
    for (let i = 0; i < 5; i++) {
      R(-17 + i * 2, -15 + i * 2, 4, 3);
      R(13 - i * 2, -15 + i * 2, 4, 3);
    }
    R(-12, 12, 24, 3);
    return;
  }
  eye(-12, 18 * k);
  eye(12, 18 * k);
  if (face === 'flat') return R(-14, 13, 28 * k, 3);
  const n = Math.round(44 * k);
  for (let i = 0; i <= n; i++) {
    const a = Math.PI * (0.08 + 0.84 * (i / 44));
    R(-Math.cos(a) * 24 - 2, 6 + Math.sin(a) * 12, 4, 4);
  }
};

export class FaceTex {
  cv: ReturnType<typeof canvas>;
  tex: THREE.CanvasTexture;
  mat: THREE.MeshBasicMaterial;
  constructor(public w = 80, public h = 60, k = 1.9) {
    this.cv = canvas(w, h);
    this.tex = toTex(this.cv.c);
    this.mat = new THREE.MeshBasicMaterial({map: this.tex, toneMapped: false});
    this.mat.color.setScalar(k);
  }
  draw(face: Face, k: number, col?: string, bg?: string) {
    drawFace(this.cv.ctx, this.w, this.h, face, k, col, bg);
    this.tex.needsUpdate = true;
  }
}

// Куб Ноля: тёмный корпус, красные рёбра, лицо
export class ZeroCube {
  g = new THREE.Group();
  face = new FaceTex(48, 48, 2.2);
  edge = glow(P.signal, 4);
  light = new THREE.PointLight(lin(P.signal), 6, 6, 1.8);
  constructor(public s = 1.2, light = true) {
    const body = box(s, s, s, std({color: '#1C1420', roughness: 0.5, metalness: 0.3}));
    this.g.add(body);
    const e = s * 0.05, h = s / 2;
    for (const a of [-h, h]) for (const b of [-h, h]) {
      this.g.add(new THREE.Mesh(new THREE.BoxGeometry(s + e, e, e), this.edge).translateY(a).translateZ(b));
      this.g.add(new THREE.Mesh(new THREE.BoxGeometry(e, s + e, e), this.edge).translateX(a).translateZ(b));
      this.g.add(new THREE.Mesh(new THREE.BoxGeometry(e, e, s + e), this.edge).translateX(a).translateY(b));
    }
    const f = new THREE.Mesh(new THREE.PlaneGeometry(s * 0.9, s * 0.9), this.face.mat);
    f.position.z = h + 0.005 * s;
    this.g.add(f);
    if (light) {
      this.light.position.set(0, 0, h + 0.5);
      this.g.add(this.light);
    }
  }
}

// Красная улыбка, просвечивающая сквозь карман худи
export const pocketSmile = () => {
  const g = new THREE.Group();
  const f = new FaceTex(24, 24, 1);
  f.draw('smile', 1, '#FFF0E0', '#A00C22');
  f.mat.color.setScalar(1.5);
  const p = new THREE.Mesh(new THREE.PlaneGeometry(0.17, 0.17), f.mat);
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(0.23, 0.23), new THREE.MeshBasicMaterial({color: lin(P.signal, 0.16), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false}));
  p.position.z = 0.004;
  g.add(halo, p);
  const l = new THREE.PointLight(lin(P.signal), 0.12, 0.7, 2);
  l.position.z = 0.18;
  g.add(l);
  g.position.set(0.0, 0.1, 0.135);
  return g;
};
