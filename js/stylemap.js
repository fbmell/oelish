// Stilkort over ølstilene (fanen Stilarter): bitterhed, syre eller ristet malt mod krop.
// Stilene har heltalsværdier (1–5), så mange deler punkt; de pakkes i tætte klynger med d3-force i stedet for at ligge oven i hinanden.
// Prikkens størrelse viser antal øl i butikkerne, og de mest udbredte stile får navn direkte på kortet (uden overlap).
// Tryk/klik på en stil viser et kort med struktur, aromaer, lignende stile (forbundet med streger), 👍/👎 og links.
// Tegnes i containerens egen bredde, så tekst og prikker er læselige på mobil, og tegnes om, når bredden ændrer sig.
import { h, svgEl, structBars, typeDot, TYPES } from './ui.js';
import { D } from './data.js';
import { likeBtns } from './comp.js';
import { needD3 } from './lib/libs.js';
import * as store from './store.js';

let measureCtx = null; const tw = (s, font) => { measureCtx = measureCtx || document.createElement('canvas').getContext('2d'); measureCtx.font = font; return measureCtx.measureText(s).width; };
const VIEWS = {
  bitter: { label: 'Bitterhed × krop', x: 'bitter', xName: 'Bitterhed', ticks: ['mild', 'middel', 'bitter'], corners: ['Fyldig og sød', 'Fyldig og bitter', 'Let og mild', 'Let og bitter'] },
  acid: { label: 'Syre × krop', x: 'acid', xName: 'Syre', ticks: ['ingen', 'middel', 'høj'], corners: ['Fyldig og rund', 'Fyldig og syrlig', 'Let og mild', 'Let og sur'] },
  roast: { label: 'Ristet × krop', x: 'roast', xName: 'Ristet malt', ticks: ['lys', 'middel', 'sort'], corners: ['Fyldig og lys', 'Fyldig og ristet', 'Let og lys', 'Let og ristet'] },
};
let state = { view: 'bitter', sel: null };

