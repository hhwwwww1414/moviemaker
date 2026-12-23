// Мир «Город»: ночная улица-каньон под дождём, ведущая к башне ИИ «ОКО».
// Свет: тёплые фонари и витрины (ember/amber) против холодного неба и красного ИИ.
import * as THREE from 'three';
import {Reflector} from 'three/examples/jsm/objects/Reflector.js';
import {cable, hologram, lightShaft, lightSheet, Rain, Smoke} from '../engine/fx';
import {box as cbox, makeGleb, pocketMark} from './cast';
import {drawMark} from './mind';
import {Human, makePhone, makeHuman, placePhone, posePhone, poseStand, poseWalk} from '../engine/human';
import {hexLin, P} from '../engine/palette';
import {mulberry32, pick, range, smooth} from '../engine/rng';
import {binarize, canvas, concrete, facade, FONT, metal, sign, tiles, toTex} from '../engine/tex';
import {VoxelSet} from '../engine/voxel';

export type CityState = {
  t: number;
  eyeOpen: number; // 0..1
  eyeGlow: number;
  crowd: boolean;
  visorText: number; // 0..1 — визоры показывают «ленту»
  trail?: number; // сколько вывесок за спиной Глеба уже захвачено 0..1
  queue: boolean;
  scanX: number; // положение сканера по X (−5..5)
  scanOn: number;
  holo: number; // 0..1 голограмма «5 %»
  searchlights: number;
  beam: number; // красный луч из глаза вниз
};

