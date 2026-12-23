// Samler raw/*.jsonl til data/*.json. Kør: node scrape/assemble.mjs   (VIN_DATE=ÅÅÅÅ-MM-DD sætter datoen)
// Se DATAMODEL.md. Øl-id = hid(bryggeri + navnenøgle + år + størrelse), så det er det samme fra uge til uge.
import fs from 'node:fs';
import { hid } from '../js/lib/norm.js';
import { goodPrice } from '../js/lib/goodprice.js';
import { pickFinds, dealRank } from '../js/lib/picks.js';
import { windowFor } from '../js/lib/aging.js';
import { imgUrls } from '../js/lib/img.js';
import { writePages } from './pages.mjs';
import { fold, bkey, nkey, known, BRYG, STIL, STILE, LANDE, OMR } from './navne.mjs';
const J = (p, d) => { try { return JSON.parse(fs.readFileSync(p, 'utf8')); } catch (e) { if (d !== undefined) return d; throw e; } };
const W = (p, o) => fs.writeFileSync(p, JSON.stringify(o) + '\n');
const TODAY = process.env.VIN_DATE || new Date().toISOString().slice(0, 10), YEAR = +TODAY.slice(0, 4);
const PPL = 100, OWN_DROP = .20, OWN_MIN = 10, MARKET_DROP = .10, SPAN = 21; // reglerne står i DATAMODEL.md
const r2 = x => Math.round(x * 100) / 100, med = a => { const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const top = a => { const c = new Map(); for (const x of a) c.set(x, (c.get(x) || 0) + 1); return [...c].sort((x, y) => y[1] - x[1])[0]; };
const days = (a, b) => Math.round((new Date(b + 'T12:00') - new Date(a + 'T12:00')) / 864e5);

// ---- butikker og rå linjer ----
const CFG = J('scrape/butikker.json'), SHOPS = [...CFG.shops, ...J('scrape/butikker2.json', { shops: [] }).shops], SHOP = Object.fromEntries(SHOPS.map(s => [s.id, s]));
const PIN = Object.fromEntries(SHOPS.map(s => [s.id, J(`data/pins/${s.id}.json`, {})])); // { vare-id: { n, pr, st, z, ab, drop } }
const SAME = new Map(); for (const l of fs.readFileSync('tools/viden/samme.txt', 'utf8').split('\n')) if (l && !l.startsWith('#')) { const [b, k, t] = l.split('|').map(x => x.trim()); SAME.set(b + '|' + k, t); }
let R = []; const perShop = {};
for (const s of SHOPS) {
  const f = `raw/${s.id}.jsonl`; if (!fs.existsSync(f)) continue;
  const L = fs.readFileSync(f, 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l)).map(r => ({ ...r, ...(PIN[s.id][r.sid] || {}) })).filter(r => !r.drop);
  const K = J(`tools/cache/katalog/${s.id}.json`, null); perShop[s.id] = { date: (K && K.date) || TODAY, n: L.length, stock: L.filter(r => r.s).length }; R.push(...L);
}
// ---- bryggeriernes skrivemåde: listen i tools/viden/bryggerier.txt, ellers den oftest brugte ----
const nameOf = new Map(); { const v = new Map(); for (const r of R) if (r.pr) { const k = bkey(r.pr); if (!v.has(k)) v.set(k, []); v.get(k).push(r.pr); } for (const [k, a] of v) { const b = known(a[0]); nameOf.set(k, b ? b.n : top(a)[0]); } }
const coVotes = new Map();
for (const r of R) { if (r.pr) { r.bk = bkey(r.pr); r.pr = nameOf.get(r.bk); const b = known(r.pr); if (b) r.bk = bkey(b.n); } else r.bk = ''; if (r.co && r.bk) { if (!coVotes.has(r.bk)) coVotes.set(r.bk, []); if (!(SHOP[r.shop].fmt || '').startsWith('own:') || known(r.pr)) coVotes.get(r.bk).push(r.co); } }
const coOf = (bk, pr) => { const b = known(pr); if (b) return b.co; const v = coVotes.get(bk); if (!v || !v.length) return ''; const [c, n] = top(v); return n / v.length >= .6 ? c : ''; };
const INDU = /^(peroni|carlsberg|tuborg|heineken|corona|budweiser|bud|estrella|estrella damm|kozel|tennents|san miguel|stella artois|kronenbourg|asahi|sapporo|singha|chang|tiger|cobra|kingfisher|desperados|sol|moretti|birra moretti|grolsch|becks|bitburger|warsteiner|krombacher|holsten|royal unibrew|royal|ceres|albani|slots|faxe|thor|harboe|san miguel|kirin|tsingtao|efes|mythos|heineken|guinness)$/;
// ---- nøgler ----
for (const r of R) {
  let k = nkey(r.n); const bw = new Set(fold(r.pr).split(' ')), w = k.split(' ').filter(x => !bw.has(x)); if (w.length && w.join('') && !(w.length === 1 && w[0] === 'ba')) k = w.join(' ');
  if (/^(xmas|bryg|ipa|classic|)$/.test(k) && /^(juleøl|julebryg)/i.test(r.n)) k = 'xmas';
  r.k = SAME.get(r.pr + '|' + k) || k; r.y0 = r.y;
}
// skrivevarianter hos samme bryggeri: ens uden mellemrum, eller ét tegn forskel i et langt navn (aldrig forskellige tal)
const byB = new Map(); for (const r of R) { if (!byB.has(r.bk)) byB.set(r.bk, new Map()); const m = byB.get(r.bk); if (!m.has(r.k)) m.set(r.k, []); m.get(r.k).push(r); }
const lev1 = (a, b) => { if (Math.abs(a.length - b.length) > 1) return false; let i = 0; while (i < a.length && a[i] === b[i]) i++; let x = a.length - 1, y = b.length - 1; while (x >= i && y >= i && a[x] === b[y]) { x--; y--; } return x - i <= 0 && y - i <= 0; };
let joined = 0;
for (const [bk, m] of byB) if (bk) {
  const ks = [...m.keys()].sort((a, b) => m.get(b).length - m.get(a).length), sq = new Map(), dig = k => (k.match(/\d+/g) || []).join(',');
  for (const k of ks) { const s = k.replace(/ /g, ''), ab = med(m.get(k).map(r => r.ab).filter(x => x != null).concat(m.get(k).some(r => r.ab != null) ? [] : [0]));
    let t = sq.get(s) || (s.length >= 9 && [...sq].find(([x, v]) => x.length >= 9 && lev1(x, s) && dig(v.k) === dig(k) && (!v.ab || !ab || Math.abs(v.ab - ab) < .35)) || [])[1];
    if (t) { for (const r of m.get(k)) r.k = t.k; joined++; } else sq.set(s, { k, ab }); }
}
// ---- størrelse, hvor butikken ikke skriver den: fra samme øl i andre butikker, ellers bryggeriets sædvanlige (mærkes "zca") ----
const grp = new Map(); for (const r of R) { const g = r.bk + '|' + r.k; if (!grp.has(g)) grp.set(g, []); grp.get(g).push(r); }
const bz = new Map(); for (const r of R) if (r.z && r.bk) { if (!bz.has(r.bk)) bz.set(r.bk, []); bz.get(r.bk).push(r.z); }
for (const L of grp.values()) for (const r of L) if (!r.z) {
  const c = L.filter(x => x.z && (r.y == null || x.y == null || x.y === r.y)); const near = c.map(x => [Math.abs(Math.log(r.p / x.p)), x.z]).sort((a, b) => a[0] - b[0])[0];
  if (near && near[0] < .55) { r.z = near[1]; continue; }
  const v = bz.get(r.bk); if (v && v.length >= 3) { const [z, n] = top(v); if (n / v.length >= .7 && !/75|magnum/i.test(r.n)) { const ref = med(R.filter(x => x.bk === r.bk && x.z === z).map(x => x.p)); if (Math.abs(Math.log(r.p / ref)) < .8) { r.z = z; r.zca = 1; } } }
}
// ---- år: står året kun hos nogle butikker, og er der kun ét år, er det samme øl ----
for (const L of grp.values()) { const Y = new Set(L.map(r => r.y).filter(Boolean)); if (Y.size === 1) { const y = [...Y][0]; if (L.some(r => !r.y) && y >= YEAR - 1) for (const r of L) if (!r.y) r.y = y; } }
// ---- øl ----
const B = new Map();
for (const r of R) { const fid = hid((r.bk || '?') + '|' + r.k + (r.bk ? '' : '|' + (r.ab ?? ''))), id = hid(fid + '|' + (r.y || '') + '|' + (r.z || '')); if (!B.has(id)) B.set(id, { id, fid, L: [] }); B.get(id).L.push(r); }
const FAMR = new Map(); for (const b of B.values()) FAMR.set(b.fid, (FAMR.get(b.fid) || []).concat(b.L));
const PREV = {}; const dir = d => fs.existsSync(d) ? fs.readdirSync(d) : [];
for (const f of dir('data/w')) Object.assign(PREV, J('data/w/' + f)); const HIST = {}; for (const f of dir('data/h')) Object.assign(HIST, J('data/h/' + f));
const AWARD = J('scrape/medaljer.json', { m: [] }).m; const aKey = new Map(); for (const a of AWARD) { const b = known(a.b), bk = b ? bkey(b.n) : bkey(a.b); let k = nkey(a.n); const bw = new Set(fold(a.b).split(' ').concat(b ? fold(b.n).split(' ') : [])), w = k.split(' ').filter(x => !bw.has(x)); if (w.length && w.join('')) k = w.join(' '); k = SAME.get((b ? b.n : a.b) + '|' + k) || k; const q = bk + '|' + k; if (!aKey.has(q)) aKey.set(q, []); aKey.get(q).push(a); }
const beers = [], drop = { billig: 0, indu: 0, udsolgt: 0 }; let medals = 0;
for (const b of B.values()) {
  const L = b.L, inS = L.filter(r => r.s); if (!inS.length && !PREV[b.id]) { drop.udsolgt++; continue; }
  const F = inS.length ? inS : L, w = { id: b.id, fid: b.fid };
  w.pr = F[0].pr; w.n = top(F.map(r => r.n).sort((x, y) => (x.length > 60) - (y.length > 60) || y.length - x.length))[0]; w.y = F[0].y || null; w.z = F[0].z || null;
  // stil og manglende styrke deles af alle størrelser og årgange af samme øl
  const FL = FAMR.get(w.fid) || L;
  { const a = L.map(r => r.ab).filter(x => x != null), b = FL.map(r => r.ab).filter(x => x != null); w.ab = a.length ? top(a.map(x => Math.round(x * 10) / 10))[0] : b.length && Math.max(...b) - Math.min(...b) <= .5 ? top(b.map(x => Math.round(x * 10) / 10))[0] : null; }
  const V = {}; for (const r of FL) (r.st || []).forEach((g, i) => { V[g] = (V[g] || 0) + (i ? .4 : 1) * (['lager', 'ipa', 'stout', 'golden-ale', 'frugt-sour', 'juleoel', 'old-ale', 'porter'].includes(g) ? .8 : 1); });
  w.g = Object.entries(V).sort((x, y) => y[1] - x[1]).map(x => x[0]).slice(0, 2); if (w.g[1] && V[w.g[1]] < V[w.g[0]] * .5) w.g = w.g.slice(0, 1);
  const kb = known(w.pr); w.co = coOf(L[0].bk, w.pr) || (top(L.map(r => r.co).filter(Boolean)) || [''])[0]; w.r = kb && kb.r || '';
  if (w.co === 'BE' && w.g[0] === 'old-ale') w.g[0] = 'belgisk-staerk-moerk'; if (w.ab != null && w.ab <= .5 && !w.g.includes('alkoholfri')) w.g.unshift('alkoholfri');
  if (!w.g.length && kb && kb.trap) w.g = [w.ab >= 9.5 ? 'quadrupel' : 'belgisk-staerk-moerk'];
  if (w.g[0] === 'tripel' && (w.z >= 44 && w.z < 57 || !w.z) && !['BE', 'NL', 'DK', 'DE', 'IT', ''].includes(w.co) && !/tripel/i.test(w.n)) w.g = ['tipa']; // butikkernes "Triple" om store dåser er triple IPA
  w.c = w.g[0] === 'alkoholfri' && w.g[1] ? STIL[w.g[1]].color : w.g.length ? STIL[w.g[0]].color : 'a';
  w.hu = [...new Set(L.flatMap(r => r.hu || []))].slice(0, 8); w.ba = L.some(r => r.ba) || w.g[0] === 'ba-stout';
  w.o = [...new Set([...L.flatMap(r => r.o || []), w.ab != null && w.ab <= .5 ? 'alkfri' : '', kb && kb.trap ? 'trap' : '', w.ba ? 'ba' : '', w.z && L.every(r => r.zca || !r.z) ? 'zca' : ''].filter(Boolean))];
  // tilbud pr. butik: enkeltøl og kasser af samme øl lægges sammen
  const O = new Map(); for (const r of L.sort((x, y) => y.s - x.s || (x.mn || 1) - (y.mn || 1) || x.p - y.p)) {
    const o = O.get(r.shop), add = (n, p) => { if (n > 1 && p < o.p - .01) (o.t = o.t || []).push([n, p]); };
    if (!o) { const n = { s: r.shop, p: r.p, st: r.s, u: r.u, nm: r.tt, d: perShop[r.shop].date }; if (r.t) n.t = r.t.slice(); if (r.pn) n.pn = r.pn; if (r.mn) n.mk = r.mn; if (r.im) n.im = r.im; if (r.px) n.px = r.px; O.set(r.shop, n); }
    else if (r.s === o.st && r.mn && !o.mk) { add(r.mn, r.p); for (const [n, p] of r.t || []) add(n, p); } }
  w.offers = [...O.values()]; for (const o of w.offers) if (o.t) { const m = new Map(); for (const [n, p] of o.t) m.set(n, Math.min(p, m.get(n) ?? 1e9)); let bst = o.p; o.t = [...m].sort((x, y) => x[0] - y[0]).filter(([, p]) => p < bst - .01 && (bst = p, true)); if (!o.t.length) delete o.t; }
  // med på Ølish: mindst 100 kr. pr. liter (33 kr. for en ukendt størrelse), trappist eller lambic – ikke industribryggerier
  const full = Math.max(...w.offers.map(o => Math.max(o.p, o.pn || 0))), ppl = w.z ? full / w.z * 100 : full / 33 * 100, keep = kb && kb.trap || ['lambic', 'geuze', 'kriek'].includes(w.g[0]);
  if (INDU.test(fold(w.pr || w.n.split(' ')[0]))) { drop.indu++; continue; } if (ppl < PPL && !keep) { drop.billig++; continue; }
  const aw = (aKey.get(L[0].bk + '|' + L[0].k) || []).slice().sort((x, y) => y.y - x.y || y.m - x.m); if (aw.length) { w.aw = aw.map(({ c, y, m, k }) => ({ c, y, m, k })); w.md = Math.max(...aw.map(a => a.m)); medals++; } else w.md = 0;
  const dw = windowFor(STIL[w.g.find(g => g !== 'alkoholfri') || w.g[0]], w, YEAR); w.dw = dw;
  // dufte: butikken med flest duftord (bryggeriets egen tekst først), fyldt op med ord, som mindst to butikker nævner
  { const T = L.filter(r => r.ta && r.ta.length).sort((x, y) => ((SHOP[y.shop].fmt || '').startsWith('own') && y.ta.length > 2) - ((SHOP[x.shop].fmt || '').startsWith('own') && x.ta.length > 2) || y.ta.length - x.ta.length); if (T.length) { const cn = {}; for (const r of new Map(T.map(r => [r.shop, r])).values()) for (const a of r.ta) cn[a] = (cn[a] || 0) + 1; w.ta = [...new Set([...T[0].ta, ...Object.keys(cn).filter(a => cn[a] > 1)])].slice(0, 10); w.ta_s = T[0].shop; } }
  beers.push(w);
}
// øl, der er forsvundet fra butikkerne siden sidst: gemmes som udsolgte
const now = new Set(beers.map(w => w.id)); const newUrl = new Map(); for (const w of beers) for (const o of w.offers) newUrl.set(o.s + '|' + o.u, w.id);
const MOVED = J('data/moved.json', { map: {} }).map; let gone = 0;
for (const [id, d] of Object.entries(PREV)) if (!now.has(id)) { const to = (d.offers || []).map(o => newUrl.get(o.s + '|' + o.u)).find(Boolean); if (to) { MOVED[id] = to; continue; } const x = d.row; if (!x) continue; beers.push({ ...x, id, offers: d.offers.map(o => ({ ...o, st: 0 })), ta: d.taste, ta_s: d.taste_s, aw: d.aw, dw: d.dw, hu: d.hu || [] }); gone++; }
for (const k of Object.keys(MOVED)) { let t = MOVED[k], n = 0; while (MOVED[t] && n++ < 9) t = MOVED[t]; MOVED[k] = t; if (now.has(k)) delete MOVED[k]; }
// ---- priser ----
const at = (o, q) => { let p = o.mk && o.mk > q ? null : o.p, n = o.mk || 1; for (const [k, v] of o.t || []) if (k <= q && (p == null || v < p - .001)) { p = v; n = k; } return p == null ? null : { p, q: n }; };
const best = (O, q) => O.map(o => ({ o, ...(at(o, q) || {}) })).filter(x => x.p != null).sort((a, b) => a.p - b.p || a.q - b.q)[0];
for (const w of beers) {
  const S = w.offers.filter(o => o.st), O = S.length ? S : w.offers; const b1 = best(O, 1) || O.map(o => ({ o, p: o.p, q: o.mk })).sort((a, b) => a.p - b.p)[0], b6 = best(O, 6), b12 = best(O, 12);
  w.p = b1.p; w.pk = b1.q > 1 ? b1.q : 0; if (b12 && b12.p < w.p - .001) { w.pm = b12.p; w.pq = b12.q; } if (b6 && b6.p < w.p - .001) { w.p6 = b6.p; w.q6 = b6.q; }
  w.ps = S.length; w.s = S.length ? 1 : 0; const low = b12 || b1; if (S.length && low.o.pn && low.o.pn > low.p * 1.05) w.s |= 2;
  w.sh = S.map(o => [o.s, (at(o, 12) || o).p]).sort((a, b) => a[1] - b[1]); if (S.some(o => o.t || o.mk)) w.sx = S.map(o => [o.s, o.p, (at(o, 6) || o).p]);
  const H = HIST[w.id] = HIST[w.id] || {}; for (const o of S) (H[o.s] = H[o.s] || {})[TODAY] = (at(o, 12) || o).p;
  for (const s of Object.keys(H)) { for (const d of Object.keys(H[s])) if (days(d, TODAY) > 200) delete H[s][d]; if (!Object.keys(H[s]).length) delete H[s]; }
  w.gp = S.length ? goodPrice(S, H, TODAY).k : 0;
}
// ---- forventet pris: log(kr. pr. liter) = type + stil + hældning · styrke; w.xp = forventet pris for flasken ----
const V = beers.filter(w => w.s & 1 && w.z && w.z <= 80 && w.ab != null && w.g.length && !w.o.includes('zca')), ppl = w => (w.pm || w.p) / w.z * 100, REG = {};
for (const c of 'ilsubwmka') { const L = V.filter(w => w.c === c); if (L.length < 12) continue; const x = L.map(w => w.ab), y = L.map(w => Math.log(ppl(w))), mx = x.reduce((a, b) => a + b, 0) / x.length, my = y.reduce((a, b) => a + b, 0) / y.length; const sxx = x.reduce((a, v) => a + (v - mx) ** 2, 0), b = sxx ? Math.max(0, Math.min(.2, x.reduce((a, v, i) => a + (v - mx) * (y[i] - my), 0) / sxx)) : 0;
  const st = {}; for (const w of L) (st[w.g[0]] = st[w.g[0]] || []).push(Math.log(ppl(w)) - (my + b * (w.ab - mx))); REG[c] = { a: r2(my - b * mx), b: Math.round(b * 1e4) / 1e4, n: L.length, s: Object.fromEntries(Object.entries(st).map(([k, v]) => [k, r2(med(v) * v.length / (v.length + 6))])) }; }
