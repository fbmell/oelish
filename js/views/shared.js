// Delt liste (#/delt?k=id.antal,id.antal&w=id,id&t=titel): øl eller en ønskeliste, som nogen har delt med et link.
// Alt står i adressen – intet gemmes på en server. Modtageren kan se øllene og lægge dem på sin egen ønskeliste.
import { h, kr, empty, toast, plural } from '../ui.js';
import { price, basePrice } from '../lib/price.js';
import { D, allBeers, moved } from '../data.js';
import { beerRow } from '../comp.js';
import * as store from '../store.js';

const ID = /^[a-z0-9]{4,16}$/;
export function shareUrl({ box, wish, title }) {
  const q = new URLSearchParams();
  if (box && Object.keys(box).length) q.set('k', Object.entries(box).map(([id, n]) => id + '.' + n).join(','));
  if (wish && wish.length) q.set('w', wish.join(','));
  if (title) q.set('t', title.slice(0, 80));
  return 'https://fbmell.github.io/oelish/#/delt?' + q.toString();
}
// Del-knap: telefonens del-menu, ellers kopiér linket
export function shareBtn(get, label = 'Del med et link') {
  return h('button.btn.sm', { type: 'button', onclick: async () => {
    const d = get(); const url = shareUrl(d);
    const title = d.title || 'Øl fra Ølish';
    try { if (navigator.share && matchMedia('(pointer: coarse)').matches) { await navigator.share({ title, text: title, url }); return; } } catch (e) { if (e.name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(url); toast('Linket er kopieret – send det til hvem du vil', 3500); }
    catch (e) { prompt('Kopiér linket:', url); }
  } }, '🔗 ' + label);
}

export async function render(el, args, q) {
  await allBeers();
  const mv = await moved();
  const fix = id => (D.beer[id] ? id : mv[id] && D.beer[mv[id]] ? mv[id] : null);
  const box = (q.k || '').split(',').map(x => x.split('.')).filter(([id, n]) => ID.test(id || '')).map(([id, n]) => [fix(id), Math.max(1, Math.min(99, +n || 1))]).filter(([id]) => id);
  const wish = [...new Set((q.w || '').split(',').filter(x => ID.test(x)).map(fix).filter(Boolean))];
  const title = (q.t || '').slice(0, 80);
  el.dataset.title = title || 'Delt liste';
  el.append(h('h1', title || (box.length ? 'Øl, der er delt med dig' : 'En ønskeliste, der er delt med dig')),
    h('p.lede', 'Nogen har delt disse øl fra Ølish med dig. Priserne er de aktuelle laveste priser i de danske netbutikker.'));
  if (!box.length && !wish.length) { el.append(empty('Linket er tomt', 'Øllene findes måske ikke længere i butikkerne.', h('a.btn', { href: '#/alle' }, 'Find øl'))); return; }
  if (box.length) {
    const nb = box.reduce((a, [, n]) => a + n, 0), sum = box.reduce((a, [id, n]) => a + price(D.beer[id]) * n, 0);
    const list = h('div.card', { style: { padding: 0, overflow: 'hidden' } });
    box.forEach(([id, n]) => list.append(beerRow(D.beer[id], { price: [h('b', n + ' × ' + kr(price(D.beer[id])) + ' kr.'), h('div.tiny.muted', '= ' + kr(Math.round(price(D.beer[id]) * n)) + ' kr.')] })));
    el.append(h('section.section', h('div.section-h', h('h2', 'Øllene'), h('span.muted.small', `${nb} stk. · ca. ${kr(Math.round(sum))} kr. før fragt`)), list));
  }
  if (wish.length) {
    const list = h('div.card', { style: { padding: 0, overflow: 'hidden' } });
    wish.forEach(id => list.append(beerRow(D.beer[id])));
    el.append(h('section.section', h('div.section-h', h('h2', 'Ønskeliste'), h('span.muted.small', wish.length + ' øl')), list,
      h('div', { style: { display: 'flex', gap: '8px', marginTop: '12px', flexWrap: 'wrap' } },
        h('button.btn', { type: 'button', onclick: () => { let n = 0; wish.forEach(id => { if (!store.inWish(id)) { const w = D.beer[id]; store.toggleWish(id, basePrice(w), w.s & 1); n++; } }); toast(n ? n + ' øl' + ' lagt på din ønskeliste' : 'De er allerede på din ønskeliste'); } }, '♡ Læg på min ønskeliste'))));
  }
}
