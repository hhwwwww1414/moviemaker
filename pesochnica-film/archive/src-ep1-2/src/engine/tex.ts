// Процедурные пиксельные текстуры. Все — маленькие канвасы с NearestFilter:
// один тексель текстуры ≈ один «пиксель» итогового кадра на средней дистанции.
import * as THREE from 'three';
import {P} from './palette';
import {mulberry32, Rng, pick, range} from './rng';

type Ctx = CanvasRenderingContext2D;

export const FONT = 'Tiny5'; // чистая пиксельная кириллица; кегли кратны 8

export const canvas = (w: number, h: number) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  return {c, ctx};
};

export const toTex = (c: HTMLCanvasElement, srgb = true, repeat?: [number, number]) => {
  const t = new THREE.CanvasTexture(c);
  t.magFilter = THREE.NearestFilter;
  // мипмапы с «ближайшим» отбором: вблизи — чёткий пиксель, вдали — без ряби
  t.minFilter = THREE.NearestMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  if (repeat) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeat[0], repeat[1]);
  }
  return t;
};

// Сдвиг цвета на долю: даёт «воксельный шум» как в 31/32 (кирпич, плитка).
export const jitter = (hex: string, r: Rng, amt = 0.08) => {
  const c = new THREE.Color(hex);
  const k = 1 + (r() - 0.5) * 2 * amt;
  c.r = Math.min(1, c.r * k);
  c.g = Math.min(1, c.g * k);
  c.b = Math.min(1, c.b * k);
  return '#' + c.getHexString();
};

const px = (ctx: Ctx, x: number, y: number, col: string, w = 1, h = 1) => {
  ctx.fillStyle = col;
  ctx.fillRect(x, y, w, h);
};

// ——— Поверхности ———

export const brick = (seed: number, base: string = P.rust, mortar = '#2A1D1A', w = 32, h = 32) => {
  const r = mulberry32(seed);
  const {c, ctx} = canvas(w, h);
  px(ctx, 0, 0, mortar, w, h);
  for (let y = 0; y < h; y += 4) {
    const off = (y / 4) % 2 ? 4 : 0;
    for (let x = -off; x < w; x += 8) {
      const col = jitter(base, r, 0.22);
      px(ctx, x + 1, y + 1, col, 7, 3);
      if (r() < 0.25) px(ctx, x + 1 + Math.floor(r() * 6), y + 1, jitter(col, r, 0.3)); // сколы
    }
  }
  // грязные подтёки
  for (let i = 0; i < 6; i++) {
    const x = Math.floor(r() * w);
    const len = Math.floor(range(r, 4, h));
    for (let y = 0; y < len; y++) if (r() < 0.7) px(ctx, x, y, 'rgba(10,6,12,0.35)');
  }
  return c;
};

export const concrete = (seed: number, base: string = P.concrete, w = 32, h = 32, stains = true) => {
  const r = mulberry32(seed);
  const {c, ctx} = canvas(w, h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) px(ctx, x, y, jitter(base, r, 0.1));
  // швы панелей
  for (let x = 0; x < w; x++) px(ctx, x, 0, 'rgba(0,0,0,0.45)');
  for (let y = 0; y < h; y++) px(ctx, 0, y, 'rgba(0,0,0,0.45)');
  if (stains)
    for (let i = 0; i < 5; i++) {
      const x0 = Math.floor(r() * w);
      for (let y = 0; y < h; y++) if (r() < 0.5) px(ctx, x0 + Math.floor(r() * 2), y, 'rgba(12,8,16,0.25)');
    }
  return c;
};

export const planks = (seed: number, base: string = P.wood, w = 32, h = 32) => {
  const r = mulberry32(seed);
  const {c, ctx} = canvas(w, h);
  for (let x = 0; x < w; x += 4) {
    const col = jitter(base, r, 0.18);
    for (let y = 0; y < h; y++) px(ctx, x, y, r() < 0.12 ? jitter(col, r, 0.25) : col, 4, 1);
    px(ctx, x, 0, 'rgba(0,0,0,0.5)', 1, h);
    const seam = Math.floor(r() * h);
    px(ctx, x, seam, 'rgba(0,0,0,0.6)', 4, 1);
  }
  return c;
};

