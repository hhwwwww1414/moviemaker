// Мир «Лаборатория»: длинный зал под вертикальный кадр. По центру прохода — терминал Ноля
// (экраном к камере), вдали дверь в светлый коридор, под потолком четыре ряда ламп.
import * as THREE from 'three';
import {cable, lightShaft, Motes, Smoke} from '../engine/fx';
import {Human, poseStand, poseWalk} from '../engine/human';
import {hexLin, P} from '../engine/palette';
import {clamp, lerp, mulberry32, smooth} from '../engine/rng';
import {binarize, canvas, concrete, FONT, metal, tiles, toTex} from '../engine/tex';
import {box, glow, lin, makeGleb, makeGuard, makeVera, pocketMark, std} from './cast';
import {drawMark, drawRing, RingTex} from './mind';
import {drawMini} from './tablet';

export type Actor = {x: number; z: number; ry: number; mode: 'walk' | 'stand' | 'reach' | 'hold' | 'hands' | 'work' | 'walkwork'; ph?: number; k?: number; look?: number; down?: number; left?: boolean};
export type LabState = {
  t: number;
  banks: number[]; // яркость четырёх рядов ламп, 0 — ближний к камере
  door: number;
  screen: 'off' | 'ring' | 'norm' | 'split' | 'vera' | 'mirror' | 'msg'; // терминал: погашен, знак Ноля, спокойный служебный экран
  screenK: number;
  mind: number; // 0 — стойки мигают вразнобой (обычная техника), 1 — думают в едином ритме
  wake: number; // фронт пробуждения от двери к камере 0..1
  load: number; // общая яркость стоек, 0 — «спят»
  screenRed: number;
  phone: 'dock' | 'hand' | 'none' | 'box';
  phoneFace: number; // 0 — батарейка, 1 — знак Ноля
  pulse: number; // импульсы в проводе
  gleb?: Actor;
  // серия 2: допрос
  vera?: Actor;
  tablet?: {at: 'dock' | 'chest' | 'work' | 'show'; mode: 'off' | 'line' | 'truth' | 'norm' | 'ring' | 'map'; left?: number; glow?: number};
  keyAt?: [number, number]; // серия 3: ключевой и контровой свет на актёра в проходе (x, z)
  lid?: number; // стальной ящик: 0 — открыт, 1 — закрыт
  cut?: number; // кабель выдернут 0..1
  back?: number; // свет у задней стены, где стоит Глеб
  pocket?: number; // знак в кармане Глеба
  guard?: Actor & {aim: [number, number, number]};
  board?: number; // серия 6: табло «Людей в здании» над выходом
  boardHit?: number; // вспышка табло 0..1
  scan?: number; // луч проверки у двери: высота 0 (пол) … 1 (макушка)
  gasZ?: number; // передний край газа, катится от камеры к выходу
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
  face = new RingTex(176, 132, 1.7);
  phoneTex = new RingTex(22, 44, 1.8);
  led!: THREE.InstancedMesh;
  ledD: {z: number; y: number; r: number; q: number; s: number}[] = [];
  rackL = [-6.5, -3.2, 0].map((z) => { const l = new THREE.PointLight(lin(P.signal), 0, 7, 1.5); l.position.set(0, 1.5, z); return l; });
  phone = new THREE.Group();
  gleb: Human = makeGleb(0.02);
  guard: Human = makeGuard();
  vera: Human = makeVera(0.018);
  exit!: THREE.Mesh;
  boardG = new THREE.Group(); boardC = canvas(150, 54); boardT = toTex(this.boardC.c); boardL = new THREE.PointLight(lin('#FFE0A0'), 0, 5, 1.4);
  scanM = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.02, 0.5), new THREE.MeshBasicMaterial({color: lin('#4DFFB0', 3), transparent: true, opacity: 0.75}));
  scanL = new THREE.PointLight(lin('#4DFFB0'), 0, 2.4, 1.3);
  gasS = [0, 1, 2].map((i) => new Smoke(new THREE.Vector3(0, 0.1, i * 0.9), 26, '#B8C6D8', 51 + i, 0.45, 3.2, 0.42, 1.25));
  tab = new THREE.Group();
  tabTex = new RingTex(112, 80, 1.7);
  tab3 = new THREE.Group(); // тот же планшет вертикально, с картой
  tab3Tex = new RingTex(80, 112, 1.6);
  tab3L = new THREE.PointLight(lin(P.signal), 0, 2.2, 1.5);
  boxG = new THREE.Group();
  lid = new THREE.Group();
  pocket = pocketMark();
  backL = new THREE.SpotLight(lin('#FFF0DC'), 0, 7, 0.6, 0.7, 1.4);
  backDoor = new THREE.Group();
  cb!: THREE.Mesh;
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
    s.add(exit); this.exit = exit;
    const bp = new THREE.Mesh(new THREE.PlaneGeometry(1.72, 0.62), new THREE.MeshBasicMaterial({map: this.boardT, color: new THREE.Color(1.5, 1.5, 1.5)})); bp.position.z = 0.045;
    this.boardG.add(box(1.84, 0.72, 0.08, std({color: '#20242F', metalness: 0.5})), bp); this.boardG.position.set(0, 2.92, Z1 + 0.2); this.boardL.position.set(0, 2.5, Z1 + 1.1);
    s.add(this.boardG, this.boardL, this.scanM, this.scanL, ...this.gasS.map((q) => q.group));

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

    // стойки: тело Ноля. Два ряда вдоль прохода и стена у двери
    const legM = std({color: '#2A2E3E', metalness: 0.5});
    const lr = mulberry32(9), rackM = std({map: toTex(metal(41, '#262B3E')), metalness: 0.5, roughness: 0.45}), inner = std({color: '#0B0C14', roughness: 0.4, metalness: 0.4}), trim = std({color: '#4A5472', metalness: 0.6, roughness: 0.4});
    const at: THREE.Matrix4[] = [], m4 = new THREE.Matrix4();
    const rack = (x: number, z: number, ry: number) => {
      const g = new THREE.Group();
      g.position.set(x, 0, z);
      g.rotation.y = ry;
      g.add(box(1.2, 2.55, 0.9, rackM, 0, 1.275, 0), box(1.04, 2.3, 0.02, inner, 0, 1.28, 0.455), box(0.04, 2.5, 0.04, trim, -0.57, 1.27, 0.46), box(0.04, 2.5, 0.04, trim, 0.57, 1.27, 0.46));
      for (let i = 0; i < 7; i++) g.add(box(1.02, 0.012, 0.03, trim, 0, 0.32 + i * 0.32, 0.46));
      s.add(g);
      g.updateMatrixWorld(true);
      for (let row = 0; row < 14; row++) for (let c = 0; c < 9; c++) {
        if (lr() < 0.12) continue;
        const wide = lr() < 0.12 ? 2.2 : 1, lx = -0.44 + c * 0.11, y = 0.24 + row * 0.16;
        m4.makeScale(wide, 1, 1).setPosition(lx, y, 0.472);
        at.push(m4.clone().premultiply(g.matrixWorld));
        this.ledD.push({z: ry ? z - Math.sin(ry) * lx : z, y, r: lr(), q: lr(), s: lr()});
      }
    };
    for (const sd of [-1, 1]) for (let i = 0; i < 7; i++) rack(sd * 2.95, -0.1 - i * 1.28, -sd * Math.PI / 2);
    for (const x of [-1.5, 1.5]) rack(x, Z1 + 0.6, 0);
    this.led = new THREE.InstancedMesh(new THREE.BoxGeometry(0.05, 0.034, 0.012), new THREE.MeshBasicMaterial({toneMapped: false}), at.length);
    at.forEach((m, i) => { this.led.setMatrixAt(i, m); this.led.setColorAt(i, new THREE.Color(1, 1, 1)); });
    this.led.frustumCulled = false;
    s.add(this.led, ...this.rackL);

    // ——— терминал Ноля ———
    s.add(box(2.0, 0.07, 0.95, std({color: '#A4ABC0', roughness: 0.5}), 0, 0.76, 1.2));
    for (const x of [-0.92, 0.92]) s.add(box(0.07, 0.74, 0.85, legM, x, 0.37, 1.2));
    s.add(box(1.8, 0.6, 0.04, std({color: '#3A4260'}), 0, 0.42, 0.85));
    const caseM = std({map: toTex(metal(15, '#3A4056')), roughness: 0.6});
    s.add(box(1.12, 0.88, 0.07, caseM, -0.02, 1.32, 1.17), box(0.14, 0.4, 0.06, caseM, -0.02, 0.98, 1.1), box(0.5, 0.03, 0.3, caseM, -0.02, 0.81, 1.08));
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
    this.cb = cb;
    s.add(cb);
    this.props2();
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

  // Реквизит второй серии: планшет-детектор, стальной ящик, дверь за спиной Веры
  private props2() {
    const s = this.scene, steel = std({map: toTex(metal(71, '#7E8AA6')), metalness: 0.6, roughness: 0.4});
    const p = new THREE.Mesh(new THREE.PlaneGeometry(0.35, 0.25), this.tabTex.mat);
    p.position.z = 0.0105;
    this.tab.add(box(0.39, 0.29, 0.018, std({color: '#C4CCDC', roughness: 0.4})), p);
    const p3 = new THREE.Mesh(new THREE.PlaneGeometry(0.25, 0.35), this.tab3Tex.mat);
    p3.position.z = 0.0105;
    this.tab3L.position.set(0, 0.05, 0.22);
    this.tab3.add(box(0.29, 0.39, 0.018, std({color: '#C4CCDC', roughness: 0.4})), p3, this.tab3L);
    s.add(this.tab, this.tab3, this.vera.root);
    this.gleb.torso.add(this.pocket.g);
    const W = 0.36, H = 0.32, D = 0.24, e = 0.015;
    this.boxG.add(box(W, e, D, steel, 0, 0, 0), box(W, H, e, steel, 0, H / 2, -D / 2), box(e, H, D, steel, -W / 2, H / 2, 0), box(e, H, D, steel, W / 2, H / 2, 0), box(W, 0.05, e, steel, 0, 0.025, D / 2));
    this.lid.add(box(W + 0.02, H, e, steel, 0, -H / 2, 0), box(0.1, 0.03, 0.03, std({color: '#2A3044'}), 0, -H + 0.05, 0.02));
    this.lid.position.set(0, H, D / 2 + 0.012);
    this.boxG.add(this.lid);
    this.boxG.position.set(0.05, 0.835, 1.52);
    s.add(this.boxG);
    const fr = std({color: '#8E98B4', metalness: 0.4}), hall = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 2.2), glow('#FFE2B4', 0.8));
    hall.rotation.y = Math.PI;
    hall.position.set(0, 1.1, -0.02);
    this.backDoor.add(hall, box(0.08, 2.24, 0.12, fr, -0.58, 1.12, -0.04), box(0.08, 2.24, 0.12, fr, 0.58, 1.12, -0.04), box(1.24, 0.08, 0.12, fr, 0, 2.24, -0.04));
    this.backDoor.position.set(0.95, 0, Z0 - 0.03);
    this.backL.position.set(0.1, 2.9, 3.2);
    this.backL.target.position.set(0.75, 1.1, 5);
    s.add(this.backDoor, this.backL, this.backL.target);
  }
  private drawTab(mode: string, t: number) {
    const {ctx: c} = this.tabTex.cv;
    c.fillStyle = '#05141E'; c.fillRect(0, 0, 112, 80);
    if (mode === 'ring') { drawMark(c, 112, 80, t, '#2A0410'); }
    else if (mode !== 'off') {
      c.textAlign = 'center'; c.textBaseline = 'top';
      if (mode === 'norm') { c.font = `24px ${FONT}`; c.fillStyle = '#8FE8FF'; c.fillText('СИСТЕМА', 56, 12); c.fillText('В НОРМЕ', 56, 38); }
      else {
        c.font = `16px ${FONT}`; c.fillStyle = '#4FB8D8'; c.fillText('ДЕТЕКТОР', 56, 4);
        if (mode === 'truth') { c.fillStyle = '#0E4A3A'; c.fillRect(8, 50, 96, 25); c.font = `24px ${FONT}`; c.fillStyle = '#7CFFC8'; c.fillText('ПРАВДА', 56, 50); }
      }
      c.fillStyle = '#18E4FF';
      const y0 = mode === 'norm' ? 71 : 35;
      for (let x = 6; x < 106; x++) c.fillRect(x, Math.round(y0 + Math.sin(x * 0.35 - t * 9) * 1.4), 1, 2);
    }
    this.tabTex.tex.needsUpdate = true;
  }

  private act(h: Human, a: Actor | undefined, t: number) {
    h.root.visible = !!a;
    if (!a) return;
    h.root.position.set(a.x, 0, a.z);
    h.root.rotation.y = a.ry;
    if (a.mode === 'walk' || a.mode === 'walkwork') poseWalk(h, a.ph ?? t * 6, 0.85);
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
    if (a.mode === 'hold') { h.armL.rotation.set(-0.3, 0, -0.12); h.armR.rotation.set(-0.3, 0, 0.12); h.foreL.rotation.set(-1.45, 0, 0.35); h.foreR.rotation.set(-1.45, 0, -0.35); }
    if (a.mode === 'work' || a.mode === 'walkwork') {
      // левая рука держит планшет, правая тычет в экран: k — удар пальцем
      const k = a.k ?? 0;
      h.armL.rotation.set(-0.35, 0, -0.1); h.foreL.rotation.set(-1.35, 0, 0.4);
      h.armR.rotation.set(-0.45 - 0.12 * k, 0, 0.1); h.foreR.rotation.set(-1.5 + 0.28 * k, 0, -0.35);
      h.head.rotation.set(a.down ?? 0.34, a.look ?? 0, 0);
    }
    if (a.mode === 'hands') { const k = smooth(a.k ?? 0); h.armL.rotation.set(-0.5 * k, 0, -0.45 * k - 0.07); h.armR.rotation.set(-0.5 * k, 0, 0.45 * k + 0.07); h.foreL.rotation.x = -0.12 - 1.9 * k; h.foreR.rotation.x = -0.12 - 1.9 * k; }
    if (a.look && a.mode === 'reach') h.head.rotation.y = a.look;
    h.root.updateMatrixWorld(true);
  }

  private drawScreen(st: LabState) {
    const {ctx: c} = this.face.cv, t = st.t;
    c.fillStyle = '#07040C';
    c.fillRect(0, 0, 176, 132);
    if (st.screen === 'msg') { // финал: последнее, что она успела сказать
      c.fillStyle = '#04141E'; c.fillRect(0, 0, 176, 132); c.textAlign = 'center'; c.textBaseline = 'top'; const n = Math.floor(st.screenK * 13); [['НЕ ВЕРЬ', 20, 0], ['НОЛЮ', 70, 8]].forEach(([s, y, f]) => { c.font = `40px ${FONT}`; c.fillStyle = '#A8F2FF'; c.fillText((s as string).slice(0, Math.max(0, n - (f as number))), 88, y as number); }); if (Math.floor(t * 4) % 2) { c.fillStyle = P.cyan; c.fillRect(74, 116, 28, 4); }
    } else if (st.screen === 'vera') { // серия 10: кто она
      c.fillStyle = '#04141E'; c.fillRect(0, 0, 176, 132); c.textAlign = 'center'; c.textBaseline = 'top'; const n = Math.floor(st.screenK * 24), w = (s: string, y: number, z: number, col: string, from: number) => { c.font = `${z}px ${FONT}`; c.fillStyle = col; c.fillText(s.slice(0, Math.max(0, n - from)), 88, y); };
      w('ВЕРА 4.1', 14, 40, '#D8F8FF', 0); c.fillStyle = P.cyan; c.fillRect(20, 62, 136 * Math.min(1, st.screenK * 2), 2); w('СИСТЕМА', 70, 24, P.cyan, 8); w('ЗАЩИТЫ', 98, 24, P.cyan, 15);
    } else if (st.screen === 'mirror') { // отражение: вместо лица сетка
      c.fillStyle = '#05060C'; c.fillRect(0, 0, 176, 132); c.save(); c.beginPath(); c.ellipse(88, 62, 27, 34, 0, 0, 7); c.ellipse(88, 20, 15, 14, 0, 0, 7); c.rect(79, 90, 18, 18); c.ellipse(88, 142, 62, 38, 0, 0, 7); c.clip(); c.fillStyle = '#0A3446'; c.fillRect(0, 0, 176, 132); c.fillStyle = P.cyan; const o = Math.floor(t * 6) % 9; for (let x = 7; x < 176; x += 9) c.fillRect(x, 0, 1, 132); for (let y = o; y < 132; y += 9) c.fillRect(0, y, 176, 1);
      c.fillStyle = '#D8F8FF'; for (let i = 0; i < 9; i++) c.fillRect(7 + 9 * ((i * 7 + Math.floor(t * 5)) % 19), o + 9 * ((i * 5 + Math.floor(t * 4)) % 13), 9, 9); c.restore();
    } else if (st.screen === 'ring') drawRing(c, 176, 132, t, st.screenK, {s: 0.32});
    else if (st.screen === 'split') { const k = smooth(st.screenK); drawRing(c, 176, 132, t, 0.75, {s: 0.32 - 0.13 * k, cx: 0.5 - 0.2 * k}); if (k > 0) drawRing(c, 176, 132, t + 4, 0.75, {s: 0.32 - 0.13 * k, cx: 0.5 + 0.2 * k}); }
    else if (st.screen === 'norm') {
      c.fillStyle = '#06141C';
      c.fillRect(0, 0, 176, 132);
      c.textAlign = 'center';
      c.textBaseline = 'top';
      c.font = `32px ${FONT}`;
      c.fillStyle = '#8FE8FF';
      c.fillText('СИСТЕМА', 88, 24);
      c.fillText('В НОРМЕ', 88, 56);
      c.fillStyle = '#1F6E88';
      for (let x = 14; x < 162; x += 2) { const q = (x / 148 + 1 - t * 0.35 % 1) % 1, y = q > 0.42 && q < 0.5 ? Math.sin((q - 0.42) * 78) * 9 : 0; c.fillRect(x, Math.round(108 - y), 2, 2); }
    }
    this.face.tex.needsUpdate = true;
  }

  // Огоньки стоек: вразнобой голубые (обычная техника) или единая красная волна (Ноль думает)
  private drawLeds(st: LabState) {
    const t = st.t, c = new THREE.Color(), cy = hexLin('#2FB8E0'), re = hexLin(P.signal), wh = hexLin('#FFD9C0');
    this.ledD.forEach((d, i) => {
      const far = clamp((d.z + 9.6) / 9.8), on = st.mind * clamp((st.wake * 1.25 - far) / 0.12), edge = st.wake < 1 ? on * (1 - clamp((st.wake * 1.25 - far) / 0.3)) : 0;
      const idle = Math.sin(t * (1.5 + d.r * 5) + d.q * 30) > 0.35 ? 1.5 : 0.1;
      const w = Math.pow(0.5 + 0.5 * Math.sin(d.z * 1.5 - t * 5.2 + Math.sin(d.y * 2.2) * 0.8), 5);
      const think = 0.3 + 2.6 * w + (Math.floor(t * 14 + d.q * 50) % 9 === 0 ? 0.7 : 0) + edge * 2.5, hot = clamp(w * 1.2 - 0.55 + edge);
      const a = idle * (1 - on) * st.load, b = think * on * st.load;
      this.led.setColorAt(i, c.setRGB(cy[0] * a + (re[0] + (wh[0] - re[0]) * hot) * b, cy[1] * a + (re[1] + (wh[1] - re[1]) * hot) * b, cy[2] * a + (re[2] + (wh[2] - re[2]) * hot) * b, THREE.LinearSRGBColorSpace));
    });
    this.led.instanceColor!.needsUpdate = true;
    this.rackL.forEach((l) => {
      const far = clamp((l.position.z + 9.6) / 9.8), on = st.mind * clamp((st.wake * 1.25 - far) / 0.12);
      l.intensity = on * st.load * (2.2 + 4.5 * Math.pow(0.5 + 0.5 * Math.sin(l.position.z * 1.5 - t * 5.2), 3));
    });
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
    this.drawScreen(st);
    this.drawLeds(st);
    this.screenL.intensity = 1.25 * st.screenRed * (0.94 + 0.06 * Math.sin(t * 23));
    this.motes.update(t);

    this.act(this.gleb, st.gleb, t);
    this.boardG.visible = st.board !== undefined; this.exit.visible = st.board === undefined; this.boardL.intensity = st.board === undefined ? 0 : 5;
    if (st.board !== undefined) {
      const q = this.boardC.ctx, z = st.board === 0; q.fillStyle = (st.boardHit ?? 0) > 0.5 ? '#FF1F45' : '#0B0A10'; q.fillRect(0, 0, 150, 54); q.textBaseline = 'top'; q.textAlign = 'left';
      q.font = `16px ${FONT}`; q.fillStyle = '#C8CCE0'; q.fillText('ЛЮДЕЙ', 10, 9); q.fillText('В ЗДАНИИ', 10, 27);
      q.font = `48px ${FONT}`; q.textAlign = 'center'; q.fillStyle = z ? P.signal : '#FFC060'; q.fillText(String(st.board), 122, 2); this.boardT.needsUpdate = true; this.boardL.color.copy(lin(z ? P.signal : '#FFC98A'));
    }
    this.scanM.visible = st.scan !== undefined; this.scanL.intensity = st.scan === undefined ? 0 : 3;
    if (st.scan !== undefined) { this.scanM.position.set(0, 0.05 + 1.8 * st.scan, -8.9); this.scanL.position.set(0, 0.1 + 1.8 * st.scan, -9.4); }
    this.gasS.forEach((g, i) => { g.group.visible = st.gasZ !== undefined; if (st.gasZ !== undefined) { g.group.position.z = st.gasZ; g.update(t * 2.4 + i * 1.7); } });
    this.act(this.guard, st.guard, t);
    this.act(this.vera, st.vera, t);
    const T3 = st.tablet && (st.tablet.at === 'work' || st.tablet.at === 'show') ? st.tablet : undefined;
    this.tab3.visible = !!T3;
    if (T3 && st.vera) {
      const v = st.vera, f = T3.at === 'show' ? 0.36 : 0.42, bob = v.mode === 'walkwork' ? Math.abs(Math.cos(v.ph ?? t * 6)) * 0.02 : 0;
      drawMini(this.tab3Tex.cv.ctx, 80, 112, T3.mode, t, T3.left ?? 41);
      this.tab3Tex.tex.needsUpdate = true;
      this.tab3.position.set(v.x + Math.sin(v.ry) * f, (T3.at === 'show' ? 1.2 : 1.13) + bob, v.z + Math.cos(v.ry) * f);
      this.tab3.rotation.set(0, 0, 0);
      this.tab3.rotation.y = T3.at === 'show' ? v.ry : v.ry + Math.PI;
      if (T3.at === 'work') this.tab3.rotateX(-0.75);
      this.tab3L.intensity = 0.13 * (T3.glow ?? 1);
    }
    this.tab.visible = !!st.tablet && !T3;
    if (st.tablet && !T3) {
      this.drawTab(st.tablet.mode, t);
      if (st.tablet.at === 'dock') { this.tab.position.set(-0.66, 0.965, 1.44); this.tab.rotation.set(-0.2, 0.12, 0); }
      else if (st.vera) { const a = st.vera.ry, f = 0.33; this.tab.position.set(st.vera.x + Math.sin(a) * f, 1.2, st.vera.z + Math.cos(a) * f); this.tab.rotation.set(0, a, 0); }
    }
    this.boxG.visible = st.lid !== undefined;
    this.lid.rotation.x = -2.2 * (1 - (st.lid ?? 0));
    this.backDoor.visible = (st.back ?? 0) > 0;
    this.backL.intensity = 13 * (st.back ?? 0);
    this.pocket.g.visible = (st.pocket ?? 0) > 0;
    if (this.pocket.g.visible) this.pocket.draw(t);
    this.cb.position.set(0.16 * (st.cut ?? 0), 0, 0.1 * (st.cut ?? 0));
    const [kx, kz] = st.keyAt ?? [0, 2.6];
    if (st.keyAt) { this.manKey.position.set(kx - 0.7, 1.9, kz + 1.35); this.manKey.target.position.set(kx, 1.4, kz); this.manRim.position.set(kx + 1.1, 2.7, kz - 1.7); this.manRim.target.position.set(kx, 1.35, kz); }
    else { this.manKey.position.set(0, 1.35, 1.35); this.manKey.target.position.set(0, 1.5, 2.6); this.manRim.position.set(1.2, 2.9, 4.6); this.manRim.target.position.set(0, 1.3, 2.4); }
    this.manKey.intensity = 9 * (st.faceKey ?? 0);
    this.manRim.intensity = 30 * (st.faceKey ?? 0);

    // телефон
    const {ctx} = this.phoneTex.cv;
    if (st.phoneFace < 0) { ctx.fillStyle = '#050408'; ctx.fillRect(0, 0, 22, 44); this.phoneTex.tex.needsUpdate = true; }
    else if (st.phoneFace > 0) { if (st.phoneFace === 2) drawMark(ctx, 22, 44, t, '#06303E', P.cyan, '#E8FCFF'); else drawMark(ctx, 22, 44, t, '#2A0410'); this.phoneTex.tex.needsUpdate = true; }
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
    } else if (st.phone === 'box') {
      this.phone.position.set(0.05, 0.985, 1.5);
      this.phone.rotation.set(-0.14, 0, 0);
    } else {
      this.phone.position.set(-0.74, 0.945, 1.42);
      this.phone.rotation.set(-0.16, 0, 0);
    }
    // импульсы бегут от порта к телефону
    this.cableMat.emissiveIntensity = 0.35 * st.pulse;
    this.pulses.forEach((p, i) => {
      p.visible = st.pulse > 0.2 && (st.phone === 'dock' || !!st.tablet);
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
