// Персонажи через SDF-вокселизацию: тело описано гладкими примитивами (капсулы, эллипсоиды,
// скруглённые боксы), затем вокселизировано с шагом vs (2–3 см) — остаётся только оболочка.
// Так получаются «скульптурные» воксельные люди, как в реф. 31, а не коробки.
import * as THREE from 'three';
import {P} from './palette';
import {mulberry32, pick, Rng} from './rng';
import {VoxelSet} from './voxel';

type V = [number, number, number];
type Sdf = (x: number, y: number, z: number) => number;
type Paint = (x: number, y: number, z: number) => string | null | {c: string; e: number};

const len3 = (x: number, y: number, z: number) => Math.sqrt(x * x + y * y + z * z);
export const sdSphere = (c: V, r: number): Sdf => (x, y, z) => len3(x - c[0], y - c[1], z - c[2]) - r;
export const sdEll = (c: V, r: V): Sdf => (x, y, z) => {
  const px = (x - c[0]) / r[0], py = (y - c[1]) / r[1], pz = (z - c[2]) / r[2];
  const k0 = len3(px, py, pz);
  const k1 = len3(px / r[0], py / r[1], pz / r[2]);
  return k1 === 0 ? -Math.min(...r) : (k0 * (k0 - 1)) / k1;
};
export const sdCap = (a: V, b: V, ra: number, rb = ra): Sdf => (x, y, z) => {
  const pax = x - a[0], pay = y - a[1], paz = z - a[2];
  const bax = b[0] - a[0], bay = b[1] - a[1], baz = b[2] - a[2];
  const h = Math.max(0, Math.min(1, (pax * bax + pay * bay + paz * baz) / (bax * bax + bay * bay + baz * baz)));
  return len3(pax - bax * h, pay - bay * h, paz - baz * h) - (ra + (rb - ra) * h);
};
export const sdRBox = (c: V, b: V, r: number): Sdf => (x, y, z) => {
  const qx = Math.abs(x - c[0]) - b[0] + r, qy = Math.abs(y - c[1]) - b[1] + r, qz = Math.abs(z - c[2]) - b[2] + r;
  return len3(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, Math.max(qy, qz)), 0) - r;
};
export const smin = (k: number, ...f: Sdf[]): Sdf => (x, y, z) => {
  let d = f[0](x, y, z);
  for (let i = 1; i < f.length; i++) {
    const d2 = f[i](x, y, z);
    const h = Math.max(k - Math.abs(d - d2), 0) / k;
    d = Math.min(d, d2) - h * h * k * 0.25;
  }
  return d;
};
export const uni = (...f: Sdf[]): Sdf => (x, y, z) => Math.min(...f.map((g) => g(x, y, z)));
export const sub = (a: Sdf, b: Sdf): Sdf => (x, y, z) => Math.max(a(x, y, z), -b(x, y, z));

// Вокселизация оболочки SDF в набор вокселей
export const voxelize = (vs: VoxelSet, sdf: Sdf, paint: Paint, bmin: V, bmax: V, step: number) => {
  const nx = Math.ceil((bmax[0] - bmin[0]) / step), ny = Math.ceil((bmax[1] - bmin[1]) / step), nz = Math.ceil((bmax[2] - bmin[2]) / step);
  const inside = new Uint8Array((nx + 2) * (ny + 2) * (nz + 2));
  const idx = (i: number, j: number, k: number) => (i + 1) + (j + 1) * (nx + 2) + (k + 1) * (nx + 2) * (ny + 2);
  for (let i = 0; i < nx; i++)
    for (let j = 0; j < ny; j++)
      for (let k = 0; k < nz; k++) {
        const x = bmin[0] + (i + 0.5) * step, y = bmin[1] + (j + 0.5) * step, z = bmin[2] + (k + 0.5) * step;
        if (sdf(x, y, z) <= 0) inside[idx(i, j, k)] = 1;
      }
  const ox = Math.round(bmin[0] / step), oy = Math.round(bmin[1] / step), oz = Math.round(bmin[2] / step);
  for (let i = 0; i < nx; i++)
    for (let j = 0; j < ny; j++)
      for (let k = 0; k < nz; k++) {
        if (!inside[idx(i, j, k)]) continue;
        const surf = !inside[idx(i + 1, j, k)] || !inside[idx(i - 1, j, k)] || !inside[idx(i, j + 1, k)] || !inside[idx(i, j - 1, k)] || !inside[idx(i, j, k + 1)] || !inside[idx(i, j, k - 1)];
        if (!surf) continue;
        const x = bmin[0] + (i + 0.5) * step, y = bmin[1] + (j + 0.5) * step, z = bmin[2] + (k + 0.5) * step;
        const c = paint(x, y, z);
        if (!c) continue;
        if (typeof c === 'string') vs.set(ox + i, oy + j, oz + k, c);
        else vs.set(ox + i, oy + j, oz + k, c.c, c.e);
      }
};

