// Отдаёт звуку точные моменты монтажа из ep01.ts (единый источник тайминга)
import {build} from '../remotion/node_modules/esbuild/lib/main.js';
import {writeFileSync} from 'node:fs';
const r = await build({stdin: {contents: "export {MARKS,CLICKS,HITS,EP_S} from './src/film/ep01.ts'", resolveDir: new URL('../remotion', import.meta.url).pathname}, bundle: true, format: 'esm', platform: 'node', write: false});
globalThis.document = undefined;
const m = await import('data:text/javascript;base64,' + Buffer.from(r.outputFiles[0].text).toString('base64'));
writeFileSync(new URL('../audio/marks.json', import.meta.url), JSON.stringify({...m.MARKS, CLICKS: m.CLICKS, HITS: m.HITS, EP_S: m.EP_S}, null, 1));
console.log(m.MARKS);
