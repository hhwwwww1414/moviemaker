// Пиксельный UI-слой (реф. 27, 28): окна-попапы, печатный текст, HUD «протокола».
// Рисуется на канвасе внутреннего разрешения 640×360 → идеально совпадает с пиксельной сеткой кадра.
import {P} from './palette';
import {clamp, mulberry32} from './rng';
import {FONT} from './tex';

type Ctx = CanvasRenderingContext2D;

export const typed = (text: string, k: number) => text.slice(0, Math.floor(clamp(k) * text.length + 0.0001));

// Чёткий текст: рисуем, затем убираем полупрозрачные пиксели сглаживания
const crispText = (ctx: Ctx, text: string, x: number, y: number, size: number, col: string, align: CanvasTextAlign = 'left', weight = 400) => {
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'top';
  ctx.fillStyle = col;
  ctx.fillText(text, Math.round(x), Math.round(y));
};

export const hardenAlpha = (ctx: Ctx) => {
  const {width: w, height: h} = ctx.canvas;
  const d = ctx.getImageData(0, 0, w, h);
  for (let i = 3; i < d.data.length; i += 4) {
    if (d.data[i] < 110) d.data[i] = 0;
    else {
      const a = d.data[i] / 255;
      d.data[i - 3] = Math.min(255, d.data[i - 3] / a);
      d.data[i - 2] = Math.min(255, d.data[i - 2] / a);
      d.data[i - 1] = Math.min(255, d.data[i - 1] / a);
      d.data[i] = 255;
    }
  }
  ctx.putImageData(d, 0, 0);
};

// Окно-попап: рамка, заголовок с кнопкой ×, тело — печатный текст
export const uiWindow = (
  ctx: Ctx,
  o: {x: number; y: number; w: number; title: string; lines: string[]; size?: number; col?: string; k: number; open: number; t: number; accentLine?: number},
) => {
  const col = o.col ?? P.signal;
  const size = o.size ?? 16;
  const lh = Math.round(size * 1.25);
  const h = 14 + 8 + o.lines.length * lh + 6;
  const open = clamp(o.open);
  if (open <= 0) return;
  // раскрытие окна по высоте, как в старых ОС
  const hh = Math.max(3, Math.round(h * open));
  const x = Math.round(o.x), y = Math.round(o.y + (h - hh) / 2);
  ctx.fillStyle = '#0A0510';
  ctx.fillRect(x, y, o.w, hh);
  ctx.fillStyle = col;
  ctx.fillRect(x, y, o.w, 1);
  ctx.fillRect(x, y + hh - 1, o.w, 1);
  ctx.fillRect(x, y, 1, hh);
  ctx.fillRect(x + o.w - 1, y, 1, hh);
  // тень-сдвиг (как у реф. 34 — красный offset)
  ctx.fillStyle = P.signalDeep;
  ctx.fillRect(x + 3, y + hh, o.w, 3);
  ctx.fillRect(x + o.w, y + 3, 3, hh);
  if (open < 1) return;
  // заголовок
  ctx.fillStyle = col;
  ctx.fillRect(x, y, o.w, 13);
  crispText(ctx, o.title, x + 4, y + 3, 8, '#0A0510');
  // кнопка ×
  ctx.fillStyle = '#0A0510';
  ctx.fillRect(x + o.w - 12, y + 2, 9, 9);
  ctx.fillStyle = P.cyan;
  for (let i = 0; i < 5; i++) {
    ctx.fillRect(x + o.w - 10 + i, y + 4 + i, 1, 1);
    ctx.fillRect(x + o.w - 6 - i, y + 4 + i, 1, 1);
  }
  // тело
  const total = o.lines.reduce((a, l) => a + l.length, 0);
  let shown = Math.floor(clamp(o.k) * total);
  o.lines.forEach((ln, i) => {
    const part = ln.slice(0, Math.max(0, shown));
    shown -= ln.length;
    const c = i === (o.accentLine ?? -1) ? P.bone : col;
    crispText(ctx, part, x + 6, y + 17 + i * lh, size, c);
    // курсор
    if (part.length < ln.length && part.length > 0 || (i === o.lines.length - 1 && part.length === ln.length && Math.floor(o.t * 3) % 2)) {
      ctx.font = `${size}px ${FONT}`;
      const cw = ctx.measureText(part).width;
      ctx.fillStyle = P.bone;
      ctx.fillRect(Math.round(x + 7 + cw), y + 17 + i * lh + 2, Math.max(2, size / 3), size - 3);
    }
  });
};

// Крупная титровая надпись с пиксельной тенью и глитч-сдвигом
export const uiTitle = (ctx: Ctx, text: string, x: number, y: number, o: {size: number; col?: string; k?: number; align?: CanvasTextAlign; t: number; glitch?: number; shadow?: string}) => {
  const s = typed(text, o.k ?? 1);
  const r = mulberry32(Math.floor(o.t * 20));
  const gx = (o.glitch ?? 0) > 0 && r() < (o.glitch ?? 0) ? Math.round((r() - 0.5) * 8) : 0;
  crispText(ctx, s, x + 2, y + 2, o.size, o.shadow ?? P.signalDeep, o.align ?? 'left');
  crispText(ctx, s, x + gx, y, o.size, o.col ?? P.bone, o.align ?? 'left');
};

// HUD в верхней/нижней полосах леттербокса: «протокол» и тайм-код
export const uiHud = (ctx: Ctx, t: number, label: string, step: string, barH: number) => {
  const yTop = Math.round(barH / 2 - 4);
  crispText(ctx, 'ОКО://ПРОТОКОЛ', 14, yTop, 8, P.signal);
  ctx.font = `8px ${FONT}`;
  const lw = ctx.measureText('ОКО://ПРОТОКОЛ').width;
  crispText(ctx, label, 14 + lw + 10, yTop, 8, '#8A7F96');
  const tc = `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(Math.floor(t % 60)).padStart(2, '0')}:${String(Math.floor((t * 30) % 30)).padStart(2, '0')}`;
  crispText(ctx, tc, 626, yTop, 8, '#8A7F96', 'right');
  if (Math.floor(t * 2) % 2) {
    ctx.fillStyle = P.signal;
    ctx.fillRect(570, yTop + 3, 5, 5);
  }
  crispText(ctx, step, 320, 360 - barH / 2 - 8, 16, '#B9AFC4', 'center');
};
