// Токены палитры «Flanders Neon Noir». Значения — sRGB hex.
// Основа взята из замеров референсов 30–35 (тёмная база, медианная яркость 0.05–0.11,
// локальные практические источники), насыщенность поднята на ~25–35 % по брифу.
export const P = {
  // база
  void: '#06050A', // фон / дальний туман, никогда не чистый #000
  ink: '#120E1A',
  night: '#141C33', // холодная тень
  dusk: '#2A1F45', // фиолетовый полутон
  concrete: '#4A4550',
  concreteLight: '#7A7280',
  rust: '#7A3B22',
  wood: '#5C3A24',
  bone: '#F4EAD2', // UI-текст, блики
  // свет
  ember: '#FF6A1A', // тёплый практический (лампы, огонь)
  amber: '#FFB43A',
  signal: '#FF1F45', // красный ИИ — главный акцент угрозы
  signalDeep: '#7A0820',
  cyan: '#18E4FF', // холодный ИИ / «одобрено»
  teal: '#0FB59E',
  magenta: '#FF2BD6',
  acid: '#8CFF3F', // редкий третий акцент
  moon: '#5A7CFF', // лунный/небесный заполняющий
  // кожа / ткань
  skin: '#C98A68',
  skinDark: '#8B5640',
  cloth1: '#23202B',
  cloth2: '#3B2F4A',
  cloth3: '#1F3346',
  cloth4: '#4B2A2A',
} as const;

export type PaletteKey = keyof typeof P;

export const hexToRgb = (h: string): [number, number, number] => {
  const n = parseInt(h.slice(1), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
};
// sRGB → linear (для цветов, которые уходят в шейдер/инстансы напрямую)
export const toLin = (c: number) => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
export const hexLin = (h: string): [number, number, number] => {
  const [r, g, b] = hexToRgb(h);
  return [toLin(r), toLin(g), toLin(b)];
};
