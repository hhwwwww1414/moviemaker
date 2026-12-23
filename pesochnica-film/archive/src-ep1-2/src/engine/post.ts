// Пост-обработка «Flanders»: всё считается на сетке внутреннего разрешения (LO_W×LO_H),
// поэтому каждый эффект (дизер, зерно, глитч) остаётся пиксельным и не «плывёт» при движении камеры.
import * as THREE from 'three';

export const LO_W = 360;
export const LO_H = 640;
export const OUT_W = 1080;
export const OUT_H = 1920;

export type Grade = {
  exposure: number;
  saturation: number; // 1 = как есть; бриф — «ярче и насыщеннее» → 1.25–1.45
  contrast: number;
  shadowTint: [number, number, number]; // линейный RGB, добавляется в тени
  highTint: [number, number, number]; // множитель в светах
  black: [number, number, number]; // цветной «чёрный» (никогда не #000)
  bloom: number;
  bloomThreshold: number;
  levels: number; // уровни квантования на канал (дизер Байера); 0 = без квантования
  dither: number; // сила дизера 0..1
  grain: number;
  vignette: number;
  letterbox: number; // доля высоты на каждую полосу (0.12 ≈ 2.39:1)
  ca: number; // хроматическая аберрация в пикселях сетки у края кадра
  glitch: number; // 0..1
  fade: number; // 0 = видно, 1 = чёрный
  flash: [number, number, number, number]; // rgb + сила
  crt: number; // 0..1 — сжатие ЭЛТ в линию (финал)
  scan: number; // сила сканлайнов (для «внутри монитора»)
};

export const defaultGrade: Grade = {
  exposure: 1.0,
  saturation: 1.22,
  contrast: 1.15,
  shadowTint: [0.004, 0.0, 0.012],
  highTint: [1.04, 0.98, 0.92],
  black: [0.012, 0.008, 0.02],
  bloom: 0.5,
  bloomThreshold: 1.0,
  levels: 20,
  dither: 1,
  grain: 0.018,
  vignette: 0.45,
  letterbox: 0,
  ca: 0.2,
  glitch: 0,
  fade: 0,
  flash: [1, 1, 1, 0],
  crt: 0,
  scan: 0,
};

const VERT = /* glsl */ `
varying vec2 vUv;
void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

const BRIGHT = /* glsl */ `
uniform sampler2D tSrc; uniform float threshold; uniform vec2 texel;
varying vec2 vUv;
void main(){
  vec3 c = vec3(0.0);
  for(int x=-1;x<=1;x++) for(int y=-1;y<=1;y++) c += texture2D(tSrc, vUv + vec2(x,y)*texel).rgb;
  c /= 9.0;
  float l = max(c.r, max(c.g, c.b));
  float k = smoothstep(threshold, threshold*2.2, l);
  gl_FragColor = vec4(c * k, 1.0);
}`;

const BLUR = /* glsl */ `
uniform sampler2D tSrc; uniform vec2 dir;
varying vec2 vUv;
void main(){
  vec3 c = texture2D(tSrc, vUv).rgb * 0.227027;
  c += texture2D(tSrc, vUv + dir*1.3846).rgb * 0.3162162;
  c += texture2D(tSrc, vUv - dir*1.3846).rgb * 0.3162162;
  c += texture2D(tSrc, vUv + dir*3.2307).rgb * 0.0702702;
  c += texture2D(tSrc, vUv - dir*3.2307).rgb * 0.0702702;
  gl_FragColor = vec4(c, 1.0);
}`;

const FINAL = /* glsl */ `
uniform sampler2D tScene; uniform sampler2D tBloomA; uniform sampler2D tBloomB; uniform sampler2D tUI;
uniform vec2 lo; uniform vec2 outRes; uniform float frame;
uniform float exposure, saturation, contrast, bloom, levels, dither, grain, vignette, letterbox, ca, glitch, fade, crt, scan;
uniform vec3 shadowTint, highTint, blackCol; uniform vec4 flash;
varying vec2 vUv;

float h21(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }
float bayer4(vec2 p){
  int x = int(mod(p.x,4.0)); int y = int(mod(p.y,4.0));
  int i = x + y*4;
  float m[16];
  m[0]=0.;m[1]=8.;m[2]=2.;m[3]=10.;m[4]=12.;m[5]=4.;m[6]=14.;m[7]=6.;
  m[8]=3.;m[9]=11.;m[10]=1.;m[11]=9.;m[12]=15.;m[13]=7.;m[14]=13.;m[15]=5.;
  for(int k=0;k<16;k++) if(k==i) return (m[k]+0.5)/16.0;
  return 0.5;
}
vec3 aces(vec3 x){ const float a=2.51,b=0.03,c=2.43,d=0.59,e=0.14; return clamp((x*(a*x+b))/(x*(c*x+d)+e),0.,1.); }
vec3 toSRGB(vec3 c){ return mix(c*12.92, 1.055*pow(c, vec3(1.0/2.4))-0.055, step(0.0031308, c)); }

