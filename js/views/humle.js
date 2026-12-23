// Humle: oversigt (#/humle) og én humlesort (#/humle/<id>) med duft, oprindelse og øl på lager, hvor butikken nævner den.
import { h, empty } from '../ui.js';
import { D, beers } from '../data.js';
import { beerList, crumbs } from '../comp.js';
import { cheapFirst } from '../lib/price.js';
import { setQuery } from '../nav.js';
import { fold } from '../lib/norm.js';

const USE = { aroma: 'Aromahumle', bitter: 'Bitterhumle', dual: 'Både aroma og bitterhed', begge: 'Både aroma og bitterhed' };
const alfa = x => x.alfa ? `${String(x.alfa[0]).replace('.', ',')}–${String(x.alfa[1]).replace('.', ',')} % alfasyre` : '';
const coName = x => (D.country[x.co] || {}).name || '';
export async function render(el, [id], q) {
  const ws = (await beers()).filter(w => w.hu.length);
  if (id) return one(el, id, ws);
  el.dataset.title = 'Humle';
  const cnt = {}; ws.forEach(w => w.hu.forEach(x => cnt[x] = (cnt[x] || 0) + 1));
  const st = { t: q.t || '', co: q.co || '', d: q.d || '' };
  el.append(h('h1', 'Humle'), h('p.lede', `Humle giver øl bitterhed, duft og holdbarhed. Sorten bestemmer, om en IPA dufter af grapefrugt, mango eller fyrreskov. Her er ${D.humle.length} sorter, du møder på etiketterne – og hvilke øl i butikkerne, der bruger dem.`));
  const inp = h('input.input', { type: 'search', placeholder: 'Søg humle', value: st.t, style: { maxWidth: '260px' }, oninput: () => { st.t = inp.value; draw(); } });
  const cos = [...new Set(D.humle.map(x => x.co))].sort((a, b) => coName({ co: a }).localeCompare(coName({ co: b }), 'da'));
  const sel = (k, ph, L) => h('select.input', { 'aria-label': ph, style: { width: 'auto' }, onchange: e => { st[k] = e.target.value; draw(); } }, h('option', { value: '' }, ph), L.map(([v, t]) => h('option', { value: v, selected: st[k] === v }, t)));
  const dufte = {}; D.humle.forEach(x => x.aromas.forEach(a => dufte[a] = (dufte[a] || 0) + 1));
  const list = h('div.grid.gauto', { style: { marginTop: '18px' } });
  el.append(h('div.toolbar', { style: { marginTop: '20px' } }, inp, h('div', { style: { display: 'flex', gap: '8px', flexWrap: 'wrap' } }, sel('d', 'Alle dufte', Object.entries(dufte).filter(x => x[1] > 1).sort((a, b) => b[1] - a[1]).map(([a, n]) => [a, `${a} (${n})`])), sel('co', 'Alle lande', cos.map(c => [c, coName({ co: c })])))), list);
  function draw() {
    setQuery(st); const t = fold(st.t);
    const L = D.humle.filter(x => (!t || fold(x.name + ' ' + x.aliases.join(' ')).includes(t)) && (!st.co || x.co === st.co) && (!st.d || x.aromas.includes(st.d))).sort((a, b) => (cnt[b.id] || 0) - (cnt[a.id] || 0) || a.name.localeCompare(b.name, 'da'));
    list.replaceChildren(...(L.length ? L.map(x => h('a.card.stil-card', { href: '#/humle/' + x.id }, h('h3', { style: { margin: 0 } }, x.name), h('div.small.muted', [coName(x), USE[x.use]].filter(Boolean).join(' · ')), h('p', x.text), h('div.chips', x.aromas.slice(0, 4).map(a => h('span.chip.gold', a))), cnt[x.id] ? h('div.small.muted', { style: { marginTop: '10px' } }, cnt[x.id] + ' øl i butikkerne') : null)) : [empty('Ingen humle', 'Prøv et andet ord.')]));
  }
  draw();
}
function one(el, id, ws) {
  const x = D.hop[id]; if (!x) { el.append(empty('Ukendt humle', 'Sorten findes ikke i Ølish.', h('a.btn', { href: '#/humle' }, 'Til humlen'))); return; }
  el.dataset.title = x.name;
  const L = ws.filter(w => w.hu.includes(id)), near = D.humle.filter(y => y !== x).map(y => [y, y.aromas.filter(a => x.aromas.includes(a)).length]).filter(z => z[1] > 1).sort((a, b) => b[1] - a[1]).slice(0, 8);
  el.append(crumbs(['#/humle', 'Humle'], x.name), h('div.split',
    h('div', h('h1', x.name), x.aliases.length ? h('p.muted', 'Også kaldt ' + x.aliases.join(', ')) : null, h('p.lede', x.text),
      h('h3', 'Dufter af'), h('div.aroma-cloud', x.aromas.map(a => h('span', a))),
      near.length ? h('div.section', h('h2', 'Dufter lidt som'), h('div.chips', near.map(([y]) => h('a.chip', { href: '#/humle/' + y.id }, y.name)))) : null,
      h('div.section', h('div.section-h', h('h2', `Øl med ${x.name}`), L.length ? h('a', { href: '#/alle?hu=' + id }, `Alle ${L.length} →`) : null), h('p.small.muted', 'Kun øl, hvor butikken nævner humlen i navnet eller teksten.'),
        L.length ? beerList(L.sort((a, b) => cheapFirst(a, b) || b.ps - a.ps), 12) : h('p.muted', 'Ingen butik nævner humlen lige nu.'))),
    h('aside', { class: 'card', style: { position: 'sticky', top: '80px' } }, h('h3', 'Fakta'),
      [['Land', x.co && D.country[x.co] ? h('a', { href: '#/land/' + x.co }, coName(x)) : ''], ['Bruges til', USE[x.use] || x.use], ['Styrke', alfa(x)], ['Slægtskab', x.par]].filter(r => r[1]).map(([k, v]) => h('div.small', { style: { marginTop: '6px' } }, h('b', k + ': '), v)),
      (x.stile || []).length ? [h('div.hr'), h('h3', 'Typiske stile'), h('div.chips', x.stile.map(s => D.stil[s]).filter(Boolean).map(s => h('a.chip', { href: '#/stil/' + s.id }, s.name)))] : null)));
}
