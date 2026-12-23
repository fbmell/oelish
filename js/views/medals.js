// Medaljer (#/medaljer): øl på lager, der har vundet ved en af de store konkurrencer. Kilden er konkurrencernes egne vinderlister
// (scrape/medaljer.json, hentes af tools/medaljer.py). En medalje vises som medalje og regnes aldrig om til point.
import { h, kr, empty } from '../ui.js';
import { beers } from '../data.js';
import { beerList, noPrices, qtySeg } from '../comp.js';
import { price, cheapFirst } from '../lib/price.js';
import { makeFilter } from '../filters.js';

export async function render(el, args, q) {
  el.dataset.title = 'Medaljer';
  const all = (await beers()).filter(w => w.md && (w.s & 1));
  el.append(h('h1', 'Medaljer'), h('p.lede', 'Øl på lager, der har vundet guld, sølv eller bronze ved World Beer Cup, European Beer Star eller Brussels Beer Challenge siden 2022.'));
  if (!all.length) { el.append(noPrices(), empty('Ingen medaljer endnu', 'Kig igen efter næste opdatering.')); return; }
  let m = q.m || '';
  const items = all.flatMap(w => (w.sh.length ? w.sh : [[null]]).map(([s]) => ({ w, p: price(w), s })));
  const count = h('span.muted'), box = h('div');
  const seg = h('div.seg', [['', 'Alle'], ['3', 'Guld'], ['2', 'Sølv'], ['1', 'Bronze']].map(([v, t]) => h('button' + (m === v ? '.on' : ''), { type: 'button', onclick: e => { m = v; seg.querySelectorAll('button').forEach(b => b.classList.toggle('on', b === e.currentTarget)); flt.run(); } }, t)));
  const flt = makeFilter(q, items, () => draw(), { search: 'Søg blandt medaljerne', reset: '#/medaljer', query: () => m ? { m } : {} });
  el.append(h('div.beers-layout', flt.aside, h('div', qtySeg(), h('div.toolbar', count, seg), box,
    h('details.small.muted', { style: { marginTop: '18px' } }, h('summary', 'Hvad er en medalje værd?'),
      h('p', 'Bryggerierne sender selv øl ind og betaler for det, og dommerne smager blindt inden for hver stil. En medalje viser, at øllen er et meget godt eksempel på sin stil. Mange af verdens bedste bryggerier deltager aldrig, så en øl uden medalje kan være mindst lige så god.'),
      h('p', 'Ølish kobler vinderlisternes navne til butikkernes. Er navnene for forskellige, mangler medaljen her. Medaljen gælder øllen det år, den blev bedømt – ikke nødvendigvis den årgang, butikken har.')))));
  function draw() {
    const K = flt.beers(), L = all.filter(w => K.has(w) && (!m || String(w.md) === m)).sort((a, b) => b.md - a.md || cheapFirst(a, b) || b.ps - a.ps);
    count.textContent = kr(L.length) + ' øl'; box.replaceChildren(L.length ? beerList(L, 50) : h('p.muted', 'Ingen øl med dette filter.'));
  }
  flt.run();
}