void main(){
  // ячейка внутренней сетки
  vec2 cell = floor(vUv * lo);
  // ЭЛТ-выключение: схлопывание по вертикали к центральной линии
  if (crt > 0.0) {
    float sy = mix(1.0, 0.004, smoothstep(0.0, 0.7, crt));
    float sx = mix(1.0, 0.0, smoothstep(0.7, 1.0, crt));
    vec2 c = (cell + 0.5) / lo - 0.5;
    c.y /= sy; c.x /= max(sx, 0.0001);
    if (abs(c.y) > 0.5 || abs(c.x) > 0.5) { gl_FragColor = vec4(blackCol*0.0, 1.0); return; }
    cell = floor((c + 0.5) * lo);
  }
  // глитч: сдвиг горизонтальных полос
  float band = floor(cell.y / 6.0);
  float g = step(1.0 - glitch*0.35, h21(vec2(band, floor(frame/2.0))));
  cell.x += g * (h21(vec2(band+3.1, frame)) - 0.5) * 60.0 * glitch;
  vec2 uv = (cell + 0.5) / lo;

  // хроматическая аберрация растёт к краям
  vec2 dc = uv - 0.5;
  vec2 off = dc * (ca + glitch*4.0) / lo * 2.0;
  vec3 col;
  col.r = texture2D(tScene, uv + off).r;
  col.g = texture2D(tScene, uv).g;
  col.b = texture2D(tScene, uv - off).b;

  vec3 bl = texture2D(tBloomA, uv).rgb * 0.6 + texture2D(tBloomB, uv).rgb * 0.9;
  col += bl * bloom;
  col *= exposure;
  col += shadowTint * (1.0 - smoothstep(0.0, 0.25, dot(col, vec3(0.333))));
  col = aces(col);
  col *= highTint;
  // насыщенность
  float L = dot(col, vec3(0.2126, 0.7152, 0.0722));
  col = max(mix(vec3(L), col, saturation), 0.0);
  // контраст вокруг 0.18
  col = pow(col / 0.18, vec3(contrast)) * 0.18;
  col = max(col, blackCol);
  col = clamp(col, 0.0, 1.0);
  vec3 c = toSRGB(col);


  // вспышка
  c = mix(c, flash.rgb, flash.a);
  // сканлайны (только внутри монитора)
  c *= 1.0 - scan * 0.35 * step(1.0, mod(cell.y, 2.0));

  // виньетка
  float v = smoothstep(0.85, 0.2, length(dc * vec2(0.9, 0.85)));
  c *= mix(1.0, v, vignette);

  // зерно (стабильное внутри ячейки, меняется каждый кадр)
  c += (h21(cell + frame*17.13) - 0.5) * grain;

  // упорядоченный дизер Байера → квантование
  if (levels > 0.5) {
    float b = (bayer4(cell) - 0.5) * dither;
    c = floor(c * levels + 0.5 + b) / levels;
  }

  // затемнение
  c *= 1.0 - fade;
  // широкоэкранные полосы
  float ly = (cell.y + 0.5) / lo.y;
  if (ly < letterbox || ly > 1.0 - letterbox) c = vec3(0.0);
  // UI-слой поверх всего (уже пиксельный, sRGB); гаснет вместе с кадром
  vec4 ui = texture2D(tUI, (floor(vUv * lo) + 0.5) / lo);
  c = mix(c, ui.rgb * (1.0 - fade), step(0.5, ui.a) * step(crt, 0.5));
  gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0);
}`;

export class Post {
  rtScene: THREE.WebGLRenderTarget;
  rtBright: THREE.WebGLRenderTarget;
  rtA: THREE.WebGLRenderTarget;
  rtB: THREE.WebGLRenderTarget;
  rtA2: THREE.WebGLRenderTarget;
  rtB2: THREE.WebGLRenderTarget;
  quad: THREE.Mesh;
  scene = new THREE.Scene();
  cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  mBright: THREE.ShaderMaterial;
  mBlur: THREE.ShaderMaterial;
  mFinal: THREE.ShaderMaterial;
  uiTex: THREE.CanvasTexture;

  constructor(public renderer: THREE.WebGLRenderer, public ui: HTMLCanvasElement) {
    const hf = {type: THREE.HalfFloatType, colorSpace: THREE.LinearSRGBColorSpace} as const;
    this.rtScene = new THREE.WebGLRenderTarget(LO_W, LO_H, {...hf, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: true, samples: 0});
    const lin = {...hf, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false};
    this.rtBright = new THREE.WebGLRenderTarget(LO_W / 2, LO_H / 2, lin);
    this.rtA = new THREE.WebGLRenderTarget(LO_W / 4, LO_H / 4, lin);
    this.rtB = new THREE.WebGLRenderTarget(LO_W / 4, LO_H / 4, lin);
    this.rtA2 = new THREE.WebGLRenderTarget(Math.round(LO_W / 16), Math.round(LO_H / 16), lin);
    this.rtB2 = new THREE.WebGLRenderTarget(Math.round(LO_W / 16), Math.round(LO_H / 16), lin);
    this.mBright = new THREE.ShaderMaterial({vertexShader: VERT, fragmentShader: BRIGHT, uniforms: {tSrc: {value: null}, threshold: {value: 0.85}, texel: {value: new THREE.Vector2(1 / LO_W, 1 / LO_H)}}});
    this.mBlur = new THREE.ShaderMaterial({vertexShader: VERT, fragmentShader: BLUR, uniforms: {tSrc: {value: null}, dir: {value: new THREE.Vector2()}}});
    this.uiTex = new THREE.CanvasTexture(ui);
    this.uiTex.magFilter = this.uiTex.minFilter = THREE.NearestFilter;
    this.uiTex.generateMipmaps = false;
    this.uiTex.flipY = true;
    const g = defaultGrade;
    this.mFinal = new THREE.ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: FINAL,
      uniforms: {
        tScene: {value: this.rtScene.texture},
        tBloomA: {value: this.rtA.texture},
        tBloomB: {value: this.rtA2.texture},
        tUI: {value: this.uiTex},
        lo: {value: new THREE.Vector2(LO_W, LO_H)},
        outRes: {value: new THREE.Vector2(OUT_W, OUT_H)},
        frame: {value: 0},
        exposure: {value: g.exposure}, saturation: {value: g.saturation}, contrast: {value: g.contrast},
        bloom: {value: g.bloom}, levels: {value: g.levels}, dither: {value: g.dither}, grain: {value: g.grain},
        vignette: {value: g.vignette}, letterbox: {value: g.letterbox}, ca: {value: g.ca}, glitch: {value: 0},
        fade: {value: 0}, crt: {value: 0}, scan: {value: 0},
        shadowTint: {value: new THREE.Vector3(...g.shadowTint)}, highTint: {value: new THREE.Vector3(...g.highTint)},
        blackCol: {value: new THREE.Vector3(...g.black)}, flash: {value: new THREE.Vector4(...g.flash)},
      },
    });
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mFinal);
    this.quad.frustumCulled = false;
    this.scene.add(this.quad);
  }

  private pass(mat: THREE.ShaderMaterial, target: THREE.WebGLRenderTarget | null) {
    this.quad.material = mat;
    this.renderer.setRenderTarget(target);
    this.renderer.render(this.scene, this.cam);
  }

  private blur(src: THREE.WebGLRenderTarget, a: THREE.WebGLRenderTarget, b: THREE.WebGLRenderTarget, iters: number) {
    let from = src;
    for (let i = 0; i < iters; i++) {
      this.mBlur.uniforms.tSrc.value = from.texture;
      this.mBlur.uniforms.dir.value.set(1 / a.width, 0);
      this.pass(this.mBlur, b);
      this.mBlur.uniforms.tSrc.value = b.texture;
      this.mBlur.uniforms.dir.value.set(0, 1 / a.height);
      this.pass(this.mBlur, a);
      from = a;
    }
  }

  render(scene: THREE.Scene, camera: THREE.Camera, grade: Grade, frame: number) {
    const r = this.renderer;
    r.setRenderTarget(this.rtScene);
    r.clear();
    r.render(scene, camera);
    // bloom: яркое → 1/4 → размытие; плюс широкий ореол 1/16
    this.mBright.uniforms.tSrc.value = this.rtScene.texture;
    this.mBright.uniforms.threshold.value = grade.bloomThreshold;
    this.pass(this.mBright, this.rtBright);
    this.blur(this.rtBright, this.rtA, this.rtB, 2);
    this.blur(this.rtA, this.rtA2, this.rtB2, 3);
    // финал
    const u = this.mFinal.uniforms;
    u.frame.value = frame;
    u.exposure.value = grade.exposure;
    u.saturation.value = grade.saturation;
    u.contrast.value = grade.contrast;
    u.bloom.value = grade.bloom;
    u.levels.value = grade.levels;
    u.dither.value = grade.dither;
    u.grain.value = grade.grain;
    u.vignette.value = grade.vignette;
    u.letterbox.value = grade.letterbox;
    u.ca.value = grade.ca;
    u.glitch.value = grade.glitch;
    u.fade.value = grade.fade;
    u.crt.value = grade.crt;
    u.scan.value = grade.scan;
    u.shadowTint.value.set(...grade.shadowTint);
    u.highTint.value.set(...grade.highTint);
    u.blackCol.value.set(...grade.black);
    u.flash.value.set(...grade.flash);
    this.uiTex.needsUpdate = true;
    this.pass(this.mFinal, null);
  }
}
