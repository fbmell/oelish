// Bedste køb: hver prik er en øl på lager. x = laveste pris pr. liter (logaritmisk), y = styrke. En øl er et bedste køb, når den koster
// mindst 15 % under det typiske for sin stil, styrke og størrelse (w.xp fra scrape/assemble.mjs, w.mp i js/lib/price.js).
import { h, kr, svgEl, TYPES, empty, ICONS } from '../ui.js';
import { D, beers, deals, beerName, countryName, youngHistory } from '../data.js';
import { beerList, noPrices, qtySeg } from '../comp.js';
import { price, perLiter as unit } from '../lib/price.js';
import { needD3 } from '../lib/libs.js';
import { makeFilter } from '../filters.js';

const COL = Object.fromEntries(Object.keys(TYPES).map(k => [k, `var(--t-${k})`]));
const GOOD = 15; // et bedste køb koster mindst 15 % under det typiske for stil, styrke og størrelse
const isBest = w => w.mp != null && w.mp >= GOOD && (w.s & 1);
const pc = x => String(Math.round(x * 10) / 10).replace('.', ',');

export async function render(el, args, q) {
  el.dataset.title = 'Bedste køb';
  needD3(); const ws = await beers();
  el.append(h('h1', 'Bedste køb'),
    h('p.lede', 'Stærke og fadlagrede øl koster mere at brygge, så en god pris afhænger af, hvad det er for en øl. Hver prik er en øl på lager: pris pr. liter hen ad, styrke op ad. De tydelige prikker koster mindst 15 % mindre end andre øl af samme stil, styrke og størrelse.'));
  if (!ws.length) { el.append(noPrices()); return; }
  const all = ws.filter(w => w.xp && price(w) > 0 && w.z && w.ab && (w.s & 1) && !w.o.includes('zca')); // øl på lager med kendt stil, styrke og størrelse
  if (!all.length) { el.append(empty('Ingen øl at sammenligne endnu', 'Kig igen efter næste opdatering.')); return; }

  // samme filterpanel som Øl og Tilbud; én post pr. butik med øllen på lager (så butik-filteret tæller rigtigt),
  // prisen er den laveste stykpris ved det valgte antal; prikkens x er den samme pris pr. liter
  let only = !!q.kun;
  const dealIds = new Set((await deals()).map(d => d.id));
  const items = all.flatMap(w => (w.sh && w.sh.length ? w.sh : [[null]]).map(([s]) => ({ w, p: price(w), s })));
  const cbOnly = h('input', { type: 'checkbox', checked: only, onchange: e => { only = e.target.checked; flt.run(); } });
  const flt = makeFilter(q, items, () => draw(), {
    search: 'Søg blandt øllene', price: 'Pris pr. stk. (kr.)', reset: '#/bedste-koeb',
    extra: [{ key: 'tilbud', label: youngHistory() ? 'Prisfald' : 'Virkelig gode tilbud', test: w => dealIds.has(w.id) }],
    groups: [h('div.fgroup', h('label.small', { style: { display: 'flex', gap: '8px', alignItems: 'center' } }, cbOnly, ' Vis kun bedste køb'))],
    query: () => only ? { kun: 1 } : {} });
  const types = Object.keys(TYPES).filter(x => all.some(w => w.c === x));
  const count = h('p.small.muted');
  const chartBox = h('div.card.vq-chart');
  const tip = h('div.vq-tip', { hidden: true });
  const best = h('div');
  const main = h('div', qtySeg(), count, chartBox, best,
    h('details.small.muted', { style: { marginTop: '18px' } }, h('summary', 'Sådan er det regnet'),
      h('p', 'Prisen er den laveste stykpris blandt butikkerne med øllen på lager for det antal, du har valgt øverst (1, 6 eller 12), regnet om til kroner pr. liter.'),
      h('p', 'Den typiske pris er en ret linje gennem alle øl af samme type: logaritmen til literprisen mod styrken, med et tillæg for stilen (en geuze koster mere end en berliner weisse) og for størrelsen (små flasker er dyrere pr. liter). Procenten viser, hvor langt øllen ligger under.'),
      h('p', 'Kun øl med kendt stil, styrke og størrelse er med. En lav pris siger intet om, hvor god øllen er – se efter medaljer, og læs om stilen. Er en pris usandsynligt lav, så tjek hos butikken; Ølish kan have læst størrelsen forkert.')));
  el.append(h('div.beers-layout', flt.aside, main), tip);

  function draw() {
    const K = flt.beers(); const L = all.filter(w => K.has(w) && (!only || isBest(w)));
    const ys = w => w.ab;
    count.textContent = `${kr(L.length)} af ${kr(all.length)} øl` + (L.length > 3500 ? ' – grafen viser de 3.500, der findes i flest butikker' : '');
    const P = L.length > 3500 ? [...L].sort((a, b) => isBest(b) - isBest(a) || b.ps - a.ps).slice(0, 3500) : L;
    if (!P.length) { chartBox.replaceChildren(h('p.muted', { style: { padding: '24px' } }, 'Ingen øl med dette filter.')); best.replaceChildren(); return; }
    const d3 = window.d3;
    if (!d3) { draw.n = (draw.n || 0) + 1; if (draw.n < 80) setTimeout(draw, 100); else { chartBox.replaceChildren(h('p.muted', { style: { padding: '24px' } }, 'Grafen kunne ikke indlæses (den kræver forbindelse til jsdelivr.net første gang). Listen nedenfor virker.')); bestList(L); } return; }
    const W = Math.max(300, Math.min(1180, (chartBox.clientWidth || Math.min(window.innerWidth, 1200)) - 20)), H = Math.round(Math.min(600, Math.max(320, W * (W < 600 ? 1.3 : 0.55))));
    const mob = W < 600;
    const m = { l: 44, r: 12, t: 14, b: 38 };
    const xs = P.map(w => unit(w)), yv = P.map(ys);
    const x0 = Math.max(15, Math.min(...xs) * 0.9), x1 = Math.max(...xs) * 1.1;
    const y0 = Math.floor(Math.max(0, Math.min(...yv) - 0.5)), y1 = Math.ceil(Math.max(...yv) + 0.5);
    const sx = d3.scaleLog().domain([x0, x1]).range([m.l, W - m.r]), sy = d3.scaleLinear().domain([y0, Math.max(y0 + 1, y1)]).range([H - m.b, m.t]);
    const svg = svgEl('svg', { viewBox: `0 0 ${W} ${H}`, class: 'vq-svg', role: 'img', 'aria-label': 'Pris pr. liter mod styrke' });
    const clipId = 'vqclip' + Math.random().toString(36).slice(2, 7);
    svg.append(svgEl('defs', {}, svgEl('clipPath', { id: clipId }, svgEl('rect', { x: m.l, y: m.t, width: W - m.l - m.r, height: H - m.t - m.b }))));
    const gridG = svgEl('g'), expL = svgEl('polyline', { class: 'vq-exp', 'clip-path': `url(#${clipId})` });
    const dotWrap = svgEl('g', { 'clip-path': `url(#${clipId})` }), dotG = svgEl('g'), lblG = svgEl('g', { 'clip-path': `url(#${clipId})`, class: 'vq-lbls' });
    dotWrap.append(dotG); // prikkerne ligger på grundskalaen; zoom/træk er én transform på gruppen (hurtigt på telefoner)
    svg.append(gridG, expL, dotWrap, lblG,
      svgEl('text', { x: W - m.r, y: H - 4, class: 'vq-lab', 'text-anchor': 'end' }, 'Laveste pris pr. liter (kr., logaritmisk)'),
      svgEl('text', { x: 12, y: m.t + 4, class: 'vq-lab', transform: `rotate(-90 12 ${m.t + 4})`, 'text-anchor': 'end' }, 'Styrke (% alkohol)'));
    const ft = flt.F.t.split(',').filter(Boolean); const f = ft.length === 1 && D.meta && D.meta.reg && D.meta.reg[ft[0]]; // linjen for det typiske vises, når én type er valgt
    // prikker (de bedste købs prikker øverst)
    const order = P.map((w, i) => ({ w, px: xs[i], py: yv[i] })).sort((a, b) => (a.w.mp ?? -99) - (b.w.mp ?? -99));
    const touch = window.matchMedia && matchMedia('(hover: none)').matches;
    for (const d of order) {
      d.r0 = (Math.min(6, 2.6 + (d.w.ps || 1) * 0.5) + (d.w.md ? .8 : 0)) * (mob ? 0.75 : 1);
      d.el = svgEl('circle', { cx: sx(d.px).toFixed(1), cy: sy(d.py).toFixed(1), r: d.r0.toFixed(2), fill: COL[d.w.c] || 'var(--muted)', class: 'vq-pt' + (isBest(d.w) ? '' : ' out') });
      d.el.addEventListener('mouseenter', e => { if (!touch) show(e, d.w, d.px, d.py); }); d.el.addEventListener('mouseleave', () => { if (!touch) tip.hidden = true; });
      // telefon: tryk viser øllen (med link); computer: klik åbner øllen
      d.el.addEventListener('click', e => { e.stopPropagation(); if (touch) show(e, d.w, d.px, d.py, true); else location.hash = '#/oel/' + d.w.id; });
      dotG.append(d.el);
    }
    // aksernes mærker: "pæne" priser, tyndet ud efter pladsen
    const NICE = [10, 15, 20, 25, 30, 40, 50, 60, 75, 100, 125, 150, 175, 200, 250, 300, 400, 500, 600, 750, 1000, 1250, 1500, 2000, 2500, 3000, 4000, 5000, 7500, 10000, 15000, 20000, 30000, 50000];
    let T = d3.zoomIdentity;
    let lastGrow = 0, lblT = null;
    function render(t, live) {
      T = t; const zx = t.rescaleX(sx), zy = t.rescaleY(sy), k = t.k;
      const [a, b] = zx.domain(), [c, e] = zy.domain();
      // gitter og akser
      const maxT = mob ? 5 : 9; let xt = NICE.filter(v => v >= a && v <= b);
      while (xt.length > maxT) xt = xt.filter((_, i) => i % 2 === 0);
      const span = e - c, step = span > 14 ? 2 : span > 5 ? 1 : span > 2 ? .5 : .25;
      const yt = []; for (let v = Math.ceil(c / step) * step; v <= e + 1e-9; v += step) yt.push(+v.toFixed(2));
      gridG.replaceChildren(...xt.flatMap(v => [svgEl('line', { x1: zx(v), x2: zx(v), y1: m.t, y2: H - m.b, class: 'vq-grid' }), svgEl('text', { x: zx(v), y: H - m.b + 16, class: 'vq-tick', 'text-anchor': 'middle' }, v >= 1000 ? kr(v / 1000) + 'k' : String(v))]),
        ...yt.flatMap(v => [svgEl('line', { x1: m.l, x2: W - m.r, y1: zy(v), y2: zy(v), class: 'vq-grid' }), svgEl('text', { x: m.l - 6, y: zy(v) + 4, class: 'vq-tick', 'text-anchor': 'end' }, String(v).replace('.', ','))]));
      if (f) expL.setAttribute('points', [c, (c + e) / 2, e].map(v => `${zx(Math.exp(f.a + f.b * v))},${zy(v)}`).join(' ')); else expL.removeAttribute('points');
      // prikker: samme størrelse på skærmen, lidt større når man er tæt på
      const grow = Math.min(1.8, 1 + Math.log2(k) * .22);
      dotG.setAttribute('transform', `translate(${t.x},${t.y}) scale(${k})`);
      const rk = grow / k; if (Math.abs(rk - lastGrow) / rk > .03) { lastGrow = rk; for (const d of order) d.el.setAttribute('r', (d.r0 * rk).toFixed(3)); } // radius kun, når den har ændret sig mærkbart
      for (const d of order) { d.x = zx(d.px); d.y = zy(d.py); d.r = d.r0 * grow; }
      // navne, når man er zoomet ind: de bedste køb først, uden overlap – mens man zoomer/trækker, først når bevægelsen stopper
      lblG.replaceChildren();
      clearTimeout(lblT);
      if (live) { lblT = setTimeout(() => render(T, false), 140); }
      else if (k >= 1.8) {
        const inView = order.filter(d => d.x > m.l && d.x < W - m.r && d.y > m.t && d.y < H - m.b);
        const placed = inView.map(d => [d.x - d.r, d.y - d.r, d.x + d.r, d.y + d.r]); let n = 0;
        placed.push([W - 52, 0, W, 136]); // zoomknapperne
        for (const d of [...inView].sort((p, q) => (q.w.mp ?? -99) - (p.w.mp ?? -99))) {
          if (n >= (mob ? 14 : 40)) break;
          const name = beerName(d.w); const txt = name.length > 34 ? name.slice(0, 32) + '…' : name; const w = txt.length * 5.9;
          for (const [x0b, anchor, tx] of [[d.x + d.r + 3, 'start', d.x + d.r + 3], [d.x - d.r - 3 - w, 'end', d.x - d.r - 3]]) {
            const bx2 = [x0b, d.y - 7, x0b + w, d.y + 6];
            if (bx2[0] < m.l || bx2[2] > W - m.r) continue;
            if (placed.some(q => !(bx2[2] < q[0] || bx2[0] > q[2] || bx2[3] < q[1] || bx2[1] > q[3]))) continue;
            placed.push(bx2); n++; lblG.append(svgEl('text', { x: tx, y: d.y + 4, 'text-anchor': anchor, class: 'vq-name' }, txt)); break;
          }
        }
      }
      zoomInfo.textContent = k > 1.05 ? `Zoom ${String(Math.round(k * 10) / 10).replace('.', ',')}× · ${kr(Math.round(a))}–${kr(Math.round(b))} kr./l · ${pc(c)}–${pc(e)} %` : '';
    }
    // zoom: træk for at flytte; Ctrl/⌘ + rul, knib eller dobbeltklik for at zoome; to fingre på telefonen (én finger ruller siden)
    const hint = h('div.maphint');
    const zoom = d3.zoom().scaleExtent([1, 60]).extent([[m.l, m.t], [W - m.r, H - m.b]]).translateExtent([[m.l, m.t], [W - m.r, H - m.b]])
      .filter(ev => {
        if (ev.type === 'wheel') { if (!(ev.ctrlKey || ev.metaKey)) { hint.textContent = /Mac/.test(navigator.platform) ? 'Hold ⌘ nede og rul for at zoome' : 'Hold Ctrl nede og rul for at zoome'; hint.classList.add('show'); clearTimeout(hint.t); hint.t = setTimeout(() => hint.classList.remove('show'), 1300); return false; } return true; }
        if (ev.type === 'touchstart') return ev.touches.length >= 2;
        return !ev.button;
      })
      .on('zoom', ev => render(ev.transform, true)).on('end', () => render(T, false));
    const sel = d3.select(svg); sel.call(zoom);
    svg.addEventListener('click', () => { if (touch) tip.hidden = true; });
    const to = (px0, px1, py0, py1) => { // zoom til et område (pris og styrke)
      const X0 = sx(px0), X1 = sx(px1), Y0 = sy(py1), Y1 = sy(py0); const k = Math.max(1, Math.min(60, Math.min((W - m.l - m.r) / (X1 - X0), (H - m.t - m.b) / (Y1 - Y0))));
      sel.transition().duration(500).call(zoom.transform, d3.zoomIdentity.translate((W - m.l - m.r) / 2 + m.l, (H - m.t - m.b) / 2 + m.t).scale(k).translate(-(X0 + X1) / 2, -(Y0 + Y1) / 2));
    };
    const btn = (ic, ttl, fn) => h('button.iconbtn', { type: 'button', title: ttl, 'aria-label': ttl, html: ICONS[ic], onclick: fn });
    const zoomInfo = h('span.small.muted');
    const tools2 = h('div.vq-zoom', btn('zoomin', 'Zoom ind', () => sel.transition().duration(300).call(zoom.scaleBy, 1.8)), btn('zoomout', 'Zoom ud', () => sel.transition().duration(300).call(zoom.scaleBy, 1 / 1.8)), btn('reset', 'Hele grafen', () => sel.transition().duration(400).call(zoom.transform, d3.zoomIdentity)));
    // "Zoom til bedste køb": udsnittet omkring de 25 øl øverst på listen nedenfor (længst under den typiske pris)
    const top = P.filter(isBest).sort((a, b) => b.mp - a.mp).slice(0, 25);
    const bestBtn = top.length ? h('button.btn.sm', { type: 'button', onclick: () => { const ux = top.map(w => unit(w)), uy = top.map(ys); to(Math.min(...ux) / 1.25, Math.max(...ux) * 1.25, Math.min(...uy) - .4, Math.max(...uy) + .4); } }, 'Zoom til bedste køb') : null;
    const stage = h('div.vq-stage', svg, tools2, hint);
    const legend = h('div.vq-legend.small', types.filter(x => P.some(w => w.c === x)).map(x => h('span', h('i', { style: { background: COL[x] } }), TYPES[x])), h('span.muted', 'Tydelige prikker = bedste køb · større prik = flere butikker eller en medalje' + (f ? ' · stiplet linje = det typiske' : ' · vælg én type for at se linjen for det typiske')));
    const zbar = h('div.vq-zbar', bestBtn, zoomInfo, h('span.small.muted.vq-zhelp', touch ? 'To fingre zoomer og flytter · tryk på en prik' : 'Træk for at flytte · Ctrl/⌘ + rul, knib eller dobbeltklik for at zoome'));
    chartBox.replaceChildren(zbar, stage, legend);
    render(d3.zoomIdentity);
    bestList(L);
  }
  // listen: de samme øl som de tydelige prikker, længst under det typiske først – også uden grafen
  function bestList(L) {
    const B = L.filter(isBest).sort((a, b) => b.mp - a.mp);
    best.replaceChildren(h('div.section', h('h2', 'Bedste køb'), h('p.small.muted', `${kr(B.length)} øl koster mindst ${GOOD} % under det typiske for deres stil, styrke og størrelse. Længst under først.`), B.length ? beerList(B, 40, { mp: true }) : h('p.muted', 'Ingen af de valgte øl er klart billigere end det typiske – prøv færre filtre.')));
  }
  function show(e, w, px, py, link) {
    tip.replaceChildren(...[h('b', beerName(w)), h('div.small', `${kr(price(w))} kr. · ${kr(Math.round(px))} kr. pr. liter · ${pc(py)} %`), h('div.small.muted', `${w.mp >= 0 ? w.mp + ' % under' : -w.mp + ' % over'} det typiske for ${(D.stil[w.g[0]] || {}).name || TYPES[w.c]}${w.co ? ' · ' + countryName(w.co) : ''}`),
      link ? h('a.btn.sm.pri', { href: '#/oel/' + w.id, style: { marginTop: '8px' }, onclick: () => { tip.hidden = true; } }, 'Se øllen →') : null].filter(x => x != null && x !== false));
    tip.classList.toggle('touch', !!link);
    tip.hidden = false;
    const r = e.target.getBoundingClientRect();
    tip.style.left = Math.min(window.innerWidth - 280, Math.max(8, r.left + window.scrollX + 10)) + 'px'; tip.style.top = (r.top + window.scrollY - 70) + 'px';
  }
  requestAnimationFrame(() => flt.run());
  let rt; window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { if (document.body.contains(chartBox)) draw(); }, 200); });
}
