// Blindsmagning: kryds farve, dufte og struktur af – Ølish foreslår stile og lande.
// Dufte: hvor ofte butikkerne nævner hver duft for øl af en stil og type (data/blind.json, fra assemble) + vidensbasens typiske dufte.
// Struktur (syre, bitterhed, krop, ristet, styrke): stilenes værdier i vidensbasen. Regning: naiv Bayes – for hver stil lægges
// log(P(duft | stil) / P(duft)) sammen for de valgte dufte, plus strukturens afstand og hvor almindelig stilen er. Landene følger af,
// hvor butikkernes øl i de stile er brygget.
import { h, typeDot, toast, kr } from '../ui.js';
import { D, load, beers, beerDetail, beerName } from '../data.js';
import { FAMILIES, canonAroma } from '../lib/aromas.js';
import { fold } from '../lib/norm.js';
import * as store from '../store.js';

const S = { color: '', A: new Set(), acid: 0, bitter: 0, body: 0, roast: 0, alc: 0, q: '' }; // bevares, mens siden er åben
// farven i glasset → de stile, der kan se sådan ud (typen, ristet malt og nogle få undtagelser)
const LYS = new Set(['pilsner', 'tjekkisk-pilsner', 'helles', 'lager', 'cold-ipa', 'koelsch', 'witbier', 'hefeweizen', 'berliner-weisse', 'gose', 'lambic', 'geuze', 'tripel', 'belgisk-blond', 'belgisk-staerk-lys', 'saison', 'golden-ale', 'bruet', 'biere-de-garde']);
const ROED = new Set(['kriek', 'flandersk-roed', 'oud-bruin', 'frugt-sour', 'pastry-sour', 'red-ale', 'wild-ale']);
const KOBBER = new Set(['amber-ale', 'red-ale', 'vienna-lager', 'maerzen', 'bitter', 'bock', 'barley-wine', 'wheat-wine', 'rauchbier', 'juleoel', 'scotch-ale', 'old-ale', 'eisbock', 'biere-de-garde', 'ipa', 'dipa', 'west-coast-ipa', 'brown-ale']);
const COLORS = [['lys', 'Strågul til gylden'], ['uklar', 'Gul og uklar'], ['kobber', 'Kobber til rødbrun'], ['roed', 'Rød eller pink'], ['sort', 'Mørkebrun til sort']];
const COL = { lys: '#e8c15a', uklar: '#efb04c', kobber: '#b5622d', roed: '#c2445c', sort: '#2a1a12' };
export const colorOk = (g, c) => !c || (c === 'sort' ? g.roast >= 3 || ['dubbel', 'quadrupel', 'belgisk-staerk-moerk', 'dunkel', 'doppelbock', 'oud-bruin', 'juleoel'].includes(g.id) : c === 'lys' ? LYS.has(g.id) || g.color === 'l' && g.roast <= 1 : c === 'roed' ? ROED.has(g.id) : c === 'kobber' ? KOBBER.has(g.id) || g.color === 'm' : (g.color === 'i' || g.color === 'w' || g.color === 'u') && g.roast <= 1);
const LVL = { acid: ['Ingen', '', 'Mellem', '', 'Meget'], bitter: ['Lidt', '', 'Mellem', '', 'Meget'], body: ['Let', '', 'Mellem', '', 'Fyldig'], roast: ['Ingen', '', 'Mellem', '', 'Meget'], alc: ['Under 4 %', '', '6–7 %', '', 'Over 10 %'] };
const ALC = [3.5, 5, 6.5, 8.5, 11];