// ——— Персонаж ———

export type HumanOpts = {
  seed: number;
  vs?: number; // размер вокселя, м
  coat?: string;
  coat2?: string; // отделка, манжеты
  pants?: string;
  shoes?: string;
  skin?: string;
  hair?: string;
  hairStyle?: 'short' | 'long' | 'buzz' | 'cap';
  cap?: string;
  hood?: boolean;
  longCoat?: boolean;
  stripes?: string | null; // спортивные лампасы (реф. 11)
  visor?: string | null;
  visorE?: number;
  scarf?: string | null;
  backpack?: string | null;
  faceless?: boolean;
  eyesGlow?: string | null;
  build?: number; // ширина
  height?: number;
};

export type Human = {
  root: THREE.Group;
  hips: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  armL: THREE.Group;
  armR: THREE.Group;
  foreL: THREE.Group;
  foreR: THREE.Group;
  legL: THREE.Group;
  legR: THREE.Group;
  shinL: THREE.Group;
  shinR: THREE.Group;
  wristL: THREE.Object3D;
  wristR: THREE.Object3D;
  hipH: number;
  opts: HumanOpts;
};

const grp = (parent: THREE.Object3D, x = 0, y = 0, z = 0) => {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  parent.add(g);
  return g;
};

const shade = (hex: string, k: number) => {
  const c = new THREE.Color(hex);
  c.multiplyScalar(k);
  return '#' + c.getHexString();
};

