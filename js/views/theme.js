// Temasider (#/tema/<id>): sæsonens spørgsmål – juleøl, øl til julemaden, vinterens mørke. Alt udvælges af butikkernes egne data:
// på lager, tilbud, "God pris" (gp), medaljer, antal butikker og prisen mod det typiske for stilen (mp).
import { h } from '../ui.js';
import { price, pricey } from '../lib/price.js';
import { D, beers } from '../data.js';
import { beerList, crumbs, noPrices, qtySeg } from '../comp.js';
import { fold } from '../lib/norm.js';

const has = (w, ...g) => g.some(x => w.g.includes(x));
const nm = (w, re) => re.test(fold(w.pr + ' ' + w.n));
// "værdi": tilbud, god pris, medalje, pris mod det typiske og hvor mange butikker der har den
const val = w => (w.dl ? w.dl / 8 : 0) + (w.gp === 1 ? 1.5 : 0) + Math.max(-2, Math.min(3, (w.mp ?? 0) / 10)) + (w.md || 0) * 1.2 + Math.min(w.ps || 1, 6) * 0.6 + (w.s & 2 ? 0.8 : 0);
const byVal = (a, b) => val(b) - val(a);
// højst to øl pr. bryggeri i en liste
const spread = (L, per = 2) => { const n = {}, f = new Set(); return L.filter(w => { if (f.has(w.fid)) return false; f.add(w.fid); return (n[w.pr] = (n[w.pr] || 0) + 1) <= per; }); }; // og kun én årgang/størrelse af samme øl

