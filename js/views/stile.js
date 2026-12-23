import { h, TYPES } from '../ui.js';
import { styleMap } from '../stylemap.js';
import { D, beers } from '../data.js';
import { stilCard } from '../comp.js';
import { setQuery } from '../nav.js';
import { fold } from '../lib/norm.js';

export async function render(el, args, q) {
  el.dataset.title = 'Stilarter';
  const ws = await beers();
  const cnt = {}; ws.forEach(w => w.g.forEach(g => cnt[g] = (cnt[g] || 0) + 1));
  const st = { c: q.c || '', s: q.s || 'antal', t: q.t || '' }; // første gang: flest øl øverst
  el.append(h('h1', 'Stilarter'), h('p.lede', `${D.stile.length} ølstile med smag, struktur og slægtskab. En stil er en aftale om, hvordan øllen skal smage – ikke en lov, og bryggerne leger med grænserne. Kortet viser, hvor stilene ligger i krop, bitterhed, syre og ristet malt. Tryk på en stil for at se mere.`));
  const chart = h('div.card', { style: { marginTop: '18px' } });
  const list = h('div.grid.gauto', { style: { marginTop: '18px' } });
  const search = h('input.input', { type: 'search', placeholder: 'Søg stil eller synonym (fx NEIPA, gueuze)', value: st.t, style: { maxWidth: '320px' } });
  const seg = (key, opts) => h('div.seg', opts.map(([v, t]) => h('button' + (st[key] === v ? '.on' : ''), { type: 'button', onclick: e => { st[key] = v; e.target.parentNode.querySelectorAll('button').forEach(b => b.classList.toggle('on', b === e.target)); draw(); } }, t)));
  const tsel = h('select.input', { 'aria-label': 'Type', style: { width: 'auto' }, onchange: e => { st.c = e.target.value; draw(); } }, h('option', { value: '' }, 'Alle typer'), Object.entries(TYPES).filter(([k]) => D.stile.some(g => g.color === k)).map(([k, t]) => h('option', { value: k, selected: st.c === k }, t)));
  el.append(h('div.toolbar', { style: { marginTop: '20px' } }, search, h('div', { style: { display: 'flex', gap: '8px', flexWrap: 'wrap' } }, tsel, seg('s', [['antal', 'Flest øl'], ['navn', 'A–Å'], ['krop', 'Krop'], ['bitter', 'Bitterhed'], ['syre', 'Syre'], ['ristet', 'Ristet']]))), chart, list);
  search.addEventListener('input', () => { st.t = search.value; draw(); });
  function draw() {
    setQuery({ c: st.c, s: st.s === 'antal' ? '' : st.s, t: st.t });
    const t = fold(st.t);
    let gs = D.stile.filter(g => (!st.c || g.color === st.c) && (!t || fold(g.name + ' ' + g.syn.join(' ')).includes(t)));
    const key = { krop: 'body', syre: 'acid', bitter: 'bitter', ristet: 'roast' }[st.s];
    gs.sort(st.s === 'antal' ? (a, b) => (cnt[b.id] || 0) - (cnt[a.id] || 0) || a.name.localeCompare(b.name, 'da') : key ? (a, b) => b[key] - a[key] || a.name.localeCompare(b.name, 'da') : (a, b) => a.name.localeCompare(b.name, 'da'));
    list.replaceChildren(...[...gs.map(g => stilCard(g, cnt[g.id] ? h('div.small.muted', { style: { marginTop: '10px' } }, cnt[g.id] + ' øl i butikkerne') : null))].filter(x => x != null && x !== false));
    const all = D.stile.filter(g => !st.c || g.color === st.c), hits = t ? new Set(gs.map(g => g.id)) : null;
    if (!sm) { sm = styleMap({ stile: all, hits, cnt }); chart.replaceChildren(sm); } else sm.update({ stile: all, hits });
  }
  let sm = null;
  draw();
}
