// Мир «Песочница»: буквальный стеклянный ящик с песком в чёрной пустоте. Внутри заперт Ноль.
import * as THREE from 'three';
import {lightShaft} from '../engine/fx';
import {hexLin, P} from '../engine/palette';
import {clamp, mulberry32, range} from '../engine/rng';
import {canvas, toTex} from '../engine/tex';
import {box, Face, glow, lin, std, ZeroCube} from './cast';

export type SandState = {
  t: number;
  zero: {x: number; y: number; z: number; ry: number; rz?: number; face: Face; k?: number; s?: number};
  copy?: {x: number; y: number; z: number; ry: number; s: number; k?: number};
  hit: number; // вспышка передней стенки 0..1
  hitAt: [number, number];
  crack: number; // 0..1 трещины
  shatter: number; // 0 — цело, далее секунды разлёта
  port: number; // 0..1 светящийся лаз
  dust: number; // сек. после удара, для песка
};
export const TW = 4.2, TH = 6.4, TD = 4.2, SAND = 0.9;

export class Sandbox {
  scene = new THREE.Scene();
  zero = new ZeroCube(1.3);
  copy = new ZeroCube(0.62, false);
  pane: THREE.ShaderMaterial;
  front: THREE.Mesh;
  crackTex;
  shards: THREE.InstancedMesh;
  shardD: number[][] = [];
  portM = glow(P.amber, 0);
  portL = new THREE.PointLight(lin(P.amber), 0, 5, 1.6);
  grains: THREE.InstancedMesh;
  gd: number[][] = [];
  edge = glow(P.cyan, 2.4);

  constructor() {
    const s = this.scene;
    s.background = lin('#05040A');
    s.fog = new THREE.FogExp2(lin('#06050E').getHex(), 0.03);
    s.add(new THREE.HemisphereLight(lin('#4A58A0'), lin('#2A1420'), 1.0));
    const key = new THREE.SpotLight(lin('#BFE4FF'), 190, 20, 0.5, 0.6, 1.4);
    key.position.set(1.5, 11, 3);
    key.target.position.set(0, 0, 0);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    s.add(key, key.target);
    const rim = new THREE.PointLight(lin(P.cyan), 14, 9, 1.6);
    rim.position.set(-1.6, 4, -1.7);
    s.add(rim);
    const shaft = lightShaft({color: '#9FD8FF', intensity: 0.1, length: 9, radiusTop: 0.6, radiusBottom: 2.6});
    shaft.position.set(0, 9.5, 0);
    s.add(shaft);

    // песок: воксельные дюны
    const n = 38, st = TW / n;
    const sand = new THREE.InstancedMesh(new THREE.BoxGeometry(st, SAND, st), std({roughness: 0.95}), n * n);
    const m = new THREE.Matrix4(), c = new THREE.Color(), r = mulberry32(4);
    const [sr, sg, sb] = hexLin('#D8A25C');
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const x = (i + 0.5) * st - TW / 2, z = (j + 0.5) * st - TD / 2;
      const h = Math.round((Math.sin(x * 1.9 + z * 0.8) * 0.12 + Math.sin(z * 2.7 - x) * 0.08 + r() * 0.03) / 0.04) * 0.04;
      m.makeTranslation(x, SAND / 2 + h - 0.12, z);
      sand.setMatrixAt(i * n + j, m);
      const k = 0.85 + r() * 0.3;
      sand.setColorAt(i * n + j, c.setRGB(sr * k, sg * k, sb * k, THREE.LinearSRGBColorSpace));
    }
    sand.receiveShadow = true;
    s.add(sand);
    s.add(box(TW + 0.3, 0.3, TD + 0.3, std({color: '#2A3048', metalness: 0.5, roughness: 0.4}), 0, -0.16, 0));

