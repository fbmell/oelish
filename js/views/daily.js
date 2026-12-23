// Dagens blindgæt (#/dagens): én øl om dagen – den samme for alle. Gæt stilen på seks forsøg; for hvert forkert gæt kommer et nyt
// spor (flere dufte, struktur, land, pris og humle). Bagefter et bonusgæt på bryggeriet (tre forsøg). Resultatet kan deles som
// emoji-felter. Øllen trækkes fra blindsmagningens øvelser (data/blind.json: kendt stil, land og bryggeri og butikkens egne dufte).
import { h, kr, typeDot, toast, TYPES, structBars } from '../ui.js';
import { D, load, beers, allBeers, beerDetail, beerName } from '../data.js';
import { fold } from '../lib/norm.js';
import { price } from '../lib/price.js';

const START = '2026-12-23'; // nr. 1
const KEY = 'oelish.daily';
const G_TRIES = 6, R_TRIES = 3;
const localDay = (d = new Date()) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const dayOf = n => { const d = new Date(START + 'T12:00:00'); d.setDate(d.getDate() + n - 1); return localDay(d); };
const dayNo = day => Math.round((new Date(day + 'T12:00:00') - new Date(START + 'T12:00:00')) / 864e5) + 1;
const rng = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const loadS = () => { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) { return {}; } };
const saveS = s => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { } };

// Dagens øl: stilene (mindst 6 øvelser) i en blandet rækkefølge pr. runde, så den samme stil ikke kommer igen, før alle har været der
export async function pickToday(day) {
  await beers();
  const B = await load('blind.json', { ex: [] });
  // kun bryggerier med mindst fire øl i butikkerne, så bonusgættet er til at klare
  const np = {}; D.beers.forEach(w => { if (w.pr) np[w.pr] = (np[w.pr] || 0) + 1; });
  const ids = (B.ex || []).filter(id => { const w = D.beer[id]; return w && w.g[0] && D.stil[w.g[0]] && np[w.pr] >= 4 && D.country[w.co]; }).sort();
  const by = {}; for (const id of ids) (by[D.beer[id].g[0]] = by[D.beer[id].g[0]] || []).push(id);
  const gs = Object.keys(by).filter(g => by[g].length >= 6).sort();
  if (!gs.length) return null;
  const n = Math.max(1, dayNo(day)), cyc = Math.floor((n - 1) / gs.length), r = rng(9173 + cyc * 7919);
  const perm = gs.slice(); for (let i = perm.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [perm[i], perm[j]] = [perm[j], perm[i]]; }
  const L = by[perm[(n - 1) % gs.length]], r2 = rng(n * 2654435761);
  const start = Math.floor(r2() * L.length);
  for (let k = 0; k < Math.min(L.length, 8); k++) { const id = L[(start + k) % L.length]; const d = await beerDetail(id); if (d && d.taste && d.taste.length >= 4) return { id, d }; }
  return null;
}