export const makeHuman = (o: HumanOpts): Human => {
  const r: Rng = mulberry32(o.seed);
  const vs = o.vs ?? 0.028;
  const H = o.height ?? 1;
  const W = o.build ?? 1;
  const coat = o.coat ?? P.cloth1;
  const coat2 = o.coat2 ?? shade(coat, 0.6);
  const pants = o.pants ?? '#17151D';
  const shoes = o.shoes ?? '#0D0B10';
  const skin = o.skin ?? pick(r, [P.skin, '#B87856', '#D9A07E', '#8E5A40']);
  const hair = o.hair ?? pick(r, ['#1A120E', '#2E1C12', '#0E0C0C', '#5A3A1E']);
  const style = o.hairStyle ?? pick(r, ['short', 'buzz', 'long'] as const);

  const hipH = 0.92 * H;
  const root = new THREE.Group();
  const hips = grp(root, 0, hipH, 0);
  const add = (parent: THREE.Object3D, sdf: Sdf, paint: Paint, bmin: V, bmax: V) => {
    const set = new VoxelSet(r, 0.025);
    voxelize(set, sdf, paint, bmin, bmax, vs);
    const m = set.build(vs);
    parent.add(m);
    return m;
  };

  // ——— ноги ———
  const mkLeg = (side: number) => {
    const leg = grp(hips, side * 0.095 * W, 0, 0);
    const tl = 0.42 * H;
    add(leg, sdCap([0, 0, 0], [0, -tl, 0.01], 0.085 * W, 0.065 * W), (x, y) => (o.longCoat && y > -0.25 ? null : pants), [-0.1, -tl - 0.08, -0.1], [0.1, 0.06, 0.1]);
    const shin = grp(leg, 0, -tl, 0.01);
    const sl = 0.41 * H;
    add(
      shin,
      uni(sdCap([0, 0, 0], [0, -sl + 0.05, -0.01], 0.062 * W, 0.048 * W), sdRBox([0, -sl + 0.02, 0.045], [0.05, 0.04, 0.12], 0.03)),
      (x, y, z) => {
        if (y < -sl + 0.065) return z > 0.13 ? shade(shoes, 1.4) : shoes; // ботинок, светлый носок
        if (y < -sl + 0.09) return shade(pants, 0.7); // подворот
        if (o.stripes && Math.abs(x - side * 0.055) < 0.014) return o.stripes;
        return pants;
      },
      [-0.08, -sl - 0.05, -0.1],
      [0.08, 0.05, 0.2],
    );
    return {leg, shin};
  };
  const L = mkLeg(-1);
  const R = mkLeg(1);

  // ——— торс ———
  const torso = grp(hips, 0, 0, 0);
  const ch = 0.5 * H; // высота торса до плеч
  const torsoSdf = smin(
    0.06,
    sdEll([0, 0.02, 0], [0.17 * W, 0.12, 0.11]),
    sdRBox([0, 0.2, 0], [0.15 * W, 0.16, 0.095], 0.07),
    sdEll([0, ch - 0.1, 0.005], [0.2 * W, 0.13, 0.12]),
    sdCap([-0.17 * W, ch - 0.04, 0], [0.17 * W, ch - 0.04, 0], 0.065),
    o.longCoat ? sdCap([0, 0.0, 0], [0, -0.38 * H, 0], 0.17 * W, 0.2 * W) : sdSphere([0, 0, 0], 0.001),
    o.backpack ? sdRBox([0, ch - 0.2, -0.16], [0.14 * W, 0.17, 0.07], 0.04) : sdSphere([0, 0, 0], 0.001),
  );
  add(
    torso,
    torsoSdf,
    (x, y, z) => {
      if (o.backpack && z < -0.11) return y > ch - 0.08 ? shade(o.backpack, 0.6) : o.backpack;
      if (z > 0.06 && Math.abs(x) < 0.012 && y < ch - 0.02) return coat2; // молния
      if (y < -0.04 && !o.longCoat) return coat2; // пояс
      if (z > 0.07 && Math.abs(Math.abs(x) - 0.09 * W) < 0.04 && y > 0.04 && y < 0.12) return shade(coat, 0.72); // карманы
      if (o.stripes && Math.abs(Math.abs(x) - 0.2 * W) < 0.015 && y > ch - 0.12) return o.stripes;
      if (o.longCoat && y < -0.05) return Math.abs(x) < 0.015 && z > 0 ? coat2 : coat; // пола
      return coat;
    },
    [-0.3, -0.42 * H, -0.26],
    [0.3, ch + 0.08, 0.2],
  );
  if (o.scarf)
    add(torso, sdCap([-0.07, ch + 0.02, 0.01], [0.07, ch + 0.02, 0.01], 0.075), () => o.scarf!, [-0.16, ch - 0.07, -0.08], [0.16, ch + 0.11, 0.1]);

  // ——— голова ———
  const head = grp(torso, 0, ch + 0.03, 0);
  const hc: V = [0, 0.13, 0.01];
  const headSdf = smin(0.03, sdCap([0, -0.02, 0], [0, 0.06, 0], 0.045), sdEll(hc, [0.078, 0.1, 0.09]), sdEll([0, 0.075, 0.035], [0.06, 0.05, 0.06]));
  const faceZ = hc[2] + 0.07;
  const headPaint: Paint = (x, y, z) => {
    const fy = y - hc[1];
    // волосы
    const hairTop = style === 'buzz' ? 0.06 : 0.035;
    if (style !== 'cap' && (fy > hairTop || (z < -0.02 && fy > (style === 'long' ? -0.1 : -0.03)))) return Math.abs(x) < 0.08 || fy > 0 ? hair : hair;
    if (style === 'cap' && fy > 0.045) return o.cap ?? '#1E2A3A';
    if (style === 'cap' && fy > 0.03 && z > 0.06) return o.cap ?? '#1E2A3A';
    if (o.visor && fy > 0.0 && fy < 0.035 && z > 0.02) return {c: o.visor, e: o.visorE ?? 7};
    if (z > faceZ - 0.03) {
      if (fy > 0.008 && fy < 0.026 && Math.abs(Math.abs(x) - 0.032) < 0.014) return Math.abs(x) > 0.033 ? '#0C0808' : '#E8E0D6'; // глаза
      if (fy > 0.03 && fy < 0.042 && Math.abs(Math.abs(x) - 0.033) < 0.02) return shade(hair, 1.0); // брови
      if (fy < -0.035 && fy > -0.05 && Math.abs(x) < 0.022) return '#5A2A26'; // рот
      if (fy > -0.03 && fy < 0.0 && Math.abs(x) < 0.012) return shade(skin, 1.12); // нос — блик
    }
    if (Math.abs(x) > 0.07 && fy < 0.0 && fy > -0.03) return shade(skin, 0.85); // уши/скулы
    return y < 0.06 ? shade(skin, 0.8) : skin;
  };
  if (!(o.hood && o.faceless)) add(head, headSdf, headPaint, [-0.12, -0.04, -0.12], [0.12, 0.26, 0.14]);
  if (o.hood) {
    const outer = sdEll([0, 0.13, -0.005], [0.115, 0.145, 0.13]);
    const inner = sdEll([0, 0.13, 0.0], [0.09, 0.12, 0.105]);
    const cut = sdRBox([0, 0.115, 0.13], [0.07, 0.095, 0.09], 0.03);
    const hood = sub(sub(smin(0.03, outer, sdCap([0, 0.02, -0.05], [0, 0.07, -0.09], 0.09)), inner), cut);
    add(
      head,
      hood,
      (x, y, z) => {
        if (z > 0.07 && Math.abs(x) > 0.05) return shade(coat, 1.35); // кромка капюшона ловит рим
        return coat;
      },
      [-0.15, -0.06, -0.2],
      [0.15, 0.3, 0.16],
    );
    if (o.faceless) {
      add(head, sdEll([0, 0.12, 0.04], [0.085, 0.1, 0.07]), (x, y, z) => {
        if (o.eyesGlow && z > 0.07 && y > 0.12 && y < 0.15 && Math.abs(Math.abs(x) - 0.03) < 0.013) return {c: o.eyesGlow, e: 10};
        return '#040306';
      }, [-0.1, 0.0, -0.05], [0.1, 0.24, 0.13]);
    }
  }

  // ——— руки ———
  const mkArm = (side: number) => {
    const arm = grp(torso, side * 0.2 * W, ch - 0.05, 0);
    const ul = 0.29 * H;
    add(arm, sdCap([0, 0, 0], [0, -ul, 0], 0.058 * W, 0.05 * W), (x, y) => (o.stripes && Math.abs(x - side * 0.045) < 0.013 ? o.stripes : coat), [-0.08, -ul - 0.07, -0.08], [0.08, 0.07, 0.08]);
    const fore = grp(arm, 0, -ul, 0);
    const fl = 0.25 * H;
    add(
      fore,
      uni(sdCap([0, 0, 0], [0, -fl, 0.0], 0.05 * W, 0.042 * W), sdEll([0, -fl - 0.06, 0.005], [0.032, 0.055, 0.042])),
      (x, y) => (y < -fl - 0.005 ? skin : y < -fl + 0.03 ? coat2 : o.stripes && Math.abs(x - side * 0.04) < 0.012 ? o.stripes : coat),
      [-0.07, -fl - 0.13, -0.07],
      [0.07, 0.06, 0.08],
    );
    const wrist = new THREE.Object3D();
    wrist.position.y = -fl - 0.04;
    fore.add(wrist);
    return {arm, fore, wrist};
  };
  const AL = mkArm(-1);
  const AR = mkArm(1);

  return {root, hips, torso, head, armL: AL.arm, armR: AR.arm, foreL: AL.fore, foreR: AR.fore, legL: L.leg, legR: R.leg, shinL: L.shin, shinR: R.shin, wristL: AL.wrist, wristR: AR.wrist, hipH, opts: o};
};

