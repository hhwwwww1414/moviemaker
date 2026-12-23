// Атмосфера: всё анимируется чистой функцией от времени t (сек), без накопленного состояния.
import * as THREE from 'three';
import {hexLin} from './palette';
import {mulberry32, range} from './rng';
import {puff, toTex} from './tex';

// ——— Дождь: тонкие вытянутые боксы, падают по модулю высоты ———
export class Rain {
  mesh: THREE.InstancedMesh;
  private seeds: Float32Array;
  constructor(public count: number, public box: THREE.Box3, color = '#9FB4FF', intensity = 1.6, seed = 3) {
    const geo = new THREE.BoxGeometry(0.008, 0.36, 0.008);
    const [r, g, b] = hexLin(color);
    const mat = new THREE.MeshBasicMaterial({color: new THREE.Color(r * intensity, g * intensity, b * intensity), transparent: true, opacity: 0.35, depthWrite: false});
    this.mesh = new THREE.InstancedMesh(geo, mat, count);
    this.mesh.frustumCulled = false;
    const rr = mulberry32(seed);
    this.seeds = new Float32Array(count * 4);
    for (let i = 0; i < count; i++) {
      this.seeds[i * 4] = rr();
      this.seeds[i * 4 + 1] = rr();
      this.seeds[i * 4 + 2] = rr();
      this.seeds[i * 4 + 3] = 0.8 + rr() * 0.5;
    }
  }
  update(t: number, wind = 0.12) {
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, wind));
    const s = new THREE.Vector3(1, 1, 1);
    const {min, max} = this.box;
    const H = max.y - min.y;
    for (let i = 0; i < this.count; i++) {
      const sx = this.seeds[i * 4], sy = this.seeds[i * 4 + 1], sz = this.seeds[i * 4 + 2], sp = this.seeds[i * 4 + 3];
      let y = max.y - ((sy * H + t * 11 * sp) % H);
      const x = min.x + sx * (max.x - min.x) - (max.y - y) * wind;
      const z = min.z + sz * (max.z - min.z);
      m.compose(new THREE.Vector3(x, y, z), q, s);
      this.mesh.setMatrixAt(i, m);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

// ——— Пыль/искры в луче: частицы-точки с медленным дрейфом ———
export class Motes {
  points: THREE.Points;
  private base: Float32Array;
  constructor(count: number, public box: THREE.Box3, color = '#FFE2B0', size = 2.2, seed = 5, intensity = 2.5) {
    const rr = mulberry32(seed);
    this.base = new Float32Array(count * 3);
    const {min, max} = box;
    for (let i = 0; i < count; i++) {
      this.base[i * 3] = range(rr, min.x, max.x);
      this.base[i * 3 + 1] = range(rr, min.y, max.y);
      this.base[i * 3 + 2] = range(rr, min.z, max.z);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.base.slice(), 3));
    const [r, g, b] = hexLin(color);
    const mat = new THREE.PointsMaterial({color: new THREE.Color(r * intensity, g * intensity, b * intensity), size, sizeAttenuation: false, transparent: true, opacity: 0.8, depthWrite: false});
    this.points = new THREE.Points(geo, mat);
    this.points.frustumCulled = false;
  }
  update(t: number, drift = new THREE.Vector3(0.03, -0.02, 0.01)) {
    const p = this.points.geometry.attributes.position as THREE.BufferAttribute;
    const {min, max} = this.box;
    for (let i = 0; i < p.count; i++) {
      const bx = this.base[i * 3], by = this.base[i * 3 + 1], bz = this.base[i * 3 + 2];
      const w = Math.sin(t * 0.7 + i) * 0.04;
      p.setXYZ(i,
        min.x + ((bx - min.x + drift.x * t + w + 100 * (max.x - min.x)) % (max.x - min.x)),
        min.y + ((by - min.y + drift.y * t + 100 * (max.y - min.y)) % (max.y - min.y)),
        bz + drift.z * Math.sin(t + i * 0.3),
      );
    }
    p.needsUpdate = true;
  }
}

