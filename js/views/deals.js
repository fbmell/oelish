import { h, kr, empty, TYPES, typeDot } from '../ui.js';
import { cheapFirst, getQty } from '../lib/price.js';
import { D, beers, deals, sales, weekly, finds, youngHistory, dealTitle } from '../data.js';
import { beerRow, noPrices, findPrice, dealPrice, qtySeg } from '../comp.js';
import { dealRank, fitsQty } from '../lib/picks.js';
import { makeFilter } from '../filters.js';

const countTxt = (n, of) => n === of ? `${of} tilbud` : `${n} af ${of} tilbud`;
export async function render(el, args, q = {}) {
  el.dataset.title = 'Tilbud';
  const young = youngHistory(); const ws = await beers(); const fits = d => fitsQty(d, getQty()); const dl = ws.length ? (await deals()).filter(fits) : []; // kun dem, man får med det valgte antal flasker
  el.append(h('h1', dealTitle()), h('p.lede', young ? 'Øl, der er faldet mindst 20 % i pris, siden Ølish så dem første gang – og som ingen anden butik har billigere.' : 'Øl, der lige nu er mindst 20 % billigere end butikkens egen normalpris – og som ingen anden butik har billigere.'),
    h('details.small.muted.explain', h('summary', 'Sådan er listen lavet'), h('p', 'Prisen er mindst 20 % (og 10 kr.) under butikkens egen normalpris og mindst 10 % under den laveste normalpris i alle butikkerne. Normalprisen er medianen af de priser, Ølish selv har set de seneste 90 dage, og den højere pris skal være set mindst tre gange. Priserne er pr. stk. ved køb af højst 12. Butikkernes egne "før-priser" tæller ikke her.' + (young ? ` Ølish har kun fulgt priserne siden ${new Date(D.meta.days[0] + 'T12:00').toLocaleDateString('da-DK', { day: 'numeric', month: 'long' })}. Det er for kort til at vide, hvad en øl plejer at koste, så foreløbig hedder listen "prisfald" og ikke "tilbud".` : ''))));
  if (!ws.length) { el.append(noPrices()); return; }
  const sl = (await sales()).filter(x => D.beer[x.id]);
  const wk = (await weekly()).filter(x => D.beer[x.id]).map(d => !d.t || d.t[0] <= getQty() ? d : d.pn > d.p ? { ...d, t: undefined, unit: d.p, pct: (1 - d.p / d.pn) * 100 } : null).filter(Boolean);
  const fd = (await finds()).filter(x => fits(x) && D.beer[x.id] && (D.beer[x.id].s & 1));
  const items = [...dl.filter(d => D.beer[d.id]).map(d => ({ w: D.beer[d.id], p: d.p, s: d.s })), ...wk.map(d => ({ w: D.beer[d.id], p: d.unit || d.p, s: d.s })), ...sl.map(d => ({ w: D.beer[d.id], p: d.p, s: d.s })), ...fd.map(f => ({ w: D.beer[f.id], p: f.p, s: f.s }))];
  const redraws = [];
  const flt = makeFilter(q, items, () => redraws.forEach(f => f()), { search: 'Søg i tilbuddene', price: 'Tilbudspris pr. stk. (kr.)', reset: '#/tilbud', keepQuery: ['vis'] });
  const ctx = { ok: flt.ok, on: f => redraws.push(f) };
  const main = h('div');
  el.append(h('div.beers-layout', flt.aside, main));
  el = main; // alle lister herunder lægges i højre spalte
  el.append(qtySeg());
  if (!dl.length) el.append(empty(young ? 'Ingen store prisfald lige nu' : 'Ingen virkelig gode tilbud lige nu', D.meta && (D.meta.runs || 0) < 3 ? 'Ølish skal først have set priserne et par gange, før den kan kende en normalpris. Tilbuddene dukker op efter de næste ugentlige opdateringer. Indtil da kan du se butikkernes egne tilbud herunder.' : 'Kig igen efter næste opdatering.'));
  if (dl.length) {
  const list = h('div'), cnt = h('span.muted');
  let sort = 'best'; const srt = h('select', { 'aria-label': 'Sortér', onchange: e => { sort = e.target.value; draw(); } }, h('option', { value: 'best' }, 'Bedst først'), h('option', { value: 'pct' }, 'Største fald'), h('option', { value: 'md' }, 'Medaljer først'), h('option', { value: 'p' }, 'Laveste pris'));
  el.append(h('div.toolbar', cnt, srt), list);
  let lim = 30; // resten bag "Vis alle", så supermarkedernes og butikkernes tilbud nedenfor kan findes
  function draw() {
    const box = h('div.card', { style: { padding: 0, overflow: 'hidden' } });
    const L = dl.filter(d => D.beer[d.id] && ctx.ok(D.beer[d.id], d.p, d.s)).sort((a, b) => sort === 'p' ? a.p - b.p : cheapFirst(D.beer[a.id], D.beer[b.id]) || (sort === 'md' ? D.beer[b.id].md - D.beer[a.id].md : sort === 'pct' ? b.pct - a.pct : dealRank(b, D.beer[b.id]) - dealRank(a, D.beer[a.id])));
    cnt.textContent = countTxt(L.length, dl.length);
    L.slice(0, lim).forEach(d => box.append(beerRow(D.beer[d.id], { price: dealPrice(d) })));
    if (L.length > lim) box.append(h('div', { style: { textAlign: 'center', padding: '12px' } }, h('button.btn', { type: 'button', onclick: () => { lim = 1e9; draw(); } }, `Vis alle ${L.length}`)));
    list.replaceChildren(L.length ? box : h('p.muted', 'Ingen tilbud med disse filtre.'));
  }
  ctx.on(draw);
  }
  if (wk.length) el.append(superWeek(wk, ctx));
  if (sl.length) el.append(shopSales(sl, ctx));
  if (fd.length) { el.append(priceGaps(fd, ctx)); if (q.vis === 'fund') setTimeout(() => { const x = document.querySelector('#fund'); if (x) x.scrollIntoView({ block: 'start' }); }, 80); }
  flt.run();
}

