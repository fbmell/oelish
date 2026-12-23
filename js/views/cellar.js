// Min kælder: flasker, smagsnoter, vurderinger, ønskeliste og data (eksport/import). Alt i localStorage.
import { h, kr, TYPES, typeDot, empty, stars, toast, dialog, fmtDate, ICONS, bottle } from '../ui.js';
import { price, casePrice } from '../lib/price.js';
import { D, allBeers, beerName, saveAllOffline } from '../data.js';
import { dwChip, dwBar, beerRow, curPrice } from '../comp.js';
import { estimate, status as dwStatus } from '../lib/aging.js';
import { fold } from '../lib/norm.js';
import { TERMS } from '../lib/aromas.js';
import { setQuery } from '../nav.js';
import * as store from '../store.js';
import * as sync from '../sync.js';
import { qrSvg } from '../lib/qr.js';
import { shareBtn } from './shared.js';
import { insightCard } from './sip.js';
import { SEASON_COL } from './season.js';
import { friendCards } from './friends.js';
import * as PAL from '../lib/palate.js';
import { worldMap } from '../map.js';
import { counts as mapCounts } from './map.js';

const NOW = new Date().getFullYear();
const TABS = [['flasker', 'Flasker'], ['noter', 'Smagsnoter'], ['smag', 'Min smag'], ['vurderinger', 'Vurderinger'], ['oenskeliste', 'Ønskeliste'], ['data', 'Eksport og import']];
export async function render(el, args, q) {
  el.dataset.title = 'Min kælder';
  await allBeers();
  let tab = q.tab || 'flasker';
  el.append(h('h1', 'Min kælder'), h('p.lede', sync.status().on ? 'Dine flasker, vurderinger, smagsnoter og ønskeliste – synkroniseret mellem dine enheder med din synkode (se "Eksport og import").' : 'Dine flasker, vurderinger, smagsnoter og ønskeliste. Alt gemmes kun i denne browser – brug "Eksport og import" for at tage en sikkerhedskopi eller synkronisere med en anden enhed.'));
  const tabs = h('div.tabs'); const body = h('div');
  el.append(tabs, body);
  const draw = () => {
    tabs.replaceChildren(...TABS.map(([k, t]) => h('button' + (k === tab ? '.on' : ''), { type: 'button', onclick: () => { tab = k; setQuery({ tab: k === 'flasker' ? '' : k }); draw(); } }, t)));
    body.replaceChildren({ flasker: bottles, noter: notes, smag: palate, vurderinger: ratings, oenskeliste: wish, data }[tab](draw, q));
    q = {};
  };
  draw();
}
// flasker uden drikkevindue (fx importeret): regn et estimat ud fra type, stil, region og årgang
const dwOf = b => b.dw ? { from: b.dw[0], to: b.dw[1], src: b.dwsrc || 'mig' } : b.y ? (e => e ? { from: e.from, to: e.to, src: 'estimat' } : null)(estimate({ type: b.type || 'a', stile: b.stil && D.stil[b.stil] ? [D.stil[b.stil]] : [], region: D.region[b.region], name: b.name, price: +b.price || null, vintage: +b.y })) : null;
function bottles(redraw) {
  const S = store.get();
  const wrap = h('div');
  const n = S.cellar.reduce((a, b) => a + (+b.qty || 0), 0), val = S.cellar.reduce((a, b) => a + (+b.qty || 0) * (+b.price || 0), 0);
  const st = k => S.cellar.filter(b => (dwStatus(dwOf(b)) || {}).k === k).length;
  wrap.append(h('div.grid.g4', h('div.card.kpi', h('b', n), h('span', 'flasker')), h('div.card.kpi', h('b', kr(val) + ' kr.'), h('span', 'købsværdi')),
    h('div.card.kpi', h('b', st('klar') + st('frisk') + st('snart')), h('span', 'klar til at drikke')), h('div.card.kpi', h('b', st('gem')), h('span', 'skal gemmes'))));
  wrap.append(h('div.toolbar', { style: { marginTop: '18px' } }, h('h2', { style: { margin: 0 } }, 'Flasker'), h('button.btn.pri', { type: 'button', onclick: () => addBottleDialog({}, redraw) }, h('span', { html: ICONS.plus }), 'Tilføj flaske')));
  if (!S.cellar.length) { wrap.append(empty('Kælderen er tom', 'Tilføj flasker herfra eller med "Læg i min kælder" på en øl. Ølish holder styr på, hvilke der skal drikkes friske, og hvilke der bliver bedre af at ligge.')); return wrap; }
  const order = { over: 0, frisk: 1, snart: 2, klar: 3, gem: 4 };
  const L = [...S.cellar].sort((a, b) => (order[(dwStatus(dwOf(a)) || {}).k] ?? 5) - (order[(dwStatus(dwOf(b)) || {}).k] ?? 5) || (a.dw ? a.dw[1] : 9999) - (b.dw ? b.dw[1] : 9999));
  const box = h('div.card', { style: { padding: 0 } });
  L.forEach(b => {
    const w = b.id && D.beer[b.id];
    const dw = dwOf(b); const r = store.rating(b.id || b.uid);
    box.append(h('div.wrow', { style: { gridTemplateColumns: '34px minmax(0,1fr) auto' } }, bottle(w ? w.c : b.type || 'a'),
      h('div', h('div.nm', w ? h('a', { href: '#/oel/' + w.id }, beerName(w)) : (b.name + (b.y ? ' ' + b.y : ''))),
        h('div.pr', [b.qty + ' stk.', b.where, b.loc ? 'placering: ' + b.loc : null, b.bought ? 'købt ' + fmtDate(b.bought) : null, b.price ? kr(b.price) + ' kr./stk.' : null].filter(Boolean).join(' · ')),
        h('div.meta', dwChip(dw), dw ? h('span.small.muted', `${dw.from}–${dw.to}${dw.src === 'estimat' ? ' (estimat)' : ''}`) : null, r ? stars(r.stars) : null),
        dw ? h('div', { style: { maxWidth: '420px' } }, dwBar(dw, b.y)) : null),
      h('div', { style: { display: 'flex', flexDirection: 'column', gap: '6px', alignItems: 'flex-end' } },
        h('div.seg', h('button', { type: 'button', title: 'Drak en', onclick: () => { if (b.qty > 1) store.updateBottle(b.uid, { qty: b.qty - 1 }); else store.removeBottle(b.uid); toast('Skål! Husk smagsnoten.'); redraw(); } }, '− Drak en'), h('button', { type: 'button', onclick: () => { store.updateBottle(b.uid, { qty: +b.qty + 1 }); redraw(); } }, '+')),
        h('button.btn.sm.ghost', { type: 'button', onclick: () => addBottleDialog(b, redraw, true) }, 'Ret'))));
  });
  wrap.append(box);
  return wrap;
}
// Dialog: tilføj/ret flaske. init = {id, name, y, price, where, dw} eller en eksisterende flaske (edit=true)
export function addBottleDialog(init = {}, after, edit) {
  const f = Object.assign({ qty: 1, bought: store.today() }, init);
  const inp = (k, attrs = {}) => h('input.input', Object.assign({ value: f[k] ?? '', oninput: e => { f[k] = e.target.value; if (['y', 'type', 'stil', 'region', 'price'].includes(k)) est(); } }, attrs));
  const sugg = h('div.gresults', { hidden: true, style: { position: 'static', width: '100%', marginTop: '4px', boxShadow: 'none' } });
  const name = h('input.input', { value: f.id && D.beer[f.id] ? beerName(D.beer[f.id]) : (f.name || ''), placeholder: 'Søg i Ølish eller skriv frit', oninput: () => { f.id = null; f.name = name.value; search(); est(); } });
  function search() {
    const ws = fold(name.value).split(/\s+/).filter(Boolean); sugg.replaceChildren();
    if (ws.length && name.value.length > 2) D.beers.filter(w => ws.every(x => w.k.includes(x))).slice(0, 6).forEach(w => sugg.append(h('a', { href: 'javascript:void 0', onclick: () => { f.id = w.id; f.name = beerName(w); f.y = w.y; name.value = f.name; yEl.value = w.y || ''; if (!f.price) { f.price = w.p; pEl.value = w.p; } sugg.hidden = true; est(); } }, beerName(w), h('span.faint.small', { style: { marginLeft: 'auto' } }, kr(w.p) + ' kr.'))));
    sugg.hidden = !sugg.children.length;
  }
  const yEl = inp('y', { type: 'number', placeholder: 'fx 2024' }), pEl = inp('price', { type: 'number', placeholder: 'kr.' });
  const sel = (k, opts, ph) => h('select.input', { onchange: e => { f[k] = e.target.value; est(); } }, h('option', { value: '' }, ph), opts.map(([v, t]) => h('option', { value: v, selected: f[k] === v }, t)));
  const dwFrom = inp('dwf', { type: 'number', placeholder: 'fra år' }), dwTo = inp('dwt', { type: 'number', placeholder: 'til år' });
  const estTxt = h('div.small.muted');
  if (f.dw) { dwFrom.value = f.dw[0]; dwTo.value = f.dw[1]; f.dwf = f.dw[0]; f.dwt = f.dw[1]; }
  let lastEst = null;
  function est() {
    const w = f.id && D.beer[f.id];
    if (w && w.dw) { lastEst = { from: w.dw[0], to: w.dw[1], src: 'estimat', why: [] }; }
    else lastEst = estimate({ type: f.type || 'a', stile: f.stil ? [D.stil[f.stil]] : [], region: D.region[f.region], name: f.name, price: +f.price || null, vintage: +f.y || null });
    estTxt.textContent = lastEst ? `Forslag: ${lastEst.from}–${lastEst.to} (estimat ud fra stil, styrke og årgang). Lad felterne stå tomme for at bruge forslaget.` : '';
  }
  est();
  const freeFields = h('div', h('div.row2', h('div.field', h('label', 'Type'), sel('type', Object.entries(TYPES), 'Vælg')), h('div.field', h('label', 'Stil'), sel('stil', D.stile.map(g => [g.id, g.name]).sort((a, b) => a[1].localeCompare(b[1], 'da')), 'Vælg'))),
    h('div.field', h('label', 'Egn'), sel('region', D.regions.map(r => [r.id, r.name + ' (' + ((D.country[r.co] || {}).name || '') + ')']).sort((a, b) => a[1].localeCompare(b[1], 'da')), 'Vælg')));
  const body = h('div', h('div.field', h('label', 'Øl'), name, sugg),
    h('div.row2', h('div.field', h('label', 'Årgang'), yEl), h('div.field', h('label', 'Antal flasker'), inp('qty', { type: 'number', min: 1 }))),
    h('div.row2', h('div.field', h('label', 'Pris pr. stk.'), pEl), h('div.field', h('label', 'Købt'), inp('bought', { type: 'date' }))),
    h('div.row2', h('div.field', h('label', 'Købt hos'), inp('where', { placeholder: 'butik' })), h('div.field', h('label', 'Placering'), inp('loc', { placeholder: 'fx køleskab eller kælderhylde 2' }))),
    f.id ? null : h('details', h('summary.small', 'Type, stil og egn (giver et bedre bud på holdbarheden)'), freeFields),
    h('div.field', { style: { marginTop: '10px' } }, h('label', 'Drikkevindue'), h('div.range2', dwFrom, dwTo), estTxt));
  dialog(edit ? 'Ret flaske' : 'Læg i min kælder', body, [
    edit ? { label: 'Slet', fn: () => { if (confirm('Slet flasken fra kælderen?')) { store.removeBottle(f.uid); after && after(); } else return false; } } : null,
    { label: 'Annullér' },
    { label: edit ? 'Gem' : 'Tilføj', pri: true, fn: () => {
      if (!f.id && !(f.name || '').trim()) { toast('Skriv øllens navn'); return false; }
      const custom = f.dwf && f.dwt;
      const b = { id: f.id || null, name: f.id ? beerName(D.beer[f.id]) : f.name.trim(), y: +f.y || null, qty: Math.max(1, +f.qty || 1), price: +f.price || null, bought: f.bought, where: f.where || '', loc: f.loc || '', type: f.type || (f.id ? D.beer[f.id].c : 'a'), stil: f.stil || null, region: f.region || null,
        dw: custom ? [+f.dwf, +f.dwt] : lastEst ? [lastEst.from, lastEst.to] : null, dwsrc: custom ? 'mig' : lastEst ? lastEst.src : null };
      if (edit) store.updateBottle(f.uid, b); else store.addBottle(b);
      toast(edit ? 'Gemt' : 'Lagt i kælderen'); after && after();
    } }].filter(Boolean));
}
const AROMAS = TERMS;
function notes(redraw, q) {
  const S = store.get(); const wrap = h('div');
  wrap.append(h('div.toolbar', h('h2', { style: { margin: 0 } }, 'Smagsnoter'), h('div', { style: { display: 'flex', gap: '8px', flexWrap: 'wrap' } }, h('a.btn', { href: '#/smag/fri', onclick: () => { window.__sipFrom = 'fri'; } }, h('span', { html: ICONS.glass }), 'Smag en øl, Ølish ikke har'), h('button.btn.pri', { type: 'button', onclick: () => noteDialog(null, redraw) }, h('span', { html: ICONS.plus }), 'Ny smagsnote'))));
  if (q && q.ny) setTimeout(() => noteDialog(q.ny, redraw), 50);
  if (!S.notes.length) { wrap.append(empty('Ingen smagsnoter endnu', 'Tryk "Jeg drikker den nu" på en øls side, næste gang du har et glas – eller brug den strukturerede formular: duft, smag og eftersmag. Det er sådan man bliver bedre til at smage.')); return wrap; }
  wrap.append(h('div.grid.g2', S.notes.map(n => { const w = n.ref && D.beer[n.ref];
    return h('div.card', h('div', { style: { display: 'flex', justifyContent: 'space-between', gap: '8px' } }, h('h3', { style: { margin: 0 } }, w ? h('a', { href: '#/oel/' + w.id }, beerName(w)) : n.name || 'Øl'), h('span.small.muted', fmtDate(n.date))),
      n.stars ? stars(n.stars) : null,
      n.free ? h('div.small.muted', [TYPES[n.free.c], n.free.co ? (D.country[n.free.co] || {}).name : null, n.free.r ? (D.region[n.free.r] || {}).name : null, n.free.g ? (D.stil[n.free.g] || {}).name : null, 'ikke i Ølish'].filter(Boolean).join(' · ')) : null,
      n.kind === 'sip' ? h('div.small.muted', ['Smagning', PAL.FACES[n.stars - 1], n.hit ? `${n.hit[0]}/${n.hit[1]} dufte fundet` : null, n.occ, n.med && n.med.length ? 'sammen med ' + n.med.join(', ') : null, n.again ? 'købe igen: ' + n.again.toLowerCase() : null, n.g2 && n.g2.stars ? `glas 2: ${(PAL.FACES[n.g2.stars - 1] || '').toLowerCase()}${n.g2.ch ? ', ' + n.g2.ch.toLowerCase() : ''}` : null].filter(Boolean).join(' · ')) : null,
      n.nose && n.nose.length ? h('div.aroma-cloud', { style: { margin: '8px 0' } }, n.nose.map(a => h('span', a))) : null,
      n.pal ? h('div.small.muted', Object.entries({ sweet: 'Sødme', acid: 'Syre', bitter: 'Bitterhed', body: 'Krop', finish: 'Eftersmag' }).map(([k, t]) => n.pal[k] ? `${t} ${n.pal[k]}/5` : null).filter(Boolean).join(' · ')) : null,
      n.text ? h('p', { style: { marginTop: '8px' } }, n.text) : null, n.food ? h('p.small', h('b', 'Mad: '), n.food) : null,
      h('button.btn.sm.ghost', { type: 'button', onclick: () => { if (confirm(n.kind === 'sip' ? 'Slet smagningen? De stjerner, den gav øllen, fjernes også.' : 'Slet smagsnoten?')) { store.removeNote(n.uid); toast(n.kind === 'sip' ? 'Smagningen er slettet' : 'Smagsnoten er slettet'); redraw(); } } }, 'Slet')); })));
  return wrap;
}
function noteDialog(ref, after) {
  const n = { ref: ref && D.beer[ref] ? ref : null, name: ref && D.beer[ref] ? beerName(D.beer[ref]) : '', nose: [], pal: {}, stars: 0 };
  const nm = h('input.input', { value: n.name, placeholder: 'Øllens navn', oninput: e => { n.name = e.target.value; n.ref = null; } });
  const chips = h('div.chips', AROMAS.map(a => { const b = h('button.chip', { type: 'button', onclick: () => { const i = n.nose.indexOf(a); i >= 0 ? n.nose.splice(i, 1) : n.nose.push(a); b.classList.toggle('sel'); } }, a); return b; }));
  const slider = (k, t) => { const v = h('span.small.muted', '–'); return h('div.field', h('label', t, ' ', v), h('input', { type: 'range', min: 0, max: 5, value: 0, oninput: e => { n.pal[k] = +e.target.value; v.textContent = e.target.value === '0' ? '–' : e.target.value + '/5'; } })); };
  const st = h('span'); const drawSt = () => st.replaceChildren(stars(n.stars, s => { n.stars = s; drawSt(); })); drawSt();
  const txt = h('textarea.input', { placeholder: 'Dit samlede indtryk …' }), food = h('input.input', { placeholder: 'Hvad drak du den til?' });
  dialog('Ny smagsnote', h('div', h('div.field', h('label', 'Øl'), nm), h('div.field', h('label', 'Duft (vælg det du finder)'), chips),
    h('div.row2', slider('sweet', 'Sødme'), slider('acid', 'Syre')), h('div.row2', slider('bitter', 'Bitterhed'), slider('body', 'Krop')), slider('finish', 'Eftersmag (længde)'),
    h('div.field', h('label', 'Noter'), txt), h('div.field', h('label', 'Mad'), food), h('div.field', h('label', 'Vurdering'), st)),
    [{ label: 'Annullér' }, { label: 'Gem', pri: true, fn: () => { if (!n.name.trim()) { toast('Skriv øllens navn'); return false; } store.addNote({ ref: n.ref, name: n.name, nose: n.nose, pal: n.pal, stars: n.stars, text: txt.value, food: food.value }); if (n.stars && n.ref) store.rate(n.ref, n.stars); toast('Smagsnote gemt'); after && after(); } }]);
}
// Min smag: hvad Ølish har lært af dine karakterer og smagninger (js/lib/palate.js), og dit ølpas
function palate(redraw) {
  const S = store.get(), ins = PAL.insights(S, D), pp = PAL.passport(S, D), n = PAL.sips(S).length;
  const wrap = h('div.palate', h('div.toolbar', h('h2', { style: { margin: 0 } }, 'Min smag'), h('a.btn', { href: '#/smag/fri', onclick: () => { window.__sipFrom = 'fri'; } }, h('span', { html: ICONS.glass }), 'Smag en øl, Ølish ikke har')));
  wrap.append(h('div.grid.g4', [[n, n === 1 ? 'smagning' : 'smagninger'], [ins.n, 'vurderede øl'], [pp.C.size, pp.C.size === 1 ? 'land' : 'lande'], [pp.R.size, pp.R.size === 1 ? 'egn' : 'egne']].map(([v, t]) => h('div.card.flat.stat', h('div.pricebig', kr(v)), h('div.small.muted', t)))));
  const sec = h('div.section', h('h3', 'Det har Ølish lært om dig'));
  if (ins.list.length) { sec.append(h('p.small.muted', 'Ud fra dine stjerner og smagninger, sammenholdt med stil, struktur, pris, styrke og medaljer. Svar "Ikke helt", hvis noget ikke passer – så forsvinder det.')); sec.append(h('div.grid.g2', ins.list.slice(0, 6).map(x => insightCard(x, redraw)))); }
  else sec.append(h('div.sip-ins', h('div', ins.n >= PAL.MIN ? 'Ølish har ikke fundet et tydeligt mønster i dine karakterer endnu. Det kommer, efterhånden som du smager mere forskelligt.' : `Du har vurderet ${ins.n} øl. Efter ${PAL.MIN} begynder Ølish at se mønstre i, hvad du kan lide – fx om det er bitterheden, prisen eller styrken, der gør forskellen.`), ins.n < PAL.MIN ? h('div.sip-bar', h('i', { style: { width: Math.round(ins.n / PAL.MIN * 100) + '%' } })) : null, h('div.small.muted', 'Tryk "Jeg drikker den nu" på en øls side, næste gang du har et glas.')));
  const no = Object.entries(S.pal || {}).filter(([, v]) => v === 'nej').length;
  if (no) sec.append(h('button.btn.sm.ghost', { type: 'button', style: { marginTop: '10px' }, onclick: () => { Object.keys(S.pal).forEach(k => S.pal[k] === 'nej' && store.palFeedback(k, null)); redraw(); } }, `Vis de ${no} indsigter, du har sagt "Ikke helt" til`));
  wrap.append(sec);
  wrap.append(seasonsSection());
  wrap.append(friendsSection());
  wrap.append(passSection(pp));
  return wrap;
}
// Din Eftersmag: en opsummering pr. sæson med mindst PAL.SEASON_MIN øl; den igangværende som "indtil nu"
function seasonsSection() {
  const L = PAL.seasonList(store.get(), D), sec = h('div.section', h('h3', 'Din Eftersmag'));
  if (!L.length) { sec.append(h('p.small.muted', `Efter hver sæson – forår, sommer, efterår og vinter – samler Ølish den i din Eftersmag: din sæsontype, dine topøl, hvor du var og billeder, du kan dele. Den kræver mindst ${PAL.SEASON_MIN} vurderede øl i sæsonen.`)); return sec; }
  sec.append(h('div.ssnlist', L.map(x => { const [acc, bg, bg2] = SEASON_COL[x.s.id];
    return h('a', { href: '#/eftersmag/' + x.key, onclick: () => { window.__ssnFrom = 1; }, style: { '--acc': acc, '--sbg': bg, '--sbg2': bg2 } }, h('b', x.s.label), h('span', x.arch + (x.now ? ' · indtil nu' : ''))); })));
  return sec;
}
// Venner: smagsmatch og gaver (siden #/venner)
function friendsSection() {
  const L = friendCards();
  return h('div.section', h('h3', 'Venner'), h('p.small.muted', L.length ? 'Åbn en ven for at se jeres match eller finde en gave.' : 'Send din smagsprofil som link, og få en vens igen: se jeres smagsmatch, og find gaver, der rammer.'),
    L.length ? h('div.fr-grid', L.map(x => x.a)) : null, h('a.btn', { href: '#/venner', style: { marginTop: '12px' } }, L.length ? 'Alle venner og din profil' : 'Del din smagsprofil'));
}
// Dit ølpas: kortet, der fyldes ud, stempler (ét pr. egn – eller land uden kendt egn) og næste stempel
function passSection(pp) {
  const sec = h('div.section.pass', h('h3', 'Dit ølpas'));
  if (!pp.stamps.length) { sec.append(h('p.small.muted', 'Hver gang du smager eller vurderer en øl fra en ny egn, får du et stempel her, og kortet fyldes ud. Tryk "Jeg drikker den nu" på en øls side for at begynde.')); return sec; }
  // tælles på overregioner (Bayern …): en underregion stempler sin overregion
  const c = mapCounts(D.beers), coAll = D.countries.filter(x => c['co:' + x.id]).length;
  const top = id => { let r = D.region[id]; for (let i = 0; r && r.parent && D.region[r.parent] && i < 4; i++) r = D.region[r.parent]; return r ? r.id : id; };
  const rTot = new Set(D.beers.filter(w => w.r && D.region[w.r]).map(w => top(w.r))).size, rMine = new Set([...pp.R].map(top)).size;
  sec.append(h('p.small.muted', `Du har smagt øl fra ${pp.C.size} af ${coAll} øllande og ${rMine} af ${rTot} egne i Ølish. Kortet farves guld, hvor du har været.`),
    h('div.pass-bars', [[pp.C.size, coAll, 'lande'], [rMine, rTot, 'egne']].map(([a, b, t]) => h('div', h('div.small', h('b', `${a}`), ` af ${b} ${t}`), h('div.sip-bar', h('i', { style: { width: Math.max(3, Math.round(a / Math.max(1, b) * 100)) + '%' } }))))));
  const mapBox = h('div.pass-map'); sec.append(mapBox);
  worldMap({ counts: c, pass: pp, passOnly: true, height: 420, mobileRatio: 0.9, jumps: true }).then(m => mapBox.replaceChildren(m));
  const st = pp.stamps, more = st.length > 24 ? st.length - 24 : 0;
  sec.append(h('div.pstamps', st.slice(-24).reverse().map((e, i) => { const r = e.r && D.region[e.r], co = D.country[e.co];
    const nm = r ? r.name : co ? co.name : e.co, long = Math.max(...nm.split(/[\s-]/).map(x => x.length));
    return h('a.pstamp', { href: r ? '#/region/' + r.id : '#/land/' + e.co, style: { '--rot': ((i * 37) % 17 - 8) + 'deg', '--fs': (long > 11 ? 10.5 : long > 9 ? 12 : long > 7 ? 13.5 : 15) + 'px' }, title: `${e.n} øl – bedst: ${e.best.w.free ? PAL.freeName(e.best.w) : beerName(e.best.w)}` },
      h('b', nm), h('span', r ? (co ? co.name : '') : 'land'), h('i', e.date ? fmtDate(e.date) : '')); })));
  if (more) sec.append(h('p.small.muted', `+ ${more} ældre stempler`));
  if (pp.G.size) sec.append(h('div.small', { style: { marginTop: '14px' } }, h('b', `${pp.G.size} ${pp.G.size === 1 ? 'stil' : 'stile'}: `), [...pp.G].map(g => D.stil[g].name).sort((a, b) => a.localeCompare(b, 'da')).join(', ')));
  const nx = PAL.nextStamps(store.get(), D);
  if (nx.length) sec.append(h('h3', { style: { marginTop: '22px' } }, 'Næste stempel'), h('p.small.muted', 'Egne, du ikke har smagt endnu – med en god øl på lager i dit prisleje.'),
    h('div.card', { style: { padding: 0, overflow: 'hidden' } }, nx.map(x => h('div.pass-next', beerRow(x.w, { note: x.r.name }), h('div.small.muted', x.why)))));
  return sec;
}
function ratings(redraw) {
  const S = store.get(); const R = Object.entries(S.ratings).filter(([, r]) => r.stars).sort((a, b) => b[1].stars - a[1].stars);
  if (!R.length) return empty('Ingen vurderinger endnu', 'Giv stjerner på en øls side, i en smagsnote eller i kælderen. Dine vurderinger bruges til forslag.');
  const box = h('div.card', { style: { padding: 0 } });
  // stjernerne kan ændres her; et tryk på den samme stjerne eller "Fjern" sletter vurderingen (smagsnoterne bliver)
  R.forEach(([ref, r]) => { const w = D.beer[ref]; const b = S.cellar.find(x => x.uid === ref); const nm = w ? beerName(w) : b ? b.name : ref;
    const off = () => { store.rate(ref, 0); toast('Vurderingen af ' + nm + ' er fjernet'); redraw(); };
    box.append(h('div.wrow', bottle(w ? w.c : 'a'), h('div', h('div.nm', w ? h('a', { href: '#/oel/' + w.id }, nm) : nm), h('div.pr', fmtDate(r.date) + (r.sip ? ' · fra en smagning' : ''))),
      h('div.rate-edit', stars(r.stars, n => { if (!n) return off(); store.rate(ref, n); toast(`Gemt: ${n} stjerner`); redraw(); }), h('button.btn.sm.ghost', { type: 'button', 'aria-label': 'Fjern vurderingen af ' + nm, onclick: off }, 'Fjern')))); });
  return h('div', h('p.small.muted', 'Tryk på stjernerne for at ændre en vurdering. "Fjern" sletter vurderingen, men ikke dine smagsnoter.'), box);
}
function wish() {
  const S = store.get(); const L = S.wish.map(id => D.beer[id]).filter(Boolean);
  if (!L.length) return empty('Ønskelisten er tom', 'Tryk "♡ Ønskeliste" på en øl. Her kan du så følge prisen.');
  // pris i dag mod prisen, da øllen kom på listen (og mod sidste besøg) – derefter gemmes dagens priser som "set"
  const N = store.wishNews(curPrice); const byId = Object.fromEntries(N.all.map(x => [x.id, x])); const newDrop = new Set(N.drops.map(x => x.id));
  const box = h('div.card', { style: { padding: 0, overflow: 'hidden' } });
  L.forEach(w => { const x = byId[w.id]; const ch = x && x.st && x.p0 && Math.abs(x.p - x.p0) >= 1 ? x.p - x.p0 : 0;
    box.append(beerRow(w, { price: [h('b', w.p ? kr(price(w)) + ' kr.' : '–'), casePrice(w) ? h('div.tiny.muted', `v/ ${w.pq} stk. · 1 stk. ${kr(w.p)} kr.`) : null, ch ? h('div.tiny' + (ch < 0 ? '.save' : '.muted'), { title: `Pris da den kom på ønskelisten ${fmtDate(x.d0)}: ${kr(x.p0)} kr.` }, (ch < 0 ? '−' : '+') + kr(Math.abs(Math.round(ch))) + ' kr. siden ' + fmtDate(x.d0)) : x ? h('div.tiny.muted', 'siden ' + fmtDate(x.d0)) : null, newDrop.has(w.id) ? h('span.chip.green', { style: { marginTop: '3px' } }, 'Ny pris') : null] })); });
  setTimeout(() => store.wishSeen(curPrice), 0);
  const gone = S.wish.filter(id => !D.beer[id]).length;
  const share = h('div', { style: { margin: '0 0 12px' } }, shareBtn(() => ({ wish: L.map(w => w.id), title: 'Min ønskeliste fra Ølish' }), 'Del ønskelisten'));
  return h('div', share, box, gone ? h('p.small.muted', `${gone} øl på ønskelisten findes ikke længere i butikkerne.`) : null);
}
function data(redraw) {
  const file = h('input', { type: 'file', accept: 'application/json,.json', hidden: true });
  let mode = 'merge';
  file.onchange = async () => { try { store.importJSON(await file.files[0].text(), mode); toast('Importeret'); redraw(); } catch (e) { alert('Kunne ikke importere: ' + e.message); } };
  const S = store.get();
  return h('div.grid.g2', syncCard(redraw), h('div.card', h('h3', 'Eksportér'), h('p.muted', `Hent alle dine data som en JSON-fil: ${S.cellar.length} flasker, ${S.notes.length} smagsnoter, ${Object.keys(S.ratings).length} vurderinger og ${S.wish.length} på ønskelisten.`),
    h('button.btn.pri', { type: 'button', onclick: store.exportJSON }, h('span', { html: ICONS.download }), 'Download oelish-fil')),
    h('div.card', h('h3', 'Importér'), h('p.muted', 'Indlæs en fil fra en anden browser eller enhed. "Flet" beholder det, du har, og tilføjer det nye.'),
      h('div', { style: { display: 'flex', gap: '8px', flexWrap: 'wrap' } }, h('button.btn', { type: 'button', onclick: () => { mode = 'merge'; file.click(); } }, h('span', { html: ICONS.upload }), 'Flet med fil'), h('button.btn', { type: 'button', onclick: () => { if (confirm('Erstat ALLE dine data med filens indhold?')) { mode = 'replace'; file.click(); } } }, 'Erstat med fil')), file),
    offlineCard(),
    h('div.card', h('h3', 'Hvor ligger mine data?'), h('p.muted', sync.status().on ? 'I din browsers lokale lager (localStorage) på denne enhed og – fordi synkronisering er slået til – også hos Supabase (EU) under en hash af din synkode. Andet sendes ikke til en server.' : 'I din browsers lokale lager (localStorage) på denne enhed. Intet sendes til en server. Rydder du browserens data, forsvinder de – tag derfor en eksport en gang imellem eller slå synkronisering til.')));
}