export async function render(el, args, q = {}) {
  el.dataset.title = 'Blindsmagning';
  const B = await load('blind.json', { g: {}, t: {}, gl: {} });
  const nW = Object.values(B.t || {}).reduce((a, e) => a + e.n, 0);
  el.append(h('h1', 'Blindsmagning'),
    h('p.lede', `Kryds af, hvad du ser, dufter og smager – Ølish foreslår de stile, der passer bedst. Forslagene bygger på de dufte, butikkerne selv nævner for ${Math.round(nW).toLocaleString('da-DK')} øl, og på stilenes syre, bitterhed, krop og styrke.`));
  const left = h('div.bl-in'), right = h('aside.bl-out'), bar = h('div.bl-bar', { hidden: true });
  const tool = h('div.bl', left, right), practice = h('div.bl-practice', { hidden: true });
  const tabs = h('div.tabs', h('button.on', { type: 'button', onclick: e => { tab(e, false); } }, 'Ølish gætter'), h('button', { type: 'button', onclick: e => { tab(e, true); } }, 'Øv dig'));
  const tab = (e, pr) => { tabs.querySelectorAll('button').forEach(b => b.classList.toggle('on', b === e.target)); tool.hidden = pr; practice.hidden = !pr; bar.hidden = true; if (pr && !practice.childNodes.length) practiceRound(practice, B); };
  el.append(tabs, tool, practice, bar);
  if (q.tab === 'oev') tab({ target: tabs.querySelectorAll('button')[1] }, true);
  const redraw = () => { drawInputs(); drawResults(); };
  let io = null, resVisible = false; // bjælken nederst (mobil) skjules, når forslagene selv er synlige
  window.addEventListener('hashchange', () => { if (io) io.disconnect(); }, { once: true });
  function drawInputs() {
    const seg = (opts, cur, set) => h('div.seg', opts.map(([v, t]) => h('button' + (cur === v ? '.on' : ''), { type: 'button', onclick: () => { set(cur === v ? '' : v); redraw(); } }, h('i.bl-col', { style: { background: COL[v] } }), ' ', t)));
    const lvl = (k, label) => h('div.bl-row', h('span.bl-lbl', label), h('div.seg.bl-lvl', [1, 2, 3, 4, 5].map(i => h('button' + (S[k] === i ? '.on' : ''), { type: 'button', title: LVL[k][i - 1] || '', onclick: () => { S[k] = S[k] === i ? 0 : i; redraw(); } }, LVL[k][i - 1] || '·'))));
    const q = fold(S.q);
    const search = h('input.input', { type: 'search', placeholder: 'Find en duft, fx "kaffe"', value: S.q, oninput: e => { S.q = e.target.value; const pos = e.target.selectionStart; drawInputs(); const i = left.querySelector('.bl-search input'); if (i) { i.focus(); i.setSelectionRange(pos, pos); } } });
    left.replaceChildren(
      h('div.card', h('h3', '1. Farven i glasset'), h('div.bl-cols', seg(COLORS, S.color, v => { S.color = v; }))),
      h('div.card', h('div.bl-h', h('h3', '2. Duft og smag'), S.A.size ? h('button.btn.sm.ghost', { type: 'button', onclick: () => { S.A.clear(); redraw(); } }, `Ryd (${S.A.size})`) : null),
        h('div.bl-search', search),
        FAMILIES.map(([fam, terms]) => { const T = terms.filter(t => !q || fold(t).includes(q) || fold(fam).includes(q)); if (!T.length) return null;
          return h('div.bl-fam', h('h4', fam), h('div.chips', T.map(t => h('button.chip.tog2' + (S.A.has(t) ? '.on' : ''), { type: 'button', onclick: () => { S.A.has(t) ? S.A.delete(t) : S.A.add(t); redraw(); } }, t)))); })),
      h('div.card', h('h3', '3. Struktur'), h('p.small.muted', { style: { marginTop: 0 } }, 'Spring over, hvad du er i tvivl om.'), lvl('bitter', 'Bitterhed'), lvl('acid', 'Syre'), lvl('body', 'Krop'), lvl('roast', 'Ristet'), lvl('alc', 'Styrke')));
  }
  function drawResults() {
    const R = guess(B, S);
    const empty = !S.color && !S.A.size && !S.acid && !S.bitter && !S.body && !S.roast && !S.alc;
    if (empty) { right.replaceChildren(h('div.card.bl-res', h('h3', 'Forslag'), h('p.muted', 'Vælg farve og kryds nogle dufte af – så kommer forslagene her.'))); bar.hidden = true; return; }
    const pct = x => Math.max(1, Math.round(x * 100)) + ' %';
    const g0 = R.stile[0];
    right.replaceChildren(h('div.card.bl-res#bl-res',
      h('h3', 'Mest sandsynlige stile'),
      R.stile.slice(0, 6).map((x, i) => h('div.bl-item' + (i ? '' : '.top'),
        h('div.bl-top', h('a', { href: '#/stil/' + x.g.id }, typeDot(x.g.color), ' ', x.g.name), h('b.num', pct(x.p))),
        h('div.bl-meter', h('i', { style: { width: Math.max(2, x.p * 100) + '%' } })),
        x.why.length || x.miss.length ? h('div.tiny.muted', x.why.length ? 'Passer: ' + x.why.join(', ') : '', x.why.length && x.miss.length ? ' · ' : '', x.miss.length ? 'typisk også: ' + x.miss.join(', ') : '') : null,
        x.st.length ? h('div.tiny.muted', x.st.join(' · ')) : null)),
      h('h3', { style: { marginTop: '18px' } }, 'Brygges mest i'),
      R.lande.slice(0, 5).map((x, i) => h('div.bl-item' + (i ? '' : '.top'),
        h('div.bl-top', h('a', { href: '#/land/' + x.r.id }, x.r.name), h('b.num', pct(x.p))),
        h('div.bl-meter.reg', h('i', { style: { width: Math.max(2, x.p * 100) + '%' } })),
        x.via.length ? h('div.tiny.muted', 'Især: ' + x.via.join(', ')) : null)),
      h('div.bl-act',
        g0 ? h('a.btn.sm', { href: '#/alle?g=' + g0.g.id }, 'Find øl, der passer') : null,
        h('button.btn.sm', { type: 'button', onclick: () => saveNote(R) }, 'Gem som smagsnote'),
        h('button.btn.sm.ghost', { type: 'button', onclick: () => { Object.assign(S, { color: '', acid: 0, bitter: 0, body: 0, roast: 0, alc: 0, q: '' }); S.A.clear(); redraw(); window.scrollTo(0, 0); } }, 'Start forfra')),
      h('p.tiny.muted', { style: { marginTop: '12px', marginBottom: 0 } }, 'Et bud, ikke en dom: bryggerne leger med grænserne, og butikkernes duftord er ikke en smagning. Jo flere dufte og strukturtræk, jo skarpere forslag.')));
    bar.hidden = !g0 || resVisible;
    if (!io && 'IntersectionObserver' in window) { io = new IntersectionObserver(es => { resVisible = es.some(e => e.isIntersecting); bar.hidden = resVisible || !bar.childNodes.length; }); }
    if (io) { io.disconnect(); io.observe(right); }
    if (g0) bar.replaceChildren(h('button', { type: 'button', onclick: () => document.querySelector('#bl-res').scrollIntoView({ behavior: 'smooth' }) }, h('span', 'Bedste bud: '), h('b', g0.g.name), ' ' + pct(g0.p), h('span.arr', '↓')));
  }
  function saveNote(R) {
    const g0 = R.stile[0];
    store.addNote({ ref: null, look: (COLORS.find(c => c[0] === S.color) || [])[1] || '', nose: [...S.A],
      palate: { acid: S.acid || null, bitter: S.bitter || null, body: S.body || null }, text: 'Blindsmagning – Ølish gættede ' + (g0 ? g0.g.name + ` (${Math.round(g0.p * 100)} %)` : '?') + '.' });
    toast('Gemt under Min kælder → Smagsnoter');
  }
  redraw();
}

