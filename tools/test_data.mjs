// Data hænger sammen: priser, størrelser, stile, lande, medaljer og billeder – og intet fra ratingtjenester. Kør: node tools/test_data.mjs
import fs from 'node:fs'; import path from 'node:path'; import { ROOT, J, ok, slut } from './lib_browser.mjs'; import { readBeers } from './lib_beers.mjs';
const d = readBeers(), c = Object.fromEntries(d.cols.map((k, i) => [k, i])), live = d.rows.filter(r => r[c.s] & 1), M = J('data/meta.json');
const W = {}; for (const f of fs.readdirSync(path.join(ROOT, 'data/w'))) Object.assign(W, J('data/w/' + f));
const S = new Set(J('data/kb/stile.json').stile.map(x => x.id)), L = new Set(J('data/kb/countries.json').countries.map(x => x.id)), H = new Set(J('data/kb/humle.json').humle.map(x => x.id)), R = new Set(J('data/kb/regions.json').regions.map(x => x.id)), shops = new Set(J('data/shops.json').shops ? J('data/shops.json').shops.map(s => s.id) : J('data/shops.json').map(s => s.id));
const none = (t, L2, f = r => r[c.id] + ' ' + r[c.n]) => ok(!L2.length, t + (L2.length ? ` – ${L2.length}: ` + L2.slice(0, 4).map(f).join(' | ') : ''));
ok(live.length === M.in_stock && live.length > 4000, `${live.length} øl på lager = meta`); ok(shops.size === M.shops && M.shops >= 60, M.shops + ' butikker'); ok(new Set(d.rows.map(r => r[c.id])).size === d.rows.length, 'hvert id findes én gang');
none('alle øl har en side', d.rows.filter(r => !W[r[c.id]])); none('priserne er mellem 5 og 6.000 kr.', live.filter(r => !(r[c.p] >= 5 && r[c.p] <= 6000)), r => r[c.n] + ' ' + r[c.p]);
none('prisen på listen findes hos en butik på lager', live.filter(r => !W[r[c.id]].offers.some(o => o.st && Math.abs(o.p - r[c.p]) < .02)));
none('mængdeprisen er lavere end stykprisen', live.filter(r => r[c.pm] && r[c.pm] >= r[c.p])); none('ingen øl under 33 kr. pr. liter', live.filter(r => r[c.z] && (r[c.pm] || r[c.p]) / r[c.z] * 100 < 33), r => `${r[c.n]} ${r[c.pm] || r[c.p]}/${r[c.z]}cl`);
none('størrelser er mellem 10 og 600 cl', live.filter(r => r[c.z] && (r[c.z] < 10 || r[c.z] > 600)), r => r[c.n] + ' ' + r[c.z]); none('styrken er mellem 0 og 70 %', live.filter(r => r[c.ab] != null && (r[c.ab] < 0 || r[c.ab] > 70)), r => r[c.n] + ' ' + r[c.ab]);
none('stile findes i vidensbasen', d.rows.filter(r => r[c.g].some(g => !S.has(g)))); none('lande findes', d.rows.filter(r => r[c.co] && !L.has(r[c.co])), r => r[c.co]); none('egne findes', d.rows.filter(r => r[c.r] && !R.has(r[c.r])), r => r[c.r]); none('humle findes', d.rows.filter(r => (r[c.hu] || []).some(x => !H.has(x))));
none('butikker findes', Object.entries(W).filter(([, w]) => w.offers.some(o => !shops.has(o.s))), x => x[0]); none('links går til butikken', Object.entries(W).filter(([, w]) => w.offers.some(o => !/^https:\/\//.test(o.u))), x => x[0]);
none('medaljer er fra de tre konkurrencer', Object.values(W).filter(w => (w.aw || []).some(a => !/World Beer Cup|European Beer Star|Brussels Beer Challenge/.test(a.c) || ![1, 2, 3].includes(a.m) || a.y < 2022)), w => w.n);
const all = ['beers.json', 'home.json', 'deals.json', 'img.json', 'blind.json'].map(f => fs.readFileSync(path.join(ROOT, 'data', f), 'utf8')).join('') + JSON.stringify(W) + fs.readdirSync(path.join(ROOT, 'raw')).filter(f => f.endsWith('.jsonl')).map(f => fs.readFileSync(path.join(ROOT, 'raw', f), 'utf8')).join('');
none('intet fra Untappd, RateBeer eller BeerAdvocate', all.match(/.{0,40}(?:untappd|ratebeer|beeradvocate).{0,20}/gi) || [], x => x);
const long = Object.values(W).filter(w => JSON.stringify({ ...w, offers: 0, row: 0 }).length > 2500); none('ingen butikstekster gemt', long, w => w.n);
slut();
