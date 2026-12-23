// Læser ølindekset (data/beers.json = på lager, data/sold.json = udsolgt) til rækker: {updated, cols, producers, shopIdx, rows}. rows er
// arrays i cols' rækkefølge – med fid sat sammen af skår + familienummer – så værktøjerne kan slå op med cols.indexOf('fid').
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
export function readBeers({ sold = true } = {}) {
  const J = f => JSON.parse(fs.readFileSync(path.join(ROOT, 'data', f), 'utf8')), a = J('beers.json'), rows = [];
  const cols = ['id', 'fid', ...a.cols.filter(c => !['id', 'fs', 'fn'].includes(c))];
  for (const j of sold ? [a, J('sold.json')] : [a]) { const ci = Object.fromEntries(j.cols.map((c, i) => [c, i])); for (let k = 0; k < j.n; k++) rows.push(cols.map(c => c === 'fid' ? j.data[ci.fs][k] + j.data[ci.fn][k] : j.data[ci[c]][k])); }
  return { updated: a.updated, cols, producers: a.producers, shopIdx: a.shopIdx, rows };
}