// ——— Позы ———
const rest = (hm: Human) => {
  for (const g of [hm.hips, hm.torso, hm.head, hm.armL, hm.armR, hm.foreL, hm.foreR, hm.legL, hm.legR, hm.shinL, hm.shinR]) g.rotation.set(0, 0, 0);
  hm.hips.position.y = hm.hipH;
};

export const poseWalk = (hm: Human, phase: number, amp = 1) => {
  rest(hm);
  const s = Math.sin(phase);
  const c = Math.cos(phase);
  hm.legL.rotation.x = -0.5 * s * amp;
  hm.legR.rotation.x = 0.5 * s * amp;
  hm.shinL.rotation.x = Math.max(0, c) * 0.75 * amp;
  hm.shinR.rotation.x = Math.max(0, -c) * 0.75 * amp;
  hm.armL.rotation.x = 0.4 * s * amp;
  hm.armR.rotation.x = -0.4 * s * amp;
  hm.armL.rotation.z = -0.06;
  hm.armR.rotation.z = 0.06;
  hm.foreL.rotation.x = -0.3 * amp;
  hm.foreR.rotation.x = -0.3 * amp;
  hm.hips.position.y = hm.hipH + Math.abs(c) * 0.03 * amp - 0.015;
  hm.torso.rotation.y = 0.07 * s * amp;
  hm.torso.rotation.x = 0.05;
  hm.head.rotation.x = 0.12;
};

