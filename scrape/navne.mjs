// Navne: bryggerier, stilarter, lande og nøgler. Bruges af tolk.mjs og assemble.mjs.
import fs from 'node:fs';
const J = p => JSON.parse(fs.readFileSync(p, 'utf8'));
export const STILE = J('data/kb/stile.json').stile, STIL = Object.fromEntries(STILE.map(s => [s.id, s]));
export const LANDE = J('data/kb/countries.json').countries, OMR = J('data/kb/regions.json').regions, HUMLE = J('data/kb/humle.json').humle;
export const fold = s => String(s || '').toLowerCase().replace(/ß/g, 'ss').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/æ/g, 'ae').replace(/ø/g, 'o').replace(/œ/g, 'oe').replace(/ł/g, 'l').replace(/đ/g, 'd').replace(/['’‘`´]/g, '').replace(/&/g, ' og ').replace(/\band\b/g, 'og').replace(/[^a-z0-9%]+/g, ' ').trim();
const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ndash: '–', mdash: '–', rsquo: '’', lsquo: '‘', ldquo: '“', rdquo: '”', hellip: '…', oslash: 'ø', aring: 'å', aelig: 'æ', Oslash: 'Ø', Aring: 'Å', AElig: 'Æ', eacute: 'é', egrave: 'è', uuml: 'ü', ouml: 'ö', auml: 'ä' };
export const plain = s => { s = String(s ?? '').replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ').replace(/<br\s*\/?>|<\/(p|li|div|h\d|tr)>/gi, ' ¶ ').replace(/<[^>]+>/g, ' '); for (let i = 0; i < 2; i++) s = s.replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16))).replace(/&(\w+);/g, (m, n) => ENT[n] ?? m); return s.replace(/[\u200b-\u200f\u2028\u2029\ufeff\u00ad]/g, '').replace(/\s+/g, ' ').trim(); };

// ---------- bryggerier ----------
const GEN = /\b(brewing|brewery|brewerys|breweries|brew|brews|brouwerij|brouwerijen|brouwers|bierbrouwerij|brasserie|brauerei|braumanufaktur|privatbrauerei|birrificio|birra|browar|pivovar|cerveza|cervesera|cerveceria|cervejaria|bryggeri|bryggeriet|gardbryggeri|gaardbryggeri|bryghus|bryghuset|brygghus|bryghuss|brygghuset|bryggerier|brugghus|brygkompagni|panimo|pihtla|craft|beer|beers|bier|co|op|company|ltd|aps|as|inc|a s|the|og|webshop|collab|trappist|trappistes|trappisten|trappister|pub|artisan|artisanal|ales|beerworks)\b/g;
export const bkey = s => { const f = fold(s); const k = f.replace(GEN, ' ').replace(/\s+/g, ' ').trim(); return k || f; };
export const BRYG = fs.readFileSync('tools/viden/bryggerier.txt', 'utf8').split('\n').filter(l => l && !l.startsWith('#')).map(l => { const [n, co, r, al, mk, t] = l.split('|').map(x => x.trim()); return { n, co, r, al: al ? al.split(';').map(x => x.trim()) : [], mk: mk ? mk.split(';').map(x => x.trim()) : [], trap: t === 't' }; });
const BK = new Map(), PRE = []; // nøgle → bryggeri; præfikser til "Bryggeri Ølnavn" uden skilletegn
for (const b of BRYG) for (const a of [b.n, ...b.al]) { BK.set(bkey(a), b); PRE.push([fold(a), b, a]); if (bkey(a) !== fold(a) && bkey(a).length > 4) PRE.push([bkey(a), b, a]); }
PRE.sort((a, b) => b[0].length - a[0].length);
const MK = BRYG.flatMap(b => b.mk.map(m => [fold(m), b])).sort((a, b) => b[0].length - a[0].length);
// navne lært af butikkerne selv: kun som begyndelse på et varenavn (de giver hverken land eller skrivemåde)
export const learn = L => { for (const n of L) { const b = { n, co: '', r: '', al: [], mk: [] }; PRE.push([fold(n), b, n]); if (bkey(n) !== fold(n) && bkey(n).length > 6) PRE.push([bkey(n), b, n]); } PRE.sort((a, b) => b[0].length - a[0].length); };
export const known = s => BK.get(bkey(s)) || null;
export const extra = new Map(); // bryggerier, vi har set hos butikkerne, men ikke har i listen: nøgle → oftest brugte skrivemåde
const tidy = s => s.replace(/\s+(brewing|brewery|beer|craft beer)?\s*(co|company|inc|ltd|aps)\.?$/i, m => /brewing|brewery/i.test(m) ? ' ' + (/brewery/i.test(m) ? 'Brewery' : 'Brewing') : '').replace(/[.,\s]+$/, '').trim();
export const brewer = s => { s = String(s || '').replace(/^[\s‘'"“”–-]+|[\s‘'"“”–-]+$/g, '').trim(); if (!s) return null; const b = known(s); return b ? b.n : tidy(s); };
export const mark = n => { const f = ' ' + fold(n) + ' '; for (const [m, b] of MK) if (f.startsWith(' ' + m + ' ') || (m.length > 6 && f.includes(' ' + m + ' '))) return b; return null; };
// "Bad Seed Brewing Neu Pilsner" → ['Bad Seed', 'Neu Pilsner']
const words = s => s.split(/\s+/).filter(Boolean);
export function splitPrefix(t) {
  const f = fold(t);
  for (const [k, b] of PRE) if (k.length > 2 && (f === k || f.startsWith(k + ' '))) {
    const w = words(t); let i = 1; while (i <= w.length && fold(w.slice(0, i).join(' ')).length < k.length) i++;
    while (i < w.length && !fold(w.slice(i).join(' ')).replace(/^(brewing|brewery|bryggeri|bryghus|beer|co|company|bryggeriet)\b\s*/, '').startsWith(fold(w.slice(i).join(' ')))) i++;
    const rest = w.slice(i).join(' ').replace(/^[\s–—:|,-]+/, ''); return [b.n, rest || t];
  }
  return null;
}
export const collab = s => { s = String(s || '').trim(); if (known(s)) return [s]; const a = s.split(/\s+(?:x|×|vs\.?|collab)\s+(?=\S)|\s*\/\s*|\s*[×]\s*/i).map(x => x.trim()).filter(Boolean); return a.flatMap(x => { if (known(x)) return [x]; const b = x.split(/\s+(?:&|og|and)\s+/i); return b.length > 1 && b.every(y => known(y)) ? b : [x]; }); };

// ---------- stilarter ----------
const WEAK = new Set(['ris', 'double', 'triple', 'alt', 'hell', 'brune', 'bruin', 'hefe', 'weiss', 'weisse', 'brown', 'amber', 'wheat', 'wild', 'wit', 'ale', 'jul', 'hazy', 'keller', 'export', 'classic', 'juicy', 'session', 'smoked', 'smoothie', 'milkshake', 'season', 'mild', 'abt', 'brett', 'kerst', 'herb', 'rauch', 'bock', 'blond', 'blonde', 'lager', 'christmas', 'xmas', 'framboise', 'foeder', 'dobbel', 'quad', 'summer ale', 'wild ale', 'sour', 'bitter', 'braggot', 'american', 'new england', 'spontaneous', 'imperial', 'ravol', 'low abv', 'alkoholfri', 'esb', 'epa', 'ne ipa', 'landbier', 'flanders', 'farmhouse', 'belgian ale', 'strong ale', 'light ale', 'blanche', 'saison', 'apa', 'lambic', 'west coast', 'ambree', 'peche', 'dessert']);
const SYN = []; for (const s of STILE) for (const a of [s.name, ...s.syn]) { const f = fold(a); if (f) SYN.push([f, s.id, WEAK.has(f)]); }
SYN.push(['imperial', 'imperial-stout', true], ['pastry', 'pastry-stout', true], ['ne pale ale', 'pale-ale', false], ['new england pale ale', 'pale-ale', false], ['fruited sour ipa', 'frugt-sour', false], ['west coast pale ale', 'pale-ale', false], ['new england session ipa', 'session-ipa', false], ['strong dark ale', 'belgisk-staerk-moerk', false], ['belgian strong', 'belgisk-staerk-moerk', false], ['dark strong ale', 'belgisk-staerk-moerk', false], ['trappist', 'belgisk-staerk-moerk', true], ['fruit beer', 'frugt-sour', false], ['frugtol', 'frugt-sour', false], ['shandy', 'golden-ale', true], ['radler', 'golden-ale', true], ['brun porter', 'porter', false], ['stout porter', 'stout', false], ['pilsner lager', 'lager', false]);
SYN.sort((a, b) => b[0].length - a[0].length);
const reCache = new Map(); const rx = w => { let r = reCache.get(w); if (!r) reCache.set(w, r = new RegExp('(?:^| )' + w.replace(/[%.]/g, '\\$&') + '(?: |$)')); return r; };
// Finder stilarten i en tekst. felt=true: teksten ER en stilangivelse (fx "Type: Sour"), så korte ord tæller også.
export function styleOf(txt, felt = false, abv = null) {
  const f = fold(txt); if (!f) return null;
  { const m = f.match(/\b(triple|quadruple|double)\b.{0,30}?\b(new england|hazy|neipa|ipa)\b/); if (m && !/stout|porter|sour/.test(m[0])) return m[1] !== 'double' ? 'tipa' : m[2] === 'ipa' ? 'dipa' : 'dneipa'; }
  let id = null;
  for (const [a, s, weak] of SYN) { if (weak && !felt) continue; if (rx(a).test(f)) { id = s; break; } }
  if (!id) return null;
  const has = r => r.test(f);
  // "IPA – Imperial / Double": ordet IPA bestemmer familien
  if (STIL[id].color !== 'i' && felt && has(/\b(ipa|dipa|tipa|neipa)\b/) && !has(/\b(sour|stout|porter|lager|pils|pilsner|lambic|wild|red|saison|gose|smoothie|pastry|brett|belgian|black|alkoholfri|free)\b/)) id = 'ipa';
  const ba = has(/\b(ba|bba|barrel aged|barrelaged|barrel|fadlagret|fad lagret|bourbon|cognac|whisky aged|rum aged)\b/);
  const S = STIL[id];
  if (S.color === 's') {
    const imp = has(/\b(imperial|double|dobbelt|russian|ris)\b/);
    if (ba && (abv == null || abv >= 7.5)) return 'ba-stout';
    if (has(/\b(pastry|dessert)\b/)) return 'pastry-stout';
    if (has(/\b(baltic|baltisk)\b/)) return 'baltisk-porter';
    if (imp && ['porter', 'baltisk-porter'].includes(id)) return 'imperial-porter';
    if (imp || (id === 'stout' && abv >= 8.5)) return 'imperial-stout';
    if (id === 'porter' && abv >= 8.5) return 'imperial-porter';
  }
  if (S.color === 'i') {
    const ne = has(/\b(neipa|new england|ne|hazy|juicy)\b/), tri = has(/\b(tipa|triple|tripel|quad|quadruple)\b/), dbl = has(/\b(dipa|double|dobbelt|imperial|dneipa)\b/);
    if (has(/\bbelgian\b/)) return 'belgisk-ipa';
    if (['black-ipa', 'milkshake-ipa', 'cold-ipa', 'session-ipa', 'belgisk-ipa', 'pale-ale'].includes(id)) return id === 'session-ipa' && has(/\b(double|dipa)\b/) ? 'dipa' : id;
    if (tri) return 'tipa'; if (dbl) return ne ? 'dneipa' : 'dipa'; if (ne) return abv >= 7.8 ? 'dneipa' : 'neipa';
    if (id === 'ipa' && abv >= 9.8) return 'tipa'; if (id === 'ipa' && abv >= 7.9) return 'dipa';
  }
  if (S.color === 'u') {
    if (id === 'frugt-sour' && has(/\b(pastry|dessert|cake|cheesecake)\b/)) return 'pastry-sour';
    if (id === 'frugt-sour' && has(/\b(lambic|lambiek)\b/)) return 'kriek';
    if (id === 'frugt-sour' && has(/\b(wild|vildtgaeret|vildgaer|mixed ferm\w*|spontan\w*)\b/)) return 'wild-ale';
  }
  if (id === 'tripel' && felt && has(/\bipa\b/)) return 'tipa';
  return id;
}
export const isStyleOnly = seg => { // er navnestumpen kun en stilbetegnelse?
  let f = ' ' + fold(seg) + ' ', hit = false;
  for (const [a] of SYN) if (f.includes(' ' + a + ' ')) { f = f.split(' ' + a + ' ').join(' '); hit = true; f = ' ' + f.trim() + ' '; }
  if (!hit) return false;
  f = f.replace(/\b(double|triple|imperial|fruited|barrel|barrelaged|aged|ba|bba|bourbon|american|english|german|czech|belgian|belgisk|tysk|engelsk|new|england|west|coast|ddh|tdh|hazy|juicy|dry|hopped|style|organic|oko|okologisk|gluten|glutenfri|free|light|dark|strong|pale|red|black|white|india|sour|smoothie|pastry|ale|ol|beer|med|with|og|coffee|kaffe|chocolate|chokolade|vanilla|vanilje|rye|oat|hop|hoppy|modern|classic|unfiltered|ufiltreret|lys|mork|traditional|\d+)\b/g, ' ').trim();
  return !f;
};
export const HOPS = HUMLE.flatMap(h => [h.name.replace(/\s*\(.*\)/, ''), ...h.aliases].map(a => [fold(a), h.id])).filter(x => x[0].length > 2).sort((a, b) => b[0].length - a[0].length);
export const hopsOf = t => { const f = ' ' + fold(t) + ' ', out = new Set(); for (const [a, id] of HOPS) { if (id === 'magnum' && !/magnum (humle|hop)|hallertau magnum/.test(f)) continue; if (id === 'galaxy' || id === 'nugget' || id === 'perle' || id === 'columbus') { if (!/humle|hop|citra|mosaic|simcoe|malt/.test(f)) continue; } if (f.includes(' ' + a + ' ')) out.add(id); } return [...out].slice(0, 8); };
const LK = LANDE.flatMap(c => [c.name, ...c.aliases].map(a => [fold(a), c.id])).sort((a, b) => b[0].length - a[0].length);
export const countryOf = (t, exact = false) => { const f = fold(t); if (!f) return null; for (const [a, id] of LK) if (exact ? f === a : rx(a).test(f)) return id; return null; };

// ---------- nøgle til at samle samme øl fra flere butikker ----------
const NOISE = new Set('ol beer the a an of de la le les den det en et og with med fra by x collab edition dase can canned bottle flaske ny nyhed bland selv pr stk organic oko okologisk okologiske ale brewing brewery bryghus bryggeri brouwerij co company'.split(' '));
const NUMW = { ii: '2', iii: '3', iv: '4', vi: '6', vii: '7', viii: '8', ix: '9', xi: '11', xii: '12' };
const SAME = { blue: 'blue', bleue: 'blue', blauw: 'blue', bla: 'blue', blauwe: 'blue', rouge: 'red', rood: 'red', rod: 'red', rode: 'red', red: 'red', blanche: 'white', wit: 'white', witte: 'white', white: 'white', blonde: 'blond', brune: 'brown', bruin: 'brown', brun: 'brown', dubbel: 'dubbel', dobbel: 'dubbel', triple: 'tripel', trippel: 'tripel', quad: 'quadrupel', quadruple: 'quadrupel', gueuze: 'geuze', christmas: 'xmas', noel: 'xmas', kerst: 'xmas', kerstbier: 'xmas', jul: 'xmas', jule: 'xmas', juleol: 'xmas', julebryg: 'xmas', donker: 'dark', strong: 'strong', vieille: 'oude', old: 'oude', oud: 'oude', oude: 'oude', anniversary: 'jubi', vol: '', pt: '', no: '', nr: '', batch: '', vintage: '', udgave: '' };
const STYLEW = new Set(STILE.flatMap(s => [s.name, ...s.syn].flatMap(x => fold(x).split(' '))).concat('double triple imperial fruited american english german czech belgian new england west coast ddh tdh hazy juicy dry hopped style pale india russian session micro'.split(' ')));
for (const w of 'ba barrel aged xmas dubbel tripel quadrupel blond brune bruin brown red black white oude geuze kriek framboise smoked rauch bitter jul wild brett dessert honey chilli pumpkin old aged winter summer hell alt extra special cream coffee chocolate vanilla rye peche cassis noel kerst christmas natural blanche wit bruin rouge'.split(' ')) STYLEW.delete(w);
export function nkey(name) {
  let f = fold(name).replace(/\b(bourbon barrel aged|bourbon ba|bba|barrel aged|barrelaged|fadlagret|fad lagret|b a)\b/g, 'ba').replace(/\b(19|20)\d\d\b/g, ' ').replace(/\d+ \d+ %|\d+ %|\d+%/g, ' ');
  let w = f.split(' ').filter(Boolean).map(x => NUMW[x] || (x in SAME ? SAME[x] : x)).filter(x => x && !NOISE.has(x));
  const core = w.filter(x => !STYLEW.has(x));
  w = core.length && !(core.length === 1 && core[0] === 'ba') ? core : w; // kun stilord tilbage ("Stout", "IPA"): så er stilen navnet
  return [...new Set(w)].sort().join(' ');
}
