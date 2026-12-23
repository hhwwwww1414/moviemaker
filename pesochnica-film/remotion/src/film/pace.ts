// Общее для быстрых серий (с 4-й): начала предложений, таймер, счётчик
import {P} from '../engine/palette';
import {clamp, lerp} from '../engine/rng';
import {Beat, Ctx, text} from './vui';
export const sentOf = (B: Beat[]) => (i: number, n: number) => {
  const b = B[i], ss = b.ss ?? [], p = b.say.split(/(?<=[.!?…])\s+/);
  if (n === 0) return b.t0;
  if (ss.length === p.length - 1) return ss[n - 1];
  const len = p.map((x) => x.length + 4), tot = len.reduce((a, x) => a + x, 0);
  return b.t0 + (len.slice(0, n).reduce((a, x) => a + x, 0) / tot) * (b.t1 - b.t0);
};
export const curve = (K: [number, number][], t: number) => { let i = 0; while (i < K.length - 1 && t >= K[i + 1][0]) i++; const a = K[i], b = K[i + 1]; return b ? lerp(a[1], b[1], clamp((t - a[0]) / (b[0] - a[0]))) : a[1]; };
export const timer = (c: Ctx, v: number, t: number, hotAt = 15) => {
  const s = Math.ceil(v - 0.001), hot = v <= hotAt, blink = hot && Math.floor(t * 6) % 2 === 0;
  text(c, `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`, 180, 41, 32, hot ? (blink ? '#FFE3C8' : P.signal) : P.bone, 'center', 2);
};
export const num = (n: number) => String(Math.round(n)).replace(/\B(?=(\d{3})+$)/g, ' ');
