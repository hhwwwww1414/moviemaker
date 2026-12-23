// Мир «Комната»: тёмная квартира-бункер, ЭЛТ-мониторы, человек в капюшоне.
// Свет: красный от мониторов (ключ), холодная луна из окна (контр), тёплая лампа (заполнение).
import * as THREE from 'three';
import {cable, lightShaft, Motes, Rain, Smoke} from '../engine/fx';
import {hexLin, P} from '../engine/palette';
import {mulberry32, range} from '../engine/rng';
import {binarize, brick, canvas, concrete, facade, FONT, metal, planks, toTex} from '../engine/tex';
import {VoxelSet} from '../engine/voxel';
import {Human, makeHuman, poseSitType, posePuppet} from '../engine/human';

export type RoomState = {
  smile: number; // 0..1 улыбка ИИ на центральном экране
  typing: number;
  puppet: number; // 0..1 руки подняты нитями
  strings: number; // 0..1 видимость/рост нитей
  screenMode: 'feed' | 'smile';
  flicker: number; // мерцание люминесцентной лампы
  redBoost: number; // усиление красного света экранов
  manVisible?: boolean;
};

const box = (w: number, h: number, d: number, mat: THREE.Material, x = 0, y = 0, z = 0) => {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
};

const std = (o: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial({roughness: 0.85, metalness: 0.05, ...o});

// Экран: динамический канвас 80×60, перерисовывается каждый кадр
class Screen {
  cv = canvas(80, 60);
  tex: THREE.CanvasTexture;
  mat: THREE.MeshBasicMaterial;
  constructor(public seed: number, public col: string, public big = false) {
    this.tex = toTex(this.cv.c);
    this.mat = new THREE.MeshBasicMaterial({map: this.tex, toneMapped: false});
    this.mat.color.setScalar(1.9);
  }
  draw(t: number, smile: number, mode: 'feed' | 'smile') {
    const {ctx} = this.cv;
    const W = 80, H = 60;
    ctx.fillStyle = '#08020A';
    ctx.fillRect(0, 0, W, H);
    if (mode === 'smile' && smile > 0) {
      // Улыбка ИИ: чистый чёрный экран, крупные щели-глаза и дуга — читается с любого плана
      const k = Math.min(1, smile);
      ctx.fillStyle = P.bone;
      const eh = Math.round(18 * k);
      ctx.fillRect(26, 24 - eh / 2, 6, eh);
      ctx.fillRect(48, 24 - eh / 2, 6, eh);
      const n = Math.round(28 * k);
      for (let i = 0; i <= n; i++) {
        const a = Math.PI * (0.1 + 0.8 * (i / 28));
        ctx.fillRect(Math.round(40 - Math.cos(a) * 22) - 2, Math.round(36 + Math.sin(a) * 10), 4, 3);
      }
      return this.flush();
    }
    // Лента: аккуратные «строки текста» одним цветом, медленная прокрутка
    const step = 6;
    const scroll = Math.floor(t * 6);
    for (let row = 0; row < H / step + 1; row++) {
      const id = row + scroll;
      const lr = mulberry32(this.seed * 97 + id);
      const y = 4 + row * step;
      const len = 20 + Math.floor(lr() * 50);
      ctx.fillStyle = lr() < 0.15 ? P.bone : this.col;
      ctx.fillRect(5, y, len, 2);
    }
    if (Math.floor(t * 3) % 2) {
      ctx.fillStyle = P.bone;
      ctx.fillRect(5, H - 6, 4, 3);
    }
    return this.flush();
  }
  flush() {
    this.tex.needsUpdate = true;
  }
}

export class Room {
  scene = new THREE.Scene();
  man: Human;
  screens: Screen[] = [];
  rain: Rain;
  motes: Motes;
  steam: Smoke;
  tube: THREE.Mesh;
  tubeLight: THREE.PointLight;
  redLight: THREE.PointLight;
  redLight2: THREE.PointLight;
  strings: THREE.Mesh[] = [];
  stringAnchors = [new THREE.Vector3(-0.35, 2.8, -1.6), new THREE.Vector3(0.4, 2.8, -1.55)];
  stringMat: THREE.MeshBasicMaterial;
  leds: THREE.Mesh[] = [];
  monitorCenter = new THREE.Vector3(0, 1.08, -2.12);

  constructor() {
    const s = this.scene;
    s.background = new THREE.Color().setRGB(...hexLin('#05040A'));
    s.fog = new THREE.FogExp2(new THREE.Color().setRGB(...hexLin('#0A0814')).getHex(), 0.05);

    const floorTex = toTex(planks(11, '#4A2E1E', 64, 64), true, [7, 6]);
    const wallTex = toTex(concrete(21, '#3A3545', 96, 96), true, [3, 1.5]);
    const brickTex = toTex(brick(31, '#5A2E24', '#1C1214', 96, 64), true, [3.5, 2.2]);

    // пол, потолок
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(7, 6), std({map: floorTex, roughness: 0.55}));
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    s.add(floor);
    const ceil = new THREE.Mesh(new THREE.PlaneGeometry(7, 6), std({color: '#1A1720'}));
    ceil.rotation.x = Math.PI / 2;
    ceil.position.y = 2.8;
    s.add(ceil);

    // задняя стена — кирпич, правая — бетон
    const back = new THREE.Mesh(new THREE.PlaneGeometry(7, 2.8), std({map: brickTex}));
    back.position.set(0, 1.4, -2.6);
    back.receiveShadow = true;
    s.add(back);
    const right = new THREE.Mesh(new THREE.PlaneGeometry(6, 2.8), std({map: wallTex}));
    right.rotation.y = -Math.PI / 2;
    right.position.set(3.2, 1.4, 0.4);
    right.receiveShadow = true;
    s.add(right);

    // левая стена с окном (проём z∈[-1.9,-0.1], y∈[1.0,2.35])
    const lw = std({map: wallTex});
    const L = new THREE.Group();
    L.add(box(0.2, 1.0, 6, lw, 0, 0.5, 0.4)); // низ
    L.add(box(0.2, 0.45, 6, lw, 0, 2.575, 0.4)); // верх
    L.add(box(0.2, 1.35, 0.7, lw, 0, 1.675, -2.25)); // слева от окна
    L.add(box(0.2, 1.35, 3.3, lw, 0, 1.675, 1.55)); // справа от окна
    // рама и переплёт
    const frameM = std({color: '#1C1A22', roughness: 0.6});
    L.add(box(0.12, 0.05, 1.8, frameM, 0, 1.0, -1.0));
    L.add(box(0.12, 0.05, 1.8, frameM, 0, 2.35, -1.0));
    L.add(box(0.12, 1.35, 0.05, frameM, 0, 1.675, -1.0));
    L.add(box(0.12, 0.04, 1.8, frameM, 0, 1.68, -1.0));
    L.add(box(0.3, 0.05, 1.9, std({color: '#2A2530'}), 0.12, 0.98, -1.0)); // подоконник
    L.position.x = -3.2;
    s.add(L);

    // вид из окна: панорама фасадов + далёкая красная башня
    const skyline = canvas(160, 80);
    {
      const {ctx} = skyline;
      const g = ctx.createLinearGradient(0, 0, 0, 80);
      g.addColorStop(0, '#0B0718');
      g.addColorStop(0.7, '#3A0D2A');
      g.addColorStop(1, '#5A1426');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 160, 80);
      // башня ОКО вдали
      ctx.fillStyle = '#0A0610';
      ctx.fillRect(98, 8, 8, 72);
      ctx.fillStyle = P.signal;
      ctx.fillRect(96, 10, 12, 2);
      ctx.fillRect(100, 14, 4, 4);
      const r = mulberry32(77);
      for (let i = 0; i < 14; i++) {
        const x = Math.floor(r() * 150);
        const w = 8 + Math.floor(r() * 16);
        const h = 20 + Math.floor(r() * 45);
        const f = facade(100 + i, {cols: Math.ceil(w / 3), rows: Math.ceil(h / 3), wall: '#141020', cell: 3, lit: 0.25});
        ctx.drawImage(f.map, 0, 0, w, h, x, 80 - h, w, h);
      }
    }
    const skyTex = toTex(skyline.c);
    const sky = new THREE.Mesh(new THREE.PlaneGeometry(14, 7), new THREE.MeshBasicMaterial({map: skyTex, toneMapped: false, color: new THREE.Color(1.3, 1.3, 1.3)}));
    sky.rotation.y = Math.PI / 2;
    sky.position.set(-9, 2.2, -1.0);
    s.add(sky);
    this.rain = new Rain(260, new THREE.Box3(new THREE.Vector3(-6, -1, -3), new THREE.Vector3(-3.5, 4.5, 1)), '#8FA6FF', 1.2, 4);
    s.add(this.rain.mesh);

    // лунный свет из окна + объёмный луч
    const moon = new THREE.DirectionalLight(new THREE.Color().setRGB(...hexLin(P.moon)), 2.2);
    moon.position.set(-8, 5.5, -0.6);
    moon.target.position.set(0.2, 0, -0.2);
    moon.castShadow = true;
    moon.shadow.mapSize.set(1024, 1024);
    moon.shadow.camera.left = -4;
    moon.shadow.camera.right = 4;
    moon.shadow.camera.top = 4;
    moon.shadow.camera.bottom = -4;
    moon.shadow.bias = -0.002;
    s.add(moon, moon.target);
    const shaft = lightShaft({color: P.moon, intensity: 0.22, length: 4.6, radiusTop: 0.7, radiusBottom: 1.4});
    shaft.position.set(-3.1, 1.7, -1.0);
    shaft.rotation.z = -1.05;
    s.add(shaft);
    this.motes = new Motes(70, new THREE.Box3(new THREE.Vector3(-3, 0.4, -1.8), new THREE.Vector3(-0.8, 2.2, -0.2)), '#B9C6FF', 1, 8, 1.4);
    s.add(this.motes.points);

    s.add(new THREE.HemisphereLight(new THREE.Color().setRGB(...hexLin('#2A2350')), new THREE.Color().setRGB(...hexLin('#120A08')), 0.9));

    // стол
    const deskM = std({map: toTex(planks(13, '#3A2A22'), true, [2, 1]), roughness: 0.5});
    s.add(box(2.4, 0.06, 0.85, deskM, 0, 0.75, -2.1));
    const legM = std({color: '#16141A', metalness: 0.5, roughness: 0.5});
    for (const x of [-1.15, 1.15]) for (const z of [-2.45, -1.75]) s.add(box(0.05, 0.75, 0.05, legM, x, 0.375, z));
    s.add(box(0.5, 0.6, 0.75, std({map: toTex(metal(14, '#2A2732'))}), 0.9, 0.42, -2.1)); // тумба

    // мониторы ЭЛТ
    const caseM = std({map: toTex(metal(15, '#6B665E')), roughness: 0.7});
    const mkMon = (x: number, z: number, ry: number, sc: number, col: string, seed: number) => {
      const g = new THREE.Group();
      g.add(box(0.56 * sc, 0.46 * sc, 0.5 * sc, caseM, 0, 0.23 * sc, -0.05 * sc));
      g.add(box(0.36 * sc, 0.3 * sc, 0.2 * sc, caseM, 0, 0.23 * sc, -0.38 * sc)); // кинескоп
      g.add(box(0.3 * sc, 0.06 * sc, 0.3 * sc, caseM, 0, -0.01, -0.05 * sc)); // подставка
      const scr = new Screen(seed, col);
      const plane = new THREE.Mesh(new THREE.PlaneGeometry(0.46 * sc, 0.345 * sc), scr.mat);
      plane.position.set(0, 0.245 * sc, 0.201 * sc);
      g.add(plane);
      // бленда вокруг экрана
      g.add(box(0.5 * sc, 0.03 * sc, 0.02 * sc, legM, 0, 0.43 * sc, 0.2 * sc));
      g.position.set(x, 0.79, z);
      g.rotation.y = ry;
      s.add(g);
      this.screens.push(scr);
      return g;
    };
    mkMon(0, -2.18, 0, 1.25, P.signal, 1);
    mkMon(-0.82, -2.05, 0.38, 1.0, P.signal, 2);
    mkMon(0.8, -2.08, -0.35, 0.95, P.cyan, 3);

    // клавиатура, кружка, бумаги
    const kb = canvas(32, 8);
    for (let y = 0; y < 8; y += 2) for (let x = 0; x < 32; x += 2) {
      kb.ctx.fillStyle = (x + y) % 6 ? '#3A3640' : '#4C4752';
      kb.ctx.fillRect(x, y, 2, 2);
      kb.ctx.fillStyle = '#18161C';
      kb.ctx.fillRect(x, y, 2, 1);
    }
    s.add(box(0.62, 0.03, 0.2, std({map: toTex(kb.c)}), -0.02, 0.795, -1.82));
    const mug = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.04, 0.1, 8), std({color: '#D9D2C4', roughness: 0.4}));
    mug.position.set(0.5, 0.83, -1.86);
    mug.castShadow = true;
    s.add(mug);
    this.steam = new Smoke(new THREE.Vector3(0.5, 0.9, -1.86), 6, '#E8DDF0', 41, 0.08, 0.06, 0.22, 0.09);
    this.steam.group.scale.setScalar(1);
    s.add(this.steam.group);
    const paperM = std({color: '#CFC6B2'});
    for (let i = 0; i < 5; i++) {
      const p = box(0.2, 0.004, 0.28, paperM, -0.75 + i * 0.07, 0.785 + i * 0.002, -1.8);
      p.rotation.y = i * 0.4;
      s.add(p);
    }

    // стул
    const chairM = std({color: '#1B1A20', roughness: 0.5});
    s.add(box(0.5, 0.07, 0.48, chairM, 0, 0.47, -1.25));
    s.add(box(0.48, 0.6, 0.06, chairM, 0, 0.85, -1.0));
    s.add(box(0.06, 0.45, 0.06, legM, 0, 0.22, -1.25));

    // человек в капюшоне за столом, лицом к мониторам (-z)
    this.man = makeHuman({seed: 7, vs: 0.02, coat: '#3E3A5C', coat2: '#5A5078', hood: true, pants: '#15131A', build: 1.05, stripes: '#B9B2C4'});
    this.man.root.position.set(0, 0, -1.25);
    this.man.root.rotation.y = Math.PI;
    s.add(this.man.root);

    // серверная стойка с мигающими диодами (справа в углу)
    const rack = new VoxelSet(mulberry32(5), 0.05);
    rack.box(0, 0, 0, 8, 30, 8, (x, y, z) => (z === 7 && y % 3 !== 0 && x > 0 && x < 7 ? '#141218' : '#25222C'));
    rack.build(0.075);
    const rackG = rack.build(0.075);
    rackG.position.set(2.45, 0.04, -2.35);
    s.add(rackG);
    const ledGeo = new THREE.BoxGeometry(0.03, 0.03, 0.01);
    const lr = mulberry32(9);
    for (let i = 0; i < 26; i++) {
      const col = lr() < 0.7 ? P.signal : P.cyan;
      const [r, g, b] = hexLin(col);
      const m = new THREE.Mesh(ledGeo, new THREE.MeshBasicMaterial({color: new THREE.Color(r * 6, g * 6, b * 6)}));
      m.position.set(2.45 + 0.05 + lr() * 0.45, 0.15 + Math.floor(lr() * 9) * 0.23 + 0.08, -2.35 + 0.08 * 7 + 0.045);
      m.userData.ph = lr();
      m.userData.sp = 2 + lr() * 6;
      this.leds.push(m);
      s.add(m);
    }

    // полка с хламом и растения (зелень — живой цвет, реф. 33/35)
    const shelfM = std({color: '#2A2028'});
    s.add(box(0.3, 0.04, 1.6, shelfM, 3.05, 1.65, 0.3));
    const junk = mulberry32(12);
    for (let i = 0; i < 7; i++) {
      const w = range(junk, 0.08, 0.2), h = range(junk, 0.12, 0.3);
      s.add(box(0.2, h, w, std({color: ['#5A1E2A', '#203A4A', '#C9B79A', '#3A3A2A', '#6B2F12'][i % 5]}), 3.0, 1.67 + h / 2, -0.4 + i * 0.2));
    }
    const plant = (x: number, y: number, z: number, seed: number, sc = 1) => {
      const pv = new VoxelSet(mulberry32(seed), 0.18);
      pv.box(-2, 0, -2, 5, 4, 5, (xx, yy) => (yy === 3 ? '#2A1A12' : '#7A3B22'));
      const pr = mulberry32(seed + 1);
      for (let i = 0; i < 60; i++) {
        const a = pr() * Math.PI * 2;
        const rr = pr() * 5;
        const hh = 4 + Math.floor(pr() * 9 + (5 - rr));
        pv.set(Math.round(Math.cos(a) * rr), hh, Math.round(Math.sin(a) * rr), pr() < 0.5 ? '#1F8A4C' : pr() < 0.5 ? '#2DBF5E' : '#126B44');
        if (pr() < 0.5) pv.set(Math.round(Math.cos(a) * (rr + 1)), hh - 1 - Math.floor(pr() * 3), Math.round(Math.sin(a) * (rr + 1)), '#1A6E3A');
      }
      const g = pv.build(0.022 * sc);
      g.position.set(x, y, z);
      s.add(g);
    };
    plant(3.0, 1.69, 0.85, 61, 1);
    plant(-2.85, 1.01, -1.6, 62, 0.9); // на подоконнике
    plant(1.6, 0.0, -2.3, 63, 2.2); // большое на полу

    // плакат «КТО?» (отсылка к реф. 07)
    const poster = canvas(30, 42);
    {
      const {ctx} = poster;
      ctx.fillStyle = '#E9E1CF';
      ctx.fillRect(0, 0, 30, 42);
      ctx.fillStyle = '#0B0A0E';
      ctx.fillRect(3, 3, 24, 24);
      ctx.fillStyle = '#E9E1CF';
      ctx.fillRect(11, 11, 2, 6);
      ctx.fillRect(17, 11, 2, 6);
      ctx.fillStyle = P.signal;
      ctx.font = `8px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText('КТО?', 15, 38);
      binarize(ctx, 30, 42, '#E9E1CF');
    }
    const pm = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.7), std({map: toTex(poster.c), roughness: 0.9}));
    pm.position.set(-1.6, 1.75, -2.59);
    pm.rotation.z = 0.04;
    s.add(pm);

    // трубы и люминесцентная лампа под потолком
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 7, 8), std({color: '#3A3440', metalness: 0.6, roughness: 0.4}));
    pipe.rotation.z = Math.PI / 2;
    pipe.position.set(0, 2.62, -2.2);
    s.add(pipe);
    this.tube = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.04, 0.08), new THREE.MeshBasicMaterial({color: new THREE.Color(2, 2.2, 2.6)}));
    this.tube.position.set(1.4, 2.7, -0.4);
    s.add(this.tube);
    this.tubeLight = new THREE.PointLight(new THREE.Color().setRGB(...hexLin('#9FD8FF')), 0.6, 5, 2);
    this.tubeLight.position.set(1.4, 2.55, -0.4);
    s.add(this.tubeLight);

    // красный свет экранов — ключевой
    this.redLight = new THREE.PointLight(new THREE.Color().setRGB(...hexLin(P.signal)), 2.4, 5, 2);
    this.redLight.position.set(0, 1.15, -1.75);
    this.redLight.castShadow = true;
    this.redLight.shadow.mapSize.set(512, 512);
    this.redLight.shadow.bias = -0.004;
    s.add(this.redLight);
    this.redLight2 = new THREE.PointLight(new THREE.Color().setRGB(...hexLin(P.cyan)), 1.6, 3.5, 1.8);
    this.redLight2.position.set(0.85, 1.1, -1.75);
    s.add(this.redLight2);

    // холодный контровой свет: обрисовывает капюшон на фоне экранов (рим-лайт как в реф. 07/11)
    // контровые на героя: силуэт должен отделяться от фона в любом ракурсе
    const rim = new THREE.SpotLight(new THREE.Color().setRGB(...hexLin('#8FB8FF')), 22, 4, 0.5, 0.6, 1.5);
    rim.position.set(-1.3, 2.3, -2.3);
    rim.target.position.set(0, 1.15, -1.2);
    s.add(rim, rim.target);
    const rim2 = new THREE.SpotLight(new THREE.Color().setRGB(...hexLin('#6FA8FF')), 10, 4, 0.45, 0.6, 1.5);
    rim2.position.set(1.1, 2.2, -2.3);
    rim2.target.position.set(0, 1.2, -1.15);
    s.add(rim2, rim2.target);

    // тёплая настольная лампа слева
    const lamp = new THREE.SpotLight(new THREE.Color().setRGB(...hexLin(P.ember)), 9, 4, 0.75, 0.6, 1.5);
    lamp.position.set(-1.05, 1.35, -1.95);
    lamp.target.position.set(-0.7, 0.78, -1.8);
    lamp.castShadow = true;
    lamp.shadow.mapSize.set(512, 512);
    s.add(lamp, lamp.target);
    const lampHead = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.12, 8, 1, true), std({color: '#2A2A30', side: THREE.DoubleSide}));
    lampHead.position.copy(lamp.position);
    lampHead.rotation.z = 0.6;
    s.add(lampHead);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.03, 6, 4), new THREE.MeshBasicMaterial({color: new THREE.Color(8, 4, 1.5)}));
    bulb.position.copy(lamp.position).add(new THREE.Vector3(0.02, -0.05, 0));
    s.add(bulb);
    s.add(box(0.03, 0.55, 0.03, legM, -1.1, 1.06, -2.0));

    // кабели: от мониторов на пол, по полу к стойке
    const cr = mulberry32(19);
    for (let i = 0; i < 6; i++) {
      const a = new THREE.Vector3(range(cr, -0.9, 0.9), 0.8, -2.45);
      const b = new THREE.Vector3(range(cr, 1.8, 2.6), 0.02, range(cr, -2.2, -0.8));
      s.add(cable(a, b, range(cr, 0.4, 0.75), 0.015, '#0C0A10'));
    }

    // нити марионетки (появляются в шаге 3)
    const [r, g, b] = hexLin(P.signal);
    this.stringMat = new THREE.MeshBasicMaterial({color: new THREE.Color(r * 5, g * 5, b * 5)});
    for (let i = 0; i < 2; i++) {
      const m = new THREE.Mesh(new THREE.BufferGeometry(), this.stringMat);
      m.frustumCulled = false;
      this.strings.push(m);
      s.add(m);
    }
  }

  update(t: number, st: RoomState) {
    this.man.root.visible = st.manVisible !== false;
    poseSitType(this.man, t, st.typing);
    if (st.puppet > 0 || st.strings > 0) posePuppet(this.man, t, st.puppet);
    this.man.root.updateMatrixWorld(true);

    this.screens.forEach((sc, i) => sc.draw(t + i * 0.37, i === 0 ? st.smile : 0, i === 0 ? st.screenMode : 'feed'));
    this.rain.update(t, 0.25);
    this.motes.update(t);
    this.steam.update(t);
    for (const l of this.leds) {
      const on = Math.sin(t * l.userData.sp + l.userData.ph * 20) > 0.2;
      l.visible = on;
    }
    // люминесцентная лампа мерцает
    const fl = st.flicker > 0 ? (Math.sin(t * 53) * Math.sin(t * 7.1) > 0.3 ? 0.15 : 1) : 1;
    (this.tube.material as THREE.MeshBasicMaterial).color.setRGB(2 * fl, 2.2 * fl, 2.6 * fl);
    this.tubeLight.intensity = 0.6 * fl;
    this.redLight.intensity = 2.4 * (1 + st.redBoost) * (0.92 + 0.08 * Math.sin(t * 31));

    // нити: от потолка к запястьям, «вырастают» сверху
    this.strings.forEach((m, i) => {
      m.visible = st.strings > 0.001;
      if (!m.visible) return;
      const wrist = new THREE.Vector3();
      (i === 0 ? this.man.wristL : this.man.wristR).getWorldPosition(wrist);
      const a = this.stringAnchors[i];
      const end = a.clone().lerp(wrist, st.strings);
      const slack = (1 - st.puppet) * 0.15;
      const mid = a.clone().lerp(end, 0.5);
      mid.x += slack * (i ? 1 : -1);
      const curve = new THREE.QuadraticBezierCurve3(a, mid, end);
      m.geometry.dispose();
      m.geometry = new THREE.TubeGeometry(curve, 16, 0.006, 4, false);
    });
  }
}
