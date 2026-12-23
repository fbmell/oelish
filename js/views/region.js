import { cellarPlaces } from './map.js';
import { h, empty, typeDot } from '../ui.js';
import { cheapFirst } from '../lib/price.js';
import { D, beers } from '../data.js';
import { worldMap } from '../map.js';
import { beerList, crumbs, likeBtns } from '../comp.js';
import { counts } from './map.js';

export async function render(el, [id]) {
  const r = D.region[id]; if (!r) { el.append(empty('Ukendt egn', '')); return; }
  el.dataset.title = r.name;
  const ws = await beers(); const c = counts(ws);
  const ids = new Set([id, ...(r.children || [])]);
  const mine = ws.filter(w => ids.has(w.r));
  const pr = {}; mine.forEach(w => { if (w.pr) pr[w.pr] = (pr[w.pr] || 0) + 1; }); const P = Object.entries(pr).sort((a, b) => b[1] - a[1]).slice(0, 20);
  const co = D.country[r.co]; const parent = D.region[r.parent];
  el.append(crumbs(['#/kort', 'Kort'], co ? ['#/land/' + co.id, co.name] : null, parent ? ['#/region/' + parent.id, parent.name] : null, r.name),
    h('div', { style: { display: 'flex', gap: '12px', alignItems: 'center', flexWrap: 'wrap' } }, h('h1', { style: { margin: 0 } }, r.name), likeBtns('regions', id)),
    h('p.lede', r.text));
  el.append(h('div.split', h('div', await worldMap({ focus: id, counts: c, cellar: cellarPlaces(), height: 440, mobileRatio: .95 })),
    h('aside.card', h('h3', 'Stile'), h('div.chips', r.stile.filter(g => D.stil[g]).map(g => h('a.chip', { href: '#/stil/' + g }, typeDot(D.stil[g].color), D.stil[g].name))),
      P.length ? [h('div.hr'), h('h3', 'Bryggerier'), h('div.chips', P.map(([n, k]) => h('a.chip', { href: '#/bryggeri/' + encodeURIComponent(n) }, `${n} (${k})`)))] : null,
      r.children ? [h('div.hr'), h('h3', 'Underområder'), h('div.chips', r.children.map(x => h('a.chip.beer', { href: '#/region/' + x }, D.region[x].name)))] : null)));
  el.append(h('section.section', h('div.section-h', h('h2', 'Øl fra ' + r.name), mine.length ? h('a', { href: '#/alle?r=' + id }, `Alle ${mine.length} →`) : null),
    mine.length ? beerList(mine.sort((a, b) => (b.s & 1) - (a.s & 1) || cheapFirst(a, b) || b.ps - a.ps), 15) : h('p.muted', 'Ingen øl herfra i butikkerne lige nu.')));
}