for (const w of beers) { const r = REG[w.c]; if (r && w.z && w.ab != null && w.g.length) { const big = w.z >= 70 ? -.12 : w.z <= 34 ? .06 : 0; w.xp = Math.round(Math.exp(r.a + r.b * w.ab + (r.s[w.g[0]] || 0) + big) * w.z / 100); } }
// ---- tilbud ----
const deals = [], sales = [], finds = [], weekly = [];
for (const w of beers) if (w.s & 1) {
  const S = w.offers.filter(o => o.st).map(o => ({ o, ...(at(o, 12) || { p: o.p, q: o.mk }) })).sort((a, b) => a.p - b.p), H = HIST[w.id];
  for (const x of S) { const h = Object.entries(H[x.o.s] || {}).filter(([d]) => d !== TODAY && days(d, TODAY) <= 90); if (h.length < 3 || days(h.map(a => a[0]).sort()[0], TODAY) < SPAN) continue;
    const nh = med(h.map(a => a[1])), nb = Math.min(...Object.values(H).map(z => med(Object.values(z)))); if (x.p <= nh * (1 - OWN_DROP) && nh - x.p >= OWN_MIN && x.p <= nb * (1 - MARKET_DROP) && x === S[0]) { const d = { id: w.id, s: x.o.s, p: x.p, ...(x.q > 1 ? { q: x.q, p1: x.o.p } : {}), normal_here: nh, normal_best: nb, pct: Math.round((1 - x.p / nh) * 1000) / 10 }; deals.push(d); w.dl = d.pct; } }
  const a = S[0], b = S[1];
  if (a.o.pn && a.o.pn - a.p >= 8 && a.p <= a.o.pn * .85) sales.push({ id: w.id, s: a.o.s, p: a.p, before: a.o.pn, ...(a.q > 1 ? { q: a.q } : {}), pct: Math.round((1 - a.p / a.o.pn) * 1000) / 10, others: S.length - 1 });
  if (b) { const pct = (1 - a.p / b.p) * 100; if (pct >= 20 && pct <= 55 && b.p - a.p >= 10) finds.push({ id: w.id, s: a.o.s, p: a.p, ...(a.q > 1 ? { q: a.q } : {}), next: b.p, ...(b.q > 1 ? { nq: b.q } : {}), ns: b.o.s, pct: Math.round(pct * 10) / 10, n: S.length }); }
  for (const x of S) if (SHOP[x.o.s].super && x.o.pn > x.p) weekly.push({ id: w.id, s: x.o.s, p: x.p, pn: x.o.pn, unit: x.p, pct: Math.round((1 - x.p / x.o.pn) * 1000) / 10 });
}
const by = Object.fromEntries(beers.map(w => [w.id, w])); deals.sort((a, b) => dealRank(b, by[b.id]) - dealRank(a, by[a.id])); for (const L of [sales, finds, weekly]) L.sort((a, b) => b.pct - a.pct);
// ---- skriv ----
beers.sort((a, b) => a.id < b.id ? -1 : 1);
const shopIdx = SHOPS.filter(s => beers.some(w => w.offers.some(o => o.s === s.id))).map(s => s.id), si = Object.fromEntries(shopIdx.map((s, i) => [s, i]));
const COLS = ['id', 'fs', 'fn', 'n', 'pr', 'y', 'z', 'c', 'co', 'r', 'g', 'ab', 'p', 'pk', 'pm', 'pq', 'p6', 'q6', 'ps', 's', 'md', 'xp', 'dw', 'o', 'hu', 'dl', 'gp', 'sh', 'sx'];
const table = (L, prods) => { const pi = new Map(prods.map((p, i) => [p, i])); return { v: 1, updated: TODAY, n: L.length, cols: COLS, shopIdx, data: COLS.map(c => L.map(w => { switch (c) { case 'fs': return w.fid.slice(0, 2); case 'fn': return w.fid.slice(2); case 'pr': return pi.get(w.pr) ?? -1; case 'dw': return w.dw ? [w.dw.from, w.dw.to, w.dw.fresh ? 'f' : 'e'] : 0; case 'sh': return (w.sh || []).flatMap(([s, p]) => [si[s], p]); case 'sx': return w.sx ? w.sx.flatMap(([s, p, q]) => [si[s], p, q]) : 0; case 'c': case 'co': case 'r': case 'id': case 'n': return w[c] || ''; default: return w[c] ?? 0; } })) }; };
const prods = [...new Set(beers.map(w => w.pr).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'da')), IN = beers.filter(w => w.s & 1), OUT = beers.filter(w => !(w.s & 1));
W('data/beers.json', { ...table(IN, prods), producers: prods }); W('data/sold.json', table(OUT, prods));
for (const d of ['w', 'h', 'id']) { fs.rmSync('data/' + d, { recursive: true, force: true }); fs.mkdirSync('data/' + d, { recursive: true }); }
const slice = (L, f) => { const m = {}; for (const w of L) (m[f(w)] = m[f(w)] || []).push(w); return m; };
for (const [k, L] of Object.entries(slice(beers, w => w.fid.slice(0, 2)))) {
  W(`data/w/${k}.json`, Object.fromEntries(L.map(w => [w.id, { fid: w.fid, pr: w.pr, n: w.n, y: w.y, z: w.z, a: w.ab, offers: w.offers, ...(w.dw ? { dw: w.dw } : {}), ...(w.hu.length ? { hu: w.hu } : {}), ...(w.aw ? { aw: w.aw } : {}), ...(w.ta ? { taste: w.ta, taste_s: w.ta_s } : {}), row: { fid: w.fid, pr: w.pr, n: w.n, y: w.y, z: w.z, ab: w.ab, c: w.c, co: w.co, r: w.r, g: w.g, o: w.o, md: w.md, xp: w.xp } }])));
  W(`data/h/${k}.json`, Object.fromEntries(L.filter(w => HIST[w.id] && Object.keys(HIST[w.id]).length).map(w => [w.id, HIST[w.id]])));
}
for (const [k, L] of Object.entries(slice(beers, w => w.id.slice(0, 2)))) { const p = [...new Set(L.map(w => w.pr).filter(Boolean))]; W(`data/id/${k}.json`, { ...table(L, p), producers: p }); }
// billeder: ét pr. øl, fælles begyndelser lagt i tabel
{ const S = {}, P = []; const pi = new Map(); for (const w of beers) { const u = imgUrls(w.offers)[0]; if (!u) continue; const i = u.lastIndexOf('/') + 1, a = u.slice(0, i); if (!pi.has(a)) { pi.set(a, P.length); P.push(a); } S[w.id] = [pi.get(a), u.slice(i)]; w.im = u; } W('data/img.json', { v: 2, p: P, m: S }); }
W('data/moved.json', { updated: TODAY, map: MOVED });
W('data/deals.json', { updated: TODAY, rule: `På kassepris (laveste stykpris ved højst 12 stk.): mindst ${OWN_DROP * 100} % og ${OWN_MIN} kr. under butikkens normalpris (median 90 dage, fulgt i mindst ${SPAN} dage) og mindst ${MARKET_DROP * 100} % under laveste normalpris i alle butikker`, deals, sales_rule: 'Butikkens egen førpris: mindst 15 % og 8 kr. over prisen, og prisen er den laveste blandt butikker med øllen på lager', sales: sales.slice(0, 400), weekly_rule: 'Supermarkedernes egne tilbud på øl på lager', weekly, finds_rule: 'Én butik er 20–55 % (mindst 10 kr.) billigere end den næstbilligste butik med øllen på lager', finds: finds.slice(0, 400) });
const PR = {}; for (const w of beers) if (w.pr) { const e = PR[w.pr] = PR[w.pr] || { n: 0, co: w.co, r: w.r || null }; if (w.s & 1) e.n++; if (!e.co) e.co = w.co; } W('data/producers.json', { updated: TODAY, producers: PR });
// forsiden
{ const F = pickFinds(finds, by, 6), Dl = deals.slice(0, 8), val = IN.filter(w => w.xp && w.z && w.g.length && (w.pm || w.p) <= 400 && !w.o.includes('zca') && (w.md || w.ps > 1)).map(w => [w, 1 - (w.pm || w.p) / w.xp]).filter(x => x[1] > .1 && x[1] < .6).sort((a, b) => (b[1] + b[0].md * .06) - (a[1] + a[0].md * .06)); const pr1 = new Set(), vt = val.filter(([w]) => !pr1.has(w.pr) && pr1.add(w.pr)).slice(0, 8).map(x => x[0]);
  const mdl = IN.filter(w => w.md).sort((a, b) => b.md - a.md || (b.aw[0].y - a.aw[0].y) || b.ps - a.ps), pr2 = new Set(), mt = mdl.filter(w => !pr2.has(w.pr) && pr2.add(w.pr)).slice(0, 8), ts = [...IN].sort((a, b) => b.ps - a.ps || b.md - a.md), pr3 = new Set(), tt = ts.filter(w => !pr3.has(w.pr) && pr3.add(w.pr)).slice(0, 8);
  const ids = [...new Set([...F.map(f => f.id), ...Dl.map(d => d.id), ...vt.map(w => w.id), ...mt.map(w => w.id), ...tt.map(w => w.id)])], L = ids.map(i => by[i]), p = [...new Set(L.map(w => w.pr).filter(Boolean))]; W('data/home.json', { ...table(L, p), producers: p, finds: F, deals: Dl, value: vt.map(w => w.id), medal: mt.map(w => w.id), img: Object.fromEntries(L.filter(w => w.im).map(w => [w.id, w.im])) }); }
