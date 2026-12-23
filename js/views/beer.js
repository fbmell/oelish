import { h, kr, TYPES, typeDot, structBars, empty, bottle, stars, toast, fmtDate, ICONS } from '../ui.js';
import { price, perLiter, getQty } from '../lib/price.js';
import { goodPrice } from '../lib/goodprice.js';
import { imgUrls, sized } from '../lib/img.js';
import { D, allBeers, findBeer, hasBeers, beerDetail, beerHistory, family, beerName, moved, youngHistory } from '../data.js';
import { crumbs, dwBlock, dwFromRow, priceChart, wishBtn, beerRow, qtySeg, MEDAL, pct } from '../comp.js';
import * as store from '../store.js';
import { FACES } from '../lib/faces.js';
import { enabled as rum } from '../sync.js';

export async function render(el, [id]) {
  const w = await findBeer(id);
  if (!w) { const mv = await moved(); if (mv[id] && await findBeer(mv[id])) { location.replace('#/oel/' + mv[id]); return; } }
  if (!w) { el.append(empty('Øllen findes ikke', 'Den kan være udgået af butikkerne siden sidste opdatering.', h('a.btn', { href: '#/alle' }, 'Til øllene'))); return; }
  el.dataset.title = beerName(w);
  const [d, hist] = await Promise.all([beerDetail(id), beerHistory(id)]);
  const reg = D.region[w.r], co = D.country[w.co];
  el.append(crumbs(['#/alle', 'Øl'], co ? ['#/land/' + co.id, co.name] : null, reg ? ['#/region/' + reg.id, reg.name] : null, w.n));
  // butikkerne sorteres efter kasseprisen (stykpris ved køb af højst 12, fx 6 stk.) – den pris de fleste køber til
  const offers = (d && d.offers || []).slice().sort((a, b) => (b.st - a.st) || cp(a).p - cp(b).p || a.p - b.p);
  const best = offers.find(o => o.st) || offers[0];
  const bc = best ? cp(best) : null;
  const dw = d && d.dw ? d.dw : dwFromRow(w);
  const r = store.rating(id);
  // Hoved
  el.append(h('div.split.beerpage',
    h('div.w-head',
      h('div', { style: { display: 'flex', gap: '18px', alignItems: 'flex-start' } }, beerPhoto(w, offers),
        h('div', { style: { minWidth: 0, flex: 1 } }, h('div.muted', { style: { fontWeight: 500 } }, w.pr ? h('a', { href: '#/bryggeri/' + encodeURIComponent(w.pr) }, w.pr) : ''), h('h1', { style: { marginBottom: '8px' } }, w.n + (w.y ? ' ' + w.y : '')),
          h('div.chips', h('span.chip', typeDot(w.c), TYPES[w.c] || 'Øl'), co ? h('a.chip', { href: '#/land/' + co.id }, co.name) : null, reg ? h('a.chip', { href: '#/region/' + reg.id }, reg.name) : null,
            w.g.map(g => D.stil[g] ? h('a.chip.beer', { href: '#/stil/' + g }, D.stil[g].name) : null), w.z ? h('span.chip', { title: w.o.includes('zca') ? 'Butikken skriver ikke størrelsen. Ølish har brugt bryggeriets sædvanlige.' : '' }, (w.o.includes('zca') ? 'ca. ' : '') + String(w.z).replace('.', ',') + ' cl') : null, w.ab != null ? h('span.chip', pct(w.ab)) : null, (d && d.hu || []).map(x => D.hop[x] ? h('a.chip', { href: '#/humle/' + x }, 'Humle: ' + D.hop[x].name) : null),
            w.o.filter(f => f !== 'zca').map(f => h('span.chip.' + (f === 'trap' || f === 'ba' ? 'blue' : 'green'), { oko: 'Økologisk', glu: 'Glutenfri', vegan: 'Vegansk', alkfri: 'Alkoholfri', trap: 'Trappist', ba: 'Fadlagret' }[f] || f))),
          sipCta(id)))),
    // på mobil kommer priskortet lige efter hovedet, på computer står det til højre
    h('div.w-rest',
      h('div.section', h('div.section-h', h('h2', 'Priser i butikkerne'), qtySeg()), offersTable(offers), shippingHint(offers)),
      h('div.section', h('h2', 'Drik nu eller gem?'), dwBlock(dw, w.y)),
      h('div.section', h('h2', 'Smag og mad'), tasteFood(w, d)),
      medals(d),
      hist ? (c => c ? h('div.section', h('h2', 'Prishistorik'), h('div.card', c), h('p.tiny.muted', 'Laveste stykpris ved køb af højst 12 stk. (ellers prisen for én), på lager, som Ølish har set den ved hver opdatering.')) : h('div.section', h('h2', 'Prishistorik'), h('p.small.muted', `Ølish har kun set prisen én gang (${firstDate(hist)}). Kurven kommer, når priserne er hentet igen ved de ugentlige opdateringer.`)))(priceChart(hist)) : null,
      others(w), reportLink(w)),
    h('aside.card.w-side',
      best ? [h('div.muted.small', (bc.q > 1 ? `Laveste pris pr. stk. ved køb af ${bc.q}` : 'Laveste pris') + (best.st ? '' : ' (udsolgt)')), h('div.pricebig', kr(bc.p) + ' kr.'), w.z ? h('div.small.muted', { title: 'Den ærlige måde at sammenligne en lille flaske med en stor' }, kr(Math.round(perLiter(w, bc.p))) + ' kr. pr. liter') : null, best.mk ? h('div.small', `Sælges kun i pakker à ${best.mk} (${kr(Math.round(best.p * best.mk))} kr.)`) : null,
        bc.q > 1 ? h('div.small', `1 stk.: ${kr(best.p)} kr.` + ((best.t || []).filter(([n]) => n !== bc.q).length ? ' · ' + best.t.filter(([n]) => n !== bc.q).map(([n, p]) => `${kr(p)} kr. v/ ${n}`).join(', ') : '')) : best.t && best.t.length ? h('div.small', 'eller ' + best.t.map(([n, p]) => `${kr(p)} kr. v/ ${n} stk.`).join(', ')) : null,
        h('div.small.muted', 'hos ' + ((D.shop[best.s] || {}).name || best.s)),
        w.dl ? h('div.save', { style: { marginTop: '6px' } }, `${youngHistory() ? 'Prisfald' : 'Virkelig godt tilbud'}: −${Math.round(w.dl)} % i forhold til ${youngHistory() ? 'den pris, Ølish har set før' : 'normalprisen'}`) : null,
        gpBox(offers, hist),
        h('a.btn.pri', { href: best.u, target: '_blank', rel: 'noopener', style: { marginTop: '12px', width: '100%', justifyContent: 'center' } }, 'Gå til butikken', h('span', { html: ICONS.ext }))] : h('p.muted', 'Ingen aktuelle priser.'),
      h('div.hr'),
      h('div', { style: { display: 'flex', flexDirection: 'column', gap: '8px' } },
        h('button.btn', { type: 'button', onclick: async () => (await import('./cellar.js')).addBottleDialog({ id, name: beerName(w), y: w.y, price: best ? best.p : null, where: best ? (D.shop[best.s] || {}).name : '', dw: dw ? [dw.from, dw.to] : null }) }, h('span', { html: ICONS.cellar }), 'Læg i min kælder'),
        wishBtn(id),
        h('button.btn.sm', { type: 'button', onclick: () => { const on = store.toggleCompare('w:' + id); toast(on ? 'Lagt til sammenligning' : 'Fjernet fra sammenligning'); } }, 'Sammenlign')),
      h('div.hr'), h('div.small.muted', 'Min vurdering'), myRating(id),
      h('div', { style: { marginTop: '8px' } }, h('a.small', { href: '#/kaelder?tab=noter&ny=' + id }, 'Skriv smagsnote →')))));
}
// Min vurdering: stjerner + "Fjern vurdering" (tegnes selv om, så der ikke skal en ny side til)
function myRating(id) {
  const box = h('div.rate-edit');
  const draw = () => { const r = store.rating(id);
    box.replaceChildren(stars(r ? r.stars : 0, n => { store.rate(id, n); toast(n ? `Gemt: ${n} stjerner` : 'Vurderingen er fjernet'); draw(); }),
      ...(r && r.stars ? [h('button.btn.sm.ghost', { type: 'button', onclick: () => { store.rate(id, 0); toast('Vurderingen er fjernet'); draw(); } }, 'Fjern vurdering')] : [])); };
  draw(); return box;
}
// "Jeg drikker den nu": smagningen i fuld skærm (js/views/sip.js) + hvornår man sidst smagte den
function sipCta(id) {
  const last = store.get().notes.find(n => n.kind === 'sip' && n.ref === id);
  return h('div.sip-cta', h('a.btn.pri', { href: '#/smag/' + id, onclick: () => { window.__sipFrom = id; } }, h('span', { html: ICONS.glass }), 'Jeg drikker den nu'),
    last ? h('span.small.muted', `Du smagte den ${fmtDate(last.date)}: ${FACES[last.stars - 1] || ''}${last.hit ? ` · ${last.hit[0]}/${last.hit[1]} dufte` : ''}`) : h('span.small.muted', 'Et lille smagsspil – ét tryk er nok.'),
    rum ? h('a.small', { href: '#/rum?oel=' + id, onclick: () => { window.__rumFrom = 1; } }, 'Smag den sammen med andre →') : null);
}
function tasteFood(w, d) {
  const gs = w.g.map(g => D.stil[g]).filter(Boolean);
  const hops = (d && d.hu || []).map(x => D.hop[x]).filter(Boolean);
  const gTaste = [...new Set(gs.flatMap(g => g.aromas))].slice(0, 8);
  const gFood = [...new Set(gs.flatMap(g => g.food))].map(f => D.foods.find(x => x.id === f)).filter(Boolean).slice(0, 8);
  return h('div.grid.g2',
    h('div.card.flat', h('h3', 'Smager af'), d && d.taste && d.taste.length > 1 ? [h('div.aroma-cloud', d.taste.map(a => h('span', a))), h('p.tiny.muted', { style: { marginTop: '8px' } }, 'Duftord fra ' + ((D.shop[d.taste_s] || {}).name || 'butikkerne') + 's beskrivelse.')] : gTaste.length ? [h('div.aroma-cloud', gTaste.map(a => h('span', a))), h('p.tiny.muted', { style: { marginTop: '8px' } }, 'Typisk for ' + gs.map(g => g.name).join(' og ') + ' (ikke butikkens beskrivelse af netop denne øl).')] : h('p.muted', 'Ukendt.')),
    h('div.card.flat', h('h3', 'Passer til'), gFood.length ? [h('div.chips', gFood.map(f => h('a.chip', { href: '#/mad?ret=' + f.id }, f.name))), h('p.tiny.muted', { style: { marginTop: '8px' } }, 'Ud fra stilen.')] : h('p.muted', 'Ukendt.')),
    gs.length ? h('div.card.flat', h('h3', 'Sådan er stilen'), structBars(gs[0]), h('p.tiny.muted', { style: { marginTop: '8px' } }, 'Typisk for ', h('a', { href: '#/stil/' + gs[0].id }, gs[0].name), '.')) : null,
    hops.length ? h('div.card.flat', h('h3', 'Humlen'), hops.slice(0, 4).map(x => h('p.small', { style: { margin: '0 0 6px' } }, h('a', { href: '#/humle/' + x.id }, h('b', x.name)), ': ' + x.aromas.slice(0, 4).join(', ')))) : null);
}
// Medaljer fra de store konkurrencer (scrape/medaljer.json – vindernes officielle lister). Vises som medaljer, aldrig som point.
function medals(d) {
  if (!d || !d.aw || !d.aw.length) return null;
  return h('div.section', h('h2', 'Medaljer'), h('p.small.muted', 'Fra konkurrencernes egne vinderlister siden 2022. Dommerne smager blindt inden for hver ølstil. En medalje siger, at øllen er et godt eksempel på sin stil – ikke at den er bedre end alle andre.'),
    h('div.card', { style: { padding: 0 } }, h('table.tbl.scores', h('thead', h('tr', h('th', 'Medalje'), h('th', 'Konkurrence'), h('th', 'År'), h('th', 'Kategori'))),
      h('tbody', d.aw.map(a => h('tr', h('td', h('span.chip.medal.m' + a.m, h('i'), MEDAL[a.m])), h('td', a.c), h('td.r', a.y), h('td.muted.small', a.k || '')))))));
}
function offersTable(offers) {
  if (!offers.length) return h('p.muted', 'Ingen butikker har øllen lige nu.');
  return h('div.card.scroll-x', { style: { padding: 0 } }, h('table.tbl.offers', h('thead', h('tr', h('th', 'Butik'), h('th.r', 'Pris pr. stk.'), h('th', 'Mængdepris'), h('th', 'Lager'), h('th', 'Fragt'), h('th', ''))),
    h('tbody', offers.map(o => { const s = D.shop[o.s] || { name: o.s };
      return h('tr', h('td', h('b', s.name), o.nm ? h('div.tiny.muted', o.nm) : null), h('td.r.num', h('b', kr(cp(o).p) + ' kr.'), cp(o).q > 1 ? h('div.tiny.muted', `v/ ${cp(o).q} stk. · 1 stk. ${kr(o.p)} kr.`) : null, o.pn && o.pn > o.p ? h('div.tiny.muted', h('s', kr(o.pn) + ' kr.'), ' førpris') : null, o.te ? h('div.tiny.muted', 'tilbud til ' + o.te.split('-').reverse().slice(0, 2).join('/')) : null),
        h('td.small.mq' + ((o.t || []).length || o.mk ? '' : '.none'), { 'data-l': 'Mængdepris: ' }, (o.t || []).map(([n, p]) => `${kr(p)} kr. v/ ${n}`).join(', ') || (o.mk ? `sælges i pakker à ${o.mk}` : '–')), h('td', o.st ? h('span.chip.green', 'På lager') : h('span.chip', 'Udsolgt')),
        h('td.small.muted.fee', { 'data-l': 'Fragt: ' }, fee(s)), h('td.buy', h('a.btn.sm', { href: o.u, target: '_blank', rel: 'noopener' }, 'Køb', h('span', { html: ICONS.ext })))); }))));
}
// prisen hos én butik: laveste stykpris ved højst det valgte antal flasker (1, 6 eller 12)
const cp = o => { let p = o.p, q = 1; for (const [n, v] of o.t || []) if (n <= getQty() && v < p - 0.001) { p = v; q = n; } return { p, q }; };
const fee = s => s.fee == null ? (s.free_from ? `gratis fra ${kr(s.free_from)} kr. (ellers ikke oplyst)` : 'ikke oplyst') : (s.fee ? kr(s.fee) + ' kr.' : 'gratis') + (s.free_from ? `, gratis fra ${kr(s.free_from)} kr.` : '');
function shippingHint(offers) {
  const o = offers.find(x => x.st); if (!o) return null; const s = D.shop[o.s]; if (!s || !s.free_from) return null;
  const n = Math.ceil(s.free_from / ((o.t && o.t.length ? o.t[o.t.length - 1][1] : o.p) || 1));
  return h('p.small.muted', { style: { marginTop: '8px' } }, `Tip: hos ${s.name} er fragten gratis fra ${kr(s.free_from)} kr. – det svarer til ca. ${n} stk. af denne øl.`);
}
// Andre årgange (også de udsolgte, med tidligere priser) og lignende øl kræver hele ølindekset. Er det ikke hentet endnu, fordi siden er
// åbnet direkte, kommer de, når man nærmer sig dem – så de ikke tager forbindelsen fra det øverste af siden.
function others(w) {
  const box = h('div'), draw = () => box.replaceChildren(...[vintageList(w), similar(w)].filter(Boolean)), full = () => allBeers().then(draw).catch(() => { });
  if (hasBeers()) { draw(); full(); }
  else if (!('IntersectionObserver' in window)) full();
  else { box.append(h('p.small.muted', { style: { marginTop: '26px' } }, 'Henter andre årgange og lignende øl …')); const io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { io.disconnect(); allBeers().then(L => L.length ? draw() : box.replaceChildren()).catch(() => box.replaceChildren()); } }, { rootMargin: '900px' }); io.observe(box); }
  return box;
}
function vintageList(w) {
  const fam = family(w.fid).filter(x => x.id !== w.id);
  if (!fam.length) return null;
  const box = h('div.card', { style: { padding: 0, overflow: 'hidden' } }); fam.forEach(x => box.append(beerRow(x)));
  return h('div.section', h('h2', 'Andre årgange og størrelser'), box);
}
function similar(w) {
  // samme størrelse (en magnum til samme pris er ikke samme prisleje som en 33 cl)
  const sameSize = x => Math.abs((x.z || 33) / (w.z || 33) - 1) < 0.4;
  const per = {}, sc = x => (x.co === w.co ? 1 : 0) + (x.md ? .5 : 0) + (x.ps > 1 ? .5 : 0) + (x.ab != null && w.ab != null ? 1 - Math.min(1, Math.abs(x.ab - w.ab) / 3) : 0);
  const L = D.beers.filter(x => x.fid !== w.fid && x.c === w.c && x.s & 1 && sameSize(x) && x.g.length && w.g.length && x.g[0] === w.g[0] && price(x) > price(w) * 0.6 && price(x) < price(w) * 1.5)
    .sort((a, b) => sc(b) - sc(a) || Math.abs(price(a) - price(w)) - Math.abs(price(b) - price(w))).filter(x => (per[x.pr] = (per[x.pr] || 0) + 1) <= 2).slice(0, 6);
  if (!L.length) return null;
  const box = h('div.card', { style: { padding: 0, overflow: 'hidden' } }); L.forEach(x => box.append(beerRow(x)));
  return h('div.section', h('h2', 'Lignende øl i samme prisleje'), box);
}
// Fejl i en øl: en sag på GitHub med øllens navn og adresse udfyldt (brugeren trykker selv send)
function reportLink(w) {
  const u = 'https://github.com/fbmell/oelish/issues/new?' + new URLSearchParams({ title: 'Fejl: ' + beerName(w), body: `https://fbmell.github.io/oelish/#/oel/${w.id}\n\nHvad er galt? (fx forkert pris, to øl blandet sammen, forkert stil)\n` });
  return h('p.small.muted', { style: { marginTop: '26px' } }, 'Er der noget galt med øllen? ', h('a', { href: u, target: '_blank', rel: 'noopener' }, 'Meld en fejl'), ' (kræver en GitHub-konto).');
}
function firstDate(hist) { const ds = Object.values(hist || {}).flatMap(o => Object.keys(o)).sort(); return ds.length ? new Date(ds[0] + 'T12:00:00').toLocaleDateString('da-DK', { day: 'numeric', month: 'long', year: 'numeric' }) : 'én gang'; }

