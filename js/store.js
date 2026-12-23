// Brugerdata i localStorage (nøgle oelish.v1). Eksport/import som JSON-fil, og (hvis slået til) synkode mellem enheder (js/sync.js).
// ts: nøgle → tidspunkt (ms) for sidste ændring af en post ('c:<uid>' flaske, 'n:<uid>' note, 'r:<ref>' vurdering, 'w:<id>' ønske,
// 'l:<art>:<id>' like, 'b:<id>' kasse, 'p:<nøgle>' svar på en indsigt, 'f:<uid>' ven, 'me' min delte profil, 'cmp' sammenligning, 'boxOff'). Findes nøglen, men ikke posten, er den slettet ("gravsten"),
// så fletningen ikke henter slettede poster tilbage fra en anden enhed.
const KEY = 'oelish.v1';
const blank = () => ({ v: 1, cellar: [], ratings: {}, notes: [], wish: [], likes: { stile: {}, regions: {}, types: {} }, lessons: { done: [] }, quiz: { best: 0, played: 0 }, compare: [], box: {}, boxOff: [], wishP: {}, pal: {}, friends: [], me: null, ts: {} });
let S = null;
const listeners = new Set();
export function get() {
  if (!S) { try { S = Object.assign(blank(), JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { S = blank(); } }
  return S;
}
export function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { alert('Kunne ikke gemme i browseren: ' + e.message); } listeners.forEach(f => f(S)); }
export const onChange = f => listeners.add(f);
const touch = k => { const s = get(); (s.ts = s.ts || {})[k] = Date.now(); };
export const uid = p => p + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

// Kælder
export function addBottle(b) { const x = Object.assign({ uid: uid('c'), qty: 1, added: today() }, b); get().cellar.push(x); touch('c:' + x.uid); save(); }
export function updateBottle(id, patch) { const b = get().cellar.find(x => x.uid === id); if (b) { Object.assign(b, patch); touch('c:' + id); } save(); }
export function removeBottle(id) { S.cellar = get().cellar.filter(x => x.uid !== id); touch('c:' + id); save(); }
// Vurderinger (ref = øl-id eller flaske-uid)
export function rate(ref, stars, extra = {}) { const r = get().ratings; if (!stars && !extra.pts) delete r[ref]; else r[ref] = Object.assign(r[ref] || {}, { stars, date: today() }, extra); touch('r:' + ref); save(); }
export const rating = ref => get().ratings[ref] || null;
// Ønskeliste
export const inWish = id => get().wish.includes(id);
export function toggleWish(id, price, inStock) { const w = get().wish; const i = w.indexOf(id); const P = get().wishP = get().wishP || {}; if (i >= 0) { w.splice(i, 1); delete P[id]; } else { w.push(id); if (price) P[id] = { p0: price, d0: today(), p: price, d: today(), st: inStock ? 1 : 0 }; } touch('w:' + id); save(); return i < 0; }
// Prisfald på ønskelisten: p0/d0 = pris og dato, da øllen kom på listen; p/d/st = pris, dato og lagerstatus, sidst brugeren så listen.
// wishNews() sammenligner med de aktuelle priser (rører ikke data); wishSeen() gemmer de aktuelle som "set".
export function wishNews(cur) { // cur(id) → { p, st } eller null
  const S = get(); const P = S.wishP = S.wishP || {}; const out = { drops: [], back: [], all: [] }; let init = 0;
  for (const id of S.wish) {
    const c = cur(id); if (!c || !c.p) continue;
    const e = P[id]; if (!e) { P[id] = { p0: c.p, d0: today(), p: c.p, d: today(), st: c.st ? 1 : 0, k: 1 }; init++; continue; }
    // k: 1 = kassepris (fra 14/12); ældre poster gemte prisen for én flaske – de nulstilles stille, så der ikke vises et falsk prisfald
    if (!e.k) { e.p0 = c.p; e.p = c.p; e.k = 1; init++; }
    if (c.st && c.p < e.p - 0.5) out.drops.push({ id, from: e.p, to: c.p, since: e.d });
    else if (c.st && !e.st) out.back.push({ id, p: c.p });
    out.all.push({ id, p0: e.p0, d0: e.d0, p: c.p, st: c.st });
  }
  if (init) { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { } }
  return out;
}
export function wishSeen(cur) { const S = get(); const P = S.wishP = S.wishP || {}; let ch = 0; for (const id of S.wish) { const c = cur(id); if (!c || !c.p || !P[id]) continue; if (P[id].p !== c.p || P[id].st !== (c.st ? 1 : 0)) { Object.assign(P[id], { p: c.p, d: today(), st: c.st ? 1 : 0 }); ch++; } } if (ch) save(); }
// Smagsnoter
export function addNote(n) { const x = Object.assign({ uid: uid('n'), date: today() }, n); get().notes.unshift(x); touch('n:' + x.uid); save(); }
export function updateNote(id, patch) { const n = get().notes.find(x => x.uid === id); if (n) { Object.assign(n, patch); touch('n:' + id); save(); } }
// Svar på indsigterne i "Min smag" (js/lib/palate.js): nøgle → 'ja' / 'nej'
export function palFeedback(key, v) { const p = get().pal = get().pal || {}; if (v) p[key] = v; else delete p[key]; touch('p:' + key); save(); }
// Venner (js/lib/friend.js): { uid, q: profilen som i linket, added, upd }. uid følger profilens id, så et nyt link fra samme ven opdaterer
export function saveFriend(id, q) { const L = get().friends = get().friends || [], u = id ? 'v_' + id : uid('v'); const f = L.find(x => x.uid === u); if (f) Object.assign(f, { q, upd: today() }); else L.push({ uid: u, q, added: today() }); touch('f:' + u); save(); return u; }
export function removeFriend(u) { S.friends = (get().friends || []).filter(x => x.uid !== u); touch('f:' + u); save(); }
// Min delte profil: { id, name, beers, price } – kun til linket. id er tilfældigt og fortæller intet om brugeren
const ME = { name: '', beers: true, price: false };
export const me = () => Object.assign({}, ME, get().me);
export function setMe(patch) { const s = get(); s.me = Object.assign({ id: Array.from(crypto.getRandomValues(new Uint8Array(10)), x => (x % 36).toString(36)).join('') }, me(), patch); touch('me'); save(); return s.me; }
// Slettes en smagning ("Jeg drikker den nu"), fjernes også de stjerner, den gav øllen – medmindre brugeren selv har ændret dem siden.
// Har øllen andre smagninger, overtager den nyeste. Ældre vurderinger uden `sip` genkendes på samme stjerner og dato.
export function removeNote(id) {
  const s = get(), n = s.notes.find(x => x.uid === id);
  S.notes = s.notes.filter(x => x.uid !== id); touch('n:' + id);
  const r = n && n.kind === 'sip' && n.ref ? S.ratings[n.ref] : null;
  if (r && (r.sip === id || (!r.sip && r.stars === n.stars && r.date === n.date))) {
    const rest = S.notes.find(x => x.kind === 'sip' && x.ref === n.ref && x.stars);
    if (r.stars !== n.stars) delete r.sip; // ændret af brugeren bagefter: behold stjernerne
    else if (rest) Object.assign(r, { stars: rest.stars, date: rest.date, sip: rest.uid });
    else delete S.ratings[n.ref];
    touch('r:' + n.ref);
  }
  save();
}
// "Det kan jeg lide": +1/-1 pr. stil, region, type
export function like(kind, id, v) { const l = get().likes[kind] = get().likes[kind] || {}; if (!v) delete l[id]; else l[id] = v; touch('l:' + kind + ':' + id); save(); }
export const likeOf = (kind, id) => (get().likes[kind] || {})[id] || 0;
// Sammenligning (op til 4 øl eller druer: 'w:<id>' / 'g:<id>')
export function toggleCompare(ref) { const c = get().compare; const i = c.indexOf(ref); if (i >= 0) c.splice(i, 1); else { c.push(ref); if (c.length > 4) c.shift(); } touch('cmp'); save(); return i < 0; }
export function clearCompare() { get().compare = []; touch('cmp'); save(); }
// Kassen ("Byg en kasse"): øl-id → antal flasker, og butikker brugeren ikke vil handle i
export const boxQty = id => (get().box || {})[id] || 0;
export function setBox(id, n) { const b = get().box = get().box || {}; n = Math.max(0, Math.min(99, Math.round(n) || 0)); if (n) b[id] = n; else delete b[id]; touch('b:' + id); save(); }
export const boxCount = () => Object.values(get().box || {}).reduce((a, n) => a + n, 0);
export function clearBox() { Object.keys(get().box || {}).forEach(id => touch('b:' + id)); get().box = {}; save(); }
export function toggleBoxShop(s) { const x = get().boxOff = get().boxOff || []; const i = x.indexOf(s); if (i >= 0) x.splice(i, 1); else x.push(s); touch('boxOff'); save(); }
// Øl-id'er, der er flyttet (bedre matchning → nyt id): skriv brugerens data om. map = data/moved.json → map.
export function refIds() { const s = get(); const ids = new Set(); s.cellar.forEach(b => b.id && ids.add(b.id)); Object.keys(s.ratings).forEach(k => !/^[cn]_/.test(k) && ids.add(k)); s.wish.forEach(x => ids.add(x)); s.notes.forEach(n => n.ref && !/^[cn]_/.test(n.ref) && ids.add(n.ref)); s.compare.forEach(r => r.startsWith('w:') && ids.add(r.slice(2))); Object.keys(s.box || {}).forEach(x => ids.add(x)); return ids; }
export function migrate(map) {
  if (!map) return 0; const s = get(); let ch = 0; const m = id => (id && map[id]) ? (ch++, map[id]) : id;
  s.cellar.forEach(b => { if (b.id) b.id = m(b.id); });
  for (const k of Object.keys(s.ratings)) if (map[k]) { const nk = map[k]; if (!s.ratings[nk]) s.ratings[nk] = s.ratings[k]; delete s.ratings[k]; ch++; }
  s.wish = [...new Set(s.wish.map(m))];
  for (const k of Object.keys(s.wishP || {})) if (map[k]) { if (!s.wishP[map[k]]) s.wishP[map[k]] = s.wishP[k]; delete s.wishP[k]; }
  s.notes.forEach(n => { if (n.ref) n.ref = m(n.ref); });
  s.compare = [...new Set(s.compare.map(r => r.startsWith('w:') ? 'w:' + m(r.slice(2)) : r))];
  for (const k of Object.keys(s.box || {})) if (map[k]) { s.box[map[k]] = (s.box[map[k]] || 0) + s.box[k]; delete s.box[k]; ch++; }
  if (ch) save(); return ch;
}
export function today() { return new Date().toISOString().slice(0, 10); }
export function exportJSON() {
  const blob = new Blob([JSON.stringify(get(), null, 1)], { type: 'application/json' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'oelish-' + today() + '.json'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
export function importJSON(text, mode) {
  const d = JSON.parse(text); if (!d || d.v !== 1) throw new Error('Filen er ikke en Ølish-eksport');
  if (mode === 'replace') { S = Object.assign(blank(), d); }
  else {
    const s = get();
    const byUid = (a, b) => { const seen = new Set(a.map(x => x.uid)); return a.concat((b || []).filter(x => !seen.has(x.uid))); };
    s.cellar = byUid(s.cellar, d.cellar); s.notes = byUid(s.notes, d.notes); s.friends = byUid(s.friends || [], d.friends); s.me = s.me || d.me || null;
    s.ratings = Object.assign({}, d.ratings, s.ratings);
    s.wish = [...new Set([...s.wish, ...(d.wish || [])])]; s.wishP = Object.assign({}, d.wishP, s.wishP);
    for (const k of ['stile', 'regions', 'types']) s.likes[k] = Object.assign({}, (d.likes || {})[k], s.likes[k]);
    s.lessons.done = [...new Set([...s.lessons.done, ...((d.lessons || {}).done || [])])];
    s.box = Object.assign({}, d.box, s.box);
  }
  save();
}

// Fletning af to udgaver af brugerdata (synkode). For hver post vinder den nyeste ændring (ts); en post, der kun findes på den ene
// side, beholdes, medmindre den anden side har slettet den senere (gravsten). Poster uden ts (fra før 21/12) flettes som forening.
// Ren funktion: ændrer hverken L eller R.
export function mergeData(L, R) {
  L = Object.assign(blank(), JSON.parse(JSON.stringify(L || {}))); R = Object.assign(blank(), JSON.parse(JSON.stringify(R || {})));
  const tl = L.ts || {}, tr = R.ts || {}, ts = Object.assign({}, tl);
  for (const [k, v] of Object.entries(tr)) if (!(ts[k] >= v)) ts[k] = v;
  // vælg ud fra nøgle k: a = lokal post (eller undefined), b = fjern post
  const pick = (k, a, b) => {
    const A = tl[k] || 0, B = tr[k] || 0;
    if (a !== undefined && b !== undefined) return B > A ? b : a;
    if (a !== undefined) return A >= B ? a : undefined;
    if (b !== undefined) return B >= A ? b : undefined;
  };
  const arr = (la, ra, pre) => { // lister af objekter med uid
    const lm = new Map(la.map(x => [x.uid, x])), rm = new Map(ra.map(x => [x.uid, x])), out = [];
    for (const x of la) { const v = pick(pre + x.uid, x, rm.get(x.uid)); if (v) out.push(v); }
    for (const x of ra) if (!lm.has(x.uid)) { const v = pick(pre + x.uid, undefined, x); if (v) out.push(v); }
    return out;
  };
  const obj = (lo, ro, pre) => { const out = {}; for (const id of new Set([...Object.keys(lo || {}), ...Object.keys(ro || {})])) { const v = pick(pre + id, (lo || {})[id], (ro || {})[id]); if (v !== undefined) out[id] = v; } return out; };
  const set = (la, ra, pre) => { const ls = new Set(la), rs = new Set(ra), out = []; for (const id of new Set([...la, ...ra])) if (pick(pre + id, ls.has(id) ? 1 : undefined, rs.has(id) ? 1 : undefined)) out.push(id); return out; };
  const M = Object.assign({}, R, L); // ukendte felter: lokal vinder
  M.cellar = arr(L.cellar, R.cellar, 'c:');
  M.notes = arr(L.notes, R.notes, 'n:').sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  M.ratings = obj(L.ratings, R.ratings, 'r:');
  M.wish = set(L.wish, R.wish, 'w:');
  M.wishP = {}; for (const id of M.wish) { const p = (L.wishP || {})[id] || (R.wishP || {})[id]; if (p) M.wishP[id] = p; }
  M.likes = {}; for (const k of new Set([...Object.keys(L.likes || {}), ...Object.keys(R.likes || {})])) M.likes[k] = obj((L.likes || {})[k], (R.likes || {})[k], 'l:' + k + ':');
  M.box = obj(L.box, R.box, 'b:');
  M.pal = obj(L.pal, R.pal, 'p:');
  M.friends = arr(L.friends || [], R.friends || [], 'f:');
  M.me = (tr.me || 0) > (tl.me || 0) ? R.me : L.me || R.me || null;
  M.compare = (tr.cmp || 0) > (tl.cmp || 0) ? R.compare : L.compare;
  M.boxOff = (tr.boxOff || 0) > (tl.boxOff || 0) ? R.boxOff : L.boxOff;
  M.lessons = Object.assign({}, R.lessons, L.lessons, { done: [...new Set([...(L.lessons.done || []), ...(R.lessons.done || [])])] });
  const q = (a, b) => { const o = Object.assign({}, b, a); for (const k of Object.keys(o)) { if (typeof o[k] === 'number') o[k] = Math.max(+(a || {})[k] || 0, +(b || {})[k] || 0); else if (o[k] && typeof o[k] === 'object') o[k] = q((a || {})[k], (b || {})[k]); } return o; };
  M.quiz = q(L.quiz, R.quiz);
  M.ts = ts; M.v = 1;
  return M;
}
// Læg en flettet udgave ind som de lokale data (kaldes af sync.js). Lytterne får besked, så siden kan tegnes igen.
export function replaceAll(d) { S = Object.assign(blank(), d); save(); }
