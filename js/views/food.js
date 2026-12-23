import { h, typeDot, TYPES, empty } from '../ui.js';
import { price, cheapFirst } from '../lib/price.js';
import { D, beers } from '../data.js';
import { beerList, crumbs } from '../comp.js';
import { setQuery } from '../nav.js';
const ICO = { Kød: '🥩', 'Fisk og skaldyr': '🐟', Verdenskøkken: '🍜', Dansk: '🥪', Grønt: '🥗', Ost: '🧀', Dessert: '🍰', Andet: '🍻' };
export async function render(el, args, q) {
  el.dataset.title = 'Mad og øl';
  const ws = await beers();
  const f = D.foods.find(x => x.id === q.ret);
  el.append(h('h1', 'Hvad skal jeg drikke til …?'), h('p.lede', 'Vælg en ret. Ølish foreslår ølstile – og øl fra butikkerne, der passer til både maden og pengepungen.'));
  const groups = [...new Set(D.foods.map(x => x.group))];
  el.append(h('div', groups.map(g => h('div', { style: { marginBottom: '14px' } }, h('div.small.muted', { style: { marginBottom: '6px' } }, (ICO[g] || '🍽️') + ' ' + g), h('div.chips', D.foods.filter(x => x.group === g).map(x => h('a.chip' + (f && f.id === x.id ? '.sel' : ''), { href: '#/mad?ret=' + x.id }, x.name)))))));
  if (!f) { el.append(h('div.section', h('div.note', 'Tip: Grundreglerne står i lektionen ', h('a', { href: '#/laer/mad' }, 'Øl og mad'), '.'))); return; }
  const gs = f.stile.map(g => D.stil[g]).filter(Boolean);
  el.append(h('div.section', h('div.card', h('h2', f.name), h('p', f.tip),
    h('div.small.muted', 'Øltyper: ', f.types.map(t => TYPES[t]).join(', ')),
    h('h3', { style: { marginTop: '16px' } }, 'Stile der passer'), h('div.chips', gs.map(g => h('a.chip.beer', { href: '#/stil/' + g.id }, typeDot(g.color), g.name))))));
  if (!ws.length) return;
  const score = w => { let s = 0; const i = f.stile.findIndex(g => w.g.includes(g)); if (i >= 0) s += 10 - i; if (f.types.includes(w.c)) s += 4 - f.types.indexOf(w.c); return s; };
  const L = ws.filter(w => w.s & 1 && score(w) >= 6);
  const budget = [['', 'Alle priser'], ['40', 'Under 40 kr.'], ['60', 'Under 60 kr.'], ['100', 'Under 100 kr.']];
  let max = q.max || '';
  const list = h('div');
  const seg = h('div.seg', budget.map(([v, t]) => h('button' + (v === max ? '.on' : ''), { type: 'button', onclick: e => { max = v; seg.querySelectorAll('button').forEach(b => b.classList.toggle('on', b === e.target)); setQuery({ ret: f.id, max }); draw(); } }, t)));
  const draw = () => { const R = L.filter(w => !max || price(w) <= +max).sort((a, b) => score(b) - score(a) || cheapFirst(a, b) || b.md - a.md || b.ps - a.ps || ((b.mp ?? -99) - (a.mp ?? -99)) || price(a) - price(b)); list.replaceChildren(R.length ? beerList(R, 20) : empty('Ingen øl', 'Prøv et andet budget.')); };
  el.append(h('div.section', h('div.toolbar', h('h2', { style: { margin: 0 } }, 'Øl til ' + f.name.toLowerCase()), seg), list)); draw();
}
