// Eftersmag (#/eftersmag/<ÅÅÅÅ-sæson>, før #/saeson): "Wrapped" efter hver sæson – forår, sommer, efterår, vinter. Fuld skærm, ét budskab pr. slide,
// tryk til højre/venstre (eller piletasterne) for at bladre. Hvert slide kan deles som sit eget billede, og det sidste samler det hele
// (canvas → PNG → telefonens deleknap). På billederne står teksten i første person ("Min sæsontype").
// Bredde og opdagelser, aldrig mængde. Data: palate.seasonRecap (kun brugerens egne vurderinger og smagninger i browseren).
import { h, toast } from '../ui.js';
import { D, allBeers, beerName } from '../data.js';
import { price } from '../lib/price.js';
import { kr, TYPES } from '../lib/norm.js';
import * as store from '../store.js';
import * as P from '../lib/palate.js';

const X_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
const SHARE_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 15V4M8 7.5L12 3.5l4 4M5 12v7h14v-7"/></svg>';
// farver pr. sæson: accent og baggrund (også i delebilledet)
export const SEASON_COL = { vinter: ['#8fb3e0', '#0f1622', '#1b2a40'], foraar: ['#9fd08a', '#101a12', '#1f3522'], sommer: ['#f0c45e', '#1c160c', '#3a2b12'], efteraar: ['#e98a55', '#1d110c', '#3b1d14'] };
const nameOf = w => w.free ? P.freeName(w) : beerName(w);
const STARS = n => '★'.repeat(n) + '☆'.repeat(5 - n);
const list = (a, k) => a.length <= 1 ? a.join('') : a.slice(0, k - 1).join(', ') + (a.length > k ? ` og ${a.length - k + 1} til` : ' og ' + a[Math.min(a.length, k) - 1]);

// "Du gav dine favoritter …" → "Jeg gav mine favoritter …" (kun faste sætninger, aldrig ølnavne)
const ME = { du: 'jeg', dig: 'mig', din: 'min', dit: 'mit', dine: 'mine' };
export const iFirst = t => t.replace(/(?<!\p{L})(du|dig|din|dit|dine)(?!\p{L})/giu, m => { const v = ME[m.toLowerCase()]; return m[0] === m[0].toUpperCase() ? v[0].toUpperCase() + v.slice(1) : v; });
const dec = v => String(Math.round(v * 10) / 10).replace('.', ',');

