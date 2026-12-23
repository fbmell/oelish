// Søgning i almindelige ord: "imperial stout under 80 kr fra Danmark", "trappist", "ipa med citra", "over 10 %", "juleøl 2026" –
// og stavefejl ("cantilon", "gueuse"). Ren funktion af data (D), så den kan bruges af alle søgefelter og testes med node.
import { fold } from './norm.js';
import { price, cheapFirst, PRICEY } from './price.js';

const W = s => new RegExp('(?:^|\\s)(?:' + s + ')(?=\\s|$)');
// brede typeord. Smallere navne (neipa, geuze, imperial stout …) findes som stil
const TYPE_WORDS = [
  ['i', 'humlet ol|humlede ol|humlet|humlede'], ['l', 'lagerol|undergaeret|undergaerede|lyst ol|lyse ol'], ['s', 'sort ol|sorte ol'], ['u', 'surol|sur ol|sure ol|sur|sure|syrlig|syrlige|sour|sours|vildgaeret|vildgaerede'],
  ['b', 'klosterol|abbedi ol|abbediol|abbey|belgiske ol|belgisk ol'], ['w', 'hvedeol|hvede ol'], ['m', 'morkt ol|morke ol|mork ol|ale|ales'], ['k', 'staerk ale|staerkt ol|staerke ol|staerk ol']];
// "ipa", "stout", "lambic" … gælder hele familien (også dobbelt ipa, imperial stout, geuze); [ord, stil, brede ord]
const FAM = [['ipa|ipaer|ipa er|india pale ale', i => i.color === 'i' && i.id !== 'pale-ale'], ['stout|stouts', i => /stout/.test(i.id)], ['porter|portere', i => /porter/.test(i.id)], ['lager|lagers', i => i.color === 'l'], ['pilsner|pilsnere|pils', i => /pilsner/.test(i.id)],
  ['lambic|lambik|lambics', i => ['lambic', 'geuze', 'kriek'].includes(i.id)], ['bock', i => /bock/.test(i.id) && i.id !== 'weizenbock'], ['hvede|weizen|weissbier|wheat', i => i.color === 'w']];