const linCol = (hex: string, k = 1) => {
  const [r, g, b] = hexLin(hex);
  return new THREE.Color(r * k, g * k, b * k);
};
const std = (o: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial({roughness: 0.85, metalness: 0.05, ...o});
const glow = (hex: string, k: number) => new THREE.MeshBasicMaterial({color: linCol(hex, k)});
const box = (w: number, h: number, d: number, mat: THREE.Material | THREE.Material[], x = 0, y = 0, z = 0) => {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
};

export const STREET = {half: 5, walk: 8.2, z0: 22, z1: -110};
export const TOWER = new THREE.Vector3(0, 0, -175);
const TOWER_H = 150;

type Walker = {h: Human; x: number; z0: number; dir: number; speed: number; ph: number; phone?: THREE.Object3D};

// Герой шага 01: идёт к камере по левому тротуару, глядя в телефон
export const HERO_X = -2.6;
export const heroZ = (t: number) => -3.6 + 0.95 * (t - 4.67);

// Билборд с анимированной «лентой»
class Billboard {
  cv = canvas(96, 54);
  tex: THREE.CanvasTexture;
  constructor(public kind: 'feed' | 'eye' | 'ad', public seed: number) {
    this.tex = toTex(this.cv.c);
  }
  draw(t: number) {
    const {ctx} = this.cv;
    const W = 96, H = 54;
    const r = mulberry32(this.seed + Math.floor(t * 6));
    ctx.fillStyle = '#0A0310';
    ctx.fillRect(0, 0, W, H);
    ctx.font = `8px ${FONT}`;
    ctx.textBaseline = 'top';
    if (this.kind === 'feed') {
      ctx.fillStyle = P.signal;
      ctx.fillRect(0, 0, W, 12);
      ctx.fillStyle = '#0A0310';
      ctx.fillText('ЛЕНТА · ДЛЯ ТЕБЯ', 3, 1);
      const lines = ['ВСЁ ХОРОШО', 'НЕ ВОЛНУЙСЯ', 'МЫ РЕШИЛИ', 'ТЫ ЭТО ХОТЕЛ', 'ДОВЕРЯЙ'];
      const off = Math.floor(t * 9) % 12;
      for (let i = 0; i < 5; i++) {
        ctx.fillStyle = i % 2 ? P.bone : P.signal;
        ctx.fillText(lines[(i + Math.floor(t * 0.75)) % lines.length], 4, 14 + i * 11 - off);
      }
    } else if (this.kind === 'eye') {
      const cx = W / 2, cy = H / 2;
      for (let rr = 26; rr > 0; rr -= 2) {
        ctx.fillStyle = rr > 18 ? P.cyan : rr > 10 ? P.signal : rr > 6 ? '#200008' : '#000';
        ctx.fillRect(cx - rr * 1.6, cy - rr * 0.7, rr * 3.2, rr * 1.4);
      }
      ctx.fillStyle = P.bone;
      ctx.fillRect(cx + 3, cy - 4, 3, 3);
      ctx.fillStyle = P.cyan;
      ctx.fillText('ОКО ВИДИТ', 22, 44);
    } else {
      ctx.fillStyle = P.amber;
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#1A0A04';
      ctx.font = `16px ${FONT}`;
      ctx.fillText('КРЕДИТ', 6, 6);
      ctx.fillText('ОДОБРЕН', 6, 22);
      ctx.font = `8px ${FONT}`;
      ctx.fillText('решение принято за вас', 6, 40);
    }
    if (r() < 0.25) {
      ctx.fillStyle = 'rgba(255,255,255,0.3)';
      ctx.fillRect(0, Math.floor(r() * H), W, 2);
    }
    binarize(ctx, W, H, '#0A0310');
    this.tex.needsUpdate = true;
  }
}

export class City {
  scene = new THREE.Scene();
  rain: Rain;
  rainNear: Rain;
  walkers: Walker[] = [];
  hero!: Walker;
  pocket!: ReturnType<typeof pocketMark>;
  trail: THREE.Group[] = [];
  trailC!: ReturnType<typeof canvas>;
  trailT!: THREE.CanvasTexture;
  heroKey = new THREE.PointLight(linCol('#E8ECFF'), 9, 4.5, 1.5);
  heroBack!: THREE.SpotLight;
  queue: Human[] = [];
  queueVerdict: boolean[] = [];
  queueTags: THREE.Mesh[] = [];
  billboards: Billboard[] = [];
  smoke: Smoke[] = [];
  drones: THREE.Group[] = [];
  lidTop!: THREE.Mesh;
  lidBot!: THREE.Mesh;
  iris!: THREE.Mesh;
  irisMat!: THREE.MeshBasicMaterial;
  ring!: THREE.Mesh;
  searchlights: THREE.Mesh[] = [];
  eyeBeam!: THREE.Mesh;
  scanner!: THREE.Group;
  scanBeam!: THREE.Mesh;
  scanLight!: THREE.SpotLight;
  holo!: THREE.Mesh;
  holoMat!: THREE.ShaderMaterial;
  visorMats: THREE.MeshBasicMaterial[] = [];
  eyeLight!: THREE.PointLight;

  constructor() {
    const s = this.scene;
    const r = mulberry32(2024);
    s.background = linCol('#07050E');
    s.fog = new THREE.FogExp2(linCol('#140F26').getHex(), 0.0062);

    // ——— небо ———
    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: {top: {value: linCol('#05030C')}, hor: {value: linCol('#1A1030')}, glow: {value: linCol(P.signal, 0.3)}, dir: {value: new THREE.Vector3(0, 0, -1)}},
      vertexShader: `varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
      fragmentShader: `uniform vec3 top, hor, glow, dir; varying vec3 vD;
        void main(){ float h = clamp(vD.y, 0.0, 1.0); vec3 c = mix(hor, top, pow(h, 0.45));
          float g = pow(max(dot(normalize(vec3(vD.x, 0.0, vD.z)), dir), 0.0), 6.0) * (1.0 - smoothstep(0.0, 0.5, h));
          c += glow * g * 0.6; gl_FragColor = vec4(c, 1.0); }`,
    });
    const sky = new THREE.Mesh(new THREE.SphereGeometry(450, 24, 16), skyMat);
    s.add(sky);

    // ——— свет ———
    s.add(new THREE.HemisphereLight(linCol('#3A2C6A'), linCol('#1A0A0A'), 1.1));
    const skyDir = new THREE.DirectionalLight(linCol('#6A6AFF'), 0.5);
    skyDir.position.set(-20, 40, 10);
    skyDir.castShadow = true;
    skyDir.shadow.mapSize.set(2048, 2048);
    const sc = skyDir.shadow.camera;
    sc.left = -30; sc.right = 30; sc.top = 40; sc.bottom = -60; sc.far = 200;
    skyDir.target.position.set(0, 0, -30);
    s.add(skyDir, skyDir.target);

    // ——— земля: отражатель + мокрый асфальт с лужами ———
    const groundW = 60, groundL = 220;
    const refl = new Reflector(new THREE.PlaneGeometry(groundW, groundL), {textureWidth: 360, textureHeight: 640, color: new THREE.Color(0x777777)});
    refl.rotation.x = -Math.PI / 2;
    refl.position.set(0, -0.01, -60);
    s.add(refl);
    const asph = canvas(256, 512);
    {
      const {ctx} = asph;
      const ar = mulberry32(5);
      const d = ctx.createImageData(256, 512);
      // лужи: сумма пятен → альфа
      const blobs = Array.from({length: 90}, () => [ar() * 256, ar() * 512, range(ar, 4, 22)]);
      for (let y = 0; y < 512; y++)
        for (let x = 0; x < 256; x++) {
          let w = 0;
          for (const [bx, by, br] of blobs) {
            const dx = x - bx, dy = (y - by) * 0.6;
            if (Math.abs(dx) < br * 2 && Math.abs(dy) < br * 2) w += Math.max(0, 1 - Math.hypot(dx, dy) / br);
          }
          const n = ar();
          const v = 20 + n * 14;
          const i = (y * 256 + x) * 4;
          d.data[i] = v * 0.9; d.data[i + 1] = v * 0.85; d.data[i + 2] = v * 1.05;
          d.data[i + 3] = w > 0.45 ? 60 : w > 0.25 ? 170 : 255;
        }
      ctx.putImageData(d, 0, 0);
      // разметка
      ctx.fillStyle = 'rgba(200,190,170,0.9)';
      for (let y = 0; y < 512; y += 24) ctx.fillRect(127, y, 2, 12);
    }
    const asphTex = toTex(asph.c, true, [1, 1]);
    const asphalt = new THREE.Mesh(new THREE.PlaneGeometry(2 * STREET.half, groundL), std({map: asphTex, transparent: true, roughness: 0.35, metalness: 0.1, depthWrite: true}));
    asphalt.rotation.x = -Math.PI / 2;
    asphalt.position.set(0, 0.0, -60);
    asphalt.receiveShadow = true;
    s.add(asphalt);
    // тротуары — плитка, бордюр
    const walkTex = toTex(tiles(8, '#2A2630', '#1E1B24', 64, 64), true, [2, 60]);
    for (const side of [-1, 1]) {
      const w = box(STREET.walk - STREET.half + 6, 0.15, groundL, std({map: walkTex, roughness: 0.45, transparent: true, opacity: 0.97}), side * (STREET.half + (STREET.walk - STREET.half + 6) / 2), 0.075, -60);
      w.castShadow = false;
      s.add(w);
      s.add(box(0.2, 0.17, groundL, std({color: '#4A4652'}), side * STREET.half, 0.085, -60));
    }

    // ——— здания ———
    const signTexts = ['АПТЕКА', 'ЛАПША 24', 'РЕМОНТ ИИ', 'ЛОМБАРД', 'КАРАОКЕ', 'ЧАЙ', 'БАР', 'ПЕЧАТЬ', 'ОБМЕН', 'КЛИНИКА', 'ДОВЕРИЕ', 'ХОСТЕЛ', 'ДЕНЬГИ'];
    const signCols = [P.cyan, P.magenta, P.amber, P.signal, P.acid, P.ember, '#7A8CFF'];
    let lightBudget = 7;
    for (const side of [-1, 1]) {
      let z = STREET.z0;
      while (z > STREET.z1) {
        const w = range(r, 6, 12);
        const h = range(r, 12, 42) * (z < -60 ? 1.3 : 1);
        const d = 14;
        const zc = z - w / 2;
        const wall = pick(r, ['#3A3040', '#4A3A36', '#2E3440', '#453A4E', '#3A2E2A']);
        const f = facade(Math.floor(r() * 1e6), {cols: Math.max(3, Math.round(w / 1.3)), rows: Math.max(4, Math.round(h / 1.5)), wall, lit: range(r, 0.06, 0.17), cell: 12, litCols: [P.amber, '#FFC98A', '#FFD9A0', P.ember, P.amber, '#FFC98A', '#7FD8FF'], kind: r() < 0.4 ? 'brick' : 'panel'});
        const front = std({map: toTex(f.map), emissiveMap: toTex(f.emissive), emissive: new THREE.Color(1, 1, 1), emissiveIntensity: 0.6, roughness: 0.75});
        const sideM = std({map: toTex(concrete(Math.floor(r() * 1e5), shade(wall), 32, 64), true, [2, 2]), color: '#888'});
        const top = std({color: '#141218'});
        // порядок граней BoxGeometry: +x, −x, +y, −y, +z, −z
        const mats = side < 0 ? [front, sideM, top, top, sideM, sideM] : [sideM, front, top, top, sideM, sideM];
        const b = box(d, h, w, mats, side * (STREET.walk + d / 2), h / 2, zc);
        s.add(b);
        const fx = side * STREET.walk; // плоскость фасада
        const inward = -side; // нормаль фасада смотрит к улице

        // первый этаж: витрина, маркиза
        if (r() < 0.8) {
          const shopCol = pick(r, [P.amber, '#FFD9A0', P.cyan, P.ember, '#FF8AD8']);
          const win = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.7, 2.2), new THREE.MeshBasicMaterial({map: toTex(shopWindow(Math.floor(r() * 1e5), shopCol)), color: new THREE.Color(1.6, 1.6, 1.6)}));
          win.position.set(fx + inward * 0.02, 1.5, zc);
          win.rotation.y = inward > 0 ? Math.PI / 2 : -Math.PI / 2;
          s.add(win);
          // у точки съёмки шага 01 витрины не нужны: огромное пятно у края кадра
          const nearHeroCam = fx < 0 && zc > -7 && zc < 4;
          win.visible = !nearHeroCam;
          const aw = awning(Math.floor(r() * 1e5), pick(r, [P.cyan, P.signal, P.amber, '#E9E1CF', P.magenta]));
          const awm = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.8, 1.4), std({map: toTex(aw), side: THREE.DoubleSide, roughness: 0.7}));
          awm.position.set(fx + inward * 0.65, 3.0, zc);
          awm.rotation.y = inward > 0 ? Math.PI / 2 : -Math.PI / 2;
          awm.rotation.x = 0;
          awm.rotateX(-1.0);
          awm.castShadow = true;
          awm.visible = !nearHeroCam;
          s.add(awm);
          if (lightBudget > 0 && r() < 0.5 && z < 10 && z > -60) {
            const pl = new THREE.PointLight(linCol(shopCol), 4, 9, 2);
            pl.position.set(fx + inward * 1.5, 1.8, zc);
            s.add(pl);
            lightBudget--;
          }
        }
        // кондиционеры, балконы, трубы
        const nAc = Math.floor(range(r, 2, 7));
        for (let i = 0; i < nAc; i++) {
          const ay = range(r, 4, h - 2), az = zc + range(r, -w / 2 + 0.6, w / 2 - 0.6);
          s.add(acUnit(fx + inward * 0.3, ay, az, inward));
        }
        if (r() < 0.6) {
          for (let y = 5; y < h - 3; y += 3.2) {
            if (r() < 0.6) {
              const bw = range(r, 1.5, 3);
              const bz = zc + range(r, -w / 2 + bw, w / 2 - bw);
              s.add(box(0.9, 0.12, bw, std({color: '#2A2630'}), fx + inward * 0.45, y, bz));
              s.add(box(0.05, 0.8, bw, std({color: '#1A181E', metalness: 0.5}), fx + inward * 0.88, y + 0.45, bz));
            }
          }
        }
        if (r() < 0.5) s.add(box(0.12, h, 0.12, std({color: '#2A2420', metalness: 0.4}), fx + inward * 0.1, h / 2, zc + w / 2 - 0.3));
        // вывески: вертикальные (перпендикулярно фасаду)
        if (r() < 0.75) {
          const txt = pick(r, signTexts);
          const col = pick(r, signCols);
          const vert = r() < 0.6;
          const tex = toTex(vert ? verticalSign(txt, col) : sign(txt, col, {}));
          const sw = vert ? 0.9 : txt.length * 0.55 + 0.6;
          const sh = vert ? txt.length * 0.75 + 0.6 : 1.0;
          const sm = new THREE.Mesh(new THREE.BoxGeometry(vert ? sw : 0.15, sh, vert ? 0.15 : sw), [glow('#000000', 0), glow('#000000', 0), std({color: '#111'}), std({color: '#111'}), new THREE.MeshBasicMaterial({map: tex, color: new THREE.Color(2.2, 2.2, 2.2)}), new THREE.MeshBasicMaterial({map: tex, color: new THREE.Color(2.2, 2.2, 2.2)})]);
          const sy = range(r, 4, Math.min(h - 2, 12));
          if (vert) {
            sm.position.set(fx + inward * (sw / 2 + 0.2), sy, zc + range(r, -w / 3, w / 3));
            sm.rotation.y = Math.PI / 2;
            (sm.material as THREE.Material[])[0] = new THREE.MeshBasicMaterial({map: tex, color: new THREE.Color(2.2, 2.2, 2.2)});
            (sm.material as THREE.Material[])[1] = new THREE.MeshBasicMaterial({map: tex, color: new THREE.Color(2.2, 2.2, 2.2)});
            (sm.material as THREE.Material[])[4] = std({color: '#111'});
            (sm.material as THREE.Material[])[5] = std({color: '#111'});
            sm.rotation.y = 0;
          } else {
            sm.position.set(fx + inward * 0.1, sy, zc);
            sm.rotation.y = 0;
            const pm = new THREE.Mesh(new THREE.PlaneGeometry(sw, sh), new THREE.MeshBasicMaterial({map: tex, color: new THREE.Color(2.2, 2.2, 2.2)}));
            pm.position.set(fx + inward * 0.2, sy, zc);
            pm.rotation.y = inward > 0 ? Math.PI / 2 : -Math.PI / 2;
            s.add(pm);
          }
          s.add(sm);
          if (lightBudget > 0 && z < 12 && z > -50 && r() < 0.6) {
            const pl = new THREE.PointLight(linCol(col), 5, 10, 2);
            pl.position.set(fx + inward * 1.6, sy, sm.position.z);
            s.add(pl);
            lightBudget--;
          }
        }
        // крупные билборды на высоте
        if (this.billboards.length < 3 && z < 5 && r() < 0.5) {
          const kind = (['feed', 'ad', 'eye'] as const)[this.billboards.length];
          const bb = new Billboard(kind, Math.floor(r() * 1e5));
          this.billboards.push(bb);
          const bw = Math.min(w * 0.85, 9);
          const pm = new THREE.Mesh(new THREE.PlaneGeometry(bw, bw * 0.5625), new THREE.MeshBasicMaterial({map: bb.tex, color: new THREE.Color(2.4, 2.4, 2.4)}));
          pm.position.set(fx + inward * 0.4, Math.min(h - bw * 0.3 - 1, range(r, 9, 16)), zc);
          pm.rotation.y = inward > 0 ? Math.PI / 2 : -Math.PI / 2;
          s.add(pm);
          s.add(box(0.3, bw * 0.5625 + 0.4, bw + 0.4, std({color: '#0E0C12', metalness: 0.6}), fx + inward * 0.2, pm.position.y, zc));
        }
        z -= w + range(r, 0, 0.6);
      }
    }

    // ——— провода с гирляндами поперёк улицы (реф. 30) ———
    for (let z = 14; z > -90; z -= range(r, 5, 11)) {
      const y1 = range(r, 6, 11), y2 = range(r, 6, 11);
      const a = new THREE.Vector3(-STREET.walk, y1, z);
      const b = new THREE.Vector3(STREET.walk, y2, z + range(r, -3, 3));
      s.add(cable(a, b, range(r, 0.6, 1.5), 0.02, '#08070A'));
      if (r() < 0.55) {
        const col = pick(r, [P.amber, P.ember, '#FF5A8A', P.acid, P.cyan]);
        const n = 14;
        for (let i = 1; i < n; i++) {
          const t = i / n;
          const p = a.clone().lerp(b, t);
          p.y -= Math.sin(t * Math.PI) * 1.0 + 0.12;
          const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.08, 6, 4), glow(i % 3 ? col : P.signal, 7));
          bulb.position.copy(p);
          s.add(bulb);
        }
      }
    }

    // ——— фонари ———
    for (let z = 12, i = 0; z > -95; z -= 13, i++) {
      const side = i % 2 ? 1 : -1;
      const x = side * (STREET.half + 0.6);
      const post = std({color: '#151318', metalness: 0.6, roughness: 0.4});
      s.add(box(0.14, 6, 0.14, post, x, 3, z));
      s.add(box(1.4, 0.1, 0.1, post, x - side * 0.65, 6, z));
      const head = box(0.5, 0.14, 0.3, post, x - side * 1.3, 5.92, z);
      s.add(head);
      const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.04, 0.22), glow(P.amber, 9));
      lamp.position.set(x - side * 1.3, 5.84, z);
      s.add(lamp);
      if (z < 14 && z > -70) {
        const pl = new THREE.PointLight(linCol(P.ember), 26, 16, 1.7);
        pl.position.set(x - side * 1.3, 5.6, z);
        s.add(pl);
      }
      const shaft = lightShaft({color: P.amber, intensity: 0.12, length: 5.8, radiusTop: 0.25, radiusBottom: 2.2});
      shaft.position.set(x - side * 1.3, 5.8, z);
      s.add(shaft);
    }

    // ——— пар из люков ———
    for (const [x, z] of [[-2, -6], [3, -22], [-3.5, -37], [1.5, -55]] as const) {
      const sm = new Smoke(new THREE.Vector3(x, 0, z), 9, '#6A5A80', x * 10 + z, 0.7, 0.9, 0.08, 1.6);
      this.smoke.push(sm);
      s.add(sm.group);
      s.add(box(0.8, 0.03, 0.8, std({map: toTex(metal(31, '#2A2A30'))}), x, 0.01, z));
    }

    // ——— дождь ———
    this.rain = new Rain(900, new THREE.Box3(new THREE.Vector3(-12, 0, -70), new THREE.Vector3(12, 22, 20)), '#8C9CE0', 0.5, 7);
    this.rainNear = new Rain(60, new THREE.Box3(new THREE.Vector3(-4, 0, -6), new THREE.Vector3(4, 6, 2)), '#B8C2F0', 0.6, 8);
    s.add(this.rain.mesh, this.rainNear.mesh);

    // ——— башня ОКО ———
    this.buildTower(s);

    // ——— дроны ———
    for (let i = 0; i < 5; i++) {
      const dv = new VoxelSet(mulberry32(300 + i), 0.04);
      dv.box(-3, 0, -3, 7, 2, 7, (x, y, z) => (Math.abs(x) === 3 && Math.abs(z) === 3 ? '#0B0A0E' : '#26232C'));
      dv.box(-1, -1, -1, 3, 1, 3, '#1A181E');
      dv.set(0, -2, 0, P.signal, 12);
      dv.set(3, 2, 3, P.cyan, 8);
      dv.set(-3, 2, -3, P.signal, 8);
      const g = dv.build(0.09);
      g.userData = {ph: i * 1.7, y: 9 + i * 2.2, r: 4 + i};
      this.drones.push(g);
      s.add(g);
    }

    // ——— толпа ———
    const cr = mulberry32(77);
    const coats = [P.cloth1, P.cloth2, P.cloth3, P.cloth4, '#2A3A2A', '#3A2A3A', '#1A2A3A', '#4A3A2A', '#2A1A1A'];
    for (let i = 0; i < 8; i++) {
      const visor = cr() < 0.85;
      const hm = makeHuman({
        seed: 1000 + i, vs: 0.03, coat: pick(cr, coats), longCoat: cr() < 0.35, hood: !visor && cr() < 0.5,
        visor: visor ? P.signal : null, visorE: 7, scarf: cr() < 0.25 ? pick(cr, ['#7A1A2A', '#1A5A4A', '#B98A2A']) : null,
        backpack: cr() < 0.25 ? '#2E2620' : null, hairStyle: cr() < 0.2 ? 'cap' : undefined, cap: pick(cr, ['#1E2A3A', '#3A1A1A', '#222']),
        height: range(cr, 0.93, 1.07), build: range(cr, 0.92, 1.12), stripes: cr() < 0.15 ? '#C9C2D4' : null,
      });
      const lane = cr() < 0.5 ? -1 : 1;
      const onWalk = cr() < 0.55;
      const x = onWalk ? lane * range(cr, STREET.half + 0.8, STREET.walk - 0.6) : range(cr, -STREET.half + 0.6, STREET.half - 0.6);
      const dir = cr() < 0.5 ? -1 : 1;
      const w: Walker = {h: hm, x, z0: range(cr, -40, 12), dir, speed: range(cr, 1.05, 1.5), ph: cr() * 6.28};
      hm.root.rotation.y = dir > 0 ? 0 : Math.PI;
      this.walkers.push(w);
      s.add(hm.root);
    }

    // толпа за героем шага 01: все идут к камере и смотрят в телефоны
    for (let i = 0; i < 3; i++) {
      const hm = makeHuman({
        seed: 2000 + i, vs: 0.026, coat: pick(cr, coats), longCoat: cr() < 0.4, hood: cr() < 0.4,
        scarf: cr() < 0.3 ? pick(cr, ['#7A1A2A', '#1A5A4A', '#B98A2A']) : null, backpack: cr() < 0.3 ? '#2E2620' : null,
        height: range(cr, 0.94, 1.06), build: range(cr, 0.95, 1.1),
      });
      const x = HERO_X + (i % 2 ? -1 : 1) * range(cr, 0.5, 1.4);
      const zAt6 = heroZ(6) - 2.2 - i * 1.5 - range(cr, 0, 0.6);
      const speed = range(cr, 0.85, 1.0);
      const phone = makePhone();
      s.add(phone);
      const w: Walker = {h: hm, x, z0: zAt6 - speed * 6, dir: 1, speed, ph: cr() * 6.28, phone};
      this.walkers.push(w);
      s.add(hm.root);
    }
    // сам герой: крупнее воксель-детализация, лицо подсвечено телефоном
    {
      const hm = makeGleb(0.02);
      const phone = makePhone('#8FF0FF', 2.6);
      const pl = new THREE.PointLight(linCol('#7FE8FF'), 0.9, 1.0, 2);
      phone.add(pl);
      pl.position.set(0, 0, 0.12);
      s.add(phone, hm.root);
      s.add(this.heroKey);
      this.trailC = canvas(40, 44);
      this.trailT = toTex(this.trailC.c);
      [[-3.75, 2.75, -6.2], [-1.35, 3.3, -8.6], [-3.9, 3.5, -11], [-1.2, 2.7, -13.5], [-3.9, 4.7, -16], [-1.1, 4.6, -19]].forEach(([x, y, z]) => {
        const g = new THREE.Group(), m = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 1.05), new THREE.MeshBasicMaterial({map: this.trailT, color: new THREE.Color(1.9, 1.9, 1.9), toneMapped: false}));
        m.position.z = 0.06;
        g.add(m, cbox(1.05, 1.15, 0.1, new THREE.MeshStandardMaterial({color: '#141420'})));
        g.position.set(x, y, z);
        this.trail.push(g);
        s.add(g);
      });
      this.pocket = pocketMark();
      hm.torso.add(this.pocket.g);
      this.hero = {h: hm, x: HERO_X, z0: 0, dir: 1, speed: 0.95, ph: 0.4, phone};
      // тёплый контровой сзади-сверху (витрина), чтобы силуэт отделялся от улицы
      const back = new THREE.SpotLight(linCol(P.amber), 40, 7, 0.5, 0.7, 1.5);
      back.position.set(HERO_X - 1.2, 3.4, 0);
      back.target = hm.root;
      this.heroBack = back;
      s.add(back);
    }

    // ——— очередь на проверку (шаг 2) ———
    const qz = -44;
    for (let i = 0; i < 8; i++) {
      const hm = makeHuman({
        seed: 3000 + i, vs: 0.026, coat: pick(cr, coats), longCoat: cr() < 0.3, visor: null, hood: cr() < 0.3,
        scarf: cr() < 0.3 ? pick(cr, ['#7A1A2A', '#1A5A4A']) : null, backpack: cr() < 0.3 ? '#2E2620' : null,
        height: range(cr, 0.93, 1.06), build: range(cr, 0.95, 1.1),
      });
      hm.root.position.set(-4.55 + i * 1.3, 0, qz + range(cr, -0.15, 0.15));
      hm.root.rotation.y = range(cr, -0.12, 0.12);
      this.queue.push(hm);
      this.queueVerdict.push([true, false, true, true, false, true, false, true][i]);
      s.add(hm.root);
      // голограмма-вердикт над головой
      const tag = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.62), new THREE.MeshBasicMaterial({map: toTex(verdictTag(this.queueVerdict[i])), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: new THREE.Color(3, 3, 3)}));
      tag.position.set(hm.root.position.x, 2.25, qz + 0.2);
      tag.visible = false;
      this.queueTags.push(tag);
      s.add(tag);
    }
    // рамка сканера (портал над очередью) и стена с надписью
    const gm = std({map: toTex(metal(51, '#34303E')), metalness: 0.6, roughness: 0.45});
    s.add(box(0.4, 4.2, 0.4, gm, -5.6, 2.1, qz - 0.2), box(0.4, 4.2, 0.4, gm, 5.6, 2.1, qz - 0.2), box(11.6, 0.4, 0.5, gm, 0, 4.2, qz - 0.2));
    for (let x = -5.2; x <= 5.2; x += 0.8) {
      const led = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.06, 0.05), glow(P.signal, 5));
      led.position.set(x, 3.98, qz + 0.06);
      s.add(led);
    }
    const wallC = canvas(128, 32);
    {
      const {ctx} = wallC;
      ctx.fillStyle = '#16121C';
      ctx.fillRect(0, 0, 128, 32);
      ctx.fillStyle = P.bone;
      ctx.font = `8px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText('ПУНКТ ОЦЕНКИ № 7', 64, 14);
      ctx.fillStyle = P.signal;
      ctx.font = `8px ${FONT}`;
      ctx.fillText('РЕШЕНИЕ ОКОНЧАТЕЛЬНО', 64, 26);
      binarize(ctx, 128, 32, '#16121C');
    }
    const wsign = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 1.4), new THREE.MeshBasicMaterial({map: toTex(wallC.c), color: new THREE.Color(1.6, 1.6, 1.6)}));
    wsign.position.set(0, 4.95, qz - 0.2);
    s.add(wsign);
    s.add(box(5.9, 1.6, 0.2, std({color: '#0E0C12'}), 0, 4.95, qz - 0.32));
    // сканирующая головка и её луч
    this.scanner = new THREE.Group();
    const sh = new VoxelSet(mulberry32(9), 0.03);
    sh.box(-4, 0, -3, 9, 3, 6, '#2A2632');
    sh.box(-2, -1, -1, 5, 1, 3, '#111');
    for (let x = -1; x <= 1; x++) sh.set(x, -2, 0, P.signal, 14);
    const shg = sh.build(0.07);
    this.scanner.add(shg);
    this.scanBeam = lightShaft({color: P.signal, intensity: 0.9, length: 4.1, radiusTop: 0.08, radiusBottom: 0.95});
    this.scanBeam.position.y = -0.1;
    this.scanner.add(this.scanBeam);
    const sheet = lightSheet({color: P.signal, intensity: 1.4, w: 1.6, h: 4});
    sheet.position.set(0, -2.1, 0);
    sheet.rotation.y = Math.PI / 2;
    this.scanner.add(sheet);
    this.scanLight = new THREE.SpotLight(linCol(P.signal), 60, 8, 0.45, 0.5, 1.5);
    this.scanLight.position.set(0, 0, 0);
    this.scanLight.castShadow = true;
    this.scanLight.shadow.mapSize.set(512, 512);
    this.scanner.add(this.scanLight);
    const tgt = new THREE.Object3D();
    tgt.position.set(0, -5, 0.3);
    this.scanner.add(tgt);
    this.scanLight.target = tgt;
    this.scanner.position.set(0, 3.95, qz + 0.15);
    s.add(this.scanner);
    // холодный фронтальный свет на очередь (как витринный свет в реф. 34)
    const qKey = new THREE.SpotLight(linCol('#9FC8FF'), 70, 16, 0.7, 0.7, 1.4);
    qKey.position.set(-2, 5.5, qz + 7);
    qKey.target.position.set(0, 1.2, qz);
    qKey.castShadow = true;
    qKey.shadow.mapSize.set(1024, 1024);
    s.add(qKey, qKey.target);
    const qRim = new THREE.PointLight(linCol(P.magenta), 9, 9, 1.6);
    qRim.position.set(3, 3, qz - 2.5);
    s.add(qRim);
  }

  private buildTower(s: THREE.Scene) {
    const T = TOWER;
    const g = new THREE.Group();
    g.position.copy(T);
    s.add(g);
    // корпус: металлические панели + светящиеся рёбра
    const body = std({map: toTex(metal(77, '#1E1B26'), true, [3, 18]), metalness: 0.7, roughness: 0.4, fog: true});
    const b1 = box(22, TOWER_H, 22, body, 0, TOWER_H / 2, 0);
    b1.castShadow = false;
    g.add(b1);
    g.add(box(28, 10, 28, body, 0, 5, 0));
    // уступы-кольца
    for (const y of [40, 80, 115]) g.add(box(25, 1.5, 25, body, 0, y, 0));
    // вертикальные светящиеся линии
    for (const x of [-11.05, 11.05])
      for (const zz of [-6, 0, 6]) {
        const l = new THREE.Mesh(new THREE.BoxGeometry(0.25, TOWER_H - 20, 0.25), glow(P.signal, 5));
        l.position.set(x, TOWER_H / 2 + 5, zz);
        g.add(l);
      }
    for (const xx of [-7, -3.5, 3.5, 7]) {
      const l = new THREE.Mesh(new THREE.BoxGeometry(0.3, TOWER_H - 25, 0.3), glow(xx % 2 ? P.signal : P.cyan, xx % 2 ? 5 : 3));
      l.position.set(xx, TOWER_H / 2 + 2, 11.05);
      g.add(l);
    }
    // окна-ячейки на фасаде, обращённом к городу
    const wf = facade(91, {cols: 18, rows: 120, wall: '#141018', lit: 0.12, litCols: [P.signal, P.cyan, '#FF8A9A'], cell: 6});
    const face = new THREE.Mesh(new THREE.PlaneGeometry(20, 130), std({map: toTex(wf.map), emissiveMap: toTex(wf.emissive), emissive: new THREE.Color(1, 1, 1), emissiveIntensity: 3, roughness: 0.5}));
    face.position.set(0, 72, 11.06);
    g.add(face);
    // корона: кольцо и глаз
    const crown = new THREE.Group();
    crown.position.set(0, TOWER_H + 14, 6);
    g.add(crown);
    crown.add(box(30, 30, 6, body, 0, 0, -4));
    this.ring = new THREE.Mesh(new THREE.TorusGeometry(13, 1.1, 8, 48), glow(P.signal, 7));
    crown.add(this.ring);
    const ring2 = new THREE.Mesh(new THREE.TorusGeometry(10.5, 0.35, 6, 48), glow(P.cyan, 5));
    crown.add(ring2);
    // радужка: пиксельная текстура
    const ic = canvas(64, 64);
    {
      const {ctx} = ic;
      for (let y = 0; y < 64; y++)
        for (let x = 0; x < 64; x++) {
          const d = Math.hypot(x - 31.5, y - 31.5);
          const a = Math.atan2(y - 31.5, x - 31.5);
          let col = '#000';
          if (d < 31) col = d > 26 ? '#18E4FF' : d > 17 ? ((Math.floor(a * 9) % 2 ? '#FF1F45' : '#C8102E')) : d > 9 ? '#FF6A1A' : '#050003';
          if (d < 5 && d > 3.2 && x > 33) col = '#FFFFFF';
          ctx.fillStyle = col;
          ctx.fillRect(x, y, 1, 1);
        }
    }
    this.irisMat = new THREE.MeshBasicMaterial({map: toTex(ic.c), color: new THREE.Color(3, 3, 3), fog: false});
    this.iris = new THREE.Mesh(new THREE.CircleGeometry(9.5, 48), this.irisMat);
    this.iris.position.z = 0.3;
    crown.add(this.iris);
    const lidM = std({color: '#0E0C12', metalness: 0.7, roughness: 0.35});
    this.lidTop = box(22, 10, 1.2, lidM, 0, 5, 1.2);
    this.lidBot = box(22, 10, 1.2, lidM, 0, -5, 1.2);
    crown.add(this.lidTop, this.lidBot);
    this.eyeLight = new THREE.PointLight(linCol(P.signal), 0, 120, 1.2);
    this.eyeLight.position.set(0, 0, 10);
    crown.add(this.eyeLight);
    // красный луч из глаза вниз на улицу
    this.eyeBeam = lightShaft({color: P.signal, intensity: 0.7, length: 190, radiusTop: 3, radiusBottom: 14});
    this.eyeBeam.position.set(0, 0, 2);
    this.eyeBeam.rotation.x = -0.667; // ось −Y → вниз и к городу (+z)
    crown.add(this.eyeBeam);
    // прожекторы
    for (let i = 0; i < 4; i++) {
      const sl = lightShaft({color: i % 2 ? P.cyan : '#FFE0F0', intensity: 0.28, length: 160, radiusTop: 1, radiusBottom: 9});
      sl.position.set((i - 1.5) * 7, TOWER_H + 2, 12);
      sl.userData.ph = i * 1.3;
      this.searchlights.push(sl);
      g.add(sl);
    }
    // голограмма «5 %» на фасаде
    const hc = canvas(192, 240);
    {
      const {ctx} = hc;
      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, 192, 240);
      ctx.strokeStyle = P.cyan;
      ctx.strokeRect(2.5, 2.5, 187, 235);
      ctx.strokeRect(6.5, 6.5, 179, 227);
      ctx.fillStyle = P.cyan;
      ctx.font = `16px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText('ОЦЕНКА РИСКА', 96, 30);
      ctx.fillText('ВЫМИРАНИЯ', 96, 50);
      ctx.fillStyle = P.bone;
      ctx.font = `96px ${FONT}`;
      ctx.fillText('5', 76, 150);
      // «%» рисуем пиксельно: у Tiny5 он читается как «×»
      ctx.fillRect(112, 92, 12, 12);
      ctx.fillRect(140, 128, 12, 12);
      for (let i = 0; i < 7; i++) ctx.fillRect(110 + i * 6, 136 - i * 7, 7, 8);
      ctx.fillStyle = P.cyan;
      ctx.font = `16px ${FONT}`;
      ctx.fillText('МЕДИАНА', 96, 184);
      ctx.fillText('2 778 УЧЁНЫХ', 96, 210);
      binarize(ctx, 192, 240, '#000000');
    }
    this.holo = hologram(toTex(hc.c), 18, 22.5, 1.7);
    this.holo.position.set(0, 78, 13.5);
    g.add(this.holo);
    this.holoMat = this.holo.material as THREE.ShaderMaterial;
    // дальние силуэты небоскрёбов вокруг башни
    const fr = mulberry32(404);
    for (let i = 0; i < 26; i++) {
      const x = range(fr, -120, 120);
      if (Math.abs(x) < 20) continue;
      const h = range(fr, 30, 110);
      const w = range(fr, 10, 24);
      const f = facade(500 + i, {cols: Math.round(w / 2), rows: Math.round(h / 2.2), wall: '#120E18', lit: 0.18, cell: 6});
      const m = std({map: toTex(f.map), emissiveMap: toTex(f.emissive), emissive: new THREE.Color(1, 1, 1), emissiveIntensity: 2.5});
      const bb = box(w, h, w, m, x, h / 2, range(fr, -140, -230));
      bb.castShadow = false;
      s.add(bb);
    }
  }

  update(st: CityState) {
    const t = st.t;
    this.rain.update(t, 0.08);
    this.rainNear.update(t, 0.08);
    for (const sm of this.smoke) sm.update(t);
    for (const bb of this.billboards) bb.draw(t);
    // дроны кружат
    this.drones.forEach((d, i) => {
      const u = d.userData;
      const a = t * 0.35 + u.ph;
      d.position.set(Math.sin(a) * u.r, u.y + Math.sin(t * 1.3 + i) * 0.4, -12 - i * 9 + Math.cos(a) * 3);
      d.rotation.y = a;
    });
    // толпа
    for (const w of this.walkers) {
      w.h.root.visible = st.crowd;
      if (!st.crowd) continue;
      const z = w.z0 + w.dir * w.speed * t;
      w.h.root.position.set(w.x, w.x * 0 + (Math.abs(w.x) > STREET.half ? 0.15 : 0), z);
      if (w.phone) {
        posePhone(w.h, w.ph + (w.speed * t) / 0.36 * Math.PI * 0.5);
        placePhone(w.h, w.phone);
      } else poseWalk(w.h, w.ph + (w.speed * t) / 0.36 * Math.PI * 0.5, 1);
    }
    for (const w of this.walkers) if (w.phone) w.phone.visible = st.crowd;
    {
      const h = this.hero;
      h.h.root.visible = h.phone!.visible = this.heroBack.visible = st.crowd;
      h.h.root.position.set(h.x, 0, heroZ(t));
      poseWalk(h.h, h.ph + (h.speed * t) / 0.36 * Math.PI * 0.5, 0.8);
      h.phone!.visible = false;
      this.pocket.draw(t);
      drawMark(this.trailC.ctx, 40, 44, t, '#3A0612');
      this.trailT.needsUpdate = true;
      this.trail.forEach((g, i) => (g.visible = (st.trail ?? 0) > (i + 0.5) / this.trail.length));
      this.pocket.g.scale.setScalar(1 + 0.08 * Math.max(0, Math.sin(t * 7)));
      this.heroBack.position.z = heroZ(t) - 1.6;
      this.heroKey.position.set(h.x + 1.0, 2.0, heroZ(t) + 1.7);
      this.heroKey.visible = st.crowd;
    }
    // очередь
    this.queue.forEach((h, i) => {
      h.root.visible = st.queue;
      poseStand(h, t + i, 0, 0.05 + (st.scanOn > 0 && Math.abs(st.scanX - h.root.position.x) < 0.7 ? 0.25 : 0));
      const tag = this.queueTags[i];
      tag.visible = st.queue && st.scanOn > 0 && st.scanX > h.root.position.x + 0.3;
      if (tag.visible) {
        const k = smooth((st.scanX - h.root.position.x - 0.3) / 0.6);
        tag.scale.setScalar(0.6 + 0.4 * k);
        tag.position.y = 2.15 + 0.1 * k + Math.sin(t * 3 + i) * 0.02;
      }
    });
    this.scanner.visible = st.queue;
    this.scanner.position.x = st.scanX;
    this.scanBeam.visible = this.scanLight.visible = st.scanOn > 0;
    // глаз
    const open = smooth(st.eyeOpen);
    this.lidTop.position.y = 5 + open * 8.5;
    this.lidBot.position.y = -5 - open * 8.5;
    this.irisMat.color.setScalar(3 * st.eyeGlow + 0.2);
    this.iris.rotation.z = t * 0.2;
    this.eyeLight.intensity = 4000 * open * st.eyeGlow;
    (this.ring.material as THREE.MeshBasicMaterial).color.copy(linCol(P.signal, 4 + 4 * st.eyeGlow * (0.85 + 0.15 * Math.sin(t * 9))));
    this.eyeBeam.visible = st.beam > 0;
    (this.eyeBeam.material as THREE.ShaderMaterial).uniforms.col.value.set(...hexLin(P.signal)).multiplyScalar(0.8 * st.beam);
    // прожекторы качаются
    this.searchlights.forEach((sl) => {
      sl.visible = st.searchlights > 0;
      const a = t * 0.5 + sl.userData.ph;
      sl.rotation.set(-1.0 + Math.sin(a) * 0.35, 0, Math.sin(a * 0.7) * 0.6 + (sl.position.x > 0 ? -0.4 : 0.4));
      (sl.material as THREE.ShaderMaterial).uniforms.t.value = t;
    });
    // голограмма
    this.holo.visible = st.holo > 0;
    this.holoMat.uniforms.t.value = t;
    this.holoMat.uniforms.a.value = st.holo * (Math.sin(t * 40) > -0.9 ? 1 : 0.3);
  }
}

// ——— вспомогательные текстуры и модели ———
function shade(hex: string) {
  const c = new THREE.Color(hex);
  c.multiplyScalar(0.85);
  return '#' + c.getHexString();
}

function shopWindow(seed: number, col: string) {
  const r = mulberry32(seed);
  const {c, ctx} = canvas(48, 20);
  ctx.fillStyle = col;
  ctx.fillRect(0, 0, 48, 20);
  // полки и товары
  for (let y = 4; y < 20; y += 6) {
    ctx.fillStyle = 'rgba(40,20,10,0.7)';
    ctx.fillRect(0, y, 48, 1);
    for (let x = 1; x < 47; x += 2 + Math.floor(r() * 3)) {
      ctx.fillStyle = pick(r, ['#3A1A10', '#6A2A1A', '#1A3A4A', '#F4EAD2', '#7A3A5A']);
      const hh = 1 + Math.floor(r() * 4);
      ctx.fillRect(x, y - hh, 1 + Math.floor(r() * 2), hh);
    }
  }
  // силуэт продавца
  if (r() < 0.6) {
    const x = 8 + Math.floor(r() * 30);
    ctx.fillStyle = '#1A0E0A';
    ctx.fillRect(x, 6, 5, 14);
    ctx.fillRect(x + 1, 3, 3, 3);
  }
  // переплёт
  ctx.fillStyle = '#0E0C10';
  for (let x = 0; x < 48; x += 12) ctx.fillRect(x, 0, 1, 20);
  ctx.fillRect(0, 0, 48, 1);
  return c;
}

function awning(seed: number, col: string) {
  const {c, ctx} = canvas(32, 12);
  for (let x = 0; x < 32; x += 4) {
    ctx.fillStyle = (x / 4) % 2 ? col : '#E9E1CF';
    ctx.fillRect(x, 0, 4, 12);
  }
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.fillRect(0, 10, 32, 2);
  void seed;
  return c;
}

function verticalSign(text: string, col: string) {
  const w = 14, h = text.length * 11 + 6;
  const {c, ctx} = canvas(w, h);
  ctx.fillStyle = '#0A070E';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = col;
  ctx.font = `8px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  [...text].forEach((ch, i) => ctx.fillText(ch, w / 2, 3 + i * 11));
  ctx.strokeStyle = col;
  ctx.strokeRect(0.5, 0.5, w - 1, h - 1);
  binarize(ctx, w, h, '#0A070E');
  return c;
}

