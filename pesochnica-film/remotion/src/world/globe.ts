// Мир «Планета»: воксельная Земля. Суша — кубики, города — тёплые огни; заражение красным
// расходится от точки старта. В заставке вокруг погасшей планеты смыкается кольцо Ноля.
import * as THREE from 'three';
import {hexLin, P} from '../engine/palette';
import {clamp, mulberry32, range} from '../engine/rng';
import {glow, lin} from './cast';
import {LAND} from './land';
import {Core} from './mind';

export type GlobeState = {t: number; lon: number; tilt: number; infect: number; ring: number; arcs: number; lights?: number};
const v3 = (lat: number, lon: number, r: number) => {
  const a = (lat * Math.PI) / 180, b = (lon * Math.PI) / 180;
  return new THREE.Vector3(Math.cos(a) * Math.sin(b) * r, Math.sin(a) * r, Math.cos(a) * Math.cos(b) * r);
};
export const START: [number, number] = [55.7, 37.6];

export class Globe {
  scene = new THREE.Scene();
  g = new THREE.Group();
  land: THREE.InstancedMesh;
  lights: THREE.InstancedMesh;
  cells: {d: number; city: boolean; j: number; r: number}[] = [];
  ring = new Core(34000, 1.14, 1.3, {spread: 0.5, seed: 12});
  arcs: {m: THREE.Mesh; n: number; d: number}[] = [];

  constructor() {
    const s = this.scene;
    s.background = lin('#04030A');
    s.add(new THREE.HemisphereLight(lin('#3A4AA0'), lin('#10081A'), 0.7));
    const sun = new THREE.DirectionalLight(lin('#7FA8FF'), 3.2);
    sun.position.set(-4, 3, 1.2);
    s.add(sun);
    const back = new THREE.DirectionalLight(lin(P.signal), 1.2);
    back.position.set(4, -2, -1);
    s.add(back);
    const sea = new THREE.Mesh(new THREE.SphereGeometry(0.985, 48, 32), new THREE.MeshStandardMaterial({color: '#1C2C78', roughness: 0.6, metalness: 0.2}));
    this.g.add(sea);

    const pts: [number, number][] = [];
    for (let lat = -58; lat <= 82; lat += 2.4) {
      const n = Math.max(1, Math.round((360 / 2.4) * Math.cos((lat * Math.PI) / 180)));
      for (let i = 0; i < n; i++) {
        const lon = (i / n) * 360 - 180;
        if (LAND[Math.min(89, Math.floor((90 - lat) / 2))][Math.min(179, Math.floor((lon + 180) / 2))] === '#') pts.push([lat, lon]);
      }
    }
    this.land = new THREE.InstancedMesh(new THREE.BoxGeometry(0.047, 0.047, 0.05), new THREE.MeshStandardMaterial({roughness: 0.8, color: '#ffffff'}), pts.length);
    this.lights = new THREE.InstancedMesh(new THREE.BoxGeometry(0.016, 0.016, 0.02), new THREE.MeshBasicMaterial({toneMapped: false}), pts.length);
    const m = new THREE.Matrix4(), r = mulberry32(8), st = v3(...START, 1), up = new THREE.Vector3(0, 1, 0);
    const q = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1), zero = new THREE.Vector3(0, 0, 0);
    pts.forEach(([lat, lon], i) => {
      const p = v3(lat, lon, 1);
      q.setFromRotationMatrix(new THREE.Matrix4().lookAt(p, zero, up));
      this.land.setMatrixAt(i, m.compose(p, q, one));
      this.lights.setMatrixAt(i, m.compose(p.clone().multiplyScalar(1.028), q, one));
      const dens = lat > 62 || lat < -35 || (lat > 15 && lat < 30 && lon < 30 && lon > -15) ? 0.05 : 0.42;
      this.cells.push({d: p.angleTo(st) / Math.PI, city: r() < dens, j: r(), r: r()});
    });
    this.g.add(this.land, this.lights);

    // дуги заражения
    const ar = mulberry32(31);
    const targets: [number, number][] = [[51, 0], [40, -74], [35, 139], [-23, -46], [-26, 28], [28, 77], [-34, 151], [1, 104], [30, 31], [37, -122], [60, 25], [41, 29], [39, 116]];
    for (const [la, lo] of targets) {
      const a = v3(...START, 1.03), b = v3(la, lo, 1.03), an = a.angleTo(b);
      const ps = Array.from({length: 25}, (_, i) => {
        const p = a.clone().lerp(b, i / 24).normalize();
        return p.multiplyScalar(1.03 + Math.sin((i / 24) * Math.PI) * (0.06 + an * 0.13));
      });
      const geo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ps), 48, 0.006, 4);
      const mesh = new THREE.Mesh(geo, glow(P.signal, 4));
      this.arcs.push({m: mesh, n: geo.index!.count, d: range(ar, 0, 0.35)});
      this.g.add(mesh);
    }
    s.add(this.g);

    s.add(this.ring.g);

    const sr = mulberry32(5), sp = new Float32Array(260 * 3);
    for (let i = 0; i < 260; i++) { sp[i * 3] = range(sr, -9, 9); sp[i * 3 + 1] = range(sr, -14, 14); sp[i * 3 + 2] = -9; }
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
    s.add(new THREE.Points(sg, new THREE.PointsMaterial({color: lin('#9FB4FF', 0.7), size: 1, sizeAttenuation: false})));
  }

  update(st: GlobeState) {
    this.g.rotation.set(st.tilt, (-st.lon * Math.PI) / 180, 0, 'XYZ');
    const c = new THREE.Color(), base = hexLin('#3A528C'), red = hexLin('#C8142E'), amb = hexLin('#FFC070'), sig = hexLin(P.signal);
    const li = st.lights ?? 1;
    this.cells.forEach((k, i) => {
      const f = st.infect * 1.25;
      const on = clamp((f - k.d - k.j * 0.1) / 0.04), edge = on > 0 && on < 1 ? 1 : 0;
      this.land.setColorAt(i, c.setRGB(base[0] + (red[0] - base[0]) * on, base[1] + (red[1] - base[1]) * on, base[2] + (red[2] - base[2]) * on, THREE.LinearSRGBColorSpace));
      const lit = k.city || edge ? 1 : 0, tw = 0.8 + 0.2 * Math.sin(st.t * 6 + k.r * 40);
      const src = on > 0.5 ? sig : amb, e = lit * tw * li * (on > 0.5 ? 3.4 : 2.0) + edge * 4;
      this.lights.setColorAt(i, c.setRGB(src[0] * e, src[1] * e, src[2] * e, THREE.LinearSRGBColorSpace));
    });
    this.land.instanceColor!.needsUpdate = true;
    this.lights.instanceColor!.needsUpdate = true;
    for (const a of this.arcs) {
      const k = clamp((st.arcs - a.d) / 0.5);
      a.m.visible = k > 0;
      a.m.geometry.setDrawRange(0, Math.floor((a.n * k) / 24) * 24);
    }
    this.ring.g.visible = st.ring > 0;
    this.ring.update({t: st.t, k: clamp(st.ring * 1.6), form: 1 - Math.pow(1 - clamp(st.ring), 3)});
  }
}
