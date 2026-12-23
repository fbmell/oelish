// Synkode: samme kælder, vurderinger, noter, ønskeliste og likes på flere enheder – uden login.
// En lang tilfældig kode (ca. 119 bit) er både navn og nøgle. Data ligger hos Supabase (tools/sync.sql) under SHA-256 af koden.
// Gang: hent (oel_pull) → flet med de lokale data (store.mergeData, nyeste ændring pr. post vinder) → gem lokalt → send (oel_push med
// rev); har en anden enhed sendt imens, kommer dens udgave retur, og der flettes igen. Synkroniserer ved start, når siden kommer i
// forgrunden, når nettet kommer igen, og 2 s efter hver ændring.
import { SYNC_URL, SYNC_KEY } from './sync-config.js';
import * as store from './store.js';

export const enabled = !!(SYNC_URL && SYNC_KEY);
const LS = 'oelish.sync';
const ABC = '23456789abcdefghjkmnpqrstuvwxyz'; // uden 0/o, 1/l/i
let st = load(), busy = false, again = false, timer = 0, applying = false;
const listeners = new Set();
export const onStatus = f => { listeners.add(f); return () => listeners.delete(f); };
const emit = () => listeners.forEach(f => { try { f(status()); } catch (e) { } });

function load() { try { return JSON.parse(localStorage.getItem(LS) || 'null') || {}; } catch (e) { return {}; } }
function keep() { try { if (st.code) localStorage.setItem(LS, JSON.stringify(st)); else localStorage.removeItem(LS); } catch (e) { } }
export const status = () => ({ enabled, on: !!(enabled && st.code), code: st.code || '', last: st.last || '', err: st.err || '', busy });
export const pretty = c => (c || '').replace(/(.{4})(?=.)/g, '$1-');
export const clean = c => (c || '').toLowerCase().replace(/[^a-z0-9]/g, '');
export const link = c => location.origin + location.pathname + '#synk=' + clean(c);
export function newCode() { const a = new Uint8Array(24); crypto.getRandomValues(a); let s = ''; for (const x of a) s += ABC[x % ABC.length]; return s; }
export const validCode = c => clean(c).length >= 20 && clean(c).length <= 64;

export async function rpc(fn, args) {
  const headers = { apikey: SYNC_KEY, 'Content-Type': 'application/json' };
  if (/^eyJ/.test(SYNC_KEY)) headers.Authorization = 'Bearer ' + SYNC_KEY; // gammel anon-nøgle (JWT)
  const r = await fetch(SYNC_URL.replace(/\/$/, '') + '/rest/v1/rpc/' + fn, { method: 'POST', headers, body: JSON.stringify(args), cache: 'no-store' });
  if (!r.ok) { let m = ''; try { m = (await r.json()).message || ''; } catch (e) { } throw new Error(m || 'serveren svarede ' + r.status); }
  return r.json();
}
// sammenligning uden hensyn til nøglernes rækkefølge
const canon = v => Array.isArray(v) ? '[' + v.map(canon).join(',') + ']' : v && typeof v === 'object' ? '{' + Object.keys(v).sort().filter(k => v[k] !== undefined).map(k => JSON.stringify(k) + ':' + canon(v[k])).join(',') + '}' : JSON.stringify(v);

export async function syncNow() {
  if (!enabled || !st.code) return;
  if (busy) { again = true; return; }
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
  busy = true; emit();
  try {
    const code = st.code; let r = await rpc('oel_pull', { p_code: code });
    for (let i = 0; i < 5; i++) {
      const local = store.get();
      const M = r.data ? store.mergeData(local, r.data) : JSON.parse(JSON.stringify(local));
      if (canon(M) !== canon(local)) { applying = true; try { store.replaceAll(M); } finally { applying = false; } }
      if (r.data && canon(M) === canon(r.data)) break; // intet nyt at sende
      const w = await rpc('oel_push', { p_code: code, p_data: M, p_rev: r.rev });
      if (w.ok) break;
      r = { rev: w.rev, data: w.data }; // en anden enhed nåede først – flet igen
    }
    if (st.code === code) { st.last = new Date().toISOString(); st.err = ''; keep(); }
  } catch (e) { st.err = e.message || String(e); keep(); }
  finally { busy = false; emit(); if (again) { again = false; later(500); } }
}
function later(ms = 2000) { clearTimeout(timer); timer = setTimeout(syncNow, ms); }

// Slå til med en ny kode (denne enheds data bliver udgangspunktet) eller forbind med en eksisterende kode (data flettes).
export async function turnOn(code) { if (!enabled) return; st = { code: clean(code || newCode()) }; keep(); await syncNow(); return st.code; }
export function turnOff() { st = {}; keep(); emit(); }
export async function forget() { const c = st.code; turnOff(); if (c) await rpc('oel_forget', { p_code: c }); }

let started = false;
export function start() {
  if (!enabled || started) return; started = true;
  store.onChange(() => { if (!applying && st.code) later(); });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') later(300); });
  window.addEventListener('online', () => later(300));
  // en anden fane har ændret data eller slået synk til/fra
  window.addEventListener('storage', e => { if (e.key === LS) { st = load(); emit(); } });
  later(800);
}