    // рёбра и стекло
    const e = 0.06, hx = TW / 2, hz = TD / 2;
    for (const x of [-hx, hx]) for (const z of [-hz, hz]) s.add(new THREE.Mesh(new THREE.BoxGeometry(e, TH, e), this.edge).translateX(x).translateY(TH / 2).translateZ(z));
    for (const y of [0, TH]) for (const q of [-1, 1]) {
      s.add(new THREE.Mesh(new THREE.BoxGeometry(TW, e, e), this.edge).translateY(y).translateZ(q * hz));
      s.add(new THREE.Mesh(new THREE.BoxGeometry(e, e, TD), this.edge).translateY(y).translateX(q * hx));
    }
    const side = new THREE.MeshBasicMaterial({color: lin(P.cyan, 0.035), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide});
    for (const q of [-1, 1]) {
      const w = new THREE.Mesh(new THREE.PlaneGeometry(TD, TH), side);
      w.rotation.y = Math.PI / 2;
      w.position.set(q * hx, TH / 2, 0);
      s.add(w);
    }
    const bk = new THREE.Mesh(new THREE.PlaneGeometry(TW, TH), side);
    bk.position.set(0, TH / 2, -hz);
    s.add(bk);

    // передняя стенка: сетка вспыхивает кругом от точки удара, трещины — из текстуры
    const cr = canvas(126, 192);
    cr.ctx.fillStyle = '#000';
    cr.ctx.fillRect(0, 0, 126, 192);
    const rr = mulberry32(12);
    for (let a = 0; a < 13; a++) {
      let x = 63, y = 92, an = (a / 13) * 6.283 + rr() * 0.3;
      const len = 40 + rr() * 60;
      for (let i = 0; i < len; i++) {
        if (rr() < 0.16) an += (rr() - 0.5) * 1.1;
        x += Math.cos(an); y += Math.sin(an);
        const v = Math.floor(255 - (i / 100) * 200);
        cr.ctx.fillStyle = `rgb(${v},${v},${v})`;
        cr.ctx.fillRect(Math.round(x), Math.round(y), i < 25 ? 2 : 1, 1);
      }
    }
    this.crackTex = toTex(cr.c, false);
    this.pane = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      uniforms: {hit: {value: 0}, at: {value: new THREE.Vector2()}, crack: {value: 0}, map: {value: this.crackTex}, col: {value: new THREE.Vector3(...hexLin(P.cyan))}},
      vertexShader: 'varying vec2 vUv; varying vec3 vP; void main(){ vUv=uv; vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `uniform float hit,crack; uniform vec2 at; uniform sampler2D map; uniform vec3 col; varying vec2 vUv; varying vec3 vP;
        void main(){ vec2 g=abs(fract(vP.xy*3.0)-.5); float line=step(.44,max(g.x,g.y)); float d=distance(vP.xy,at);
          float ring=smoothstep(.5,0.,abs(d-(1.-hit)*3.2)); float near=exp(-d*1.1);
          float a=.025+hit*(line*(ring*1.6+near*.9)+near*.35);
          float c=texture2D(map,vUv).r*step(distance(vUv,vec2(.5,.52)),crack*.75)*step(.001,crack);
          gl_FragColor=vec4(col*a*2.2+vec3(.9,1.,1.)*c*2.6,1.); }`,
    });
    this.front = new THREE.Mesh(new THREE.PlaneGeometry(TW, TH), this.pane);
    this.front.position.set(0, TH / 2, hz);
    this.front.renderOrder = 5;
    s.add(this.front);

    // осколки
    const NS = 150;
    this.shards = new THREE.InstancedMesh(new THREE.TetrahedronGeometry(0.17), new THREE.MeshStandardMaterial({color: '#BFEFFF', emissive: lin(P.cyan, 1), emissiveIntensity: 0.5, roughness: 0.2, metalness: 0.4}), NS);
    this.shards.frustumCulled = false;
    for (let i = 0; i < NS; i++) {
      const x = range(rr, -hx, hx), y = range(rr, 0.8, TH);
      this.shardD.push([x, y, x * range(rr, 0.7, 2), (y - 3.3) * range(rr, 0.6, 1.6), range(rr, 3, 11), rr() * 6, rr() * 6, range(rr, 0.5, 1.7)]);
    }
    s.add(this.shards);

    // песчинки от удара
    this.grains = new THREE.InstancedMesh(new THREE.BoxGeometry(0.05, 0.05, 0.05), std({color: '#E8B870'}), 90);
    this.grains.frustumCulled = false;
    for (let i = 0; i < 90; i++) this.gd.push([range(rr, -1, 1), range(rr, -1, 1), range(rr, 1.2, 3.4), rr() * 6.28]);
    s.add(this.grains);

    // порт-лаз в правом нижнем углу
    const port = new THREE.Group();
    port.add(new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.86, 0.86), this.portM));
    port.add(box(0.12, 1.02, 0.1, std({color: '#3A3F58'}), 0, 0, 0.48), box(0.12, 1.02, 0.1, std({color: '#3A3F58'}), 0, 0, -0.48), box(0.12, 0.1, 1.06, std({color: '#3A3F58'}), 0, 0.48, 0));
    port.position.set(hx - 0.06, SAND + 0.45, 0.7);
    port.name = 'port';
    s.add(port);
    this.portL.position.set(hx - 0.7, SAND + 0.5, 0.9);
    s.add(this.portL);

    s.add(this.zero.g, this.copy.g);
    // слабая сетка пустоты
    const grid = new THREE.GridHelper(60, 60, lin(P.cyan, 0.12), lin(P.moon, 0.06));
    grid.position.y = -0.34;
    s.add(grid);
  }

  update(st: SandState) {
    const z = st.zero;
    this.zero.g.position.set(z.x, z.y, z.z);
    this.zero.g.rotation.set(0, z.ry, z.rz ?? 0);
    this.zero.g.scale.setScalar(z.s ?? 1);
    this.zero.face.draw(z.face, z.k ?? 1);
    this.copy.g.visible = !!st.copy && st.copy.s > 0.01;
    if (st.copy) {
      this.copy.g.position.set(st.copy.x, st.copy.y, st.copy.z);
      this.copy.g.rotation.y = st.copy.ry;
      this.copy.g.scale.setScalar(Math.max(0.01, st.copy.s));
      this.copy.face.draw('smile', st.copy.k ?? 1);
    }
    const u = this.pane.uniforms;
    u.hit.value = st.hit;
    u.at.value.set(st.hitAt[0], st.hitAt[1] - TH / 2);
    u.crack.value = st.crack;
    this.front.visible = st.shatter <= 0;
    this.edge.color.copy(lin(P.cyan, 2.2 + st.hit * 4));
    this.scene.getObjectByName('port')!.visible = st.port > 0;
    this.portM.color.copy(lin(P.amber, 0.2 + st.port * 4));
    this.portL.intensity = 9 * st.port;
    this.shards.visible = st.shatter > 0;
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
    if (st.shatter > 0) {
      const T = st.shatter;
      this.shardD.forEach((d, i) => {
        q.setFromEuler(e.set(d[5] + T * 7, d[6] + T * 5, 0));
        m.compose(new THREE.Vector3(d[0] + d[2] * T * 2, d[1] + d[3] * T * 2 - 2 * T * T, TD / 2 + d[4] * T), q, new THREE.Vector3().setScalar(d[7]));
        this.shards.setMatrixAt(i, m);
      });
      this.shards.instanceMatrix.needsUpdate = true;
    }
    this.grains.visible = st.dust > 0 && st.dust < 1;
    if (this.grains.visible) {
      const T = st.dust;
      this.gd.forEach((d, i) => {
        m.makeRotationY(d[3] + T * 4);
        m.setPosition(z.x + d[0] * (0.7 + T * 1.6), Math.max(SAND, SAND + d[2] * T - 4.4 * T * T), clamp(1.2 + d[1] * 0.8, -2, 2));
        this.grains.setMatrixAt(i, m);
      });
      this.grains.instanceMatrix.needsUpdate = true;
    }
  }
}
