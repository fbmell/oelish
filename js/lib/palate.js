// Smagen bag "Jeg drikker den nu" (js/views/sip.js): hvad brugerens egne karakterer har til fælles (indsigter), ølpasset
// (regioner, lande, stile) og hvad man kan prøve som det næste. Enkle sammenligninger med minimumsgrænser – hver indsigt skal kunne
// forklares i én sætning. Ingen server: alt regnes i browseren ud fra brugerdata og beers.json/vidensbasen.
import { price } from './price.js';

export const MIN = 8; // vurderede øl, før Ølish siger noget om mønstre
export { FACES } from './faces.js';
export const TRAITS = [
  ['syre', 'acid', ['lav syre', 'mild syre', 'tydelig syre']],
  ['bitter', 'bitter', ['lidt bitterhed', 'moderat bitterhed', 'høj bitterhed']],
  ['krop', 'body', ['let krop', 'mellem krop', 'fyldig krop']],
];
const mean = a => a.reduce((s, x) => s + x, 0) / a.length;
const fmt = x => String(Math.round(x * 10) / 10).replace('.', ',');
export const kbLevel = v => v == null ? null : v <= 2 ? 0 : v === 3 ? 1 : 2; // vidensbasens 1–5 → lav/mellem/høj
// butikkens profil [v, n] (Philipson 1–7, Juul's/VildMedVin 1–5) → lav/mellem/høj
export const shopLevel = st => { if (!st) return null; const p = (st[0] - 1) / Math.max(1, st[1] - 1); return p < 0.34 ? 0 : p < 0.67 ? 1 : 2; };

// Vurderede øl: [{ w, stars, sips }] – stjerner på øl-id eller flaske-uid (smagningerne hænges på), plus frie øl (notes med `free`)
export function rated(S, D, skip) {
  const m = new Map();
  for (const [ref, r] of Object.entries(S.ratings || {})) {
    if (!r || !r.stars) continue;
    const b = (S.cellar || []).find(x => x.uid === ref); const id = b ? b.id : ref; const w = D.beer[id];
    if (w && id !== skip) m.set(id, { w, stars: r.stars, sips: [], date: r.date || '' });
  }
  for (const n of S.notes || []) {
    if (n.kind === 'sip' && n.free && n.stars && n.uid !== skip) { m.set(n.uid, { w: freeBeer(n), stars: n.stars, sips: [n], date: n.date || '' }); continue; }
    // en smagning af en øl i Ølish tæller kun, så længe øllen har en vurdering: fjernes stjernerne, er øllen ude af profilen
    if (n.kind !== 'sip' || !n.ref || !m.has(n.ref)) continue;
    m.get(n.ref).sips.push(n);
  }
  return [...m.values()].filter(x => x.stars);
}
// En øl, Ølish ikke har (smagning fra #/smag/fri): noten bærer selv navn, type, stil, land, region og årgang
export const freeBeer = n => ({ id: n.uid, fid: n.uid, n: n.free.name, pr: '', y: n.free.y || null, z: null, c: n.free.c || 'a', co: n.free.co || '', r: n.free.r || '', g: n.free.g ? [n.free.g] : [], s: 0, md: 0, mp: null, ab: null, hu: [], o: [], free: n.free });
export const freeName = w => w.n + (w.y ? ' ' + w.y : '');
export const sips = S => (S.notes || []).filter(n => n.kind === 'sip');

// Strukturniveau for én øl: brugerens egen smagning > stilens typiske (vidensbasen)
export function level(x, key, kbKey, D) {
  const own = x.sips.map(n => n.lv && n.lv[key]).find(v => v != null);
  if (own != null) return own;
  const g = D.stil[x.w.g[0]]; return g ? kbLevel(g[kbKey]) : null;
}
const strength = (nMin, d) => nMin >= 5 && Math.abs(d) >= 0.8 ? 'Tydeligt mønster' : 'Tidligt bud';

