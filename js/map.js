// Interaktivt kort (D3 + topojson fra CDN; Natural Earth via world-atlas).
// Kortet tegnes i containerens egen bredde (1 enhed = 1 skærmpixel), så navne og prikker har fast, læselig størrelse – også på mobil –
// og tegnes om, når bredden ændrer sig. Projektionen dækker hele kloden; fokus (land/region) er blot den første zoom.
// Tryk/klik på et land eller en region vælger det og viser et lille kort med stile, antal øl og links (et land zoomes der også ind på).
// Mobil: én finger ruller siden, to fingre flytter og zoomer kortet. Computer: træk for at flytte, Ctrl/⌘ + rul (eller knib på pegefladen) for at zoome.
import { h, ICONS, kr } from './ui.js';
import { D, load } from './data.js';
import { needD3 } from './lib/libs.js';
let world = null, areas = null;
async function getWorld() { if (!world) { const t = await load('geo/world-50m.json'); world = window.topojson.feature(t, t.objects.countries); world.topo = t; } return world; }
// regionsflader (tools/region_shapes.mjs: Natural Earth-departementer/-provinser, der dækker ølregionen) – id = regionens id
async function getAreas() { return areas || (areas = {}); } // Ølish har kun midtpunkter for egnene, ikke omrids

// Rektangel som punkter (undgår D3's krav til polygonernes omløbsretning)
const box = (x0, y0, x1, y1) => ({ type: 'MultiPoint', coordinates: [[x0, y0], [x1, y0], [x1, y1], [x0, y1]] });
// Lande, hvor oversøiske områder eller fjerne øer ellers trækker udsnittet skævt (Spanien og Portugal: fastlandet; Kanarieøerne og Madeira ses ved at zoome ud)
const FIT = { FR: box(-5, 42, 8.5, 51.2), US: box(-125, 25, -67, 49), NZ: box(166, -47.5, 178.8, -34.3), CL: box(-76, -56, -66, -17.5),
  ES: box(-9.4, 35.9, 4.4, 43.8), PT: box(-9.6, 36.8, -6.1, 42.2), DK: box(8, 54.5, 15.3, 57.8), GB: box(-8, 49.9, 2, 59), CA: box(-130, 41.5, -60, 60),
  AU: box(113, -44, 154, -10.5), GR: box(19.5, 34.7, 28.5, 41.8), IT: box(6.5, 36.5, 18.6, 47.1) };
// Navnepunkter, hvor tyngdepunktet ligger forkert
const LBL = { FR: [2.4, 46.7], US: [-99, 39.5], NZ: [172.5, -41.8], CL: [-71.2, -33], ES: [-3.6, 40.2], PT: [-8, 39.7], DK: [9.2, 56.1], GB: [-1.8, 52.6],
  IT: [12.6, 42.9], CA: [-101, 54], GR: [22, 39.3], HR: [15.8, 45.4], NO: [9, 61] };
const JUMPS = [['Europa', box(-10, 35.5, 30, 56.5)], ['Nordamerika', box(-125, 28, -70, 52)], ['Danmark', box(8, 54.5, 15.3, 57.8)], ['Belgien', box(2.5, 49.5, 6.4, 51.5)], ['Japan', box(129, 31, 146, 45)], ['Hele verden', null]];

let measureCtx = null; const textW = {};
function tw(s, font) { const k = font + s; if (textW[k] == null) { measureCtx = measureCtx || document.createElement('canvas').getContext('2d'); measureCtx.font = font; textW[k] = measureCtx.measureText(s).width; } return textW[k]; }
const coarse = () => window.matchMedia && matchMedia('(pointer: coarse)').matches;

