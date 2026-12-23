// Кадры для проверки: середина каждого шота.  node tools/shotframes.mjs ep-04 [доля]
import {build} from '../remotion/node_modules/esbuild/lib/main.js';
const f = process.argv[2].replace('-', ''), u = +(process.argv[3] ?? .6);
const r = await build({stdin: {contents: `export * from './src/film/${f}.ts'`, resolveDir: new URL('../remotion', import.meta.url).pathname}, bundle: true, format: 'esm', platform: 'node', write: false});
const m = await import('data:text/javascript;base64,' + Buffer.from(r.outputFiles[0].text).toString('base64'));
console.log(m.epShots.map((s) => Math.floor((5 + s.from + (s.to - s.from) * u) * 30)).join(' '));
