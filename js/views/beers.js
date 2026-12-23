import { h, kr, TYPES, typeDot, empty, plural } from '../ui.js';
import { price, perLiter, cheapFirst, PRICEY } from '../lib/price.js';
import { SCAN } from '../features.js';
import { D, beers, allBeers, youngHistory } from '../data.js';
import { beerRow, noPrices, qtySeg } from '../comp.js';
import { FLAGS, DW_OPTS, dwOk, flagsOk } from '../filters.js';
import { setQuery } from '../nav.js';
import { parseQuery, matchBeers, relSort, regionSet } from '../lib/search.js';

const SORTS = [['rel', 'Relevans'], ['pris', 'Pris ↑'], ['pris-', 'Pris ↓'], ['liter', 'Pris pr. liter ↑'], ['mp', 'Mest øl for pengene'], ['md', 'Medaljer'], ['ab', 'Styrke ↓'], ['ab-', 'Styrke ↑'], ['rabat', 'Rabat'], ['aar', 'Årgang (ældst)'], ['shops', 'Flest butikker']];
export async function render(el, args, q) {
  el.dataset.title = 'Øl';
  let ws = await (q.lager === '0' ? allBeers() : beers());
  el.append(h('h1', 'Øl'));
  if (!ws.length) { el.append(noPrices(), h('div', { style: { marginTop: '20px' } }, empty('Ingen øl endnu', 'Øllene dukker op her, så snart den første prisindhentning er kørt.'))); return; }
  const F = Object.assign({ q: '', t: '', co: '', r: '', g: '', butik: '', pmin: '', pmax: '', amin: '', amax: '', hu: '', pr: '', lager: '1', tilbud: '', dw: '', ...Object.fromEntries(FLAGS.map(f => [f[0], ''])), sort: q.q ? 'rel' : 'shops' }, q);
  if (F.lager === '0') F.lager = '';
  const res = h('div'); const count = h('span.muted'); const understood = h('div.understood');
  const sel = (key, opts, ph) => { const s = h('select.input', { onchange: () => { F[key] = s.value; last = key; draw(); } }, h('option', { value: '' }, ph), opts.map(([v, t]) => h('option', { value: v, selected: F[key] === v }, t))); return s; };
  // Land, region og stil er "facetter": hver liste viser kun det, der findes blandt øllene, de ANDRE filtre giver (med antal),
  // så fx Danmark kun giver danske egne og de stile, der brygges i Danmark. Listerne fyldes i draw().
  let last = ''; // senest ændrede facet – de andre nulstilles, hvis de ikke længere giver nogen øl
  const fsel = (key, ph) => { const s = h('select.input', { onchange: () => { F[key] = s.value; last = key; draw(); } }); s._ph = ph; return s; };
  const coSel = fsel('co', 'Alle lande'), rSel = fsel('r', 'Alle egne'), gSel = fsel('g', 'Alle stile'), sSel = fsel('butik', 'Alle butikker');
  // pris hos den valgte butik (for det valgte antal flasker), ellers den laveste
  const shopPrice = w => { const x = F.butik && w.sh && w.sh.find(s => s[0] === F.butik); return x ? x[1] : price(w); };
  const fill = (s, items, cur) => { // items: [[id, navn, antal]]
    if (cur && !items.some(x => x[0] === cur)) items = [[cur, (D.country[cur] || D.region[cur] || D.stil[cur] || D.shop[cur] || { name: cur }).name, 0], ...items];
    s.replaceChildren(h('option', { value: '' }, s._ph), ...items.map(([v, t, n]) => h('option', { value: v, selected: cur === v }, `${t} (${n})`)));
  };
  const chipEls = {};
  const text = h('input.input', { type: 'search', placeholder: 'Fx "imperial stout under 80 kr"', value: F.q, oninput: () => { F.q = text.value; if (F.q && F.sort === 'shops') F.sort = 'rel'; draw(); } });
  const types = h('div.chips', Object.entries(TYPES).map(([k, t]) => { const b = h('button.chip' + (F.t.split(',').includes(k) ? '.sel' : ''), { type: 'button', onclick: () => { const s = new Set(F.t.split(',').filter(Boolean)); s.has(k) ? s.delete(k) : s.add(k); F.t = [...s].join(','); b.classList.toggle('sel'); last = 't'; draw(); } }, typeDot(k), t); chipEls[k] = b; return b; }));
  const num = (key, ph) => h('input.input', { type: 'number', min: 0, placeholder: ph, value: F[key], oninput: e => { F[key] = e.target.value; draw(); } });
  const chk = (key, label, off) => h('label', { style: { display: 'flex', gap: '8px', alignItems: 'center', fontSize: '14px' } }, h('input', { type: 'checkbox', checked: !!F[key], onchange: e => { F[key] = e.target.checked ? '1' : ''; draw(); if (off && !F[key]) off(); } }), label);
  const sortSel = h('select.input', { style: { width: 'auto' }, onchange: () => { F.sort = sortSel.value; draw(); } }, SORTS.map(([v, t]) => h('option', { value: v, selected: F.sort === v }, t)));
  el.append(h('div.beers-layout',
    h('aside.filters',
      h('div.fgroup', h('h4', 'Søg'), text, SCAN && navigator.mediaDevices ? h('a.small.scanlink', { href: '#/scan' }, '📷 Scan en stregkode') : null),
      h('button.btn.sm.filters-toggle', { type: 'button', onclick: e => { const a = e.target.closest('.filters'); a.classList.toggle('open'); e.target.textContent = a.classList.contains('open') ? 'Skjul filtre' : 'Flere filtre'; } }, 'Flere filtre'),
      h('div.fgroup', h('h4', 'Type'), types),
      h('div.fgroup', h('h4', 'Pris pr. stk. (kr.)'), h('div.range2', num('pmin', 'fra'), num('pmax', 'til'))),
      h('div.fgroup', h('h4', 'Styrke (%)'), h('div.range2', num('amin', 'fra'), num('amax', 'til'))),
      h('div.fgroup', h('h4', 'Land'), coSel),
      h('div.fgroup', h('h4', 'Egn'), rSel),
      h('div.fgroup', h('h4', 'Stil'), gSel),
      h('div.fgroup', h('h4', 'Butik'), sSel),
      h('div.fgroup', h('h4', 'Humle'), sel('hu', D.humle.slice().sort((a, b) => a.name.localeCompare(b.name, 'da')).map(x => [x.id, x.name]), 'Alle humler')),
      h('div.fgroup', h('h4', 'Holdbarhed'), sel('dw', DW_OPTS.slice(1), 'Alle')),
      h('div.fgroup', h('h4', 'Vis kun'), h('div', { style: { display: 'flex', flexDirection: 'column', gap: '6px' } }, chk('lager', 'På lager', () => allBeers().then(L => { ws = L; draw(); })), chk('tilbud', youngHistory() ? 'Prisfald' : 'Virkelig gode tilbud'), FLAGS.map(([k, t]) => chk(k, t)))),
      h('button.btn.sm', { type: 'button', onclick: () => { location.hash = '#/alle'; } }, 'Nulstil filtre')),
    h('div', qtySeg(), h('div.toolbar', count, h('label.small.muted', 'Sortér ', sortSel)), understood, res)));
  function draw() {
    // søgningen læses som almindelige ord: type, stil, land, humle, styrke, pris, mad og stavefejl ("imperial stout under 80 kr")
    const P = parseQuery(F.q, D);
    const ft = new Set(F.t.split(',').filter(Boolean));
    // først alt undtagen type/land/region/stil (fra filtrene ELLER fra søgningen, fx "stout fra Danmark") …
    const base = matchBeers(ws, Object.assign({}, P, { t: new Set(), co: '', r: '', gs: null }), D, F.butik ? {} : { pmin: +F.pmin || null, pmax: +F.pmax || null }).filter(w => (!F.butik || ((!+F.pmin || shopPrice(w) >= +F.pmin) && (!+F.pmax || shopPrice(w) <= +F.pmax))) && (F.lager !== '1' || (w.s & 1)) && (!F.tilbud || w.dl) && flagsOk(w, F) && dwOk(w, F.dw)
      && (!F.hu || w.hu.includes(F.hu)) && (!F.pr || w.pr === F.pr) && (!+F.amin || w.ab != null && w.ab >= +F.amin) && (!+F.amax || w.ab != null && w.ab <= +F.amax));
    // … så facetterne; hver facets liste tælles på øllene, de andre facetter giver
    let fac;
    const facets = () => {
      const t = ft.size ? ft : P.t, co = F.co || P.co, r = F.r || P.r, gs = F.g ? new Set([F.g]) : P.gs, rs = r ? regionSet(D, r) : null;
      const pr = { t: t.size ? w => t.has(w.c) : null, co: co ? w => w.co === co : null, r: rs ? w => rs.has(w.r) : null, g: gs ? w => w.g.some(g => gs.has(g)) : null, butik: F.butik ? w => !!(w.sh && w.sh.some(s => s[0] === F.butik)) : null };
      const without = (...ks) => base.filter(w => Object.entries(pr).every(([kk, f]) => ks.includes(kk) || !f || f(w)));
      const tally = (L, key) => { const m = {}; for (const w of L) for (const v of [].concat(w[key])) if (v) m[v] = (m[v] || 0) + 1; return m; };
      return { L: without(''), n: { t: tally(without('t'), 'c'), co: tally(without('co', 'r'), 'co'), /* land står over region: listen følger ikke regionen, så man kan skifte land (regionen nulstilles) */ r: tally(without('r'), 'r'), g: tally(without('g'), 'g'), butik: (L => { const m = {}; for (const w of L) for (const [s] of w.sh || []) m[s] = (m[s] || 0) + 1; return m; })(without('butik')) } };
    };
    fac = facets();
    // en valgt facet, der ikke længere giver nogen øl sammen med det senest valgte (Bayern, når man vælger Danmark), nulstilles
    if (['t', 'co', 'r', 'g', 'butik'].includes(last)) for (let i = 0; i < 4; i++) {
      const rN = id => [...regionSet(D, id)].reduce((a, x) => a + (fac.n.r[x] || 0), 0);
      const dead = ['r', 'g', 'co', 'butik'].find(k => k !== last && F[k] && !(k === 'r' ? rN(F.r) : fac.n[k][F[k]]));
      if (!dead) break; F[dead] = ''; fac = facets();
    }
    let L = fac.L;
    const qq = {};
    for (const [k, v] of Object.entries(F)) { if (k === 'lager') { if (v !== '1') qq.lager = '0'; } else if (v && !(k === 'sort' && v === (F.q ? 'rel' : 'shops'))) qq[k] = v; }
    setQuery(qq);
    // listerne: lande efter antal, regioner og stile alfabetisk; en regions antal tæller dens underregioner med
    fill(coSel, D.countries.filter(c => fac.n.co[c.id]).sort((a, b) => fac.n.co[b.id] - fac.n.co[a.id]).map(c => [c.id, c.name, fac.n.co[c.id]]), F.co);
    const rCount = id => [...regionSet(D, id)].reduce((a, x) => a + (fac.n.r[x] || 0), 0);
    fill(rSel, D.regions.map(r => [r.id, r.name, rCount(r.id)]).filter(x => x[2]).sort((a, b) => a[1].localeCompare(b[1], 'da')), F.r);
    fill(sSel, Object.keys(fac.n.butik).filter(s => D.shop[s]).map(s => [s, D.shop[s].name, fac.n.butik[s]]).sort((a, b) => a[1].localeCompare(b[1], 'da')), F.butik);
    fill(gSel, D.stile.filter(g => fac.n.g[g.id]).sort((a, b) => a.name.localeCompare(b.name, 'da')).map(g => [g.id, g.name, fac.n.g[g.id]]), F.g);
    for (const [k, b] of Object.entries(chipEls)) { const on = ft.has(k); b.disabled = !on && !fac.n.t[k]; b.title = on || fac.n.t[k] ? `${fac.n.t[k] || 0} øl` : 'Ingen øl med de andre filtre'; }
    last = '';
    // priser er kassepriser (stykpris ved køb af fx 6); øl over 500 kr. kommer efter de andre undtagen ved pris ↓ og søgning "over 500 kr."
    const cf = (P.pmin && P.pmin >= PRICEY) || +F.pmin >= PRICEY ? () => 0 : cheapFirst;
    const S = { rel: relSort(P), pris: (a, b) => shopPrice(a) - shopPrice(b), 'pris-': (a, b) => shopPrice(b) - shopPrice(a), liter: (a, b) => (perLiter(a, shopPrice(a)) ?? 1e9) - (perLiter(b, shopPrice(b)) ?? 1e9), md: (a, b) => cf(a, b) || b.md - a.md || b.ps - a.ps || price(a) - price(b), ab: (a, b) => (b.ab ?? -1) - (a.ab ?? -1), 'ab-': (a, b) => (a.ab ?? 99) - (b.ab ?? 99), mp: (a, b) => cf(a, b) || (b.mp ?? -99) - (a.mp ?? -99), rabat: (a, b) => b.dl - a.dl, aar: (a, b) => (a.y || 9999) - (b.y || 9999), shops: (a, b) => cf(a, b) || b.ps - a.ps || shopPrice(a) - shopPrice(b) }[F.sort] || ((a, b) => cf(a, b) || b.ps - a.ps);
    understood.replaceChildren(...(F.q.trim() && (P.chips.length > P.words.length || P.fixed.length) ? [h('span.muted', 'Søgningen forstås som: '), P.chips.map(c => h('span.chip', c)), P.fixed.length ? h('span.small.muted', ' · stavet ' + P.fixed.map(([a, b]) => `"${b}" (ikke "${a}")`).join(', ')) : null].flat().filter(Boolean) : []));
    L.sort(S);
    count.textContent = plural(L.length, 'øl', 'øl');
    res.replaceChildren(L.length ? pageList(L, { mp: F.sort === 'mp', shop: F.butik || null }) : empty('Ingen øl', 'Prøv at løsne filtrene.', h('p.small', h('a', { href: '#/smag/fri', onclick: () => { window.__sipFrom = 'fri'; } }, 'Drikker du en øl, Ølish ikke har? Smag den alligevel →'))));
  }
  draw();
}
function pageList(L, opts = {}) {
  const box = h('div.card', { style: { padding: 0, overflow: 'hidden' } }); let n = 0;
  const more = h('div', { style: { textAlign: 'center', padding: '12px' } }, h('button.btn', { type: 'button', onclick: () => step() }, 'Vis 50 mere'));
  const step = () => { L.slice(n, n + 50).forEach(w => box.insertBefore(beerRow(w, opts), more)); n += 50; more.hidden = n >= L.length; };
  box.append(more); step();
  // uendelig scroll
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting && n < L.length) step(); }), { rootMargin: '600px' }); io.observe(more);
  return box;
}
