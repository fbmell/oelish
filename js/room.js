// "Smag sammen": et fælles rum med en kort kode. Rummet ligger som én post hos Supabase gennem de samme tre funktioner som synkoden
// (vin_pull/vin_push/vin_forget i tools/sync.sql) – ingen ny SQL. Hver telefon retter kun sin egen del og prøver igen, hvis en anden
// nåede først (rev). Rummet er kortlivet: værten lukker det, ellers sletter et timejob
// hos Supabase det efter 24 timer (tools/room_cleanup.sql) – eller en af telefonerne, hvis Ølish åbnes først (sweep).
// Koden er kort (6 tegn), så der må aldrig ligge andet i rummet end fornavne, øllen og smagningen.
import { rpc, enabled } from './sync.js';
import { cleanName } from './lib/friend.js';
import { TERMS } from './lib/aromas.js';
import { D } from './data.js';
import { freeBeer } from './lib/palate.js';
import { TYPES } from './lib/norm.js';
export { enabled };

const ABC = '23456789ABCDEFGHJKMNPQRSTUVWXYZ', LS = 'oelish.rum', DAY = 864e5; // uden 0/O og 1/I/L
export const MAX = 12;
const rnd = (n, abc) => Array.from(crypto.getRandomValues(new Uint8Array(n)), x => abc[x % abc.length]).join('');
const newPid = () => rnd(10, 'abcdefghijkmnpqrstuvwxyz23456789');
export const cleanCode = c => String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
export const validCode = c => c.length === 6 && [...c].every(x => ABC.includes(x));
export const pretty = c => c.slice(0, 3) + ' ' + c.slice(3);
export const link = c => location.origin + location.pathname + '#/rum/' + c;
const key = c => `oelish-rum-${c}-smag-sammen`; // synkoder har aldrig bindestreg, så de to kan ikke ramme hinanden

// ---------- min del på denne telefon: { KODE: { pid, name, host, at, saved: { runde: note-uid }, draft } } ----------
const load = () => { try { return JSON.parse(localStorage.getItem(LS) || '{}') || {}; } catch (e) { return {}; } };
const keep = o => { try { if (Object.keys(o).length) localStorage.setItem(LS, JSON.stringify(o)); else localStorage.removeItem(LS); } catch (e) { } };
export const mine = c => load()[c] || null;
export const myRooms = () => Object.entries(load()).filter(([, r]) => Date.now() - r.at < DAY).sort((a, b) => b[1].at - a[1].at).map(([code, r]) => ({ code, ...r }));
export function setMine(c, patch) { const o = load(); o[c] = Object.assign({ at: Date.now(), saved: {} }, o[c], patch); keep(o); return o[c]; }
export function dropMine(c) { const o = load(); delete o[c]; keep(o); }

// ---------- lageret ----------
export class Closed extends Error { }
export async function pull(c) {
  const r = await rpc('vin_pull', { p_code: key(c) });
  if (!r.data || r.data.kind !== 'rum' || Date.now() - r.data.at > DAY) throw new Closed();
  return { rev: r.rev, data: r.data };
}
// ret rummet: fn ændrer dokumentet; returnerer den false, sendes intet. Nåede en anden først, prøves igen på den nye udgave
export async function mutate(c, fn) {
  let r = await pull(c);
  for (let i = 0; i < 10; i++) {
    const d = JSON.parse(JSON.stringify(r.data)); if (fn(d) === false) return r;
    const w = await rpc('vin_push', { p_code: key(c), p_data: d, p_rev: r.rev });
    if (w.ok) return { rev: w.rev, data: d };
    if (!w.data) throw new Closed();
    r = { rev: w.rev, data: w.data }; await new Promise(ok => setTimeout(ok, 40 + Math.random() * 260 * (i + 1)));
  }
  throw new Error('Der er trængsel i rummet – prøv igen');
}
export async function create(name, round) {
  for (let i = 0; i < 5; i++) {
    const c = rnd(6, ABC), pid = newPid();
    const w = await rpc('vin_push', { p_code: key(c), p_rev: 0, p_data: { kind: 'rum', at: Date.now(), r: 1, show: 0, ...round, P: { [pid]: { n: cleanName(name) } }, H: [] } });
    if (w.ok) { setMine(c, { pid, name: cleanName(name), host: true }); return c; }
  }
  throw new Error('Rummet kunne ikke oprettes – prøv igen');
}
export async function join(c, name) {
  const pid = newPid(); let full = false;
  const r = await mutate(c, d => { d.P = d.P || {}; full = Object.keys(d.P).length >= MAX; if (full) return false; d.P[pid] = { n: cleanName(name) }; });
  if (full) throw new Error(`Rummet er fuldt (${MAX} personer)`);
  setMine(c, { pid, name: cleanName(name), host: false }); return r;
}
export const answer = (c, pid, r, a) => mutate(c, d => { if (d.r !== r) return false; (d.P[pid] = d.P[pid] || { n: '' }).a = { r, face: a.face, picked: [...a.picked], lv: a.lv }; });
export const showNow = (c, r) => mutate(c, d => { if (d.r !== r || d.show === r) return false; d.show = r; });
// næste vin: gem rundens karakterer i H, og tæl r op – gamle svar gælder så ikke længere. Har en anden allerede skiftet, sker intet
export const next = (c, r, round) => mutate(c, d => {
  if (d.r !== r) return false;
  const s = {}; for (const [p, x] of Object.entries(d.P || {})) if (x.a && x.a.r === r) s[p] = x.a.face;
  d.H = (d.H || []).concat({ w: d.w, s }).slice(-20); d.r = r + 1; Object.assign(d, round);
});
export async function close(c) { await rpc('vin_forget', { p_code: key(c) }); dropMine(c); }
// ryd op efter rum, ingen lukkede: slettes hos Supabase, næste gang en af deltagerne åbner Ølish
export async function sweep() {
  if (!enabled) return;
  for (const [c, r] of Object.entries(load())) if (Date.now() - r.at >= DAY) { try { await close(c); } catch (e) { return; } }
}