const oldM = J('data/meta.json', {}), dys = [...new Set([...(oldM.days || []), TODAY])].sort();
W('data/shops.json', { _comment: 'Skrives af scrape/assemble.mjs ud fra scrape/butikker.json og butikker2.json. fee = fragt, free_from = fri fragt fra (butikkens egne vilkår; null = ikke oplyst).', shops: SHOPS.filter(s => si[s.id] != null && IN.some(w => w.offers.some(o => o.s === s.id && o.st))).map(s => ({ id: s.id, name: s.name, url: s.url, type: s.kind[0].toUpperCase() + s.kind.slice(1), own: (s.fmt || '').startsWith('own:') ? s.fmt.slice(4) : undefined, fee: s.fee, free_from: s.free_from, checked: s.checked, note: s.note })), excluded: [...CFG.excluded, ...SHOPS.filter(s => perShop[s.id] && !IN.some(w => w.offers.some(o => o.s === s.id && o.st))).map(s => ({ id: s.id, name: s.name, url: s.url, why: 'Har ingen øl på lager i webshoppen lige nu.' })), ...(J('scrape/butikker2.json', { excluded: [] }).excluded || [])] });
W('data/meta.json', { updated: TODAY, build: new Date().toISOString().replace(/\D/g, '').slice(0, 14), shops: shopIdx.length, beers: beers.length, families: new Set(beers.map(w => w.fid)).size, producers: prods.length, in_stock: IN.length, multi: IN.filter(w => w.ps > 1).length, medals: IN.filter(w => w.md).length, deals: deals.length, sales: sales.length, finds: finds.length, reg: REG, days: dys, runs: (oldM.runs || 0) + (oldM.updated === TODAY ? 0 : 1), per_shop: perShop });
// blindsmagning: hvor ofte butikkerne nævner hver duft pr. stil|type (g) og pr. type (t), hvilke lande stilen brygges i (gl), og øvelser (ex):
// øl på lager med kendt stil, land og bryggeri og mindst fire dufte
{ const g = {}, t = {}, gl = {}, ex = [], add = (m, k, L) => { const e = m[k] = m[k] || { n: 0, a: {} }; e.n++; for (const a of L) e.a[a] = (e.a[a] || 0) + 1; };
  for (const w of IN) { const s0 = w.g[0]; if (!s0) continue; const k = s0 + '|' + w.c; if (w.ta && w.ta.length > 1) { add(g, k, w.ta); add(t, w.c, w.ta); } if (w.co) { const e = gl[k] = gl[k] || {}; e[w.co] = (e[w.co] || 0) + 1; }
    if (w.ta && w.ta.length > 3 && w.co && w.pr && !w.pk && s0 !== 'alkoholfri' && s0 !== 'juleoel' && (w.pm || w.p) <= 300) ex.push(w.id); }
  W('data/blind.json', { v: 2, updated: TODAY, g, t, gl, ex: ex.sort() }); console.log('blindsmagning:', Object.keys(g).length, 'stile,', ex.length, 'øvelser'); }
