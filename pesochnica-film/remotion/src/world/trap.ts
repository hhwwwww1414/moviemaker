// Мир «Ловушка»: стальная камера без сети (z<0) и коридор с Глебом (z>0), между ними толстое стекло и дверь.
// Стены односторонние: сбоку видно обе комнаты сразу, как в разрезе.
import * as THREE from 'three';
import {Smoke} from '../engine/fx';
import {Human, poseStand, poseWalk} from '../engine/human';
import {P} from '../engine/palette';
import {clamp, easeOut, lerp, mulberry32, range, smooth} from '../engine/rng';
import {canvas, concrete, FONT, metal, tiles, toTex} from '../engine/tex';
import {box, glow, lin, makeGleb, makeVera, std} from './cast';
import {Core, RingTex} from './mind';

export type Pose = {x: number; z: number; ry: number; mode: 'stand' | 'bang' | 'palm' | 'cough' | 'kneel' | 'pull' | 'plug' | 'sheet' | 'hug' | 'run' | 'lever' | 'point' | 'shout' | 'swing' | 'call' | 'grab' | 'walk'; k?: number; look?: number; down?: number; drop?: number};
export type TrapState = {
  t: number;
  door: number; // 0 закрыта, 1 распахнута
  bars: number; // решётки: 0 подняты, 1 упали
  gas: number; // густота газа 0..1
  jet?: number; // струи с потолка
  ring: number; agit?: number;
  alarm?: number;
  vera?: Pose; gleb?: Pose;
  plug: 'floor' | 'hand' | 'go' | 'in';
  plugK?: number; // go: 0 — в полуметре, 1 — в розетке
  side?: number; // боковой свет для кадра-разреза
  signed?: boolean; // подпись на листке открыта (до финала листок подогнут)
  hot?: number; // красный поток в кабеле
  mon?: 'lock' | 'open' | 'ring' | 'off';
  ringForm?: number; // кольцо собирается из рассыпанных искр 0..1
  flow?: number; // −1: поток к розетке
  reach?: number; // докуда дошёл красный поток по кабелю, 0 у розетки … 1 вся длина
  by?: 'gleb' | 'vera'; // чья рука держит штекер
  spark?: number; // секунды после обрыва, искры у розетки
  jam?: number; // решётку заклинило: искры под потолком
  chase?: number; // красный свет наступает по коридору 0..1
  lever?: number;
  sheet?: 'wall' | 'hand' | 'close';
  sheetRing?: number;
  hall?: number; // свет в коридоре
};
const W = 1.8, H = 3.0, ZB = -4.2, ZF = 3.4;
const SOCK = new THREE.Vector3(-1.52, 1.06, 0.13);
export const SHEET_AT: [number, number, number] = [12, 1.5, 0];
export class Trap {
  scene = new THREE.Scene();
  vera: Human = makeVera(0.018);
  gleb: Human = makeGleb(0.02);
  core = new Core(26000, 0.66, 0.88, {seed: 14, spread: 0.7});
  door = new THREE.Group();
  bars = new THREE.Group();
  barM = glow(P.cyan, 2.2);
  gasP: THREE.Mesh[] = [];
  jets: Smoke[] = [];
  smoke = new Smoke(new THREE.Vector3(-0.3, 0.2, -1.4), 22, '#8FB0D0', 9, 0.6, 2.2, 0.2, 1.4);
  out = new Smoke(new THREE.Vector3(1.0, 0.1, 0.5), 14, '#9FBAD6', 4, 0.5, 1.6, 0.26, 1.2);
  ringL = new THREE.PointLight(lin(P.signal), 0, 6, 1.3);
  alarmL = new THREE.PointLight(lin('#FF5A2A'), 0, 7, 1.3);
  inL = new THREE.SpotLight(lin('#BFE4FF'), 6, 7, 0.75, 0.7, 1.3);
  hallL = new THREE.SpotLight(lin('#FFE0B8'), 24, 8, 0.8, 0.7, 1.3);
  faceV = new THREE.SpotLight(lin('#DCEBFF'), 3.2, 3, 0.6, 0.8, 1.4);
  lamp = glow(P.signal, 4);
  mon = new RingTex(96, 40, 1.7);
  monBig = new RingTex(96, 40, 1.7);
  cableM = new THREE.MeshStandardMaterial({color: '#4A4456', roughness: 0.5, emissive: lin('#FF2A30'), emissiveIntensity: 0});
  cable = new THREE.Mesh(new THREE.BufferGeometry(), this.cableM);
  plug = new THREE.Group();
  beads: THREE.Mesh[] = [];
  sheet: THREE.Group; sheetC = canvas(112, 150); sheetT = toTex(this.sheetC.c);
  faceG = new THREE.SpotLight(lin('#FFE8D0'), 6, 3, 0.6, 0.8, 1.4);
  chaseL = new THREE.PointLight(lin(P.signal), 0, 5, 1.2);
  leverG = new THREE.Group();
  sparks = Array.from({length: 26}, () => new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, 0.03), glow('#FFE0A0', 6)));
  sideL = new THREE.PointLight(lin('#C8D8FF'), 0, 7, 1.2);
  sockL = new THREE.PointLight(lin(P.cyan), 0.5, 1.2, 1.6);
  constructor() {
    const s = this.scene;
    s.background = lin('#04050B');
    s.fog = new THREE.FogExp2(lin('#0A1020').getHex(), 0.03);
    s.add(new THREE.HemisphereLight(lin('#4A5CA0'), lin('#161018'), 0.9));
    const steelT = toTex(metal(81, '#566482'), true, [3, 2.4]), steel = std({map: steelT, metalness: 0.5, roughness: 0.42}), conc = std({map: toTex(concrete(82, '#4E5672', 64, 64, false), true, [3, 2])});
    const plane = (w: number, h: number, m: THREE.Material, x: number, y: number, z: number, rx: number, ry: number) => { const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); p.position.set(x, y, z); p.rotation.set(rx, ry, 0); p.receiveShadow = true; s.add(p); return p; };
    // камера
    plane(W * 2, H, steel, 0, H / 2, ZB, 0, 0);
    for (const d of [-1, 1]) { plane(-ZB, H, steel, d * W, H / 2, ZB / 2, 0, -d * Math.PI / 2); plane(ZF, H, conc, d * W, H / 2, ZF / 2, 0, -d * Math.PI / 2); }
    plane(W * 2, -ZB, std({map: toTex(metal(83, '#3E4862'), true, [3, 3]), metalness: 0.4, roughness: 0.4}), 0, 0, ZB / 2, -Math.PI / 2, 0);
    plane(W * 2, ZF, std({map: toTex(tiles(84, '#46506A', '#363E56', 64, 64), true, [3, 3]), roughness: 0.35}), 0, 0, ZF / 2, -Math.PI / 2, 0);
    plane(W * 2, ZF - ZB, std({color: '#262A3A'}), 0, H, (ZF + ZB) / 2, Math.PI / 2, 0);
    plane(W * 2, H, conc, 0, H / 2, ZF, 0, Math.PI);
    // передняя стена: окно x −1.15…0.25, y 0.85…2.25; дверь x 0.5…1.5
    const wall = std({map: toTex(metal(85, '#6A7898')), metalness: 0.5, roughness: 0.45}), T = 0.2;
    const wb = (x0: number, x1: number, y0: number, y1: number) => s.add(box(x1 - x0, y1 - y0, T, wall, (x0 + x1) / 2, (y0 + y1) / 2, 0));
    wb(-W, -1.15, 0, H); wb(-1.15, 0.25, 0, 0.85); wb(-1.15, 0.25, 2.25, H); wb(0.25, 0.5, 0, H); wb(0.5, 1.5, 2.3, H); wb(1.5, W, 0, H);
    const fr = std({color: '#A8B4CC', metalness: 0.5, roughness: 0.4});
    for (const [w, h, x, y] of [[1.5, 0.07, -0.45, 0.85], [1.5, 0.07, -0.45, 2.25], [0.07, 1.4, -1.15, 1.55], [0.07, 1.4, 0.25, 1.55]] as const) s.add(box(w, h, T + 0.1, fr, x, y, 0));
    const gl = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1.4), new THREE.MeshBasicMaterial({color: lin('#6FC8E8', 0.5), transparent: true, opacity: 0.09, side: THREE.DoubleSide, depthWrite: false}));
    gl.position.set(-0.45, 1.55, 0); s.add(gl);
    for (const o of [0, 0.22]) { const g = new THREE.Mesh(new THREE.PlaneGeometry(0.05, 1.5), new THREE.MeshBasicMaterial({color: lin('#DFF6FF'), transparent: true, opacity: 0.06, side: THREE.DoubleSide, depthWrite: false})); g.position.set(-0.75 + o, 1.55, 0.02); g.rotation.z = -0.5; s.add(g); }
    // дверь на петлях справа
    this.door.position.set(1.5, 0, 0.02);
    const dm = std({map: toTex(metal(86, '#8894B0')), metalness: 0.6, roughness: 0.38});
    this.door.add(box(1.0, 2.3, 0.16, dm, -0.5, 1.15, 0), box(0.8, 0.08, 0.2, fr, -0.5, 0.5, 0), box(0.8, 0.08, 0.2, fr, -0.5, 1.8, 0));
    for (const z of [-0.12, 0.12]) { const w = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.028, 6, 14), fr); w.position.set(-0.5, 1.15, z); this.door.add(w, box(0.34, 0.03, 0.03, fr, -0.5, 1.15, z)); }
    s.add(this.door);
    s.add(new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.05, 0.06), this.lamp).translateX(1.0).translateY(2.37).translateZ(0.13));
    const mp = new THREE.Mesh(new THREE.PlaneGeometry(0.96, 0.4), this.mon.mat); mp.position.set(-0.45, 2.56, 0.16); s.add(box(1.04, 0.48, 0.1, std({color: '#12141E'}), -0.45, 2.56, 0.1), mp);
    // клетка и ядро
    this.core.g.position.set(-0.35, 1.5, -2.9); s.add(this.core.g);
    const bk = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 2.9), new THREE.MeshBasicMaterial({color: lin('#0A0308')})); bk.position.set(-0.05, 1.5, -3.75); s.add(bk);
    for (let i = 0; i < 6; i++) this.bars.add(new THREE.Mesh(new THREE.BoxGeometry(0.03, 2.9, 0.03), this.barM).translateX(-1.6 + i * 0.5).translateZ(-1.95));
    for (const y of [-1.1, 1.05]) this.bars.add(new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.03, 0.03), this.barM).translateX(-0.35).translateY(y).translateZ(-1.95));
    s.add(this.bars);
    s.add(box(2.4, 0.14, 1.0, std({color: '#2A3044', metalness: 0.5}), -0.35, 0.07, -2.9));
    // газ: слои тумана + клубы + струи
    const r = mulberry32(5), {c, ctx} = canvas(64, 64);
    for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) { const n = 0.5 + 0.25 * Math.sin(x * 0.196 + Math.sin(y * 0.098 * 2) * 2) + 0.25 * Math.sin(y * 0.294 + x * 0.098); ctx.fillStyle = `rgba(214,230,246,${clamp(n * 0.9 + range(r, -0.1, 0.1))})`; ctx.fillRect(x, y, 1, 1); }
    for (let i = 0; i < 5; i++) { const t = toTex(c, true, [1.2, 1]); t.offset.set(r(), r()); const m = new THREE.Mesh(new THREE.PlaneGeometry(W * 2, H), new THREE.MeshBasicMaterial({map: t, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, color: lin('#7FA4CC', 0.42)})); m.position.set(0, H / 2, -0.25 - i * 0.55); this.gasP.push(m); s.add(m); }
    for (const [x, z] of [[-1.0, -0.9], [0.6, -1.2], [-0.2, -1.8]]) { const j = new Smoke(new THREE.Vector3(x, 2.95, z), 12, '#E8F4FF', 20 + x, -0.7, 0.5, 0.5, 0.7); this.jets.push(j); s.add(j.group, box(0.2, 0.1, 0.2, fr, x, 2.93, z)); }
    s.add(this.smoke.group, this.out.group);
    // свет
    this.inL.position.set(-0.6, 2.8, -1.6); this.inL.target.position.set(-0.4, 1, -0.6);
    this.hallL.position.set(0.9, 2.8, 2.6); this.hallL.target.position.set(-0.5, 1.1, 0.7); this.hallL.castShadow = true;
    this.faceV.position.set(-0.2, 2.0, 0.9); this.faceV.target.position.set(-0.5, 1.4, -0.5);
    this.ringL.position.set(-0.35, 1.5, -2.2); this.alarmL.position.set(0.4, 2.7, -0.7);
    s.add(this.inL, this.inL.target, this.hallL, this.hallL.target, this.faceV, this.faceV.target, this.ringL, this.alarmL, this.vera.root, this.gleb.root);
    // розетка сети, кабель, штекер
    s.add(box(0.26, 0.3, 0.06, std({color: '#C4CCDC', roughness: 0.5}), SOCK.x, SOCK.y, 0.12), box(0.1, 0.09, 0.02, std({color: '#05060A'}), SOCK.x, SOCK.y, 0.155));
    const nb = canvas(32, 10); nb.ctx.fillStyle = '#06222E'; nb.ctx.fillRect(0, 0, 32, 10); nb.ctx.font = `8px ${FONT}`; nb.ctx.fillStyle = P.cyan; nb.ctx.textAlign = 'center'; nb.ctx.textBaseline = 'top'; nb.ctx.fillText('СЕТЬ', 16, 1);
    const np = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.075), new THREE.MeshBasicMaterial({map: toTex(nb.c), toneMapped: false, color: new THREE.Color(1.6, 1.6, 1.6)})); np.position.set(SOCK.x, SOCK.y + 0.2, 0.11); s.add(np);
    this.faceG.position.set(-0.1, 1.9, -0.45); this.faceG.target.position.set(-0.45, 1.35, 0.85); s.add(this.faceG, this.faceG.target);
    this.chaseL.position.set(0, 0.7, 3); s.add(this.chaseL, ...this.sparks);
    this.leverG.position.set(1.7, 1.45, -1.5); this.leverG.add(box(0.06, 0.06, 0.06, fr), box(0.42, 0.05, 0.05, fr, -0.21, 0, 0), box(0.1, 0.09, 0.09, std({color: '#D01A34', emissive: lin(P.signal, 0.6)}), -0.42, 0, 0)); s.add(this.leverG, box(0.1, 0.5, 0.26, std({color: '#D8A020'}), 1.76, 1.35, -1.5));
    this.sideL.position.set(-2.4, 1.9, 0.3); s.add(this.sideL);
    this.sockL.position.set(SOCK.x, SOCK.y, 0.5); s.add(this.sockL);
    this.plug.add(box(0.075, 0.065, 0.12, std({color: '#E8ECF4', roughness: 0.4})), box(0.05, 0.045, 0.06, std({color: '#FFC060', metalness: 0.7, roughness: 0.3}), 0, 0, -0.08));
    s.add(this.plug, this.cable);
    for (let i = 0; i < 12; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.035, 0.035), glow('#FF2A30', 6)); this.beads.push(b); s.add(b); }
    // листок инструкции
    this.sheet = new THREE.Group(); const sp = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.402), new THREE.MeshBasicMaterial({map: this.sheetT, color: new THREE.Color(0.82, 0.82, 0.82)})); sp.material.toneMapped = false;
    sp.position.z = 0.004; this.sheet.add(sp, box(0.3, 0.402, 0.004, std({color: '#D8D4C8'}))); s.add(this.sheet);
    // отдельный тёмный фон под крупный план листка
    const [sx, sy, sz] = SHEET_AT; plane(6, 6, conc, sx, sy, sz - 0.9, 0, 0); const sl = new THREE.PointLight(lin('#8FB4FF'), 3, 4, 1.4); sl.position.set(sx - 0.8, sy + 0.8, sz + 0.4); s.add(sl);
    s.add(box(1.12, 0.52, 0.06, std({color: '#12141E'}), sx, sy + 0.42, sz - 0.6)); const mb = new THREE.Mesh(new THREE.PlaneGeometry(1.04, 0.44), this.monBig.mat); mb.position.set(sx, sy + 0.42, sz - 0.56); s.add(mb);
  }
  static pose(h: Human, p: Pose | undefined, t: number) {
    h.root.visible = !!p; if (!p) return;
    if (p.mode === 'walk') { poseWalk(h, t * 6, 0.8); h.head.rotation.y = p.look ?? 0; h.head.rotation.x = p.down ?? 0; } else if (p.mode === 'run') { poseWalk(h, t * 11, 1.35); h.torso.rotation.x = 0.22; h.foreL.rotation.x = h.foreR.rotation.x = -1.3; h.head.rotation.y = p.look ?? 0; } else poseStand(h, t, p.look ?? 0, p.down ?? 0.05);
    const k = p.k ?? 0;
    h.root.position.set(p.x, -(p.drop ?? 0), p.z); h.root.rotation.set(0, p.ry, 0);
    if ((p.drop ?? 0) > 0) { const d = Math.min(1, p.drop! / 0.41); h.legL.rotation.x = -0.95 * d; h.legR.rotation.x = -0.75 * d; h.shinL.rotation.x = 1.75 * d; h.shinR.rotation.x = 1.55 * d; }
    if (p.mode === 'bang') { h.armL.rotation.set(-2.0, 0, -0.12); h.foreL.rotation.x = -0.5; h.armR.rotation.set(-1.75 - 0.35 * k, 0, 0.12); h.foreR.rotation.x = -1.0 + 0.5 * k; h.torso.rotation.x = 0.1; }
    if (p.mode === 'palm') { h.armR.rotation.set(-1.75 + 0.75 * k, 0, 0.05); h.foreR.rotation.x = -0.5; h.torso.rotation.x = 0.16; h.torso.rotation.z = 0.1 * k; h.head.rotation.x = 0.1 + 0.35 * k; h.head.rotation.z = 0.2 * k; }
    if (p.mode === 'cough') { h.armR.rotation.set(-1.0, 0, -0.25); h.foreR.rotation.set(-1.95, 0, -0.5); h.torso.rotation.x = 0.16 + 0.06 * Math.sin(t * 13); h.head.rotation.x = 0.12; }
    if (p.mode === 'pull') { const q = Math.sin(t * 17) * 0.12; h.armL.rotation.set(-1.15 + q, 0, 0.12); h.armR.rotation.set(-1.15 + q, 0, -0.12); h.foreL.rotation.x = h.foreR.rotation.x = -0.35 - q; h.torso.rotation.x = -0.12 + q; }
    if (p.mode === 'plug') { h.armR.rotation.set(lerp(-0.7, -1.3, k), 0, 0); h.foreR.rotation.x = lerp(-1.0, -0.3, k); h.head.rotation.x = p.down ?? 0.2; }
    if (p.mode === 'sheet') { h.armL.rotation.set(-0.5, 0, -0.05); h.armR.rotation.set(-0.5, 0, 0.05); h.foreL.rotation.set(-1.35, 0, 0.3); h.foreR.rotation.set(-1.35, 0, -0.3); }
    if (p.mode === 'lever') { h.armR.rotation.set(-1.7 + 0.5 * k, 0, 0); h.armL.rotation.set(-1.7 + 0.5 * k, 0, 0); h.foreL.rotation.x = h.foreR.rotation.x = -0.2; h.torso.rotation.x = 0.1 + 0.2 * k; h.head.rotation.x = 0.1; }
    if (p.mode === 'point') { h.armR.rotation.set(-1.45, 0, -0.1 + 0.6 * k); h.foreR.rotation.x = -0.1; }
    if (p.mode === 'shout') { h.armR.rotation.set(-1.2, 0, 0.35); h.foreR.rotation.x = -1.5; h.armL.rotation.set(-1.2, 0, -0.35); h.foreL.rotation.x = -1.5; h.torso.rotation.x = 0.1; h.head.rotation.x = -0.05; }
    if (p.mode === 'swing') { h.armL.rotation.set(-1.15 - 0.75 * k, 0, 0.12); h.armR.rotation.set(-1.15 - 0.75 * k, 0, -0.12); h.foreL.rotation.set(-0.5, 0, 0.2); h.foreR.rotation.set(-0.5, 0, -0.2); h.torso.rotation.x = 0.22 - 0.4 * k; }
    if (p.mode === 'call') { h.armR.rotation.set(lerp(-0.75, -1.25, k), 0, -0.1); h.foreR.rotation.set(lerp(-1.5, -2.25, k), 0, -0.25); }
    if (p.mode === 'grab') { h.armR.rotation.set(-1.35, 0, -0.1); h.armL.rotation.set(-1.35, 0, 0.1); h.foreR.rotation.x = h.foreL.rotation.x = -0.25; h.torso.rotation.x = 0.1 + 0.05 * k; }
    if (p.mode === 'hug') { h.armR.rotation.set(-0.9, 0, -0.35); h.foreR.rotation.set(-0.6, 0, -0.5); h.armL.rotation.set(-0.3, 0, -0.1); h.foreL.rotation.x = -0.7; }
    h.root.updateMatrixWorld(true);
  }
  private monitor(m: RingTex, mode: string, t: number) {
    const c = m.cv.ctx;
    if (mode === 'ring') { m.ring(t, 1, '#14030A', 0.42); return; }
    c.fillStyle = mode === 'open' ? '#04160E' : '#16040A'; c.fillRect(0, 0, 96, 40);
    if (mode !== 'off') { c.font = `16px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'top'; c.fillStyle = mode === 'open' ? '#4DFFB0' : P.signal; if (mode === 'lock' && Math.floor(t * 4) % 4 === 0) c.fillStyle = '#7A1026'; { c.fillText('ДВЕРЬ', 48, 3); c.fillText(mode === 'open' ? 'ОТКРЫТА' : 'ЗАКРЫТА', 48, 20); } }
    m.tex.needsUpdate = true;
  }
  private drawSheet(k: number, t: number, signed: boolean) {
    const c = this.sheetC.ctx, w = (s: string, y: number, z: number, col: string) => { c.font = `${z}px ${FONT}`; c.fillStyle = col; c.textAlign = 'center'; c.textBaseline = 'top'; c.fillText(s, 56, y); };
    c.fillStyle = '#E4E0D4'; c.fillRect(0, 0, 112, 150); c.fillStyle = '#B01030'; c.fillRect(0, 0, 112, 20);
    w('ИНСТРУКЦИЯ', 3, 16, '#FFFFFF');
    w('ЗАКРЫТЬ', 26, 16, '#2A2A36'); w('ДВЕРЬ', 41, 16, '#2A2A36'); w('ПУСТИТЬ', 62, 16, '#2A2A36'); w('ГАЗ', 77, 16, '#2A2A36');
    c.fillStyle = '#8A8678'; c.fillRect(10, 97, 92, 1);
    if (!signed) { c.fillStyle = '#B4B0A2'; c.fillRect(0, 100, 112, 50); c.fillStyle = '#C8C4B6'; for (let i = 0; i < 50; i++) c.fillRect(0, 100 + i, Math.max(0, 112 - i * 2), 1); this.sheetT.needsUpdate = true; return; }
    w('АВТОР:', 101, 16, '#5A5648');
    c.fillStyle = k > 0 ? '#1A0308' : '#E4E0D4'; if (k > 0) c.fillRect(0, 118, 112, 32);
    w('НОЛЬ', 119, 32, k > 0 ? (Math.sin(t * 40) > -0.6 ? '#FF1F45' : '#FFE3C8') : '#B01030');
    this.sheetT.needsUpdate = true;
  }
  update(st: TrapState) {
    const t = st.t, g = st.gas;
    Trap.pose(this.vera, st.vera, t); Trap.pose(this.gleb, st.gleb, t);
    this.door.rotation.y = 1.75 * st.door;
    this.core.update({t, k: st.ring, agit: st.agit ?? 0, form: st.ringForm ?? 1}); this.core.g.visible = st.ring > 0;
    this.ringL.intensity = 5 * st.ring * (0.85 + 0.15 * Math.sin(t * 9));
    this.bars.position.y = 1.5 + 3.0 * (1 - st.bars); this.bars.visible = st.bars > 0;
    this.barM.color.copy(lin(P.cyan, 0.7 + 0.5 * Math.pow(0.5 + 0.5 * Math.sin(t * 11), 4)));
    this.gasP.forEach((m, i) => { const mt = m.material as THREE.MeshBasicMaterial; mt.opacity = g * (0.13 + 0.03 * i); mt.map!.offset.x = t * 0.05 * (i % 2 ? 1 : -1) + i * 0.3; mt.map!.offset.y = t * 0.03 + i * 0.2; m.visible = g > 0; });
    this.smoke.update(t * 1.6); this.smoke.group.visible = g > 0.05; this.smoke.group.children.forEach((q) => { const m = (q as THREE.Sprite).material; m.opacity *= g; });
    this.jets.forEach((j, i) => { j.update(t * 6 + i * 0.3); j.group.visible = (st.jet ?? 0) > 0; j.group.children.forEach((q) => { (q as THREE.Sprite).material.opacity *= st.jet ?? 0; }); });
    this.out.update(t * 4); this.out.group.visible = st.door > 0.1 && g > 0.05; this.out.group.children.forEach((q) => { (q as THREE.Sprite).material.opacity *= g; });
    this.sideL.intensity = 14 * (st.side ?? 0);
    const al = st.alarm ?? 0; this.alarmL.intensity = 12 * al * (0.5 + 0.5 * Math.sin(t * 12));
    this.hallL.intensity = 22 * (st.hall ?? 1);
    this.lamp.color.copy(lin(st.mon === 'open' ? '#4DFFB0' : P.signal, 4));
    this.monitor(this.mon, st.mon ?? 'lock', t); this.monitor(this.monBig, st.mon ?? 'lock', t);
    // кабель от коридора к штекеру
    const p = new THREE.Vector3(), hot = st.hot ?? 0;
    if (st.plug === 'floor') { p.set(-1.2, 0.05, 0.75); this.plug.rotation.set(0, 0.7, 0); }
    else if (st.plug === 'hand' && st.gleb) { this.gleb.wristR.getWorldPosition(p); p.y += 0.03; p.z -= 0.06; this.plug.rotation.set(0, 0, 0); }
    else if (st.plug === 'go' && (st.by === 'vera' ? st.vera : st.gleb)) { const who = st.by === 'vera' ? this.vera : this.gleb; // тело следует за рукой, рука — за штекером
      const k = st.plugK ?? 0; p.set(SOCK.x + 0.1 * (1 - k), SOCK.y - 0.06 * (1 - k), 0.23 + 0.32 * (1 - k)); this.plug.rotation.set(0, 0, 0);
      const w = new THREE.Vector3(); who.wristR.getWorldPosition(w); who.root.position.add(p.clone().add(new THREE.Vector3(0.02, -0.02, 0.09)).sub(w)); who.root.updateMatrixWorld(true);
    }
    else { p.set(SOCK.x, SOCK.y, 0.23); this.plug.rotation.set(0, 0, 0); }
    this.plug.position.copy(p);
    const back = p.clone().add(st.plug === 'floor' ? new THREE.Vector3(0.05, 0, 0.09) : new THREE.Vector3(0, -0.02, 0.12)), mid = st.plug === 'floor' ? [new THREE.Vector3(-0.75, 0.03, 1.05), new THREE.Vector3(-1.0, 0.03, 1.5)] : [new THREE.Vector3(p.x + 0.1, p.y * 0.45, p.z + 0.4), new THREE.Vector3(-0.95, 0.03, 1.1), new THREE.Vector3(-0.7, 0.03, 1.5)];
    const curve = new THREE.CatmullRomCurve3([back, ...mid, new THREE.Vector3(-0.35, 0.03, 1.9), new THREE.Vector3(-0.8, 0.03, 2.5), new THREE.Vector3(-1.0, 0.03, ZF)]);
    this.cable.geometry.dispose(); this.cable.geometry = new THREE.TubeGeometry(curve, 60, 0.02, 6);
    this.cableM.emissiveIntensity = 1.3 * hot;
    this.beads.forEach((b, i) => { const u = (((i / this.beads.length + t * 1.3 * (st.flow ?? 1)) % 1) + 1) % 1; b.visible = hot > 0.1 && u >= 1 - (st.reach ?? 1); b.position.copy(curve.getPointAt(u)); });
    const ch = st.chase ?? 0; this.chaseL.intensity = 5.5 * Math.min(1, ch * 4); this.chaseL.position.z = lerp(3.6, 1.2, ch);
    this.leverG.rotation.z = -0.5 + 0.9 * (st.lever ?? 0);
    const sp = st.spark ?? -1, jm = st.jam ?? 0;
    this.sparks.forEach((q, i) => {
      const r = mulberry32(i + 3 + (jm > 0 ? Math.floor(t * 7) * 31 : 0)), a = jm > 0 ? (t * 7) % 1 * 0.3 : sp; q.visible = (jm > 0 && i < 16) || (sp >= 0 && sp < 0.55);
      const o = jm > 0 ? [-0.6 + 0.5 * (i % 3), 2.85, -1.9] : [SOCK.x, SOCK.y, 0.22];
      q.position.set(o[0] + range(r, -1.3, 1.3) * a, Math.max(0.03, o[1] + range(r, -0.3, 2) * a - 5 * a * a), o[2] + range(r, 0.2, 2.2) * a);
    });
    this.sockL.color.copy(lin(hot > 0 ? P.signal : P.cyan)); this.sockL.intensity = hot > 0 ? 5 * hot : 0.5;
    this.drawSheet(st.sheetRing ?? 0, t, !!st.signed);
    if (st.sheet === 'hand' && st.vera) { const v = st.vera; this.sheet.position.set(v.x + Math.sin(v.ry) * 0.42, 1.17 - (v.drop ?? 0), v.z + Math.cos(v.ry) * 0.42); this.sheet.rotation.set(0, v.ry + Math.PI, 0); this.sheet.rotateX(-0.6); }
    else if (st.sheet === 'close') { this.sheet.position.set(...SHEET_AT); this.sheet.rotation.set(-0.06, 0.05 * Math.sin(t * 3), 0.03 * Math.sin(t * 5)); }
    else { this.sheet.position.set(-1.5, 1.66, 0.112); this.sheet.rotation.set(0, 0, 0.03); }
  }
}