// Brug uden net: alle ølsider gemmes på enheden (service workeren i sw.js gemmer filerne)
function offlineCard() {
  let st = null; try { st = JSON.parse(localStorage.getItem('oelish.offline') || 'null'); } catch (e) { }
  const cur = st && D.meta && st.build === D.meta.build;
  const msg = h('p.small.muted', st ? (cur ? `Alle ølsider er gemt (${fmtDate(st.date)}).` : `Gemt ${fmtDate(st.date)} – der er kommet nye priser siden; gem igen for at få dem med.`) : 'Sider, du har åbnet, gemmes automatisk. Gem alle ølsider, hvis du vil kunne slå enhver øl op uden dækning (ca. 15 MB på enheden).');
  const bar = h('progress', { max: 1, value: 0, hidden: true, style: { width: '100%' } });
  const sw = 'serviceWorker' in navigator && navigator.serviceWorker.controller;
  const btn = h('button.btn' + (cur ? '' : '.pri'), { type: 'button', onclick: async () => {
    btn.disabled = true; bar.hidden = false;
    const r = await saveAllOffline((d, n, b) => { bar.max = n; bar.value = d; msg.textContent = `Gemmer … ${d} af ${n} filer (${(b / 1048576).toFixed(1).replace('.', ',')} MB)`; });
    msg.textContent = r.fail ? `${r.files - r.fail} af ${r.files} filer gemt – prøv igen med bedre forbindelse.` : `Alle ølsider er gemt (${(r.bytes / 1048576).toFixed(1).replace('.', ',')} MB).`; bar.hidden = true; btn.disabled = false; } }, cur ? 'Gem igen' : 'Gem alle ølsider');
  return h('div.card', h('h3', 'Brug uden net'), msg, bar, h('div', btn), sw ? null : h('p.tiny.muted', { style: { marginTop: '8px' } }, 'Virker på fbmell.github.io/oelish (ikke i alle private vinduer).'));
}

