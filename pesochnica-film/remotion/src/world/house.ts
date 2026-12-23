// Мир «Дом Веры» (серия 7): улица с гаснущими окнами, лестница, коридор с дверями 37–40,
// пустая стена, за ней сетевой барьер, и весь город в коробке песочницы.
import * as THREE from 'three';
import {Human} from '../engine/human';
import {hexLin, P} from '../engine/palette';
import {clamp, easeIn, mulberry32, range} from '../engine/rng';
import {canvas, concrete, FONT, metal, planks, tiles, toTex} from '../engine/tex';
import {box, glow, lin, makeGleb, makeVera, pocketMark, std} from './cast';
import {Core, RingTex} from './mind';
import {Pose, Trap} from './trap';

export type HouseState = {
  t: number;
  zone: 'street' | 'stairs' | 'hall' | 'box' | 'clocks' | 'void' | 'gate';
  door?: number; // светящаяся дверь посреди пустоты
  locks?: [number, number, number]; // 1 — висит, 0 — упал; третий последний
  split?: number; // барьер разъезжается
  charge?: number; // сетка светится от рук Веры
  flood?: number; // красный поток сквозь проём
  erase?: [number, number, number, number]; // серия 8: стирание, направление xyz и порог: точки с dot(p, dir) > порога исчезли
  goneV?: number; coreZ?: number; floodT?: number; pocket?: boolean; blue?: boolean; spark?: number; // серия 11: Вера рассыпается, кольцо летит сквозь проём, голубой знак в кармане, красная искра внутри
  clock?: 0 | 1 | 2 | 3 | 4 | 5; // витрина, башня, запястье, цифры в темноте
  phone?: number; // 0 — заряд, 1 — копирование, 2 — вызов, 3 — автоответчик
  gone?: number; // Глеб рассыпается снизу вверх 0..1
  goneHand?: number; // сначала правая рука
  pack?: boolean; cell?: boolean; // рюкзак на асфальте, телефон в руке Веры
  core?: number; many?: number; tile?: number; zoom?: number;
  vera?: Pose; gleb?: Pose; // координаты внутри своей зоны
  dark?: number; // улица: всё с z больше этого погасло
  lamp?: number; // свет в подъезде 0..1
  ring?: number; // домофон
  hole?: number; // секунды от удара, пробившего стену; <0 — цела
  crack?: number; // 0 — ровная стена, 1 — штукатурка отбита
  ext?: 'wall' | 'vera' | 'none';
  key?: [number, number, number, number?]; // свет на лицо: x, z, сила
};
const ST = 60, SX = 120, BX = 300, CX = 500, VX = 800, GX = 1100;
const ER = {er: {value: new THREE.Vector4(0, 0, 0, 1)}, t: {value: 0}};
// мир рассыпается на кубики: шум по клеткам, светящийся край
const ERG = {value: new THREE.Vector4(0, 0, 0, 1)}; // отдельное стирание Глеба (серия 9)
const ERV = {value: new THREE.Vector4(0, 0, 0, 99)};
const erasable = (g: THREE.Object3D, u: {value: THREE.Vector4} = ER.er, cell = 4, amp = 3) => g.traverse((o) => { const m = (o as THREE.Mesh).material as THREE.Material | undefined; if (!m || (m as THREE.ShaderMaterial).isShaderMaterial) return;
  m.onBeforeCompile = (s) => { Object.assign(s.uniforms, {er: u});
    s.vertexShader = 'varying vec3 vEr;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vec4 wEr=vec4(transformed,1.);\n#ifdef USE_INSTANCING\n wEr=instanceMatrix*wEr;\n#endif\n vEr=(modelMatrix*wEr).xyz;');
    s.fragmentShader = 'varying vec3 vEr; uniform vec4 er;\n' + s.fragmentShader.replace('void main() {', `void main() {\n vec3 cE=floor(vEr*${cell.toFixed(1)}+.01); float nE=fract(sin(dot(cE,vec3(12.98,78.23,37.7)))*43758.5); float eE=er.w-dot(vEr,er.xyz)-nE*nE*${amp.toFixed(2)}; if(eE<0.) discard;`).replace('#include <dithering_fragment>', `#include <dithering_fragment>\n gl_FragColor.rgb+=vec3(.25,1.6,2.)*smoothstep(${(amp * 0.12).toFixed(3)},0.,eE);`); }; m.customProgramCacheKey = () => 'erase' + cell; }); // лестница, улица, коробка разнесены по x; коридор в нуле
