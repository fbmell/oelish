// "Jeg drikker den nu" (#/smag/<øl-id>): en smagning i fuld skærm, en ting pr. skærm. Kun første skærm (ansigtet) er nødvendig;
// resten kan springes over. Duftspillet: kan du finde de dufte, butikken selv nævner for øllen (eller stilens typiske), blandt
// lokkedufte (typiske for stilen og utypiske)? Gemmes som en smagsnote (kind 'sip') + stjerner, så synkode, smagsprofil og forslag
// får den med. Glas nr. 2 (#/smag/<id>?glas=2&n=<note-uid>): hvordan smager den, når den er blevet varmere?
import { h, kr, toast } from '../ui.js';
import { price } from '../lib/price.js';
import { D, beers, beerDetail, beerName, load, countryName } from '../data.js';
import { FAMILIES, TERMS, canonAroma } from '../lib/aromas.js';
import { fold, TYPES } from '../lib/norm.js';
import { seeds, similarTo } from '../lib/taste.js';
import * as P from '../lib/palate.js';
import * as store from '../store.js';
import { wishBtn } from '../comp.js';

const MOUTH = ['M16 34 Q24 26 32 34', 'M16 33 Q24 30 32 33', 'M16 31 L32 31', 'M16 29 Q24 35 32 29', 'M14 28 Q24 41 34 28 Z'];
export const faceSvg = i => `<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="24" cy="24" r="20"/><circle cx="17" cy="20" r="1.6" fill="currentColor"/><circle cx="31" cy="20" r="1.6" fill="currentColor"/><path d="${MOUTH[i]}" fill="${i === 4 ? 'currentColor' : 'none'}"/></svg>`;
export const X_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
const RATED = ['Ærligt. Ølish husker også dem, du ikke kan lide – så slipper du for flere af dem.', 'Noteret: ikke helt din kop te.', 'Helt fin, men ingen fest.', 'En god en. Den kommer med i din profil.', 'En favorit! Den bliver et pejlemærke for dine forslag.'];
// farve pr. duftfamilie (samme rækkefølge som FAMILIES)
const FAM_COL = ['#e0c07a', '#d08a4a', '#8a5a44', '#f0d24a', '#f5a545', '#c8d67a', '#e0778c', '#b06a5c', '#e6a35a', '#8fc79d', '#c7c77a', '#d8b28e'];
const famOf = a => FAMILIES.findIndex(f => f[1].includes(a));
// sådan finder man duften (vises ved "Overset")
const HINT = {
  'honning': 'Honning eller bivoks – tit i belgisk og ældre øl.', 'karamel': 'Brunet sukker eller karamelbolsjer.', 'toffee': 'Blød smørkaramel.', 'nødder': 'Hasselnød eller nøddeskal.', 'marcipan': 'Marcipan eller kransekage.',
  'kaffe': 'Friskbrygget filterkaffe eller espresso.', 'chokolade': 'Mælkechokolade.', 'mørk chokolade': 'Bitter chokolade eller kakaopulver.', 'ristet malt': 'Brændt skorpe på rugbrød.', 'lakrids': 'Lakrids eller anis.', 'røg': 'Bål, bacon eller røget skinke.',
  'citron': 'Frisk citronskal.', 'lime': 'Limeskal.', 'grapefrugt': 'Skallen af en pink grapefrugt – klassisk for vestkysthumle.', 'appelsin': 'Appelsinskal eller marmelade.', 'citrus': 'Citron, lime eller grapefrugt.',
  'mango': 'Moden mango – typisk for Citra og Mosaic.', 'ananas': 'Dåseananas eller frisk ananas.', 'passionsfrugt': 'Syrlig passionsfrugt.', 'tropisk frugt': 'En blandet frugtsalat.', 'kokos': 'Kokosmel – fra humlen Sabro eller fra bourbonfad.',
  'pære': 'Moden pære – tit fra belgisk gær.', 'æble': 'Grønt eller rødt æble.', 'fersken': 'Moden fersken.', 'stikkelsbær': 'Grønne stikkelsbær – klassisk for Nelson Sauvin.', 'kirsebær': 'Syrlige kirsebær, og lidt mandel fra stenen.',
  'rosin': 'Rosiner i rom.', 'figen': 'Tørret figen eller dadel.', 'blomme': 'Sveske eller blommesyltetøj.', 'banan': 'Skumbanan – klassisk for tysk hvedeøl.', 'nellike': 'Hel nellike – klassisk for tysk hvedeøl.', 'peber': 'Friskkværnet peber – tit i saison og tripel.', 'koriander': 'Korianderfrø, citrusagtigt.',
  'fyrretræ': 'Fyrrenåle knust mellem fingrene.', 'harpiks': 'Klistret kvae, tungt og grønt.', 'græs': 'Nyslået græs.', 'urter': 'Tørrede urter eller te.', 'blomster': 'Parfumeret og let.', 'yoghurt': 'Yoghurt naturel.', 'eddike': 'Æblecidereddike eller balsamico.', 'stald': 'Hestestald og hø – vildgærens signatur.', 'læder': 'En ny lædertaske.', 'salt': 'Som havvand på læberne.',
  'vanilje': 'Vaniljestang – tit fra fadet.', 'eg': 'Friskskåret træ.', 'bourbon': 'Whisky, vanilje og træ.', 'tobak': 'Cigarkasse.',
};
const FAM_HINT = ['Brød, kiks eller korn.', 'Sukker, der er brunet.', 'Ristet og mørkt.', 'Frisk citrusskal.', 'Moden, eksotisk frugt.', 'Æble, pære eller stenfrugt.', 'Friske bær.', 'Tørret eller kogt frugt.', 'Krydderier fra gæren.', 'Grønt: fyr, græs og urter.', 'Syrligt og lidt vildt.', 'Fadet: vanilje, træ, whisky.'];
const hintOf = a => HINT[a] || FAM_HINT[famOf(a)] || '';
const FREE = 'fri';
const STEPS = ['', 'Første indtryk', 'Duften', 'Duften', 'Smagen', 'Omkring glasset', 'Til sidst'];
const FOODS = ['Kød', 'Burger og pizza', 'Fisk og skaldyr', 'Stærk mad', 'Grønt', 'Ost', 'Dessert', 'Snacks', 'Ingenting'];
const OCCS = ['Hverdag', 'Middag med venner', 'Fest', 'Ølbar', 'Alene i sofaen'];

