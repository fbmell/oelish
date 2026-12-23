// Smagsprofil: ud fra de øl, brugeren selv har valgt – ønskelisten, kælderen og øl med 4–5 stjerner – findes øl, der ligner
// (samme type; fælles stil, region, land; samme prisleje). Ingen server: alt regnes i browseren ud fra beers.json.
import { price } from './price.js';
const DOWN = new Set(); // øl med 1–2 stjerner (trækker ned)

export function seeds(S, W) {
  const m = new Map(); const add = (id, wt, why) => { const w = W[id]; if (!w) return; const e = m.get(id) || { w, wt: 0, why }; e.wt += wt; m.set(id, e); };
  DOWN.clear();
  for (const [ref, r] of Object.entries(S.ratings || {})) { const b = (S.cellar || []).find(x => x.uid === ref); const id = b ? b.id : ref; if (!r.stars) continue; if (r.stars >= 4) add(id, r.stars === 5 ? 3 : 2, 'gav stjerner'); else if (r.stars <= 2 && W[id]) DOWN.add(id); }
  for (const b of S.cellar || []) if (b.id) add(b.id, 1.2, 'i kælderen');
  for (const id of S.wish || []) add(id, 1, 'på ønskelisten');
  for (const id of DOWN) m.delete(id);
  return [...m.values()];
}
const lp = w => Math.log(Math.max(20, price(w)) / ((w.z || 33) / 33));
function sim(a, b) {
  if (a.c !== b.c) return 0;
  let s = 0;
  if (a.g.length && b.g.length) { if (a.g[0] === b.g[0]) s += 3; else if (a.g.some(g => b.g.includes(g))) s += 1.5; }
  if (a.r && a.r === b.r) s += 2; else if (a.co && a.co === b.co) s += 0.8;
  if (!s) return 0;
  return s * Math.exp(-Math.abs(lp(a) - lp(b)) / 0.45); // prisleje: halv vægt ved ca. ±35 %
}
// Profil til visning: typer, stile, regioner og prisleje (vægtet)
export function profile(seedList, D) {
  const tally = f => { const t = {}; for (const { w, wt } of seedList) for (const k of [].concat(f(w))) if (k) t[k] = (t[k] || 0) + wt; return Object.entries(t).sort((a, b) => b[1] - a[1]).map(([k]) => k); };
  const ps = seedList.map(({ w }) => price(w)).filter(Boolean).sort((a, b) => a - b);
  const q = f => ps[Math.min(ps.length - 1, Math.floor(ps.length * f))];
  return { types: tally(w => w.c), stile: tally(w => w.g.slice(0, 1)).filter(g => D.stil[g]), regions: tally(w => w.r).filter(r => D.region[r]), lo: ps.length ? q(0.2) : null, hi: ps.length ? q(0.8) : null, n: seedList.length };
}
// Anbefalinger: på lager, ikke allerede valgt (heller ikke andre årgange af samme øl), højst to pr. bryggeri
export function similarTo(seedList, beers, n = 12, opt = {}) {
  if (!seedList.length) return [];
  const own = new Set(seedList.map(x => x.w.fid)); for (const id of DOWN) { const w = beers.find(x => x.id === id); if (w) own.add(w.fid); }
  const out = [];
  for (const c of beers) {
    if (!(c.s & 1) || own.has(c.fid) || (opt.maxPrice && price(c) > opt.maxPrice)) continue;
    let best = 0, from = null, tot = 0;
    for (const { w, wt } of seedList) { const s = sim(w, c) * wt; tot += s; if (s > best) { best = s; from = w; } }
    if (!best) continue;
    const bonus = (c.gp === 1 ? 0.6 : 0) + (c.dl ? 0.5 : 0) + (c.md ? 0.3 * c.md : 0) + (c.mp != null ? Math.max(-1, Math.min(1, c.mp / 30)) : 0);
    out.push({ w: c, s: best + 0.25 * tot + bonus, from });
  }
  out.sort((a, b) => b.s - a.s);
  const per = {}, fids = new Set(), res = [];
  for (const x of out) { if (fids.has(x.w.fid) || (per[x.w.pr] = (per[x.w.pr] || 0) + 1) > 2) continue; fids.add(x.w.fid); res.push(x); if (res.length >= n) break; }
  return res;
}
