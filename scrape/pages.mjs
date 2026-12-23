// Rigtige HTML-sider til søgemaskiner og delte links: stil/<id>/, humle/<id>/, land/<id>/ og oel/<navn>/ (øl i mindst PAGE_SHOPS butikker)
// + sitemap.xml. Selve appen ligger bag # i adressen, som Google ikke ser. Kaldes af assemble.mjs, så siderne altid følger priserne;
// mapperne skrives forfra hver gang (rør dem ikke i hånden). Kun Ølish' egne tekster og fakta – ikke butikkernes beskrivelser.
import fs from 'node:fs'; import path from 'node:path';
import { fold } from '../js/lib/norm.js';
export const SITE = 'https://fbmell.github.io/oelish'; // får siden eget domæne: ret her, i index.html, robots.txt og 404.html (se PLAN.md)
const BASE = new URL(SITE).pathname.replace(/\/$/, ''), PAGE_SHOPS = 3, MARK = '<!-- skrevet af scrape/pages.mjs -->';
const TYPES = { i: 'IPA og pale ale', l: 'Pilsner og lager', s: 'Stout og porter', u: 'Surøl og vildgær', b: 'Belgisk øl', w: 'Hvedeøl', m: 'Ale og mørk øl', k: 'Barley wine og stærk ale', a: 'Øl' };
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const slug = s => fold(s).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 90);
const kr = x => (Math.round(x * 100) / 100).toLocaleString('da-DK', { maximumFractionDigits: 2, minimumFractionDigits: x % 1 > .004 ? 2 : 0 }), dk = x => String(x).replace('.', ','), cp = w => w.pm || w.p;
const LV = ['', 'lav', 'lav til middel', 'middel', 'middel til høj', 'høj'], BODY = ['', 'let', 'let til middel', 'middel', 'middel til fyldig', 'fyldig'], MED = ['', 'Bronze', 'Sølv', 'Guld'];