// Butikkernes egne tilbud: prisen er mindst 15 % under butikkens egen førpris, og ingen anden butik har øllen billigere.
// Førpriser er butikkens egne tal og ikke efterprøvet – derfor adskilt fra de "virkelig gode" tilbud ovenfor.
function shopSales(sl, ctx) {
  let sort = 'pct'; const cnt = h('span.muted');
  const list = h('div');
  const srt = h('select', { onchange: e => { sort = e.target.value; draw(); } }, h('option', { value: 'pct' }, 'Største rabat'), h('option', { value: 'md' }, 'Medaljer først'), h('option', { value: 'p' }, 'Laveste pris'));
  function draw() {
    const L0 = sl.filter(d => ctx.ok(D.beer[d.id], d.p, d.s)); cnt.textContent = countTxt(L0.length, sl.length);
    const L = L0.sort((a, b) => sort === 'p' ? a.p - b.p : cheapFirst(D.beer[a.id], D.beer[b.id]) || (sort === 'md' ? D.beer[b.id].md - D.beer[a.id].md : b.pct - a.pct)).slice(0, 120);
    const box = h('div.card', { style: { padding: 0, overflow: 'hidden' } });
    L.forEach(d => box.append(beerRow(D.beer[d.id], { price: h('div', h('s', kr(d.before) + ' kr.'), ' ', h('b', kr(d.p) + ' kr.'), h('div.tiny.save', `−${Math.round(d.pct)} % · ${(D.shop[d.s] || {}).name || d.s}`), d.te ? h('div.tiny.muted', 'til ' + d.te.split('-').reverse().slice(0, 2).join('/')) : null) })));
    list.replaceChildren(L.length ? box : h('p.muted', 'Ingen tilbud med disse filtre.'));
  }
  ctx.on(draw);
  return h('div.section', h('h2', 'Butikkernes egne tilbud'), h('p.small.muted', 'Prisen er mindst 15 % (og 8 kr.) under butikkens egen førpris, og ingen anden butik har øllen billigere på lager.'), h('details.small.muted.explain', h('summary', 'Om førpriserne'), h('p', 'Førpriser er butikkernes egne tal – Ølish har ikke selv set dem – så tag dem med et gran salt. Står øllen tæt på sin holdbarhedsdato, kan det være derfor, den er sat ned. Spørg butikken, især ved IPA og andre humlede øl.')),
    h('div.toolbar', cnt, srt), list);
}