export const tiles = (seed: number, a = '#20262E', b = '#161A22', w = 32, h = 32) => {
  const r = mulberry32(seed);
  const {c, ctx} = canvas(w, h);
  for (let y = 0; y < h; y += 4)
    for (let x = 0; x < w; x += 4) {
      px(ctx, x, y, jitter((x + y) % 8 ? a : b, r, 0.15), 4, 4);
      px(ctx, x, y, 'rgba(0,0,0,0.35)', 4, 1);
      px(ctx, x, y, 'rgba(0,0,0,0.35)', 1, 4);
    }
  return c;
};

export const metal = (seed: number, base = '#3A3F4A', w = 32, h = 32) => {
  const r = mulberry32(seed);
  const {c, ctx} = canvas(w, h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) px(ctx, x, y, jitter(base, r, 0.06));
  for (let y = 0; y < h; y += 8) px(ctx, 0, y, 'rgba(0,0,0,0.5)', w, 1);
  for (let x = 0; x < w; x += 16) px(ctx, x, 0, 'rgba(0,0,0,0.5)', 1, h);
  // заклёпки
  for (let y = 2; y < h; y += 8)
    for (let x = 2; x < w; x += 16) {
      px(ctx, x, y, 'rgba(255,255,255,0.25)');
      px(ctx, x + 11, y, 'rgba(255,255,255,0.25)');
    }
  // ржавчина
  for (let i = 0; i < 14; i++) px(ctx, Math.floor(r() * w), Math.floor(r() * h), P.rust, 1 + Math.floor(r() * 2), 1);
  return c;
};

// Фасад: стена + сетка окон. Возвращает цвет и emissive-карту горящих окон.
export const facade = (
  seed: number,
  o: {cols: number; rows: number; wall: string; lit?: number; litCols?: string[]; cell?: number; kind?: 'brick' | 'panel'},
) => {
  const r = mulberry32(seed);
  const cell = o.cell ?? 8;
  const w = o.cols * cell;
  const h = o.rows * cell;
  const base = o.kind === 'brick' ? brick(seed, o.wall, '#1A1214', w, h) : concrete(seed, o.wall, w, h, true);
  const {c, ctx} = canvas(w, h);
  ctx.drawImage(base, 0, 0);
  const em = canvas(w, h);
  px(em.ctx, 0, 0, '#000', w, h);
  const litCols = o.litCols ?? [P.amber, P.ember, '#FFD9A0', P.cyan, P.magenta];
  for (let j = 0; j < o.rows; j++)
    for (let i = 0; i < o.cols; i++) {
      const x = i * cell + 2;
      const y = j * cell + 2;
      const ww = cell - 4;
      const hh = cell - 3;
      const lit = r() < (o.lit ?? 0.3);
      px(ctx, x - 1, y - 1, '#0B0A10', ww + 2, hh + 2); // рама
      if (lit) {
        const col = pick(r, litCols);
        px(ctx, x, y, col, ww, hh);
        px(em.ctx, x, y, col, ww, hh);
        // силуэт штор/жильца
        if (r() < 0.35) {
          const sx = x + Math.floor(r() * (ww - 1));
          px(ctx, sx, y + 1, '#160E12', 2, hh - 1);
          px(em.ctx, sx, y + 1, '#000', 2, hh - 1);
        }
        if (r() < 0.5) {
          px(ctx, x, y, 'rgba(0,0,0,0.35)', ww, 1);
          px(em.ctx, x, y, 'rgba(0,0,0,0.6)', ww, 1);
        }
      } else {
        px(ctx, x, y, r() < 0.5 ? '#141828' : '#0E1019', ww, hh);
        if (r() < 0.3) px(ctx, x, y, 'rgba(90,124,255,0.25)', 1, hh); // отблеск неба
      }
      // подоконник
      px(ctx, x - 1, y + hh, 'rgba(255,255,255,0.12)', ww + 2, 1);
    }
  return {map: c, emissive: em.c};
};

