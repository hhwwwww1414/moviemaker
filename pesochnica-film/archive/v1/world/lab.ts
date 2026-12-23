// Мир «Лаборатория»: длинный зал под вертикальный кадр. По центру прохода — терминал Ноля
// (экраном к камере), вдали дверь в светлый коридор, под потолком четыре ряда ламп.
import * as THREE from 'three';
import {cable, lightShaft, Motes} from '../engine/fx';
import {Human, poseStand, poseWalk} from '../engine/human';
import {P} from '../engine/palette';
import {clamp, lerp, mulberry32, smooth} from '../engine/rng';
import {binarize, canvas, concrete, FONT, metal, tiles, toTex} from '../engine/tex';
import {box, Face, FaceTex, glow, lin, makeGleb, makeGuard, std} from './cast';

export type Actor = {x: number; z: number; ry: number; mode: 'walk' | 'stand' | 'reach'; ph?: number; k?: number; look?: number; down?: number; left?: boolean};
export type LabState = {
  t: number;
  banks: number[]; // яркость четырёх рядов ламп, 0 — ближний к камере
  door: number;
  face: Face;
  faceK: number;
  screenRed: number;
  phone: 'dock' | 'hand' | 'none';
  phoneFace: number; // 0 — батарейка, 1 — улыбка
  pulse: number; // импульсы в проводе
  gleb?: Actor;
  guard?: Actor & {aim: [number, number, number]};
  faceKey?: number; // подсветка лица человека у терминала
};

const HALF = 3.6, H = 3.3, Z0 = 6, Z1 = -10;

const textBoard = (lines: [string, number, string][], w: number, h: number, bg: string) => {
  const {c, ctx} = canvas(w, h);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  let y = 5;
  for (const [s, sz, col] of lines) {
    ctx.font = `${sz}px ${FONT}`;
    ctx.fillStyle = col;
    ctx.fillText(s, w / 2, y);
    y += sz + 3;
  }
  binarize(ctx, w, h, bg);
  return toTex(c);
};

