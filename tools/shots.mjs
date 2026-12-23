// Skærmbilleder: node tools/shots.mjs <mappe> <mobil|pc>[:dark] <rute …>   ruter skrives uden / forrest, forsiden er . (fx: node tools/shots.mjs s pc . tilbud)
import { launch, context, BASE } from './lib_browser.mjs'; import fs from 'node:fs';
const [dir, m, ...A] = process.argv.slice(2), R = A.map(r => '/' + (r === '.' ? '' : r)), [kind, th] = m.split(':'); fs.mkdirSync(dir, { recursive: true });
const b = await launch(), x = await context(b, { images: true, viewport: kind === 'pc' ? { width: 1280, height: 900 } : { width: 390, height: 844 }, colorScheme: th || 'light' });
await Promise.all(R.map(async r => { const p = await x.newPage(); await p.goto(BASE + '#' + r); await p.waitForTimeout(2600); const f = `${dir}/${kind}${th ? '-' + th : ''}${r.replace(/[^a-z0-9-]+/gi, '_')}.png`; await p.screenshot({ path: f, fullPage: !!process.env.FULL }); console.log(f); }));
await b.close();
