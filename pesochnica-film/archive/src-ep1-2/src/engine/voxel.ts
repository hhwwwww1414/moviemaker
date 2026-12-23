// Воксельные модели: набор кубиков с цветом (и опциональным свечением),
// собирается в два InstancedMesh: освещаемый (Standard) и самосветящийся (Basic, HDR).
import * as THREE from 'three';
import {hexLin, P} from './palette';
import {mulberry32, Rng} from './rng';

export type Vox = {x: number; y: number; z: number; c: string; e?: number};

export class VoxelSet {
  v: Vox[] = [];
  private keys = new Map<string, number>();
  constructor(public r: Rng = mulberry32(1), public jitterAmt = 0.07) {}
  set(x: number, y: number, z: number, c: string, e?: number) {
    const k = `${x},${y},${z}`;
    const i = this.keys.get(k);
    const vox = {x, y, z, c, e};
    if (i !== undefined) this.v[i] = vox;
    else {
      this.keys.set(k, this.v.length);
      this.v.push(vox);
    }
  }
  del(x: number, y: number, z: number) {
    const k = `${x},${y},${z}`;
    const i = this.keys.get(k);
    if (i !== undefined) {
      this.v[i] = {...this.v[i], c: ''};
    }
  }
  box(x0: number, y0: number, z0: number, w: number, h: number, d: number, c: string | ((x: number, y: number, z: number) => string | null), e?: number) {
    for (let x = x0; x < x0 + w; x++)
      for (let y = y0; y < y0 + h; y++)
        for (let z = z0; z < z0 + d; z++) {
          const col = typeof c === 'function' ? c(x, y, z) : c;
          if (col) this.set(x, y, z, col, e);
        }
  }
  // Только оболочка (видимые воксели), внутренние не нужны — экономия инстансов.
  shell(x0: number, y0: number, z0: number, w: number, h: number, d: number, c: string | ((x: number, y: number, z: number) => string | null)) {
    this.box(x0, y0, z0, w, h, d, (x, y, z) => {
      const edge = x === x0 || x === x0 + w - 1 || y === y0 || y === y0 + h - 1 || z === z0 || z === z0 + d - 1;
      if (!edge) return null;
      return typeof c === 'function' ? c(x, y, z) : c;
    });
  }
  build(size: number, opts: {cast?: boolean; receive?: boolean; rough?: number; metal?: number} = {}) {
    const g = new THREE.Group();
    const solid = this.v.filter((v) => v.c && !v.e);
    const glow = this.v.filter((v) => v.c && v.e);
    const geo = new THREE.BoxGeometry(size, size, size);
    const m = new THREE.Matrix4();
    const col = new THREE.Color();
    if (solid.length) {
      const mat = new THREE.MeshStandardMaterial({roughness: opts.rough ?? 0.82, metalness: opts.metal ?? 0.05});
      const im = new THREE.InstancedMesh(geo, mat, solid.length);
      solid.forEach((v, i) => {
        m.makeTranslation(v.x * size, v.y * size, v.z * size);
        im.setMatrixAt(i, m);
        const [r, gg, b] = hexLin(v.c);
        const k = 1 + (this.r() - 0.5) * 2 * this.jitterAmt;
        col.setRGB(r * k, gg * k, b * k, THREE.LinearSRGBColorSpace);
        im.setColorAt(i, col);
      });
      im.castShadow = opts.cast ?? true;
      im.receiveShadow = opts.receive ?? true;
      g.add(im);
    }
    if (glow.length) {
      const mat = new THREE.MeshBasicMaterial({toneMapped: false});
      const im = new THREE.InstancedMesh(geo, mat, glow.length);
      glow.forEach((v, i) => {
        m.makeTranslation(v.x * size, v.y * size, v.z * size);
        im.setMatrixAt(i, m);
        const [r, gg, b] = hexLin(v.c);
        col.setRGB(r * v.e!, gg * v.e!, b * v.e!, THREE.LinearSRGBColorSpace);
        im.setColorAt(i, col);
      });
      g.add(im);
    }
    return g;
  }
}

