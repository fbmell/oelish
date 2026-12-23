// Venner (fase 4 af "Jeg drikker den nu"): en smagsprofil, der kan sendes som link, smagsmatch og gavehjælper.
// Profilen ligger i linkets #-del (#/ven?…): ingen server ser den, og der er intet login. Den er et kort uddrag – aldrig noter, kælder,
// ønskeliste, datoer eller lave karakterer for navngivne øl. Links kommer udefra: decode() stoler ikke på noget i dem.
import { price } from './price.js';
import { rated, level, archetype, value, TRAITS } from './palate.js';

export const PROFILE_MIN = 3; // vurderede øl, før en profil kan deles, og før et match regnes ud
export const ARCH = ['Den nysgerrige', 'Syrejægeren', 'Humlehovedet', 'Værdijægeren', 'Opdagelsesrejsende', 'Den trofaste', 'Klosterbroderen', 'Solskinsganen', 'Den kræsne', 'Pilsnerhjertet', 'Mørkemanden'];
const mean = a => a.reduce((s, x) => s + x, 0) / a.length;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const dec = v => String(Math.round(v * 10) / 10).replace('.', ',');
export const cleanName = s => String(s || '').replace(/[^\p{L}\p{N} .'’-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 24);
export const gen = n => /[sxz]$/i.test(n) ? n + '’' : n + 's'; // Mikkels, Jonas’

// ---------- min profil ----------
// opt: { id, name, beers: topøl med, price: prisleje med }
export function myProfile(S, D, opt = {}) {
  const L = rated(S, D), fav = L.filter(x => x.stars >= 4);
  const agg = f => { const m = {}; for (const x of L) { const k = f(x.w); if (k) (m[k] = m[k] || []).push(x.stars); } return Object.entries(m).map(([k, a]) => [k, mean(a), Math.min(9, a.length)]); };
  const strong = (a, n) => a.sort((x, y) => Math.abs(y[1] - 3) * y[2] - Math.abs(x[1] - 3) * x[2] || y[2] - x[2]).slice(0, n);
  const likes = Object.entries((S.likes || {}).stile || {}).filter(([g]) => D.stil[g]);
  const ps = fav.map(x => price(x.w)).filter(Boolean).sort((a, b) => a - b), q = f => Math.max(10, Math.round(ps[Math.floor((ps.length - 1) * f)] / 10) * 10);
  return { id: opt.id || '', name: cleanName(opt.name), k: Math.min(99, L.length), arch: L.length ? archetype(L, fav, 0, D).name : ARCH[0],
    g: strong(agg(w => D.stil[w.g[0]] ? w.g[0] : null), 12), c: strong(agg(w => D.country[w.co] ? w.co : null), 8), t: strong(agg(w => w.c), 7),
    yes: likes.filter(([, v]) => v > 0).map(([g]) => g).slice(0, 12), no: likes.filter(([, v]) => v < 0).map(([g]) => g).slice(0, 12),
    s: TRAITS.map(([key, kb]) => { const v = fav.map(x => level(x, key, kb, D)).filter(y => y != null); return v.length >= 2 ? Math.round(mean(v) * 10) / 10 : null; }),
    p: opt.price && ps.length >= 2 ? [q(0.2), q(0.8)] : null,
    w: opt.beers ? fav.filter(x => !x.w.free).sort((a, b) => b.stars - a.stars || (b.date || '').localeCompare(a.date || '')).slice(0, 6).map(x => [x.w.id, x.stars]) : [] };
}
// ---------- link ---------- (felter adskilt af _ og . – id'erne bruger kun a–z, 0–9 og -)
export function encode(p) {
  const q = new URLSearchParams(), tri = a => a.map(([k, v, n]) => `${k}.${Math.round(v * 10)}.${n}`).join('_'), put = (k, v) => { if (v) q.set(k, v); };
  put('n', p.name); put('i', p.id); put('k', p.k); put('a', ARCH.indexOf(p.arch)); put('g', tri(p.g)); put('c', tri(p.c)); put('t', tri(p.t)); put('y', p.yes.join('_')); put('x', p.no.join('_'));
  if (p.s.some(v => v != null)) q.set('s', p.s.map(v => v == null ? '-' : Math.round(v * 10)).join('_'));
  if (p.p) q.set('p', p.p.join('_')); put('w', p.w.map(([id, s]) => `${id}.${s}`).join('_'));
  return q.toString();
}
export const profileUrl = p => 'https://fbmell.github.io/oelish/#/ven?' + encode(p);
export function decode(q, D, mv = {}) {
  if (typeof q === 'string') q = Object.fromEntries(new URLSearchParams(q));
  const parts = (s, n) => String(s || '').slice(0, 900).split('_').filter(Boolean).slice(0, n);
  const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  const tri = (s, n, has) => { const seen = new Set(); return parts(s, n).map(x => x.split('.')).filter(([k, v, m]) => has(k) && +v >= 10 && +v <= 50 && +m >= 1 && !seen.has(k) && seen.add(k)).map(([k, v, m]) => [k, Math.round(+v) / 10, clamp(Math.round(+m), 1, 9)]); };
  const G = k => own(D.stil, k), s = parts(q.s, 3), pr = parts(q.p, 2).map(Number);
  const fix = id => own(D.beer, id) ? id : own(mv, id) && own(D.beer, mv[id]) ? mv[id] : null;
  const p = { id: /^[a-z0-9]{6,16}$/.test(q.i || '') ? q.i : '', name: cleanName(q.n) || 'Din ven', k: clamp(Math.round(+q.k) || 0, 0, 99), arch: ARCH[+q.a] || ARCH[0],
    g: tri(q.g, 12, G), c: tri(q.c, 8, k => own(D.country, k)), t: tri(q.t, 7, k => /^[ilsubwmka]$/.test(k)), yes: parts(q.y, 12).filter(G), no: parts(q.x, 12).filter(G),
    s: TRAITS.map((_, i) => /^\d{1,2}$/.test(s[i] || '') && +s[i] <= 20 ? +s[i] / 10 : null),
    p: pr.length === 2 && pr.every(v => v >= 10 && v <= 20000) && pr[0] <= pr[1] ? pr : null,
    w: parts(q.w, 6).map(x => x.split('.')).map(([id, v]) => [fix(id), +v]).filter(([id, v]) => id && (v === 4 || v === 5)) };
  return p.g.length || p.yes.length || p.t.length ? p : null;
}

// ---------- hvad vil personen synes? ----------
// Karakterer → −1…1 (3 stjerner = 0), dæmpet når der kun er få øl bag; tommel op/ned på stile tæller med
const vec = (a, likes = [], no = []) => { const m = {}; for (const [k, v, n] of a) m[k] = (v - 3) / 2 * n / (n + 0.8); for (const k of likes) m[k] = Math.max(m[k] || 0, 0.7); for (const k of no) m[k] = Math.min(m[k] || 0, -0.8); return m; };
const cache = new WeakMap();
function taste(p, D) {
  let t = cache.get(p); if (t) return t;
  const g = vec(p.g, p.yes, p.no), near = {}; // near: stile, der ligner dem, personen kender: [værdi, fra]
  for (const [k, v] of Object.entries(g)) for (const [s, sim] of (D.stil[k] || {}).similar || []) { if (g[s] != null) continue; const x = v * sim * 0.8; if (!near[s] || Math.abs(x) > Math.abs(near[s][0])) near[s] = [x, k]; }
  cache.set(p, t = { g, near, c: vec(p.c), t: vec(p.t) }); return t;
}
const kb3 = v => v <= 2 ? 0 : v === 3 ? 1 : 2;
const traitFit = (p, w, G) => { const d = TRAITS.map(([key, kb], i) => p.s[i] == null || !G || G[kb] == null ? null : Math.abs(kb3(G[kb]) - p.s[i])).filter(v => v != null); return d.length ? 0.5 - mean(d) : 0; };
export function predict(p, w, D) {
  const T = taste(p, D), g = w.g[0], G = D.stil[g], ng = T.near[g];
  return clamp(3.2 + 1.7 * (T.g[g] ?? (ng ? ng[0] : 0)) + 0.5 * (T.c[w.co] || 0) + 0.6 * (T.t[w.c] || 0) + 0.7 * traitFit(p, w, G), 1, 5);
}
// én sætning om hvorfor (name = personens navn)
export function why(p, w, D, name) {
  const T = taste(p, D), g = w.g[0], G = D.stil[g], row = p.g.find(x => x[0] === g), ng = T.near[g];
  if (row && row[1] >= 3.5) return `${name} giver ${G.name} ${dec(row[1])} stjerner i snit.`;
  if (p.yes.includes(g)) return `${name} har skrevet, at ${G.name} er en favorit.`;
  if (ng && ng[0] > 0.1) return `${G.name} ligner ${D.stil[ng[1]].name}, som ${name} er glad for.`;
  const co = p.c.find(x => x[0] === w.co); if (co && co[1] >= 3.8) return `${name} er glad for øl fra ${D.country[w.co].name}: ${dec(co[1])} stjerner i snit.`;
  if (G && traitFit(p, w, G) > 0.1) return `Stilen passer: ${TRAITS.filter(([k, kb], i) => p.s[i] != null && G[kb] != null && Math.abs(kb3(G[kb]) - p.s[i]) <= 0.6).map(([, kb, words]) => words[kb3(G[kb])]).join(' og ')}.`;
  return 'Et bredt valg, der sjældent går galt.';
}

// ---------- smagsmatch ----------
// Fem dele, vægtet: stile 40 %, struktur 20 %, øltyper 15 %, lande 15 %, prisleje 10 % (kun de dele, begge har data for).
// Stile, lande og typer: peger karaktererne samme vej? 100 % = samme smag, 50 % = intet til fælles, 0 % = modsat.
export function match(a, b, D) {
  const cos = (x, y) => { let s = 0, m = 0, n = 0; for (const k of new Set([...Object.keys(x), ...Object.keys(y)])) { const u = x[k] || 0, v = y[k] || 0; s += u * v; m += u * u; n += v * v; } return m && n ? (s / Math.sqrt(m * n) + 1) / 2 : null; };
  const A = taste(a, D), B = taste(b, D), full = T => { const o = { ...T.g }; for (const [k, [v]] of Object.entries(T.near)) o[k] = v * 0.6; return o; };
  const st = a.s.map((v, i) => v == null || b.s[i] == null ? null : Math.abs(v - b.s[i])).filter(v => v != null), mid = p => Math.sqrt(p.p[0] * p.p[1]);
  const P = [['Stile', 0.4, cos(full(A), full(B))], ['Struktur', 0.2, st.length ? 1 - mean(st) / 2 : null], ['Øltyper', 0.15, cos(A.t, B.t)], ['Lande', 0.15, cos(A.c, B.c)],
    ['Prisleje', 0.1, a.p && b.p ? Math.exp(-Math.abs(Math.log(mid(a) / mid(b)))) : null]].filter(x => x[2] != null);
  if (!P.length) return null;
  const pct = Math.round(P.reduce((s, x) => s + x[1] * x[2], 0) / P.reduce((s, x) => s + x[1], 0) * 100);
  const up = (p, T) => Object.keys(T.g).filter(g => T.g[g] >= 0.2), dn = T => Object.keys(T.g).filter(g => T.g[g] <= -0.2);
  const uA = up(a, A), uB = up(b, B), dA = dn(A), dB = dn(B);
  return { pct, parts: P.map(([k, , v]) => [k, Math.round(v * 100)]), early: Math.min(a.k, b.k) < 8, both: uA.filter(g => uB.includes(g)),
    split: [...uA.filter(g => dB.includes(g)).map(g => [g, 'a']), ...uB.filter(g => dA.includes(g)).map(g => [g, 'b'])], learn: uB.filter(g => A.g[g] == null).sort((x, y) => B.g[y] - B.g[x]) };
}
export const matchLine = pct => pct >= 85 ? 'Smagstvillinger. I kan trygt bestille for hinanden.' : pct >= 70 ? 'I er enige om det meste. Nem aften.' : pct >= 55 ? 'Nok til fælles til én flaske, nok forskel til en god samtale.' : pct >= 40 ? 'I ser forskelligt på øl. Køb to flasker, og byt glas.' : 'Modsætninger. Den ene kan altid drikke den andens rest.';

// ---------- gavehjælper ----------
// Én øl, så prisen er stykprisen (w.p), ikke mængdeprisen; flerpak, alkoholfri og øl forbi drikkevinduet udelades.
const giftOk = (w, max) => (w.s & 1) && w.g[0] && w.p && w.p <= max && !w.pk && !w.o.includes('alkfri') && !(w.dw && w.dw[1] < new Date().getFullYear());
const val = w => clamp(value(w), -1, 3) * 0.2;
export function gifts(p, D, { max = 75, type = '' } = {}) {
  const known = new Set(p.w.map(([id]) => D.beer[id].fid)), T = taste(p, D);
  const pool = D.beers.filter(w => giftOk(w, max) && w.p >= max * 0.45 && (!type || w.c === type) && !known.has(w.fid) && !p.no.includes(w.g[0]))
    .map(w => ({ w, v: predict(p, w, D) })).map(x => ({ ...x, s: x.v + val(x.w) + 0.4 * x.w.p / max })).filter(x => x.v >= 3.2).sort((a, b) => b.s - a.s);
  const out = [], gr = {}, take = (tag, f, by) => { const L = pool.filter(x => f(x) && !out.some(o => o.w.fid === x.w.fid || o.w.pr === x.w.pr) && (gr[x.w.g[0]] || 0) < 2), x = by ? L.sort(by)[0] : L[0]; if (x) { gr[x.w.g[0]] = (gr[x.w.g[0]] || 0) + 1; out.push({ ...x, tag }); } };
  take('Det sikre valg', x => (T.g[x.w.g[0]] || 0) > 0.1);
  take('En ny bekendt', x => T.g[x.w.g[0]] == null && T.near[x.w.g[0]] && T.near[x.w.g[0]][0] > 0.05);
  take('Den flotte', x => x.w.md && x.v >= 3.4, (a, b) => b.w.md + b.v - a.w.md - a.v);
  while (out.length < 5) { const n = out.length; take('Også god', () => true); if (out.length === n) break; }
  return out;
}
// Flasker til begge: den laveste af de to forventede karakterer skal være høj
export function together(a, b, D, max = 75, n = 3) {
  const known = new Set([...a.w, ...b.w].map(([id]) => D.beer[id].fid)), no = new Set([...a.no, ...b.no]);
  const L = D.beers.filter(w => giftOk(w, max) && !known.has(w.fid) && !no.has(w.g[0])).map(w => ({ w, v: Math.min(predict(a, w, D), predict(b, w, D)) })).filter(x => x.v >= 3.2).sort((x, y) => y.v + val(y.w) - x.v - val(x.w));
  const out = []; for (const x of L) { if (out.some(o => o.w.g[0] === x.w.g[0] || o.w.pr === x.w.pr)) continue; out.push(x); if (out.length >= n) break; } return out;
}