// Indsigter: { n, list: [{ key, text, tag, score }] }, stærkeste først. Indsigter, brugeren har svaret "Ikke helt" til, udelades.
export function insights(S, D) {
  const L = rated(S, D); const out = [];
  if (L.length < MIN) return { n: L.length, list: [] };
  const avg = mean(L.map(x => x.stars));
  // 1) struktur: høj mod resten
  for (const [key, kbKey, words] of TRAITS) {
    const known = L.map(x => ({ x, v: level(x, key, kbKey, D) })).filter(o => o.v != null);
    const hi = known.filter(o => o.v === 2).map(o => o.x.stars), rest = known.filter(o => o.v !== 2).map(o => o.x.stars);
    if (hi.length < 3 || rest.length < 3) continue;
    const d = mean(hi) - mean(rest);
    if (Math.abs(d) < 0.6) continue;
    out.push({ key: 'st:' + key + (d > 0 ? '+' : '-'), score: Math.abs(d) * Math.sqrt(Math.min(hi.length, rest.length)), tag: strength(Math.min(hi.length, rest.length), d),
      text: d > 0 ? `Du giver højere karakterer til øl med ${words[2]}: ${fmt(mean(hi))} stjerner i snit mod ${fmt(mean(rest))} for resten.`
        : `Øl med ${words[2]} får lavere karakterer af dig: ${fmt(mean(hi))} stjerner i snit mod ${fmt(mean(rest))} for resten.` });
  }
  // 2) pris: stiger karaktererne med prisen?
  const P = L.filter(x => price(x.w)).sort((a, b) => price(a.w) - price(b.w));
  if (P.length >= MIN) {
    const t = Math.floor(P.length / 3), lo = P.slice(0, t), mid = P.slice(t, P.length - t), hi = P.slice(P.length - t);
    const [m1, m2, m3] = [lo, mid, hi].map(a => mean(a.map(x => x.stars)));
    const lp = P.map(x => Math.log(price(x.w))), st = P.map(x => x.stars), r = pearson(lp, st);
    const fav = P.filter(x => x.stars >= 4).map(x => price(x.w));
    const spot = fav.length >= 3 ? ` Dine favoritter koster typisk ${round10(fav[Math.floor(fav.length * 0.2)])}–${round10(fav[Math.min(fav.length - 1, Math.floor(fav.length * 0.8))])} kr.` : '';
    if (m3 <= m2 + 0.15 && m2 >= m1 - 0.3) out.push({ key: 'pris:loft', score: 1.2 + (m2 - m3), tag: strength(t, m2 - m1 + 0.5),
      text: `Over ca. ${round10(price(hi[0].w))} kr. stiger dine karakterer ikke.${spot}` });
    else if (r > 0.5) out.push({ key: 'pris:op', score: r * 2, tag: strength(t, m3 - m1), text: `Dine karakterer følger prisen: de dyreste øl får ${fmt(m3)} stjerner i snit, de billigste ${fmt(m1)}.${spot}` });
  }
  // 3) medaljerne
  const C = L.filter(x => x.w.md), N0 = L.filter(x => !x.w.md && !x.w.free);
  if (C.length >= 3 && N0.length >= 3) { const d = mean(C.map(x => x.stars)) - mean(N0.map(x => x.stars));
    if (Math.abs(d) >= 0.6) out.push({ key: d > 0 ? 'med:enig' : 'med:uenig', score: 1 + Math.abs(d), tag: strength(Math.min(C.length, N0.length), d),
      text: d > 0 ? `Du er enig med dommerne: øl med medalje får ${fmt(mean(C.map(x => x.stars)))} stjerner i snit mod ${fmt(mean(N0.map(x => x.stars)))} for resten.` : `Medaljer siger dig ikke så meget: øl uden får ${fmt(mean(N0.map(x => x.stars)))} stjerner i snit mod ${fmt(mean(C.map(x => x.stars)))} for dem med.` }); }
  // 4) stil og land
  const by = f => { const g = {}; for (const x of L) { const k = f(x.w); if (k) (g[k] = g[k] || []).push(x.stars); } return Object.entries(g).filter(([, a]) => a.length >= 2).map(([k, a]) => ({ k, m: mean(a), n: a.length })); };
  const G = by(w => w.g[0]).filter(o => D.stil[o.k]).sort((a, b) => b.m - a.m || b.n - a.n);
  if (G.length && G[0].m >= 4.2 && G[0].m >= avg + 0.4) out.push({ key: 'stil+' + G[0].k, score: (G[0].m - avg) * Math.sqrt(G[0].n), tag: strength(G[0].n + 2, G[0].m - avg), text: `${D.stil[G[0].k].name} er din stil: ${fmt(G[0].m)} stjerner i snit over ${G[0].n} øl.` });
  const Gw = G[G.length - 1];
  if (Gw && Gw !== G[0] && Gw.m <= 2.5 && Gw.m <= avg - 0.6) out.push({ key: 'stil-' + Gw.k, score: (avg - Gw.m) * Math.sqrt(Gw.n), tag: strength(Gw.n + 2, avg - Gw.m), text: `${D.stil[Gw.k].name} er ikke rigtig dig: ${fmt(Gw.m)} stjerner i snit over ${Gw.n} øl.` });
  const K = by(w => w.co).filter(o => o.n >= 3 && D.country[o.k]).sort((a, b) => b.m - a.m);
  if (K.length >= 2 && K[0].m >= avg + 0.5) out.push({ key: 'land+' + K[0].k, score: (K[0].m - avg) * Math.sqrt(K[0].n) * 0.8, tag: strength(K[0].n, K[0].m - avg), text: `Øl fra ${D.country[K[0].k].name} rammer dig bedst: ${fmt(K[0].m)} stjerner i snit over ${K[0].n} øl.` });
  // 5) styrke
  const strong = L.filter(x => x.w.ab >= 8).map(x => x.stars), light = L.filter(x => x.w.ab != null && x.w.ab < 6).map(x => x.stars);
  if (strong.length >= 3 && light.length >= 3) { const d = mean(strong) - mean(light);
    if (Math.abs(d) >= 0.6) out.push({ key: 'abv' + (d > 0 ? ':op' : ':ned'), score: Math.abs(d) * Math.sqrt(Math.min(strong.length, light.length)), tag: strength(Math.min(strong.length, light.length), d),
      text: d > 0 ? `De stærke øl klarer sig bedst hos dig: ${fmt(mean(strong))} stjerner over 8 % mod ${fmt(mean(light))} under 6 %.` : `Du foretrækker de lettere øl: ${fmt(mean(light))} stjerner under 6 % mod ${fmt(mean(strong))} over 8 %.` }); }
  // 6) næsen (ikke en præference, men sjov): den duft, brugeren oftest finder
  const N = sips(S).filter(n => (n.nose || []).length);
  if (N.length >= 5) { const c = {}; N.forEach(n => n.nose.forEach(a => c[a] = (c[a] || 0) + 1)); const [a, k] = Object.entries(c).sort((x, y) => y[1] - x[1])[0];
    if (k / N.length >= 0.3) out.push({ key: 'naese:' + a, score: 0.9, tag: 'Din næse', text: `Din næse finder oftest ${a}: i ${Math.round(k / N.length * 100)} % af dine smagninger.` }); }
  const fb = S.pal || {};
  return { n: L.length, list: out.filter(x => fb[x.key] !== 'nej').sort((a, b) => b.score - a.score) };
}
function pearson(a, b) {
  const ma = mean(a), mb = mean(b); let n = 0, da = 0, db = 0;
  for (let i = 0; i < a.length; i++) { n += (a[i] - ma) * (b[i] - mb); da += (a[i] - ma) ** 2; db += (b[i] - mb) ** 2; }
  return da && db ? n / Math.sqrt(da * db) : 0;
}
const round10 = p => p < 100 ? Math.round(p / 5) * 5 : Math.round(p / 10) * 10;

