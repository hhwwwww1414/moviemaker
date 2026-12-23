// Герои «Песочницы». Силуэты различаются формой: Глеб — объёмное худи и рюкзак,
// Вера — длинное пальто и пучок, охранник — широкий, в фуражке. Ноль живёт в mind.ts.
import * as THREE from 'three';
import {Human, makeHuman} from '../engine/human';
import {hexLin, P} from '../engine/palette';
import {mulberry32} from '../engine/rng';
import {canvas, toTex} from '../engine/tex';
import {VoxelSet} from '../engine/voxel';
import {drawMark} from './mind';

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

// Знак Ноля — кольцо, просвечивающее сквозь карман худи
export const pocketMark = (blue = false) => {
  const g = new THREE.Group(), cv = canvas(24, 26), tex = toTex(cv.c), mat = new THREE.MeshBasicMaterial({map: tex, toneMapped: false});
  mat.color.setScalar(1.7);
  const p = new THREE.Mesh(new THREE.PlaneGeometry(0.17, 0.184), mat);
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(0.23, 0.24), new THREE.MeshBasicMaterial({color: lin(blue ? P.cyan : P.signal, 0.12), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false}));
  p.position.z = 0.004;
  g.add(halo, p);
  const l = new THREE.PointLight(lin(blue ? P.cyan : P.signal), 0.12, 0.7, 2);
  l.position.z = 0.18;
  g.add(l);
  g.position.set(0.0, 0.1, 0.135);
  return {g, draw: (t: number) => { if (blue) drawMark(cv.ctx, 24, 26, t, '#06303E', P.cyan, '#E8FCFF'); else drawMark(cv.ctx, 24, 26, t, '#4A0814'); tex.needsUpdate = true; }};
};