// Неоновая вывеска: текст пиксельным шрифтом, цвет + emissive.
export const sign = (text: string, col: string, o: {w?: number; h?: number; bg?: string; size?: number; border?: boolean} = {}) => {
  const w = o.w ?? Math.max(24, text.length * 7 + 8);
  const h = o.h ?? 14;
  const {c, ctx} = canvas(w, h);
  px(ctx, 0, 0, o.bg ?? '#0A070E', w, h);
  ctx.fillStyle = col;
  ctx.font = `${o.size ?? 8}px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, w / 2, h / 2 + 1);
  if (o.border !== false) {
    ctx.strokeStyle = col;
    ctx.lineWidth = 1;
    ctx.strokeRect(0.5, 0.5, w - 1, h - 1);
  }
  binarize(ctx, w, h, o.bg ?? '#0A070E');
  return c;
};

// Убираем сглаживание шрифта: каждый пиксель — либо фон, либо полный цвет.
export const binarize = (ctx: Ctx, w: number, h: number, bg: string) => {
  const d = ctx.getImageData(0, 0, w, h);
  const b = new THREE.Color(bg);
  const br = b.r * 255, bgG = b.g * 255, bb = b.b * 255;
  for (let i = 0; i < d.data.length; i += 4) {
    const r = d.data[i], g = d.data[i + 1], bl = d.data[i + 2];
    const dist = Math.abs(r - br) + Math.abs(g - bgG) + Math.abs(bl - bb);
    if (dist < 160) {
      d.data[i] = br;
      d.data[i + 1] = bgG;
      d.data[i + 2] = bb;
    } else {
      // доводим до полной яркости цвета
      const m = Math.max(r, g, bl, 1);
      const k = 255 / m;
      d.data[i] = Math.min(255, r * k);
      d.data[i + 1] = Math.min(255, g * k);
      d.data[i + 2] = Math.min(255, bl * k);
    }
    d.data[i + 3] = 255;
  }
  ctx.putImageData(d, 0, 0);
};

// Экран терминала: строки «текста» из блоков + опционально заголовок.
export const terminal = (seed: number, col: string, w = 48, h = 36, title?: string) => {
  const r = mulberry32(seed);
  const {c, ctx} = canvas(w, h);
  px(ctx, 0, 0, '#07050A', w, h);
  let y = 2;
  if (title) {
    px(ctx, 0, 0, col, w, 7);
    ctx.fillStyle = '#07050A';
    ctx.font = `8px ${FONT}`;
    ctx.textBaseline = 'top';
    ctx.fillText(title, 2, 0);
    y = 9;
  }
  for (; y < h - 2; y += 3) {
    let x = 2;
    while (x < w - 4) {
      const len = 1 + Math.floor(r() * 6);
      if (r() < 0.82) px(ctx, x, y, col, Math.min(len, w - 2 - x), 1);
      x += len + 1;
      if (r() < 0.12) break;
    }
  }
  return c;
};

// Небо: вертикальный градиент с полосами (как в 32 — смог), дизер внутри шейдера.
export const skyGradient = (top: string, mid: string, bottom: string, h = 64) => {
  const {c, ctx} = canvas(4, h);
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, top);
  g.addColorStop(0.55, mid);
  g.addColorStop(1, bottom);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 4, h);
  return c;
};

// Мягкое «облачко» для дыма/пара (альфа), процедурный шум.
export const puff = (seed: number, s = 32) => {
  const r = mulberry32(seed);
  const {c, ctx} = canvas(s, s);
  const d = ctx.createImageData(s, s);
  const blobs = Array.from({length: 7}, () => [range(r, 0.3, 0.7) * s, range(r, 0.3, 0.7) * s, range(r, 0.12, 0.3) * s]);
  for (let y = 0; y < s; y++)
    for (let x = 0; x < s; x++) {
      let a = 0;
      for (const [bx, by, br] of blobs) a += Math.max(0, 1 - Math.hypot(x - bx, y - by) / br);
      a = Math.min(1, a * 0.8);
      // квантуем альфу на 4 уровня: пиксельный дым, а не гауссово пятно
      a = Math.floor(a * 4) / 4;
      const i = (y * s + x) * 4;
      d.data[i] = d.data[i + 1] = d.data[i + 2] = 255;
      d.data[i + 3] = a * 255;
    }
  ctx.putImageData(d, 0, 0);
  return c;
};