export const DOOR = (n: number) => (n - 40) * 1.7;
export const HOLE_X = 1.75;
const gridMat = (cell: number, k: number, size: [number, number]) => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
  uniforms: {t: {value: 0}, k: {value: k}, s: {value: new THREE.Vector2(...size)}, cell: {value: cell}, c0: {value: new THREE.Vector3(...hexLin('#128CA8'))}, c1: {value: new THREE.Vector3(...hexLin('#BFF6FF'))}},
  vertexShader: 'varying vec2 v; varying float d; void main(){ v=uv; vec4 m=modelViewMatrix*vec4(position,1.); d=-m.z; gl_Position=projectionMatrix*m; }',
  fragmentShader: `uniform float t,k,cell; uniform vec2 s; uniform vec3 c0,c1; varying vec2 v; varying float d;
    float h(vec2 p){ return fract(sin(dot(p,vec2(12.98,78.23)))*43758.5); }
    void main(){ vec2 p=v*s/cell, f=abs(fract(p)-.5), w=fwidth(p); vec2 l=smoothstep(w*1.3+.012, w*.2, .5-f);
      float line=max(l.x,l.y)*clamp(1.-max(w.x,w.y)*1.6,.12,1.); vec2 id=floor(p); float q=step(.93,h(id+floor(t*1.6+h(id)*7.)));
      float pul=pow(.5+.5*sin(length(p-s/cell*.5)*.55-t*4.),8.);
      gl_FragColor=vec4((c0*(line*(.75+1.6*pul)+.02) + c1*(q*.16+line*pul*.5))*k,1.); }`,
});
const plate = (s: string, bg: string, fg: string, w = 40, h = 24, z = 24) => {
  const {c, ctx} = canvas(w, h); ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h); ctx.font = `${z}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'top'; ctx.fillStyle = fg; ctx.fillText(s, w / 2, Math.round((h - z) / 2)); return toTex(c);
};
export class House {
  scene = new THREE.Scene();
  hall = new THREE.Group(); stairs = new THREE.Group(); street = new THREE.Group(); box = new THREE.Group();
  vera: Human = makeVera(0.018); gleb: Human = makeGleb(0.02);
  dom = new RingTex(36, 44, 1.8);
  domL = new THREE.PointLight(lin(P.signal), 0, 2.2, 1.4);
  bricks!: THREE.InstancedMesh; brickD: {x: number; y: number; r: number[]; stay: boolean}[] = [];
  plaster: THREE.Mesh;
  ext = new THREE.Group();
  lampM = glow('#FFE2B0', 3); lampL = [-3.2, 0.2, 3].map((x) => { const l = new THREE.PointLight(lin('#FFD8A8'), 7, 6, 1.4); l.position.set(x, 2.5, 1.9); return l; });
  blueL = new THREE.SpotLight(lin('#58C0EC'), 0, 12, 0.85, 0.6, 1);
  keyL = new THREE.SpotLight(lin('#FFE4CC'), 0, 4, 0.7, 0.8, 1.4);
  rimL = new THREE.PointLight(lin('#7FA8FF'), 0, 3, 1.4);
  grids: THREE.ShaderMaterial[] = [];
  win!: THREE.InstancedMesh; winD: {z: number; c: THREE.Color}[] = [];
  lampsS: {m: THREE.MeshBasicMaterial; l?: THREE.PointLight; z: number}[] = [];
  clocks = new THREE.Group(); void = new THREE.Group(); core = new Core(30000, 5.2, 6.8, {seed: 21, spread: 0.8}); clockG: THREE.Group[] = []; pack = new THREE.Group(); gate = new THREE.Group(); half: THREE.Group[] = []; lockG: THREE.Group[] = []; gateM: THREE.ShaderMaterial[] = []; vdoor = new THREE.Group(); core2 = new Core(30000, 2.6, 3.4, {seed: 33, spread: 0.8}); flood!: THREE.Points; floodM!: THREE.ShaderMaterial; handL = new THREE.PointLight(lin(P.cyan), 0, 5, 1.2); cell = new THREE.Group(); pocket = pocketMark(true); sparkM = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), glow(P.signal, 7)); sleeve = std({color: '#D9762A', roughness: 0.9}); phoneT = canvas(72, 128); phoneX = toTex(this.phoneT.c); phoneG = new THREE.Group();
  many!: THREE.InstancedMesh; tile = new THREE.Group(); one!: THREE.Mesh; dust = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({color: lin('#7FE9FF', 2.2), toneMapped: false}), 260);
  runL = new THREE.PointLight(lin('#9FB4FF'), 0, 6, 1.2);
  constructor() {
    const s = this.scene; s.background = lin('#04050B'); s.fog = new THREE.FogExp2(lin('#070A16').getHex(), 0.02);
    s.add(new THREE.HemisphereLight(lin('#46548C'), lin('#140E16'), 0.85), this.hall, this.stairs, this.street, this.box, this.clocks, this.void, this.gate, this.dust, this.cell, this.vera.root, this.gleb.root, this.keyL, this.keyL.target, this.rimL, this.runL);
    this.mkHall(); this.mkStairs(); this.mkStreet(); this.mkBox(); this.mkClocks(); this.mkVoid(); this.mkGate(); this.dust.frustumCulled = false;
    this.plaster = box(1.9, 2.1, 0.03, std({map: toTex(concrete(5, '#8C9A86', 64, 64, false), true, [1.2, 1.2])}), HOLE_X, 1.35, 0.005); this.hall.add(this.plaster); [this.hall, this.stairs, this.street].forEach((q) => erasable(q)); erasable(this.gleb.root, ERG, 14, 0.42); erasable(this.vera.root, ERV, 14, 0.42); this.gleb.torso.add(this.pocket.g); this.sparkM.position.set(0, 7.4, -23.6); this.void.add(this.sparkM);
  }
  private grid(w: number, h: number, cell: number, k: number) { const m = gridMat(cell, k, [w, h]); this.grids.push(m); const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); p.frustumCulled = false; return p; }
  private mkHall() {
    const g = this.hall, wm = () => std({map: toTex(concrete(5, '#8C9A86', 64, 64, false), true, [3, 1.4])}), lowM = std({color: '#3F6B66'}), fr = std({color: '#59402C'});
    const L = -9, hx0 = HOLE_X - 0.95, hx1 = HOLE_X + 0.95;
    // стена с дверями в плоскости z=0, проём под пролом заложен кирпичом
    g.add(box(hx0 - L, 3, 0.2, wm(), (hx0 + L) / 2, 1.5, -0.1), box(7 - hx1, 3, 0.2, wm(), (7 + hx1) / 2, 1.5, -0.1), box(1.9, 0.6, 0.2, wm(), HOLE_X, 2.7, -0.1), box(1.9, 0.3, 0.2, wm(), HOLE_X, 0.15, -0.1));
    g.add(box(hx0 - L, 0.04, 0.03, lowM, (hx0 + L) / 2, 1.25, 0.015), box(7 - hx1, 0.04, 0.03, lowM, (7 + hx1) / 2, 1.25, 0.015));
    const back = box(16, 3, 0.2, wm(), -1, 1.5, 3.7); g.add(back, box(16, 0.04, 0.03, lowM, -1, 1.25, 3.58));
    g.add(box(16, 0.1, 4, std({map: toTex(tiles(6, '#5A5048', '#463C38', 64, 64), true, [8, 2]), roughness: 0.4}), -1, -0.05, 1.8), box(16, 0.1, 4, std({color: '#4A4C50'}), -1, 3.05, 1.8));
    for (const x of [-3.2, 0.2, 3]) g.add(box(0.7, 0.06, 0.24, this.lampM, x, 2.96, 1.8)); g.add(...this.lampL);
    const cols = ['#6A2E2A', '#2E4C6A', '#5C4A26', '#7A3A22'];
    for (let n = 37; n <= 40; n++) {
      const x = DOOR(n), dm = std({map: toTex(planks(n, cols[n - 37], 32, 64), true, [1, 1]), roughness: 0.6});
      g.add(box(1.0, 2.1, 0.08, dm, x, 1.05, 0.03), box(0.09, 2.2, 0.16, fr, x - 0.54, 1.1, 0.03), box(0.09, 2.2, 0.16, fr, x + 0.54, 1.1, 0.03), box(1.17, 0.09, 0.16, fr, x, 2.16, 0.03), box(0.05, 0.16, 0.08, std({color: '#D8B060', metalness: 0.7, roughness: 0.3}), x + 0.38, 1.0, 0.1));
      const pl = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.25), new THREE.MeshBasicMaterial({map: plate(String(n), '#1A1410', '#FFD98A')})); pl.position.set(x, 1.68, 0.085); g.add(pl);
      g.add(box(0.5, 0.02, 0.34, std({color: '#3A3430'}), x, 0.012, 0.35));
    }
    // домофон
    const dx = 0.72; g.add(box(0.2, 0.32, 0.05, std({map: toTex(metal(8, '#6A7284')), metalness: 0.5}), dx, 1.55, 0.03)); const dp = new THREE.Mesh(new THREE.PlaneGeometry(0.15, 0.185), this.dom.mat); dp.position.set(dx, 1.58, 0.058); this.domL.position.set(dx, 1.58, 0.3); g.add(dp, this.domL);
    // огнетушитель
    const red = std({color: '#D8202C', roughness: 0.35, metalness: 0.2}); const cy = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.42, 10), red); cy.castShadow = true;
    this.ext.add(cy, box(0.06, 0.08, 0.06, std({color: '#20242C'}), 0, 0.25, 0), box(0.14, 0.03, 0.05, std({color: '#20242C'}), 0.03, 0.3, 0)); g.add(this.ext);
    // кирпичи пролома
    const bw = 0.19, bh = 0.105, nx = 10, ny = 20, r = mulberry32(77);
    for (let j = 0; j < ny; j++) for (let i = -1; i < nx; i++) {
      const x = -0.95 + (i + 0.5 + (j % 2) * 0.5) * bw, y = 0.3 + (j + 0.5) * bh; if (x < -0.95 || x > 0.95) continue;
      const e = Math.max(Math.abs(x) / 0.95, Math.abs(y - 1.35) / 1.05);
      this.brickD.push({x: HOLE_X + x, y, r: [r(), r(), r(), r()], stay: e + (r() - 0.5) * 0.3 > 0.9});
    }
    this.bricks = new THREE.InstancedMesh(new THREE.BoxGeometry(bw * 0.94, bh * 0.88, 0.16), std({color: '#FFFFFF'}), this.brickD.length); this.bricks.frustumCulled = false; this.bricks.castShadow = true;
    this.brickD.forEach((b, i) => this.bricks.setColorAt(i, lin(['#8A4030', '#7A3428', '#9A4C36', '#6E3026'][Math.floor(b.r[3] * 4)]))); g.add(this.bricks);
    // за стеной: барьер
    const w = this.grid(120, 120, 1.5, 1); w.position.set(HOLE_X, 6, -13); g.add(w);
    const f = this.grid(120, 60, 1.5, 0.8); f.rotation.x = -Math.PI / 2; f.position.set(HOLE_X, -7, -30.5); g.add(f);
    this.blueL.position.set(HOLE_X, 1.7, -2.2); this.blueL.target.position.set(HOLE_X - 0.2, 1.1, 2.5); g.add(this.blueL, this.blueL.target);
  }
  private mkStairs() {
    const g = this.stairs; g.position.x = ST; const st = std({map: toTex(concrete(9, '#77798A', 64, 64, false)), roughness: 0.7}), wall = std({map: toTex(concrete(5, '#8C9A86', 64, 64, false), true, [2, 2])}), rail = std({color: '#3F6B66', metalness: 0.4});
    for (let i = 0; i < 22; i++) g.add(box(2.4, 0.17, 0.32, st, 0, 0.17 * i + 0.085, -0.3 * i));
    g.add(box(0.2, 11, 12, wall, -1.3, 3.5, -3), box(0.2, 11, 12, wall, 1.3, 3.5, -3), box(2.8, 11, 0.2, wall, 0, 5, -8.5), box(2.8, 0.2, 6, st, 0, -0.1, 3));
    for (const x of [-1.12]) for (let i = 0; i < 22; i += 2) g.add(box(0.04, 0.9, 0.04, rail, x, 0.17 * i + 0.6, -0.3 * i));
    const rl = box(0.07, 0.06, 7.6, rail, -1.12, 0.17 * 10.5 + 1.08, -3.15); rl.rotation.x = Math.atan2(0.17, 0.3); g.add(rl);
    const n = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.66), new THREE.MeshBasicMaterial({map: plate('3 ЭТАЖ', '#3F6B66', '#F4EAD2', 60, 36, 16)})); n.position.set(0, 5.6, -8.38); g.add(n);
    const l = new THREE.PointLight(lin('#FFD8A8'), 16, 9, 1.3); l.position.set(0.6, 5.2, -4); const l2 = new THREE.PointLight(lin('#FFD8A8'), 9, 7, 1.3); l2.position.set(0.4, 2.8, 1.6); g.add(l, l2);
  }
  private mkStreet() {
    const g = this.street, r = mulberry32(31); g.position.x = SX;
    const road = new THREE.Mesh(new THREE.PlaneGeometry(9, 110), std({color: '#2A2E44', roughness: 0.3, metalness: 0.25})); road.rotation.x = -Math.PI / 2; road.position.z = -30; g.add(road);
    for (let i = 0; i < 26; i++) { const d = box(0.16, 0.012, 1.4, std({color: '#9AA0B8'}), 0, 0.008, 18 - i * 3.6); g.add(d); }
    const at: THREE.Matrix4[] = [], wc = ['#FFC46A', '#FFB04A', '#FFDFA0', '#8FC8FF'];
    for (const sd of [-1, 1]) {
      g.add(box(1.6, 0.14, 110, std({color: '#4A4F66'}), sd * 5.2, 0.07, -30));
      for (let i = 0; i < 12; i++) {
        const z = 18 - i * 8, h = range(r, 9, 20), w = 7.4; g.add(box(5, h, w, std({color: ['#2A2F4A', '#33304C', '#26344A'][i % 3]}), sd * 8.6, h / 2, z));
        for (let y = 1.6; y < h - 1; y += 1.7) for (let q = -2.7; q <= 2.8; q += 1.35) { if (r() < 0.42) continue; at.push(new THREE.Matrix4().makeTranslation(sd * 6.08, y, z + q)); this.winD.push({z: z + q, c: lin(wc[Math.floor(r() * 4)], range(r, 0.5, 1.5))}); }
      }
      for (let i = 0; i < 9; i++) { const z = 14 - i * 9 + (sd > 0 ? 4 : 0), m = glow('#FFD090', 4); g.add(box(0.09, 4.4, 0.09, std({color: '#20243A'}), sd * 4.55, 2.2, z), box(0.7, 0.08, 0.2, m, sd * 4.25, 4.4, z)); let l; if (i > 1 && i < 7) { l = new THREE.PointLight(lin('#FFC890'), 20, 9, 1.3); l.position.set(sd * 3.9, 4.1, z); g.add(l); } this.lampsS.push({m, l, z}); }
    }
    this.win = new THREE.InstancedMesh(new THREE.BoxGeometry(0.06, 0.95, 0.75), new THREE.MeshBasicMaterial({toneMapped: false}), at.length); at.forEach((m, i) => { this.win.setMatrixAt(i, m); this.win.setColorAt(i, this.winD[i].c); }); this.win.frustumCulled = false; g.add(this.win);
  }
  private mkBox() { // город на плите внутри светящейся коробки
    const g = this.box, r = mulberry32(12), N = 34; g.position.x = BX; const S = 40, HB = 26;
    g.add(box(S, 0.6, S, std({color: '#20263C'}), 0, -0.3, 0));
    const at: THREE.Matrix4[] = [], ws: THREE.Matrix4[] = [], wc: THREE.Color[] = [];
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
      const x = (i - (N - 1) / 2) * 1.14, z = (j - (N - 1) / 2) * 1.14; if (i % 5 === 2 || j % 6 === 3) continue; const d = Math.hypot(x, z) / 20, h = range(r, 0.5, 1.6) + Math.max(0, 1 - d * 1.5) * range(r, 1, 6);
      at.push(new THREE.Matrix4().makeScale(0.86, h, 0.86).setPosition(x, h / 2, z));
      for (let y = 0.35; y < h - 0.15; y += 0.42) for (const [dx, dz] of [[0, 0.44], [0.44, 0]]) if (r() < 0.38) { ws.push(new THREE.Matrix4().makeScale(dx ? 0.03 : 0.3, 0.24, dx ? 0.36 : 0.03).setPosition(x + dx + (dz ? range(r, -0.2, 0.2) : 0), y, z + dz)); wc.push(lin(r() < 0.85 ? '#FFB860' : P.signal, range(r, 2, 5))); }
    }
    const b = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), std({color: '#465280'}), at.length); at.forEach((m, i) => b.setMatrixAt(i, m)); b.frustumCulled = false;
    const w = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({toneMapped: false}), ws.length); ws.forEach((m, i) => { w.setMatrixAt(i, m); w.setColorAt(i, wc[i]); }); w.frustumCulled = false; g.add(b, w);
    for (let i = 0; i < 4; i++) { const p = this.grid(S, HB, 2, i % 2 ? 0.3 : 0.38); const a = (i * Math.PI) / 2; p.position.set(Math.sin(a) * S / 2, HB / 2, Math.cos(a) * S / 2); p.rotation.y = a; g.add(p); }
    const top = this.grid(S, S, 2, 0.22); top.rotation.x = Math.PI / 2; top.position.y = HB; g.add(top);
    const em = glow('#9FF2FF', 2.4), e = 0.16; for (const x of [-1, 1]) for (const z of [-1, 1]) g.add(box(e, HB, e, em, x * S / 2, HB / 2, z * S / 2)); for (const y of [0, HB]) for (const q of [-1, 1]) g.add(box(S, e, e, em, 0, y, q * S / 2), box(e, e, S, em, q * S / 2, y, 0));
    const l = new THREE.DirectionalLight(lin('#9FBCFF'), 2.4); l.position.set(20, 40, 30); l.target.position.set(0, 0, 0); g.add(l, l.target, new THREE.PointLight(lin('#70B8FF'), 220, 60, 1.2).translateY(16));
  }
  private mkClocks() {
    const g = this.clocks; g.position.x = CX; const dark = std({color: '#1C2030', metalness: 0.4}), add4 = () => { const q = new THREE.Group(); this.clockG.push(q); g.add(q); return q; };
    const digi = (s: string, w: number, h: number, col: string, bg = '#0A0C10', z = 32, W = 96, H = 40) => new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({map: plate(s, bg, col, W, H, z), color: new THREE.Color(1.6, 1.6, 1.6)}));
    // 0: уличные часы на столбе
    let q = add4(); q.add(box(1.7, 0.86, 0.22, dark), box(0.12, 3, 0.12, dark, 0, -1.9, 0)); let d = digi('22:47', 1.52, 0.66, '#FFC060'); d.position.z = 0.12; q.add(d);
    for (const x of [-3.4, 3.4]) for (let y = -4; y < 6; y += 1.5) for (let z = 0; z < 4; z++) q.add(box(0.7, 0.85, 0.05, glow(['#FFC46A', '#8FC8FF', '#FFB04A'][(y * 2 + z + 40) % 3 | 0], 0.5), x * (1 + z * 0.1), y, -6 - z * 4));
    // 1: башенные часы, стрелки на 22:47
    q = add4(); const face = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.15, 0.12, 28), glow('#E8DFC4', 0.75)); face.rotation.x = Math.PI / 2; const rim = new THREE.Mesh(new THREE.TorusGeometry(1.2, 0.11, 6, 28), std({color: '#8A6A3A', metalness: 0.6, roughness: 0.4})); q.add(box(3.4, 9, 1, std({map: toTex(concrete(14, '#5A5470', 64, 64, false), true, [2, 5])}), 0, -1, -0.62), face, rim);
    const ink = glow('#16121E', 1); for (let i = 0; i < 12; i++) { const a = (i * Math.PI) / 6, m = box(0.07, i % 3 ? 0.13 : 0.26, 0.03, ink, Math.sin(a) * 0.95, Math.cos(a) * 0.95, 0.075); m.rotation.z = -a; q.add(m); }
    const hand = (len: number, w: number, a: number) => { const h = new THREE.Group(); h.add(box(w, len, 0.03, ink, 0, len / 2 - 0.08, 0.1)); h.rotation.z = -a; q.add(h); }; hand(0.62, 0.11, ((10 + 47 / 60) / 12) * 6.283); hand(0.95, 0.07, (47 / 60) * 6.283); q.add(box(0.14, 0.14, 0.06, ink, 0, 0, 0.11));
    // 2: часы на запястье Глеба
    q = add4(); const sl = this.sleeve, sk = std({color: '#D9A07E'}); q.add(box(1.0, 0.5, 0.5, sl, -0.95, 0, 0), box(0.12, 0.58, 0.58, std({color: '#8A4416'}), -0.45, 0, 0), box(0.72, 0.36, 0.36, sk, -0.05, 0, 0), box(0.42, 0.42, 0.26, sk, 0.5, 0, 0)); for (let i = 0; i < 4; i++) q.add(box(0.3, 0.085, 0.16, sk, 0.84, 0.155 - i * 0.103, 0));
    q.add(box(0.3, 0.42, 0.42, dark, -0.08, 0, 0), box(0.52, 0.34, 0.08, std({color: '#39405A', metalness: 0.5}), -0.08, 0, 0.23)); d = digi('22:47', 0.46, 0.25, '#7CFFC8', '#06140E', 32, 88, 40); d.position.set(-0.08, 0, 0.275); q.add(d);
    // 3: цифры в пустоте
    q = add4(); d = digi('22:47', 3.0, 1.25, '#FF1F45', '#05040A', 32); q.add(d);
    // 4: витрина
    const five = () => { const f = add4(); f.add(box(1.7, 0.86, 0.22, dark)); const e = digi('22:48', 1.52, 0.66, '#FFC060'); e.position.z = 0.12; f.add(e); };
    q = add4(); q.add(box(3.6, 5, 0.1, std({color: '#1B2A3A', roughness: 0.3}), 0, 0, -0.5), box(1.9, 0.5, 0.1, dark, 0, 0.72, 0), box(1.9, 0.86, 0.16, dark)); d = digi('24 ЧАСА', 1.7, 0.4, '#FF5AA0', '#12060E', 24, 102, 24); d.position.set(0, 0.72, 0.06); q.add(d); d = digi('22:47', 1.52, 0.66, '#7FE9FF'); d.position.z = 0.09; q.add(d); five();
    // телефон с девяноста девятью
    const ph = new THREE.Mesh(new THREE.PlaneGeometry(0.72, 1.28), new THREE.MeshBasicMaterial({map: this.phoneX, color: new THREE.Color(1.5, 1.5, 1.5)})); ph.position.z = 0.046; this.phoneG.add(box(0.84, 1.44, 0.08, std({color: '#A8B0C4', roughness: 0.4})), ph, box(0.3, 1.1, 0.3, sl, 0.42, -1.25, -0.25), box(0.5, 0.5, 0.2, sk, 0.28, -0.72, -0.16)); for (let i = 0; i < 4; i++) this.phoneG.add(box(0.12, 0.13, 0.2, sk, -0.44, -0.35 + i * 0.17, 0)); g.add(this.phoneG);
    const l = new THREE.PointLight(lin('#BFD0FF'), 9, 9, 1.3); l.position.set(-1.6, 1.6, 2.4); g.add(l);
  }
  private mkVoid() {
    const g = this.void, r = mulberry32(91); g.position.x = VX; this.core.g.position.set(0, 7.4, -24); g.add(this.core.g);
    // один и тот же город в коробке, миллион раз
    const cv = canvas(28, 28), c = cv.ctx; c.strokeStyle = '#2FB8D8'; c.strokeRect(2.5, 8.5, 17, 17); c.strokeRect(8.5, 2.5, 17, 17); c.beginPath(); for (const [x, y] of [[2.5, 8.5], [19.5, 8.5], [2.5, 25.5], [19.5, 25.5]]) { c.moveTo(x, y); c.lineTo(x + 6, y - 6); } c.stroke(); for (let i = 0; i < 26; i++) { c.fillStyle = i % 4 ? '#FFB860' : '#4A6CFF'; c.fillRect(5 + Math.floor(r() * 16), 15 + Math.floor(r() * 9), 1, 1); }
    const m = new THREE.MeshBasicMaterial({map: toTex(cv.c), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: new THREE.Color(1.3, 1.3, 1.3), fog: true}), at: THREE.Matrix4[] = [];
    for (let k = 0; k < 9; k++) for (let i = -7; i <= 7; i++) for (let j = -6; j <= 9; j++) { if (!i && j === 1 && !k) continue; at.push(new THREE.Matrix4().makeTranslation(i * 4.4 + (k % 2) * 2.2 + range(r, -0.5, 0.5), j * 4.4 - 1.8 + (k % 3) * 1.4 + range(r, -0.5, 0.5), -12 - k * 13)); }
    this.many = new THREE.InstancedMesh(new THREE.PlaneGeometry(2, 2), m, at.length); at.forEach((q, i) => { this.many.setMatrixAt(i, q); const e = new THREE.Vector3().setFromMatrixPosition(q); this.many.setColorAt(i, new THREE.Color().setScalar(Math.pow(0.8, (-12 - e.z) / 13))); }); this.many.frustumCulled = false; g.add(this.many);
    this.one = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.5), new THREE.MeshBasicMaterial({map: m.map, transparent: true, blending: THREE.AdditiveBlending, color: lin('#FF9A8A', 3), depthWrite: false})); this.one.position.set(0, 2.6, -11.9); g.add(this.one);
    this.tile.add(box(2.2, 0.35, 2.2, std({color: '#3A4060', roughness: 0.4}), 0, -0.175, 0), box(0.16, 0.012, 1.4, std({color: '#C8CCE0'}), 0, 0.008, 0)); const em = glow('#7FE9FF', 1.6); for (const q of [-1, 1]) this.tile.add(box(2.24, 0.03, 0.03, em, 0, 0, q * 1.1), box(0.03, 0.03, 2.24, em, q * 1.1, 0, 0)); g.add(this.tile);
    const bm = std({color: '#35507A', roughness: 0.9}), bd = std({color: '#24395A', roughness: 0.9}), bo = std({color: '#D9762A'}); // рюкзак Глеба
    this.pack.add(box(0.44, 0.5, 0.24, bm, 0, 0.27, 0), box(0.38, 0.12, 0.2, bd, 0, 0.56, 0), box(0.32, 0.22, 0.07, bd, 0, 0.17, 0.14), box(0.07, 0.07, 0.03, bo, 0, 0.42, 0.135), box(0.05, 0.42, 0.04, bd, -0.15, 0.3, -0.15), box(0.05, 0.42, 0.04, bd, 0.15, 0.3, -0.15)); this.pack.position.set(0.42, 0, 0.1); this.pack.rotation.set(-0.12, 0.35, 0.1); g.add(this.pack);
    this.cell.add(box(0.06, 0.12, 0.018, std({color: '#39405A', roughness: 0.4})), box(0.05, 0.1, 0.006, glow('#6FE4FF', 2.2), 0, 0, -0.012));
    const l = new THREE.PointLight(lin(P.signal), 30, 16, 1.2); l.position.set(0, 4, -4); const l2 = new THREE.PointLight(lin('#A8C8FF'), 12, 8, 1.2); l2.position.set(-1.4, 2.6, 2.4); this.tile.add(l, l2);
  }
  private mkGate() {
    const g = this.gate; g.position.x = GX;
    // площадка, на ней Вера; барьер в плоскости z=-1.1 из двух половин
    g.add(box(6, 0.3, 4, std({color: '#2A3050', roughness: 0.4, metalness: 0.2}), 0, -0.15, 0.9)); const em = glow('#7FE9FF', 1.4); g.add(box(6, 0.03, 0.03, em, 0, 0, 2.9), box(0.03, 0.03, 4, em, -3, 0, 0.9), box(0.03, 0.03, 4, em, 3, 0, 0.9));
    for (const sd of [-1, 1]) { const h = new THREE.Group(), m = gridMat(0.5, 0.8, [20, 30]); this.grids.push(m); this.gateM.push(m); const p = new THREE.Mesh(new THREE.PlaneGeometry(20, 30), m); p.position.set(sd * 10, 5, -1.1); p.frustumCulled = false; const eb = box(0.05, 30, 0.05, em, sd * 0.03, 5, -1.1); eb.name = 'edge'; h.add(p, eb); this.half.push(h); g.add(h); }
    // замки
    for (let i = 0; i < 3; i++) { const q = new THREE.Group(), bm = std({color: '#8FD8E8', metalness: 0.6, roughness: 0.3, emissive: lin(P.cyan, 0.35)}); const a = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.045, 6, 14, Math.PI), bm); a.position.y = 0.2; q.add(box(0.5, 0.42, 0.16, bm), a, box(0.05, 0.09, 0.05, bm, -0.17, 0.2, 0), box(0.05, 0.09, 0.05, bm, 0.17, 0.2, 0), box(0.09, 0.09, 0.18, glow('#04141E', 1), 0, 0.04, 0), box(0.04, 0.13, 0.18, glow('#04141E', 1), 0, -0.05, 0)); this.lockG.push(q); g.add(q); }
    this.core2.g.position.set(0, 3.0, 7.5); this.handL.position.set(0, 1.5, -0.7); g.add(this.core2.g, this.handL);
    // поток искр сквозь проём прямо в камеру
    const n = 9000, r = mulberry32(44), v = new Float32Array(n * 3); for (let i = 0; i < n * 3; i++) v[i] = r(); const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.BufferAttribute(v, 3));
    this.floodM = new THREE.ShaderMaterial({transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: {t: {value: 0}, k: {value: 0}, c0: {value: new THREE.Vector3(...hexLin(P.signal))}, c1: {value: new THREE.Vector3(...hexLin('#FFE3C8'))}},
      vertexShader: 'uniform float t,k; uniform vec3 c0,c1; varying vec3 vC; void main(){ float u=fract(position.x*7.3+t*(1.1+position.y)); float a=position.y*6.283+t*2.; float R=mix(2.8,.25+position.z*.6,smoothstep(0.,.62,u))+smoothstep(.62,1.,u)*2.6*position.z; vec3 p=vec3(cos(a)*R,sin(a)*R*1.2+mix(3.,1.7,u),mix(7.5,-9.,u)); float on=step(position.z*.7,k)*step(u,k*1.6); vC=mix(c0,c1,step(.82,fract(position.y*31.)))*1.6*on; vec4 m=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*m; gl_PointSize=1.+3./max(1.,-m.z); }', fragmentShader: 'varying vec3 vC; void main(){ if(vC.r<.01) discard; gl_FragColor=vec4(vC,1.); }'});
    this.flood = new THREE.Points(bg, this.floodM); this.flood.frustumCulled = false; g.add(this.flood);
    // дверь в лабораторию посреди пустоты
    const fr = std({color: '#8E98B4', metalness: 0.4}); this.vdoor.add(new THREE.Mesh(new THREE.PlaneGeometry(1.1, 2.3), glow('#FFF0D0', 1.5)).translateY(1.15), box(0.1, 2.4, 0.16, fr, -0.6, 1.2, 0), box(0.1, 2.4, 0.16, fr, 0.6, 1.2, 0), box(1.3, 0.1, 0.16, fr, 0, 2.38, 0)); const dl = new THREE.PointLight(lin('#FFE8C0'), 14, 7, 1.2); dl.position.set(0, 1.4, 0.8); this.vdoor.add(dl); this.vdoor.position.set(0.1, 0, -2.0); this.void.add(this.vdoor);
  }
  private drawPhone(copy: number, t: number) {
    const c = this.phoneT.ctx, w = (s: string, y: number, z: number, col: string) => { c.font = `${z}px ${FONT}`; c.fillStyle = col; c.fillText(s, 36, y); }; c.textAlign = 'center'; c.textBaseline = 'top';
    c.fillStyle = copy ? '#1A040A' : '#08202C'; c.fillRect(0, 0, 72, 128); const col = copy ? P.signal : P.cyan;
    if (copy > 1) { c.fillStyle = copy === 3 && Math.floor(t * 5) % 2 ? '#12405A' : '#08202C'; c.fillRect(0, 0, 72, 128); w('ЛАБО-', 8, 16, '#D8F8FF'); w('РАТОРИЯ', 23, 16, '#D8F8FF'); c.fillStyle = P.cyan; if (copy === 2) { for (let i = 0; i < 3; i++) if (Math.floor(t * 4) % 4 > i) c.fillRect(20 + i * 13, 54, 7, 7); w('ВЫЗОВ', 76, 16, P.cyan); } else { for (let i = 0; i < 13; i++) { const h = 3 + 22 * Math.abs(Math.sin(t * 9 + i * 1.3) * Math.sin(t * 5.3 + i * 0.6)); c.fillRect(8 + i * 4.4, 57 - h / 2, 3, h); } w('АВТО-', 72, 16, P.cyan); w('ОТВЕТ', 87, 16, P.cyan); } this.phoneX.needsUpdate = true; return; }
    w('99', 26, 48, copy ? '#FFE3C8' : '#D8F8FF'); w('ИЗ 100', 76, 16, col); if (copy) w('КОПИЯ', 8, 16, '#FF8A9A'); else { c.fillStyle = col; c.fillRect(26, 11, 18, 10); c.fillRect(44, 14, 2, 4); }
    c.strokeStyle = col; c.strokeRect(6.5, 102.5, 59, 11); c.fillStyle = col; c.fillRect(9, 105, 52, 7); if (Math.floor(t * 4) % 2) { c.fillStyle = '#FFFFFF'; c.fillRect(61, 105, 2, 7); } this.phoneX.needsUpdate = true;
  }
  update(st: HouseState) {
    const t = st.t, z = st.zone; this.hall.visible = z === 'hall'; this.stairs.visible = z === 'stairs'; this.street.visible = z === 'street'; this.box.visible = z === 'box'; this.clocks.visible = z === 'clocks'; this.void.visible = z === 'void'; this.gate.visible = z === 'gate'; this.vdoor.visible = (st.door ?? 0) > 0; this.vdoor.scale.set(Math.max(0.01, st.door ?? 0), 1, 1);
    if (z === 'gate') { const sp = st.split ?? 0, ch = st.charge ?? 0; this.half.forEach((h, i) => { h.position.x = (i ? 1 : -1) * sp; h.getObjectByName('edge')!.scale.x = sp > 0.02 ? 1.6 : 0.2; }); this.gateM.forEach((m) => (m.uniforms.k.value = 0.45 + 0.9 * ch)); this.handL.intensity = 3.5 * ch; this.core2.update({t, k: st.core ?? 0}); this.core2.g.visible = (st.core ?? 0) > 0; this.floodM.uniforms.t.value = st.floodT ?? t; this.core2.g.position.z = st.coreZ ?? 7.5; this.floodM.uniforms.k.value = st.flood ?? 0; this.flood.visible = (st.flood ?? 0) > 0;
      const L3 = st.locks ?? [0, 0, 1]; this.lockG.forEach((q, i) => { const k = L3[i], a = 1 - k, x = i === 2 ? 0 : i ? 0.62 : -0.62, y = i === 2 ? 2.15 : 2.7; q.visible = a < 1; q.position.set(x + a * (i ? 0.3 : -0.3), y - 5 * a * a, -1.0 + a * 0.6); q.rotation.set(a * 3, 0, (i === 2 ? 0 : i ? -0.1 : 0.1) + a * 2 + 0.03 * Math.sin(t * 3 + i)); }); }
    this.pocket.g.visible = !!st.pocket; if (st.pocket) this.pocket.draw(t); ERV.value.set(0, st.goneV ? -1 : 0, 0, st.goneV ? 0.35 - 2.5 * st.goneV : 99);
    { const u = this.core.m.uniforms, C = st.blue ? ['#0A6C8C', P.cyan, '#E8FCFF'] : ['#C00A2C', P.signal, '#FFE3C8']; C.forEach((h, i) => (u['c' + i].value as THREE.Vector3).set(...hexLin(h))); this.sparkM.visible = (st.spark ?? 0) > 0; this.sparkM.scale.setScalar(0.01 + (st.spark ?? 0)); this.sparkM.rotation.z = t; }
    if (st.erase) ER.er.value.set(...st.erase); else ER.er.value.set(0, 0, 0, 99);
    this.clockG.forEach((q, i) => (q.visible = st.clock === i)); this.phoneG.visible = st.phone !== undefined; if (st.phone !== undefined) this.drawPhone(st.phone, t);
    if (z === 'void') { this.core.update({t, k: st.core ?? 0}); this.core.g.visible = (st.core ?? 0) > 0; this.many.visible = (st.many ?? 0) > 0; (this.many.material as THREE.MeshBasicMaterial).color.setScalar(1.3 * (st.many ?? 0)); this.tile.visible = st.tile !== 0; this.one.visible = (st.zoom ?? 0) > 0; this.pack.visible = !!st.pack; }
    this.sleeve.color.copy(lin((st.phone ?? 0) > 1 ? '#A9B8CC' : '#D9762A'));
    if (st.goneHand !== undefined && !st.gone) ERG.value.set(-1, 0, 0, -VX - 0.42 + 0.72 - 0.62 * st.goneHand); else ERG.value.set(0, -1, 0, st.gone ? 0.35 - 2.5 * st.gone : 99);
    this.dust.visible = !!st.erase; if (st.erase) { const [ex, ey, ez, ew] = st.erase, m = new THREE.Matrix4(), bx = z === 'street' ? SX : z === 'stairs' ? ST : 0, sp = z === 'street' ? 14 : 5; for (let i = 0; i < 260; i++) { const r = mulberry32(i + 1), a = r(), b = r(), c = r(), u = (r() + t * (0.4 + 0.5 * a)) % 1, s = (z === 'street' ? 0.2 : 0.09) * (1 - u) * (0.5 + b), al = ew - 1 + u * 4 + c * 1.5; m.makeScale(s, s, s).setPosition(ex ? al * ex : bx + (b - 0.5) * sp, a * sp * 0.7 + u * 2.5, ez ? al * ez : c * 3.4); this.dust.setMatrixAt(i, m); } this.dust.instanceMatrix.needsUpdate = true; void ey; }
    (this.scene.fog as THREE.FogExp2).density = z === 'box' ? 0.0015 : z === 'void' ? 0.012 : z === 'hall' ? 0.012 : 0.022;
    Trap.pose(this.vera, st.vera, t); Trap.pose(this.gleb, st.gleb, t);
    const ox = z === 'gate' ? GX : z === 'void' ? VX : z === 'stairs' ? ST : z === 'street' ? SX : 0; this.vera.root.position.x += ox; this.gleb.root.position.x += ox; this.vera.root.updateMatrixWorld(true); this.gleb.root.updateMatrixWorld(true);
    this.cell.visible = !!st.cell && !!st.vera; if (this.cell.visible) { const w = new THREE.Vector3(); this.vera.wristR.getWorldPosition(w); const ry = st.vera!.ry; this.cell.position.set(w.x + Math.sin(ry) * 0.05, w.y + 0.07, w.z + Math.cos(ry) * 0.05); this.cell.rotation.set(-0.3, ry, 0); }
    const gA = st.gone ? st.gleb : st.goneV ? st.vera : undefined, gK = st.gone || st.goneV || 0; if (gA) { this.dust.visible = true; const m = new THREE.Matrix4(), y0 = 2.5 * gK - 0.3; for (let i = 0; i < 260; i++) { const r = mulberry32(i + 5), a = r(), b = r(), c = r(), u = (r() + t * (0.7 + 0.6 * a)) % 1, s = 0.024 * (1 - u) * (0.5 + b); m.makeScale(s, s, s).setPosition(ox + gA.x + (a - 0.5) * (0.55 + u * 1.2), Math.max(0.02, y0 - 0.5 * c + u * 1.5), gA.z + 0.08 - b * (0.35 + u)); this.dust.setMatrixAt(i, m); } this.dust.instanceMatrix.needsUpdate = true; }
    this.grids.forEach((m) => (m.uniforms.t.value = t));
    const [kx, kz, kk, kd] = st.key ?? [0, 0, 0], ds = kd ?? (z === 'hall' ? -1 : 1); this.keyL.intensity = 14 * kk; this.keyL.position.set(ox + kx - 0.6, 1.95, kz + 1.1 * ds); this.keyL.target.position.set(ox + kx, 1.4, kz); this.rimL.intensity = 9 * kk; this.rimL.position.set(ox + kx + 0.8, 2.1, kz - 0.7 * ds);
    if (z === 'street') {
      const dk = st.dark ?? 99, f = (q: number) => clamp((dk - q) / 1.5), c = new THREE.Color(); this.winD.forEach((w, i) => this.win.setColorAt(i, c.copy(w.c).multiplyScalar(0.02 + 0.98 * f(w.z)))); this.win.instanceColor!.needsUpdate = true;
      this.lampsS.forEach((l) => { const k = f(l.z); l.m.color.copy(lin('#FFD090', 0.05 + 4 * k)); if (l.l) l.l.intensity = 20 * k; });
      const v = st.vera ?? st.gleb; this.runL.intensity = 5; this.runL.position.set(SX + 1.2, 2.4, (v?.z ?? 0) - 1.4);
    } else this.runL.intensity = 0;
    if (z !== 'hall') return;
    const lp = st.lamp ?? 1; this.lampM.color.copy(lin('#FFE2B0', 0.05 + 3 * lp)); this.lampL.forEach((l) => (l.intensity = 7 * lp));
    const rg = st.ring ?? 0; if (rg > 0) this.dom.ring(t, 1, '#14030A', 0.42); else { const q = this.dom.cv.ctx; q.fillStyle = '#0C1A20'; q.fillRect(0, 0, 36, 44); q.fillStyle = '#2E8AA0'; for (let i = 0; i < 9; i++) q.fillRect(6 + (i % 3) * 9, 8 + Math.floor(i / 3) * 10, 6, 6); this.dom.tex.needsUpdate = true; } this.domL.intensity = 3 * rg;
    // стена: сначала слетает штукатурка, потом кирпичи проваливаются наружу
    const h = st.hole ?? -1, m4 = new THREE.Matrix4(), e = new THREE.Euler(), q4 = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1), ps = new THREE.Vector3(), cr = st.crack ?? 0;
    this.plaster.visible = cr <= 0 && h < 0;
    this.brickD.forEach((b, i) => {
      const dist = Math.hypot(b.x - HOLE_X, b.y - 1.45), a = b.stay ? 0 : Math.max(0, h - dist * 0.22 - b.r[0] * 0.08), first = cr > 0 && h < 0 && dist < 0.26; // после первого удара вмятина
      ps.set(b.x + (b.r[1] - 0.5) * a * 2, b.y + (b.r[2] - 0.2) * a - 4.9 * a * a, -0.09 - a * (2.5 + 3 * b.r[0]) - (first ? 0.07 + 0.05 * b.r[1] : 0)); e.set(a * 7 * (b.r[0] - 0.5) + (first ? (b.r[2] - 0.5) * 0.7 : 0), a * 5 * (b.r[1] - 0.5), a * 6 * (b.r[2] - 0.5)); m4.compose(ps, q4.setFromEuler(e), one); this.bricks.setMatrixAt(i, m4);
    });
    this.bricks.instanceMatrix.needsUpdate = true;
    this.blueL.intensity = 11 * easeIn(clamp((h - 0.02) / 0.35)) * (0.93 + 0.07 * Math.sin(t * 9));
    this.ext.visible = st.ext !== 'none';
    if (st.ext === 'vera' && st.vera) { const a = new THREE.Vector3(), b = new THREE.Vector3(); this.vera.wristL.getWorldPosition(a); this.vera.wristR.getWorldPosition(b); a.add(b).multiplyScalar(0.5); const ry = st.vera.ry; this.ext.position.set(a.x + Math.sin(ry) * 0.12, a.y + 0.02, a.z + Math.cos(ry) * 0.12); this.ext.rotation.set(Math.cos(ry) * 1.5, 0, 0); }
    else { this.ext.position.set(3.15, 1.2, 0.12); this.ext.rotation.set(0, 0, 0); }
  }
}
