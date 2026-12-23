// Data: indlæser JSON-filerne under data/ én gang og holder dem i hukommelsen.
import { fold } from './lib/norm.js';
import * as store from './store.js';
import { applyQty, setQty } from './lib/price.js';
// Versionen er meta.json's build-stempel (meta hentes altid frisk), så alle datafiler efter en opdatering hentes i samme udgave –
// ellers kunne en gammel beers.json fra browserens cache pege på øl-id'er, som de nye skår ikke kender.
let V = '?v=' + (window.OELISH_V || '1');
let metaP = null;
function freshMeta() { return metaP || (metaP = fetch('data/meta.json?t=' + Date.now(), { cache: 'no-store' }).then(r => r.ok ? r.json() : null).catch(() => null).then(m => { if (m && (m.build || m.updated)) V = '?v=' + encodeURIComponent(m.build || m.updated); return m; })); }
const cache = new Map();
export function load(path, fallback) {
  if (!cache.has(path)) cache.set(path, freshMeta().then(() => fetch('data/' + path + V)).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }).catch(e => { if (fallback !== undefined) return fallback; throw e; }));
  return cache.get(path);
}
export const D = { stile: [], stil: {}, regions: [], region: {}, countries: [], country: {}, foods: [], lessons: [], shops: [], shop: {}, meta: null, beers: [], beer: {}, producers: [], deals: [], humle: [], hop: {}, ready: false };

