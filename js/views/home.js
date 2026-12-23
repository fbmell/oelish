// Forsiden. Det faste (øllene i data/home.json) vises med det samme; det personlige (ønskeliste, kælder, forslag) kræver hele ølindekset og
// lægges ind i sine pladser, når det er hentet – og kun, hvis brugeren har gemt noget.
import { h, kr, ICONS, structBars, typeDot } from '../ui.js';
import { getQty } from '../lib/price.js';
import { pickFinds, dealRank, fitsQty, topValue, topShops } from '../lib/picks.js';
import { D, beers, home, beerName, dealTitle } from '../data.js';
import { beerRow, noPrices, dwFromRow, wishNewsCard, findPrice, dealPrice, primeImages, qtySeg } from '../comp.js';
import { status as dwStatus } from '../lib/aging.js';
import * as store from '../store.js';
import { themeCards } from './theme.js';
import { seeds, similarTo } from '../lib/taste.js';
import { tasteCards } from './taste.js';
import { installCard } from '../install.js';
import * as PAL from '../lib/palate.js';
import { SEASON_COL } from './season.js';

// "Smag igen om en time" (js/views/sip.js): fra en time til 12 timer efter smagningen spørger forsiden, hvordan glas nr. 2 smager
// Eftersmag: kort de første 21 dage efter en sæson (forår, sommer, efterår, vinter), indtil den er set eller afvist
function seasonCard() {
  const s = PAL.dueSeason(store.get(), D); if (!s) return null;
  const [acc, bg, bg2] = SEASON_COL[s.id];
  const card = h('section.section', h('div.card.ssncard', { style: { '--acc': acc, '--sbg': bg, '--sbg2': bg2 } },
    h('div', h('h3', 'Din ', h('b.acc', 'Eftersmag'), ' er klar'), h('p.small', `${s.label}: din sæsontype, dine topøl, hvor du var – og billeder, du kan dele.`)),
    h('div', { style: { display: 'flex', gap: '8px', flexWrap: 'wrap' } }, h('a.btn.pri', { href: '#/eftersmag/' + s.key, onclick: () => { window.__ssnFrom = 1; } }, 'Se din Eftersmag'),
      h('button.btn', { type: 'button', onclick: () => { store.palFeedback('saeson:' + s.key, 'set'); card.remove(); } }, 'Ikke nu'))));
  return card;
}
function glass2Card() {
  const now = Date.now();
  const n = store.get().notes.find(x => x.kind === 'sip' && x.g2due && !x.g2 && now >= x.g2due && now - x.g2due < 12 * 3600e3 && (D.beer[x.ref] || x.free));
  if (!n) return null;
  const card = h('section.section', h('div.card.g2card', h('div', h('h3', { style: { margin: 0 } }, 'Glas nr. 2'), h('p.muted.small', { style: { margin: '2px 0 0' } }, `Hvordan smager ${n.free ? n.name : beerName(D.beer[n.ref])} nu, hvor den er blevet varmere?`)),
    h('div', { style: { display: 'flex', gap: '8px', flexWrap: 'wrap' } }, h('a.btn.pri', { href: `#/smag/${n.free ? 'fri' : n.ref}?glas=2&n=${n.uid}`, onclick: () => { window.__sipFrom = n.free ? 'fri' : n.ref; } }, 'Smag igen'),
      h('button.btn', { type: 'button', onclick: () => { store.updateNote(n.uid, { g2: { skip: 1 } }); card.remove(); } }, 'Ikke i dag'))));
  return card;
}

const rows = L => { const box = h('div.card', { style: { padding: 0, overflow: 'hidden' } }); box.append(...L); return box; };
const section = (title, link, sub, ...kids) => h('section.section', h('div.section-h', h('h2', title), link ? h('a', { href: link[0] }, link[1] + ' →') : null), sub ? h('p.small.muted', { style: { marginTop: '-6px' } }, sub) : null, kids);