// tilfældig, men stabil rækkefølge pr. øl
function seeded(id) { let s = 0; for (const c of id) s = (s * 31 + c.charCodeAt(0)) >>> 0; return () => ((s = (s * 1103515245 + 12345) >>> 0) / 4294967296); }
function shuffle(a, rnd) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

// Duftspillet: rigtige dufte (butikkens, ellers stilens), lokkedufte typiske for stilen og utypiske – i alt op til 12
export function aromaGame(w, d, B) {
  const g = D.stil[w.g[0]];
  let real = d && d.taste ? [...new Set(d.taste.map(canonAroma).filter(Boolean))] : [], src = 'shop';
  if (real.length < 3) { real = g ? [...new Set((g.aromas || []).map(canonAroma).filter(Boolean))] : []; src = 'stil'; }
  real = real.slice(0, 6);
  const gb = (B.g || {})[w.g[0] + '|' + w.c];
  const typ = gb ? Object.entries(gb.a).sort((a, b) => b[1] - a[1]).map(x => x[0]) : g ? (g.aromas || []).map(canonAroma).filter(Boolean) : [];
  const typSet = new Set(typ.slice(0, 16));
  const decTyp = typ.filter(a => !real.includes(a) && TERMS.includes(a)).slice(0, 3);
  const tb = (B.t || {})[w.c];
  const common = tb ? Object.entries(tb.a).sort((a, b) => b[1] - a[1]).map(x => x[0]) : TERMS;
  const gn = gb ? gb.n : 1, ga = gb ? gb.a : {};
  const rnd = seeded(w.id);
  // utypiske: almindelige for typen (IPA, stout …), men sjældne for stilen – højst én pr. duftfamilie og helst fra familier, de rigtige
  // dufte ikke tilhører (ellers står "chokolade" og "mørk chokolade" side om side, og spillet bliver gætteri)
  const cand = shuffle(common.filter(a => TERMS.includes(a) && !real.includes(a) && !decTyp.includes(a) && !typSet.has(a) && (ga[a] || 0) / gn < 0.03).slice(0, 24), rnd);
  const taken = new Set(real.concat(decTyp).map(famOf)), atyp = [];
  for (const pass of [0, 1]) for (const a of cand) { const f = famOf(a); if (atyp.includes(a) || (pass === 0 && taken.has(f)) || atyp.some(x => famOf(x) === f)) continue; atyp.push(a); }
  const dec = decTyp.concat(atyp).slice(0, Math.max(0, 12 - real.length));
  const all = shuffle(real.concat(dec), rnd);
  return { src, real: new Set(real), typ: typSet, list: all, n: real.length };
}

