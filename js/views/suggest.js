import { h, typeDot, TYPES, empty } from '../ui.js';
import { pricey } from '../lib/price.js';
import { D, beers } from '../data.js';
import { stilCard, beerRow } from '../comp.js';
import * as store from '../store.js';
import { seeds, profile, similarTo } from '../lib/taste.js';
import { kr } from '../ui.js';
import { tracks } from '../lib/palate.js';
// "Det kan jeg lide" → forslag. Signaler: tommel op/ned på stile/regioner + vurderinger (≥4 stjerner) af øl.
export async function render(el) {
  el.dataset.title = 'Forslag';
  const ws = await beers();
  el.append(h('h1', 'Det kan jeg lide'), h('p.lede', 'Markér stile, du kan lide (eller ikke kan lide). Ølish bruger også dine stjernevurderinger. Så foreslår den stile, egne og øl, du bør smage – og forklarer hvorfor.'));
  // Smagsprofil ud fra de øl, brugeren har valgt (ønskeliste, kælder, 4–5 stjerner)
  if (ws.length) el.append(trackSection(ws));
  if (ws.length) el.append(tasteSection(ws));
  const picker = h('div.card'); const out = h('div');
  const cnt = {}; ws.forEach(w => w.g.forEach(g => { cnt[g] = (cnt[g] || 0) + 1; }));
  const ui = { q: '', open: false };
  el.append(picker, out);
  const draw = () => {
    const S = store.get();
    // Vælger: de mest udbredte lyse og mørke stile først (de fleste kender dem), resten under "Alle stile" med søgning
    const chip = g => { const v = store.likeOf('stile', g.id);
      return h('button.chip.likechip' + (v === 1 ? '.yes' : v === -1 ? '.no' : ''), { type: 'button', title: 'Tryk: kan lide · igen: ikke min stil · igen: neutral', 'aria-pressed': v === 1 ? 'true' : 'false',
        onclick: () => { store.like('stile', g.id, v === 1 ? -1 : v === -1 ? 0 : 1); draw(); } }, v === 1 ? '👍 ' : v === -1 ? '👎 ' : typeDot(g.color), g.name); };
    const top = c => D.stile.filter(g => c.includes(g.color)).sort((a, b) => (cnt[b.id] || 0) - (cnt[a.id] || 0)).slice(0, 12);
    const yes = D.stile.filter(g => store.likeOf('stile', g.id) === 1), no = D.stile.filter(g => store.likeOf('stile', g.id) === -1);
    const q = h('input.input', { type: 'search', placeholder: 'Søg stil …', value: ui.q, 'aria-label': 'Søg stil', oninput: e => { ui.q = e.target.value; allBox.replaceChildren(...allChips()); } });
    const allChips = () => { const t = ui.q.trim().toLowerCase(); return [...D.stile].filter(g => !t || (g.name + ' ' + (g.syn || []).join(' ')).toLowerCase().includes(t)).sort((a, b) => a.name.localeCompare(b.name, 'da')).map(chip); };
    const allBox = h('div.chips', allChips());
    const all = h('details.allg', { open: ui.open, ontoggle: e => { ui.open = e.target.open; } }, h('summary', `Alle ${D.stile.length} stile`), h('div', { style: { margin: '10px 0' } }, q), allBox);
    picker.replaceChildren(...[h('h3', 'Hvilke stile kan du lide?'), h('p.small.muted', { style: { marginTop: 0 } }, 'Tryk én gang = kan lide 👍, to gange = ikke min stil 👎, tre gange = neutral.'),
      yes.length || no.length ? h('div.small.likesum', yes.length ? [h('b', 'Kan lide: '), yes.map(g => g.name).join(', ')] : null, yes.length && no.length ? ' · ' : null, no.length ? [h('b', 'Ikke min stil: '), no.map(g => g.name).join(', ')] : null) : null,
      h('div.likegrid', h('div', h('div.lbl', 'Lyse, humlede og syrlige'), h('div.chips', top('ilwu').map(chip))), h('div', h('div.lbl', 'Mørke, belgiske og stærke'), h('div.chips', top('smbk').map(chip)))),
      all].filter(x => x != null && x !== false));
    // Vægte
    const wG = {}; const why = {};
    for (const [g, v] of Object.entries(S.likes.stile || {})) { wG[g] = (wG[g] || 0) + v * 2; }
    for (const [ref, r] of Object.entries(S.ratings)) { const w = D.beer[ref]; if (!w || !r.stars) continue; const v = r.stars >= 4 ? 1 : r.stars <= 2 ? -1 : 0; w.g.forEach(g => { wG[g] = (wG[g] || 0) + v; if (v > 0) (why[g] = why[g] || []).push(`du gav ${w.n} ${r.stars} stjerner`); }); }
    const liked = Object.entries(wG).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]).map(([g]) => g).filter(g => D.stil[g]);
    const disliked = new Set(Object.entries(wG).filter(([, v]) => v < 0).map(([g]) => g));
    if (!liked.length) { out.replaceChildren(h('div.section', empty('Fortæl Ølish, hvad du kan lide', 'Vælg et par stile ovenfor – eller giv stjerner til øl, du har smagt.'))); return; }
    // Stile at prøve: ligner de likede, ikke allerede likede/dislikede
    const cand = {};
    liked.forEach(g => D.stil[g].similar.forEach(([s, sim]) => { if (liked.includes(s) || disliked.has(s)) return; cand[s] = cand[s] || { s: 0, from: [] }; cand[s].s += sim * (wG[g] || 1); cand[s].from.push(D.stil[g].name); }));
    // slægtninge
    liked.forEach(g => { const G = D.stil[g]; [...(G.children || []), ...(G.parents || []).map(p => p.id).filter(Boolean)].forEach(s => { if (liked.includes(s) || disliked.has(s)) return; cand[s] = cand[s] || { s: 0, from: [] }; cand[s].s += .3; cand[s].from.push(D.stil[g].name + ' (slægt)'); }); });
    const tryG = Object.entries(cand).sort((a, b) => b[1].s - a[1].s).slice(0, 6);
    // Egne med likede stile
    const regs = D.regions.map(r => ({ r, s: r.stile.reduce((a, g, i) => a + (liked.includes(g) ? 1 / (i + 1) : 0), 0) })).filter(x => x.s > 0).sort((a, b) => b.s - a.s).slice(0, 8);
    // Øl: på lager, med en likede/foreslået stil, gerne med score/tilbud
    const gw = Object.fromEntries([...liked.map(g => [g, 2]), ...tryG.map(([g]) => [g, 1.4])]);
    const vw = ws.filter(w => w.s & 1 && !pricey(w) && w.g.some(g => gw[g]) && !w.g.some(g => disliked.has(g)) && !S.ratings[w.id])
      .map(w => ({ w, s: Math.max(...w.g.map(g => gw[g] || 0)) + (w.mp != null ? Math.max(-1, Math.min(1, w.mp / 30)) : 0) + (w.md || 0) * .3 + (w.dl ? w.dl / 15 : 0) + Math.min(1, w.ps / 4) - Math.max(0, Math.log10(((w.pm || w.p) / ((w.z || 33) / 33)) / 60)) })).sort((a, b) => b.s - a.s).slice(0, 15);
    out.replaceChildren(...[
      h('div.section', h('h2', 'Stile du bør smage'), h('div.grid.gauto.hscroll', tryG.map(([g, c]) => stilCard(D.stil[g], h('div.small', { style: { marginTop: '10px', color: 'var(--beer)' } }, 'Fordi du kan lide ' + [...new Set(c.from.map(x => x.replace(' (slægt)', '')))].slice(0, 3).join(', ')))))),
      h('div.section', h('h2', 'Egne at udforske'), h('div.chips', regs.map(({ r }) => h('a.chip.beer', { href: '#/region/' + r.id }, r.name + ' · ' + ((D.country[r.co] || {}).name || ''))))),
      ws.length ? h('div.section', h('h2', 'Øl at prøve'), vw.length ? h('div.card', { style: { padding: 0, overflow: 'hidden' } }, vw.map(({ w }) => beerRow(w))) : h('p.muted', 'Ingen øl på lager med de stile lige nu.')) : null].filter(x => x != null && x !== false));
  };
  draw();
}

