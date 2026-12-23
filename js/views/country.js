import { cellarPlaces } from './map.js';
import { h, empty, typeDot } from '../ui.js';
import { cheapFirst } from '../lib/price.js';
import { D, beers } from '../data.js';
import { worldMap } from '../map.js';
import { beerList, crumbs, likeBtns } from '../comp.js';
import { counts } from './map.js';

export async function render(el, [id]) {
  const co = D.country[id]; if (!co) { el.append(empty('Ukendt land', '')); return; }
  el.dataset.title = co.name;
  const ws = await beers(); const c = counts(ws);
  const mine = ws.filter(w => w.co === id);
  const regs = D.regions.filter(r => r.co === id);
  el.append(crumbs(['#/kort', 'Kort'], co.name),
    h('div', { style: { display: 'flex', gap: '12px', alignItems: 'center', flexWrap: 'wrap' } }, h('h1', { style: { margin: 0 } }, co.name), likeBtns('regions', 'co:' + id)),
    h('p.lede', co.text));
  el.append(h('div.split', h('div', await worldMap({ focus: id, counts: c, cellar: cellarPlaces(), height: 480, mobileRatio: 1.05 })),
    h('aside.card', h('h3', 'Typiske stile'), co.stile.length ? h('div.chips', co.stile.filter(g => D.stil[g]).map(g => h('a.chip', { href: '#/stil/' + g }, typeDot(D.stil[g].color), D.stil[g].name))) : h('p.muted', '–'),
      h('div.hr'), h('h3', 'Egne'), regs.length ? h('div.chips', regs.map(r => h('a.chip' + (r.parent ? '' : '.beer'), { href: '#/region/' + r.id }, r.name))) : h('p.muted', 'Ingen egne i Ølish endnu.'),
      mine.length ? [h('div.hr'), h('a.btn.sm', { href: '#/alle?co=' + id }, `Se alle ${mine.length} øl →`)] : null)));
  const pr = {}; mine.forEach(w => { if (w.pr) pr[w.pr] = (pr[w.pr] || 0) + 1; }); const P = Object.entries(pr).sort((a, b) => b[1] - a[1]).slice(0, 24);
  if (P.length) el.append(h('section.section', h('div.section-h', h('h2', 'Bryggerier')), h('div.chips', P.map(([n, k]) => h('a.chip', { href: '#/bryggeri/' + encodeURIComponent(n) }, `${n} (${k})`)))));
  if (regs.length) el.append(h('section.section', h('div.section-h', h('h2', 'Egne')), h('div.grid.gauto', regs.filter(r => !r.parent).map(r => h('a.card', { href: '#/region/' + r.id }, h('h3', r.name), h('p.small.muted', r.text), h('div.chips', r.stile.filter(g => D.stil[g]).slice(0, 4).map(g => h('span.chip', D.stil[g].name))))))));
  if (mine.length) el.append(h('section.section', h('div.section-h', h('h2', 'Øl fra ' + co.name)), beerList(mine.sort((a, b) => (b.s & 1) - (a.s & 1) || cheapFirst(a, b) || b.ps - a.ps), 15)));
}
