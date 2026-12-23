// Gennemgår alle faste sider, 25 øl og hver 6. stil, humle, land og egn og melder tekst med null/undefined/NaN, "Noget gik galt",
// vandret overløb, konsolfejl og JS-fejl. Brug: node tools/scan_pages.mjs   (W=1280 giver computerbredde)
import { launch, context, BASE, J } from './lib_browser.mjs';
import { readBeers } from './lib_beers.mjs';
const d = readBeers(), c = Object.fromEntries(d.cols.map((k, i) => [k, i])), nth = (a, n) => a.filter((_, i) => i % n === 0);
const beers = nth(d.rows, Math.floor(d.rows.length / 25)).map(r => '/oel/' + r[c.id]);
const pr = d.producers;
const mdl = d.rows.filter(r => r[c.md]).slice(0, 2).map(r => '/oel/' + r[c.id]), multi = d.rows.filter(r => r[c.ps] >= 3), ex = J('data/blind.json').ex;
const routes = ['/', '/alle', '/alle?q=neipa%20under%2060%20kr', '/alle?t=u&sort=liter', '/tilbud', '/bedste-koeb', '/medaljer', '/stilarter', '/humle', '/kort', '/bryggerier', '/mad', '/mad?ret=' + J('data/kb/foods.json').foods[0].id, '/laer', '/laer/smag', '/quiz', '/forslag', '/tema', '/tema/juleoel', '/tema/julemad', '/tema/nytaar', '/tema/klassikere', '/butikker', '/om', '/kaelder',
  '/kaelder?tab=oenskeliste', '/kaelder?tab=noter', '/kaelder?tab=smag', '/kaelder?tab=vurderinger', '/kaelder?tab=data', '/smag/fri', '/smag/' + ex[0], '/eftersmag', '/venner', '/ven?n=Mikkel&i=mikkel01&k=12&a=2&g=neipa.45.4_geuze.40.2&c=DK.40.5&t=i.45.6', '/sammenlign', '/scan', '/blind', '/blind?tab=oev', '/dagens', '/delt?w=' + multi.slice(0, 3).map(r => r[c.id]).join(','),
  ...nth(J('data/kb/stile.json').stile, 6).map(g => '/stil/' + g.id), ...nth(J('data/kb/humle.json').humle, 6).map(g => '/humle/' + g.id), ...nth(J('data/kb/regions.json').regions, 8).map(r => '/region/' + r.id), ...nth(J('data/kb/countries.json').countries, 8).map(r => '/land/' + r.id), ...nth(pr, 60).map(x => '/bryggeri/' + encodeURIComponent(x)), ...mdl, ...beers];
const b = await launch(), bad = [], errs = [];
const wish = [0, 7, 19, 42, 77].map(i => multi[i % multi.length][c.id]);
const N = 4, work = async k => { // fire faner deler siderne
  const x = await context(b, { errs, viewport: { width: +(process.env.W || 390), height: 844 }, colorScheme: k % 2 ? 'dark' : 'light' }), p = await x.newPage();
  await p.goto(BASE); await p.evaluate(ids => localStorage.setItem('oelish.v1', JSON.stringify({ v: 1, wish: ids, ratings: Object.fromEntries(ids.map((i, n) => [i, { stars: 3 + n % 3, date: '2026-12-20' }])) })), wish);
  for (let i = k; i < routes.length; i += N) { const rt = routes[i];
    await p.goto('about:blank'); await p.goto(BASE + '#' + rt); await p.waitForSelector('main h1, main .empty, main .beers-layout, body > .sip h2, .ssn', { timeout: 9000 }).catch(() => bad.push(rt + ' :: intet indhold')); await p.waitForTimeout(350);
    const t = await p.evaluate(() => (document.querySelector('main')?.innerText || document.body.innerText) + '\n' + (document.querySelector('body > .sip')?.innerText || ''));
    const m = t.match(/.{0,40}\b(null|undefined|NaN|Infinity|\[object Object\])\b.{0,40}/); if (m) bad.push(rt + ' :: ' + m[0].replace(/\n/g, ' '));
    if (/Noget gik galt|Siden findes ikke/.test(t)) bad.push(rt + ' :: ' + t.slice(0, 120).replace(/\n/g, ' '));
    const w = t.replace(/Østerbro Vin|Li' Vin|Jysk Vin|\w+ Vin\b|hvide druer|vinfade|med druer|end pilsner|nærmere vin|Uhrskov Vine|Vin og øl|Vin, spiritus og øl|og druer/g, '').match(/.{0,30}\b(vin|vine|vinen|vinene|rødvin|druer|kritiker\w*|Vinish|appellation)\b.{0,30}/i); if (w && !/^\/(oel|laer|om|bryggeri)/.test(rt)) bad.push(rt + ' :: vinord: ' + w[0].replace(/\n/g, ' '));
    if (await p.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 2)) bad.push(rt + ' :: vandret overløb');
  } };
await Promise.all([0, 1, 2, 3].map(work));
console.log(routes.length, 'sider'); console.log([...new Set(bad)].join('\n') || 'ingen fund'); console.log([...new Set(errs)].join('\n') || 'ingen JS-fejl');
await b.close();