// Ølpasset: egne, lande og stile fra vurderede øl (skip = øl-id, der ikke skal tælle med)
// stamps: ét stempel pr. region (eller pr. land, når ingen øl derfra har en kendt region) med første dato, antal øl og bedste øl
export function passport(S, D, skip) {
  const L = rated(S, D, skip); const R = new Set(), C = new Set(), G = new Set(), st = {};
  for (const x of L) { const { w } = x;
    if (w.r && D.region[w.r]) R.add(w.r); if (w.co && D.country[w.co]) C.add(w.co); if (w.g[0] && D.stil[w.g[0]]) G.add(w.g[0]);
    const k = w.r && D.region[w.r] ? 'r:' + w.r : w.co && D.country[w.co] ? 'co:' + w.co : null; if (!k) continue;
    const e = st[k] = st[k] || { k, r: k[0] === 'r' ? w.r : null, co: k[0] === 'r' ? D.region[w.r].co : w.co, n: 0, date: x.date, best: x };
    e.n++; if (x.date && (!e.date || x.date < e.date)) e.date = x.date; if (x.stars > e.best.stars) e.best = x; }
  // et land med en regionsstempel behøver ikke sit eget
  const stamps = Object.values(st).filter(e => e.r || !Object.values(st).some(o => o.r && o.co === e.co)).sort((a, b) => (a.date || '9').localeCompare(b.date || '9'));
  return { R, C, G, n: L.length, stamps };
}
// Værdi for pengene (bruges af forslagene): pris mod det typiske, medaljer, godt køb, tilbud og hvor mange butikker der sælger den
export const value = x => (x.mp != null ? Math.max(-1, Math.min(1.5, x.mp / 20)) : 0) + (x.md || 0) * 0.5 + (x.gp === 1 ? 1 : 0) + (x.dl ? 1 : 0) + Math.min(1.5, (x.sh || []).length * 0.25);
// Næste stempel: regioner, brugeren ikke har smagt, med en god øl på lager. To i lande, man kender (fyld landet ud),
// og én i et nyt land. Stile fra favoritterne og brugerens farve og prisleje vægter.
export function nextStamps(S, D, k = 3) {
  const L = rated(S, D), pp = passport(S, D); if (!L.length) return [];
  const fav = L.filter(x => x.stars >= 4), base = fav.length ? fav : L;
  const favG = new Set(base.map(x => x.w.g[0]).filter(Boolean));
  const col = {}; base.forEach(x => { col[x.w.c] = (col[x.w.c] || 0) + 1; });
  const ps = base.map(x => price(x.w)).filter(Boolean).sort((a, b) => a - b), hi = Math.max(60, ps.length ? ps[Math.floor(ps.length * 0.8)] * 1.2 : 80);
  const own = new Set(L.map(x => x.w.fid));
  const top = r => { for (let i = 0; r && r.parent && i < 4; i++) r = D.region[r.parent]; return r; };
  const tops = new Set([...pp.R].map(id => (top(D.region[id]) || {}).id));
  const byR = {};
  for (const w of D.beers) { if (!(w.s & 1) || !w.r || own.has(w.fid) || !price(w) || price(w) > hi) continue;
    const t = top(D.region[w.r]); if (!t || tops.has(t.id)) continue; (byR[t.id] = byR[t.id] || []).push(w); }
  const cand = Object.entries(byR).filter(([, a]) => a.length >= 3).map(([id, a]) => { const r = D.region[id];
    const gHit = (r.stile || []).slice(0, 5).filter(g => favG.has(g));
    const w = a.sort((x, y) => (value(y) + (col[y.c] || 0) * 0.6 + (favG.has(y.g[0]) ? 1 : 0)) - (value(x) + (col[x.c] || 0) * 0.6 + (favG.has(x.g[0]) ? 1 : 0)))[0];
    return { r, w, known: pp.C.has(r.co), gHit, s: Math.log(a.length) * 0.4 + gHit.length * 1.5 + value(w) * 0.3 }; }).sort((a, b) => b.s - a.s);
  const out = [], usedCo = new Set();
  const why = c => { const co = (D.country[c.r.co] || {}).name || ''; const g = c.gHit.map(x => D.stil[x].name);
    return c.known ? `Du har smagt ${co}, men ikke ${c.r.name}${g.length ? ` – og her brygger de ${g.join(' og ')}, som du kan lide` : ''}.` : `Et nyt land i dit ølpas${g.length ? `, med ${g.join(' og ')}, som du kan lide` : ''}.`; };
  for (const c of cand) { if (out.length >= k - 1) break; if (c.known && !usedCo.has(c.r.co)) { usedCo.add(c.r.co); out.push({ ...c, why: why(c) }); } }
  const nu = cand.find(c => !c.known); if (nu) out.push({ ...nu, why: why(nu) });
  for (const c of cand) { if (out.length >= k) break; if (!out.includes(c) && !out.some(o => o.r.id === c.r.id)) out.push({ ...c, why: why(c) }); }
  return out.slice(0, k);
}
// Forslag i tre spor (#/forslag): sikkert valg, et skridt videre og uden for boblen – ud fra brugerens favoritter (4–5 stjerner).
// Hvert spor får op til k øl fra forskellige favoritter; hver øl bærer sin begrundelse og favoritten, den kommer fra.
export function tracks(S, D, seedsSim, k = 3) {
  const L = rated(S, D); const fav = L.filter(x => x.stars >= 4).sort((a, b) => b.stars - a.stars || (b.date || '').localeCompare(a.date || '')).slice(0, 6);
  const T = { safe: [], step: [], out: [] }, used = new Set();
  for (const f of fav) for (const x of nextUp(f.w, f.stars, S, D, seedsSim, 'din favorit')) {
    const t = T[x.cls]; if (!t || t.length >= k || used.has(x.w.fid)) continue; used.add(x.w.fid); t.push({ ...x, from: f }); }
  return { n: L.length, fav: fav.length, T };
}
// Stempel for en ny smagning: ny region > nyt land > ny stil; ellers null
export function stamp(w, before, D) {
  const reg = D.region[w.r], co = D.country[w.co], g = D.stil[w.g[0]];
  if (reg && !before.R.has(w.r)) return { big: reg.name, small: co ? co.name : '', line: `Egn nr. ${before.R.size + 1} på din ølrejse.` };
  if (co && !before.C.has(w.co)) return { big: co.name, small: 'nyt land', line: `Land nr. ${before.C.size + 1} på din ølrejse.` };
  if (g && !before.G.has(w.g[0])) return { big: g.name, small: 'ny stil', line: `Stil nr. ${before.G.size + 1} i dit ølpas.` };
  return null;
}

