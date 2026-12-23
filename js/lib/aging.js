// Drik frisk eller gem? Ren funktion – bruges af scrape/assemble.mjs og af siden.
// Udgangspunktet er stilens typiske holdbarhed (data/kb/stile.json: aging [fra, til] i år). Styrke, fad og årgang flytter vinduet.
export const NOW = new Date().getFullYear();
// → { from, to, src: 'estimat', fresh, why: [..] } eller null
export function windowFor(stil, { ab = null, y = null, ba = false } = {}, now = NOW) {
  if (!stil || !stil.aging) return null;
  let [a, b] = stil.aging; const why = [`${stil.name}: typisk ${b < 1 ? 'højst ' + Math.round(b * 12) + ' måneder' : (a ? a + '–' : 'op til ') + b + ' år'}`];
  if (b <= 1) { why.push(['i', 'l', 'w'].includes(stil.color) ? 'Humle- og hvededuft falmer hurtigt: køb den så frisk som muligt, og opbevar den koldt' : 'Frisk frugt og lav styrke holder ikke længe'); return { from: y || now, to: Math.max(y || now, now), src: 'estimat', fresh: true, why }; }
  if (ab != null) { if (ab >= 11) { b *= 1.25; why.push('Over 11 % alkohol: holder længere'); } else if (ab < 6 && !['u'].includes(stil.color)) { b *= .5; a = 0; why.push('Under 6 % alkohol: holder kortere'); } }
  if (ba) { b *= 1.15; why.push('Fadlagret: moden fra start, men tåler tid'); }
  const from = (y || now) + Math.round(a), to = (y || now) + Math.max(1, Math.round(b)); if (!y) why.push('Uden årgang: regnet fra i år');
  return { from, to, src: 'estimat', why };
}
// Øl, man selv har skrevet ind i kælderen: stil, årgang og navn → samme regning
export const estimate = ({ stile = [], vintage = null, ab = null, name = '' }, now = NOW) => windowFor(stile[0], { ab, y: vintage, ba: /barrel|fadlagret|bourbon/i.test(name) }, now);
// Hvor er den i vinduet lige nu?
export function status(dw, now = NOW) {
  if (!dw) return null;
  if (dw.fresh) return dw.from < now - 1 ? { k: 'over', txt: 'Nok for gammel' } : { k: 'frisk', txt: 'Drik frisk' };
  if (now < dw.from) return { k: 'gem', txt: `Bedst fra ${dw.from}` };
  if (now > dw.to) return { k: 'over', txt: 'Over sit bedste' };
  const left = dw.to - now, span = Math.max(1, dw.to - dw.from);
  if (left <= 1 && span > 3) return { k: 'snart', txt: 'Drik snart' };
  if (left >= 3) return { k: 'klar', txt: `Kan gemmes til ${dw.to}` };
  return { k: 'klar', txt: 'Klar nu' };
}