export function writePages({ root, date, beers, kb, shops }) {
  const G = kb.stile, H = kb.humle, C = kb.countries, by = L => Object.fromEntries(L.map(x => [x.id, x])), g1 = by(G), h1 = by(H), c1 = by(C), f1 = by(kb.foods), sh = by(shops);
  const day = new Date(date + 'T12:00').toLocaleDateString('da-DK', { day: 'numeric', month: 'long', year: 'numeric' });
  for (const d of ['stil', 'humle', 'land', 'oel']) { // kun mapper, denne fil selv har skrevet
    const p = path.join(root, d); if (!fs.existsSync(p)) continue;
    for (const x of fs.readdirSync(p)) { const f = path.join(p, x, 'index.html'); if (fs.existsSync(f) && fs.readFileSync(f, 'utf8').includes(MARK)) fs.rmSync(path.join(p, x), { recursive: true }); }
  }
  const urls = ['/'];
  const page = (url, { title, desc, h1: head, app, body, ld, crumb }) => {
    const u = SITE + url, dir = path.join(root, url); fs.mkdirSync(dir, { recursive: true }); urls.push(url);
    fs.writeFileSync(path.join(dir, 'index.html'), `<!DOCTYPE html>
<html lang="da">
<head>
${MARK}
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${u}">
<meta property="og:type" content="website"><meta property="og:site_name" content="Ølish"><meta property="og:locale" content="da_DK">
<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:url" content="${u}"><meta property="og:image" content="${SITE}/img/og.jpg">
<link rel="icon" href="${BASE}/img/icon-192.png">
<link rel="stylesheet" href="${BASE}/css/oelish.css?v=1">
${ld ? `<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>\n` : ''}</head>
<body class="static">
<header class="top"><div class="top-in"><a class="logo" href="${BASE}/">Ølish</a><nav class="snav"><a href="${BASE}/#/alle">Find øl</a><a href="${BASE}/#/tilbud">Tilbud</a><a href="${BASE}/#/stilarter">Stilarter</a><a href="${BASE}/#/humle">Humle</a></nav></div></header>
<main>
<div class="crumbs"><a href="${BASE}/">Ølish</a>${crumb.map(([l, t]) => `<span>›</span>${l ? `<a href="${BASE}${l}">${esc(t)}</a>` : esc(t)}`).join('')}</div>
<h1>${esc(head)}</h1>
${body}
<p><a class="btn pri" href="${BASE}/#${app}">Åbn på Ølish – søg, sammenlign og gem</a></p>
</main>
<footer><div class="in"><div><b>Ølish</b> – specialøl fra danske netbutikker, forklaret. Priser hentet ${day} fra butikkernes egne sider; de kan have ændret sig.</div><div><a href="${BASE}/#/om">Metode og kilder</a></div></div></footer>
</body>
</html>
`);
  };
  const ps = w => new Set(w.offers.filter(o => o.st).map(o => o.s)).size;
  const name = w => { const a = fold(w.pr || ''), b = fold(w.n); return (w.pr && b !== a && !b.startsWith(a + ' ') ? w.pr + ' ' : '') + w.n + (w.y ? ' ' + w.y : '') + (w.z && w.z !== 33 ? ` (${dk(w.z)} cl)` : ''); };
  const live = beers.filter(w => w.offers.some(o => o.st)), url = new Map(), taken = new Set();
  for (const w of [...live].sort((a, b) => ps(b) - ps(a) || (a.id < b.id ? -1 : 1))) { if (ps(w) < PAGE_SHOPS) continue; const s = slug(name(w)); if (!s || taken.has(s)) continue; taken.add(s); url.set(w.id, `/oel/${s}/`); }
  const href = w => BASE + (url.get(w.id) || '/#/oel/' + w.id), price = w => `${kr(cp(w))} kr.${w.pm ? ` <span class="tiny muted">pr. stk. ved ${w.pq}</span>` : ''}`;
  const table = L => `<div class="card scroll-x" style="padding:0"><table class="tbl"><thead><tr><th>Øl</th><th>Styrke</th><th class="r">Laveste pris</th><th class="r">Pr. liter</th><th class="r">Butikker</th></tr></thead><tbody>${L.map(w => `<tr><td><a href="${href(w)}">${esc(name(w))}</a></td><td class="muted">${w.ab != null ? dk(w.ab) + ' %' : ''}</td><td class="r num">${price(w)}</td><td class="r num">${w.z ? kr(Math.round(cp(w) / w.z * 100)) + ' kr.' : ''}</td><td class="r">${ps(w)}</td></tr>`).join('')}</tbody></table></div>`;
  // de øl, flest butikker har, først; højst to pr. bryggeri; øl over 300 kr. er ikke med
  const best = (L, n = 20) => { const per = {}, fam = new Set(); return [...L].filter(w => cp(w) <= 300).sort((a, b) => ps(b) - ps(a) || cp(a) - cp(b) || (a.id < b.id ? -1 : 1)).filter(w => !fam.has(w.fid) && fam.add(w.fid) && (per[w.pr] = (per[w.pr] || 0) + 1) <= 2).slice(0, n); };
  const list = (L, u) => L.map(x => `<a class="chip" href="${BASE}${u}${x.id.toLowerCase()}/">${esc(x.name)}</a>`).join(' '), chips = (L, k = '') => `<p class="chips">${L.map(a => `<span class="chip${k}">${esc(a)}</span>`).join(' ')}</p>`;
  const stock = (L, what) => { const s = L.filter(w => w.z).map(w => cp(w) / w.z * 100).sort((a, b) => a - b); return L.length ? `<p>Ølish følger lige nu <b>${kr(L.length)} øl</b> ${what} på lager i danske netbutikker${s.length > 4 ? `. Halvdelen koster under ${kr(Math.round(s[s.length >> 1]))} kr. pr. liter` : ''}.</p>` : ''; };
  const wC = {}, wG = {}, wH = {}, add = (m, k, w) => (m[k] = m[k] || []).push(w);
  for (const w of live) { if (w.co) add(wC, w.co, w); for (const x of w.g) add(wG, x, w); for (const x of w.hu || []) add(wH, x, w); }
  const okC = new Set(C.filter(c => (wC[c.id] || []).length >= 3).map(c => c.id)), okH = new Set(H.filter(x => (wH[x.id] || []).length >= 3).map(x => x.id)), fd = ids => (ids || []).map(x => (f1[x] || {}).name).filter(Boolean);
  for (const g of G) { const L = wG[g.id] || [], co = c1[g.co], sim = (g.similar || []).map(x => g1[x[0]]).filter(Boolean).slice(0, 6);
    page(`/stil/${g.id}/`, { title: `${g.name}: smag, mad og priser – Ølish`, desc: `${g.name} smager typisk af ${g.aromas.slice(0, 4).join(', ')}. Se, hvad den passer til, og hvad øllene koster i danske butikker.`, h1: g.name, app: '/stil/' + g.id, crumb: [['/#/stilarter', 'Stilarter'], [null, g.name]],
      body: `<p class="lede">${esc(g.text)}</p>
<p>${TYPES[g.color]}${g.origin ? ` fra ${esc(g.origin)}` : ''}. Styrken er typisk ${g.abv.map(dk).join('–')} %, kroppen ${BODY[g.body]}, bitterheden ${LV[g.bitter]} og syren ${LV[g.acid]}. ${g.aging[1] <= 1 ? 'Den skal drikkes frisk.' : `Den kan typisk gemmes ${g.aging[0] ? g.aging[0] + '–' : 'op til '}${g.aging[1]} år.`}</p>
<h2>Smager af</h2>${chips(g.aromas, ' gold')}<h2>Passer til</h2>${chips(fd(g.food))}
${L.length ? `<h2>${esc(g.name)} i danske butikker</h2>${stock(L, 'i stilen')}${table(best(L))}` : ''}${co && okC.has(co.id) ? `<h2>Land</h2><p class="chips">${list([co], '/land/')}</p>` : ''}${sim.length ? `<h2>Stile, der ligner</h2><p class="chips">${list(sim, '/stil/')}</p>` : ''}` }); }
  for (const x of H) { if (!okH.has(x.id)) continue; const L = wH[x.id], co = c1[x.co], st = {}; for (const w of L) if (w.g[0]) st[w.g[0]] = (st[w.g[0]] || 0) + 1; const top = Object.entries(st).sort((a, b) => b[1] - a[1]).slice(0, 6).map(e => g1[e[0]]).filter(Boolean);
    page(`/humle/${x.id}/`, { title: `${x.name}: humlen, duften og øllene – Ølish`, desc: `Humlen ${x.name} dufter af ${x.aromas.slice(0, 4).join(', ')}. Se øl med ${x.name} og priserne i danske butikker.`, h1: `Humlen ${x.name}`, app: '/humle/' + x.id, crumb: [['/#/humle', 'Humle'], [null, x.name]],
      body: `<p class="lede">${esc(x.text)}</p>${co ? `<p>Kommer fra ${esc(co.name)}.</p>` : ''}<h2>Dufter af</h2>${chips(x.aromas, ' gold')}
<h2>Øl med ${esc(x.name)} i danske butikker</h2>${stock(L, 'med humlen')}${table(best(L))}${top.length ? `<h2>Bruges mest i</h2><p class="chips">${list(top, '/stil/')}</p>` : ''}` }); }
  for (const c of C) { if (!okC.has(c.id)) continue; const L = wC[c.id], pr = {}; for (const w of L) if (w.pr) pr[w.pr] = (pr[w.pr] || 0) + 1;
    page(`/land/${c.id.toLowerCase()}/`, { title: `Øl fra ${c.name}: stile, bryggerier og priser – Ølish`, desc: String(c.text).slice(0, 155), h1: `Øl fra ${c.name}`, app: '/land/' + c.id, crumb: [['/#/kort', 'Lande'], [null, c.name]],
      body: `<p class="lede">${esc(c.text)}</p>${(c.stile || []).length ? `<h2>Stile</h2><p class="chips">${list(c.stile.map(s => g1[s]).filter(Boolean), '/stil/')}</p>` : ''}
<h2>Bryggerier med flest øl på lager</h2><p class="chips">${Object.entries(pr).sort((a, b) => b[1] - a[1]).slice(0, 20).map(([p]) => `<a class="chip" href="${BASE}/#/bryggeri/${encodeURIComponent(p)}">${esc(p)}</a>`).join(' ')}</p>
<h2>Øl fra ${esc(c.name)} i danske butikker</h2>${stock(L, 'herfra')}${table(best(L))}` }); }
  for (const w of live) { const u = url.get(w.id); if (!u) continue; const N = name(w), O = w.offers.filter(o => o.st && !o.mk).sort((a, b) => a.p - b.p); if (O.length < 2) { url.delete(w.id); continue; } const co = c1[w.co], P = O.map(o => o.p), st = w.g.map(x => g1[x]).filter(Boolean);
    page(u, { title: `${N}: pris i ${O.length} butikker – Ølish`, desc: `${N}${st[0] ? ', ' + st[0].name.toLowerCase() : ''}${co ? ' fra ' + co.name : ''}: sammenlign prisen i ${O.length} danske butikker. Fra ${kr(P[0])} kr. for én${w.pm ? `, ${kr(w.pm)} kr. pr. stk. ved ${w.pq}` : ''}.`, h1: N, app: '/oel/' + w.id, crumb: [co && okC.has(co.id) ? [`/land/${co.id.toLowerCase()}/`, co.name] : null, st[0] ? [`/stil/${st[0].id}/`, st[0].name] : null, [null, w.n]].filter(Boolean),
      ld: { '@context': 'https://schema.org', '@type': 'Product', name: N, category: TYPES[w.c], ...(w.pr ? { brand: { '@type': 'Brand', name: w.pr } } : {}), offers: { '@type': 'AggregateOffer', priceCurrency: 'DKK', lowPrice: Math.min(...P), highPrice: Math.max(...P), offerCount: O.length } },
      body: `<p class="lede">${[st[0] ? esc(st[0].name) : TYPES[w.c], w.ab != null ? 'på ' + dk(w.ab) + ' %' : null, w.pr ? 'fra ' + esc(w.pr) : null, co ? 'i ' + esc(co.name) : null].filter(Boolean).join(' ')}. Fra ${kr(P[0])} kr.${w.z ? ` for ${dk(w.z)} cl, ${kr(Math.round(P[0] / w.z * 100))} kr. pr. liter` : ''}.</p>
<h2>Priser i danske butikker</h2><div class="card scroll-x" style="padding:0"><table class="tbl"><thead><tr><th>Butik</th><th class="r">1 stk.</th><th>Mængdepris pr. stk.</th></tr></thead><tbody>${O.map(o => `<tr><td><a href="${esc(o.u)}" rel="nofollow noopener">${esc((sh[o.s] || {}).name || o.s)}</a></td><td class="r num">${kr(o.p)} kr.</td><td class="muted">${(o.t || []).map(([n, p]) => `${kr(p)} kr. ved ${n}`).join(', ') || '–'}</td></tr>`).join('')}</tbody></table></div>
${st.length ? `<h2>Stil</h2><p class="chips">${list(st, '/stil/')}</p><p>${esc(st[0].text)}</p>` : ''}${(w.hu || []).length ? `<h2>Humle</h2><p class="chips">${list(w.hu.filter(x => okH.has(x)).map(x => h1[x]), '/humle/')}</p>` : ''}
${(w.aw || []).length ? `<h2>Medaljer</h2><p>${w.aw.map(a => `${MED[a.m]} ved ${esc(a.c)} ${a.y}`).join(' · ')}</p>` : ''}
${w.dw ? `<h2>Drik nu eller gem?</h2><p>${w.dw.fresh ? 'Drik den frisk, helst inden for et halvt år.' : `${w.dw.from}–${w.dw.to} (Ølish' estimat ud fra stil, styrke og årgang).`}</p>` : ''}` }); }
  fs.writeFileSync(path.join(root, 'sitemap.xml'), '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + urls.map(u => `<url><loc>${SITE}${u}</loc><lastmod>${date}</lastmod></url>`).join('\n') + '\n</urlset>\n');
  return { stil: G.length, humle: okH.size, land: okC.size, oel: url.size };
}