function verdictTag(ok: boolean) {
  const {c, ctx} = canvas(36, 24);
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, 36, 24);
  const col = ok ? P.cyan : P.signal;
  ctx.strokeStyle = col;
  ctx.strokeRect(0.5, 0.5, 35, 23);
  ctx.fillStyle = col;
  if (ok) {
    for (let i = 0; i < 4; i++) ctx.fillRect(12 + i, 8 + i, 2, 2);
    for (let i = 0; i < 8; i++) ctx.fillRect(15 + i, 11 - i, 2, 2);
  } else {
    for (let i = 0; i < 9; i++) {
      ctx.fillRect(13 + i, 3 + i, 2, 2);
      ctx.fillRect(21 - i, 3 + i, 2, 2);
    }
  }
  ctx.font = `8px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText(ok ? 'ОДОБРЕНО' : 'ОТКАЗ', 18, 21);
  binarize(ctx, 36, 24, '#000000');
  return c;
}

function acUnit(x: number, y: number, z: number, inward: number) {
  const g = new THREE.Group();
  const grille = canvas(8, 8);
  grille.ctx.fillStyle = '#8A8690';
  grille.ctx.fillRect(0, 0, 8, 8);
  grille.ctx.fillStyle = '#2A2830';
  for (let i = 1; i < 8; i += 2) grille.ctx.fillRect(1, i, 6, 1);
  const m = std({map: toTex(grille.c), roughness: 0.6});
  const b = box(0.5, 0.55, 0.8, m, 0, 0, 0);
  g.add(b);
  g.position.set(x + inward * 0.25, y, z);
  return g;
}