// ---------- fælles dele (også "Smag sammen", js/views/room.js) ----------
export const faceRow = (sel, on) => h('div.sip-faces', P.FACES.map((lab, i) => h('button.sip-face' + (sel === i ? '.on' : ''), { type: 'button', 'aria-pressed': String(sel === i), onclick: () => on(i) }, h('span', { html: faceSvg(i) }), h('span', lab))));
export const bubbles = (list, picked, on) => h('div.sip-bubbles', list.map((a, i) => h('button.sip-bub' + ([0, 2, 4].includes(i % 6) && a.length < 12 ? '.big' : '') + (picked.has(a) ? '.on' : ''), { type: 'button', 'aria-pressed': String(picked.has(a)), style: { '--c': FAM_COL[famOf(a)] || '#c9a37a' }, onclick: () => on(a) }, h('i'), a)));
// spørgsmålene om bitterhed, syre og krop
export const mouthQ = c => [['bitter', 'Bider den bagest på tungen, når du har sunket?', 'Det er bitterheden fra humlen eller den ristede malt.', ['Lidt', 'Noget', 'Meget']],
  ['syre', 'Løber det i munden?', 'Det er syren. Mere spyt betyder mere syre.', ['Lidt', 'Noget', 'Meget']],
  ['krop', 'Føles den let eller tung i munden?', 'Krop: danskvand eller fløde.', ['Let', 'Mellem', 'Fyldig']]];
// øl i Ølish, der ligner et navn (på lager først)
export function beerMatches(name) {
  const t = fold(name).split(/\s+/).filter(x => x.length > 1); if (!t.length) return [];
  return D.beers.filter(x => t.every(k => x.k.includes(k))).sort((a, b) => (b.s & 1) - (a.s & 1) || t.filter(k => b.kn.includes(k)).length - t.filter(k => a.kn.includes(k)).length || (b.sh || []).length - (a.sh || []).length).slice(0, 4);
}
// gem en smagning som note + stjerner; returnerer notens uid. a = { face, picked: Set, lv }, extra = flere felter (mad, anledning, med …)
export function saveSip(w, name, game, a, extra = {}) {
  const found = game.list.filter(x => game.real.has(x) && a.picked.has(x)), own = game.list.filter(x => !game.real.has(x) && a.picked.has(x));
  const n = Object.assign(w.free ? { free: w.free } : { ref: w.id }, { name, kind: 'sip', stars: a.face + 1 }, extra);
  if (a.picked.size) Object.assign(n, { nose: found.concat(own), hit: [found.length, game.n], src: game.src, miss: [...game.real].filter(x => !a.picked.has(x)) });
  if (Object.keys(a.lv).length) { n.lv = { ...a.lv }; n.pal = {}; for (const [k, kb] of [['syre', 'acid'], ['bitter', 'bitter'], ['krop', 'body']]) if (a.lv[k] != null) n.pal[kb] = [1, 3, 5][a.lv[k]]; }
  store.addNote(n); const uid = store.get().notes[0].uid;
  if (!w.free) store.rate(w.id, a.face + 1, { sip: uid }); // en fri øl har sine stjerner i noten (intet øl-id at vurdere); sip: slettes smagningen, går stjernerne med
  return uid;
}

