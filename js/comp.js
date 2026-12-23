// Delte komponenter: ølrækker, holdbarhed, stilkort, prisgraf.
import { h, svgEl, kr, bottle, typeDot, structBars, TYPES, plural, ICONS, toast } from './ui.js';
import { D, beerName, prefixPr, countryName, regionName, load, chooseQty } from './data.js';
import { sized } from './lib/img.js';
import { status as dwStatus } from './lib/aging.js';
import * as store from './store.js';
import { price, casePrice, pricey, basePrice, perLiter, QTYS, getQty } from './lib/price.js';

const NOW = new Date().getFullYear();
// w.dw = [fra, til, 'f' (drik den frisk) | 'e' (kan gemmes)] – altid et estimat ud fra stil, styrke og årgang (js/lib/aging.js)
export function dwFromRow(w) { return w.dw ? { from: w.dw[0], to: w.dw[1], fresh: w.dw[2] === 'f', src: 'estimat' } : null; }
export const MEDAL = { 3: 'Guld', 2: 'Sølv', 1: 'Bronze' };
export const medalChip = (m, t = '') => m ? h('span.chip.medal.m' + m, { title: MEDAL[m] + ' ved World Beer Cup, European Beer Star eller Brussels Beer Challenge' }, h('i'), MEDAL[m] + t) : null;
export const pct = x => x == null ? '' : String(x).replace('.', ',') + ' %';
export function dwChip(dw) {
  if (!dw) return null; const s = dwStatus(dw); if (!s) return null;
  const cls = { gem: 'blue', frisk: 'green', klar: 'blue', snart: 'amber', over: 'amber' }[s.k];
  return h('span.chip.' + cls, { title: dw.fresh ? 'Brygget til at drikkes frisk – jo før, jo bedre' : `Kan gemmes ${dw.from}–${dw.to} (estimat ud fra stil og styrke)` }, s.txt);
}
export function beerRow(w, opts = {}) {
  // typeprik og tekst holdes sammen (ellers stod prikken alene på en linje på mobil)
  const meta = [h('span.mt.small.muted', typeDot(w.c), [(D.stil[w.g[0]] || {}).name || TYPES[w.c], pct(w.ab), countryName(w.co)].filter(Boolean).join(' · '))];
  const chips = [];
  if (w.dl && !opts.price) chips.push(h('span.chip.green', '−' + Math.round(w.dl) + ' %'));
  else if (w.s & 2 && !opts.price) chips.push(h('span.chip.green', { title: 'Butikkens eget tilbud eller ugetilbud lige nu' }, 'Tilbud'));
  if (w.gp === 1 && !w.dl && !opts.price) chips.push(h('span.chip.green', { title: 'God pris nu: markant under de andre butikker eller den laveste pris, Ølish har set. Se forklaringen på øllens side.' }, 'God pris'));
  else if (w.gp === -1) chips.push(h('span.chip.amber', { title: 'Øllen har været markant billigere de seneste uger.' }, 'Plejer at være billigere'));
  if (w.md) chips.push(medalChip(w.md));
  if (opts.mp && w.mp != null) chips.push(h('span.chip.green', { title: 'Prisen mod det typiske for en øl af samme stil, styrke og størrelse' }, w.mp >= 0 ? w.mp + ' % under det typiske' : -w.mp + ' % over det typiske'));
  if (!(w.s & 1)) chips.push(h('span.chip', 'Udsolgt'));
  if (w.pk) chips.push(h('span.chip.amber', { title: 'Butikken sælger kun øllen i pakker. Prisen er pr. stk.' }, `Kun i pakker à ${w.pk}`));
  if (opts.dw !== false) { const c = dwChip(dwFromRow(w)); if (c) chips.push(c); }
  if (w.o.includes('trap')) chips.push(h('span.chip.blue', 'Trappist'));
  if (w.o.includes('ba') && !/^ba-/.test(w.g[0] || '')) chips.push(h('span.chip', 'Fadlagret'));
  if (w.o.includes('oko')) chips.push(h('span.chip.green', 'Øko'));
  if (opts.note) chips.push(h('span.tiny.rownote', opts.note));
  return h('a.wrow' + (pricey(w) ? '.pricey' : ''), { href: '#/oel/' + w.id },
    rowThumb(w),
    // bryggeriet står i selve navnet: mange øl hedder bare "Tripel", "IPA" eller "10"
    h('div.hd', h('div.nm', prefixPr(w) ? h('span.by', w.pr + ' ') : null, ...(() => { const s = w.n + (w.y ? ' ' + w.y : ''), i = s.lastIndexOf(' ') + 1, z = w.z ? h('span.by', ` · ${String(w.z).replace('.', ',')} cl`) : null; return opts.heart === false ? [s, z] : [s.slice(0, i), h('span.nw', s.slice(i), z, heartBtn(w.id))]; })())),
    h('div.meta', meta, chips),
    // hovedprisen er kasseprisen (stykpris ved køb af fx 6), enkeltprisen står med småt
    h('div.price', opts.price ?? (opts.shop && w.sh && w.sh.find(s => s[0] === opts.shop) ? shopPriceBlock(w, opts.shop) : null) ?? [h('b', w.p ? kr(price(w)) + ' kr.' : '–'), casePrice(w) ? h('div.tiny.save', { title: `Flaskepris ved køb af ${w.pq} flasker. Én flaske koster ${kr(w.p)} kr.` }, `v/ ${w.pq} stk. · 1 stk. ${kr(w.p)} kr.`) : null], h('div.tiny.muted', [w.z && w.p && !opts.price ? kr(Math.round(perLiter(w))) + ' kr./l' : '', w.ps ? plural(w.ps, 'butik', 'butikker') : ''].filter(Boolean).join(' · '))));
}
// prisen hos én bestemt butik (butiksfilteret på Øl) – og den billigste, hvis en anden butik er billigere
function shopPriceBlock(w, s) {
  const x = w.sh.find(o => o[0] === s), best = w.sh[0];
  return [h('b', kr(x[1]) + ' kr.'), h('div.tiny.muted', 'hos ' + ((D.shop[s] || {}).name || s)), best && best[0] !== s && best[1] < x[1] - 0.5 ? h('div.tiny.save', `billigst ${kr(best[1])} kr. hos ${(D.shop[best[0]] || {}).name || best[0]}`) : null];
}
// Prisvalget: hvor mange flasker køber du? Gælder alle priser på hele siden og huskes på enheden
export function qtySeg() {
  const n = getQty();
  return h('div.qty', { title: 'Nogle butikker giver rabat ved 6 eller 12 stk. Valget gælder alle priser på Ølish.' }, h('span.small.muted', 'Pris ved køb af'), h('span.seg', { role: 'group', 'aria-label': 'Pris ved køb af antal flasker' }, QTYS.map(k => h('button' + (k === n ? '.on' : ''), { type: 'button', 'aria-pressed': k === n ? 'true' : 'false', onclick: () => { if (k !== getQty()) chooseQty(k); } }, k === 1 ? '1 stk.' : String(k)))));
}
// Små billeder i øllisterne: data/img.json hentes først, når en ølrække er tæt på skærmen (forsidens øl har deres egne adresser i
// home.json og venter ikke på den); indtil da – og når en øl
// ikke har billede, eller billedet ikke kan hentes – vises den farvede silhuet. Billedet hentes fra butikken (no-referrer, lazy).
let IMG = null, imgReq = null; const waiting = new Set(), OWN = {};
export const primeImages = (list, img) => { for (const w of list) OWN[w.id] = img[w.id] || ''; };
const near = 'IntersectionObserver' in window ? new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { near.disconnect(); loadRowImages(); } }, { rootMargin: '500px' }) : null;
function loadRowImages() {
  if (!imgReq) imgReq = load('img.json', null).then(j => { if (!j || !j.m) return; IMG = j; for (const el of waiting) fillThumb(el); waiting.clear(); }).catch(() => { });
  return imgReq;
}
const imgFor = id => { const x = IMG && IMG.m[id]; return x ? IMG.p[x[0]] + x[1] : null; };
function thumbImg(u, c) {
  const img = h('img.rowimg', { src: sized(u, 120), alt: '', loading: 'lazy', decoding: 'async', referrerpolicy: 'no-referrer' });
  const back = () => { if (img.parentNode) img.replaceWith(bottle(c)); };
  img.addEventListener('error', back);
  img.addEventListener('load', () => { if (img.naturalWidth < 20 || img.naturalWidth > img.naturalHeight * 1.9) back(); });
  return img;
}
function rowThumb(w) {
  if (OWN[w.id] != null) return OWN[w.id] ? thumbImg(OWN[w.id], w.c) : bottle(w.c);
  if (IMG) { const u = imgFor(w.id); return u ? thumbImg(u, w.c) : bottle(w.c); }
  const b = bottle(w.c); b.dataset.wid = w.id; b.dataset.c = w.c; waiting.add(b); if (near && !imgReq) near.observe(b); else loadRowImages(); return b;
}
function fillThumb(el) { const u = imgFor(el.dataset.wid); if (u && el.parentNode) el.replaceWith(thumbImg(u, el.dataset.c)); }
export function beerList(list, max = 50, opts = {}) {
  const box = h('div.card', { style: { padding: 0, overflow: 'hidden' } });
  let shown = 0;
  const more = h('button.btn', { type: 'button', style: { margin: '14px auto', display: 'flex' }, onclick: () => page() }, 'Vis flere');
  const page = () => { list.slice(shown, shown + max).forEach(w => box.insertBefore(beerRow(w, opts), moreWrap)); shown += max; moreWrap.hidden = shown >= list.length; };
  const moreWrap = h('div', more); box.appendChild(moreWrap); page();
  return box;
}
// Drikkevindue som tidslinje
export function dwBar(dw, vintage) {
  if (!dw) return null;
  const a = Math.min(dw.from, NOW, vintage || dw.from) - 1, b = Math.max(dw.to, NOW) + 2;
  const x = v => ((v - a) / (b - a) * 100) + '%';
  const w = (u, v) => ((v - u) / (b - a) * 100) + '%';
  const ticks = []; const step = b - a > 30 ? 10 : b - a > 14 ? 5 : 2;
  for (let t = Math.ceil(a / step) * step; t <= b; t += step) ticks.push(h('span.tick', { style: { left: x(t) } }, t));
  return h('div.dwbar', h('div.axis'), h('div.win', { style: { left: x(dw.from), width: w(dw.from, dw.to + 1) } }),
    dw.peak ? h('div.peak', { style: { left: x(dw.peak[0]), width: w(dw.peak[0], dw.peak[1] + 1) }, title: 'Toppunkt' }) : null,
    h('div.now', { style: { left: x(NOW + (new Date().getMonth() / 12)) } }), ticks);
}
export function dwBlock(dw, vintage) {
  if (!dw) return h('p.muted', 'Stilen er ukendt, så Ølish tør ikke gætte på holdbarheden. Se datoen på etiketten.');
  const s = dwStatus(dw);
  if (dw.fresh) return h('div', h('div', { style: { display: 'flex', gap: '10px', alignItems: 'center', flexWrap: 'wrap' } }, h('span.dwstat.' + s.k, 'Drik den frisk')), h('p', { style: { margin: '8px 0 0' } }, 'Stilen er brygget til at drikkes ung. Humleduft og friskhed falmer på få måneder, så køb den nyeste, stil den koldt, og drik den inden for et halvt år.'), dw.why && dw.why.length ? h('p.small.muted', dw.why.join('. ') + '.') : null);
  return h('div', h('div', { style: { display: 'flex', gap: '10px', alignItems: 'center', flexWrap: 'wrap' } },
    h('span.dwstat.' + s.k, s.txt), h('span.muted', `${dw.from}–${dw.to}`), dw.peak ? h('span.muted.small', `top ${dw.peak[0]}–${dw.peak[1]}`) : null,
    dw.src === 'estimat' ? h('span.badge-est', 'Estimat') : h('span.badge-src', 'Fra butikken' + (dw.s && D.shop[dw.s] ? ' (' + D.shop[dw.s].name + ')' : ''))),
    dwBar(dw, vintage),
    dw.why && dw.why.length ? h('details.small.muted', h('summary', 'Sådan er estimatet regnet'), h('ul', dw.why.map(x => h('li', x)))) : dw.txt ? h('p.small.muted', dw.src === 'butik' ? '"' + dw.txt + '"' : dw.txt) : null);
}
export function stilCard(g, extra) {
  return h('a.card.stil-card', { href: '#/stil/' + g.id },
    h('div.c', typeDot(g.color), h('h3', { style: { margin: 0 } }, g.name)),
    h('p', g.text), structBars(g), extra || null);
}
// Prishistorik som linjegraf (én linje pr. butik)
export function priceChart(hist) {
  const shops = Object.keys(hist || {}); if (!shops.length) return null;
  const pts = shops.flatMap(s => Object.entries(hist[s]).map(([d, p]) => ({ s, d: new Date(d + 'T12:00:00'), p })));
  if (new Set(pts.map(p => +p.d)).size < 2) return null; // kun én dato: intet at tegne endnu
  const W = 640, H = 170, m = { l: 40, r: 10, t: 10, b: 22 };
  const xs = pts.map(p => +p.d), ys = pts.map(p => p.p);
  const x0 = Math.min(...xs), x1 = Math.max(...xs, x0 + 864e5), y0 = Math.min(...ys) * 0.95, y1 = Math.max(...ys) * 1.05;
  const X = v => m.l + (v - x0) / (x1 - x0) * (W - m.l - m.r), Y = v => H - m.b - (v - y0) / (y1 - y0) * (H - m.t - m.b);
  const pal = ['var(--beer)', 'var(--blue)', 'var(--green)', 'var(--t-u)', 'var(--gold)', 'var(--t-m)'];
  const svg = svgEl('svg', { viewBox: `0 0 ${W} ${H}`, class: 'spark' });
  [y0, (y0 + y1) / 2, y1].forEach(v => { svg.appendChild(svgEl('line', { x1: m.l, x2: W - m.r, y1: Y(v), y2: Y(v), class: 'ax' })); svg.appendChild(svgEl('text', { x: m.l - 6, y: Y(v) + 4, 'text-anchor': 'end' }, Math.round(v))); });
  svg.appendChild(svgEl('text', { x: m.l, y: H - 4 }, new Date(x0).toLocaleDateString('da-DK', { day: 'numeric', month: 'short' })));
  svg.appendChild(svgEl('text', { x: W - m.r, y: H - 4, 'text-anchor': 'end' }, new Date(x1).toLocaleDateString('da-DK', { day: 'numeric', month: 'short' })));
  shops.forEach((s, i) => {
    const ps = pts.filter(p => p.s === s).sort((a, b) => a.d - b.d);
    let d = ''; ps.forEach((p, j) => { d += (j ? 'H' + X(+p.d) + 'V' + Y(p.p) : 'M' + X(+p.d) + ',' + Y(p.p)); }); // trinkurve
    svg.appendChild(svgEl('path', { d, class: 'ln', stroke: pal[i % pal.length] }));
    ps.forEach(p => svg.appendChild(svgEl('circle', { cx: X(+p.d), cy: Y(p.p), r: 2.5, fill: pal[i % pal.length] }, svgEl('title', {}, `${(D.shop[s] || {}).name || s}: ${kr(p.p)} kr. (${p.d.toLocaleDateString('da-DK')})`))));
  });
  return h('div', svg, h('div.legend', shops.map((s, i) => h('span', h('i.dot', { style: { background: pal[i % pal.length] } }), (D.shop[s] || {}).name || s))));
}
// "Virkelig gode tilbud": kassepris mod laveste normalpris (begge på kassepris; q = antal flasker, p1 = én flaske)
export const dealPrice = (d, at = ' · ') => h('div', h('s', kr(d.normal_best) + ' kr.'), h('b', kr(d.p) + ' kr.'), d.q ? h('div.tiny.muted', `v/ ${d.q} stk. · 1 stk. ${kr(d.p1)} kr.`) : null, h('div.tiny.save', `−${Math.round(d.pct)} %${at}${(D.shop[d.s] || {}).name || d.s}`), d.until ? h('div.tiny.muted', 'til ' + d.until) : null);
export const findPrice = f => h('div', h('s', kr(f.next) + ' kr.'), h('b', kr(f.p) + ' kr.'), h('div.tiny.save', `−${Math.round(f.pct)} % hos ${(D.shop[f.s] || {}).name || f.s}${f.q ? ` v/ ${f.q} stk.` : ''}`), h('div.tiny.muted', `næstbilligst: ${(D.shop[f.ns] || {}).name || f.ns}`));
// Aktuel pris for ønskelistens prisfald: laveste kassepris på lager (pm, ellers p), og om øllen er på lager
export const curPrice = id => { const w = D.beer[id]; return w ? { p: basePrice(w), st: !!(w.s & 1) } : null; }; // altid kasseprisen, så et skift i prisvalget ikke ligner et prisfald
// Kort på forsiden: hvad er blevet billigere (eller kommet på lager igen) siden sidst
export function wishNewsCard() {
  const N = store.wishNews(curPrice);
  if (!N.drops.length && !N.back.length) return null;
  const n = N.drops.length;
  const rows = [...N.drops.sort((a, b) => (b.from - b.to) / b.from - (a.from - a.to) / a.from).map(x => [x.id, h('span', h('s.muted', kr(x.from) + ' kr.'), ' ', h('b', kr(x.to) + ' kr.'), h('span.save', ' −' + Math.round((1 - x.to / x.from) * 100) + ' %'))]),
    ...N.back.map(x => [x.id, h('span', h('span.chip.green', 'På lager igen'), ' ', h('b', kr(x.p) + ' kr.'))])].slice(0, 4);
  return h('section.section', h('div.card.wishnews',
    h('div.section-h', { style: { marginBottom: '8px' } }, h('h2', { style: { margin: 0 } }, '♥ Nyt på din ønskeliste'), h('a', { href: '#/kaelder?tab=oenskeliste' }, 'Se ønskelisten →')),
    h('p.small.muted', { style: { marginTop: 0 } }, [n ? `${n === 1 ? 'Én øl' : n + ' øl'} er blevet billigere` : null, N.back.length ? `${N.back.length === 1 ? 'én' : N.back.length} er på lager igen` : null].filter(Boolean).join(', og ') + ' siden du sidst så listen.'),
    rows.map(([id, price]) => { const w = D.beer[id]; return h('a.wn-row', { href: '#/oel/' + id }, bottle(w.c), h('span.nm', beerName(w)), price); })));
}
// Lille hjerte i ølrækken: læg på/tag af ønskelisten uden at åbne øllen (prisvagten: forsiden viser prisfald siden sidst)
export function heartBtn(id) {
  const b = h('button.rowheart', { type: 'button' });
  const draw = () => { const on = store.inWish(id); b.innerHTML = on ? ICONS.heartf : ICONS.heart; b.classList.toggle('on', on); b.title = on ? 'På ønskelisten – klik for at fjerne' : 'Følg prisen (ønskeliste)'; b.setAttribute('aria-label', b.title); };
  b.onclick = e => { e.preventDefault(); e.stopPropagation(); const w = D.beer[id]; const on = store.toggleWish(id, w && basePrice(w), w && (w.s & 1)); draw(); toast(on ? '♥ Lagt på ønskelisten – du får besked her, når prisen falder' : 'Fjernet fra ønskelisten'); };
  draw(); return b;
}
export function wishBtn(id) {
  const b = h('button.btn.sm', { type: 'button' });
  const draw = () => { const on = store.inWish(id); b.innerHTML = (on ? '♥ På ønskelisten' : '♡ Ønskeliste'); b.classList.toggle('on', on); };
  b.onclick = () => { const w = D.beer[id]; store.toggleWish(id, w && basePrice(w), w && (w.s & 1)); draw(); }; draw(); return b;
}
export function likeBtns(kind, id) {
  const wrap = h('span.seg');
  const mk = (v, t, title) => h('button', { type: 'button', title, onclick: () => { store.like(kind, id, store.likeOf(kind, id) === v ? 0 : v); draw(); } }, t);
  const up = mk(1, '👍 Kan lide', 'Det kan jeg lide'), dn = mk(-1, '👎', 'Ikke min stil');
  const draw = () => { const v = store.likeOf(kind, id); up.classList.toggle('on', v === 1); dn.classList.toggle('on', v === -1); };
  wrap.append(up, dn); draw(); return wrap;
}
export function crumbs(...items) { return h('div.crumbs', items.filter(it => it != null && it !== '').map((it, i) => [i ? h('span', '›') : null, Array.isArray(it) ? h('a', { href: it[0] }, it[1]) : it])); }
export function noPrices() {
  return h('div.note', D.meta && D.meta.updated ? `Priserne er opdateret ${new Date(D.meta.updated + 'T12:00').toLocaleDateString('da-DK', { day: 'numeric', month: 'long', year: 'numeric' })}.` :
    'Priserne er på vej: den første indhentning fra butikkerne er ikke kørt endnu. Stile, regioner, kort, læring og din kælder virker allerede.');
}