export async function render(el, args, q = {}) {
  el.dataset.title = 'Dagens blindgæt';
  const today = localDay(), nToday = Math.max(1, dayNo(today));
  const n = Math.min(nToday, Math.max(1, parseInt(q.nr, 10) || nToday)), day = dayOf(n), isToday = n === nToday;
  const all = loadS(); all.days = all.days || {};
  let st = all.days[day];
  let pick;
  await beers();
  if (st && st.id && !D.beer[st.id]) await allBeers();
  if (st && st.id && D.beer[st.id]) { const d = await beerDetail(st.id); pick = d ? { id: st.id, d } : null; }
  if (!pick) pick = await pickToday(day);
  if (!pick) { el.append(h('h1', 'Dagens blindgæt'), h('p.muted', 'Der er ingen øl klar i dag – prøv igen senere.')); return; }
  if (!st || st.id !== pick.id) st = all.days[day] = { id: pick.id, g: [], r: [] };
  const w = D.beer[pick.id], d = pick.d, gT = D.stil[w.g[0]], rT = w.pr, coT = D.country[w.co];
  const prCo = {}; D.beers.forEach(x => { if (x.pr) prCo[x.pr] = prCo[x.pr] || x.co; }); prCo[rT] = w.co;
  el.append(h('div.daily-h', h('h1', { style: { marginBottom: '4px' } }, isToday ? 'Dagens blindgæt' : 'Blindgæt fra en tidligere dag'), h('div.muted', `#${n} · ${new Date(day + 'T12:00').toLocaleDateString('da-DK', { weekday: 'long', day: 'numeric', month: 'long' })}`)),
    dayNav(n, nToday, all) || '',
    h('p.lede', 'Én øl om dagen – den samme for alle. Gæt stilen ud fra butikkens egne duftord. Hvert forkert gæt giver et nyt spor.'));
  const box = h('div'); el.append(box);

  const gDone = () => st.g.includes(gT.id) || st.g.length >= G_TRIES;
  const rDone = () => st.r.includes(rT) || st.r.length >= R_TRIES || (st.r.length && st.rSkip);
  const save = () => { all.days[day] = st; if (gDone() && rDone() && !st.fin) { st.fin = 1; if (isToday) stats(all, day, st, gT, rT); else st.late = 1; } saveS(all); };
  const gMark = id => id === gT.id ? '🟩' : (gT.similar || []).slice(0, 6).some(([s]) => s === id) || (D.stil[id] && (gT.children || []).includes(id)) ? '🟨' : D.stil[id] && D.stil[id].color !== gT.color ? '⬛' : '🟥';
  const rMark = n => n === rT ? '🟩' : prCo[n] && prCo[n] === w.co ? '🟨' : '🟥';

  function clues(k) { // k = antal forkerte gæt indtil nu
    const A = d.taste.map(t => t.toLowerCase());
    const out = [h('div.daily-clue', h('span.dc-l', 'Styrke'), h('b', w.ab ? String(w.ab).replace('.', ',') + ' %' : 'ikke oplyst')), h('div.daily-clue', h('span.dc-l', 'Duft og smag'), h('div.chips', A.slice(0, k >= 1 ? 8 : 3).map(t => h('span.chip.gold', t))))];
    if (k >= 2) out.push(h('div.daily-clue', h('span.dc-l', 'Struktur'), h('div', structBars(gT), h('div.tiny.muted', { style: { marginTop: '4px' } }, 'Stilens typiske profil.'))));
    if (k >= 3) out.push(h('div.daily-clue', h('span.dc-l', 'Land'), h('b', coT ? coT.name : '?')));
    if (k >= 4) out.push(h('div.daily-clue', h('span.dc-l', 'Type og pris'), h('b', typeDot(w.c), ' ' + TYPES[w.c] + ' · ' + kr(price(w)) + ' kr.' + (w.z ? ' for ' + String(w.z).replace('.', ',') + ' cl' : ''))), w.hu.length ? h('div.daily-clue', h('span.dc-l', 'Humle'), h('b', w.hu.map(x => (D.hop[x] || {}).name).filter(Boolean).join(', '))) : '');
    if (k >= 5) out.push(h('div.daily-clue', h('span.dc-l', 'Bryggeri'), h('b', rT))); // først når bryggeriet er gættet
    return out;
  }
  // input med forslag (stile eller bryggerier)
  function guessInput(kind, onPick) {
    const opts = kind === 'g' ? D.stile.map(g => ({ id: g.id, label: g.name, k: fold([g.name, ...(g.syn || [])].join(' ')) }))
      : Object.keys(prCo).map(n => ({ id: n, label: n + ((D.country[prCo[n]] || {}).name ? ' (' + D.country[prCo[n]].name + ')' : ''), k: fold(n) }));
    const used = new Set(kind === 'g' ? st.g : st.r);
    const inp = h('input.input', { type: 'search', autocomplete: 'off', placeholder: kind === 'g' ? 'Skriv en stil – fx "tripel"' : 'Skriv et bryggeri – fx "Mikkeller"', 'aria-label': kind === 'g' ? 'Gæt stilen' : 'Gæt bryggeriet' });
    const list = h('div.daily-sug', { hidden: true });
    let hits = [], sel = 0;
    const run = () => { const q = fold(inp.value.trim()); list.replaceChildren(); hits = []; sel = 0; if (q.length < 2) { list.hidden = true; return; }
      hits = opts.filter(o => !used.has(o.id) && q.split(/\s+/).every(x => o.k.includes(x))).sort((a, b) => (fold(a.label).startsWith(q) ? 0 : 1) - (fold(b.label).startsWith(q) ? 0 : 1) || a.label.length - b.label.length).slice(0, 7);
      hits.forEach((o, i) => list.append(h('button' + (i === 0 ? '.sel' : ''), { type: 'button', onclick: () => onPick(o.id) }, o.label))); list.hidden = !hits.length; };
    inp.addEventListener('input', run);
    inp.addEventListener('keydown', e => { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); sel = Math.max(0, Math.min(hits.length - 1, sel + (e.key === 'ArrowDown' ? 1 : -1))); [...list.children].forEach((b, i) => b.classList.toggle('sel', i === sel)); } if (e.key === 'Enter' && hits[sel]) onPick(hits[sel].id); });
    setTimeout(() => inp.focus({ preventScroll: true }), 50);
    return h('div.daily-in', inp, list);
  }
  function draw() {
    const wrongG = st.g.filter(x => x !== gT.id).length;
    const k = gDone() && rDone() ? 5 : Math.min(wrongG, 4);
    const parts = [h('div.card.daily-card', clues(k),
      h('div.daily-tries', st.g.map(id => h('div.daily-try', h('span', gMark(id)), h('span', (D.stil[id] || {}).name || id), h('span.tiny.muted', { '🟩': 'rigtigt', '🟨': 'tæt på – ligner', '⬛': 'helt anden type', '🟥': 'nej' }[gMark(id)]))),
        Array.from({ length: Math.max(0, G_TRIES - st.g.length) }, () => h('div.daily-try.empty'))))];
    if (!gDone()) parts.push(h('div.section', { style: { marginTop: '14px' } }, h('h3', `Hvilken stil? (forsøg ${st.g.length + 1} af ${G_TRIES})`), guessInput('g', id => { st.g.push(id); save(); draw(); })));
    else {
      const ok = st.g.includes(gT.id);
      parts.push(h('div.card.daily-res' + (ok ? '.ok' : ''), h('h3', { style: { margin: 0 } }, ok ? `Rigtigt – ${gT.name}!` : `Stilen var ${gT.name}`), h('p.small', { style: { margin: '4px 0 0' } }, gT.text)));
      if (!rDone()) parts.push(h('div.section', { style: { marginTop: '14px' } }, h('h3', `Bonus: hvilket bryggeri? (forsøg ${st.r.length + 1} af ${R_TRIES})`), h('p.small.muted', { style: { marginTop: 0 } }, wrongG < 3 ? 'Landet er ikke afsløret – 🟨 betyder rigtigt land.' : 'Landet står ovenfor.'),
        guessInput('r', id => { st.r.push(id); save(); draw(); }), h('button.btn.sm.ghost', { type: 'button', style: { marginTop: '8px' }, onclick: () => { st.rSkip = 1; st.r.push('_'); save(); draw(); } }, 'Spring over')));
      if (st.r.length) parts.push(h('div.daily-tries', st.r.filter(x => x !== '_').map(id => h('div.daily-try', h('span', rMark(id)), h('span', id), h('span.tiny.muted', { '🟩': 'rigtigt', '🟨': 'rigtigt land', '🟥': 'nej' }[rMark(id)])))));
      if (rDone()) parts.push(finish());
    }
    box.replaceChildren(...parts);
  }
  function finish() {
    const grid = st.g.map(gMark).join('') + (st.g.includes(gT.id) ? '' : ' ✗');
    const rg = st.r.filter(x => x !== '_').map(rMark).join('');
    const S = all.stats || {};
    const text = `Ølish · Dagens blindgæt #${n}\n🍺 ${st.g.includes(gT.id) ? st.g.length : 'X'}/${G_TRIES} ${grid}\n🏭 ${st.r.includes(rT) ? st.r.length + '/' + R_TRIES : 'X/' + R_TRIES} ${rg}\nhttps://fbmell.github.io/oelish/#/dagens${isToday ? '' : '?nr=' + n}`;
    const share = async () => { try { if (navigator.share && matchMedia('(pointer: coarse)').matches) { await navigator.share({ text }); return; } } catch (e) { if (e.name === 'AbortError') return; } try { await navigator.clipboard.writeText(text); toast('Resultatet er kopieret – sæt det ind, hvor du vil', 3000); } catch (e) { prompt('Kopiér:', text); } };
    return h('div.card.daily-fin', h('h3', { style: { marginTop: 0 } }, 'Dagens øl'), h('p', h('a', { href: '#/oel/' + w.id }, h('b', beerName(w))), ` – ${gT.name}, ${coT ? coT.name : ''} · ${kr(price(w))} kr.`),
      h('pre.daily-share', text), h('div', { style: { display: 'flex', gap: '8px', flexWrap: 'wrap' } }, h('button.btn.pri', { type: 'button', onclick: share }, 'Del resultatet'), h('a.btn', { href: '#/oel/' + w.id }, 'Se øllen'), h('a.btn', { href: '#/blind' }, 'Øv dig mere')),
      h('div.daily-stats', [['Spillet', S.played || 0], ['Stilen rigtig', (S.played ? Math.round((S.won || 0) / S.played * 100) : 0) + ' %'], ['Stime', S.streak || 0], ['Bedste stime', S.best || 0]].map(([l, v]) => h('div', h('b', v), h('span.tiny.muted', l)))),
      h('p.small.muted', { style: { marginBottom: 0 } }, isToday ? 'En ny øl i morgen.' : 'Tidligere dage tæller ikke med i statistikken og stimen.', !isToday ? [' ', h('a', { href: '#/dagens' }, 'Til dagens gæt →')] : null));
  }
  draw();
}
// bladre mellem dagene: forrige/næste og en række med alle tidligere dage (✓ rigtigt, ✗ forkert, · ikke spillet)
function dayNav(n, nToday, all) {
  if (nToday < 2) return null;
  const mark = k => { const d = (all.days || {})[dayOf(k)]; return !d || !d.g || !d.g.length ? '·' : !d.fin ? '…' : d.g.includes((D.beer[d.id] && D.beer[d.id].g[0]) || '') ? '✓' : '✗'; };
  const href = k => k === nToday ? '#/dagens' : '#/dagens?nr=' + k;
  const days = []; for (let k = nToday; k >= Math.max(1, nToday - 29); k--) days.push(h('a.chip' + (k === n ? '.on' : ''), { href: href(k), title: new Date(dayOf(k) + 'T12:00').toLocaleDateString('da-DK', { day: 'numeric', month: 'long' }) }, `#${k} ${mark(k)}`));
  return h('div.daily-nav', { style: { display: 'flex', gap: '6px', alignItems: 'center', flexWrap: 'wrap', margin: '8px 0' } },
    n > 1 ? h('a.btn.sm.ghost', { href: href(n - 1) }, '← Forrige') : null, n < nToday ? h('a.btn.sm.ghost', { href: href(n + 1) }, 'Næste →') : null,
    h('details.small', { style: { flexBasis: '100%' } }, h('summary.muted', 'Tidligere dage'), h('div', { style: { display: 'flex', gap: '6px', flexWrap: 'wrap', marginTop: '6px' } }, days)));
}
function stats(all, day, st, gT) {
  const S = all.stats = all.stats || { played: 0, won: 0, streak: 0, best: 0, last: null, dist: {} };
  S.played++; const won = st.g.includes(gT.id); if (won) { S.won++; S.dist[st.g.length] = (S.dist[st.g.length] || 0) + 1; }
  const y = localDay(new Date(new Date(day + 'T12:00').getTime() - 864e5));
  S.streak = won ? (S.last === y ? S.streak + 1 : 1) : 0; if (won) S.last = day; S.best = Math.max(S.best, S.streak);
}
// Til forsiden: er dagens spillet?
export function playedToday() { const s = loadS(); const d = (s.days || {})[localDay()]; return d && d.fin ? d : null; }