// Selve gættet – ren funktion af data og valg (testes i tools/test_blind.mjs). S.type (kun ved øvelser): øltypen er kendt.
export function guess(B, S) {
  const cand = D.stile.filter(g => g.id !== 'alkoholfri' && colorOk(g, S.color) && (!S.type || g.color === S.type));
  const bg = mergeT(B.t, [...new Set(cand.map(g => g.color))]);
  const p0 = a => ((bg.a || {})[a] || 0.3) / Math.max(bg.n || 1, 1);
  const A = [...S.A], prof = g => (B.g || {})[g.id + '|' + g.color] || { n: 0, a: {} };
  const count = g => Object.values((B.gl || {})[g.id + '|' + g.color] || {}).reduce((a, v) => a + v, 0);
  const res = cand.map(g => {
    const P = prof(g), kb = new Set((g.aromas || []).map(canonAroma).filter(Boolean)), n = P.n + 6, why = [];
    let ll = 0;
    for (const a of A) {
      const c = (P.a[a] || 0) + (kb.has(a) ? Math.max(3, P.n * 0.25) : 0), q = p0(a);
      const p = (c + 4 * q) / (n + 4), r = Math.log(Math.min(p, 0.97) / Math.min(q, 0.97));
      ll += r; if (r > 0.5) why.push([a, r]);
    }
    let st = 0; const stTxt = [];
    for (const [k, lbl] of [['acid', 'syre'], ['bitter', 'bitterhed'], ['body', 'krop'], ['roast', 'ristet']]) {
      if (!S[k] || g[k] == null) continue;
      const d = S[k] - g[k]; st -= d * d / 2; stTxt.push(`${lbl} ${g[k]}/5${Math.abs(d) <= 1 ? ' ✓' : ''}`);
    }
    if (S.alc) { const v = S.abv || ALC[S.alc - 1], [lo, hi] = g.abv, d = v < lo ? lo - v : v > hi ? v - hi : 0; st -= d * d / 3; stTxt.push(`styrke ${String(lo).replace('.', ',')}–${String(hi).replace('.', ',')} %${d <= .5 ? ' ✓' : ''}`); }
    const prior = 0.35 * Math.log(count(g) + 3);
    const top = Object.entries(P.a).sort((x, y) => y[1] - x[1]).map(x => x[0]).concat([...kb]).filter((x, i, arr) => arr.indexOf(x) === i && !S.A.has(x)).slice(0, 3);
    return { g, s: ll + st + prior, why: why.sort((x, y) => y[1] - x[1]).slice(0, 5).map(x => x[0]), miss: top, st: stTxt };
  }).sort((a, b) => b.s - a.s);
  // naiv Bayes tæller beslægtede dufte flere gange og bliver for sikker – derfor dæmpes forskellene (temperatur 2,5)
  const m = res.length ? res[0].s : 0; let Z = 0; res.forEach(x => { x.e = Math.exp((x.s - m) / 2.5); Z += x.e; }); res.forEach(x => { x.p = x.e / Z; });
  // lande: hvor butikkernes øl i de mest sandsynlige stile er brygget
  const co = {};
  for (const x of res.slice(0, 12)) { const M = (B.gl || {})[x.g.id + '|' + x.g.color]; if (!M) continue; const tot = Object.values(M).reduce((a, v) => a + v, 0);
    for (const [c, v] of Object.entries(M)) { if (!D.country[c]) continue; const e = co[c] = co[c] || { s: 0, via: new Map() }, w = x.p * v / (tot + 3); e.s += w; e.via.set(x.g.name, (e.via.get(x.g.name) || 0) + w); } }
  const lande = Object.entries(co).map(([c, e]) => ({ r: D.country[c], s: e.s, via: [...e.via].sort((a, b) => b[1] - a[1]).slice(0, 3).map(x => x[0]) })).sort((a, b) => b.s - a.s);
  const LZ = lande.reduce((a, x) => a + x.s, 0) || 1; lande.forEach(x => { x.p = x.s / LZ; });
  return { stile: res, lande };
}
function mergeT(T, keys) { const out = { n: 0, a: {} }; for (const k of keys) { const e = (T || {})[k]; if (!e) continue; out.n += e.n; for (const [a, v] of Object.entries(e.a)) out.a[a] = (out.a[a] || 0) + v; } return out; }