// Hvad skal man prøve som det næste? Tre spor ud fra øllen og karakteren: [{ tag, why, w }]
export function nextUp(w, stars, S, D, seedsSim, who = 'den, du drikker') {
  const own = new Set(rated(S, D).map(x => x.w.fid)); own.add(w.fid);
  const P = price(w) || 50;
  const pool = D.beers.filter(x => (x.s & 1) && x.c === w.c && !own.has(x.fid) && price(x) && price(x) <= 500 && price(x) <= Math.max(P * 1.25, 60) && price(x) >= Math.min(P * 0.35, 25));
  const val = value;
  const best = (f, bias = () => 0) => pool.filter(f).sort((a, b) => (val(b) + bias(b)) - (val(a) + bias(a)))[0] || null;
  const g0 = D.stil[w.g[0]], gName = g0 ? g0.name : 'den', used = new Set(), out = [];
  const push = (tag, x, why, cls) => { if (x && !used.has(x.fid)) { used.add(x.fid); out.push({ tag, w: x, why, cls }); } };
  const lv = g => Object.fromEntries(TRAITS.map(([k, kb]) => [k, g ? kbLevel(g[kb]) : null]));
  const L0 = lv(g0);
  const traitsOf = (g, keys) => keys.map(k => TRAITS.find(t => t[0] === k)[2][lv(g)[k]]).filter(Boolean);
  const cheaper = x => price(x) < P * 0.9 ? 'billigere' : 'i samme prisleje';
  // "uden for boblen" / "det modsatte": en anden stil fra et andet land med samme syre, men en anden krop eller bitter
  const contrast = (want) => best(x => { const g = D.stil[x.g[0]]; if (!g || !g0 || x.g[0] === w.g[0] || x.co === w.co) return false; const l = lv(g); return want(l); });
  if (stars >= 3 && g0) {
    const safe = best(x => x.g[0] === w.g[0] && (x.r === w.r || (D.region[x.r] || {}).parent === w.r || (D.region[w.r] || {}).parent === x.r), x => price(x) < P ? 0.8 : 0)
      || best(x => x.g[0] === w.g[0] && x.co === w.co, x => price(x) < P ? 0.8 : 0);
    push(stars >= 4 ? 'Sikkert valg' : 'Samme stil, et andet bryggeri', safe, safe ? `Samme stil${safe.r === w.r ? ' og egn' : ''} som ${who} – ${cheaper(safe)}.` : '', 'safe');
    for (const [sg] of g0.similar || []) { const G = D.stil[sg]; if (!G || G.color !== g0.color) continue;
      const x = best(y => y.g[0] === sg); if (!x) continue;
      const sh = TRAITS.map(t => t[0]).filter(k => L0[k] != null && L0[k] === lv(G)[k]);
      push('Et skridt videre', x, `${G.name} ligner ${gName}${sh.length ? ': ' + traitsOf(G, sh).join(' og ') : ''}, men fra en anden egn og med sit eget præg.`, 'step'); break; }
    const ob = contrast(l => l.syre === L0.syre && (l.krop !== L0.krop || l.bitter !== L0.bitter));
    if (ob) { const G = D.stil[ob.g[0]], d = traitsOf(G, ['krop', 'bitter'].filter(k => lv(G)[k] !== L0[k]));
      push('Uden for boblen', ob, `En helt anden slags: ${G.name} har ${d.join(' og ') || 'sit eget udtryk'}. Afslører, om det er stilen eller noget andet, du falder for.`, 'out'); }
  } else if (stars >= 3) {
    // en øl uden kendt stil (fx fra restauranten): samme egn eller land, og et sikkert kort
    const same = (w.r && best(x => x.r === w.r)) || (w.co && best(x => x.co === w.co));
    push(w.r && same && same.r === w.r ? 'Samme egn' : 'Samme land', same, same ? `Fra ${(D.region[same.r] || D.country[same.co] || {}).name || 'samme sted'} som ${who} – ${cheaper(same)}.` : '', 'safe');
    const fromTaste = (seedsSim || []).map(x => x.w).find(x => x.c === w.c && !own.has(x.fid) && (x.s & 1) && price(x) <= Math.max(P * 1.25, 60));
    if (fromTaste) push('Ud fra din smag', fromTaste, 'Ligner de øl, du selv har givet mange stjerner eller lagt på ønskelisten.', 'step');
    push('Et sikkert kort', best(x => !same || x.co !== same.co, x => Math.min(2, (x.sh || []).length * 0.4)), 'Kendt øl, der sælges i flere butikker – en god målestok for, hvad du kan lide.', 'out');
  } else {
    // ikke lige dig: det modsatte på det træk, der var mest af, noget ud fra resten af din smag og et sikkert kort
    const hiK = ['bitter', 'syre', 'krop'].find(k => L0[k] === 2);
    if (hiK) { const ob = contrast(l => l[hiK] != null && l[hiK] <= 1); if (ob) { const G = D.stil[ob.g[0]];
      push('Det modsatte', ob, `Hvis det var ${{ bitter: 'bitterheden', syre: 'syren', krop: 'fylden' }[hiK]}, der var for meget: ${G.name} har ${TRAITS.find(t => t[0] === hiK)[2][lv(G)[hiK]]}.`, 'out'); } }
    const fromTaste = (seedsSim || []).map(x => x.w).find(x => x.c === w.c && x.g[0] !== w.g[0] && !own.has(x.fid) && (x.s & 1) && price(x) <= Math.max(P * 1.25, 60));
    if (fromTaste) push('Ud fra din smag', fromTaste, 'Ligner de øl, du selv har givet mange stjerner eller lagt på ønskelisten.', 'safe');
    const sure = best(x => x.g[0] !== w.g[0], x => Math.min(2, (x.sh || []).length * 0.4));
    push('Et sikkert kort', sure, 'Kendt øl, der sælges i flere butikker – en god målestok for, hvad du kan lide.', 'step');
  }
  return out.slice(0, 3);
}