// opts: {focus: 'FR' | region-id | null, height (computer), mobileRatio (højde/bredde på mobil), counts: {'co:FR': n, 'r:bayern': n}, jumps}
export async function worldMap(opts = {}) {
  if (!(await needD3())) return h('div.card.muted.small', { style: { padding: '18px' } }, 'Kortet kunne ikke indlæses (det kræver forbindelse til jsdelivr.net første gang). Resten af siden virker.');
  const d3 = window.d3;
  const [geo, AREA] = await Promise.all([getWorld(), getAreas()]);
  const counts = opts.counts || {};
  const byNum = Object.fromEntries(D.countries.map(c => [c.num, c]));
  const focusC = opts.focus && D.country[opts.focus], focusR = opts.focus && D.region[opts.focus];
  const focusCo = focusC ? focusC.id : focusR ? focusR.co : null;
  // øl pr. region inkl. underregioner (prikkens størrelse)
  const rc = {}; for (const r of D.regions) { rc[r.id] = (rc[r.id] || 0) + (counts['r:' + r.id] || 0); if (r.parent) rc[r.parent] = (rc[r.parent] || 0) + (counts['r:' + r.id] || 0); }
  const regs = D.regions.filter(r => r.lat != null);
  const coFeat = {}; for (const f of geo.features) if (byNum[+f.id]) coFeat[byNum[+f.id].id] = f;

  const wrap = h('div.mapwrap');
  const stage = h('div.mapstage');
  const tip = h('div.maptip'), hint = h('div.maphint'), card = h('div.mapcard', { hidden: true, role: 'dialog', 'aria-live': 'polite' });
  wrap.append(stage);
  // Flag for øl i kælderen (opts.cellar = { r: {region: flasker}, co: {land: flasker} }) – slås til og fra, valget huskes
  const CF = opts.cellar && (Object.keys(opts.cellar.r).length || Object.keys(opts.cellar.co).length) ? opts.cellar : null;
  const flagOn = () => { try { return localStorage.getItem('oelish.mapCellar') !== '0'; } catch (e) { return true; } };
  if (CF) wrap.classList.toggle('noflags', !flagOn());
  const flagBtn = CF ? h('button.chip.flagtog' + (flagOn() ? '.on' : ''), { type: 'button', 'aria-pressed': String(flagOn()), title: 'Vis eller skjul flag, hvor du har øl i kælderen fra', onclick: e => { const on = !flagOn(); try { localStorage.setItem('oelish.mapCellar', on ? '1' : '0'); } catch (x) { } wrap.classList.toggle('noflags', !on); e.currentTarget.classList.toggle('on', on); e.currentTarget.setAttribute('aria-pressed', String(on)); } }, '⛳ Min kælder') : null;
  // Ølpasset (opts.pass = { R: Set(region), C: Set(land) } fra palate.passport): smagte lande og regioner farves guld – slås til og fra
  const PS = opts.pass && (opts.pass.R.size || opts.pass.C.size) ? opts.pass : null;
  const passOn = () => { try { return localStorage.getItem('oelish.mapPass') !== '0'; } catch (e) { return true; } };
  if (PS) wrap.classList.toggle('nopass', !passOn());
  const passBtn = PS && !opts.passOnly ? h('button.chip.flagtog.passtog' + (passOn() ? '.on' : ''), { type: 'button', 'aria-pressed': String(passOn()), title: 'Vis eller skjul de lande og regioner, du har smagt øl fra', onclick: e => { const on = !passOn(); try { localStorage.setItem('oelish.mapPass', on ? '1' : '0'); } catch (x) { } wrap.classList.toggle('nopass', !on); e.currentTarget.classList.toggle('on', on); e.currentTarget.setAttribute('aria-pressed', String(on)); } }, '🍺 Mit ølpas') : null;
  const inPass = r => !!PS && (PS.R.has(r.id) || [...PS.R].some(x => (D.region[x] || {}).parent === r.id));
  if (opts.jumps || flagBtn || passBtn) wrap.append(h('div.mapjump', passBtn, flagBtn, opts.jumps ? JUMPS.map(([name, b]) => h('button.chip', { type: 'button', onclick: () => api.fly(b) }, name)) : null));
  wrap.append(h('div.mapcap', coarse()
    ? 'Tryk på et land eller en prik · to fingre flytter og zoomer kortet · prikkens størrelse viser antal øl'
    : 'Klik på et land eller en prik · træk for at flytte · Ctrl/⌘ + rul for at zoome · prikkens størrelse viser antal øl'));

  let sel = focusR ? { r: focusR.id } : null; // valgt land/region (overlever omtegning)
  const api = { fly: () => {} };
  let hintT = null;
  const flash = msg => { hint.textContent = msg; hint.classList.add('show'); clearTimeout(hintT); hintT = setTimeout(() => hint.classList.remove('show'), 1400); };

  function draw(W) {
    stage.replaceChildren(); stage.append(tip, hint, card);
    const mob = W < 640;
    const H = mob ? Math.round(Math.min(Math.max(W * (opts.mobileRatio || 1), 300), 560)) : (opts.height || Math.round(W * .56));
    const svg = d3.select(stage).insert('svg', ':first-child').attr('viewBox', `0 0 ${W} ${H}`).attr('width', W).attr('height', H)
      .attr('role', 'img').attr('aria-label', 'Kort over øllande og egne');
    const proj = d3.geoNaturalEarth1().fitExtent([[6, 6], [W - 6, H - 6]], { type: 'Sphere' });
    const path = d3.geoPath(proj);
    const P = r => proj([r.lon, r.lat]);
    // ---- landskab (zoomes som helhed) ----
    const g = svg.append('g');
    g.append('path').datum({ type: 'Sphere' }).attr('class', 'map-sea').attr('d', path);
    g.append('path').datum(d3.geoGraticule10()).attr('class', 'map-grat').attr('d', path);
    // øllandene farves efter antal øl (log-skala, 4 trin)
    const shade = c => { const n = counts['co:' + c.id] || 0; return n >= 1000 ? 30 : n >= 200 ? 23 : n >= 20 ? 17 : 12; };
    const land = g.selectAll('path.map-land').data(geo.features).join('path')
      .attr('class', f => 'map-land' + (byNum[+f.id] ? ' beer' : '') + (PS && byNum[+f.id] && PS.C.has(byNum[+f.id].id) ? ' pass' : '') + (focusCo && byNum[+f.id] && byNum[+f.id].id === focusCo ? ' focus' : '') + (focusCo && !(byNum[+f.id] && byNum[+f.id].id === focusCo) ? ' other' : ''))
      .style('--shade', f => byNum[+f.id] ? shade(byNum[+f.id]) + '%' : null)
      .attr('d', path)
      .on('click', (e, f) => { const c = byNum[+f.id]; if (!c) { select(null); return; } e.stopPropagation(); select({ co: c.id }); fly(fitOf(c.id), 1.15); })
      .on('pointermove', (e, f) => { if (e.pointerType !== 'mouse') return; const c = byNum[+f.id]; if (!c) { tip.style.opacity = 0; return; } show(e, `<b>${c.name}</b><br><span class="muted">${[counts['co:' + c.id] ? kr(counts['co:' + c.id]) + ' øl' : null, c.regions.length ? c.regions.length + (c.regions.length === 1 ? ' egn' : ' egne') : null].filter(Boolean).join(' · ')}</span>`); })
      .on('pointerleave', () => tip.style.opacity = 0);
    g.append('path').datum(window.topojson.mesh(geo.topo, geo.topo.objects.countries, (a, b) => a !== b)).attr('class', 'map-border').attr('d', path);
    g.append('path').datum(window.topojson.mesh(geo.topo, geo.topo.objects.countries, (a, b) => a === b)).attr('class', 'map-coast').attr('d', path);
    // regionsflader: overregioner under underregioner; kan først klikkes, når man er zoomet ind (ellers vælger man landet)
    const aregs = D.regions.filter(r => AREA[r.id]).sort((a, b) => (a.parent ? 1 : 0) - (b.parent ? 1 : 0));
    const area = g.append('g').selectAll('path').data(aregs).join('path')
      .attr('class', r => 'map-area' + (r.parent ? ' child' : '') + (inPass(r) ? ' pass' : '') + (focusR && (r.id === focusR.id) ? ' on' : '') + (focusR && r.id === focusR.parent ? ' up' : ''))
      .attr('d', r => path(AREA[r.id]))
      .on('click', (e, r) => { e.stopPropagation(); select({ r: r.id }); })
      .on('pointermove', (e, r) => { if (e.pointerType !== 'mouse') return; show(e, `<b>${r.name}</b> <span class="muted">${(D.country[r.co] || {}).name || ''}</span>${rc[r.id] ? '<br><span class="muted">' + kr(rc[r.id]) + ' øl</span>' : ''}`); })
      .on('pointerleave', () => tip.style.opacity = 0);
    svg.on('click', () => select(null));
    // ---- navne og prikker (fast størrelse på skærmen; placeres ved hver zoom) ----
    const ov = svg.append('g');
    const coLbls = D.countries.filter(c => coFeat[c.id] && (counts['co:' + c.id] || c.regions.length)).map(c => {
      const ll = LBL[c.id] || d3.geoCentroid(coFeat[c.id]); const [x, y] = proj(ll); const bb = path.bounds(coFeat[c.id]);
      return { c, x, y, w: bb[1][0] - bb[0][0], name: c.name.toUpperCase() };
    });
    const coT = ov.append('g').selectAll('text').data(coLbls).join('text').attr('class', 'map-co-lbl').attr('text-anchor', 'middle').text(d => d.name);
    const dots = ov.append('g').selectAll('g').data(regs).join('g')
      .attr('class', r => 'map-reg' + (r.parent ? ' child' : '') + (inPass(r) ? ' pass' : '') + (focusR && r.id === focusR.id ? ' on' : '') + (focusCo && r.co !== focusCo ? ' dim' : ''))
      .on('click', (e, r) => { e.stopPropagation(); select({ r: r.id }); reveal(r); })
      .on('pointermove', (e, r) => { if (e.pointerType !== 'mouse') return; show(e, `<b>${r.name}</b> <span class="muted">${(D.country[r.co] || {}).name || ''}</span><br>${r.stile.slice(0, 4).map(x => (D.stil[x] || {}).name).filter(Boolean).join(', ')}${rc[r.id] ? '<br><span class="muted">' + kr(rc[r.id]) + ' øl</span>' : ''}`); })
      .on('pointerleave', () => tip.style.opacity = 0);
    const hitR = coarse() ? 14 : 8;
    dots.append('circle').attr('class', 'hit').attr('r', hitR);
    dots.append('circle').attr('class', 'ring').attr('r', 0);
    dots.append('circle').attr('class', 'dot');
    const lbls = ov.append('g').selectAll('text').data(regs).join('text').attr('class', r => 'map-lbl' + (r.parent ? ' child' : '')).text(r => r.name);
    // kælderflag (øverst): ved regionens egen prik, når den vises – ellers ved overregionens prik eller landets midte. Flag samme sted slås sammen.
    const flagSrc = [];
    if (CF) {
      for (const [rid, n] of Object.entries(CF.r)) { const r = D.region[rid]; if (!r) continue; const up = r.parent && D.region[r.parent] && D.region[r.parent].lat != null ? D.region[r.parent] : null;
        if (r.lat != null || up) flagSrc.push({ n, name: r.name, r: r.lat != null ? r : null, up, co: r.co }); else flagSrc.push({ n, name: r.name, co: r.co }); }
      for (const [co, n] of Object.entries(CF.co)) flagSrc.push({ n, name: (D.country[co] || {}).name || co, co });
    }
    const flagG = ov.append('g').attr('class', 'map-flags');
    let flagShowDot = () => true;
    function flagGroups() {
      const at = {};
      for (const f of flagSrc) {
        const r = f.r && flagShowDot(f.r) ? f.r : f.up || f.r;
        let key, pt, tgt;
        if (r) { key = 'r:' + r.id; pt = P(r); tgt = { r }; } else if (coFeat[f.co]) { key = 'c:' + f.co; pt = proj(LBL[f.co] || d3.geoCentroid(coFeat[f.co])); tgt = { c: D.country[f.co] }; } else continue;
        const e = at[key] = at[key] || { key, pt, ...tgt, n: 0, names: new Set() }; e.n += f.n; e.names.add(f.name);
      }
      return Object.values(at);
    }
    const flagLabel = d => d.r ? d.r.name : d.c.name;
    function drawFlags(t) {
      const sel_ = flagG.selectAll('g.map-flag').data(flagGroups(), d => d.key).join(en => { const g = en.append('g').attr('class', 'map-flag');
        g.on('click', (e, d) => { e.stopPropagation(); if (d.r) { select({ r: d.r.id }); reveal(d.r); } else { select({ co: d.c.id }); fly(fitOf(d.c.id), 1.15); } })
          .on('pointermove', (e, d) => { if (e.pointerType !== 'mouse') return; const nm = [...d.names]; show(e, `<b>⛳ ${d.n} ${d.n === 1 ? 'flaske' : 'flasker'} i din kælder</b><br><span class="muted">${nm.length > 1 || nm[0] !== flagLabel(d) ? nm.join(', ') : flagLabel(d)}</span>`); })
          .on('pointerleave', () => tip.style.opacity = 0);
        g.append('title'); g.append('circle').attr('class', 'fhit').attr('cx', 7).attr('cy', -14).attr('r', 11);
        g.append('line').attr('x1', 0).attr('y1', 1).attr('x2', 0).attr('y2', -21);
        g.append('path').attr('d', 'M0.8,-21 L15,-16 L0.8,-11 Z'); g.append('text').attr('x', 17).attr('y', -12); return g; });
      sel_.select('title').text(d => `${d.n} ${d.n === 1 ? 'flaske' : 'flasker'} fra ${[...d.names].join(', ')} i din kælder`);
      sel_.select('text').text(d => d.n > 1 ? d.n : '');
      sel_.attr('transform', d => { const p = t.apply(d.pt); return `translate(${p[0].toFixed(1)},${p[1].toFixed(1)})`; });
    }
    // prikkerne vokser lidt, når man zoomer ind (verden → Europa → land → region)
    const rad = (r, k) => ((r.parent ? 2.8 : 3.4) + Math.min(4.2, Math.sqrt(rc[r.id] || 0) * .3)) * Math.max(.75, Math.min(1.45, .55 + Math.log2(k) * .14));
    const FONT_R = '600 12px Inter, system-ui, sans-serif', FONT_C = '500 11px Inter, system-ui, sans-serif', FONT_CO = '600 10.5px Inter, system-ui, sans-serif';

    let T = d3.zoomIdentity;
    function place(t) {
      T = t; const k = t.k;
      g.attr('transform', t);
      const showArea = r => (sel && sel.r === r.id) || (focusR && (r.id === focusR.id || r.parent === focusR.id || r.id === focusR.parent)) || ((!focusCo || r.co === focusCo) && (!r.parent ? k >= 3 : k >= 14 || (focusCo === r.co && k >= 9)));
      area.style('display', r => showArea(r) ? null : 'none').classed('live', k >= 5);
      // prikker: underregioner først, når man er tæt på – eller når de hører til landet/regionen i fokus
      const showDot = r => !r.parent || k >= 16 || (focusCo && r.co === focusCo && (focusR || k >= 9)) || (sel && sel.r === r.id);
      flagShowDot = showDot;
      const pos = {};
      dots.style('display', r => showDot(r) ? null : 'none').attr('transform', r => { const p = t.apply(P(r)); pos[r.id] = p; return `translate(${p[0].toFixed(1)},${p[1].toFixed(1)})`; });
      dots.select('.dot').attr('r', r => rad(r, k));
      dots.select('.ring').attr('r', r => (sel && sel.r === r.id) || (focusR && r.id === focusR.id) ? rad(r, k) + 5 : 0);
      // navne uden overlap: valgt/fokus → fokus' underregioner → overregioner (flest øl først) → underregioner; landenavne bagest
      const placed = [];
      const free = b => b[0] > 2 && b[2] < W - 2 && b[1] > 2 && b[3] < H - 2 && !placed.some(q => !(b[2] < q[0] || b[0] > q[2] || b[3] < q[1] || b[1] > q[3]));
      placed.push([W - 56, 0, W, 160]); // zoomknapperne
      // prikkerne selv er forhindringer for navnene
      for (const r of regs) if (showDot(r) && pos[r.id]) { const [x, y] = pos[r.id], rr = rad(r, k); placed.push([x - rr, y - rr, x + rr, y + rr]); }
      // kælderflagene er også forhindringer (når de vises)
      if (flagSrc.length && !wrap.classList.contains('noflags')) for (const d of flagGroups()) { const [x, y] = t.apply(d.pt); placed.push([x - 2, y - 23, x + (d.n > 1 ? 28 : 17), y - 9]); }
      const wantLbl = r => showDot(r) && ((sel && sel.r === r.id) || (focusR && (r.id === focusR.id || r.parent === focusR.id || (r.co === focusCo && !r.parent)))
        || (focusC && r.co === focusCo && (!r.parent || k >= 12)) || (!r.parent && k >= 4.5 && (!focusCo || r.co === focusCo || k >= 40)) || (r.parent && k >= 20 && (!focusCo || r.co === focusCo || k >= 40)));
      const prio = r => ((sel && sel.r === r.id) || (focusR && r.id === focusR.id) ? 1e9 : 0) + (focusR && r.parent === focusR.id ? 1e8 : 0) + (focusCo && r.co === focusCo ? 1e7 : 0) + (r.parent ? 0 : 1e6) + (rc[r.id] || 0);
      const lp = {};
      for (const r of regs.filter(wantLbl).sort((a, b) => prio(b) - prio(a))) {
        const [x, y] = pos[r.id], rr = rad(r, k) + 3, w = tw(r.name, r.parent ? FONT_C : FONT_R), hh = r.parent ? 13 : 14;
        for (const [ax, bx, anchor] of [[x + rr, [x + rr, y - hh / 2, x + rr + w, y + hh / 2], 'start'], [x - rr, [x - rr - w, y - hh / 2, x - rr, y + hh / 2], 'end'], [x, [x - w / 2, y - rr - hh, x + w / 2, y - rr], 'middle'], [x, [x - w / 2, y + rr, x + w / 2, y + rr + hh], 'middle']]) {
          if (free(bx)) { placed.push(bx); lp[r.id] = [ax, (bx[1] + bx[3]) / 2 + 4, anchor]; break; }
        }
      }
      lbls.style('display', r => lp[r.id] ? null : 'none').attr('x', r => lp[r.id] ? lp[r.id][0] : 0).attr('y', r => lp[r.id] ? lp[r.id][1] : 0).attr('text-anchor', r => lp[r.id] ? lp[r.id][2] : null);
      // landenavne: når landet er stort nok på skærmen, og ikke når man er langt inde i ét land
      const cv = new Set();
      for (const d of [...coLbls].sort((a, b) => (counts['co:' + b.c.id] || 0) - (counts['co:' + a.c.id] || 0))) {
        const w = tw(d.name, FONT_CO) + 6; if (d.w * k < w * .9 || k > 9) continue;
        const [x, y] = t.apply([d.x, d.y]); const b = [x - w / 2, y - 7, x + w / 2, y + 6];
        if (free(b)) { placed.push(b); cv.add(d.c.id); }
      }
      coT.style('display', d => cv.has(d.c.id) ? null : 'none').attr('x', d => t.apply([d.x, d.y])[0]).attr('y', d => t.apply([d.x, d.y])[1] + 4);
      if (flagSrc.length) drawFlags(t);
    }
    function show(e, html) { const b = stage.getBoundingClientRect(); tip.innerHTML = html; tip.style.opacity = 1; let x = e.clientX - b.left + 14, y = e.clientY - b.top + 14; if (x + 260 > b.width) x -= 280; if (y + 90 > b.height) y -= 100; tip.style.left = x + 'px'; tip.style.top = y + 'px'; }

    // ---- zoom: én finger på mobil ruller siden; hjulet zoomer kun med Ctrl/⌘ ----
    const zoom = d3.zoom().scaleExtent([1, 220]).translateExtent([[0, 0], [W, H]]).extent([[0, 0], [W, H]])
      .filter(e => {
        if (e.type === 'wheel') { if (!(e.ctrlKey || e.metaKey)) { flash(/Mac/.test(navigator.platform) ? 'Hold ⌘ nede og rul for at zoome' : 'Hold Ctrl nede og rul for at zoome'); return false; } return true; }
        if (e.type === 'touchstart') return e.touches.length >= 2;
        return !e.button;
      })
      .on('zoom', ev => place(ev.transform));
    svg.call(zoom).on('dblclick.zoom', null);
    let tx0 = null;
    svg.on('touchstart.hint', e => { tx0 = e.touches.length === 1 ? [e.touches[0].clientX, e.touches[0].clientY] : null; }, { passive: true })
      .on('touchmove.hint', e => { if (!tx0 || e.touches.length !== 1) return; const dx = Math.abs(e.touches[0].clientX - tx0[0]), dy = Math.abs(e.touches[0].clientY - tx0[1]); if (dx > 40 && dx > dy * 1.5) { flash('Brug to fingre for at flytte kortet'); tx0 = null; } }, { passive: true });
    // den del af kortet, infokortet ikke dækker (mobil: over kortet; computer: til højre for det)
    const avail = () => { if (card.hidden) return [0, 0, W, H]; const ch = card.offsetHeight, cw = card.offsetWidth; return W >= 760 ? [Math.min(cw + 24, W * .45), 0, W, H] : [0, 0, W, Math.max(H * .4, H - ch - 14)]; };
    const tfOf = (geom, pad = .86, A = [0, 0, W, H]) => { if (!geom) return d3.zoomIdentity; const [[x0, y0], [x1, y1]] = path.bounds(geom); const k = Math.max(1, Math.min(220, pad / Math.max((x1 - x0) / (A[2] - A[0]), (y1 - y0) / (A[3] - A[1])))); return d3.zoomIdentity.translate((A[0] + A[2]) / 2, (A[1] + A[3]) / 2).scale(k).translate(-(x0 + x1) / 2, -(y0 + y1) / 2); };
    function fitOf(co) { return FIT[co] || coFeat[co]; }
    function fly(geom, slow = 1) { svg.transition().duration(650 * slow).call(zoom.transform, tfOf(geom, .86, geom ? avail() : [0, 0, W, H])); }
    // en valgt prik, der ligger under infokortet (eller uden for kortet), flyttes ind i den synlige del
    function reveal(r) { const A = avail(), [x, y] = T.apply(P(r)), m = 28; if (x > A[0] + m && x < A[2] - m && y > A[1] + m && y < A[3] - m) return;
      svg.transition().duration(450).call(zoom.translateBy, ((A[0] + A[2]) / 2 - x) / T.k, ((A[1] + A[3]) / 2 - y) / T.k); }
    api.fly = b => { select(null); fly(b); };
    // første udsnit: regionen (med underregioner), landet eller Europa
    let start = box(-10, 35.5, 30, 56.5);
    if (focusC) start = fitOf(focusC.id);
    if (focusR && AREA[focusR.id]) start = AREA[focusR.id]; // regionens flade (med lidt luft)
    else if (focusR) { const kids = regs.filter(r => r.parent === focusR.id); const pts = [focusR, ...kids]; const lons = pts.map(r => r.lon), lats = pts.map(r => r.lat);
      const dx = Math.max(1.3, (Math.max(...lons) - Math.min(...lons)) / 2 + .7), dy = Math.max(.9, (Math.max(...lats) - Math.min(...lats)) / 2 + .5), cx = (Math.max(...lons) + Math.min(...lons)) / 2, cy = (Math.max(...lats) + Math.min(...lats)) / 2;
      start = box(cx - dx, cy - dy, cx + dx, cy + dy); }
    const t0 = tfOf(start, focusR && AREA[focusR.id] ? .72 : .86);
    zoom.transform(svg, t0);
    const btn = (ic, t, f) => h('button.iconbtn', { type: 'button', title: t, 'aria-label': t, html: ICONS[ic], onclick: e => { e.stopPropagation(); f(); } });
    stage.append(h('div.maptools', btn('zoomin', 'Zoom ind', () => svg.transition().duration(300).call(zoom.scaleBy, 1.8)), btn('zoomout', 'Zoom ud', () => svg.transition().duration(300).call(zoom.scaleBy, 1 / 1.8)), btn('reset', 'Tilbage til start', () => { select(focusR ? { r: focusR.id } : null); svg.transition().duration(500).call(zoom.transform, t0); })));

    // ---- valg og infokort ----
    function select(s) {
      sel = s; tip.style.opacity = 0;
      land.classed('sel', f => !!(s && s.co && byNum[+f.id] && byNum[+f.id].id === s.co));
      dots.classed('sel', r => !!(s && s.r === r.id)); area.classed('sel', r => !!(s && s.r === r.id));
      place(T); renderCard();
    }
    function renderCard() {
      if (!sel || (focusR && sel.r === focusR.id && !opts.cardOnFocus)) { card.hidden = true; card.replaceChildren(); return; }
      const close = h('button.iconbtn.x', { type: 'button', 'aria-label': 'Luk', html: '&times;', onclick: e => { e.stopPropagation(); select(null); } });
      const chips = ids => h('div.chips', ids.slice(0, 4).map(x => D.stil[x] && h('a.chip', { href: '#/stil/' + x }, D.stil[x].name)));
      if (sel.co) {
        const c = D.country[sel.co], n = counts['co:' + c.id] || 0;
        card.replaceChildren(...[close, h('h3', c.name), h('div.small.muted', [n ? kr(n) + ' øl' : 'Ingen øl i butikkerne endnu', c.regions.length ? c.regions.length + (c.regions.length === 1 ? ' egn' : ' egne') : null].filter(Boolean).join(' · ')),
          c.stile && c.stile.length ? chips(c.stile) : null,
          h('div.acts', h('a.btn.sm.pri', { href: '#/land/' + c.id }, 'Om ' + c.name + ' →'), n ? h('a.btn.sm', { href: '#/alle?co=' + c.id }, 'Se øllene') : null)].filter(x => x != null && x !== false));
      } else {
        const r = D.region[sel.r]; if (!r) { card.hidden = true; return; } const n = rc[r.id] || 0; const par = D.region[r.parent];
        card.replaceChildren(...[close, h('h3', r.name), h('div.small.muted', [par ? par.name : null, (D.country[r.co] || {}).name, n ? kr(n) + ' øl' : null].filter(Boolean).join(' · ')),
          chips(r.stile),
          h('div.acts', !(focusR && focusR.id === r.id) ? h('a.btn.sm.pri', { href: '#/region/' + r.id }, 'Om ' + r.name + ' →') : null, n ? h('a.btn.sm', { href: '#/alle?r=' + r.id }, 'Se øllene') : null)].filter(x => x != null && x !== false));
      }
      card.hidden = false;
    }
    card.onclick = e => e.stopPropagation();
    select(sel);
  }

  // tegn, når kortet har fået sin bredde – og igen, hvis bredden ændrer sig (drejet telefon, større vindue)
  let lastW = 0, rt = null;
  const ro = new ResizeObserver(() => {
    if (!wrap.isConnected && lastW) { ro.disconnect(); return; }
    const w = Math.round(stage.clientWidth); if (!w || Math.abs(w - lastW) < 24) return;
    clearTimeout(rt); rt = setTimeout(() => { lastW = w; draw(w); }, lastW ? 150 : 0);
  });
  ro.observe(stage);
  document.addEventListener('keydown', function esc(e) { if (!wrap.isConnected) { document.removeEventListener('keydown', esc); return; } if (e.key === 'Escape' && !card.hidden) card.querySelector('.x')?.click(); });
  return wrap;
}