// Supermarkedernes ugetilbud: førpris eller mængdetilbud ("4 for 100,-").
function superWeek(wk, ctx) {
  let sort = 'pct'; const cnt = h('span.muted');
  const list = h('div');
  const dm = d => d ? d.split('-').reverse().slice(0, 2).map(Number).join('/') : '';
  const srt = h('select', { onchange: e => { sort = e.target.value; draw(); } }, h('option', { value: 'pct' }, 'Største rabat'), h('option', { value: 'unit' }, 'Laveste pris pr. stk.'), h('option', { value: 'md' }, 'Medaljer først'), h('option', { value: 'te' }, 'Udløber først'));
  function draw() {
    const L0 = wk.filter(d => ctx.ok(D.beer[d.id], d.unit || d.p, d.s)); cnt.textContent = countTxt(L0.length, wk.length);
    const L = L0.sort((a, b) => sort === 'unit' ? a.unit - b.unit : sort === 'md' ? D.beer[b.id].md - D.beer[a.id].md : sort === 'te' ? String(a.te || '9').localeCompare(String(b.te || '9')) : b.pct - a.pct).slice(0, 150);
    const box = h('div.card', { style: { padding: 0, overflow: 'hidden' } });
    L.forEach(d => {
      const deal = d.t && d.t[1] < d.p - 0.5 ? `${kr(d.t[1])} kr./stk. v/ ${d.t[0]}` : null;
      box.append(beerRow(D.beer[d.id], { price: h('div',
        d.pn ? [h('s', kr(d.pn) + ' kr.'), ' '] : null, h('b', kr(d.p) + ' kr.'),
        deal ? h('div.tiny', deal) : null,
        d.mk ? h('div.tiny.muted', `sælges i pakker à ${d.mk}`) : null,
        h('div.tiny.save', `−${Math.round(d.pct)} % · ${(D.shop[d.s] || {}).name || d.s}`),
        d.te ? h('div.tiny.muted', (d.tf ? dm(d.tf) + '–' : 'til ') + dm(d.te)) : null) }));
    });
    list.replaceChildren(L.length ? box : h('p.muted', 'Ingen tilbud med disse filtre.'));
  }
  ctx.on(draw);
  return h('div.section', h('h2', 'Ugens tilbud i supermarkederne'), h('p.small.muted', 'Nemlig.com: tilbud på specialøl, der er på lager online.'), h('details.small.muted.explain', h('summary', 'Sådan er tilbuddene regnet'), h('p', 'Rabatten er regnet fra førprisen – eller fra stykprisen, når tilbuddet er en mængderabat. Førpriserne er supermarkedernes egne og ofte høje – se de andre butikkers priser på øllens side. Butikken kan have andre priser i den fysiske forretning.')),
    h('div.toolbar', cnt, srt), list);
}

// Prisforskelle: samme øl (årgang og størrelse) er markant billigere i én butik end i den næstbilligste med øllen på lager.
function priceGaps(fd0, ctx) {
  fd0 = [...fd0].sort((a, b) => (a.p > 500) - (b.p > 500)); // øl over 500 kr. til sidst
  const box = h('div.card', { style: { padding: 0, overflow: 'hidden' } }), cnt = h('span.muted.small');
  let n = 0, fd = fd0; const more = h('div', { style: { textAlign: 'center', padding: '12px' } }, h('button.btn', { type: 'button', onclick: () => step() }, 'Vis flere'));
  const step = () => { fd.slice(n, n + 25).forEach(f => box.insertBefore(beerRow(D.beer[f.id], { price: findPrice(f) }), more)); n += 25; more.hidden = n >= fd.length; };
  const draw = () => { fd = fd0.filter(f => ctx.ok(D.beer[f.id], f.p, f.s)); n = 0; box.replaceChildren(more); cnt.textContent = fd.length === fd0.length ? fd0.length + ' øl' : `${fd.length} af ${fd0.length} øl`; if (fd.length) step(); else { more.hidden = true; box.prepend(h('p.muted', { style: { padding: '12px' } }, 'Ingen øl med disse filtre.')); } };
  ctx.on(draw);
  return h('section.section#fund', h('div.section-h', h('h2', 'Billigst ét sted'), cnt),
    h('details.explain', h('summary', 'Sådan er listen lavet'), h('p.small.muted', 'Priserne er stykpriser ved køb af højst 12 stk., hvis butikken giver mængderabat. Én butik er 20–55 % (og mindst 10 kr.) billigere end den næstbilligste butik, der har samme øl, årgang og størrelse på lager. Større forskelle er udeladt – de skyldes oftest to forskellige varer, der er matchet sammen. Tjek altid varen i butikken.')), box);
}
