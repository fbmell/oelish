import { h, kr, TYPES, structBars, empty } from '../ui.js';
import { price, casePrice, perLiter } from '../lib/price.js';
import { D, allBeers, beerName, countryName, regionName } from '../data.js';
import { medalChip, pct } from '../comp.js';
import * as store from '../store.js';
export async function render(el) {
  el.dataset.title = 'Sammenlign';
  await allBeers();
  const S = store.get();
  el.append(h('h1', 'Sammenlign'), h('p.lede', 'Læg op til fire øl eller stile i sammenligningen med knappen "Sammenlign" på deres side.'));
  const items = S.compare.map(r => r.startsWith('w:') ? { k: 'w', o: D.beer[r.slice(2)], r } : { k: 'g', o: D.stil[r.slice(2)], r }).filter(x => x.o);
  const add = h('select.input', { style: { maxWidth: '300px' }, onchange: () => { if (add.value) { store.toggleCompare('g:' + add.value); location.reload(); } } }, h('option', { value: '' }, 'Tilføj en stil …'), [...D.stile].sort((a, b) => a.name.localeCompare(b.name, 'da')).map(g => h('option', { value: g.id }, g.name)));
  el.append(h('div.toolbar', add, items.length ? h('button.btn.sm', { type: 'button', onclick: () => { store.clearCompare(); location.reload(); } }, 'Ryd') : null));
  if (!items.length) { el.append(empty('Intet at sammenligne', 'Vælg en stil ovenfor, eller tryk "Sammenlign" på en øl.')); return; }
  const grid = h('div.card.vs.scroll-x', { style: { padding: 0 } }); grid.style.setProperty('--n', items.length); // egenskaber med -- skal sættes med setProperty
  const row = (label, f) => { grid.append(h('div.h', label)); items.forEach(it => grid.append(h('div', f(it) ?? '–'))); };
  row('', it => h('div', h('a', { href: (it.k === 'w' ? '#/oel/' : '#/stil/') + it.o.id }, h('b', it.k === 'w' ? beerName(it.o) : it.o.name)), h('div', h('button.btn.sm.ghost', { type: 'button', onclick: () => { store.toggleCompare(it.r); location.reload(); } }, 'Fjern'))));
  if (items.some(i => i.k === 'w')) {
    row('Pris pr. stk.', it => it.k === 'w' ? kr(price(it.o)) + ' kr.' + (casePrice(it.o) ? ` v/ ${it.o.pq} stk. (1 stk. ${kr(it.o.p)} kr.)` : '') : null); row('Pris pr. liter', it => it.k === 'w' && it.o.z ? kr(Math.round(perLiter(it.o, price(it.o)))) + ' kr.' : null); row('Størrelse', it => it.k === 'w' && it.o.z ? String(it.o.z).replace('.', ',') + ' cl' : null);
    row('Type', it => TYPES[it.k === 'w' ? it.o.c : it.o.color]); row('Styrke', it => it.k === 'w' ? pct(it.o.ab) : it.o.abv.map(x => String(x).replace('.', ',')).join('–') + ' %');
    row('Land og egn', it => it.k === 'w' ? [countryName(it.o.co), regionName(it.o.r)].filter(Boolean).join(', ') : null);
    row('Stil', it => it.k === 'w' ? it.o.g.map(g => (D.stil[g] || {}).name).join(', ') : it.o.name);
    row('Medalje', it => it.k === 'w' && it.o.md ? medalChip(it.o.md) : null);
    row('Humle', it => it.k === 'w' && it.o.hu.length ? it.o.hu.map(x => (D.hop[x] || {}).name).filter(Boolean).join(', ') : null);
  }
  const gOf = it => it.k === 'g' ? it.o : D.stil[(it.o.g || [])[0]];
  row('Struktur', it => gOf(it) ? structBars(gOf(it)) : null);
  row('Aromaer', it => gOf(it) ? gOf(it).aromas.join(', ') : null);
  row('Mad', it => gOf(it) ? gOf(it).food.map(f => (D.foods.find(x => x.id === f) || {}).name).filter(Boolean).join(', ') : null);
  row('Holdbarhed', it => gOf(it) ? (gOf(it).aging[1] <= 1 ? 'Drik den frisk' : `Kan gemmes ${gOf(it).aging[0]}–${gOf(it).aging[1]} år`) : null);
  el.append(grid, items.some(i => i.k === 'w') ? h('p.tiny.muted', 'For øl vises struktur, aromaer og mad for øllens første stil.') : null);
}
