// En vens smagsprofil (#/ven?n=…&g=… fra et link, eller #/ven/<uid> for en gemt ven): profilen, smagsmatch, gavehjælper og en øl til begge.
// Alt regnes i browseren (js/lib/friend.js); profilen står i linket og sendes ikke til nogen server.
import { h, kr, TYPES, empty, toast, stars, plural } from '../ui.js';
import { D, allBeers, moved } from '../data.js';
import { beerRow } from '../comp.js';
import * as store from '../store.js';
import * as F from '../lib/friend.js';
import { TRAITS } from '../lib/palate.js';

const dec = v => String(v).replace('.', ',');
const G = id => (D.stil[id] || {}).name || id;
const names = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' og ' + a[a.length - 1];
export const mine = () => F.myProfile(store.get(), D, store.me());

// Profilen som kort – også brugt som forhåndsvisning af ens egen (så man ser præcis, hvad der deles)
export function profileCard(p) {
  const gs = [...p.g].sort((a, b) => b[1] - a[1] || b[2] - a[2]), row = (t, kids) => h('div.fp-row', h('div.fp-lbl', t), h('div.fp-val', kids));
  const chip = ([k, v], nm, href) => h('a.chip', { href }, nm, h('b', { style: { marginLeft: '5px' } }, dec(v) + '★'));
  const tr = TRAITS.map(([, , words], i) => p.s[i] == null ? null : words[Math.round(p.s[i])]).filter(Boolean);
  return h('div.card.fp', h('div.fp-arch', p.arch), h('p.small.muted', { style: { margin: '0 0 10px' } }, p.k ? `Ud fra ${plural(p.k, 'vurderet øl', 'vurderede øl')}` : 'Ud fra yndlingsstile'),
    gs.length ? row('Stile', gs.map(x => chip(x, G(x[0]), '#/stil/' + x[0]))) : null,
    p.yes.length ? row('Kan lide', names(p.yes.map(G))) : null, p.no.length ? row('Ikke stilen', names(p.no.map(G))) : null,
    tr.length ? row('Favoritterne har', names(tr)) : null,
    p.c.length ? row('Lande', [...p.c].sort((a, b) => b[1] - a[1]).map(x => chip(x, D.country[x[0]].name, '#/land/' + x[0]))) : null,
    p.t.length ? row('Typer', [...p.t].sort((a, b) => b[1] - a[1]).map(([k, v]) => `${TYPES[k]} ${dec(v)}★`).join(' · ')) : null,
    p.p ? row('Prisleje', p.p[0] === p.p[1] ? `omkring ${kr(p.p[0])} kr.` : `${kr(p.p[0])}–${kr(p.p[1])} kr.`) : null,
    p.w.length ? row('Topøl', h('div.fp-w', p.w.map(([id, s]) => { const w = D.beer[id]; return h('div', h('a', { href: '#/oel/' + id }, w.n + (w.y ? ' ' + w.y : '')), ' ', stars(s)); }))) : null);
}

export async function render(el, args, q) {
  await allBeers(); const mv = await moved();
  const saved = args[0] ? (store.get().friends || []).find(x => x.uid === args[0]) : null;
  const p = args[0] ? saved && F.decode(saved.q, D, mv) : F.decode(q, D, mv);
  if (!p) { el.dataset.title = 'Vens smag'; el.append(h('h1', 'Smagsprofilen kan ikke læses'), empty('Linket er ufuldstændigt', 'Måske blev det klippet af i beskeden. Bed om at få det sendt igen.', h('a.btn', { href: '#/venner' }, 'Se dine venner'))); return; }
  const me = mine(), self = p.id && store.get().me && store.get().me.id === p.id, name = p.name, whose = F.gen(name);
  el.dataset.title = `${whose} smag`;
  // allerede gemt? samme id; et nyere link kan opdatere den gemte profil
  const old = !saved && p.id ? (store.get().friends || []).find(x => x.uid === 'v_' + p.id) : null, now = F.encode(p), stale = old && old.q !== now;
  const act = h('div.fr-act');
  const drawAct = known => act.replaceChildren(...(self ? [h('span.small.muted', 'Det er din egen profil, som den ser ud for dine venner.'), h('a.btn.sm', { href: '#/venner' }, 'Ret eller del den')]
    : known ? [h('span.small.muted', '✓ Gemt under dine venner'), h('a.btn.sm', { href: '#/venner' }, 'Alle venner')]
      : [h('button.btn.pri', { type: 'button', onclick: () => { store.saveFriend(p.id, now); toast(stale ? `${whose} profil er opdateret` : `${name} er gemt under dine venner`); drawAct(true); } }, stale ? `Opdatér ${name}` : `Gem ${name} som ven`)]));
  drawAct(!!saved || (old && !stale));
  el.append(h('h1', `${whose} smag`), h('p.lede', self ? 'Sådan ser din smagsprofil ud, når du deler den.' : `Se, hvor godt I passer sammen, og find en øl, ${name} bliver glad for.`), act);
  if (!self) el.append(matchSection(me, p, name));
  if (!self) el.append(giftSection(p, name));
  if (!self && me.k >= F.PROFILE_MIN) { const L = F.together(me, p, D);
    if (L.length) el.append(h('section.section', h('h2', 'En øl til jer begge'), h('p.small.muted', `Øl, I efter alt at dømme begge vil kunne lide – til højst 75 kr.`), h('div.card.fr-list', L.map(x => h('div.fr-item', gRow(x.w), h('div.small.muted', F.why(p, x.w, D, name))))))); }
  el.append(h('section.section', h('h2', self ? 'Profilen' : `${whose} profil`), profileCard(p)));
  if (!self) el.append(h('p.small.muted', { style: { marginTop: '16px' } }, 'Vil du sende din egen den anden vej? ', h('a', { href: '#/venner' }, 'Del din smagsprofil →')));
}
// Gaver er én øl: stykprisen vises, ikke mængdeprisen
const gRow = w => beerRow(w, { price: [h('b', kr(w.p) + ' kr.'), h('div.tiny.muted', 'for én')] });

