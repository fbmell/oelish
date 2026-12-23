// Smag (#/smagning): indgangen til alt, man gør med et glas i hånden – "Jeg drikker den nu", Smag sammen, dagens gæt og blindsmagning.
import { h, bottle, fmtDate } from '../ui.js';
import { SCAN } from '../features.js';
import * as sync from '../sync.js';
import { D, beers, allBeers, beerName, regionName, countryName } from '../data.js';
import * as store from '../store.js';
import { beerMatches } from './sip.js';
import { FACES } from '../lib/faces.js';
import { playedToday } from './daily.js';

const go = id => () => { window.__sipFrom = id; };
export const sipRow = (w, sub) => h('a.wn-row', { href: '#/smag/' + w.id, onclick: go(w.id) }, bottle(w.c), h('span.nm', beerName(w)), h('span.small.muted', sub || regionName(w.r) || countryName(w.co)));
// kortene til de andre måder at smage på (også på forsiden)
export function tasteCards() {
  const c = (href, em, t, p, on) => h('a.card.taste-card', { href, onclick: on }, h('span.de', em), h('div', h('h3', t), h('p.muted.small', p)));
  return [sync.enabled && c('#/rum', '🍻', 'Smag sammen', 'Alle om bordet smager samme øl på hver sin telefon – og ser svarene samtidig.', () => { window.__rumFrom = 1; }),
    c('#/dagens', '🍺', 'Dagens blindgæt', playedToday() ? 'Du har spillet i dag – se dit resultat.' : 'Gæt stilen ud fra duftene. Én øl om dagen, den samme for alle.'),
    c('#/blind', '👃', 'Blindsmagning', 'Kryds dufte og smag af, og se, hvilke stile det ligner. Eller øv dig på en rigtig øl.')].filter(Boolean);
}
export async function render(el) {
  el.dataset.title = 'Smag';
  const inp = h('input.input', { type: 'search', placeholder: 'Hvad står der på flasken?', 'aria-label': 'Find din øl', autocomplete: 'off' }), hits = h('div');
  const draw = () => {
    const q = inp.value.trim(); if (q.length < 3) { hits.replaceChildren(); return; }
    const L = D.beers.length ? beerMatches(q) : [];
    hits.replaceChildren(...L.map(w => sipRow(w)), h('a.wn-row', { href: '#/smag/fri', onclick: go('fri') }, h('span'), h('span.nm', L.length ? 'Ingen af dem – smag den alligevel' : 'Ølish kender den ikke – smag den alligevel'), h('span.small.muted', '→')));
  };
  let t; inp.addEventListener('input', () => { clearTimeout(t); t = setTimeout(draw, 120); });
  el.append(h('h1', 'Smag på øllen'), h('p.lede', 'Har du et glas foran dig? Find øllen, og svar på et par hurtige spørgsmål. Så husker Ølish den – og lærer, hvad du kan lide.'),
    h('div.card.taste-now', h('h2', 'Jeg drikker …'), inp, hits,
      h('p.small.muted', SCAN && navigator.mediaDevices ? [h('a', { href: '#/scan' }, 'Scan stregkoden'), ' · '] : null, h('a', { href: '#/smag/fri', onclick: go('fri') }, 'Øllen er ikke i en butik (restaurant, ferie, gave)'))));
  const own = h('div'); el.append(own);
  el.append(h('section.section', h('h2', 'Mere at smage på'), h('div.grid.g2', tasteCards(),
    h('a.card.taste-card', { href: '#/blind' }, h('span.de', '🙈'), h('div', h('h3', 'Blindsmagning'), h('p.muted.small', 'Kryds dufte og smag af, og lad Ølish gætte stilen og regionen.'))),
    h('a.card.taste-card', { href: '#/blind?tab=oev' }, h('span.de', '🎯'), h('div', h('h3', 'Øv dig'), h('p.muted.small', 'Gæt stilen på rigtige øl ud fra butikkernes duftnoter.'))))));
  // egne flasker og de seneste smagninger kræver ølindekset og kommer bagefter
  const S = store.get();
  beers().then(() => allBeers()).then(() => {
    draw(); const out = [], C = S.cellar.filter(b => +b.qty > 0 && b.id && D.beer[b.id]).slice(0, 5), N = S.notes.filter(n => n.kind === 'sip').slice(0, 4);
    if (C.length) out.push(h('section.section', h('div.section-h', h('h2', 'Fra din kælder'), h('a', { href: '#/kaelder' }, 'Hele kælderen →')), h('div.card', C.map(b => sipRow(D.beer[b.id], b.qty + ' stk.')))));
    if (N.length) out.push(h('section.section', h('div.section-h', h('h2', 'Senest smagt'), h('a', { href: '#/kaelder?tab=noter' }, 'Vindagbogen →')), h('div.card', N.map(n => { const w = D.beer[n.ref]; const r = [bottle(w ? w.c : (n.free || {}).c || 'r'), h('span.nm', w ? beerName(w) : n.name || (n.free || {}).name), h('span.small.muted', `${FACES[n.stars - 1] || ''} · ${fmtDate(n.date)}`)]; return w ? h('a.wn-row', { href: '#/oel/' + w.id }, r) : h('div.wn-row', r); }))));
    own.replaceChildren(...out);
  }).catch(() => { });
}