// ---------- Eftersmag (fase 3, først kaldt Ølish-sæsonen): en opsummering efter hver sæson ----------
// Kalendersæsoner: forår mar–maj, sommer jun–aug, efterår sep–nov, vinter dec–feb (vinteren hører til det år, december ligger i).
// Nøgle: 'ÅÅÅÅ-id', fx '2026-vinter' = dec. 2026–feb. 2027. Bredde og opdagelser, ikke mængde: ingen "84 flasker".
export const SEASON_MIN = 3; // smagninger/vurderinger i sæsonen, før der laves en opsummering
const SEAS = { foraar: ['Forår', 'Dit', 'i foråret', 3], sommer: ['Sommer', 'Din', 'i sommer', 6], efteraar: ['Efterår', 'Dit', 'i efteråret', 9], vinter: ['Vinter', 'Din', 'i vinter', 12] }; // def: "mere IPA end i sommer"
const iso = (y, m) => `${y}-${String(m).padStart(2, '0')}-01`;
function mkSeason(id, y) {
  const [name, din, def, m] = SEAS[id]; const to = m === 12 ? iso(y + 1, 3) : iso(y, m + 3);
  const label = id === 'vinter' ? `${name} ${y}/${String(y + 1).slice(2)}` : `${name} ${y}`;
  return { key: `${y}-${id}`, id, year: y, name, label, din: `${din} ${name.toLowerCase()}`, def, from: iso(y, m), to };
}
export function seasonOf(d) {
  const s = typeof d === 'string' ? d : new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
  const y = +s.slice(0, 4), m = +s.slice(5, 7);
  return m >= 3 && m <= 5 ? mkSeason('foraar', y) : m >= 6 && m <= 8 ? mkSeason('sommer', y) : m >= 9 && m <= 11 ? mkSeason('efteraar', y) : mkSeason('vinter', m === 12 ? y : y - 1);
}
export function seasonByKey(key) { const m = /^(\d{4})-(foraar|sommer|efteraar|vinter)$/.exec(key || ''); return m ? mkSeason(m[2], +m[1]) : null; }
const dayBefore = d => { const t = new Date(d + 'T12:00:00'); t.setDate(t.getDate() - 1); return t.toISOString().slice(0, 10); };
export const prevSeason = s => seasonOf(dayBefore(s.from));
const inS = (s, d) => d && d >= s.from && d < s.to;
const median = a => { const b = [...a].sort((x, y) => x - y); return b.length ? b[Math.floor((b.length - 1) / 2)] : null; };