function matchSection(me, p, name) {
  const sec = h('section.section', h('h2', 'Jeres smagsmatch'));
  const m = me.k >= F.PROFILE_MIN && p.k >= F.PROFILE_MIN ? F.match(me, p, D) : null;
  if (!m) { sec.append(h('div.card.note', me.k < F.PROFILE_MIN ? `Giv stjerner til mindst ${F.PROFILE_MIN} øl, så regner Ølish ud, hvor godt du og ${name} passer sammen. Du har vurderet ${me.k}.` : `${name} har vurderet for få øl til et match endnu.`)); return sec; }
  const line = (t, a) => a.length ? h('p', { style: { margin: '6px 0 0' } }, h('b', t + ' '), names(a) + '.') : null;
  sec.append(h('div.card.fr-match', h('div.fr-pct', h('b', m.pct + ' %'), h('span', m.early ? 'Tidligt bud' : 'Smagsmatch')),
    h('div.fr-mt', h('p.fr-line', F.matchLine(m.pct)),
      line('I elsker begge', m.both.slice(0, 4).map(G)),
      m.split.length ? h('p', { style: { margin: '6px 0 0' } }, h('b', 'Her skilles I: '), m.split.slice(0, 2).map(([g, who]) => who === 'a' ? `du er glad for ${G(g)}, det er ${name} ikke` : `${name} er glad for ${G(g)}, det er du ikke`).join('; ') + '.') : null,
      line(`Lad ${name} vise dig`, m.learn.slice(0, 3).map(G)),
      h('details.fr-how', h('summary', 'Sådan er det regnet ud'), h('p.small.muted', 'Sammenligner jeres karakterer for stile (vægter mest), struktur, øltyper, lande og prisleje. 100 % er samme smag, 50 % er intet til fælles, 0 % er det modsatte.'),
        m.parts.map(([k, v]) => h('div.fr-part', h('span', k), h('div.fr-bar', h('i', { style: { width: v + '%' } })), h('span', v + ' %')))))));
  return sec;
}

function giftSection(p, name) {
  const st = { max: 75, type: '' }, out = h('div'), pick = h('div.fr-pick');
  const chip = (on, t, f) => h('button.chip' + (on ? '.on' : ''), { type: 'button', 'aria-pressed': String(on), onclick: f }, t);
  const draw = () => {
    pick.replaceChildren(h('div.chips', [40, 75, 125, 200, 400].map(m => chip(st.max === m, `Højst ${m} kr.`, () => { st.max = m; draw(); }))), h('div.chips', [['', 'Alle typer'], ['i', 'IPA'], ['s', 'Stout og porter'], ['b', 'Belgisk'], ['u', 'Syrligt'], ['k', 'Stærkt']].map(([k, t]) => chip(st.type === k, t, () => { st.type = k; draw(); }))));
    const L = F.gifts(p, D, st);
    out.replaceChildren(L.length ? h('div.card.fr-list', L.map(x => h('div.fr-item', h('div.fr-tag', x.tag), gRow(x.w), h('div.small.muted', F.why(p, x.w, D, name)))))
      : empty('Ingen gode bud', `Intet på lager til højst ${st.max} kr. ligner ${F.gen(name)} smag. Prøv en højere pris eller alle typer.`));
  };
  draw();
  return h('section.section.gift', h('h2', `Find en gave til ${name}`), h('p.small.muted', `Én øl på lager, valgt ud fra ${F.gen(name)} smag og dagens priser. Fragt kommer oveni. ${name} får ikke noget at vide.`), pick, out);
}