export async function render(el) {
  const H = await home(), M = D.meta || {}, S = store.get(), q = getQty();
  if (H) primeImages(H.list, H.img);
  const day = Math.floor(Date.now() / 864e5), G = D.stile.filter(x => x.parents || x.children), g = G[day % G.length];
  el.append(h('section.hero',
    h('div', { html: ICONS.glass, class: 'glass' }),
    h('h1', 'God øl, forklaret – og hvor den er billigst.'),
    h('p', 'Ølish samler priserne på specialøl fra danske netbutikker og bryggerier og forklarer stilene, humlen og smagen, så du ved, hvad du køber.'),
    h('div.cta', h('a.btn.light', { href: '#/alle' }, 'Find øl'), h('a.btn.light', { href: '#/tilbud' }, 'Gode priser'), h('a.btn.light', { href: '#/mad' }, 'Øl til maden')),
    h('div.stats', H ? [h('div.stat', h('b', kr(M.in_stock)), h('span', 'øl på lager')), h('div.stat', h('b', M.shops), h('span', 'butikker'))] : null,
      h('div.stat', h('b', D.stile.length), h('span', 'ølstile')), h('div.stat', h('b', kr(M.producers || 0)), h('span', 'bryggerier')))));
  const news = h('div'), forYou = h('div'), cellar = h('div');
  // et glas i hånden: smagningerne
  el.append(news, h('section.section', h('div.grid.g3', h('a.card.taste-card.now', { href: '#/smagning' }, h('span', { html: ICONS.glass, class: 'de' }), h('div', h('h3', 'Jeg drikker en øl nu'), h('p.muted.small', 'Et lille smagsspil. Ølish husker øllen og lærer, hvad du kan lide.'))), tasteCards())), installCard());
  if (!H) el.append(noPrices());
  // sæsonens temaer (jul og nytår i december)
  { const tc = H ? themeCards(true) : null; if (tc) el.append(section('Lige nu', ['#/tema', 'Alle temaer'], null, tc)); }
  if (H) {
    const W = D.beer, F = pickFinds(H.finds.filter(f => fitsQty(f, q)), W), dl = H.deals.filter(d => W[d.id] && fitsQty(d, q)).sort((a, b) => dealRank(b, W[b.id]) - dealRank(a, W[a.id])).slice(0, 6);
    if (F.length || dl.length) el.append(h('div.section', { style: { marginBottom: '-14px' } }, qtySeg()));
    if (F.length) el.append(section('Ugens fund', ['#/tilbud?vis=fund', 'Alle prisforskelle'], 'Markant billigere i én butik end i den næstbilligste – samme øl, årgang og størrelse. Husk fragten.', rows(F.map(f => beerRow(W[f.id], { price: findPrice(f) })))));
    if (dl.length) el.append(section(dealTitle(), ['#/tilbud', 'Alle tilbud'], null, rows(dl.map(d => beerRow(W[d.id], { price: dealPrice(d, ' hos ') })))));
  }
  el.append(forYou, cellar);
  // Dagens stil + udforsk
  const explore = [['#/stilarter', 'Stilarter', `${D.stile.length} ølstile: smag, struktur, slægtskab og hvilke stile der ligner hinanden.`], ['#/humle', 'Humle', `${D.humle.length} humlesorter: duft, oprindelse og øl, der bruger dem.`], ['#/kort', 'Kort over ølverdenen', `${D.countries.length} lande og ${D.regions.length} egne – klik dig rundt.`], ['#/laer', 'Læringsforløb', `${D.lessons.length} korte forløb fra smagning til glas og lagring.`]];
  el.append(h('section.section', h('div.split',
    h('div', h('div.section-h', h('h2', 'Bliv klogere')), h('div.grid.g2', explore.map(([href, t, p]) => h('a.card', { href }, h('h3', t), h('p.muted', { style: { margin: 0 } }, p))))),
    h('div', h('div.section-h', h('h2', 'Dagens stil')),
      h('a.card', { href: '#/stil/' + g.id }, h('div', { style: { display: 'flex', gap: '8px', alignItems: 'center' } }, typeDot(g.color), h('h3', { style: { margin: 0 } }, g.name)),
        h('p.muted', { style: { marginTop: '8px' } }, g.text), structBars(g),
        h('div.chips', { style: { marginTop: '12px' } }, g.aromas.slice(0, 5).map(a => h('span.chip.gold', a))),
        g.parents ? h('p.small.muted', { style: { marginTop: '12px', marginBottom: 0 } }, 'Udsprunget af: ' + g.parents.map(p => p.name).join(' og ')) : null)))));
  if (H) {
    const W = D.beer, md = H.medal.map(i => W[i]).filter(Boolean), mp = topValue(H.list), top = topShops(H.list);
    if (md.length) el.append(section('Medaljevindere på lager', ['#/medaljer', 'Alle medaljer'], 'Øl, der har vundet ved World Beer Cup, European Beer Star eller Brussels Beer Challenge siden 2022.', rows(md.map(w => beerRow(w)))));
    if (mp.length) el.append(section('Mest øl for pengene', ['#/bedste-koeb', 'Pris og styrke'], 'Øl, der koster klart mindre end andre øl af samme stil, styrke og størrelse.', rows(mp.map(w => beerRow(w, { mp: true })))));
    if (top.length) el.append(section('Solgt i flest butikker', ['#/alle?sort=shops', 'Se alle'], null, rows(top.map(w => beerRow(w)))));
  }
  // det personlige – kun når der er gemt noget
  if (S.wish.length || S.cellar.length || S.notes.length || Object.keys(S.ratings).length || Object.values(S.likes || {}).some(l => Object.keys(l).length)) beers().then(ws => {
    if (!ws.length) return;
    news.append(...[wishNewsCard(), glass2Card(), seasonCard()].filter(Boolean));
    // Til dig: øl der ligner dem, brugeren har valgt (mindst to)
    const sd = seeds(S, D.beer), L = sd.length >= 2 ? similarTo(sd, ws, 5, { maxPrice: 500 }) : [];
    if (L.length) forYou.append(section('Til dig', ['#/forslag', 'Din smagsprofil'], null, rows(L.map(x => beerRow(x.w, { note: 'Ligner ' + x.from.n })))));
    if (S.cellar.length) {
      const ready = S.cellar.filter(b => { const dw = b.dw ? { from: b.dw[0], to: b.dw[1] } : (b.id && D.beer[b.id] ? dwFromRow(D.beer[b.id]) : null); const s = dwStatus(dw); return s && ['klar', 'frisk', 'snart', 'over'].includes(s.k); });
      cellar.append(section('Din kælder', ['#/kaelder', 'Åbn kælderen'], null, h('div.grid.g3', h('div.card.kpi', h('b', S.cellar.reduce((a, b) => a + (+b.qty || 0), 0)), h('span', 'flasker')),
        h('div.card.kpi', h('b', ready.length), h('span', 'øl klar til at drikke')), h('div.card.kpi', h('b', S.wish.length), h('span', 'på ønskelisten')))));
    }
  }).catch(e => console.warn(e));
}