export async function render(el, [id], q) {
  const h0 = location.hash;
  await beers();
  // #/smag/fri: en øl, Ølish ikke har (ølbar, ferie, gave) – første trin spørger, hvad det er
  const free = id === FREE;
  if (!free && !D.beer[id]) await allBeers(); // udsolgt
  let w = free ? null : D.beer[id];
  if (!free && !w) { location.replace('#/oel/' + id); return; }
  el.dataset.title = 'Smagning' + (w ? ' · ' + beerName(w) : '');
  const [d, B] = await Promise.all([free ? null : beerDetail(id), load('blind.json', { g: {}, t: {} })]);
  if (location.hash !== h0) return; // brugeren er gået videre, mens data blev hentet
  const ov = h('div.sip', { role: 'dialog', 'aria-modal': 'true', 'aria-label': w ? 'Smagning af ' + beerName(w) : 'Smagning' });
  // direkte på body: sidens fade-in (transform) ville ellers gøre position: fixed relativ til visningen
  document.querySelectorAll('body > .sip').forEach(x => x.remove());
  document.body.append(ov); document.body.classList.add('sip-open');
  window.addEventListener('hashchange', () => { ov.remove(); document.body.classList.remove('sip-open'); }, { once: true });
  const leave = () => { if (window.__sipFrom === id) { window.__sipFrom = null; history.back(); } else location.replace(free ? '#/kaelder?tab=noter' : '#/oel/' + id); };
  if (q.glas === '2') return glass2(ov, id, q.n, leave);

  let g0, gName, game;
  const setup = () => { g0 = D.stil[w.g[0]]; gName = g0 ? g0.name : ''; game = aromaGame(w, d, B); };
  if (w) setup();
  const shopName = s => (D.shop[s] || {}).name || s;
  const nameOf = () => w ? (w.free ? P.freeName(w) : beerName(w)) : 'Smagning';
  const st = { step: free ? 0 : 1, f: { name: q.navn || '', c: null, g: '', co: '', r: '', y: '' }, face: null, picked: new Set(), lv: {}, food: new Set(), occ: null, again: null, remind: false, saved: null, stamp: null, before: P.passport(store.get(), D, id) };
  let body = null;

  function save() {
    if (st.saved || st.face == null) return;
    const n = {};
    if (st.food.size) n.food = [...st.food].join(', ');
    if (st.occ) n.occ = st.occ;
    if (st.again) n.again = st.again;
    if (st.remind) n.g2due = Date.now() + 1800e3;
    st.saved = saveSip(w, nameOf(), game, st, n);
    st.stamp = P.stamp(w, st.before, D);
  }
  const close = () => { if (st.face != null && !st.saved) { save(); toast('Smagningen er gemt'); } leave(); };
  const go = n => () => { if (n === 7) save(); st.step = n; draw(true); };
  const toggle = (set, v) => { set.has(v) ? set.delete(v) : set.add(v); draw(); };

  // trin 0 (kun #/smag/fri): hvad drikker du? Ligner navnet en øl, Ølish har, foreslås den (så kendes dufte og pris)
  const fOk = () => st.f.name.trim().length >= 2 && !!st.f.c;
  const start = () => { const f = st.f; w = P.freeBeer({ uid: 'fri_' + fold(f.name).replace(/\W+/g, '').slice(0, 20), free: { name: f.name.trim().replace(/\s+/g, ' '), c: f.c, g: f.g || null, co: f.co || null, r: f.r || null, y: +f.y || null } }); setup(); st.step = 1; draw(true); };
  function step0() {
    const f = st.f, sug = h('div.sip-list');
    const upd = () => { const L = f.name.trim().length >= 3 ? beerMatches(f.name) : [];
      sug.replaceChildren(...(L.length ? [h('div.sip-lbl', 'Er det en af dem? Så kender Ølish dufte og pris'), ...L.map(x => h('a.sip-card.sip-rec', { href: '#/smag/' + x.id, onclick: e => { e.preventDefault(); location.replace('#/smag/' + x.id); } },
        h('span.sip-rec-h', h('b', beerName(x)), price(x) ? h('span.sip-price.sm', kr(price(x)) + ' kr.') : null), h('span.sip-lede', { style: { fontSize: '13px' } }, [TYPES[x.c], countryName(x.co), (D.stil[x.g[0]] || {}).name].filter(Boolean).join(' · '))))] : []));
      const b = ov.querySelector('.sip-go'); if (b) b.disabled = !fOk(); };
    const stile = D.stile.filter(g => !f.c || g.color === f.c).sort((a, b) => a.name.localeCompare(b.name, 'da'));
    const sel = (label, value, opts, on) => h('label.sip-field', h('span.sip-lbl', label), h('select.sip-input', { onchange: e => on(e.target.value) }, opts.map(([v, t]) => h('option', { value: v, selected: v === value || null }, t))));
    setTimeout(upd);
    return {
      body: [h('div', h('h2', 'Hvad drikker du?'), h('p.sip-lede', 'En øl, Ølish ikke har – fra ølbaren, ferien eller en gave. Jo mere du ved, jo mere kan Ølish bruge den, men kun navn og type er nødvendige.')),
        h('label.sip-field', h('span.sip-lbl', 'Øllens navn'), h('input.sip-input', { type: 'text', value: f.name, placeholder: 'Fx Husets pale ale på Ølbaren', autocomplete: 'off', oninput: e => { f.name = e.target.value; upd(); } })),
        sug,
        h('div.sip-q', h('div.sip-lbl', 'Type'), h('div.sip-chips', Object.entries(TYPES).map(([k, t]) => h('button.sip-chip' + (f.c === k ? '.on' : ''), { type: 'button', 'aria-pressed': String(f.c === k), onclick: () => { f.c = k; const G = D.stil[f.g]; if (G && k !== G.color) f.g = ''; draw(); } }, t)))),
        sel('Stil (valgfrit)', f.g, [['', 'Ved ikke / flere']].concat(stile.map(g => [g.id, g.name])), v => { f.g = v; }),
        h('div.sip-row2', sel('Land (valgfrit)', f.co, [['', 'Ved ikke']].concat(D.countries.slice().sort((a, b) => a.name.localeCompare(b.name, 'da')).map(c => [c.id, c.name])), v => { f.co = v; f.r = ''; draw(); }),
          h('label.sip-field', h('span.sip-lbl', 'Årgang'), h('input.sip-input', { type: 'number', inputmode: 'numeric', min: 1900, max: new Date().getFullYear(), value: f.y, placeholder: 'Ved ikke', oninput: e => { f.y = e.target.value; } }))),
        f.co ? sel('Egn (valgfrit)', f.r, [['', 'Ved ikke']].concat(D.regions.filter(r => r.co === f.co).sort((a, b) => a.name.localeCompare(b.name, 'da')).map(r => [r.id, r.name])), v => { f.r = v; }) : null],
      primary: ['Start smagningen', start, !fOk()] };
  }

  const view = {
    0: step0,
    1: () => ({
      body: [h('div', h('h2', 'Hvad synes du?'), h('p.sip-lede', 'Bare mavefornemmelsen. Du kan altid ændre den.')),
        faceRow(st.face, i => { st.face = i; draw(); }),
        st.face != null ? h('div.sip-card', h('div', { style: { fontWeight: 600, marginBottom: '4px' } }, RATED[st.face]), h('div.sip-lede', 'Det er nok til, at Ølish kan huske den. Har du 30 sekunder mere, så ' + (game.n >= 3 ? 'prøv duftspillet.' : 'fortæl lidt mere om smagen.'))) : null],
      primary: game.n >= 3 ? ['Videre: duftspillet', go(2), st.face == null] : ['Videre: smagen', go(4), st.face == null], secondary: ['Gem – det var nok', go(7), st.face == null] }),
    2: () => ({
      body: [h('div', h('h2', 'Stik næsen i glasset'), h('p.sip-lede', game.src === 'shop' ? `${game.n} af duftene står i butikkens beskrivelse. Kan du finde dem? Tryk på dem, du kan dufte.` : `${game.n} af duftene er typiske for ${gName || 'øllen'}. Kan du finde dem? Tryk på dem, du kan dufte.`)),
        bubbles(game.list, st.picked, a => toggle(st.picked, a)),
        h('p.sip-lede', { style: { textAlign: 'center', fontSize: '14px' } }, st.picked.size ? `${st.picked.size} valgt. Tryk igen for at fortryde.` : 'Svaret er skjult, til du har gættet.')],
      primary: ['Vis svaret', go(3)], skip: go(4) }),
    3: () => {
      const found = [...game.real].filter(a => st.picked.has(a)).length, own = [...st.picked].filter(a => !game.real.has(a)).length;
      const who = game.src === 'shop' ? shopName(d && d.taste_s) || 'butikken' : `typiske for ${gName}`;
      const rows = game.list.filter(a => game.real.has(a) || st.picked.has(a)).map(a => {
        const p = st.picked.has(a), hint = hintOf(a);
        if (game.real.has(a) && p) return { a, o: 0, s: 'Fundet', c: 'var(--green)', t: game.src === 'shop' ? `${who} nævner den også.` : `Typisk for ${gName}.` };
        if (game.real.has(a)) return { a, o: 2, s: 'Overset', c: 'var(--amber)', t: hint ? 'Prøv igen: ' + hint.charAt(0).toLowerCase() + hint.slice(1) : 'Prøv at lede efter den i næste slurk.' };
        if (game.typ.has(a)) return { a, o: 1, s: 'Din egen opdagelse', c: 'var(--blue)', t: `${game.src === 'shop' ? 'Butikken nævner den ikke, men andre' : 'Andre'} finder ofte ${a} i ${gName || 'den slags øl'}.` };
        return { a, o: 1, s: 'Din næse', c: 'var(--muted)', t: `Ikke typisk for ${gName || 'øllen'}, men det er dit glas. Ølish husker det.` };
      }).sort((x, y) => x.o - y.o);
      const title = found >= 5 ? 'Skarp næse!' : found >= 3 ? 'Flot fundet' : found >= 1 ? 'Godt begyndt' : 'Næsen skal varmes op';
      return {
        body: [h('div.sip-scorehead', h('div.sip-score.pop', found + '/' + game.n), h('div', h('h2', { style: { fontSize: '26px', marginBottom: '4px' } }, title),
          h('p.sip-lede', `Du fandt ${found} af de ${game.n} dufte${game.src === 'shop' ? ', ' + who + ' nævner' : ', der er ' + who}${own ? `, plus ${own} på egen hånd` : ''}.${found < 3 ? ' Det kommer med øvelsen.' : ''}`))),
          h('div.sip-list', rows.map(r => h('div.sip-card.sip-res', h('div.sip-res-h', h('b', r.a), h('span', { style: { color: r.c } }, r.s)), h('div.sip-lede', { style: { fontSize: '14px' } }, r.t))))],
        primary: ['Videre: smagen', go(4)] };
    },
    4: () => {
      const Q = mouthQ(w.c);
      const ref = k => { const s = d && d.st && d.st[k]; if (s) return { v: P.shopLevel(s), t: `${shopName(d.st_s)}: ${s[0]} af ${s[1]}` };
        const kb = { syre: 'acid', bitter: 'bitter', krop: 'body' }[k]; return g0 && g0[kb] != null ? { v: P.kbLevel(g0[kb]), t: `typisk for ${gName}: ${g0[kb]} af 5` } : null; };
      return {
        body: [h('div', h('h2', 'Tag en slurk'), h('p.sip-lede', 'Mærk efter i munden. Ingen fagord nødvendige.')),
          Q.map(([k, q, sub, opts]) => { const v = st.lv[k], R = ref(k);
            const verdict = v == null || !R ? null : v === R.v ? ['Enig med ' + R.t.replace(/^typisk/, 'det typiske') + '.', 'var(--green)'] : Math.abs(v - R.v) === 1 ? ['Tæt på (' + R.t + ').', 'var(--blue)'] : ['Her siger Ølish noget andet (' + R.t + '). Prøv igen efter en bid mad – det ændrer meget.', 'var(--amber)'];
            return h('div.sip-q', h('div', h('div', { style: { fontWeight: 600, fontSize: '17px' } }, q), h('div.sip-lede', { style: { fontSize: '14px' } }, sub)),
              h('div.sip-seg', opts.map((o, i) => h('button.sip-opt' + (v === i ? '.on' : ''), { type: 'button', 'aria-pressed': String(v === i), onclick: () => { st.lv[k] = i; draw(); } }, o))),
              verdict ? h('div', { style: { fontSize: '13.5px', color: verdict[1] } }, verdict[0]) : null); })],
        primary: ['Videre', go(5)], skip: go(5) };
    },
    5: () => ({
      body: [h('div', h('h2', 'Hvad sker der omkring glasset?'), h('p.sip-lede', 'Det hjælper Ølish med at forstå, hvornår du kan lide hvad.')),
        h('div.sip-q', h('div.sip-lbl', 'Hvad spiser du til?'), h('div.sip-chips', FOODS.map(f => h('button.sip-chip' + (st.food.has(f) ? '.on' : ''), { type: 'button', 'aria-pressed': String(st.food.has(f)), onclick: () => toggle(st.food, f) }, f))),
          g0 && g0.food.length ? h('div.sip-lede', { style: { fontSize: '13.5px' } }, 'Passer til stilen: ' + g0.food.slice(0, 3).map(f => (D.foods.find(x => x.id === f) || {}).name).filter(Boolean).join(', ').toLowerCase() + '.') : null),
        h('div.sip-q', h('div.sip-lbl', 'Anledningen'), h('div.sip-chips', OCCS.map(o => h('button.sip-chip' + (st.occ === o ? '.on' : ''), { type: 'button', 'aria-pressed': String(st.occ === o), onclick: () => { st.occ = st.occ === o ? null : o; draw(); } }, o))))],
      primary: ['Videre', go(6)], skip: go(6) }),
    6: () => ({
      body: [h('h2', 'Ville du købe den igen?'),
        h('div.sip-seg', ['Ja', 'Måske', 'Nej'].map(o => h('button.sip-opt' + (st.again === o ? '.on' : ''), { type: 'button', 'aria-pressed': String(st.again === o), onclick: () => { st.again = o; draw(); } }, o))),
        (st.again === 'Ja' || st.again === 'Måske') && price(w) ? h('div.sip-card', { style: { display: 'flex', flexDirection: 'column', gap: '10px' } }, h('div.sip-lbl', (w.s & 1) ? 'Laveste pris lige nu' : 'Senest set pris (udsolgt nu)'),
          h('div', h('span.sip-price', kr(price(w)) + ' kr.'), h('span.sip-lede', { style: { fontSize: '14px' } }, w.pq > 1 ? ` pr. stk. v/ ${w.pq}` : ' pr. stk.')), wishBtn(id)) : null,
        (st.again === 'Ja' || st.again === 'Måske') && w.free ? h('div.sip-card.sip-lede', { style: { fontSize: '14px' } }, 'Ølish har ikke prisen på den her, men slutskærmen foreslår øl fra butikkerne, der ligner.') : null,
        h('button.sip-card.sip-switch' + (st.remind ? '.on' : ''), { type: 'button', 'aria-pressed': String(st.remind), onclick: () => { st.remind = !st.remind; draw(); } }, h('span.sw'),
          h('span', h('b', { style: { display: 'block' } }, 'Smag igen om en halv time'), h('span.sip-lede', { style: { display: 'block', fontSize: '13.5px' } }, 'Mørke og stærke øl åbner sig, når de bliver varmere. Forsiden spørger: hvordan smager den nu?')))],
      primary: ['Gem smagningen', go(7)] }),
    7: () => done()
  };

  function done() {
    const S = store.get(), ins = P.insights(S, D);
    const tags = [P.FACES[st.face]];
    if (st.picked.size) tags.push(`${[...game.real].filter(a => st.picked.has(a)).length}/${game.n} dufte fundet`);
    for (const [k, words] of [['syre', ['Lidt', 'Noget', 'Meget']], ['bitter', ['Lidt', 'Noget', 'Meget']], ['krop', ['Let', 'Mellem', 'Fyldig']]]) if (st.lv[k] != null) tags.push(`${words[st.lv[k]]} ${k === 'bitter' ? 'bitterhed' : k}`);
    st.food.forEach(f => tags.push(f)); if (st.occ) tags.push(st.occ); if (st.again) tags.push('Købe igen: ' + st.again.toLowerCase()); if (st.remind) tags.push('Smag igen om en halv time');
    const recs = P.nextUp(w, st.face + 1, S, D, similarTo(seeds(S, D.beer), D.beers, 20, { maxPrice: 500 }));
    const top = ins.list[0];
    const sameReg = P.rated(S, D).filter(x => x.w.r && x.w.r === w.r).length;
    return {
      body: [h('div.sip-scorehead', st.stamp ? h('div.sip-stamp.pop', h('span.sip-lbl', { style: { fontSize: '10px', color: 'inherit' } }, 'Nyt stempel'), h('b', st.stamp.big), h('span', { style: { fontSize: '10px', fontWeight: 600, textTransform: 'uppercase' } }, st.stamp.small))
        : h('div.sip-score.pop', { html: '<svg viewBox="0 0 24 24" width="40" height="40" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>' }),
        h('div', h('h2', { style: { fontSize: '26px', marginBottom: '4px' } }, 'Gemt i din øldagbog'), h('p.sip-lede', st.stamp ? st.stamp.line : sameReg > 1 && D.region[w.r] ? `Din ${sameReg}. øl fra ${D.region[w.r].name}.` : 'Find den igen under Min kælder → Smagsnoter.'))),
        h('div.sip-tags', tags.map(t => h('span.sip-tag', t))),
        top ? insightCard(top, () => draw()) : h('div.sip-ins', h('div.sip-lbl', { style: { color: 'var(--beer2)' } }, 'Din smag'),
          h('div', ins.n >= P.MIN ? 'Ølish har ikke fundet et tydeligt mønster i dine karakterer endnu. Det kommer, efterhånden som du smager mere forskelligt.' : `Øl nr. ${ins.n} i din dagbog. Efter ${P.MIN} vurderede øl begynder Ølish at se mønstre i, hvad du kan lide.`),
          ins.n < P.MIN ? h('div.sip-bar', h('i', { style: { width: Math.round(ins.n / P.MIN * 100) + '%' } })) : null),
        recs.length ? h('div.sip-lbl', { style: { marginTop: '4px' } }, st.face >= 2 ? 'Prøv som det næste' : 'Prøv i stedet') : null,
        recs.map(r => h('a.sip-card.sip-rec', { href: '#/oel/' + r.w.id },
          h('span.sip-lbl', { style: { fontSize: '11px', color: { safe: 'var(--green)', step: 'var(--blue)', out: 'var(--gold)' }[r.cls] } }, r.tag),
          h('span.sip-rec-h', h('b', beerName(r.w)), h('span.sip-price.sm', kr(price(r.w)) + ' kr.')),
          h('span.sip-lede', { style: { fontSize: '13px' } }, [countryName(r.w.co), (D.stil[r.w.g[0]] || {}).name, r.w.ab != null ? String(r.w.ab).replace('.', ',') + ' %' : ''].filter(Boolean).join(' · ')),
          h('span', { style: { fontSize: '14px' } }, r.why))),
        h('a', { href: '#/kaelder?tab=smag', style: { fontSize: '14.5px' } }, 'Se alt, Ølish har lært om din smag →')],
      primary: [w.free ? 'Færdig' : 'Tilbage til øllen', leave] };
  }

  function draw(anim) {
    const keep = body && !anim ? body.scrollTop : 0;
    const V = view[st.step]();
    const prog = h('div.sip-prog', [1, 2, 3, 4, 5, 6].map(i => h('i' + (i <= st.step ? '.on' : ''))));
    body = h('div.sip-body' + (anim ? '.rise' : ''), { tabindex: '-1' }, V.body);
    ov.replaceChildren(h('div.sip-in',
      h('div.sip-top', h('button.sip-x', { type: 'button', 'aria-label': st.step === 7 ? 'Luk' : 'Luk smagningen', html: X_SVG, onclick: close }), prog,
        h('div.sip-skip', V.skip ? h('button', { type: 'button', onclick: V.skip }, 'Spring over') : null)),
      h('div.sip-kick', st.step === 0 ? 'Smag en øl, Ølish ikke har' : st.step < 7 ? `${st.step} af 6 · ${STEPS[st.step]}` : nameOf()),
      body,
      h('div.sip-foot', h('button.sip-go', { type: 'button', disabled: V.primary[2] || null, onclick: V.primary[1] }, V.primary[0]),
        V.secondary ? h('button.sip-sec', { type: 'button', disabled: V.secondary[2] || null, onclick: V.secondary[1] }, V.secondary[0]) : null)));
    body.scrollTop = keep;
    if (anim && st.step === 0 && !st.f.name) body.querySelector('input').focus({ preventScroll: true });
    else if (anim) body.focus({ preventScroll: true });
  }
  draw(true);
}

