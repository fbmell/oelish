// Venner (#/venner): del min smagsprofil som link, og se de venner, jeg har gemt. Intet login – profilen ligger i selve linket.
import { h, empty, toast } from '../ui.js';
import { D, allBeers, moved } from '../data.js';
import * as sync from '../sync.js';
import * as store from '../store.js';
import * as F from '../lib/friend.js';
import { mine, profileCard } from './friend.js';

export async function render(el) {
  await allBeers(); const mv = await moved();
  el.dataset.title = 'Venner';
  el.append(h('h1', 'Venner'), h('p.lede', 'Send din smagsprofil til en ven, og få deres igen. Så kan I se jeres smagsmatch og finde gaver, der rammer.'));
  if (sync.enabled) el.append(h('div.card.fr-rum', h('div', h('b', 'Smag sammen'), h('div.small.muted', 'Samme øl, hver sin telefon. Se svarene samtidig, når alle har smagt.')), h('a.btn.pri', { href: '#/rum', onclick: () => { window.__rumFrom = 1; } }, 'Åbn eller find et rum')));
  const list = h('section.section'), my = h('section.section');
  el.append(list, my); drawList(list, mv); drawMine(my);
}

export function friendCards(mv = {}) {
  const me = mine();
  return (store.get().friends || []).map(f => ({ f, p: F.decode(f.q, D, mv) })).filter(x => x.p).sort((a, b) => a.p.name.localeCompare(b.p.name, 'da')).map(({ f, p }) => {
    const m = me.k >= F.PROFILE_MIN && p.k >= F.PROFILE_MIN ? F.match(me, p, D) : null;
    return { f, p, a: h('a.fr-card', { href: '#/ven/' + f.uid }, h('b', p.name), h('span', p.arch), m ? h('span.fr-badge', m.pct + ' %') : null) };
  });
}
function drawList(sec, mv) {
  const L = friendCards(mv);
  sec.replaceChildren(h('h2', 'Dine venner'), L.length ? h('div.fr-grid', L.map(({ f, p, a }) => h('div.fr-cell', a,
    h('button.btn.sm.ghost', { type: 'button', 'aria-label': `Fjern ${p.name}`, onclick: () => { if (!confirm(`Fjern ${p.name} fra dine venner?`)) return; store.removeFriend(f.uid); toast(`${p.name} er fjernet`); drawList(sec, mv); } }, 'Fjern'))))
    : empty('Ingen venner endnu', 'Når en ven sender dig sit link, åbner du det og trykker "Gem som ven". Så ligger det her.'));
}
function drawMine(sec) {
  const me = store.me(), p = mine();
  if (p.k < F.PROFILE_MIN) { sec.replaceChildren(h('h2', 'Din smagsprofil'), h('div.card.note', `Giv stjerner til mindst ${F.PROFILE_MIN} øl, så har du en profil at dele. Du har vurderet ${p.k}. `, h('a', { href: '#/alle' }, 'Find en øl, du har smagt →'))); return; }
  const prev = h('div'), show = () => prev.replaceChildren(profileCard(mine()));
  const name = h('input.input', { type: 'text', value: me.name || '', maxlength: 24, placeholder: 'Fx Mikkel', autocomplete: 'given-name', 'aria-label': 'Dit navn i linket', oninput: e => store.setMe({ name: F.cleanName(e.target.value) }) });
  const tog = (k, t) => h('label.fr-tog', h('input', { type: 'checkbox', checked: me[k] || null, onchange: e => { store.setMe({ [k]: e.target.checked }); show(); } }), t);
  const share = async () => {
    if (!F.cleanName(name.value)) { toast('Skriv dit navn, så din ven kan se, hvem det er'); name.focus(); return; }
    store.setMe({ name: F.cleanName(name.value) }); const url = F.profileUrl(mine()), text = 'Her er min ølsmag. Hvor godt passer vi sammen?';
    try { if (navigator.share && matchMedia('(pointer: coarse)').matches) { await navigator.share({ title: 'Min ølsmag på Ølish', text, url }); return; } } catch (e) { if (e.name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(url); toast('Linket er kopieret – send det til en ven', 3500); } catch (e) { prompt('Kopiér linket:', url); }
  };
  show();
  sec.replaceChildren(h('h2', 'Din smagsprofil'), h('p.small.muted', 'Det her – og kun det her – ligger i linket. Dine noter, din kælder, din ønskeliste og datoer er ikke med. Alle, der får linket, kan læse det, og det kan ikke trækkes tilbage.'),
    h('div.fr-form', h('div.field', h('label', 'Dit navn'), name), tog('beers', 'Vis mine topøl'), tog('price', 'Vis mit prisleje')), prev,
    h('div.fr-act', h('button.btn.pri', { type: 'button', onclick: share }, '🔗 Del min smagsprofil'), h('button.btn', { type: 'button', onclick: () => { store.setMe({}); location.hash = '#/ven?' + F.encode(mine()); } }, 'Se den, som din ven ser den')),
    h('p.small.muted', { style: { marginTop: '10px' } }, 'Linket er et øjebliksbillede. Har din smag flyttet sig, så send et nyt; din vens kopi kan opdateres med ét tryk.'));
}