// opts: { stile (efter typefilteret), hits: Set af id'er, der matcher søgningen (eller null), cnt: {id: antal øl} }
export function styleMap(opts) {
  needD3(); const wrap = h('div.sm');
  const head = h('div.sm-head');
  const stage = h('div.sm-stage'), card = h('div.sm-card');
  wrap.append(head, h('div.sm-body', stage, card));
  const viewSeg = h('div.seg', Object.entries(VIEWS).map(([k, v]) => h('button' + (state.view === k ? '.on' : ''), { type: 'button', onclick: () => { state.view = k; viewSeg.querySelectorAll('button').forEach((b, i) => b.classList.toggle('on', Object.keys(VIEWS)[i] === k)); redraw(); } }, v.label)));
  head.append(h('div', h('h3', { style: { margin: 0 } }, 'Stilkort'), h('div.small.muted', 'Hvor stilene ligger i krop, bitterhed, syre og ristet malt. Tryk på en stil.')), viewSeg);
  const legend = h('div.sm-legend', ...Object.entries(TYPES).map(([k, t]) => h('span', h('i.dot.t-' + k), t)), h('span', 'Større prik = flere øl i butikkerne'), h('span', h('i.sm-like'), 'Kan lide'));
  wrap.append(legend);
  let lastW = 0, selectFn = id => { state.sel = id; }, repaint = () => {};
  const ro = new ResizeObserver(() => { if (!wrap.isConnected && lastW) { ro.disconnect(); return; } const w = Math.round(stage.clientWidth); if (w && Math.abs(w - lastW) > 20) { lastW = w; draw(w); } });
  ro.observe(stage);
  function redraw() { if (lastW) draw(lastW); }

  function draw(W) {
    const d3 = window.d3; if (!d3) { draw.n = (draw.n || 0) + 1; if (draw.n < 80) setTimeout(() => draw(W), 100); else stage.replaceChildren(h('p.muted.small', { style: { padding: '18px' } }, 'Stilkortet kunne ikke indlæses (det kræver forbindelse til jsdelivr.net første gang).')); return; }
    if (VIEWS[state.view].only && !opts.stile.some(g => g.color === VIEWS[state.view].only)) state.view = 'bitter'; // fx kun hvide valgt: tannin giver ingen mening
    const V = VIEWS[state.view];
    viewSeg.querySelectorAll('button').forEach((b, i) => b.classList.toggle('on', Object.keys(VIEWS)[i] === state.view));
    const gs = opts.stile.filter(g => !V.only || g.color === V.only);
    const mob = W < 560;
    const H = mob ? Math.round(Math.min(W * 1.35, 600)) : Math.round(Math.min(560, Math.max(420, W * .62)));
    const m = { l: mob ? 24 : 62, r: 10, t: 12, b: mob ? 34 : 38 };
    const X = v => m.l + (v - .5) / 5 * (W - m.l - m.r), Y = v => H - m.b - (v - .5) / 5 * (H - m.t - m.b);
    const svg = svgEl('svg', { viewBox: `0 0 ${W} ${H}`, width: W, height: H, role: 'img', 'aria-label': 'Stilene efter ' + V.xName.toLowerCase() + ' og krop' });
    // felter (fire hjørner) og gitter
    const cx = X(3), cy = Y(3);
    [[m.l, m.t, cx - m.l, cy - m.t, 'q1'], [cx, m.t, W - m.r - cx, cy - m.t, 'q2'], [m.l, cy, cx - m.l, H - m.b - cy, 'q3'], [cx, cy, W - m.r - cx, H - m.b - cy, 'q4']]
      .forEach(([x, y, w, hh, c]) => svg.append(svgEl('rect', { x, y, width: w, height: hh, class: 'sm-q ' + c })));
    for (let i = 0; i <= 5; i++) svg.append(svgEl('line', { x1: X(i + .5), x2: X(i + .5), y1: m.t, y2: H - m.b, class: 'sm-grid' }), svgEl('line', { x1: m.l, x2: W - m.r, y1: Y(i + .5), y2: Y(i + .5), class: 'sm-grid' }));
    const fs = mob ? 11 : 12;
    [[V.corners[0], m.l + 8, m.t + 16, 'start'], [V.corners[1], W - m.r - 8, m.t + 16, 'end'], [V.corners[2], m.l + 8, H - m.b - 8, 'start'], [V.corners[3], W - m.r - 8, H - m.b - 8, 'end']]
      .forEach(([t, x, y, a]) => svg.append(svgEl('text', { x, y, 'text-anchor': a, class: 'sm-corner', 'font-size': fs }, t)));
    [1, 3, 5].forEach((v, i) => { svg.append(svgEl('text', { x: X(v), y: H - m.b + 15, 'text-anchor': 'middle', class: 'sm-tick' }, V.ticks[i])); });
    if (!mob) [[1, 'let'], [3, 'middel'], [5, 'fyldig']].forEach(([v, t]) => svg.append(svgEl('text', { x: m.l - 8, y: Y(v) + 4, 'text-anchor': 'end', class: 'sm-tick' }, t)));
    svg.append(svgEl('text', { x: (W + m.l) / 2, y: H - 4, 'text-anchor': 'middle', class: 'sm-axis' }, V.xName + ' →'));
    svg.append(svgEl('text', { x: mob ? 14 : 13, y: (H - m.b + m.t) / 2, 'text-anchor': 'middle', class: 'sm-axis', transform: `rotate(-90 ${mob ? 14 : 13} ${(H - m.b + m.t) / 2})` }, 'Krop →'));
    // prikker: pakkes i klynger omkring deres punkt
    const sc = mob ? .85 : 1;
    const nodes = gs.map(g => ({ g, tx: X(g[V.x] || 1), ty: Y(g.body || 1), r: (4.2 + Math.min(8.5, Math.sqrt(opts.cnt[g.id] || 0) * .5)) * sc }));
    nodes.forEach((n, i) => { n.x = n.tx + Math.cos(i * 2.4) * 3; n.y = n.ty + Math.sin(i * 2.4) * 3; }); // fast udgangspunkt → samme layout hver gang
    const sim = d3.forceSimulation(nodes).force('x', d3.forceX(n => n.tx).strength(.18)).force('y', d3.forceY(n => n.ty).strength(.18)).force('c', d3.forceCollide(n => n.r + 1.6).iterations(3)).stop();
    for (let i = 0; i < 260; i++) sim.tick();
    nodes.forEach(n => { n.x = Math.max(m.l + n.r, Math.min(W - m.r - n.r, n.x)); n.y = Math.max(m.t + n.r, Math.min(H - m.b - n.r, n.y)); });
    const byId = Object.fromEntries(nodes.map(n => [n.g.id, n]));
    const links = svgEl('g', { class: 'sm-links' }); svg.append(links);
    const dotG = svgEl('g'); svg.append(dotG);
    const lblG = svgEl('g', { class: 'sm-lbls' }); svg.append(lblG);
    for (const n of nodes) {
      const lk = store.likeOf('stile', n.g.id);
      const el = svgEl('g', { class: 'sm-dot' + ' t-' + n.g.color + (lk > 0 ? ' liked' : lk < 0 ? ' disliked' : ''), transform: `translate(${n.x.toFixed(1)},${n.y.toFixed(1)})`, tabindex: 0, role: 'button', 'aria-label': n.g.name });
      el.append(svgEl('circle', { r: Math.max(n.r, 11), class: 'hit' }), svgEl('circle', { r: n.r + 4, class: 'ring' }), svgEl('circle', { r: n.r, class: 'dot' }));
      el.addEventListener('click', e => { e.stopPropagation(); select(n.g.id); });
      el.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); select(n.g.id); } });
      el.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') { hover = n.g.id; labels(); } });
      el.addEventListener('pointerleave', () => { if (hover) { hover = null; labels(); } });
      n.el = el; dotG.append(el);
    }
    svg.addEventListener('click', () => select(null));
    let hover = null;
    const FONT = `600 ${mob ? 11 : 12}px Inter, system-ui, sans-serif`;
    // navne: valgt stil og dens lignende først, så dem med flest øl; højre/venstre/over/under prikken, uden overlap
    function labels() {
      lblG.replaceChildren();
      const sim3 = state.sel && byId[state.sel] ? (D.stil[state.sel].similar || []).slice(0, 3).map(x => x[0]).filter(id => byId[id]) : [];
      const placed = nodes.map(n => [n.x - n.r, n.y - n.r, n.x + n.r, n.y + n.r]);
      const hit = id => !opts.hits || opts.hits.has(id);
      const prio = n => (n.g.id === state.sel ? 1e9 : 0) + (n.g.id === hover ? 1e9 : 0) + (sim3.includes(n.g.id) ? 1e8 : 0) + (opts.hits && opts.hits.has(n.g.id) ? 1e7 : 0) + (opts.cnt[n.g.id] || 0);
      const want = nodes.filter(n => hit(n.g.id) || n.g.id === state.sel || n.g.id === hover).sort((a, b) => prio(b) - prio(a));
      for (const n of want) {
        const w = tw(n.g.name, FONT), hh = mob ? 13 : 14, rr = n.r + 3;
        const must = n.g.id === state.sel || n.g.id === hover || sim3.includes(n.g.id);
        const cands = [[n.x + rr, n.y - hh / 2, n.x + rr + w, n.y + hh / 2, 'start', n.x + rr], [n.x - rr - w, n.y - hh / 2, n.x - rr, n.y + hh / 2, 'end', n.x - rr],
          [n.x - w / 2, n.y - rr - hh, n.x + w / 2, n.y - rr, 'middle', n.x], [n.x - w / 2, n.y + rr, n.x + w / 2, n.y + rr + hh, 'middle', n.x]];
        let pick = null;
        for (const b of cands) { if (b[0] < 1 || b[2] > W - 1 || b[1] < 1 || b[3] > H - 1) continue; const self = [n.x - n.r, n.y - n.r, n.x + n.r, n.y + n.r]; if (!placed.some(q => q !== undefined && !(q[0] === self[0] && q[1] === self[1]) && !(b[2] < q[0] || b[0] > q[2] || b[3] < q[1] || b[1] > q[3]))) { pick = b; break; } }
        // skal vises (valgt, peget på, lignende): den plads, der overlapper mindst
        if (!pick && must) { const ov = b => placed.reduce((a, q) => a + Math.max(0, Math.min(b[2], q[2]) - Math.max(b[0], q[0])) * Math.max(0, Math.min(b[3], q[3]) - Math.max(b[1], q[1])), 0); pick = cands.filter(b => b[0] >= 1 && b[2] <= W - 1).sort((a, b) => ov(a) - ov(b))[0] || cands[0]; }
        if (!pick) continue;
        placed.push(pick.slice(0, 4));
        lblG.append(svgEl('text', { x: pick[5], y: (pick[1] + pick[3]) / 2 + 4, 'text-anchor': pick[4], class: 'sm-lbl' + (must ? ' strong' : '') }, n.g.name));
      }
    }
    function paint() {
      const s = state.sel && byId[state.sel] ? state.sel : null;
      const sim3 = s ? (D.stil[s].similar || []).slice(0, 3).map(x => x[0]).filter(id => byId[id]) : [];
      for (const n of nodes) {
        n.el.classList.toggle('sel', n.g.id === s); n.el.classList.toggle('near', sim3.includes(n.g.id));
        n.el.classList.toggle('dim', !!((s && n.g.id !== s && !sim3.includes(n.g.id)) || (opts.hits && !opts.hits.has(n.g.id) && n.g.id !== s)));
      }
      links.replaceChildren(...sim3.map(id => svgEl('line', { x1: byId[s].x, y1: byId[s].y, x2: byId[id].x, y2: byId[id].y })));
      labels(); renderCard();
    }
    function select(id) { state.sel = id; paint(); if (id && mob) card.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }
    selectFn = select; repaint = paint;
    stage.replaceChildren(svg);
    paint();
  }

  function renderCard() {
    const g = state.sel && D.stil[state.sel];
    if (!g) { card.replaceChildren(h('div.sm-empty', h('b', 'Tryk på en stil'), h('p.small.muted', 'Så ser du dens struktur, typiske aromaer, hvilke stile den minder om, og øllene i butikkerne. Med 👍 bliver dine forslag bedre.'))); card.classList.add('empty'); return; }
    card.classList.remove('empty');
    const n = opts.cnt[g.id] || 0;
    const sims = (g.similar || []).slice(0, 3).map(x => D.stil[x[0]]).filter(Boolean);
    card.replaceChildren(...[
      h('button.iconbtn.sm-x', { type: 'button', 'aria-label': 'Luk', html: '&times;', onclick: () => selectFn(null) }),
      h('div.c', typeDot(g.color), h('h3', { style: { margin: 0 } }, g.name)),
      g.origin ? h('div.small.muted', g.origin) : null,
      structBars(g),
      g.aromas && g.aromas.length ? h('div.chips', { style: { marginTop: '8px' } }, g.aromas.slice(0, 5).map(a => h('span.chip', a))) : null,
      sims.length ? h('div.small', { style: { marginTop: '10px' } }, h('b', 'Minder om: '), sims.map((x, i) => [i ? ', ' : '', h('a', { href: '#', onclick: e => { e.preventDefault(); selectFn(x.id); } }, x.name)])) : null,
      h('div.sm-acts', likeBtns('stile', g.id), h('a.btn.sm.pri', { href: '#/stil/' + g.id }, 'Om stilen →'), n ? h('a.btn.sm', { href: '#/alle?g=' + g.id }, `${n} øl`) : null)].filter(x => x != null && x !== false));
  }
  // 👍/👎 på kortet: prikken får ring eller dæmpes med det samme
  card.addEventListener('click', e => { if (e.target.closest('.seg')) setTimeout(redraw, 0); });
  wrap.update = o => { opts = Object.assign(opts, o); redraw(); };
  return wrap;
}
