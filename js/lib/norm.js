// Fælles normalisering – bruges både af siden (ES-modul) og af scrape/assemble.mjs.
export const fold = s => String(s || '').toLowerCase()
  .replace(/æ/g, 'ae').replace(/ø/g, 'o').replace(/å/g, 'a').replace(/ß/g, 'ss')
  .normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/['’`´]/g, '');
export const norm = s => fold(s).replace(/[^a-z0-9]+/g, ' ').trim();
// FNV-1a → base36, 8 tegn. Stabil id for en øl/familie.
export function hid(s) {
  let h1 = 0x811c9dc5, h2 = 0x01000193 ^ 0x5bd1e995;
  for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); h1 = Math.imul(h1 ^ c, 0x01000193) >>> 0; h2 = Math.imul(h2 ^ c, 0x5bd1e995) >>> 0; h2 ^= h2 >>> 15; }
  return (h1.toString(36).padStart(7, '0') + h2.toString(36).padStart(7, '0')).slice(0, 4) + h2.toString(36).padStart(7, '0').slice(-4);
}
// Kroner: hele kroner, men med øre når prisen har det (99,95 kr.)
export const kr = (v, d) => { if (v == null || isNaN(v)) return '–'; if (d == null) d = Math.abs(Math.round(v * 100) % 100) ? 2 : 0; return Number(v).toLocaleString('da-DK', { minimumFractionDigits: d, maximumFractionDigits: d }); };
export const TYPES = { i: 'IPA og pale ale', l: 'Pilsner og lager', s: 'Stout og porter', u: 'Surøl og vildgær', b: 'Belgisk', w: 'Hvedeøl', m: 'Ale og mørk øl', k: 'Barley wine og stærk ale', a: 'Andre' };
