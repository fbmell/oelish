// Produktbilleder (fra butikkerne – Ølish kopierer dem ikke). Ren kode uden DOM: bruges af scrape/assemble.mjs (vælger ét billede pr.
// øl til data/img.json) og af siden (ølsiden og de små billeder i øllisterne).
// Butikker med rene flaskefotos på hvid baggrund først.
export const IMG_PREF = ['beershoppen', 'vildmedvin', 'brygshoppen', 'trappist', 'humledrik', 'thebeerhive', 'bestofbeers', 'oeltanken', 'beerfam', 'hosrune', 'oelbiksen', 'oel2go', 'uhrskov', 'osterbro', 'toenden', 'havnensvin', 'whiskydk', 'agoodcase'];
const rank = s => { const i = IMG_PREF.indexOf(s); return i < 0 ? 99 : i; };
// billedadresserne for en øls tilbud, bedste først (på lager først, så butiksrækkefølgen)
export const imgUrls = offers => [...new Set((offers || []).filter(o => o.im && !/placeholder|no[-_]?image|default(?!-title)/i.test(o.im)).sort((a, b) => ((b.st || 0) - (a.st || 0)) || rank(a.s) - rank(b.s)).map(o => o.im))];
// bed butikkens billedserver om en passende størrelse (bredde i px); ukendte servere får adressen uændret
export function sized(u, w = 480) {
  if (!u) return u;
  if (/cdn\.shopify\.com|\/cdn\/shop\//.test(u)) return u.replace(/([?&])width=\d+/i, '$1').replace(/[?&]$/, '') + (u.includes('?') ? '&' : '?') + 'width=' + w;
  if (/getimage\.ashx/i.test(u)) return u.replace(/([?&])Width=\d+/i, '$1Width=' + Math.round(w * 0.75)).replace(/([?&])Height=\d+/i, '$1Height=' + Math.round(w * 1.5));
  if (/\/wp-content\/uploads\/.*-\d+x\d+\.(jpe?g|png|webp)$/i.test(u) || w > 200) return u;
  return u;
}