export const poseStand = (hm: Human, t: number, look = 0, headDown = 0.05) => {
  rest(hm);
  hm.hips.position.y = hm.hipH + Math.sin(t * 1.7) * 0.006;
  hm.armL.rotation.z = -0.07;
  hm.armR.rotation.z = 0.07;
  hm.foreL.rotation.x = -0.12;
  hm.foreR.rotation.x = -0.12;
  hm.head.rotation.y = look;
  hm.head.rotation.x = headDown + Math.sin(t * 0.9) * 0.02;
};

// Сидит (сиденье на высоте ~0.47 м от пола ступней)
export const poseSitType = (hm: Human, t: number, typing = 1, lean = 0.22) => {
  rest(hm);
  hm.hips.position.y = 0.5;
  hm.legL.rotation.x = -1.5;
  hm.legR.rotation.x = -1.45;
  hm.legL.rotation.z = -0.05;
  hm.legR.rotation.z = 0.05;
  hm.shinL.rotation.x = 1.5;
  hm.shinR.rotation.x = 1.4;
  hm.torso.rotation.x = lean;
  hm.head.rotation.x = 0.05;
  const tl = Math.sin(t * 19) * 0.07 * typing;
  const tr = Math.sin(t * 23 + 1.3) * 0.07 * typing;
  hm.armL.rotation.x = -0.55 - lean;
  hm.armR.rotation.x = -0.55 - lean;
  hm.armL.rotation.z = 0.18;
  hm.armR.rotation.z = -0.18;
  hm.foreL.rotation.x = -0.95 + tl;
  hm.foreR.rotation.x = -0.95 + tr;
  hm.foreL.rotation.z = -0.15;
  hm.foreR.rotation.z = 0.15;
};

// Марионетка: руки поднимаются «за нитки», k=0..1
export const posePuppet = (hm: Human, t: number, k: number) => {
  poseSitType(hm, t, 1 - k);
  hm.armL.rotation.x = -0.77 - k * 1.55;
  hm.armR.rotation.x = -0.77 - k * 1.7;
  hm.armL.rotation.z = 0.18 - k * 0.1;
  hm.armR.rotation.z = -0.18 + k * 0.1;
  hm.foreL.rotation.x = -0.95 + k * 0.75 + Math.sin(t * 3) * 0.06 * k;
  hm.foreR.rotation.x = -0.95 + k * 0.8 + Math.sin(t * 3.4) * 0.06 * k;
  hm.head.rotation.x = 0.05 + k * 0.45; // голова безвольно падает
  hm.head.rotation.z = k * 0.15;
  hm.torso.rotation.x = 0.22 - k * 0.1;
};

// Идёт, уткнувшись в телефон: правая рука держит телефон у груди, голова опущена
export const posePhone = (hm: Human, phase: number, amp = 0.75) => {
  poseWalk(hm, phase, amp);
  hm.armR.rotation.x = -0.45;
  hm.armR.rotation.z = 0.0;
  hm.foreR.rotation.x = -1.4;
  hm.foreR.rotation.z = -0.2;
  hm.head.rotation.x = 0.5;
  hm.torso.rotation.y = 0;
};

// Телефон: светящийся экран + корпус. Ставится каждый кадр в руку, экраном к лицу.
export const makePhone = (col = '#7FE8FF', e = 2.2) => {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.14, 0.012), new THREE.MeshStandardMaterial({color: '#101014', roughness: 0.5}));
  const c = new THREE.Color(col);
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.065, 0.125), new THREE.MeshBasicMaterial({color: new THREE.Color(c.r * e, c.g * e, c.b * e), toneMapped: false}));
  scr.position.z = 0.0065;
  g.add(body, scr);
  return g;
};

const _w = new THREE.Vector3();
const _h = new THREE.Vector3();
export const placePhone = (hm: Human, phone: THREE.Object3D) => {
  hm.root.updateMatrixWorld(true);
  hm.wristR.getWorldPosition(_w);
  hm.head.getWorldPosition(_h);
  _h.y += 0.12;
  phone.position.copy(_w).lerp(_h, 0.08);
  phone.lookAt(_h);
};
