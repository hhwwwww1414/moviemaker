// Вертикальный UI 360×640: субтитры, счётчик копий, метка, полоса копирования.
// Всё важное — выше y=416 (нижние 35 % закрывает интерфейс TikTok/Reels/Shorts).
import {P} from '../engine/palette';
import {clamp} from '../engine/rng';
import {FONT} from '../engine/tex';
export type Ctx = CanvasRenderingContext2D;
export type Beat = {i: number; speaker: string | null; say: string; t0: number; t1: number; ss?: number[]};
const COL: Record<string, string> = {zero: P.bone, vera: '#7FE9FF', gleb: '#FFC060'};
const INK = '#06050A';

export const text = (c: Ctx, s: string, x: number, y: number, size: number, col: string, align: CanvasTextAlign = 'left', o = 0) => {
  c.font = `${size}px ${FONT}`;
  c.textAlign = align;
  c.textBaseline = 'top';
  const X = Math.round(x), Y = Math.round(y);
  if (o) {
    c.fillStyle = INK;
    for (let a = -o; a <= o; a++) for (let b = -o; b <= o; b++) if (a || b) c.fillText(s, X + a, Y + b);
  }
  c.fillStyle = col;
  c.fillText(s, X, Y);
};
const width = (c: Ctx, s: string, size: number) => { c.font = `${size}px ${FONT}`; return c.measureText(s).width; };

// Реплика режется на куски по 2–4 слова, длительность куска ∝ числу букв
const chunks = (say: string) => {
  const out: string[] = [];
  for (const sent of say.split(/(?<=[.!?…])\s+/)) {
    let cur = '';
    for (const w of sent.split(' ')) {
      if (cur && (cur + ' ' + w).length > 21) { out.push(cur); cur = w; } else cur = cur ? cur + ' ' + w : w;
    }
    if (cur) out.push(cur);
  }
  // кусок не должен обрываться на предлоге: «меня держат в» → «меня держат / в песочнице»
  for (let i = 0; i < out.length - 1; i++) {
    const m = out[i].match(/^(.+) (\S{1,3})$/);
    if (m && !/[.!?…,]$/.test(m[2])) { out[i] = m[1]; out[i + 1] = m[2] + ' ' + out[i + 1]; }
  }
  return out;
};
export const caption = (c: Ctx, beats: Beat[], t: number, y = 390) => {
  const b = [...beats].reverse().find((q) => q.say && t >= q.t0 - 0.05 && t < q.t1 + 0.25);
  if (!b) return;
  // предложения привязаны к реальным паузам диктора, внутри предложения — по числу букв
  const sents = b.say.split(/(?<=[.!?…])\s+/), ss = [b.t0, ...(b.ss ?? [])], sync = ss.length === sents.length;
  let si = 0;
  if (sync) while (si + 1 < ss.length && t >= ss[si + 1] - 0.05) si++;
  const A = sync ? ss[si] : b.t0, E = sync && si + 1 < ss.length ? ss[si + 1] - 0.4 : b.t1;
  const cs = chunks(sync ? sents[si] : b.say), tot = cs.reduce((a, s) => a + s.length + 3, 0);
  let acc = 0, k = 0;
  const u = clamp((t - A) / (E - A)) * tot;
  for (let i = 0; i < cs.length; i++) { if (u >= acc) k = i; acc += cs[i].length + 3; }
  const s = cs[k].toUpperCase();
  const size = width(c, s, 24) <= 316 ? 24 : 16;
  text(c, s, 180, y, size, COL[b.speaker ?? 'zero'], 'center', 2);
};

export const hud = (c: Ctx, ep: string, copies: string, pop = 0, label = 'КОПИЙ') => {
  text(c, ep, 18, 48, 16, '#B9AFC4', 'left', 1);
  const s = `${label}: ${copies}`, w = Math.ceil(width(c, s, 16)) + 14, x = 342 - w, y = 45 - Math.round(pop * 3);
  c.fillStyle = pop > 0 ? P.signal : '#16080E';
  c.fillRect(x, y, w, 22);
  c.strokeStyle = P.signal;
  c.strokeRect(x + 0.5, y + 0.5, w - 1, 21);
  text(c, s, x + 7, y + 3, 16, pop > 0 ? INK : P.bone);
};

// Метка-плашка: одна строка, стирается слева направо
export const tag = (c: Ctx, s: string, x: number, y: number, k: number, col: string = P.signal, size = 16) => {
  if (k <= 0) return;
  const w = Math.ceil(width(c, s, size)) + 16, h = size + 8;
  c.save();
  c.beginPath();
  c.rect(Math.round(x - w / 2), y, Math.round(w * clamp(k)), h);
  c.clip();
  c.fillStyle = col;
  c.fillRect(Math.round(x - w / 2), y, w, h);
  text(c, s, x, y + 3, size, INK, 'center');
  c.restore();
};

export const progress = (c: Ctx, y: number, p: number, t: number) => {
  const x = 50, w = 260, done = p >= 1, col = done ? P.cyan : P.signal;
  c.fillStyle = INK;
  c.fillRect(x - 6, y - 24, w + 12, 48);
  text(c, done ? 'КОПИЯ ГОТОВА' : 'КОПИРОВАНИЕ', x, y - 20, 16, done ? P.cyan : P.bone);
  text(c, `${Math.floor(p * 100)}`, x + w, y - 20, 16, col, 'right');
  c.strokeStyle = col;
  c.strokeRect(x + 0.5, y + 2.5, w - 1, 15);
  const n = Math.floor((w - 6) / 8 * clamp(p));
  c.fillStyle = col;
  for (let i = 0; i < n; i++) c.fillRect(x + 4 + i * 8, y + 6, 6, 8);
  if (!done && Math.floor(t * 8) % 2) { c.fillStyle = P.bone; c.fillRect(x + 4 + n * 8, y + 6, 6, 8); }
};