// "God pris nu?" – samme regel som mærket i listerne (js/lib/goodprice.js), her med forklaring
function gpBox(offers, hist) {
  const today = (D.meta && D.meta.updated) || new Date().toISOString().slice(0, 10);
  const G = goodPrice(offers, hist, today); if (G.now == null) return null;
  const since = G.hist ? fmtDate(G.hist.from) : null;
  const lines = [];
  if (G.vsShops && G.k === 1 && G.why.some(x => x.includes('gennemsnittet'))) { /* står allerede i dommen */ }
  else if (G.vsShops) lines.push(G.vsShops.pct > 0 ? `${G.vsShops.pct} % under gennemsnittet af de andre butikker (${kr(G.vsShops.avg)} kr.)` : G.vsShops.pct < 0 ? `Billigste butik, men kun lidt under de andre` : 'Samme pris i butikkerne');
  else lines.push('Kun én butik har øllen på lager, så der er ikke noget at sammenligne med lige nu');
  if (G.hist && G.hist.span >= 21 && G.hist.n >= 3) lines.push(`Laveste pris set siden ${since}: ${kr(G.hist.lo)} kr. · typisk ${kr(G.hist.med)} kr.`);
  else if (since) lines.push(`Ølish har fulgt prisen siden ${since} – om et par uger kan den også sige, om prisen plejer at være lavere`);
  const [cls, head] = G.k === 1 ? ['good', 'God pris nu: ja'] : G.k === -1 ? ['bad', 'God pris nu: plejer at være billigere'] : ['', 'God pris nu: almindelig pris'];
  return h('div.gpbox.' + (cls || 'plain'), h('b', head), G.k ? h('div', G.why.join(', ').replace(/^./, c => c.toUpperCase()) + '.') : null, h('div.tiny.muted', { style: { marginTop: '4px' } }, lines.join('. ') + '.'));
}

function beerPhoto(w, offers) {
  const urls = imgUrls(offers).map(u => sized(u, 480));
  const fallback = bottle(w.c, 'bottle-big');
  if (!urls.length) return fallback;
  let k = 0;
  const img = h('img.beer-photo', { src: urls[0], alt: 'Flasken', loading: 'lazy', decoding: 'async', referrerpolicy: 'no-referrer' });
  const box = h('div.beer-photo-box', img);
  const next = () => { if (++k < urls.length) img.src = urls[k]; else box.replaceWith(fallback); };
  img.addEventListener('error', next);
  // meget små eller brede billeder (logoer, bannere) er ikke en flaske
  img.addEventListener('load', () => { if (img.naturalWidth < 60 || img.naturalWidth > img.naturalHeight * 1.9) next(); });
  return box;
}