export async function init() {
  const m = await freshMeta();
  const [g, r, c, f, l, s, hu] = await Promise.all([load('kb/stile.json'), load('kb/regions.json'), load('kb/countries.json'), load('kb/foods.json'), load('kb/learn.json'), load('shops.json', { shops: [] }), load('kb/humle.json', { humle: [] })]);
  D.stile = g.stile; D.stile.forEach(x => D.stil[x.id] = x);
  D.regions = r.regions; D.regions.forEach(x => D.region[x.id] = x);
  D.countries = c.countries; D.countries.forEach(x => D.country[x.id] = x);
  D.humle = hu.humle; D.humle.forEach(x => D.hop[x.id] = x);
  D.foods = f.foods; D.lessons = l.lessons;
  D.shops = s.shops || []; D.shops.forEach(x => D.shop[x.id] = x); D.excluded = s.excluded || [];
  D.meta = m;
  D.ready = true;
}
// Et ølindeks (beers.json, sold.json, home.json: én liste pr. kolonne) → øl-objekter
// (from, to: kun disse rækker)
function rowsOf(j, producers, from = 0, to = j.n) {
  const C = {}; j.cols.forEach((c, i) => { C[c] = j.data[i]; });
  const out = new Array(to - from);
  for (let i = from; i < to; i++) {
    const w = { id: C.id[i], fid: C.fs[i] + C.fn[i], n: C.n[i], pr: producers[C.pr[i]] || '', y: C.y[i] || null, z: C.z[i], c: C.c[i], co: C.co[i], r: C.r[i], g: C.g[i] || [], p: C.p[i], ps: C.ps[i], s: C.s[i] || 0, ab: C.ab[i] || (C.o[i] && C.o[i].includes('alkfri') ? 0 : null), md: C.md[i] || 0, hu: C.hu[i] || [], dw: C.dw[i], o: C.o[i] || [], dl: C.dl[i] || 0 };
    for (const k of ['pk', 'pm', 'pq', 'p6', 'q6', 'xp', 'gp', 'z']) w[k] = C[k][i] || null; // pk: sælges kun i pakker à pk
    // butikker med øllen på lager: [butik, kassepris], billigste først (fladt i filen: indeks, pris, indeks, pris …)
    { const a = C.sh[i] || []; w.sh = []; for (let k = 0; k + 1 < a.length; k += 2) w.sh.push([j.shopIdx[a[k]], a[k + 1]]); }
    if (C.sx[i]) { const a = C.sx[i]; w.sx = []; for (let k = 0; k + 2 < a.length; k += 3) w.sx.push([j.shopIdx[a[k]], a[k + 1], a[k + 2]]); }
    applyQty(w);
    w.kn = fold(w.pr + ' ' + w.n + ' ' + (w.y || '')); // navnet alene (til relevans)
    w.k = fold(w.pr + ' ' + w.n + ' ' + (w.y || '') + ' ' + ((D.region[w.r] || {}).name || '') + ' ' + ((D.country[w.co] || {}).name || '') + ' ' + w.g.map(g => (D.stil[g] || {}).name || '').join(' ')); // søgetekst: navn, bryggeri, årgang, region, land, stile
    out[i - from] = w;
  }
  return out;
}
// Øllene på lager (data/beers.json). Hentes først, når en side har brug for dem. Har brugeren gemt en øl, der er udsolgt, hentes de
// udsolgte også, før siden tegnes – ellers ville den mangle i kælderen, ølpasset og forslagene.
let beersP = null, soldP = null;
export function beers() {
  if (!beersP) beersP = load('beers.json', null).then(async j => {
    if (!j || !j.data) { beersP = null; return D.beers; }
    D.producers = j.producers || [];
    D.beers = rowsOf(j, D.producers);
    D.beers.forEach(w => D.beer[w.id] = w);
    if ([...store.refIds()].some(id => !D.beer[id])) await addSold();
    return D.beers;
  });
  return beersP;
}
function addSold() {
  if (!soldP) soldP = load('sold.json', null).then(j => {
    if (!j || !j.data) { soldP = null; return; }
    const L = rowsOf(j, D.producers); L.forEach(w => { D.beer[w.id] = w; }); D.beers.push(...L);
    // brugerens gemte øl, som har fået nyt id: hent flyttetabellen (kun når det er nødvendigt) og skriv dem om
    if ([...store.refIds()].some(id => !D.beer[id])) moved().then(mv => { if (store.migrate(mv)) console.info('Ølish: opdaterede id for gemte øl'); });
  });
  return soldP;
}
// Alle øl, også de udsolgte (ølsiden, bryggeriet, venners profiler, søgning uden "På lager")
export const allBeers = () => beers().then(addSold).then(() => D.beers);
// Forsidens egne øl (data/home.json): { finds, deals, list, img } – uden at vente på hele indekset
export async function home() {
  const j = await load('home.json', null); if (!j || !j.data) return null;
  const list = rowsOf(j, j.producers).map(w => D.beer[w.id] || (D.beer[w.id] = w));
  return { finds: j.finds, deals: j.deals, value: j.value || [], medal: j.medal || [], list, img: j.img || {} };
}
// Én øl ud fra dens id – uden at vente på hele indekset: data/id/<xx>.json er samme indeks (også udsolgte), skåret efter id'ets to
// første tegn. Findes filen ikke (uden net), bruges hele indekset. null = øllen findes ikke (mere) – måske under et nyt id (moved).
const idPos = (j, id) => j && j.data ? j.data[j.cols.indexOf('id')].indexOf(id) : -1;
const idFile = id => load('id/' + encodeURIComponent(id.slice(0, 2)) + '.json', null);
export async function findBeer(id) {
  if (!id) return null;
  if (!D.beer[id]) {
    const j = await idFile(id), i = idPos(j, id);
    if (i >= 0) { const w = rowsOf(j, j.producers, i, i + 1)[0]; if (!D.beer[id]) D.beer[id] = w; }
    else if (!j) await allBeers();
  }
  return D.beer[id] || null;
}
// Siden åbnes direkte på en vin: hent dens filer, mens resten af siden starter (kaldes før init)
export async function warmBeer(id) {
  const j = await idFile(id), i = idPos(j, id); if (i < 0) return;
  const s = j.data[j.cols.indexOf('fs')][i]; load('w/' + s + '.json', {}); load('h/' + s + '.json', {});
}
// Prisvalget (1, 6 eller 12 flasker): alle øl regnes om, og appen tegner siden igen
export function chooseQty(n) { setQty(n); for (const w of Object.values(D.beer)) applyQty(w); window.dispatchEvent(new Event('oelish:antal')); }
// Gamle øl-id → nyt id (data/moved.json, skrives af assemble)
export const moved = () => load('moved.json', { map: {} }).then(j => (j && j.map) || {});
export const shard = fid => fid.slice(0, 2);
// Gem alle ølsider (detaljer og prishistorik) til brug uden net: filerne hentes, så service workeren gemmer dem
export async function saveAllOffline(progress) {
  await allBeers(); await freshMeta();
  const S = [...new Set(D.beers.map(w => shard(w.fid)))].sort(); await load('home.json', null); await load('img.json', null); const files = [...S.map(x => 'w/' + x + '.json'), ...S.map(x => 'h/' + x + '.json')];
  let done = 0, bytes = 0, fail = 0; const q = files.slice();
  const worker = async () => { while (q.length) { const f = q.shift(); try { const r = await fetch('data/' + f + V); if (!r.ok) throw 0; bytes += (await r.arrayBuffer()).byteLength; } catch (e) { fail++; } done++; progress && progress(done, files.length, bytes); } };
  await Promise.all([worker(), worker(), worker(), worker()]);
  try { localStorage.setItem('oelish.offline', JSON.stringify({ build: (D.meta && D.meta.build) || '', date: new Date().toISOString().slice(0, 10), files: files.length - fail })); } catch (e) { }
  return { files: files.length, fail, bytes };
}
export async function beerDetail(id) {
  const w = D.beer[id]; if (!w) return null;
  const s = await load('w/' + shard(w.fid) + '.json', {});
  return s[id] || null;
}
export async function beerHistory(id) {
  const w = D.beer[id]; if (!w) return null;
  const s = await load('h/' + shard(w.fid) + '.json', {});
  return s[id] || null;
}
// Prishistorikken er for kort til at tale om en normalpris de første 21 dage (samme grænse som DEAL_SPAN i scrape/assemble.mjs)
export const youngHistory = () => { const d = D.meta && D.meta.days && D.meta.days[0]; return !d || (new Date(D.meta.updated) - new Date(d)) / 864e5 < 21; };
export const dealTitle = () => youngHistory() ? 'Største prisfald lige nu' : 'Virkelig gode tilbud lige nu';
export async function deals() { const d = await load('deals.json', { deals: [] }); return d.deals || []; }
export async function sales() { const d = await load('deals.json', { sales: [] }); return d.sales || []; }
export async function finds() { const d = await load('deals.json', { finds: [] }); return d.finds || []; }
export async function weekly() { const d = await load('deals.json', { weekly: [] }); return d.weekly || []; }
export const family = fid => D.beers.filter(w => w.fid === fid).sort((a, b) => (b.y || 0) - (a.y || 0) || (a.z || 0) - (b.z || 0));
// bryggeriet foran navnet – medmindre navnet allerede begynder med den ("Opus One" hos Opus One, "Chateau Croque Michotte Øko")
const startsWithPr = w => { const a = fold(w.pr), b = fold(w.n); return !!a && (b === a || b.startsWith(a + ' ')); };
export const prefixPr = w => !!w.pr && !startsWithPr(w);
export const beerName = w => (prefixPr(w) ? w.pr + ' ' : '') + w.n + (w.y ? ' ' + w.y : '') + (w.z ? ` (${String(w.z).replace('.', ',')} cl)` : '');
export const regionName = id => (D.region[id] || {}).name || '';
export const countryName = id => (D.country[id] || {}).name || id || '';
export const hasBeers = () => D.beers.length > 0;