const CO_ADJ = { belgisk: 'BE', tysk: 'DE', engelsk: 'GB', britisk: 'GB', skotsk: 'GB', walisisk: 'GB', irsk: 'IE', norsk: 'NO', svensk: 'SE', hollandsk: 'NL', nederlandsk: 'NL', estisk: 'EE', lettisk: 'LV', litauisk: 'LT', polsk: 'PL', amerikansk: 'US', tjekkisk: 'CZ', ostrigsk: 'AT', italiensk: 'IT', spansk: 'ES', fransk: 'FR', canadisk: 'CA', finsk: 'FI', islandsk: 'IS', faerosk: 'FO', ungarsk: 'HU', schweizisk: 'CH', japansk: 'JP', newzealandsk: 'NZ', australsk: 'AU', dansk: 'DK', portugisisk: 'PT', rumaensk: 'RO', kroatisk: 'HR', graesk: 'GR', brasiliansk: 'BR', ukrainsk: 'UA' };
const CO_EN = { BE: 'belgium belgien', DE: 'germany deutschland', GB: 'uk england skotland scotland wales storbritannien', NL: 'netherlands holland nederland', US: 'usa amerika', CZ: 'czech tjekkiet', DK: 'denmark', NO: 'norway', SE: 'sweden sverige', EE: 'estonia', PL: 'poland', IE: 'ireland', IT: 'italy', ES: 'spain', FR: 'france', AT: 'austria' };
const FOOD_WORDS = { oksekod: 'oksekod|okse|bof|boffer|steg|roastbeef|entrecote', burger: 'burger|burgere', lam: 'lam|lammekolle|lammeskank|lammeculotte', vildt: 'vildt|hjort|radyr|vildsvin|fasan|due', svin: 'svin|svinekod|gris|flaesk|flaeskesteg|kotelet', fjerkrae: 'fjerkrae|kylling|kalkun', and: 'and|andesteg|andebryst|gas', grill: 'grill|grillmad|bbq|barbecue|ribs|pulled pork', charcuteri: 'charcuteri|palaeg|tapas|polse|polser|skinke', fisk: 'fisk|torsk|rodspaette|fish and chips', laks: 'laks|rogt laks|orred|makrel|sild', skaldyr: 'skaldyr|osters|muslinger|moules|rejer|hummer', sushi: 'sushi|asiatisk|kinesisk', krydret: 'krydret|staerk mad|karry|curry|indisk|thai|thaimad|chili|chili con carne|mexicansk|tacos', pizza: 'pizza|pasta|italiensk mad|lasagne', smorrebrod: 'smorrebrod|frokost|rugbrod', julemad: 'julemad|julefrokost|juleaften', svampe: 'svampe|troffel|risotto', salat: 'salat|gront|vegetar|vegetarisk', 'ost-hard': 'ost|oste|gruyere|cheddar|comte|parmesan', 'ost-bla': 'blaskimmel|bla ost|blaskimmelost|stilton|roquefort|gorgonzola', 'ost-ged': 'gedeost|frisk ost|friskost', 'dessert-frugt': 'dessert|kage|frugtdessert|aeblekage|is', chokolade: 'chokolade|chokoladekage|brownie', aperitif: 'aperitif|velkomst|snacks|chips|nodder' };
const STOP = new Set('ol oller ollet olet beer en et til med og fra i der som god gode godt lidt noget nogle den det de en af pa for ved om min mit mine jeg vil gerne skal kan der er flaske flasker dase daser type slags smag gerne helst mere mest meget nok ogsa samt eller humle procent alkohol'.split(' '));
const FLAG_WORDS = [['oko', 'oko|okologisk|okologiske|organic'], ['tilbud', 'tilbud|pa tilbud|nedsat|udsalg'], ['md', 'medalje|medaljer|medaljevinder|medaljevindere|praemieret|praemierede|prisvindende|guldmedalje|guld medalje'], ['alkfri', 'alkoholfri|alkoholfrie|alkoholfrit|uden alkohol'], ['ba', 'fadlagret|fadlagrede|barrel aged|barrelaged|bourbon barrel|ba|bba'], ['trap', 'trappist|trappister|trappistol|trappistes|trappiste'], ['glu', 'glutenfri|glutenfrit|gluten free|uden gluten'], ['stor', 'stor flaske|store flasker|75 cl|deleflaske|deleflasker']];
const SORT_WORDS = [['pris', 'billig|billige|billigste|billigst|budget|prisvenlig|prisvenlige'], ['md', 'bedste|topol|flest medaljer'], ['mp', 'mest for pengene|mest ol for pengene|bedste kob|value'], ['ab', 'staerkeste|staerkest']];
// en stil og de stile, der hører til samme familie, ud fra søgeordet
const stilSets = D => D._fam || (D._fam = FAM.map(([s, f]) => [s, new Set(D.stile.filter(f).map(g => g.id))]));