// Hvorfor Ølish selv ville have gættet sådan: de dufte og strukturtræk, der trak mod stilen – og hvor det rigtige svar lå
const list = a => a.length > 1 ? a.slice(0, -1).join(', ') + ' og ' + a[a.length - 1] : a[0] || '';
const pc = x => Math.max(1, Math.round(x * 100)) + ' %';
function explain(R, gTrue) {
  const g0 = R.stile[0]; if (!g0) return null;
  const P = [], stOk = g0.st.filter(t => t.endsWith('✓')).map(t => t.split(' ')[0]), parts = [];
  if (g0.why.length) parts.push(`${list(g0.why.slice(0, 3))} nævnes tit for ${g0.g.name}`);
  if (stOk.length) parts.push(`${list(stOk)} passer med stilen`);
  P.push(`Ølish selv ville have gættet ${g0.g.name} (${pc(g0.p)})` + (parts.length ? ', fordi ' + list(parts) + '.' : ' – ingen af duftene pegede klart et sted hen, så det blev mest, hvor almindelig stilen er.'));
  if (g0.g.id === gTrue.id) P.push('Det var også det rigtige svar.');
  else {
    const i = R.stile.findIndex(x => x.g.id === gTrue.id), t = R.stile[i];
    if (t) P.push(`${gTrue.name} lå nr. ${i + 1} (${pc(t.p)})` + (t.miss.length ? ` – den dufter typisk af ${list(t.miss)}, som butikken ikke nævner` : '') + '.');
  }
  return h('div.small.muted.bl-why', P.map(t => h('p', { style: { margin: '6px 0 0' } }, t)));
}