// ---------- læs rummet: alt kommer fra andres telefoner, så kun kendte id'er og værdier i ramme slipper igennem ----------
const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k), int = (v, a, b) => Number.isInteger(v) && v >= a && v <= b;
const obj = o => o && typeof o === 'object' && !Array.isArray(o) ? o : {};
export function beerOf(x, uid) {
  x = obj(x); if (typeof x.ref === 'string' && own(D.beer, x.ref)) return D.beer[x.ref];
  const s = v => typeof v === 'string' ? v : '', n = s(x.n).replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 90) || 'Øllen';
  return freeBeer({ uid, free: { name: n, c: own(TYPES, s(x.c)) ? x.c : 'r', g: own(D.stil, s(x.g)) ? x.g : null, co: own(D.country, s(x.co)) ? x.co : null, r: own(D.region, s(x.r)) ? x.r : null, y: int(x.y, 1900, 2100) ? x.y : null } });
}
export const packBeer = w => ({ ref: w.free ? null : w.id, n: w.n, c: w.c, g: w.g[0] || null, co: w.co || null, r: w.r || null, y: w.y || null });
export const packGame = g => ({ list: g.list, real: [...g.real], src: g.src });
export function read(d, code) {
  d = obj(d); const r = int(d.r, 1, 999) ? d.r : 1, G = obj(d.G);
  const terms = a => [...new Set((Array.isArray(a) ? a : []).filter(x => TERMS.includes(x)))].slice(0, 12), list = terms(G.list), real = terms(G.real).filter(x => list.includes(x));
  const names = new Set();
  const P = Object.entries(obj(d.P)).filter(([p]) => /^[a-z0-9]{6,16}$/.test(p)).slice(0, MAX).map(([pid, x]) => {
    x = obj(x); const a = obj(x.a), L = obj(a.lv), lv = {}; for (const k of ['syre', 'bitter', 'krop']) if (int(L[k], 0, 2)) lv[k] = L[k];
    const b = cleanName(x.n) || 'Gæst'; let n = b; for (let i = 2; names.has(n); i++) n = b + ' ' + i; names.add(n); // to med samme navn: "Sara 2"
    return { pid, n, a: a.r === r && int(a.face, 0, 4) ? { face: a.face, picked: new Set(terms(a.picked).filter(y => list.includes(y))), lv } : null };
  });
  const H = (Array.isArray(d.H) ? d.H : []).slice(-20).map((h, i) => { h = obj(h); return { w: beerOf(h.w, 'rum_h' + i), s: Object.fromEntries(Object.entries(obj(h.s)).filter(([, v]) => int(v, 0, 4))) }; });
  return { code, r, w: beerOf(d.w, `rum_${code}_${r}`), game: { list, real: new Set(real), typ: new Set(), src: G.src === 'shop' ? 'shop' : 'stil', n: real.length }, P, H, open: P.length > 1 && P.every(x => x.a) || d.show === r };
}
