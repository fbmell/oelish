import { h, kr, empty } from '../ui.js';
import { D } from '../data.js';
export async function render(el) {
  el.dataset.title = 'Butikker';
  const cnt = (D.meta && D.meta.per_shop) || {};
  el.append(h('h1', 'Butikker og fragt'), h('p.lede', 'Ølish henter priserne fra danske netbutikker og bryggeriernes egne webshops, der leverer til private. Fragt står kun, hvor butikken selv skriver den tydeligt – ellers "ukendt". Tjek altid i kurven.'));
  if (!D.shops.length) el.append(empty('Ingen butikker endnu', 'Butikkerne tilføjes ved første prisindhentning.'));
  else el.append(h('div.card.scroll-x', { style: { padding: 0 } }, h('table.tbl', h('thead', h('tr', h('th', 'Butik'), h('th.r', 'Øl'), h('th.r', 'Fragt'), h('th.r', 'Gratis fra'), h('th', 'Bemærkninger'))),
    h('tbody', D.shops.map(s => h('tr', h('td', h('a', { href: s.url, target: '_blank', rel: 'noopener' }, h('b', s.name)), h('div.tiny.muted', s.type || ''), s.pending ? h('span.chip', { style: { marginTop: '4px' } }, 'Kommer snart') : null), h('td.r.num', (n => n ? h('a', { href: '#/alle?butik=' + s.id }, kr(n)) : '–')(typeof cnt[s.id] === 'object' && cnt[s.id] ? (cnt[s.id].stock || 0) : cnt[s.id])), h('td.r.num', s.fee != null ? kr(s.fee, s.fee % 1 ? 2 : 0) + ' kr.' : 'ukendt'), h('td.r.num', s.free_from ? kr(s.free_from, s.free_from % 1 ? 2 : 0) + ' kr.' : '–'), h('td.small.muted', s.own ? 'Bryggeriets egen webshop' : s.note || '')))))));
  if (D.excluded && D.excluded.length) el.append(h('div.section', h('h2', 'Fravalgte butikker'), h('div.card', { style: { padding: 0 } }, h('table.tbl', h('tbody', D.excluded.map(x => h('tr', h('td', h('b', x.name)), h('td.small.muted', x.why || x.reason || ''))))))));
}
