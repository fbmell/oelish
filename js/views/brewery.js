import { h, empty, kr, bottle, typeDot, TYPES } from '../ui.js';
import { price } from '../lib/price.js';
import { D, allBeers, load } from '../data.js';
import { beerList, crumbs, medalChip, pct } from '../comp.js';
import { fold } from '../lib/norm.js';
export async function render(el, [name]) {
  const ws = (await allBeers()).filter(w => w.pr === name);
  el.dataset.title = name;
  el.append(crumbs(['#/bryggerier', 'Bryggerier'], name), h('h1', name));
  const info = ((await load('producers.json', { producers: {} })).producers || {})[name];
  if (info && info.text) el.append(h('p.lede', info.text));
  if (!ws.length) { el.append(empty('Ingen øl', 'Bryggeriet har ingen øl i butikkerne lige nu.')); return; }
  const cos = [...new Set(ws.map(w => w.co))].map(c => D.country[c]).filter(Boolean);
  const regs = [...new Set(ws.map(w => w.r).filter(Boolean))];
  el.append(h('div.chips', { style: { marginBottom: '18px' } }, cos.map(c => h('a.chip', { href: '#/land/' + c.id }, c.name)), D.shops.filter(s => s.own === name).map(s => h('a.chip.gold', { href: s.url, target: '_blank', rel: 'noopener' }, 'Egen webshop: ' + s.name)), regs.map(r => h('a.chip.beer', { href: '#/region/' + r }, D.region[r].name))));
  // Grupper efter familie (samme øl, flere årgange og størrelser)
  const fam = {}; ws.forEach(w => (fam[w.fid] = fam[w.fid] || []).push(w));
  // Pr. øl (standard): én række med årgange og størrelser som knapper
  let mode = 'cuv';
  const box = h('div');
  const seg = h('div.seg', [['cuv', 'Pr. øl'], ['all', 'Alle udgaver']].map(([v, t]) => h('button' + (v === mode ? '.on' : ''), { type: 'button', onclick: e => { mode = v; seg.querySelectorAll('button').forEach(b => b.classList.toggle('on', b === e.currentTarget)); draw(); } }, t)));
  el.append(h('div.toolbar', h('span.muted', `${Object.keys(fam).length} øl` + (ws.length > Object.keys(fam).length ? ` i ${ws.length} udgaver (årgang og størrelse)` : '')), seg), box);
  function draw() {
    if (mode === 'all') { box.replaceChildren(beerList([...ws].sort((a, b) => a.n.localeCompare(b.n, 'da') || (b.y || 0) - (a.y || 0)), 40)); return; }
    const groups = Object.values(fam).map(L => L.sort((a, b) => ((b.s & 1) - (a.s & 1)) || (b.y || 0) - (a.y || 0) || (a.z || 0) - (b.z || 0)));
    groups.sort((a, b) => ((b[0].s & 1) - (a[0].s & 1)) || b.length - a.length || a[0].n.localeCompare(b[0].n, 'da'));
    box.replaceChildren(...[h('div.card.cuvlist', groups.map(L => {
      const rep = L[0], inS = L.filter(w => w.s & 1), min = Math.min(...(inS.length ? inS : L).map(w => price(w) || Infinity));
      const sc = Math.max(0, ...L.map(w => w.md || 0));
      const chips = [...L].sort((a, b) => (b.y || 0) - (a.y || 0) || (a.z || 0) - (b.z || 0)).map(w => h('a.chip.vchip' + (w.s & 1 ? '' : '.out'), { href: '#/oel/' + w.id, title: (w.s & 1 ? '' : 'Udsolgt · ') + pct(w.ab) },
        h('b', [w.y, w.z ? String(w.z).replace('.', ',') + ' cl' : ''].filter(Boolean).join(' · ') || 'Ukendt størrelse'), w.p ? ' · ' + kr(price(w)) + ' kr.' : ''));
      return h('div.cuv', h('a.cuv-h', { href: '#/oel/' + rep.id }, bottle(rep.c),
        h('div', h('div.nm', rep.n), h('div.small.muted.mt', typeDot(rep.c), [(D.stil[rep.g[0]] || {}).name || TYPES[rep.c], pct(rep.ab)].filter(Boolean).join(' · '), ' ', medalChip(sc))),
        h('div.price', isFinite(min) ? [h('span.tiny.muted', 'fra '), h('b', kr(min) + ' kr.')] : h('span.muted', '–'), h('div.tiny.muted', `${L.length} ${L.length === 1 ? 'udgave' : 'udgaver'}${inS.length < L.length ? ` · ${inS.length} på lager` : ''}`))),
        L.length > 1 ? h('div.chips.vchips', chips) : null);
    }))].filter(x => x != null && x !== false));
  }
  draw();
}