const jul = w => w.g.includes('juleoel') || nm(w, /\b(jul|jule|juleol|julebryg|xmas|x-mas|christmas|noel|kerst|natale|navidad|yule|santa|nisse|winter|vinter|weihnachts|gluehwein)\w*/);
const drink = w => !w.o.includes('alkfri');
export const THEMES = {
  juleoel: {
    title: 'Årets juleøl', emoji: '🎅', season: [11, 12], short: 'Belgiske klassikere, danske julebryg, mørke stouts – og de billigste lige nu.',
    lede: 'Juleøl er ikke én stil, men en tradition: stærkere, mørkere og mere krydret end resten af året. Her er dem, butikkerne har på lager.',
    sections: [
      ['Belgiske juleklassikere', 'Mørke, krydrede og 9–12 %. Mange kan gemmes til næste jul.', w => jul(w) && w.co === 'BE' && drink(w)],
      ['Dansk julebryg', 'Fra danske bryggerier.', w => jul(w) && w.co === 'DK' && drink(w)],
      ['Julestout og porter', 'Kaffe, chokolade, risalamande og brunkager.', w => jul(w) && w.c === 's'],
      ['Humlet jul', 'Til dig, der ikke gider kanel.', w => jul(w) && w.c === 'i' && drink(w)],
      ['Syrlig jul', 'Kirsebær, tranebær og appelsin.', w => jul(w) && w.c === 'u' && drink(w)],
      ['Juleøl under 40 kr.', 'Flest butikker og største besparelse først.', w => jul(w) && price(w) <= 40 && drink(w)],
    ],
  },
  julemad: {
    title: 'Øl til julemaden', emoji: '🎄', season: [11, 12], short: 'Til flæskesteg og and, julefrokosten, risalamande og ostebordet.',
    lede: 'And og brune kartofler vil have malt og karamel; sild og fiskefilet en frisk pilsner; risalamande en øl med kirsebær eller chokolade.',
    sections: [
      ['Til flæskesteg, and og brune kartofler', 'Malt, karamel og tørret frugt: dubbel, doppelbock og mørk belgisk.', w => has(w, 'dubbel', 'doppelbock', 'bock', 'belgisk-staerk-moerk', 'scotch-ale', 'brown-ale') && price(w) <= 120 && drink(w)],
      ['Til julefrokosten', 'Sild, fiskefilet og rejer: pilsner, helles, kölsch og witbier.', w => has(w, 'pilsner', 'tjekkisk-pilsner', 'helles', 'koelsch', 'witbier', 'vienna-lager') && price(w) <= 80 && drink(w)],
      ['Til risalamande', 'Kirsebær og vanilje: kriek, frugtsyrligt og pastry stout.', w => (has(w, 'kriek', 'flandersk-roed', 'oud-bruin') || has(w, 'pastry-stout', 'milk-stout', 'pastry-sour', 'frugt-sour') && nm(w, /\b(cherry|kirsebaer|kriek|risalamande|ris a la|mandel|almond|vanilla|vanilje)/)) && price(w) <= 150 && drink(w)],
      ['Til ostebordet', 'Quadrupel, barley wine og old ale – øllens svar på portvin.', w => has(w, 'quadrupel', 'barley-wine', 'old-ale', 'eisbock') && price(w) <= 200],
      ['Til den, der kører', 'Alkoholfri øl med smag.', w => w.o.includes('alkfri')],
    ],
  },
  nytaar: {
    title: 'Øl til nytår', emoji: '🎆', season: [12, 1], short: 'Geuze i stedet for champagne, store flasker til at dele og de vilde stouts til midnat.',
    lede: 'En god geuze har bobler, syre og tørhed som champagne. Og en imperial stout delt i små glas er en fin afslutning på året.',
    sections: [
      ['Øllens champagne', 'Geuze, brut og bière brut: tørt, syrligt og sprudlende.', w => (has(w, 'geuze', 'bruet') || w.c === 'b' && nm(w, /\bbrut\b/)) && drink(w) && !pricey(w)],
      ['Store flasker til at dele', '70 cl og op, under 200 kr.', w => w.z >= 70 && price(w) <= 200 && drink(w)],
      ['Til klokken tolv', 'Fadlagrede stouts og barley wines – hæld små glas.', w => has(w, 'ba-stout', 'barley-wine') && (w.md || w.ps > 1) && !pricey(w)],
      ['Skål uden alkohol', 'Til chaufføren og alle andre.', w => w.o.includes('alkfri')],
    ],
  },
  vinter: {
    title: 'Mørkt og varmt', emoji: '🔥', season: [1, 2, 10, 11], short: 'Stouts, portere og stærke ales til de lange aftener.',
    lede: 'Når det er koldt udenfor, må øllen gerne være mørk, stærk og drikkes langsomt ved 10–14 grader.',
    sections: [
      ['Imperial stout med medalje eller mange butikker', 'De sikre valg.', w => has(w, 'imperial-stout', 'imperial-porter', 'ba-stout') && (w.md || w.ps > 2) && !pricey(w)],
      ['Porter og stout under 50 kr.', 'Til hverdag.', w => w.c === 's' && price(w) <= 50 && drink(w)],
      ['Trappist og abbedi', 'Dubbel, quadrupel og de mørke munkeøl.', w => (w.o.includes('trap') || has(w, 'dubbel', 'quadrupel')) && !pricey(w)],
      ['Barley wine og old ale', 'Karamel, rosin og varme.', w => w.c === 'k' && !pricey(w)],
    ],
  },
  klassikere: {
    title: 'Øl, du skal have smagt', emoji: '🏛️', season: [2, 3, 4, 5, 6, 7, 8, 9], short: 'Trappister, geuzer og de store stilskabere.',
    lede: 'Grundkurset i glas: øl, som resten af ølverdenen måler sig med.',
    sections: [
      ['Trappist', 'Brygget på et kloster under munkenes opsyn.', w => w.o.includes('trap') && !pricey(w)],
      ['Lambic, geuze og kriek', 'Vildgæret øl fra dalen ved Bruxelles.', w => has(w, 'lambic', 'geuze', 'kriek') && !pricey(w) && w.co === 'BE'],
      ['Belgisk tripel, blond og saison', 'Gærens egen smag: pære, peber og nellike.', w => has(w, 'tripel', 'belgisk-staerk-lys', 'saison') && w.co === 'BE' && (w.md || w.ps > 1)],
      ['Tyske klassikere', 'Hvedeøl, doppelbock, rauchbier og pilsner fra Tyskland.', w => w.co === 'DE' && drink(w) && has(w, 'hefeweizen', 'dunkelweizen', 'weizenbock', 'doppelbock', 'rauchbier', 'helles', 'pilsner', 'dunkel', 'schwarzbier', 'koelsch')],
      ['Britiske rødder', 'Bitter, porter og stærke ales fra Storbritannien.', w => w.co === 'GB' && has(w, 'bitter', 'porter', 'old-ale', 'mild', 'brown-ale', 'barley-wine')],
    ],
  },
  sommer: {
    title: 'Øl til solskin', emoji: '☀️', season: [5, 6, 7, 8], short: 'Let, frisk og koldt: gose, witbier, pilsner og session IPA.',
    lede: 'Under 5,5 %, god syre eller frisk humle – øl, du kan drikke, når det er varmt.',
    sections: [
      ['Syrligt og friskt', 'Berliner weisse, gose og frugtsyrligt under 5,5 %.', w => has(w, 'berliner-weisse', 'gose', 'frugt-sour') && w.ab != null && w.ab <= 5.5 && price(w) <= 90],
      ['Pilsner og helles', 'Koldt og sprødt.', w => has(w, 'pilsner', 'tjekkisk-pilsner', 'helles', 'koelsch') && price(w) <= 70],
      ['Session IPA og pale ale', 'Humle uden at blive tung.', w => has(w, 'session-ipa', 'pale-ale') && (w.ab == null || w.ab <= 5.5) && price(w) <= 80],
      ['Til grillen', 'Amber, red ale og rauchbier til røg og skorpe.', w => has(w, 'amber-ale', 'red-ale', 'rauchbier', 'vienna-lager') && price(w) <= 90],
    ],
  },
};