export async function render(el, [key]) {
  const h0 = location.hash;
  await allBeers();
  const today = new Date(), cur = P.seasonOf(today);
  const s = P.seasonByKey(key) || cur;
  const r = P.seasonRecap(store.get(), D, s.key);
  if (location.hash !== h0) return;
  el.dataset.title = 'Eftersmag · ' + s.label;
  if (!r) { location.replace('#/kaelder?tab=smag'); toast(`Ingen Eftersmag for ${s.label} – den kræver mindst ${P.SEASON_MIN} vurderede øl`); return; }
  const now = s.key === cur.key;
  if (!now) store.palFeedback('saeson:' + s.key, 'set'); // set: forsidekortet forsvinder
  const [acc, bg, bg2] = SEASON_COL[s.id];
  const ov = h('div.sip.ssn', { role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Din Eftersmag · ' + s.label, style: { '--acc': acc, '--sbg': bg, '--sbg2': bg2 } });
  document.querySelectorAll('body > .sip').forEach(x => x.remove());
  document.body.append(ov); document.body.classList.add('sip-open');
  const off = () => { ov.remove(); document.body.classList.remove('sip-open'); document.removeEventListener('keydown', key_); };
  window.addEventListener('hashchange', off, { once: true });
  const leave = () => { if (window.__ssnFrom) { window.__ssnFrom = null; history.back(); } else location.replace('#/kaelder?tab=smag'); };

  const big = (v, t) => h('div.ssn-num', h('b', String(v)), h('span', t));
  const W = x => x.w.free ? h('b', nameOf(x.w)) : h('a', { href: '#/oel/' + x.w.id }, nameOf(x.w));
  // slides: { id, dom: () => [...], card: { kick, title, … } } – card tegnes af cardCanvas, når slidet deles
  const slides = [], add = (id, dom, card) => slides.push({ id, dom, card });
  const stamps = [...r.newR.map(x => [D.region[x].name, (D.country[D.region[x].co] || {}).name || '']), ...r.newC.filter(c => !r.newR.some(x => D.region[x].co === c)).map(c => [D.country[c].name, 'nyt land'])].slice(0, 6);
  const where = x => [(D.region[x.w.r] || {}).name, (D.country[x.w.co] || {}).name].filter((v, k, a) => v && a.indexOf(v) === k).join(', ');
  // 1) indledning: bredden
  const nums = [[r.countries.length, r.countries.length === 1 ? 'land' : 'lande'], [r.stile.length, r.stile.length === 1 ? 'stil' : 'stile'], r.fresh ? [r.fresh, r.fresh === 1 ? 'nyt stempel' : 'nye stempler'] : null].filter(Boolean);
  add('bredde', () => [h('div.ssn-kick', 'Eftersmag · ' + s.label + (now ? ' · indtil nu' : '')), h('h1.ssn-h', `${s.din} i glasset`), h('div.ssn-nums', nums.map(([v, t]) => big(v, t))),
    h('p.ssn-lede', (now ? 'Sæsonen er ikke slut endnu – her er den indtil nu. ' : '') + 'Tryk i højre side for at bladre, i venstre for at gå tilbage. Hvert billede kan deles.')],
  { title: `${iFirst(s.din)} i glasset`, nums });
  // 2) arketypen
  add('type', () => [h('div.ssn-kick', 'Din sæsontype'), h('h1.ssn-h.ssn-arch', { style: { '--len': Math.max(...r.arch.name.split(' ').map(x => x.length)) } }, r.arch.name), h('p.ssn-lede.big', r.arch.why)],
    { kick: 'Min sæsontype', title: r.arch.name, acc: true, text: iFirst(r.arch.why) });
  // 3) hvor du var
  if (r.countries.length) { const t = list(r.countries.map(c => D.country[c].name), 4);
    add('steder', () => [h('div.ssn-kick', 'Hvor du var'), h('h1.ssn-h', t),
      stamps.length ? h('div.ssn-stamps', stamps.map(([b, u], k) => h('div.sip-stamp.pop', { style: { animationDelay: k * 0.12 + 's', transform: `rotate(${(k * 23) % 15 - 7}deg)` } }, h('b', b), h('span', u)))) : null,
      r.newG.length ? h('p.ssn-lede', `Nye stile for dig: ${list(r.newG.map(g => D.stil[g].name), 4)}.`) : null],
    { kick: 'Min ølrejse', title: t, stamps }); }
  // 4) topstile (andel af sæsonens øl)
  if (r.topG.length) { const typ = r.typ.map(x => `${x.pct} % ${TYPES[x.c].toLowerCase()}`).join(' · ');
    const rows = r.topG.map(x => ({ t: D.stil[x.g].name, sub: `${dec(x.avg)} stjerner i snit`, right: x.pct + ' %', bar: x.pct }));
    add('stile', () => [h('div.ssn-kick', 'Dine topstile'), rowList(rows), h('p.ssn-lede', typ)], { kick: 'Mine topstile', rows, text: typ }); }
  // 5) næsen
  if (r.nose || r.hit) { const pc = r.hit ? Math.round(r.hit[0] / r.hit[1] * 100) + ' %' : '', t = r.nose ? r.nose.a : pc;
    const txt = r.nose ? `Sæsonens signaturduft – du fandt den i ${r.nose.k} af ${r.nose.n} smagninger.` : 'af de typiske dufte fandt du i duftspillet.', more = r.nose && r.hit ? `I duftspillet fandt du ${pc} af de typiske dufte.` : '';
    add('naese', () => [h('div.ssn-kick', 'Din næse'), h('h1.ssn-h', t), h('p.ssn-lede.big', txt), more ? h('p.ssn-lede', more) : null], { kick: 'Min næse', title: t, acc: true, text: iFirst([txt, more].filter(Boolean).join(' ')) }); }
  // 6) sæsonens øl, bedste køb og sweet spot
  const buy = r.cheapFav && r.cheapFav !== r.best ? r.cheapFav : null;
  const sweet = r.sweet ? r.sweet[0] === r.sweet[1] ? `Dine favoritter kostede omkring ${r.sweet[0]} kr.` : `Dine favoritter kostede ${r.sweet[0]}–${r.sweet[1]} kr.` : '';
  const buyTxt = buy ? `${buy.stars} stjerner for ${kr(price(buy.w))} kr.` : '';
  add('oel', () => [h('div.ssn-kick', 'Sæsonens øl'), h('h1.ssn-h.ssn-beer', W(r.best)), h('div.ssn-stars', { 'aria-label': r.best.stars + ' stjerner' }, STARS(r.best.stars)),
    buy ? h('div.ssn-card', h('div.ssn-lbl', 'Bedste køb'), h('div', W(buy), ' – ' + buyTxt)) : null,
    sweet ? h('div.ssn-card', h('div.ssn-lbl', 'Dit sweet spot'), h('div', sweet)) : null],
  { kick: 'Sæsonens øl', title: nameOf(r.best.w), stars: r.best.stars, rows: buy ? [{ kick: 'Bedste køb', t: nameOf(buy.w), sub: buyTxt }] : null, text: iFirst(sweet) });
  // 7) topøl
  if (r.top.length >= 2) { const rows = r.top.map((x, k) => ({ n: k + 1, t: nameOf(x.w), x, sub: where(x), right: '★'.repeat(x.stars) }));
    add('topoel', () => [h('div.ssn-kick', 'Dine topøl'), rowList(rows)], { kick: 'Mine topøl', rows }); }
  // 8) overraskelsen
  if (r.surprise) { const x = r.surprise.x, txt = `Du gav den ${x.stars} stjerner – mere end du plejer (${dec(r.avg)} i snit).`;
    add('overraskelse', () => [h('div.ssn-kick', 'Sæsonens overraskelse'), h('h1.ssn-h.ssn-beer', W(x)), h('p.ssn-lede.big', txt)], { kick: 'Sæsonens overraskelse', title: nameOf(x.w), stars: x.stars, text: iFirst(txt) }); }
  // 9) siden sidst
  if (r.change.length) add('siden-sidst', () => [h('div.ssn-kick', 'Siden ' + r.prev.def), h('h1.ssn-h', 'Sådan har din smag flyttet sig'), h('ul.ssn-list', r.change.map(t => h('li', t)))],
    { kick: 'Siden ' + r.prev.def, title: 'Sådan har min smag flyttet sig', rows: r.change.map(t => ({ t: iFirst(t), wrap: true })) });
  // 10) det hele på ét billede
  add('', () => { const box = h('div.ssn-share');
    shareCanvas(r, now).then(c => box.replaceChildren(h('img', { src: c.toDataURL('image/png'), alt: `Min Eftersmag, ${s.label}: ${r.arch.name}` })));
    return [h('div.ssn-kick', 'Det hele på ét billede'), box,
      h('div.ssn-btns', h('button.sip-go', { type: 'button', onclick: () => shareSlide() }, 'Del billedet'), h('a.sip-sec', { href: '#/kaelder?tab=smag' }, 'Se alle dine sæsoner i Min smag'))]; });

  // rækker med nummer, navn, undertekst, tal til højre og evt. bjælke
  function rowList(rows) {
    return h('div.ssn-rows', rows.map(o => h('div.ssn-row', o.n ? h('span.ssn-n', String(o.n)) : null,
      h('div.ssn-rt', h('div', o.x ? W(o.x) : h('b', o.t)), o.sub ? h('span', o.sub) : null, o.bar ? h('div.ssn-bar', h('i', { style: { width: o.bar + '%' } })) : null), h('span.ssn-r', o.right))));
  }
  // billedet laves kort efter, at slidet vises, så deleknappen kan svare med det samme (Safari kræver, at delingen følger lige efter trykket)
  const files = {};
  const fileOf = k => files[k] = files[k] || (slides[k].card ? cardCanvas(r, now, slides[k].card) : shareCanvas(r, now)).then(c => toFile(c, `eftersmag-${s.key}${slides[k].id ? '-' + slides[k].id : ''}.png`));
  const shareSlide = async () => { const f = await fileOf(i); if (f) await share(f, `Min Eftersmag · ${s.label}`); else toast('Billedet kunne ikke laves'); };

  let i = 0;
  const go = d => { const n = i + d; if (n < 0) return; if (n >= slides.length) { leave(); return; } i = n; draw(); };
  function draw() {
    const body = h('div.ssn-body', { onclick: e => { if (e.target.closest('a, button')) return; const x = e.clientX / innerWidth; go(x < 0.33 ? -1 : 1); } }, ...slides[i].dom().filter(x => x != null && x !== false));
    ov.replaceChildren(h('div.sip-in',
      h('div.sip-top', h('button.sip-x', { type: 'button', 'aria-label': 'Luk', html: X_SVG, onclick: leave }), h('div.sip-prog.ssn-prog', slides.map((_, k) => h('i' + (k <= i ? '.on' : '')))),
        h('div.ssn-pg', `${i + 1}/${slides.length}`)),
      body,
      h('div.ssn-nav', h('button.sip-sec', { type: 'button', disabled: i === 0 || null, onclick: () => go(-1) }, '← Tilbage'),
        slides[i].card ? h('button.ssn-del', { type: 'button', 'aria-label': 'Del dette billede', onclick: shareSlide }, h('span', { html: SHARE_SVG }), 'Del') : null, h('button.sip-sec', { type: 'button', onclick: () => go(1) }, i === slides.length - 1 ? 'Færdig' : 'Næste →'))));
    body.classList.add('in');
    const k = i; setTimeout(() => { if (k === i && ov.isConnected) fileOf(k); }, 500);
  }
  const key_ = e => { if (e.key === ' ' && e.target.closest && e.target.closest('a, button')) return; if (e.key === 'ArrowRight' || e.key === ' ') { e.preventDefault(); go(1); } else if (e.key === 'ArrowLeft') go(-1); else if (e.key === 'Escape') leave(); };
  document.addEventListener('keydown', key_);
  draw();
}

// ---------- delebillederne: 1080×1350 (4:5, passer i de fleste apps) ----------
const SERIF = 'Fraunces, Georgia, serif', SANS = 'Inter, system-ui, sans-serif', M = 84, Wd = 1080 - 2 * M;
// fælles ramme: baggrund, OELISH + sæson øverst, fbmell.github.io/oelish nederst
async function frame(r, now) {
  const [acc, bg, bg2] = SEASON_COL[r.s.id];
  try { await Promise.all(['600 110px Fraunces', '500 46px Fraunces', '400 34px Inter', '500 36px Inter', '600 26px Inter'].map(f => document.fonts.load(f, 'Æøå 1'))); } catch (e) { }
  const c = document.createElement('canvas'); c.width = 1080; c.height = 1350; const x = c.getContext('2d');
  const clear = () => {
    x.globalAlpha = 1; x.textAlign = 'left'; x.letterSpacing = '0px';
    const g = x.createLinearGradient(0, 0, 1080, 1350); g.addColorStop(0, bg2); g.addColorStop(1, bg); x.fillStyle = g; x.fillRect(0, 0, 1080, 1350);
    x.globalAlpha = 0.18; x.fillStyle = acc; x.beginPath(); x.arc(930, 170, 260, 0, Math.PI * 2); x.fill(); x.globalAlpha = 1;
    x.fillStyle = acc; x.font = `600 26px ${SANS}`; x.letterSpacing = '6px'; x.fillText('EFTERSMAG', M, 118); x.letterSpacing = '0px';
    x.fillStyle = 'rgba(255,255,255,.7)'; x.font = `500 30px ${SANS}`; x.textAlign = 'right'; x.fillText(r.s.label + (now ? ' · indtil nu' : ''), 1080 - M, 118); x.textAlign = 'left';
    x.fillStyle = acc; x.font = `600 30px ${SANS}`; x.fillText('fbmell.github.io/oelish', M, 1270);
    x.fillStyle = 'rgba(255,255,255,.5)'; x.font = `400 24px ${SANS}`; x.textAlign = 'right'; x.fillText('priser, stile og din smag', 1080 - M, 1270); x.textAlign = 'left';
  };
  const fit = (t, font, max) => { x.font = font; if (x.measureText(t).width <= max) return t; while (t.length > 1 && x.measureText(t + '…').width > max) t = t.slice(0, -1); return t.trimEnd() + '…'; };
  const wrap = (t, font, max, lines) => { x.font = font; const out = []; let line = ''; for (const w of t.split(' ')) { const tt = line ? line + ' ' + w : w; if (x.measureText(tt).width > max && line) { out.push(line); line = w; } else line = tt; } if (line) out.push(line);
    if (out.length > lines) { out.length = lines; out[lines - 1] = fit(out[lines - 1] + ' …', font, max); } return out; };
  // en overskrift, der altid holder sig inden for billedet: skriften gøres mindre, til længste ord og antal linjer passer
  const title = (t, y, size, lines, color) => { let z = size; const over = () => { x.font = `600 ${z}px ${SERIF}`; return t.split(' ').some(w => x.measureText(w).width > Wd) || wrap(t, x.font, Wd, 99).length > lines; };
    while (z > 48 && over()) z -= 4; const f = `600 ${z}px ${SERIF}`; for (const l of wrap(t, f, Wd, lines)) { y += Math.round(z * 1.08); x.font = f; x.fillStyle = color; x.fillText(l, M, y); } return y; };
  clear();
  return { c, x, acc, clear, fit, wrap, title };
}
// ét slide som billede. Indholdet tegnes to gange: først for at måle højden, så lodret centreret
export async function cardCanvas(r, now, o) {
  const { c, x, acc, clear, fit, wrap, title } = await frame(r, now);
  const paint = y => {
    if (o.kick) { y += 30; x.fillStyle = acc; x.font = `600 30px ${SANS}`; x.letterSpacing = '4px'; x.fillText(o.kick.toUpperCase(), M, y); x.letterSpacing = '0px'; y += 14; }
    if (o.title) y = title(o.title, y, o.acc ? 124 : 100, 3, o.acc ? acc : '#fff') + 14;
    if (o.stars) { y += 76; x.fillStyle = acc; x.font = `500 62px ${SANS}`; x.fillText(STARS(o.stars), M, y); y += 14; }
    if (o.nums) { let left = M; y += 170; for (const [v, t] of o.nums) { x.fillStyle = acc; x.font = `600 150px ${SERIF}`; x.fillText(String(v), left, y); const a = x.measureText(String(v)).width; x.fillStyle = 'rgba(255,255,255,.75)'; x.font = `500 34px ${SANS}`; x.fillText(t, left, y + 58); left += Math.max(a, x.measureText(t).width) + 62; } y += 72; }
    if (o.stamps && o.stamps.length) { y += 40; o.stamps.forEach(([b, t], k) => { const cx = M + 140 + (k % 3) * 312, cy = y + 140 + Math.floor(k / 3) * 292;
        x.save(); x.translate(cx, cy); x.rotate(((k * 23) % 15 - 7) * Math.PI / 180); x.strokeStyle = acc; x.lineWidth = 5; x.setLineDash([16, 11]); x.beginPath(); x.arc(0, 0, 134, 0, Math.PI * 2); x.stroke(); x.setLineDash([]); x.textAlign = 'center';
        let z = 40; const f = () => `600 ${z}px ${SERIF}`; x.font = f(); while (z > 18 && b.split(' ').some(w => { x.font = f(); return x.measureText(w).width > 204; })) z -= 2; const ls = wrap(b, f(), 224, 2);
        x.font = f(); x.fillStyle = '#fff'; ls.forEach((l, q) => x.fillText(l, 0, (ls.length > 1 ? -22 : 0) + q * z * 1.08)); x.fillStyle = acc; x.fillText(fit(t, `500 24px ${SANS}`, 210), 0, (ls.length > 1 ? -22 + z * 1.08 : 0) + 42); x.restore(); });
      y += Math.ceil(o.stamps.length / 3) * 292; }
    for (const q of o.rows || []) {
      y += 26; const L0 = q.n ? M + 86 : M;
      if (q.kick) { y += 34; x.fillStyle = 'rgba(255,255,255,.6)'; x.font = `600 24px ${SANS}`; x.letterSpacing = '3px'; x.fillText(q.kick.toUpperCase(), M, y); x.letterSpacing = '0px'; y += 6; }
      if (q.wrap) { for (const l of wrap(q.t, `500 42px ${SANS}`, Wd, 3)) { y += 56; x.fillStyle = '#fff'; x.fillText(l, M, y); } y += 10; continue; }
      let rw = 0; if (q.right) { x.font = `600 40px ${SANS}`; rw = x.measureText(q.right).width + 30; x.fillStyle = acc; x.textAlign = 'right'; x.fillText(q.right, 1080 - M, y + 50); x.textAlign = 'left'; }
      const ls = wrap(q.t, `600 40px ${SANS}`, 1080 - M - L0 - rw, 2); if (q.n) { x.fillStyle = acc; x.font = `600 62px ${SERIF}`; x.fillText(String(q.n), M, y + 56); }
      for (const l of ls) { y += 50; x.fillStyle = '#fff'; x.font = `600 40px ${SANS}`; x.fillText(l, L0, y); }
      if (q.sub) { y += 42; x.fillStyle = 'rgba(255,255,255,.65)'; x.fillText(fit(q.sub, `400 30px ${SANS}`, 1080 - M - L0), L0, y); }
      if (q.bar) { y += 22; x.fillStyle = 'rgba(255,255,255,.14)'; x.fillRect(M, y, Wd, 10); x.fillStyle = acc; x.fillRect(M, y, Wd * q.bar / 100, 10); y += 12; }
      y += 8;
    }
    if (o.text) { y += 22; const f = `400 ${o.rows ? 34 : 42}px ${SANS}`, lh = o.rows ? 48 : 60; for (const l of wrap(o.text, f, Wd, 6)) { y += lh; x.font = f; x.fillStyle = 'rgba(255,255,255,.88)'; x.fillText(l, M, y); } }
    return y;
  };
  const H = paint(0); clear(); paint(160 + Math.max(0, (1190 - 160 - H) / 2));
  c.dataset.h = Math.round(H); // indholdets højde (skal være under 1030; testes)
  return c;
}
// det hele på ét billede
export async function shareCanvas(r, now) {
  const s = r.s, { c, x, acc, fit, wrap, title } = await frame(r, now);
  x.fillStyle = 'rgba(255,255,255,.75)'; x.font = `500 46px ${SERIF}`; x.fillText(`${iFirst(s.din)} i glasset`, M, 250);
  let y = title(r.arch.name, 250, 112, 2, acc) + 26;
  for (const l of wrap(iFirst(r.arch.why), `400 34px ${SANS}`, Wd, 3)) { y += 48; x.fillStyle = 'rgba(255,255,255,.88)'; x.font = `400 34px ${SANS}`; x.fillText(l, M, y); }
  y += 54; x.strokeStyle = 'rgba(255,255,255,.18)'; x.lineWidth = 2; x.beginPath(); x.moveTo(M, y); x.lineTo(1080 - M, y); x.stroke();
  const rows = [['Topstile', list(r.topG.map(g => D.stil[g.g].name), 3)], ['Lande', list(r.countries.map(cc => D.country[cc].name), 4)],
    r.fresh ? ['Nye stempler', list([...r.newR.map(id => D.region[id].name), ...r.newC.filter(cc => !r.newR.some(id => D.region[id].co === cc)).map(cc => D.country[cc].name)], 3)] : null,
    r.nose ? ['Signaturduft', r.nose.a] : null, ['Sæsonens øl', nameOf(r.best.w), STARS(r.best.stars)]].filter(o => o && o[1]);
  for (const [k, v, right] of rows) { if (y > 1120) break; y += 58; x.fillStyle = 'rgba(255,255,255,.55)'; x.font = `600 22px ${SANS}`; x.letterSpacing = '3px'; x.fillText(k.toUpperCase(), M, y); x.letterSpacing = '0px';
    y += 46; const f = `500 38px ${SANS}`; let rw = 0; x.font = f; if (right) { rw = x.measureText(right).width + 24; x.fillStyle = acc; x.textAlign = 'right'; x.fillText(right, 1080 - M, y); x.textAlign = 'left'; } const t = fit(v, f, Wd - rw); x.fillStyle = '#fff'; x.fillText(t, M, y); }
  return c;
}
async function toFile(c, name) { const blob = await new Promise(ok => c.toBlob(ok, 'image/png')); return blob ? new File([blob], name, { type: 'image/png' }) : null; }
async function share(file, title) {
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try { await navigator.share({ files: [file], title }); return; } catch (e) { if (e && e.name === 'AbortError') return; }
  }
  const a = h('a', { href: URL.createObjectURL(file), download: file.name }); document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000); toast('Billedet er gemt i dine overførsler');
}