// Næste flaske i tre spor (fase 2 af "Jeg drikker den nu"): ud fra favoritterne (4–5 stjerner) – samme stil, beslægtet og uden for boblen
const TRACKS = [['safe', 'Sikkert valg', 'Mere af det, du allerede kan lide'], ['step', 'Et skridt videre', 'Beslægtet med dine favoritter, men nyt'], ['out', 'Uden for boblen', 'Test, hvad det egentlig er, du falder for']];
function trackSection(ws) {
  const S = store.get(), sd = seeds(S, D.beer), R = tracks(S, D, sd.length ? similarTo(sd, ws, 30) : []);
  const nm = x => x.w.free ? x.w.n : shortName(x.w);
  if (!R.fav) return h('div.card.note', { style: { marginBottom: '18px' } }, h('b', 'Næste flaske – i tre spor'),
    h('p.small', { style: { margin: '4px 0 0' } }, R.n ? 'Giv 4 eller 5 stjerner til en øl, du virkelig kunne lide, så foreslår Ølish den næste: et sikkert valg, et skridt videre og en øl uden for boblen.' : 'Tryk "Jeg drikker den nu" på en øls side, næste gang du åbner en flaske. Så foreslår Ølish den næste: et sikkert valg, et skridt videre og en øl uden for boblen.'));
  const cols = TRACKS.filter(([k]) => R.T[k].length);
  if (!cols.length) return h('div');
  return h('div.section.tracks', { style: { marginTop: 0 } }, h('h2', 'Næste flaske – i tre spor'),
    h('p.small.muted', `Ud fra ${R.fav === 1 ? 'den øl' : `de ${R.fav} øl`}, du har givet 4–5 stjerner. Kun øl på lager i dit prisleje; medaljer, tilbud og gode køb vægter.`),
    h('div.tracks-list', cols.map(([k, t, sub]) => h('div.card.track.' + k, h('div.track-h', h('b', t), h('span.small.muted', sub)),
      R.T[k].map(x => h('div.track-i', beerRow(x.w, { note: 'Fordi du kunne lide ' + nm(x.from) }), h('div.small.muted', x.why)))))));
}
const shortName = w => (w.n.length > 34 ? w.n.slice(0, 32) + '…' : w.n) + (w.y ? ' ' + w.y : '');
export function tasteSection(ws, n = 12) {
  const S = store.get(); const sd = seeds(S, D.beer);
  if (!sd.length) return h('div.card.note', { style: { marginBottom: '18px' } }, h('b', 'Din smagsprofil'), h('p.small', { style: { margin: '4px 0 0' } }, 'Tryk på hjertet ♡ ved øl, du kunne tænke dig, læg flasker i din kælder eller giv stjerner – så finder Ølish øl, der ligner dem.'));
  const P = profile(sd, D), L = similarTo(sd, ws, n);
  const names = (arr, M, k = 3) => arr.slice(0, k).map(x => (M[x] || {}).name || x).join(', ');
  const tt = P.types.slice(0, 2).map(t => TYPES[t].toLowerCase()).join(' og ');
  return h('div.section', { style: { marginTop: 0 } },
    h('div.card.taste-prof', h('h2', { style: { margin: '0 0 6px' } }, 'Din smagsprofil'),
      h('p', { style: { margin: 0 } }, `Ud fra ${P.n} øl, du har valgt, drikker du mest ${tt}`, P.stile.length ? [' – især ', h('b', names(P.stile, D.stil))] : null, P.regions.length ? [' fra ', h('b', names(P.regions, D.region))] : null,
        P.lo ? `, typisk ${P.lo === P.hi ? 'omkring ' + kr(Math.round(P.lo)) : kr(Math.round(P.lo)) + '–' + kr(Math.round(P.hi))} kr. pr. stk.` : '', '.'),
      h('p.tiny.muted', { style: { margin: '6px 0 0' } }, 'Bygger på din ønskeliste, din kælder og øl, du har givet 4–5 stjerner. Øl med 1–2 stjerner trækker fra.')),
    L.length ? [h('h2', { style: { marginTop: '22px' } }, 'Øl der ligner dem, du har valgt'), h('div.card', { style: { padding: 0, overflow: 'hidden' } }, L.map(x => beerRow(x.w, { note: 'Ligner ' + shortName(x.from) })))] : null);
}
