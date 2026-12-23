// Fælles filterpanel (Tilbud og Bedste køb – samme felter som på Øl): søgning, type, pris fra–til, land, egn, stil, butik (med antal
// øl), holdbarhed og "vis kun". items = [{w, p, s}] (øl, pris pr. stk., butik); samme øl kan stå flere gange (én pr. butik).
// Land/region/stil/type/butik er facetter: de viser kun det, der findes med de andre filtre. Valgene gemmes i adressen.
import { h, TYPES, typeDot } from './ui.js';
import { D } from './data.js';
import { setQuery } from './nav.js';
import { parseQuery, matchBeers, regionSet, FLAG } from './lib/search.js';

export const FLAGS = [['md', 'Med medalje'], ['trap', 'Trappist'], ['ba', 'Fadlagret'], ['oko', 'Økologisk'], ['glu', 'Glutenfri'], ['alkfri', 'Alkoholfri'], ['stor', 'Store flasker (70 cl og op)']];
export const DW_OPTS = [['', 'Alle'], ['frisk', 'Skal drikkes frisk'], ['gem', 'Kan gemmes']];
export const dwOk = (w, v) => !v || !!w.dw && (v === 'frisk') === (w.dw[2] === 'f');
export const flagsOk = (w, F) => FLAGS.every(([k]) => !F[k] || FLAG[k](w));
export function makeFilter(q, items, onChange, o = {}) {
  const extra = o.extra || []; // [{key, label, test(w)}] – ekstra "vis kun"-afkrydsninger (fx Virkelig gode tilbud)
  const F = { q: '', t: '', co: '', r: '', g: '', pmin: '', pmax: '', butik: '', dw: '', md: '', trap: '', ba: '', glu: '', oko: '', alkfri: '', stor: '' }; for (const x of extra) F[x.key] = '';
  for (const k of Object.keys(F)) if (q[k] != null) F[k] = String(q[k]);
  let last = '';
  const fsel = (key, ph) => { const s = h('select.input', { onchange: () => { F[key] = s.value; last = key; run(); } }); s._ph = ph; return s; };
  const coSel = fsel('co', 'Alle lande'), rSel = fsel('r', 'Alle egne'), gSel = fsel('g', 'Alle stile'), sSel = fsel('butik', 'Alle butikker');
  const fill = (s, list, cur) => {
    if (cur && !list.some(x => x[0] === cur)) list = [[cur, (D.country[cur] || D.region[cur] || D.stil[cur] || D.shop[cur] || { name: cur }).name, 0], ...list];
    s.replaceChildren(h('option', { value: '' }, s._ph), ...list.map(([v, t, n]) => h('option', { value: v, selected: cur === v }, `${t} (${n})`)));
  };
  const chipEls = {};
  const text = h('input.input', { type: 'search', placeholder: 'Fx "imperial stout under 80 kr"', value: F.q, oninput: () => { F.q = text.value; run(); } });
  const types = h('div.chips', Object.entries(TYPES).map(([k, t]) => { const b = h('button.chip' + (F.t.split(',').includes(k) ? '.sel' : ''), { type: 'button', onclick: () => { const s = new Set(F.t.split(',').filter(Boolean)); s.has(k) ? s.delete(k) : s.add(k); F.t = [...s].join(','); b.classList.toggle('sel'); last = 't'; run(); } }, typeDot(k), t); chipEls[k] = b; return b; }));
  const num = (key, ph) => h('input.input', { type: 'number', min: 0, placeholder: ph, value: F[key], oninput: e => { F[key] = e.target.value; run(); } });
  const chk = (key, label) => h('label', { style: { display: 'flex', gap: '8px', alignItems: 'center', fontSize: '14px' } }, h('input', { type: 'checkbox', checked: !!F[key], onchange: e => { F[key] = e.target.checked ? '1' : ''; run(); } }), label);
  const dwSel = h('select.input', { onchange: e => { F.dw = e.target.value; run(); } }, DW_OPTS.map(([v, t]) => h('option', { value: v, selected: F.dw === v }, t)));
  const aside = h('aside.filters',
    h('div.fgroup', h('h4', o.search || 'Søg'), text),
    h('button.btn.sm.filters-toggle', { type: 'button', onclick: e => { const a = e.target.closest('.filters'); a.classList.toggle('open'); e.target.textContent = a.classList.contains('open') ? 'Skjul filtre' : 'Flere filtre'; } }, 'Flere filtre'),
    h('div.fgroup', h('h4', 'Type'), types),
    h('div.fgroup', h('h4', o.price || 'Pris pr. stk. (kr.)'), h('div.range2', num('pmin', 'fra'), num('pmax', 'til'))),
    h('div.fgroup', h('h4', 'Land'), coSel),
    h('div.fgroup', h('h4', 'Egn'), rSel),
    h('div.fgroup', h('h4', 'Stil'), gSel),
    h('div.fgroup', h('h4', 'Butik'), sSel),
    h('div.fgroup', h('h4', 'Holdbarhed'), dwSel),
    h('div.fgroup', h('h4', 'Vis kun'), h('div', { style: { display: 'flex', flexDirection: 'column', gap: '6px' } }, ...FLAGS.map(([k, t]) => chk(k, t)), ...extra.map(x => chk(x.key, x.label)))),
    ...(o.groups || []),
    h('button.btn.sm', { type: 'button', onclick: () => { location.hash = o.reset || location.hash.split('?')[0]; } }, 'Nulstil filtre'));
  let ok = () => true, kept = new Set();
  function run() {
    const P = parseQuery(F.q, D), ft = new Set(F.t.split(',').filter(Boolean));
    const ws = [...new Set(items.map(x => x.w))];
    const txt = new Set(matchBeers(ws, Object.assign({}, P, { t: new Set(), co: '', r: '', gs: null }), D, {}));
    const pmin = +F.pmin || P.pmin || 0, pmax = +F.pmax || P.pmax || 0;
    const base = items.filter(x => txt.has(x.w) && (!pmin || x.p >= pmin) && (!pmax || x.p <= pmax) && flagsOk(x.w, F) && extra.every(e => !F[e.key] || e.test(x.w)) && dwOk(x.w, F.dw));
    let fac;
    const facets = () => {
      const t = ft.size ? ft : P.t, co = F.co || P.co, r = F.r || P.r, gs = F.g ? new Set([F.g]) : P.gs, rs = r ? regionSet(D, r) : null;
      const pr = { t: t.size ? x => t.has(x.w.c) : null, co: co ? x => x.w.co === co : null, r: rs ? x => rs.has(x.w.r) : null, g: gs ? x => x.w.g.some(g => gs.has(g)) : null, butik: F.butik ? x => x.s === F.butik : null };
      const without = (...ks) => base.filter(x => Object.entries(pr).every(([k, f]) => ks.includes(k) || !f || f(x)));
      const tally = (L, f) => { const m = {}; for (const x of L) for (const v of [].concat(f(x))) if (v) (m[v] = m[v] || new Set()).add(x.w); return Object.fromEntries(Object.entries(m).map(([k, S]) => [k, S.size])); };
      return { pr, n: { t: tally(without('t'), x => x.w.c), co: tally(without('co', 'r'), x => x.w.co), r: tally(without('r'), x => x.w.r), g: tally(without('g'), x => x.w.g), butik: tally(without('butik'), x => x.s) } };
    };
    fac = facets();
    const rN = id => [...regionSet(D, id)].reduce((a, x) => a + (fac.n.r[x] || 0), 0);
    if (['t', 'co', 'r', 'g', 'butik'].includes(last)) for (let i = 0; i < 4; i++) {
      const dead = ['r', 'g', 'co', 'butik'].find(k => k !== last && F[k] && !(k === 'r' ? rN(F.r) : fac.n[k][F[k]]));
      if (!dead) break; F[dead] = ''; fac = facets();
    }
    last = '';
    fill(coSel, D.countries.filter(c => fac.n.co[c.id]).sort((a, b) => fac.n.co[b.id] - fac.n.co[a.id]).map(c => [c.id, c.name, fac.n.co[c.id]]), F.co);
    fill(rSel, D.regions.map(r => [r.id, r.name, rN(r.id)]).filter(x => x[2]).sort((a, b) => a[1].localeCompare(b[1], 'da')), F.r);
    fill(gSel, D.stile.filter(g => fac.n.g[g.id]).sort((a, b) => a.name.localeCompare(b.name, 'da')).map(g => [g.id, g.name, fac.n.g[g.id]]), F.g);
    fill(sSel, Object.keys(fac.n.butik).map(s => [s, (D.shop[s] || {}).name || s, fac.n.butik[s]]).sort((a, b) => a[1].localeCompare(b[1], 'da')), F.butik);
    for (const [k, b] of Object.entries(chipEls)) { const on = ft.has(k); b.disabled = !on && !fac.n.t[k]; }
    const keep = new Set(base);
    ok = (w, p, s) => { const x = { w, p, s }; return txt.has(w) && (!pmin || p >= pmin) && (!pmax || p <= pmax) && flagsOk(w, F) && extra.every(e => !F[e.key] || e.test(w)) && dwOk(w, F.dw) && Object.values(fac.pr).every(f => !f || f(x)); };
    const qq = {}; for (const [k, v] of Object.entries(F)) if (v) qq[k] = v; for (const k of o.keepQuery || []) if (q[k] != null && q[k] !== '') qq[k] = q[k]; if (o.query) Object.assign(qq, o.query()); setQuery(qq);
    kept = new Set(base.filter(x => Object.values(fac.pr).every(f => !f || f(x))).map(x => x.w));
    onChange();
  }
  return { aside, run, ok: (w, p, s) => ok(w, p, s), beers: () => kept, F };
}