export async function render(el, [id]) {
  const ws = await beers();
  const T = THEMES[id];
  if (!T) { // oversigt
    el.dataset.title = 'Temaer';
    el.append(h('h1', 'Temaer'), h('p.lede', 'Sæsonens spørgsmål – besvaret med øl, der er på lager.'), themeCards());
    return;
  }
  el.dataset.title = T.title;
  el.append(crumbs(['#/tema', 'Temaer'], T.title), h('h1', T.emoji + ' ' + T.title), h('p.lede', T.lede));
  if (!ws.length) { el.append(noPrices()); return; }
  const live = ws.filter(w => w.s & 1);
  const nav = h('div.chips', { style: { margin: '4px 0 8px' } });
  el.append(qtySeg(), nav);
  T.sections.forEach(([title, sub, f, sort], i) => {
    const L = spread(live.filter(f).sort(sort || byVal));
    if (!L.length) return;
    const aid = 'sek' + i;
    nav.append(h('a.chip', { href: 'javascript:void 0', onclick: () => document.getElementById(aid).scrollIntoView({ behavior: 'smooth', block: 'start' }) }, title));
    el.append(h('section.section', { id: aid }, h('div.section-h', h('h2', title), h('span.muted.small', L.length + ' øl')), h('p.small.muted', { style: { marginTop: '-6px' } }, sub), beerList(L, 8)));
  });
  el.append(h('div.section', h('p.small.muted', 'Andre temaer: ', Object.entries(THEMES).filter(([k]) => k !== id).map(([k, t], i) => [i ? ' · ' : '', h('a', { href: '#/tema/' + k }, t.title)]))));
}
// kort til forsiden og oversigten – i sæsonen (måned) først
export function themeCards(onlySeason) {
  const m = new Date().getMonth() + 1;
  const L = Object.entries(THEMES).filter(([, t]) => !onlySeason || t.season.includes(m));
  if (!L.length) return null;
  return h('div.grid.g3', L.map(([k, t]) => h('a.card.theme-card', { href: '#/tema/' + k }, h('div.theme-emoji', t.emoji), h('h3', { style: { margin: '6px 0 4px' } }, t.title), h('p.muted.small', { style: { margin: 0 } }, t.short))));
}