// Arketypen: den regel, der passer stærkest; hver med én sætning, der forklarer hvorfor
export function archetype(L, fav, fresh, D) {
  const A = [], share = (a, f) => a.length ? a.filter(f).length / a.length : 0;
  const hiFav = (key, kb) => fav.filter(x => level(x, key, kb, D) === 2).length;
  if (fav.length >= 2) {
    const a = hiFav('syre', 'acid'); if (a / fav.length >= 0.6) A.push({ s: a / fav.length + 0.2, name: 'Syrejægeren', why: `${a === fav.length ? 'Alle' : a + ' af'} dine ${fav.length} favoritter havde tydelig syre. Du søger det friske og spændstige.` });
    const t = hiFav('bitter', 'bitter');
    if (t / fav.length >= 0.6) A.push({ s: t / fav.length + 0.1, name: 'Humlehovedet', why: `${t === fav.length ? 'Alle' : t + ' af'} dine ${fav.length} favoritter havde høj bitterhed. Du kan lide, at øllen bider fra sig.` });
    const mp = median(fav.map(x => price(x.w)).filter(Boolean)); if (mp && mp <= 35) A.push({ s: 0.75 + (35 - mp) / 70, name: 'Værdijægeren', why: `Dine favoritter kostede typisk omkring ${Math.round(mp)} kr. Du finder det gode uden at betale for etiketten.` });
  }
  const co = new Set(L.map(x => x.w.co).filter(Boolean)).size;
  if (fresh >= 3 || (L.length >= 4 && co / L.length >= 0.6)) A.push({ s: 0.7 + Math.min(0.5, fresh * 0.08), name: 'Opdagelsesrejsende', why: `${fresh ? `${fresh} nye stempler og ` : ''}${co} lande på én sæson. Du smager dig vidt omkring.` });
  const gc = {}; L.forEach(x => { const g = x.w.g[0]; if (g) gc[g] = (gc[g] || 0) + 1; }); const [tg, tn] = Object.entries(gc).sort((a, b) => b[1] - a[1])[0] || [];
  if (tg && D.stil[tg] && tn / L.length >= 0.5 && tn >= 2) A.push({ s: tn / L.length + 0.15, name: 'Den trofaste', why: `${tn === L.length ? 'Alle' : 'Mindst halvdelen af'} dine øl var ${D.stil[tg].name}. Du ved, hvad du kan lide.` });
  const sp = share(L, x => x.w.c === 'b'); if (sp >= 0.4) A.push({ s: sp + 0.3, name: 'Klosterbroderen', why: 'Belgisk øl fyldte glasset i en stor del af sæsonen. Du går efter gær, krydderi og styrke.' });
  const avg = mean(L.map(x => x.stars));
  if (avg >= 4.3) A.push({ s: 0.6 + (avg - 4.3), name: 'Solskinsganen', why: `${fmt(avg)} stjerner i snit. Du valgte godt – eller er let at gøre glad.` });
  if (avg <= 2.7) A.push({ s: 0.6 + (2.7 - avg), name: 'Den kræsne', why: `${fmt(avg)} stjerner i snit. Det skal være rigtig godt, før du giver mange stjerner.` });
  const wh = share(L, x => x.w.c === 'l'), rd = share(L, x => x.w.c === 's');
  if (wh >= 0.7) A.push({ s: 0.5 + wh * 0.2, name: 'Pilsnerhjertet', why: 'Lyst undergæret øl var dit valg det meste af sæsonen. Enkelt og svært at ramme.' });
  if (rd >= 0.8 && L.length >= 4) A.push({ s: 0.45 + rd * 0.1, name: 'Mørkemanden', why: 'Stout og porter var dit valg det meste af sæsonen.' });
  return A.sort((a, b) => b.s - a.s)[0] || { s: 0, name: 'Den nysgerrige', why: 'Lidt af hvert, og hele tiden noget nyt. Ølish lærer dig bedre at kende for hver smagning.' };
}
// Opsummering af én sæson – null, hvis der er under SEASON_MIN øl (force: lav den alligevel, til sammenligning)
export function seasonRecap(S, D, key, force) {
  const s = seasonByKey(key); if (!s) return null;
  const all = rated(S, D), L = all.filter(x => inS(s, x.date));
  if (L.length < (force ? 1 : SEASON_MIN)) return null;
  const before = all.filter(x => x.date && x.date < s.from), bR = new Set(), bC = new Set(), bG = new Set();
  before.forEach(({ w }) => { if (w.r) bR.add(w.r); if (w.co) bC.add(w.co); if (w.g[0]) bG.add(w.g[0]); });
  const uniq = a => [...new Set(a.filter(Boolean))];
  const newR = uniq(L.map(x => x.w.r)).filter(r => D.region[r] && !bR.has(r)), newC = uniq(L.map(x => x.w.co)).filter(c => D.country[c] && !bC.has(c)), newG = uniq(L.map(x => x.w.g[0])).filter(g => D.stil[g] && !bG.has(g));
  const cnt = f => { const c = {}; L.forEach(x => { const k = f(x.w); if (k) c[k] = (c[k] || 0) + 1; }); return Object.entries(c).sort((a, b) => b[1] - a[1]).map(([k]) => k); };
  const stile = cnt(w => w.g[0]).filter(g => D.stil[g]), countries = cnt(w => w.co).filter(c => D.country[c]), types = cnt(w => w.c);
  const fav = L.filter(x => x.stars >= 4), byNew = (a, b) => b.stars - a.stars || (b.date || '').localeCompare(a.date || '');
  const best = [...L].sort(byNew)[0];
  const cheapFav = fav.filter(x => price(x.w)).sort((a, b) => price(a.w) - price(b.w))[0];
  const avg = mean(L.map(x => x.stars));
  const exp = () => avg;
  // toplister: øllene med flest stjerner (mindst 3) og de stile og typer, der fyldte mest – som andel, ikke antal
  const top = [...L].sort(byNew).filter(x => x.stars >= 3).slice(0, 5), pct = n => Math.round(n / L.length * 100);
  const topG = stile.map(g => { const a = L.filter(x => x.w.g[0] === g); return { g, pct: pct(a.length), avg: mean(a.map(x => x.stars)) }; }).sort((a, b) => b.pct - a.pct || b.avg - a.avg).slice(0, 5);
  const typ = types.map(c => ({ c, pct: pct(L.filter(x => x.w.c === c).length) }));
  const sur = L.filter(x => x !== best).map(x => ({ x, d: x.stars - exp(x) })).sort((a, b) => b.d - a.d)[0]; // en anden end sæsonens øl
  const SP = sips(S).filter(n => inS(s, n.date));
  const nc = {}; SP.forEach(n => (n.nose || []).forEach(a => { nc[a] = (nc[a] || 0) + 1; }));
  const [na, nk] = Object.entries(nc).sort((a, b) => b[1] - a[1])[0] || [];
  const hit = SP.filter(n => n.hit).reduce((t, n) => [t[0] + n.hit[0], t[1] + n.hit[1]], [0, 0]);
  const fp = fav.map(x => price(x.w)).filter(Boolean).sort((a, b) => a - b);
  // ændring siden sidste sæson (kun hvis der var mindst 2 øl dengang)
  const ps = prevSeason(s), P = all.filter(x => inS(ps, x.date)), change = [];
  if (P.length >= 2) {
    const sh = (A, c) => A.filter(x => x.w.c === c).length / A.length;
    for (const [c, word] of [['i', 'IPA og pale ale'], ['s', 'stout og porter'], ['u', 'syrligt øl'], ['b', 'belgisk øl'], ['l', 'pilsner og lager']]) { const d = sh(L, c) - sh(P, c); if (Math.abs(d) >= 0.25) change.push(`${d > 0 ? 'Mere' : 'Mindre'} ${word} end ${ps.def}.`); }
    const pa = median(P.map(x => price(x.w)).filter(Boolean)), la = median(L.map(x => price(x.w)).filter(Boolean));
    if (pa && la && Math.abs(la - pa) / pa >= 0.25) change.push(`${la > pa ? 'Dyrere' : 'Billigere'} øl: typisk ${Math.round(la)} kr. mod ${Math.round(pa)} kr. ${ps.def}.`);
    const nG = stile.filter(g => !P.some(x => x.w.g[0] === g)); if (nG.length >= 2) change.push(`${nG.length} stile, du ikke smagte ${ps.def}, fx ${D.stil[nG[0]].name}.`);
    const d = avg - mean(P.map(x => x.stars)); if (Math.abs(d) >= 0.6) change.push(`${d > 0 ? 'Flere' : 'Færre'} stjerner i snit: ${fmt(avg)} mod ${fmt(mean(P.map(x => x.stars)))}.`);
  }
  // stempler som i ølpasset: én pr. ny region, plus nye lande uden en ny region
  const freshN = newR.length + newC.filter(c => !newR.some(x => D.region[x].co === c)).length;
  return { s, n: L.length, top, topG, typ, stile, countries, types, newR, newC, newG, fresh: freshN, best, cheapFav, avg,
    surprise: sur && sur.d >= 1 ? { x: sur.x, d: sur.d } : null, nose: na && nk >= 2 ? { a: na, k: nk, n: SP.length } : null, hit: hit[1] ? hit : null,
    sweet: fp.length >= 2 ? [round10(fp[0]), round10(fp[fp.length - 1])] : null, arch: archetype(L, fav, freshN, D), change: change.slice(0, 3), prev: P.length >= 2 ? ps : null };
}
// Sæsoner med en opsummering, nyeste først; den igangværende med now: true (vises som "indtil nu")
export function seasonList(S, D, today = new Date()) {
  const cur = seasonOf(today), dates = rated(S, D).map(x => x.date).filter(Boolean).sort(); const out = [];
  if (!dates.length) return out;
  for (let s = cur, i = 0; s.to > dates[0] && i < 80; s = prevSeason(s), i++) { const r = seasonRecap(S, D, s.key); if (r) out.push({ key: s.key, s, n: r.n, arch: r.arch.name, now: s.key === cur.key }); }
  return out;
}
// Forsidekortet: sidste sæson, de første 21 dage efter den sluttede, hvis den har en opsummering og ikke er set/afvist
export function dueSeason(S, D, today = new Date()) {
  const cur = seasonOf(today), ps = prevSeason(cur);
  const days = Math.floor((today - new Date(cur.from + 'T00:00:00')) / 864e5);
  if (days > 21 || (S.pal || {})['saeson:' + ps.key]) return null;
  return seasonRecap(S, D, ps.key) ? ps : null;
}
