// Prisvalget 1/6/12, Bedste køb (prikker = tæller) og Tilbud. Kør: node tools/test_priser.mjs
import fs from 'node:fs'; import path from 'node:path'; import { launch, context, BASE, ROOT, J, ok, slut } from './lib_browser.mjs';
const W = {}; for (const f of fs.readdirSync(path.join(ROOT, 'data/w'))) Object.assign(W, J('data/w/' + f));
const want = (x, n) => { const L = x.offers.filter(o => o.st).flatMap(o => [o.mk && o.mk > n ? null : o.p, ...(o.t || []).filter(t => t[0] <= n).map(t => t[1])]).filter(v => v != null); return L.length ? Math.min(...L) : null; };
const errs = [], b = await launch(), x = await context(b, { errs, viewport: { width: 1280, height: 900 } });
await Promise.all([(async () => {
  const p = await x.newPage(); await p.goto(BASE + '#/alle'); await p.waitForSelector('.qty button');
  for (const n of [1, 6, 12, 1]) {
    await p.locator('.qty button', { hasText: n === 1 ? '1 stk.' : new RegExp('^' + n + '$') }).first().click(); await p.waitForTimeout(500);
    const got = await p.evaluate(async () => { const { D } = await import('./js/data.js'), { price } = await import('./js/lib/price.js'); return D.beers.filter(w => w.s & 1).map(w => [w.id, price(w), w.sh && w.sh[0] && w.sh[0][1]]); });
    const f = got.filter(([id, v, s]) => { const w = want(W[id], n); return w != null && (Math.abs(v - w) > .02 || (Math.abs(s - w) > .02 && !W[id].offers.some(o => o.mk > n))); }); // butikker, der kun sælger større pakker, står med pakkens stykpris
    ok(!f.length, `${n} stk.: ${got.length} øl, ${f.length} med forkert pris ${f.slice(0, 5).map(y => y.join(' ') + ' ≠ ' + want(W[y[0]], n)).join(' | ')}`);
  }
  const news = await p.evaluate(async () => { const s = await import('./js/store.js'), c = await import('./js/comp.js'), d = await import('./js/data.js'); const w = d.D.beers.find(w => (w.s & 1) && w.b12 && w.p - w.b12.pm > 5); s.toggleWish(w.id, c.curPrice(w.id).p, 1); d.chooseQty(12); return s.wishNews(c.curPrice).drops.length; });
  ok(!news, 'et skift i prisvalget ligner ikke et prisfald på ønskelisten');
})(), ...['', 't=s', 'land=BE&g=tripel', 'q=neipa under 60 kr', 'butik=beershoppen', 'pmin=30&pmax=60'].map(async q => {
  const p = await x.newPage(); await p.goto(BASE + '#/bedste-koeb' + (q ? '?' + encodeURI(q) : '')); await p.waitForSelector('.vq-pt', { timeout: 10000 }).catch(() => { }); await p.waitForTimeout(700);
  const r = await p.evaluate(() => ({ t: [...document.querySelectorAll('p.small.muted, .muted')].map(e => e.textContent).find(t => /^[\d.]+ af [\d.]+ øl/.test(t)) || '', dots: document.querySelectorAll('.vq-pt').length, nan: document.querySelector('.vq-svg')?.outerHTML.includes('NaN'), rows: document.querySelectorAll('.wrow').length, sel: [...document.querySelectorAll('aside select')].map(s => +((s.selectedOptions[0]?.textContent.match(/\((\d+)\)$/) || [])[1] || 0)).filter(Boolean) }));
  const n = +((r.t.match(/^([\d.]+)/) || [])[1] || '0').replace(/\./g, '');
  ok(n > 0 && r.dots === Math.min(n, 3500) && !r.nan && r.rows > 0 && r.sel.every(v => v >= n), `Bedste køb [${q || 'uden filtre'}]: ${r.t} · prikker ${r.dots} · liste ${r.rows}`);
}), (async () => { const p = await x.newPage(); await p.goto(BASE + '#/tilbud'); await p.waitForSelector('.wrow'); await p.waitForTimeout(500); const t = await p.locator('main').innerText(); ok(/førpris|næstbilligst/i.test(t) && await p.locator('.wrow').count() > 20, 'Tilbud viser prisforskelle og butikkernes førpriser: ' + await p.locator('.wrow').count() + ' linjer'); })()]);
await b.close(); slut(errs);