let VOC = null; // ord → antal (fra øllenes søgetekst, stile, humler, regioner, lande og søgeordene her)
function vocab(D) {
  if (VOC && VOC.n === D.beers.length) return VOC;
  const m = new Map(); const add = (t, k = 1) => { for (const x of fold(t).split(/[^a-z0-9]+/)) if (x.length >= 3) m.set(x, (m.get(x) || 0) + k); };
  for (const w of D.beers) add(w.k);
  for (const g of D.stile) { add(g.name, 50); (g.syn || []).forEach(s => add(s, 20)); }
  for (const x of D.humle || []) { add(x.name, 40); (x.aliases || []).forEach(s => add(s, 20)); }
  for (const r of D.regions) { add(r.name, 50); (r.aliases || []).forEach(s => add(s, 20)); }
  for (const c of D.countries) add(c.name, 50);
  for (const s of [...TYPE_WORDS.map(x => x[1]), ...FAM.map(x => x[0]), ...Object.values(FOOD_WORDS), ...FLAG_WORDS.map(x => x[1]), ...SORT_WORDS.map(x => x[1]), Object.keys(CO_ADJ).join('|'), [...STOP].join('|'), 'under over hojst maks max cirka omkring kroner mellem indtil']) add(s.replace(/\|/g, ' '), 100);
  VOC = { m, n: D.beers.length }; return VOC;
}
// Damerau-Levenshtein (nabobytte tæller som én fejl), stopper når afstanden overstiger max
export function dist(a, b, max = 2) {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  const n = a.length, m = b.length; let prev2 = null, prev = Array.from({ length: m + 1 }, (_, j) => j);
  for (let i = 1; i <= n; i++) {
    const cur = [i]; let best = i;
    for (let j = 1; j <= m; j++) {
      let v = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (prev2 && i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, prev2[j - 2] + 1);
      cur.push(v); if (v < best) best = v;
    }
    if (best > max) return max + 1;
    prev2 = prev; prev = cur;
  }
  return prev[m];
}
// Ret et ord, der ikke findes i data, til det nærmeste ord, der gør (højst 1 fejl i korte ord, 2 i lange)
// – også et ord, der kun står i ganske få øl, hvis et meget hyppigere ord ligner ("cantilon" → "cantillon")
function correct(word, V) {
  if (word.length < 4 || /\d/.test(word)) return null;
  const own = V.m.get(word) || 0; if (own >= 5) return null;
  const max = word.length <= 5 ? 1 : 2; let best = null, bd = max + 1, bf = 0;
  for (const [t, f] of V.m) { if (t === word || Math.abs(t.length - word.length) > max || t[0] !== word[0] && t[1] !== word[1]) continue; if (own && f < 20 * own + 30) continue; const d = dist(word, t, own ? 1 : max); if (d < bd || (d === bd && f > bf)) { best = t; bd = d; bf = f; } }
  return bd <= (own ? 1 : max) ? best : null;
}

