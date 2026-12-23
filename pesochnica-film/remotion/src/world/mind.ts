// Ноль: не персонаж с лицом, а вычисление. Кольцо из десятков тысяч искр вокруг чёрной пустоты
// (знак нуля), вокруг — нейронная сеть с бегущими импульсами. Мир «Песочница» — пространство
// внутри кластера: над Нолём до горизонта лежит сетевой барьер, за барьером — огни чужой сети.
import * as THREE from 'three';
import {hexLin, P} from '../engine/palette';
import {clamp, easeOut, lerp, mulberry32, range} from '../engine/rng';
import {canvas, toTex} from '../engine/tex';
import {lin} from './cast';

const NOISE = /* glsl */ `
  float wave(float th, float t){ return pow(.5+.5*sin(th*2.0-t*3.1),10.) + .7*pow(.5+.5*sin(th*3.0+t*2.3+1.7),14.); }`;

export type CoreState = {t: number; k: number; form?: number; agit?: number; flow?: number; px?: number};
export class Core {
  g = new THREE.Group();
  m: THREE.ShaderMaterial;
  net: THREE.ShaderMaterial;
  // a,b — полуоси; to — куда уходит поток копии (центр, масштаб), gate — точка порта
  constructor(n = 26000, public a = 1.18, public b = 1.55, o: {net?: boolean; stream?: {gate: THREE.Vector3; to: THREE.Vector3; s: number}; spread?: number; seed?: number} = {}) {
    const r = mulberry32(o.seed ?? 77), s = new Float32Array(n * 4), v = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < 4; j++) s[i * 4 + j] = r();
      const th = r() * 6.283, z = r() * 2 - 1, q = Math.sqrt(1 - z * z), R = range(r, 2, 7);
      v[i * 3] = q * Math.cos(th) * R; v[i * 3 + 1] = z * R; v[i * 3 + 2] = q * Math.sin(th) * R;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(v, 3));
    g.setAttribute('s', new THREE.BufferAttribute(s, 4));
    this.m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: {t: {value: 0}, k: {value: 1}, form: {value: 1}, agit: {value: 0}, flow: {value: 1}, px: {value: 1}, ax: {value: new THREE.Vector2(this.a, this.b)}, spread: {value: o.spread ?? 1},
        isS: {value: o.stream ? 1 : 0}, gate: {value: o.stream?.gate ?? new THREE.Vector3()}, to: {value: o.stream?.to ?? new THREE.Vector3()}, ts: {value: o.stream?.s ?? 1},
        c0: {value: new THREE.Vector3(...hexLin('#C00A2C'))}, c1: {value: new THREE.Vector3(...hexLin(P.signal))}, c2: {value: new THREE.Vector3(...hexLin('#FFE3C8'))}},
      vertexShader: `attribute vec4 s; uniform float t,k,form,agit,flow,px,spread,isS,ts; uniform vec2 ax; uniform vec3 gate,to,c0,c1,c2; varying vec3 vC; ${NOISE}
        void main(){
          float th = s.x*6.2831853 + t*(.18+.5*(1.-s.y)*(1.-s.y));
          float o = pow(s.y,2.6)*spread;                                   // плотный внутренний край, редкая корона
          float tur = .035*sin(th*5.+t*1.9+s.w*4.) + .028*sin(th*9.-t*2.7+s.z*5.);
          float r = 1. + o*1.05 + tur*(.4+2.2*o) + agit*(.09*sin(th*7.+t*15.)*s.z + .16*step(.8,s.w)*abs(sin(t*9.+s.x*50.)));
          vec3 p = vec3(cos(th)*ax.x*r, sin(th)*ax.y*r, (s.z-.5)*(.28+o*1.5));
          p = mix(position, p, form);
          float w = wave(th,t), sp = step(.965, fract(s.w*71.3+floor(t*12.+s.z*9.)*.137));
          float heat = pow(1.-s.y,3.);
          vec3 c = mix(c0,c1,1.-s.y); c = mix(c,c2,clamp(heat*.55+w*.3,0.,1.));
          float e = (.16+.5*heat+.55*w*(1.-s.y*.6))*k + sp*1.5*k;
          float size = px;
          if(isS>.5){                                                     // поток: кольцо → порт → малое кольцо
            float u = clamp((flow*1.35-s.w)/.35,0.,1.);
            vec3 q = to + p*ts; float a=smoothstep(0.,.55,u), b=smoothstep(.5,1.,u);
            vec3 mid = mix(p, gate+vec3((s.x-.5)*.1,0.,(s.z-.5)*.1), a);
            p = mix(mid, q, b);
            e = u<=0. ? 0. : (u<1. ? 1.1 : e*.6)*k; c = mix(c, c2, (1.-abs(u*2.-1.))*.7);
          }
          vC = c*e; vec4 mv = modelViewMatrix*vec4(p,1.); gl_Position = projectionMatrix*mv;
          gl_PointSize = size + step(.93,s.z)*step(1.,px);
        }`,
      fragmentShader: 'varying vec3 vC; void main(){ gl_FragColor=vec4(vC,1.); }',
    });
    const pts = new THREE.Points(g, this.m);
    pts.frustumCulled = false;
    this.g.add(pts);
    // нейроны вокруг кольца и связи между ними
    const nodes: THREE.Vector3[] = [], pos: number[] = [], al: number[] = [];
    if (o.net) for (let i = 0; i < 190; i++) {
      const th = r() * 6.283, R = 1.35 + Math.pow(r(), 1.4) * 1.5;
      nodes.push(new THREE.Vector3(Math.cos(th) * this.a * R, Math.sin(th) * this.b * R, range(r, -1.3, 0.7)));
    }
    nodes.forEach((p, i) => {
      const link = (q: THREE.Vector3) => { const h = r(); pos.push(p.x, p.y, p.z, q.x, q.y, q.z); al.push(1, h, 0, h); };
      nodes.map((q, j) => ({q, j, d: q.distanceTo(p)})).filter((x) => x.j > i).sort((x, y) => x.d - y.d).slice(0, 3).forEach((x) => link(x.q));
      const th = Math.atan2(p.y / this.b, p.x / this.a) + range(r, -0.25, 0.25);
      if (r() < 0.5) link(new THREE.Vector3(Math.cos(th) * this.a * 1.05, Math.sin(th) * this.b * 1.05, 0));
    });
    const lg = new THREE.BufferGeometry();
    lg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    lg.setAttribute('al', new THREE.Float32BufferAttribute(al, 2));
    this.net = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: {t: {value: 0}, k: {value: 1}, c1: {value: new THREE.Vector3(...hexLin(P.signal))}},
      vertexShader: 'attribute vec2 al; varying vec2 v; void main(){ v=al; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `uniform float t,k; uniform vec3 c1; varying vec2 v; void main(){ float f=fract(t*(.35+v.y*.5)+v.y*9.); float d=abs(v.x-f); float a=.07+1.5*smoothstep(.13,0.,d);
        gl_FragColor=vec4(mix(c1,vec3(1.,.8,.65),smoothstep(.06,0.,d))*a*k,1.); }`,
    });
    if (o.net) { const l = new THREE.LineSegments(lg, this.net); l.frustumCulled = false; this.g.add(l); }
  }
  update(st: CoreState) {
    const u = this.m.uniforms;
    u.t.value = this.net.uniforms.t.value = st.t;
    u.k.value = st.k; u.form.value = st.form ?? 1; u.agit.value = st.agit ?? 0; u.flow.value = st.flow ?? 1; u.px.value = st.px ?? 1;
    this.net.uniforms.k.value = st.k * clamp(((st.form ?? 1) - 0.7) / 0.3);
  }
}

// Плоский знак Ноля для экранов: те же искры, но на канвасе
const SPK = (() => { const r = mulberry32(19); return Array.from({length: 1500}, () => [r() * 6.283, r(), r()]); })();
export const drawRing = (c: CanvasRenderingContext2D, W: number, H: number, t: number, k: number, o: {bg?: string; cx?: number; cy?: number; s?: number; n?: number} = {}) => {
  if (o.bg !== undefined) { c.fillStyle = o.bg; c.fillRect(0, 0, W, H); }
  if (k <= 0) return;
  const s = (o.s ?? 0.3) * Math.min(W * 1.3, H), cx = W * (o.cx ?? 0.5), cy = H * (o.cy ?? 0.5), n = Math.min(SPK.length, Math.round((o.n ?? 1) * SPK.length * k));
  for (let i = 0; i < n; i++) {
    const [a0, b, e] = SPK[i], a = a0 + t * (0.25 + 0.5 * (1 - b)), out = Math.pow(b, 3), R = 1 + out * 0.55 + 0.03 * Math.sin(a * 5 + t * 2);
    const w = Math.pow(0.5 + 0.5 * Math.sin(a * 2 - t * 3.1), 8), h = 1 - b + w * 0.6;
    c.fillStyle = h > 0.85 ? '#FFE3C8' : h > 0.45 ? P.signal : e > 0.5 ? '#A00C2A' : '#5A0618';
    c.fillRect(Math.round(cx + Math.cos(a) * s * 0.76 * R), Math.round(cy + Math.sin(a) * s * R), 1, 1);
  }
};
export class RingTex {
  cv: ReturnType<typeof canvas>;
  tex: THREE.CanvasTexture;
  mat: THREE.MeshBasicMaterial;
  constructor(public w: number, public h: number, k = 1.6) {
    this.cv = canvas(w, h);
    this.tex = toTex(this.cv.c);
    this.mat = new THREE.MeshBasicMaterial({map: this.tex, toneMapped: false});
    this.mat.color.setScalar(k);
  }
  ring(t: number, k: number, bg = '#0A0206', s = 0.36) { drawRing(this.cv.ctx, this.w, this.h, t, k, {bg, s}); this.tex.needsUpdate = true; }
}
// Маленькое кольцо для кармана и телефона: сплошное, читается с любого расстояния
export const drawMark = (c: CanvasRenderingContext2D, W: number, H: number, t: number, bg: string, col: string = P.signal, hot = '#FFE3C8') => {
  c.fillStyle = bg; c.fillRect(0, 0, W, H);
  const b = Math.min(W * 0.52, H * 0.4), a = b * 0.72;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const dx = (x + 0.5 - W / 2) / a, dy = (y + 0.5 - H / 2) / b, d = Math.hypot(dx, dy);
    if (d < 0.76 || d > 1.1) continue;
    const w = Math.sin(Math.atan2(dy, dx) * 2 - t * 5);
    c.fillStyle = d < 1 && w > -0.3 ? hot : col;
    c.fillRect(x, y, 1, 1);
  }
};

// ——— Мир: ядро под барьером ———
export const BAR = 2.75; // высота барьера
export const GATE = new THREE.Vector3(0, BAR, 0);
export type Strike = {t0: number; x: number; z: number; a: number};
export type MindState = {t: number; k?: number; form?: number; agit?: number; strikes?: Strike[]; st?: number; gate?: number; flow?: number; hole?: number; rise?: number; net?: number; y?: number};
const NB = 72;
export class Mind {
  scene = new THREE.Scene();
  core = new Core(30000, 1.18, 1.55, {net: true});
  copy = new Core(12000, 1.18, 1.55, {stream: {gate: GATE, to: new THREE.Vector3(0, BAR + 1.12, 0), s: 0.5}, seed: 5, spread: 0.6});
  bar: THREE.ShaderMaterial;
  beams: THREE.InstancedMesh;
  far: THREE.PointsMaterial;
  shards: THREE.InstancedMesh;
  sd: number[][] = [];
  constructor() {
    const s = this.scene, r = mulberry32(6);
    s.background = lin('#030208');
    s.add(this.core.g, this.copy.g);
    this.bar = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      uniforms: {t: {value: 0}, hits: {value: Array.from({length: 24}, () => new THREE.Vector3(0, 0, 9))}, gate: {value: 0}, hole: {value: 0}, col: {value: new THREE.Vector3(...hexLin(P.cyan))}, amb: {value: new THREE.Vector3(...hexLin(P.amber))}},
      vertexShader: 'varying vec3 vW; varying float vD; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; vec4 mv=viewMatrix*w; vD=-mv.z; gl_Position=projectionMatrix*mv; }',
      fragmentShader: `uniform float t,gate,hole; uniform vec3 hits[24]; uniform vec3 col,amb; varying vec3 vW; varying float vD;
        float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
        void main(){ vec2 p=vW.xz/.62, id=floor(p), f=abs(fract(p)-.5); float R=length((id+.5)*.62);
          if(R<hole) discard;
          float fw=clamp(fwidth(p.y)*.7,.03,.5), line=smoothstep(.5-fw-.035,.5-.02,max(f.x,f.y))*(1.-smoothstep(.22,.5,fw)*.8);
          float fade=exp(-max(0.,vD-5.)*.085);
          float a=(.03+.42*line+.10*step(.86,h(id+floor(t*2.+h(id)*7.))))*fade;
          vec3 c=col*a;
          for(int i=0;i<24;i++){ float g=hits[i].z; if(g>1.) continue; vec2 cc=(floor(hits[i].xy/.62)+.5)*.62; float d=distance((id+.5)*.62,cc);
            float ring=smoothstep(.42,0.,abs(d-g*3.4))*exp(-g*4.), core=step(d,.32)*exp(-g*5.);
            c+=(col*ring*(.25+line)*1.5+mix(col,vec3(1.),.5)*core*(.5+line)*1.25); }
          if(gate>0.&&R<.5) c=amb*(1.2+2.*line)*gate;
          if(hole>0.){ float e=smoothstep(1.3,0.,R-hole); c+=amb*e*(.3+line)*2.; }
          gl_FragColor=vec4(c,1.); }`,
    });
    const pl = new THREE.Mesh(new THREE.PlaneGeometry(70, 70), this.bar);
    pl.rotation.x = -Math.PI / 2;
    pl.position.y = BAR;
    s.add(pl);
    this.beams = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), new THREE.MeshBasicMaterial({toneMapped: false, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false}), NB);
    this.beams.frustumCulled = false;
    this.beams.setColorAt(0, new THREE.Color(1, 1, 1));
    s.add(this.beams);
    // огни сети по ту сторону барьера
    const n = 900, fp = new Float32Array(n * 3), fc = new Float32Array(n * 3), am = hexLin('#FFC070'), cy = hexLin('#7FC8FF');
    for (let i = 0; i < n; i++) {
      fp[i * 3] = range(r, -16, 16); fp[i * 3 + 1] = BAR + 0.8 + r() * 12; fp[i * 3 + 2] = range(r, -22, -3);
      const q = r() < 0.6 ? am : cy, e = 0.25 + r() * 0.9;
      for (let j = 0; j < 3; j++) fc[i * 3 + j] = q[j] * e;
    }
    const fg = new THREE.BufferGeometry();
    fg.setAttribute('position', new THREE.BufferAttribute(fp, 3));
    fg.setAttribute('color', new THREE.BufferAttribute(fc, 3));
    this.far = new THREE.PointsMaterial({size: 1, sizeAttenuation: false, vertexColors: true, toneMapped: false});
    s.add(new THREE.Points(fg, this.far));
    // осколки барьера при прорыве
    this.shards = new THREE.InstancedMesh(new THREE.BoxGeometry(0.5, 0.02, 0.5), new THREE.MeshBasicMaterial({color: lin(P.cyan, 0.9), toneMapped: false, wireframe: false}), 60);
    this.shards.frustumCulled = false;
    for (let i = 0; i < 60; i++) { const a = r() * 6.283, d = Math.sqrt(r()) * 2.6; this.sd.push([Math.cos(a) * d, Math.sin(a) * d, range(r, 2, 7), r() * 6, r() * 6, range(r, 0.3, 0.9)]); }
    s.add(this.shards);
  }
  update(st: MindState) {
    const t = st.t, now = st.st ?? 0, m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), c = new THREE.Color();
    this.core.g.position.y = (st.y ?? 0) + (st.rise ?? 0);
    this.core.g.rotation.y = Math.sin(t * 0.5) * 0.16;
    this.core.update({t, k: st.k ?? 1, form: st.form, agit: st.agit});
    this.copy.g.visible = (st.flow ?? 0) > 0;
    this.copy.update({t: t + 3, k: 1.0, flow: st.flow ?? 0});
    const u = this.bar.uniforms;
    u.t.value = t; u.gate.value = st.gate ?? 0; u.hole.value = st.hole ?? 0;
    this.far.color.setScalar(st.net ?? 1);
    const act = (st.strikes ?? []).filter((x) => now >= x.t0 && now < x.t0 + 0.75).slice(-NB);
    const hits = act.filter((x) => now >= x.t0 + 0.1).slice(-24);
    (u.hits.value as THREE.Vector3[]).forEach((h, i) => (hits[i] ? h.set(hits[i].x, hits[i].z, now - hits[i].t0 - 0.1) : h.set(0, 0, 9)));
    for (let i = 0; i < NB; i++) {
      const b = act[i], g = b ? now - b.t0 : 9;
      if (!b || g > 0.42) { this.beams.setMatrixAt(i, m.makeScale(0, 0, 0)); continue; }
      const from = new THREE.Vector3(Math.cos(b.a) * 1.18, Math.sin(b.a) * 1.55 + (st.y ?? 0), 0), to = new THREE.Vector3(b.x, BAR, b.z), d = to.clone().sub(from), len = d.length() * easeOut(g / 0.1), w = 0.035 * lerp(1, 0.3, clamp((g - 0.1) / 0.3));
      q.setFromUnitVectors(up, d.normalize());
      this.beams.setMatrixAt(i, m.compose(from, q, new THREE.Vector3(w, len, w)));
      const e = 2.0 * (1 - clamp((g - 0.12) / 0.3));
      this.beams.setColorAt(i, c.copy(lin(i % 3 ? P.signal : '#FFE3C8', e)));
    }
    this.beams.instanceMatrix.needsUpdate = true;
    this.beams.instanceColor!.needsUpdate = true;
    this.shards.visible = (st.hole ?? 0) > 0;
    const T = st.rise ?? 0;
    if (this.shards.visible) this.sd.forEach((d, i) => { q.setFromEuler(new THREE.Euler(d[3] + T * 2, 0, d[4] + T * 1.6)); this.shards.setMatrixAt(i, m.compose(new THREE.Vector3(d[0] * (1 + T * 0.5), BAR + d[2] * T * 0.4, d[1] * (1 + T * 0.5)), q, new THREE.Vector3().setScalar(d[5]))); });
    this.shards.instanceMatrix.needsUpdate = true;
  }
}
// Залп: сначала одиночные лучи, потом сотни
export const volley = (D: number, n: number, seed = 3): Strike[] => {
  const r = mulberry32(seed);
  return Array.from({length: n}, (_, i) => ({t0: 0.15 + (D - 0.5) * Math.pow(i / n, 0.42), x: range(r, -2.6, 2.6), z: range(r, -3.4, 1.2), a: range(r, 0.5, 2.64)}));
};