// stregkoder til scanneren (kun få butikker viser dem)
{ const map = {}; for (const r of R) if (r.ean) { const id = newUrl.get(r.shop + '|' + r.u); if (id) map[r.ean.padStart(13, '0')] = id; } W('data/gtin.json', { v: 1, updated: TODAY, map }); console.log('stregkoder:', Object.keys(map).length); }
console.log(`${beers.length} øl (${IN.length} på lager, ${OUT.length} udsolgte), ${new Set(IN.map(w => w.fid)).size} familier, ${prods.length} bryggerier, ${shopIdx.length} butikker`);
console.log(`i flere butikker: ${IN.filter(w => w.ps > 1).length} · tilbud ${deals.length}, førpris ${sales.length}, fund ${finds.length} · medaljer ${medals} · skrivevarianter samlet ${joined} · fravalgt`, drop);
const no = k => IN.filter(w => k(w)).length; console.log(`uden bryggeri ${no(w => !w.pr)} · land ${no(w => !w.co)} · stil ${no(w => !w.g.length)} · styrke ${no(w => w.ab == null)} · størrelse ${no(w => !w.z)} (anslået ${no(w => w.o.includes('zca'))}) · billede ${no(w => !w.im)}`);
console.log('typer', Object.fromEntries([...'ilsubwmka'].map(c => [c, no(w => w.c === c)])), 'regression', Object.fromEntries(Object.entries(REG).map(([k, v]) => [k, v.b])));
// siderne til Google: stil/ humle/ land/ oel/ + sitemap.xml
{ const kb = (f, k) => J(`data/kb/${f}.json`)[k]; console.log('sider til Google:', writePages({ root: '.', date: TODAY, beers: IN, kb: { stile: kb('stile', 'stile'), humle: kb('humle', 'humle'), countries: kb('countries', 'countries'), foods: kb('foods', 'foods') }, shops: SHOPS })); }