export class Lab {
  scene = new THREE.Scene();
  face = new FaceTex(96, 72, 1.9);
  phoneTex = new FaceTex(22, 44, 1.8);
  phone = new THREE.Group();
  gleb: Human = makeGleb(0.02);
  guard: Human = makeGuard();
  panels: THREE.MeshBasicMaterial[] = [];
  bankL: THREE.PointLight[] = [];
  door: THREE.Mesh;
  hall: THREE.SpotLight;
  hallMat = glow('#FFE2B4', 1.25);
  screenL = new THREE.PointLight(lin('#FF3426'), 3, 6, 1.8);
  manKey = new THREE.SpotLight(lin('#FFE6D8'), 0, 4, 0.7, 0.7, 1.5);
  manRim = new THREE.SpotLight(lin('#7FA8FF'), 0, 5, 0.6, 0.7, 1.5);
  torch = new THREE.SpotLight(lin('#FFF0C8'), 70, 14, 0.24, 0.5, 1.3);
  torchCone = lightShaft({color: '#FFE9B8', intensity: 0.5, length: 6, radiusTop: 0.05, radiusBottom: 1.25});
  torchHead = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), glow('#FFF0C8', 12));
  guardL = new THREE.PointLight(lin('#CFE0FF'), 0, 3.2, 1.4);
  hemi = new THREE.HemisphereLight(lin('#3A4480'), lin('#120C14'), 0.9);
  leds: THREE.Mesh[] = [];
  motes: Motes;
  curve: THREE.CatmullRomCurve3;
  pulses: THREE.Mesh[] = [];
  cableMat = new THREE.MeshStandardMaterial({color: '#3A3444', roughness: 0.5, emissive: lin('#FF2A30', 1), emissiveIntensity: 0});

  constructor() {
    const s = this.scene;
    s.background = lin('#05040A');
    s.fog = new THREE.FogExp2(lin('#0A0C1A').getHex(), 0.032);
    s.add(this.hemi);

    // коробка зала
    const L = Z0 - Z1, zc = (Z0 + Z1) / 2;
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(HALF * 2, L), std({map: toTex(tiles(8, '#46506A', '#363E56', 64, 64), true, [3, 7]), roughness: 0.35, metalness: 0.15}));
    floor.rotation.x = -Math.PI / 2;
    floor.position.z = zc;
    floor.receiveShadow = true;
    s.add(floor);
    const ceil = new THREE.Mesh(new THREE.PlaneGeometry(HALF * 2, L), std({color: '#2A2C3A'}));
    ceil.rotation.x = Math.PI / 2;
    ceil.position.set(0, H, zc);
    s.add(ceil);
    const wallM = std({map: toTex(concrete(21, '#5A6078', 64, 64, false), true, [6, 1.4])});
    for (const sd of [-1, 1]) {
      const w = new THREE.Mesh(new THREE.PlaneGeometry(L, H), wallM);
      w.rotation.y = -sd * Math.PI / 2;
      w.position.set(sd * HALF, H / 2, zc);
      w.receiveShadow = true;
      s.add(w);
      // холодная полоса вдоль стены на уровне пояса — ведёт глаз к двери
      s.add(box(0.03, 0.06, L, std({color: '#8FA8D8'}), sd * (HALF - 0.02), 1.05, zc));
    }
    // торец за спиной камеры: доска с правилами
    const bw = new THREE.Mesh(new THREE.PlaneGeometry(HALF * 2, H), std({map: toTex(concrete(23, '#4A5068', 64, 64, false), true, [2.4, 1.2])}));
    bw.rotation.y = Math.PI;
    bw.position.set(0, H / 2, Z0);
    s.add(bw);
    const rules = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 1.3), std({map: textBoard([['НОЛЬ', 24, '#B01030'], ['НЕ ПОДКЛЮЧАТЬ', 16, '#1A1A24'], ['К СЕТИ', 16, '#1A1A24']], 112, 73, '#E4E0D4'), roughness: 0.9}));
    rules.rotation.y = Math.PI;
    rules.position.set(-0.9, 2.15, Z0 - 0.03);
    s.add(rules);

    // задняя стена с дверным проёмом 1.5×2.5
    const dw = 1.5, dh = 2.5;
    const bm = std({map: toTex(concrete(22, '#4E5470', 64, 64, false), true, [1.4, 1.4])});
    s.add(box(HALF - dw / 2, H, 0.2, bm, -(HALF + dw / 2) / 2, H / 2, Z1));
    s.add(box(HALF - dw / 2, H, 0.2, bm, (HALF + dw / 2) / 2, H / 2, Z1));
    s.add(box(dw, H - dh, 0.2, bm, 0, dh + (H - dh) / 2, Z1));
    const fr = std({color: '#8E98B4', metalness: 0.4});
    s.add(box(0.1, dh, 0.3, fr, -dw / 2, dh / 2, Z1), box(0.1, dh, 0.3, fr, dw / 2, dh / 2, Z1), box(dw + 0.2, 0.1, 0.3, fr, 0, dh, Z1));
    this.door = box(dw, dh, 0.08, std({map: toTex(metal(31, '#46506E')), metalness: 0.4}), 0, dh / 2, Z1 + 0.02);
    s.add(this.door);
    const hall = new THREE.Mesh(new THREE.PlaneGeometry(3, 3.2), this.hallMat);
    hall.position.set(0, 1.5, Z1 - 1.6);
    s.add(hall);
    this.hall = new THREE.SpotLight(lin('#FFD9A0'), 120, 18, 0.32, 0.6, 1.2);
    this.hall.position.set(0, 2.3, Z1 - 1.4);
    this.hall.target.position.set(0, 0, Z1 + 7);
    this.hall.castShadow = true;
    this.hall.shadow.mapSize.set(1024, 1024);
    s.add(this.hall, this.hall.target);
    const exit = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.28), new THREE.MeshBasicMaterial({map: textBoard([['ВЫХОД', 16, '#4DFFB0']], 60, 22, '#04120C'), color: new THREE.Color(1.5, 1.5, 1.5)}));
    exit.position.set(0, dh + 0.33, Z1 + 0.12);
    s.add(exit);

    // лампы: 4 ряда × 2 панели
    for (let i = 0; i < 4; i++) {
      const z = 1.2 - i * 3;
      const m = glow('#E4F0FF', 3);
      this.panels.push(m);
      for (const x of [-1.5, 1.5]) {
        const p = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.05, 1.9), m);
        p.position.set(x, H - 0.06, z);
        s.add(p);
        s.add(box(0.54, 0.05, 2.0, std({color: '#6A7288'}), x, H - 0.02, z));
      }
      const l = new THREE.PointLight(lin('#D4E4FF'), 14, 9, 1.6);
      l.position.set(0, H - 0.5, z);
      this.bankL.push(l);
      s.add(l);
    }

    // рабочие места по бокам прохода
    const deskM = std({color: '#8C93A8', roughness: 0.6}), dark = std({color: '#1C1E2A', roughness: 0.4}), legM = std({color: '#2A2E3E', metalness: 0.5});
    for (const sd of [-1, 1]) for (let i = 0; i < 4; i++) {
      const z = -0.9 - i * 2.4, x = sd * 2.55;
      s.add(box(1.7, 0.06, 0.8, deskM, x, 0.74, z), box(0.06, 0.72, 0.7, legM, x - 0.78, 0.37, z), box(0.06, 0.72, 0.7, legM, x + 0.78, 0.37, z));
      s.add(box(0.72, 0.44, 0.05, dark, x, 1.12, z - 0.1), box(0.08, 0.16, 0.08, legM, x, 0.84, z - 0.12));
      // спинка кресла
      s.add(box(0.5, 0.6, 0.08, std({color: '#39435E'}), x + sd * 0.05, 0.85, z + 0.75), box(0.5, 0.08, 0.46, std({color: '#39435E'}), x + sd * 0.05, 0.5, z + 0.55), box(0.06, 0.46, 0.06, legM, x + sd * 0.05, 0.23, z + 0.55));
    }
    // серверные стойки у задней стены
    const lr = mulberry32(9);
    for (const sd of [-1, 1]) for (const x of [1.45, 2.3, 3.1]) {
      s.add(box(0.72, 2.3, 0.6, std({map: toTex(metal(40 + x, '#2C3146')), metalness: 0.4, roughness: 0.5}), sd * x, 1.15, Z1 + 0.5));
      for (let i = 0; i < 9; i++) {
        const led = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.05, 0.02), glow(lr() < 0.8 ? P.cyan : P.signal, 4));
        led.position.set(sd * x - 0.24 + Math.floor(lr() * 5) * 0.12, 0.3 + Math.floor(lr() * 9) * 0.21, Z1 + 0.81);
        led.userData = {ph: lr() * 20, sp: 1.5 + lr() * 4};
        this.leds.push(led);
        s.add(led);
      }
    }

    // ——— терминал Ноля ———
    s.add(box(2.0, 0.07, 0.95, std({color: '#A4ABC0', roughness: 0.5}), 0, 0.76, 1.2));
    for (const x of [-0.92, 0.92]) s.add(box(0.07, 0.74, 0.85, legM, x, 0.37, 1.2));
    s.add(box(1.8, 0.6, 0.04, std({color: '#3A4260'}), 0, 0.42, 0.85));
    const caseM = std({map: toTex(metal(15, '#8A8C98')), roughness: 0.6});
    s.add(box(1.16, 0.92, 0.42, caseM, -0.02, 1.3, 1.0), box(0.8, 0.7, 0.3, caseM, -0.02, 1.3, 0.72), box(0.6, 0.1, 0.4, caseM, -0.02, 0.83, 1.0));
    s.add(box(1.06, 0.8, 0.02, std({color: '#0C0A12'}), -0.02, 1.32, 1.215));
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.98, 0.735), this.face.mat);
    scr.position.set(-0.02, 1.32, 1.23);
    s.add(scr);
    this.screenL.position.set(0, 1.3, 1.9);
    s.add(this.screenL);
    // системный блок
    s.add(box(0.26, 0.56, 0.6, std({map: toTex(metal(16, '#4A4E60')), metalness: 0.3}), 0.8, 1.08, 1.15));
    s.add(new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.02, 0.01), glow(P.signal, 5)).translateX(0.8).translateY(1.28).translateZ(1.455));
    s.add(box(0.08, 0.04, 0.02, std({color: '#0A0A10'}), 0.8, 0.95, 1.455)); // порт
    // клавиатура
    s.add(box(0.6, 0.03, 0.18, std({color: '#5A6078'}), 0.05, 0.81, 1.52));

    // телефон на подставке
    const body = box(0.145, 0.27, 0.016, std({color: '#A8B0C4', roughness: 0.4}));
    const ps = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 0.236), this.phoneTex.mat);
    ps.position.z = 0.0095;
    this.phone.add(body, ps);
    s.add(this.phone);
    s.add(box(0.2, 0.025, 0.14, std({color: '#2A2E40'}), -0.74, 0.808, 1.42));
    // провод: порт → по столу → телефон
    this.curve = new THREE.CatmullRomCurve3([[0.8, 0.95, 1.47], [0.79, 0.86, 1.56], [0.62, 0.807, 1.63], [0.36, 0.807, 1.645], [0.05, 0.807, 1.66], [-0.24, 0.807, 1.62], [-0.45, 0.807, 1.64], [-0.62, 0.807, 1.58], [-0.72, 0.82, 1.5], [-0.74, 0.84, 1.45]].map((p) => new THREE.Vector3(p[0], p[1], p[2])));
    const cb = new THREE.Mesh(new THREE.TubeGeometry(this.curve, 90, 0.009, 6), this.cableMat);
    cb.castShadow = true;
    s.add(cb);
    for (let i = 0; i < 9; i++) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.022, 0.022), glow('#FF2A30', 6));
      this.pulses.push(p);
      s.add(p);
    }
    s.add(cable(new THREE.Vector3(0.7, 0.8, 0.8), new THREE.Vector3(3, 0.02, -1), 0.5, 0.015, '#14121C'));

    // лунный свет сбоку: в темноте зал остаётся читаемым
    const moon = new THREE.DirectionalLight(lin(P.moon), 0.8);
    moon.position.set(4, 6, 3);
    moon.target.position.set(-1, 0, -3);
    moon.castShadow = true;
    moon.shadow.mapSize.set(1024, 1024);
    const sc = moon.shadow.camera;
    sc.left = -9; sc.right = 9; sc.top = 9; sc.bottom = -9;
    moon.shadow.bias = -0.002;
    // потолок не должен гасить луну
    ceil.castShadow = false;
    s.add(moon, moon.target);
    this.motes = new Motes(50, new THREE.Box3(new THREE.Vector3(-2, 0.5, -8), new THREE.Vector3(2, 2.8, 1)), '#B9C6FF', 1, 8, 0.8);
    s.add(this.motes.points);

    s.add(this.gleb.root, this.guard.root);
    this.manKey.position.set(0, 1.35, 1.35);
    this.manKey.target.position.set(0, 1.5, 2.6);
    this.manRim.position.set(1.2, 2.9, 4.6);
    this.manRim.target.position.set(0, 1.3, 2.4);
    s.add(this.manKey, this.manKey.target, this.manRim, this.manRim.target);
    this.torch.castShadow = true;
    this.torch.shadow.mapSize.set(512, 512);
    s.add(this.guardL, this.torch, this.torch.target, this.torchCone, this.torchHead);
  }

  private act(h: Human, a: Actor | undefined, t: number) {
    h.root.visible = !!a;
    if (!a) return;
    h.root.position.set(a.x, 0, a.z);
    h.root.rotation.y = a.ry;
    if (a.mode === 'walk') poseWalk(h, a.ph ?? t * 6, 0.85);
    else poseStand(h, t, a.look ?? 0, a.down ?? 0.05);
    if (a.mode === 'reach') {
      const k = smooth(a.k ?? 0);
      const [arm, fore] = a.left ? [h.armL, h.foreL] : [h.armR, h.foreR];
      arm.rotation.x = lerp(0, -1.0, k);
      fore.rotation.x = lerp(-0.12, -0.5, k);
      arm.rotation.z = a.left ? -0.35 * k : lerp(0.07, 0.0, k);
      h.torso.rotation.x = 0.16 * k;
      h.head.rotation.x = (a.down ?? 0.05) + 0.12 * k;
    }
    h.root.updateMatrixWorld(true);
  }

  update(st: LabState) {
    const t = st.t;
    const sum = st.banks.reduce((a, b) => a + b, 0) / 4;
    st.banks.forEach((b, i) => {
      this.panels[i].color.copy(lin('#E4F0FF', 0.03 + 2.6 * b));
      this.bankL[i].intensity = 13 * b;
    });
    this.hemi.intensity = 0.75 + 0.8 * sum;
    this.door.position.x = st.door * 1.5;
    this.hall.intensity = 42 * clamp(st.door);
    this.face.draw(st.face, st.faceK);
    this.screenL.intensity = 1.25 * st.screenRed * (0.94 + 0.06 * Math.sin(t * 23));
    for (const l of this.leds) l.visible = Math.sin(t * l.userData.sp + l.userData.ph) > -0.1;
    this.motes.update(t);

    this.act(this.gleb, st.gleb, t);
    this.act(this.guard, st.guard, t);
    this.manKey.intensity = 9 * (st.faceKey ?? 0);
    this.manRim.intensity = 30 * (st.faceKey ?? 0);

    // телефон
    const {ctx} = this.phoneTex.cv;
    if (st.phoneFace > 0) this.phoneTex.draw('smile', st.phoneFace, P.bone, '#5A0618');
    else {
      ctx.fillStyle = '#0A3446';
      ctx.fillRect(0, 0, 22, 44);
      ctx.fillStyle = P.cyan;
      ctx.fillRect(6, 12, 10, 1); ctx.fillRect(6, 31, 10, 1); ctx.fillRect(6, 12, 1, 20); ctx.fillRect(15, 12, 1, 20); ctx.fillRect(9, 10, 4, 2);
      const n = 1 + (Math.floor(t * 3) % 4);
      for (let i = 0; i < n; i++) ctx.fillRect(8, 27 - i * 4, 6, 3);
      this.phoneTex.tex.needsUpdate = true;
    }
    this.phone.visible = st.phone !== 'none';
    if (st.phone === 'hand') {
      const w = new THREE.Vector3();
      (st.gleb?.left ? this.gleb.wristL : this.gleb.wristR).getWorldPosition(w);
      this.phone.position.set(w.x, w.y + 0.07, w.z + (Math.cos(this.gleb.root.rotation.y) > 0 ? 0.05 : -0.05));
      this.phone.rotation.set(-0.3, this.gleb.root.rotation.y + Math.PI, 0);
    } else {
      this.phone.position.set(-0.74, 0.945, 1.42);
      this.phone.rotation.set(-0.16, 0, 0);
    }
    // импульсы бегут от порта к телефону
    this.cableMat.emissiveIntensity = 0.35 * st.pulse;
    this.pulses.forEach((p, i) => {
      p.visible = st.pulse > 0 && st.phone === 'dock';
      p.position.copy(this.curve.getPointAt((i / this.pulses.length + t * 0.55) % 1));
    });

    // фонарь охранника
    const g = st.guard;
    this.torch.visible = this.torchCone.visible = this.torchHead.visible = !!g;
    const lit = g ?? (st.gleb && st.gleb.ry === 0 ? st.gleb : undefined);
    this.guardL.intensity = lit ? 5 : 0;
    if ((st.faceKey ?? 0) > 1) {
      this.guardL.intensity = 4;
      this.guardL.position.set(-1.35, 1.85, 1.1);
    }
    if (lit) this.guardL.position.set(lit.x + 0.9, 2.1, lit.z + 1.1);
    if (g) {
      const h = this.guard, aim = new THREE.Vector3(...g.aim);
      h.armR.rotation.x = -1.1;
      h.foreR.rotation.x = -0.45;
      h.root.updateMatrixWorld(true);
      const w = new THREE.Vector3();
      h.wristR.getWorldPosition(w);
      const dir = aim.clone().sub(w).normalize();
      w.addScaledVector(dir, 0.12);
      this.torch.position.copy(w);
      this.torch.target.position.copy(aim);
      this.torchHead.position.copy(w);
      this.torchCone.position.copy(w);
      this.torchCone.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), dir);
    }
  }
}