// Et kort med én indsigt og "Passer det?" (bruges her og under Min kælder → Min smag)
export function insightCard(x, after) {
  const fb = (store.get().pal || {})[x.key];
  return h('div.sip-ins', h('div.sip-lbl', { style: { color: 'var(--beer2)' } }, x.tag + (fb === 'ja' ? ' · bekræftet af dig' : '')), h('div', x.text),
    fb ? null : h('div.sip-fit', h('span', 'Passer det?'),
      h('button.sip-pill', { type: 'button', onclick: () => { store.palFeedback(x.key, 'ja'); toast('Tak – Ølish holder fast i den'); after && after(); } }, 'Ja'),
      h('button.sip-pill.ghost', { type: 'button', onclick: () => { store.palFeedback(x.key, 'nej'); toast('Tak – Ølish venter, til der er mere at gå efter'); after && after(); } }, 'Ikke helt')));
}

// Glas nr. 2: ansigtet igen og "Har den ændret sig?"
function glass2(ov, id, uid, leave) {
  const n = store.get().notes.find(x => x.uid === uid && x.kind === 'sip');
  const w = D.beer[id] || (n && n.free ? P.freeBeer(n) : null);
  if (!w) { leave(); return; }
  const st = { face: null, ch: null };
  const draw = () => ov.replaceChildren(h('div.sip-in',
    h('div.sip-top', h('button.sip-x', { type: 'button', 'aria-label': 'Luk', html: X_SVG, onclick: leave }), h('div', { style: { flex: 1 } })),
    h('div.sip-kick', 'Glas nr. 2 · ' + (w.free ? P.freeName(w) : beerName(w))),
    h('div.sip-body.rise',
      h('div', h('h2', 'Hvordan smager den nu?'), h('p.sip-lede', n ? `Første glas: ${P.FACES[n.stars - 1]}. Øl ændrer sig, når den bliver varmere – nogle åbner sig, andre bliver flade.` : 'Øl ændrer sig, når den bliver varmere.')),
      h('div.sip-faces', P.FACES.map((lab, i) => h('button.sip-face' + (st.face === i ? '.on' : ''), { type: 'button', 'aria-pressed': String(st.face === i), onclick: () => { st.face = i; draw(); } }, h('span', { html: faceSvg(i) }), h('span', lab)))),
      h('div.sip-q', h('div.sip-lbl', 'Har den ændret sig?'), h('div.sip-seg', ['Mere åben', 'Som før', 'Mere flad'].map(o => h('button.sip-opt' + (st.ch === o ? '.on' : ''), { type: 'button', 'aria-pressed': String(st.ch === o), onclick: () => { st.ch = o; draw(); } }, o))))),
    h('div.sip-foot', h('button.sip-go', { type: 'button', disabled: st.face == null || null, onclick: () => {
      // vurderingen af øllen ændres ikke: glas 2 handler om, hvordan øllen udvikler sig i glasset
      if (n) store.updateNote(n.uid, { g2: { stars: st.face + 1, ch: st.ch, date: store.today() } });
      else if (!w.free) { store.addNote({ ref: w.id, name: beerName(w), kind: 'sip', stars: st.face + 1 }); store.rate(w.id, st.face + 1); }
      toast('Glas nr. 2 er gemt'); leave(); } }, 'Gem'))));
  draw();
}