export function parseQuery(q, D) {
  const P = { words: [], t: new Set(), co: null, r: null, g: null, gs: null, hu: null, food: null, pr: null, pmin: null, pmax: null, amin: null, amax: null, y: null, flags: new Set(), sort: null, fixed: [], chips: [] };
  let t = ' ' + fold(q).replace(/[^a-z0-9,.%\-]+/g, ' ').replace(/(\d)\.(\d{3})/g, '$1$2').replace(/\s+/g, ' ') + ' ';
  if (!t.trim()) return P;
  // stavefejl
  const V = vocab(D);
  t = ' ' + t.trim().split(' ').map(x => { if (x.includes('-') && x.split('-').every(p => p.length < 4 || V.m.has(p))) return x; const c = correct(x, V); if (c) { P.fixed.push([x, c]); return c; } return x; }).join(' ') + ' ';
  const take = re => { const m = t.match(re); if (m) t = t.replace(m[0], ' '); return m; };
  let m; const N = s => +String(s).replace(',', '.');
  // bryggerier, hvis navn kun består af fyldord og meget korte ord (To Øl), findes før fyldordene ryger ud
  for (const p of D.producers || []) { const f = fold(p).replace(/[^a-z0-9]+/g, ' ').trim(); if (f.length > 3 && f.split(' ').every(x => STOP.has(x) || x.length < 3) && take(new RegExp('(?:^|\\s)' + f + '(?=\\s|$)'))) { P.pr = p; break; } }
  // styrke: "over 10 %", "under 5%", "8 %"
  if ((m = take(/\b(\d{1,2}(?:[.,]\d)?)\s*(?:-|til)\s*(\d{1,2}(?:[.,]\d)?)\s*%/))) { P.amin = N(m[1]); P.amax = N(m[2]); }
  if ((m = take(/\b(?:over|mindst|mere end|fra)\s*(\d{1,2}(?:[.,]\d)?)\s*(?:%|procent)/))) P.amin = N(m[1]);
  if ((m = take(/\b(?:under|hojst|max|maks|mindre end)\s*(\d{1,2}(?:[.,]\d)?)\s*(?:%|procent)/))) P.amax = N(m[1]);
  if ((m = take(/\b(\d{1,2}(?:[.,]\d)?)\s*%/))) { P.amin = N(m[1]) - .5; P.amax = N(m[1]) + .5; }
  // pris
  if ((m = take(/\b(\d{2,5})\s*(?:-|til)\s*(\d{2,5})\s*(?:kr|kroner|,-)(?=\s|$)/)) || (m = take(/\bmellem\s*(\d{2,5})\s*og\s*(\d{2,5})\b/))) { P.pmin = +m[1]; P.pmax = +m[2]; }
  if ((m = take(/\b(?:under|max|maks|hojst|op til|billigere end|mindre end|indtil)\s*(\d{2,5})\s*(?:kr|kroner|,-)?(?=\s|$)/))) P.pmax = +m[1];
  if ((m = take(/\b(?:over|mindst|dyrere end|mere end|fra)\s*(\d{2,5})\s*(?:kr|kroner|,-)(?=\s|$)/)) || (m = take(/\b(?:over|mindst|dyrere end|mere end)\s*(\d{2,5})\b/))) P.pmin = +m[1];
  if ((m = take(/\b(?:omkring|cirka|ca)\s*(\d{2,5})\s*(?:kr|kroner|,-)?(?=\s|$)/)) || (m = take(/\b(\d{2,5})\s*(?:kr|kroner|,-)(?=\s|$)/))) { P.pmin = Math.round(+m[1] * 0.8); P.pmax = Math.round(+m[1] * 1.2); }
  if ((m = take(/\b(20[0-4]\d)\b/))) P.y = +m[1];
  t = t.replace(/%/g, ' ');
  // stil (navn eller synonym, længste først) – før land og flag, så "belgisk ipa" og "tjekkisk pilsner" er stile
  const fam = new Set(FAM.flatMap(x => x[0].split('|'))), grs = []; for (const g of D.stile) for (const n of [g.name, ...(g.syn || [])]) { const f = fold(n).replace(/[^a-z0-9]+/g, ' ').trim(); if (f.length >= 3 && !fam.has(f)) grs.push([f, g.id]); }
  grs.sort((a, b) => b[0].length - a[0].length);
  for (const [n, id] of grs) if (take(new RegExp('(?:^|\\s)' + n + '(?:er|e|s)?(?=\\s|$)'))) { P.g = id; P.gs = new Set([id]); break; }
  if (!P.g) for (const [s, ids] of stilSets(D)) if ((m = take(W(s)))) { P.gs = ids; P.gw = m[0].trim(); break; }
  // sortering, flag, mad
  for (const [k, s] of SORT_WORDS) if (take(W(s))) { P.sort = P.sort || k; }
  for (const [k, s] of FLAG_WORDS) if (take(W(s))) P.flags.add(k);
  for (const [id, s] of Object.entries(FOOD_WORDS)) { if ((m = take(new RegExp('(?:^|\\s)(?:til|med|for)\\s+(?:\\S+\\s+)?(?:' + s + ')(?=\\s|$)'))) || (/^(aperitif|julemad|smorrebrod)$/.test(id) && (m = take(W(s))))) { P.food = D.foods.find(f => f.id === id) || null; if (P.food) break; } }
  // humle: "citra", "med nelson sauvin" (ikke når det er det eneste ord, der også er et ølnavn – så søges der i navnet med)
  const hs = []; for (const x of D.humle || []) for (const n of [x.name, ...(x.aliases || [])]) { const f = fold(n).replace(/[^a-z0-9]+/g, ' ').trim(); if (f.length >= 4) hs.push([f, x.id]); }
  hs.sort((a, b) => b[0].length - a[0].length); for (const [n, id] of hs) if (take(new RegExp('(?:^|\\s)(?:med\\s+)?' + n + '(?=\\s|$)'))) { P.hu = id; P.hn = n; break; }
  // land: "fra Belgien", "belgisk", "belgium"
  for (const c of D.countries) { const names = [fold(c.name), ...(CO_EN[c.id] || '').split(' ').filter(Boolean)]; for (const n of names) if (take(new RegExp('(?:^|\\s)(?:fra\\s+|i\\s+)?' + n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?=\\s|$)'))) { P.co = c.id; break; } if (P.co) break; }
  if (!P.co) for (const [a, id] of Object.entries(CO_ADJ)) if (take(new RegExp('(?:^|\\s)' + a + '(?:e|t)?(?=\\s|$)'))) { P.co = id; break; }
  for (const [k, s] of TYPE_WORDS) if (take(W(s))) P.t.add(k);
  // region (navn eller alias, længste først) – kun hele ord
  const regs = []; for (const r of D.regions) [r.name, ...(r.aliases || [])].forEach(n => { const f = fold(n).replace(/[^a-z0-9]+/g, ' ').trim(); if (f.length >= 3) regs.push([f, r.id]); });
  regs.sort((a, b) => b[0].length - a[0].length);
  for (const [n, id] of regs) if (take(new RegExp('(?:^|\\s)(?:fra|i|paa|pa)\\s+' + n + '(?=\\s|$)'))) { P.r = id; break; } // kun efter "fra"/"i": Fanø og Møn er også bryggerinavne
  P.words = t.trim().split(/\s+/).flatMap(w => /[a-z]-[a-z]/.test(w) ? w.split('-').filter(x => x.length > 1) : [w.replace(/^[.,-]+|[.,-]+$/g, '')]).filter(w => w && !STOP.has(w) && !/^(kr|kroner|fra|i|til)$/.test(w));
  // forklaring til brugeren
  const TN = { i: 'IPA og pale ale', l: 'Pilsner og lager', s: 'Stout og porter', u: 'Surøl', b: 'Belgisk', w: 'Hvedeøl', m: 'Ale og mørk øl', k: 'Stærk ale', a: 'Andre' };
  if (P.pr) P.chips.push(P.pr);
  [...P.t].forEach(k => P.chips.push(TN[k]));
  if (P.g) P.chips.push((D.stil[P.g] || {}).name); else if (P.gs) P.chips.push('al ' + P.gw);
  if (P.r) P.chips.push((D.region[P.r] || {}).name); else if (P.co) P.chips.push((D.country[P.co] || {}).name);
  if (P.hu) P.chips.push('humlen ' + ((D.hop || {})[P.hu] || {}).name);
  if (P.food) P.chips.push('til ' + P.food.name.toLowerCase());
  const pc = x => String(Math.round(x * 10) / 10).replace('.', ',');
  if (P.amin != null && P.amax != null) P.chips.push(`${pc(P.amin)}–${pc(P.amax)} %`); else if (P.amax != null) P.chips.push(`under ${pc(P.amax)} %`); else if (P.amin != null) P.chips.push(`over ${pc(P.amin)} %`);
  if (P.pmin && P.pmax) P.chips.push(`${P.pmin}–${P.pmax} kr.`); else if (P.pmax) P.chips.push(`under ${P.pmax} kr.`); else if (P.pmin) P.chips.push(`over ${P.pmin} kr.`);
  if (P.y) P.chips.push('årgang ' + P.y);
  const FL = { oko: 'økologisk', tilbud: 'på tilbud', md: 'med medalje', alkfri: 'alkoholfri', ba: 'fadlagret', trap: 'trappist', glu: 'glutenfri', stor: 'stor flaske' };
  P.flags.forEach(f => P.chips.push(FL[f]));
  if (P.sort) P.chips.push({ pris: 'billigst først', md: 'medaljer først', mp: 'mest øl for pengene', ab: 'stærkest først' }[P.sort]);
  P.words.forEach(w => P.chips.push('"' + w + '"'));
  return P;
}

// Madens point for en øl (som på Mad-siden): stile i prioriteret rækkefølge og øltyper
export function foodScore(f, w) { let s = 0; const i = f.stile.findIndex(g => w.g.includes(g)); if (i >= 0) s += 10 - i; if (f.types.includes(w.c)) s += 4 - f.types.indexOf(w.c); return s; }
const rel = (w, words) => words.reduce((a, x) => a + (w.kn.startsWith(x) || w.kn.includes(' ' + x) ? 3 : w.kn.includes(x) ? 2 : 1), 0);

// en region med alle dens underregioner, i alle led
export function regionSet(D, id) { const out = new Set(); const add = r => { if (out.has(r)) return; out.add(r); ((D.region[r] || {}).children || []).forEach(add); }; add(id); return out; }
// flagene alene (også brugt af filterpanelet)
export const FLAG = { oko: w => w.o.includes('oko'), tilbud: w => !!w.dl || !!(w.s & 2), md: w => !!w.md, alkfri: w => w.o.includes('alkfri'), ba: w => w.o.includes('ba'), trap: w => w.o.includes('trap'), glu: w => w.o.includes('glu'), stor: w => w.z >= 70 };
// Filtrér øllene efter en tolket søgning. extra = sidens egne filtre (vinder over det, der er læst ud af teksten).
export function matchBeers(ws, P, D, extra = {}) {
  const tset = extra.t && extra.t.size ? extra.t : P.t;
  const co = extra.co || P.co, rg = extra.r || P.r, gs = extra.g ? new Set([extra.g]) : P.gs;
  const rset = rg ? regionSet(D, rg) : null;
  const pmin = extra.pmin || P.pmin, pmax = extra.pmax || P.pmax, fl = [...P.flags].map(f => FLAG[f]).filter(Boolean);
  return ws.filter(w => (!P.pr || w.pr === P.pr || w.kn.includes(fold(P.pr))) && (!P.words.length || P.words.every(x => w.k.includes(x))) && (!tset.size || tset.has(w.c)) && (!co || w.co === co) && (!rset || rset.has(w.r)) && (!gs || w.g.some(g => gs.has(g)) || (P.gw && w.kn.includes(' ' + P.gw)))
    && (!P.hu || w.hu.includes(P.hu) || w.kn.includes(P.hn)) && (!pmin || price(w) >= pmin) && (!pmax || price(w) <= pmax) && (P.amin == null || w.ab != null && w.ab >= P.amin) && (P.amax == null || w.ab != null && w.ab <= P.amax) && (!P.y || w.y === P.y)
    && fl.every(f => f(w)) && (!P.food || foodScore(P.food, w) >= 6));
}
// Øl over 500 kr. pr. stk. kommer efter de andre (sjældent relevante) – medmindre man selv søger "over 500 kr."
export function relSort(P) {
  const cf = P.pmin && P.pmin >= PRICEY ? () => 0 : cheapFirst;
  if (P.sort === 'pris') return (a, b) => price(a) - price(b);
  if (P.sort === 'md') return (a, b) => cf(a, b) || b.md - a.md || b.ps - a.ps || price(a) - price(b);
  if (P.sort === 'mp') return (a, b) => cf(a, b) || (b.mp ?? -99) - (a.mp ?? -99);
  if (P.sort === 'ab') return (a, b) => cf(a, b) || (b.ab ?? 0) - (a.ab ?? 0);
  if (P.food) return (a, b) => foodScore(P.food, b) - foodScore(P.food, a) || cf(a, b) || b.md - a.md || b.ps - a.ps || ((b.mp ?? -9) - (a.mp ?? -9));
  return (a, b) => rel(b, P.words) - rel(a, P.words) || cf(a, b) || b.ps - a.ps || b.md - a.md || price(a) - price(b);
}