// Synkode mellem enheder (js/sync.js) – vises kun, når js/sync-config.js er udfyldt
function syncCard(redraw) {
  if (!sync.enabled) return null;
  const s = sync.status();
  const when = iso => iso ? new Date(iso).toLocaleString('da-DK', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '';
  const line = h('p.small.muted.sync-status');
  const upd = x => { line.textContent = x.busy ? 'Synkroniserer …' : x.err ? 'Kunne ikke synkronisere: ' + x.err + (x.last ? ` (senest lykkedes ${when(x.last)})` : '') : x.last ? 'Synkroniseret ' + when(x.last) + '.' : ''; line.classList.toggle('bad', !!x.err && !x.busy); };
  const off = sync.onStatus(x => { if (!line.isConnected) return off(); upd(x); });
  const card = h('div.card.sync-card', { style: { gridColumn: '1 / -1' } }, h('h3', 'Synkronisering mellem enheder'));
  if (!s.on) {
    const inp = h('input.input', { type: 'text', placeholder: 'Kode fra din anden enhed', autocomplete: 'off', autocapitalize: 'off', spellcheck: false, style: { flex: '1 1 220px', fontFamily: 'monospace' } });
    const go = async code => { card.querySelectorAll('button').forEach(b => b.disabled = true); await sync.turnOn(code); const x = sync.status(); if (x.err) { sync.turnOff(); alert('Kunne ikke synkronisere: ' + x.err); } else toast(code ? 'Forbundet – dine data er synkroniseret.' : 'Synkronisering er slået til.'); redraw(); };
    card.append(h('p.muted', 'Brug den samme kælder, de samme vurderinger, noter, ønskeliste og likes på telefonen og computeren – uden login. Ølish laver en lang synkode, som du åbner på dine andre enheder. Koden er både navn og nøgle: den, der har den, kan se og ændre dine data, så del den kun med dig selv.'),
      h('div', { style: { display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '14px' } }, h('button.btn.pri', { type: 'button', onclick: () => go() }, 'Slå synkronisering til')),
      h('form', { style: { display: 'flex', gap: '8px', flexWrap: 'wrap' }, onsubmit: e => { e.preventDefault(); if (!sync.validCode(inp.value)) { alert('Koden ser ikke rigtig ud – den har 24 tegn (bogstaver og tal).'); return; } if (confirm('Forbind med koden? Dine data her flettes sammen med dataene fra den anden enhed.')) go(inp.value); } }, inp, h('button.btn', { type: 'submit' }, 'Forbind med kode')), line);
  } else {
    const url = sync.link(s.code);
    const qr = h('div.sync-qr', { style: { width: '168px', maxWidth: '45vw', flex: '0 0 auto' } });
    qrSvg(url).then(svg => { qr.innerHTML = svg; }).catch(() => { qr.remove(); });
    const copy = async (txt, msg) => { try { await navigator.clipboard.writeText(txt); toast(msg); } catch (e) { prompt('Kopiér:', txt); } };
    card.append(h('div', { style: { display: 'flex', gap: '18px', flexWrap: 'wrap', alignItems: 'flex-start' } }, qr,
      h('div', { style: { flex: '1 1 260px', minWidth: 0 } },
        h('p.muted', { style: { marginTop: 0 } }, 'Slået til på denne enhed. Scan QR-koden med telefonen, eller åbn linket på din anden enhed – eller skriv koden under Min kælder → Eksport og import dér.'),
        h('div.small.muted', 'Din synkode'), h('div.sync-code', { style: { fontFamily: 'monospace', fontSize: '1.15em', letterSpacing: '.04em', wordBreak: 'break-all', margin: '2px 0 12px' } }, sync.pretty(s.code)),
        h('div', { style: { display: 'flex', gap: '8px', flexWrap: 'wrap' } },
          h('button.btn', { type: 'button', onclick: () => copy(url, 'Linket er kopieret') }, 'Kopiér link'),
          h('button.btn', { type: 'button', onclick: () => copy(sync.pretty(s.code), 'Koden er kopieret') }, 'Kopiér kode'),
          h('button.btn', { type: 'button', onclick: async () => { await sync.syncNow(); redraw(); } }, 'Synkroniser nu')),
        line,
        h('div', { style: { display: 'flex', gap: '8px', flexWrap: 'wrap', marginTop: '10px' } },
          h('button.btn.sm', { type: 'button', onclick: () => { if (confirm('Slå synkronisering fra på denne enhed? Dine data bliver her, og de andre enheder synkroniserer videre.')) { sync.turnOff(); redraw(); } } }, 'Slå fra på denne enhed'),
          h('button.btn.sm', { type: 'button', onclick: async () => { if (!confirm('Slet dine data hos Supabase og slå synkronisering fra? Dataene på denne enhed bliver liggende, men dine andre enheder kan ikke længere synkronisere med koden.')) return; try { await sync.forget(); toast('Dine data i skyen er slettet.'); } catch (e) { alert('Kunne ikke slette: ' + e.message); } redraw(); } }, 'Slet data i skyen')))));
  }
  upd(s);
  return card;
}