// Øv dig: en tilfældig øl fra butikkerne med butikkens egne dufte (kendt stil og bryggeri) – gæt stil og bryggeri blandt fire.
// Forkerte svar er de stile, som gættet selv finder mest sandsynlige, så de ligner – og bryggerier, der også laver stilen.
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const PF = { c: '', last: null }; // filter (typer) og sidste stil, så den samme ikke kommer to gange i træk
const TF = [['', 'Alle'], ['i', 'IPA og pale ale'], ['sm', 'Mørkt'], ['bw', 'Belgisk og hvede'], ['u', 'Syrligt'], ['lk', 'Lager og stærkt']];
async function practiceRound(box, B) {
  await beers();
  const ids = (B.ex || []).filter(id => D.beer[id] && (!PF.c || PF.c.includes(D.beer[id].c))); if (!ids.length) { box.replaceChildren(h('p.muted', 'Ingen øvelser endnu.')); return; }
  const st = store.get(); st.quiz.blind = st.quiz.blind || { n: 0, g: 0, r: 0 };
  // Først en stil, så en øl: butikkerne har mest IPA og imperial stout, så stilene trækkes med vægt √antal (mindst tre øl)
  const byG = {}; for (const id of ids) (byG[D.beer[id].g[0]] = byG[D.beer[id].g[0]] || []).push(id);
  const gs = Object.entries(byG).filter(([, L]) => L.length >= 3); const tot = gs.reduce((a, [, L]) => a + Math.sqrt(L.length), 0);
  const pickId = () => { let x = Math.random() * tot; for (const [g, L] of gs) { x -= Math.sqrt(L.length); if (x <= 0 && g !== PF.last) return L[Math.floor(Math.random() * L.length)]; } return ids[Math.floor(Math.random() * ids.length)]; };
  let w = null, d = null;
  for (let k = 0; k < 6 && !(d && d.taste); k++) { w = D.beer[gs.length ? pickId() : ids[Math.floor(Math.random() * ids.length)]]; d = await beerDetail(w.id); }
  PF.last = w && w.g[0];
  if (!d || !d.taste) { box.replaceChildren(h('p.muted', 'Kunne ikke hente en øl – prøv igen.')); return; }
  const gTrue = D.stil[w.g[0]], A = [...new Set(d.taste.map(canonAroma).filter(Boolean))];
  const S = { color: '', type: '', A: new Set(A), acid: 0, bitter: 0, body: 0, roast: 0, alc: w.ab ? 1 : 0, abv: w.ab };
  const R = guess(B, S), pr = {}; D.beers.forEach(x => { if (x.pr && x.pr !== w.pr && x.g[0] === w.g[0]) pr[x.pr] = (pr[x.pr] || 0) + 1; });
  const gOpts = shuffle([gTrue, ...R.stile.map(x => x.g).filter(g => g.id !== gTrue.id).slice(0, 3)]);
  let near = Object.entries(pr).sort((a, b) => b[1] - a[1]).slice(0, 14).map(x => x[0]); if (near.length < 3) near = near.concat(Object.keys(D.beers.reduce((m, x) => { if (x.pr && x.pr !== w.pr) m[x.pr] = 1; return m; }, {})).slice(0, 20));
  const rOpts = shuffle([w.pr, ...shuffle([...new Set(near)]).slice(0, 3)]);
  let gAns = null, rAns = null;
  const draw = () => {
    const opt = (list, ans, right, set, name) => h('div.bl-opts', list.map(x => h('button.btn' + (ans ? (x === right ? '.ok' : x === ans ? '.no' : '') : ''), { type: 'button', disabled: !!ans, onclick: () => { set(x); draw(); } }, name(x))));
    const done = gAns && rAns;
    const chips = h('div.chips.bl-pf', TF.map(([c, t]) => h('button.chip.tog2' + (PF.c === c ? '.on' : ''), { type: 'button', onclick: () => { PF.c = c; practiceRound(box, B); } }, t)));
    box.replaceChildren(chips, h('div.card.bl-quiz',
      h('div.bl-h', h('h3', 'Hvilken øl er det?'), h('span.small.muted', `${st.quiz.blind.n} øl · ${st.quiz.blind.g} stile og ${st.quiz.blind.r} bryggerier rigtige`)),
      h('div.chips', w.ab ? h('span.chip', String(w.ab).replace('.', ',') + ' %') : null, w.co ? h('span.chip', (D.country[w.co] || {}).name || w.co) : null, w.y ? h('span.chip', 'Årgang ' + w.y) : null, w.hu.map(x => D.hop[x] ? h('span.chip', 'Humle: ' + D.hop[x].name) : null)),
      h('p.small.muted', { style: { margin: '12px 0 6px' } }, 'Butikkens duftord:'),
      h('div.chips', d.taste.slice(0, 10).map(t => h('span.chip.gold', t.toLowerCase()))),
      h('h4', { style: { marginTop: '16px' } }, '1. Hvilken stil?'),
      opt(gOpts, gAns, gTrue, x => { gAns = x; }, x => x.name),
      gAns ? [h('h4', { style: { marginTop: '14px' } }, '2. Hvilket bryggeri?'), opt(rOpts, rAns, w.pr, x => { rAns = x; st.quiz.blind.n++; if (gAns === gTrue) st.quiz.blind.g++; if (x === w.pr) st.quiz.blind.r++; store.save(); }, x => x)] : null,
      done ? h('div.bl-reveal', h('div', h('b', gAns === gTrue && rAns === w.pr ? 'Helt rigtigt! ' : gAns === gTrue || rAns === w.pr ? 'Halvt rigtigt. ' : 'Ikke denne gang. '), 'Det var ', h('a', { href: '#/oel/' + w.id }, beerName(w)), ` – ${kr(w.p)} kr.`),
        explain(R, gTrue),
        h('div.bl-act', h('button.btn.pri.sm', { type: 'button', onclick: () => practiceRound(box, B) }, 'Næste øl'), h('a.btn.sm', { href: '#/stil/' + gTrue.id }, 'Om ' + gTrue.name))) : null));
  };
  draw();
}