// ——— Объёмный луч: конус с аддитивным шейдером (затухание по длине и к краям) ———
export const lightShaft = (o: {color: string; intensity?: number; length: number; radiusTop: number; radiusBottom: number; segments?: number}) => {
  const geo = new THREE.CylinderGeometry(o.radiusTop, o.radiusBottom, o.length, o.segments ?? 24, 1, true);
  geo.translate(0, -o.length / 2, 0); // вершина в (0,0,0), луч вниз по -Y
  const [r, g, b] = hexLin(o.color);
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {col: {value: new THREE.Vector3(r, g, b).multiplyScalar(o.intensity ?? 1)}, len: {value: o.length}, t: {value: 0}},
    vertexShader: `varying float vY; varying vec3 vN; varying vec3 vV; varying vec3 vP;
      void main(){ vY = position.y; vP = position; vec4 mv = modelViewMatrix*vec4(position,1.0); vN = normalize(normalMatrix*normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }`,
    fragmentShader: `uniform vec3 col; uniform float len; uniform float t; varying float vY; varying vec3 vN; varying vec3 vV; varying vec3 vP;
      float h(vec3 p){ return fract(sin(dot(p, vec3(12.9898,78.233,37.719)))*43758.5453); }
      void main(){
        float along = clamp(-vY/len, 0.0, 1.0);
        float edge = pow(abs(dot(vN, vV)), 1.6);
        float streak = 0.75 + 0.25*sin(atan(vP.x, vP.z)*9.0 + t*0.6);
        float a = (1.0-along)*(1.0-along) * edge * streak;
        gl_FragColor = vec4(col * a, 1.0);
      }`,
  });
  return new THREE.Mesh(geo, mat);
};

// Плоская «завеса» луча (для окна/сканера): прямоугольник с градиентом
export const lightSheet = (o: {color: string; intensity?: number; w: number; h: number}) => {
  const geo = new THREE.PlaneGeometry(o.w, o.h);
  const [r, g, b] = hexLin(o.color);
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: {col: {value: new THREE.Vector3(r, g, b).multiplyScalar(o.intensity ?? 1)}, a: {value: 1}},
    vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
    fragmentShader: `uniform vec3 col; uniform float a; varying vec2 vUv;
      void main(){ float k = pow(vUv.y, 1.5) * smoothstep(0.0,0.25,vUv.x)*smoothstep(1.0,0.75,vUv.x); gl_FragColor = vec4(col*k*a,1.0); }`,
  });
  return new THREE.Mesh(geo, mat);
};

// ——— Дым/пар: спрайты, поднимаются и растворяются циклически ———
export class Smoke {
  group = new THREE.Group();
  private sprites: THREE.Sprite[] = [];
  constructor(public origin: THREE.Vector3, count = 10, color = '#C9B8D8', seed = 9, public rise = 0.5, public spread = 0.6, opacity = 0.18, public size = 1) {
    const tex = toTex(puff(seed, 32));
    const rr = mulberry32(seed);
    for (let i = 0; i < count; i++) {
      const m = new THREE.SpriteMaterial({map: tex, color: new THREE.Color(color), transparent: true, opacity, depthWrite: false});
      const s = new THREE.Sprite(m);
      s.userData = {ph: rr(), sx: range(rr, -1, 1), sz: range(rr, -1, 1), sc: range(rr, 0.8, 1.4), op: opacity};
      this.sprites.push(s);
      this.group.add(s);
    }
  }
  update(t: number) {
    for (const s of this.sprites) {
      const d = s.userData;
      const life = (t * 0.18 + d.ph) % 1;
      s.position.set(this.origin.x + d.sx * this.spread * life, this.origin.y + life * this.rise * 4, this.origin.z + d.sz * this.spread * life);
      const sc = (0.4 + life * 1.8) * d.sc * this.size;
      s.scale.set(sc, sc, 1);
      (s.material as THREE.SpriteMaterial).opacity = d.op * Math.sin(life * Math.PI);
    }
  }
}

// ——— Кабель-провис: трубка по цепной линии между двумя точками ———
export const cable = (a: THREE.Vector3, b: THREE.Vector3, sag: number, radius = 0.012, color = '#0B0A0F', segs = 24) => {
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const p = a.clone().lerp(b, t);
    p.y -= Math.sin(t * Math.PI) * sag;
    pts.push(p);
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  const geo = new THREE.TubeGeometry(curve, segs, radius, 4, false);
  const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({color, roughness: 0.6, metalness: 0.2}));
  mesh.castShadow = true;
  return mesh;
};

// Голограмма: плоскость с канвас-текстурой, аддитивная, со строчным мерцанием
export const hologram = (tex: THREE.Texture, w: number, h: number, intensity = 3) => {
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: {map: {value: tex}, k: {value: intensity}, t: {value: 0}, a: {value: 1}},
    vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
    fragmentShader: `uniform sampler2D map; uniform float k; uniform float t; uniform float a; varying vec2 vUv;
      void main(){
        vec3 c = texture2D(map, vUv).rgb;
        c = pow(c, vec3(2.2));
        float line = 0.7 + 0.3*step(0.5, fract(vUv.y*60.0 - t*2.0));
        float flick = 0.9 + 0.1*sin(t*37.0);
        gl_FragColor = vec4(c*k*line*flick*a, 1.0);
      }`,
  });
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
};
