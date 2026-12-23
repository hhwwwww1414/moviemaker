// Отдаёт звуку точные моменты монтажа (единый источник тайминга):  node tools/marks.mjs [ep-01|ep-02|…]
import {build} from '../remotion/node_modules/esbuild/lib/main.js';
import {writeFileSync} from 'node:fs';
const ep = process.argv[2] ?? 'ep-01', file = ep.replace('-', '');
const r = await build({stdin: {contents: `export * from './src/film/${file}.ts'`, resolveDir: new URL('../remotion', import.meta.url).pathname}, bundle: true, format: 'esm', platform: 'node', write: false});
globalThis.document = undefined;
const m = await import('data:text/javascript;base64,' + Buffer.from(r.outputFiles[0].text).toString('base64'));
writeFileSync(new URL(`../audio/marks-${ep}.json`, import.meta.url), JSON.stringify({...m.MARKS, CLICKS: m.CLICKS, HITS: m.HITS, EP_S: m.EP_S}, null, 1));
console.log(ep, m.EP_S.toFixed(2), 'с');
