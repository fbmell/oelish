#!/usr/bin/env node
// Ølish – hent butikkernes egne offentlige produktlister (Shopify /products.json, WooCommerce /wp-json/wc/store) i et SYNLIGT Chrome-vindue
// og gem dem råt i tools/cache/katalog/<butik>.json. Tolkningen sker bagefter i scrape/tolk.mjs, så en rettet læsefejl ikke kræver nye opslag.
//   node tools/hent.mjs              alle butikker i scrape/butikker.json (højst 8 ad gangen)
//   node tools/hent.mjs trappist …   kun de nævnte            OEL_PAR=4   færre samtidige        OEL_INFO=1   også fragtsider og robots.txt
// Pause mellem hvert opslag. Møder vi en robot-kontrol, ventes kort på, at den går over af sig selv – ellers springes butikken over.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { createRequire } from 'node:module';
const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url))); const { chromium } = createRequire(import.meta.url)('playwright');
const LIST = process.env.OEL_LIST || path.join(ROOT, 'scrape/butikker.json');
const want = process.argv.slice(2), SHOPS = (d => d.shops || d)(JSON.parse(fs.readFileSync(LIST, 'utf8'))).filter(s => (!want.length || want.includes(s.id)) && (s.p === 'shopify' || s.p === 'woo'));
const OUT = path.join(ROOT, 'tools/cache/katalog'); fs.mkdirSync(OUT, { recursive: true });
const PAR = +(process.env.OEL_PAR || 8), INFO = !!process.env.OEL_INFO;
const profile = path.join(ROOT, 'tools/cache/chrome-profile'); fs.mkdirSync(profile, { recursive: true });
const ctx = await chromium.launchPersistentContext(profile, { channel: 'chrome', headless: false, viewport: { width: 1200, height: 800 }, locale: 'da-DK' });
const sleep = ms => new Promise(r => setTimeout(r, ms)); const CH = /just a moment|verifying your connection|verify you are human|attention required|et øjeblik|access denied/i; const res = [];
async function one(s) {
  const page = await ctx.newPage(), t0 = Date.now();
  try {
    await page.goto(s.url, { waitUntil: 'domcontentloaded', timeout: 45000 }); await sleep(1200);
    for (let k = 0; CH.test(await page.title().catch(() => '')); k++) { if (k > 9) throw new Error('robot-kontrol – springes over'); await sleep(2000); }
    const d = await page.evaluate(async ({ p, col, cat, INFO }) => {
      const wait = ms => new Promise(r => setTimeout(r, ms));
      const get = async u => { for (let i = 0; i < 4; i++) { await wait(450); try { const r = await fetch(u); if (r.status === 429 || r.status >= 500) { await wait(4000 * (i + 1)); continue; } return { ok: r.ok, st: r.status, tp: +r.headers.get('x-wp-totalpages') || 0, b: await r.text() }; } catch (e) { await wait(1500); } } return { ok: false, st: 0, b: '' }; };
      const J = async u => { const r = await get(u); try { return Object.assign(r, { j: JSON.parse(r.b) }); } catch (e) { return r; } };
      const out = { products: [], err: [] };
      if (p === 'shopify') {
        const c = await J('/collections.json?limit=250'); out.cols = ((c.j || {}).collections || []).map(x => [x.handle, x.title, x.products_count]);
        const seen = new Set();
        for (const base of (col && col.length ? col.map(x => '/collections/' + x) : [''])) for (let pg = 1; pg <= 30; pg++) {
          const r = await J(base + '/products.json?limit=250&page=' + pg); const L = (r.j || {}).products; if (!L) { out.err.push(base + ' side ' + pg + ': ' + r.st); break; }
          for (const x of L) if (!seen.has(x.id)) { seen.add(x.id); out.products.push({ id: x.id, t: x.title, h: x.handle, v: x.vendor, ty: x.product_type, tags: x.tags, b: x.body_html, im: x.images && x.images[0] && x.images[0].src, at: x.published_at, col: base.split('/')[2], vs: x.variants.map(v => ({ id: v.id, t: v.title, sku: v.sku, p: v.price, cp: v.compare_at_price, a: v.available, g: v.grams })) }); }
          if (L.length < 250) break;
        }
      } else {
        const c = await J('/wp-json/wc/store/v1/products/categories?per_page=100'); out.cols = Array.isArray(c.j) ? c.j.map(x => [x.id, x.name, x.count, x.parent]) : [];
        const seen = new Set();
        for (const q of (cat && cat.length ? cat.map(x => '&category=' + x) : [''])) for (let pg = 1, tp = 1; pg <= tp && pg <= 30; pg++) {
          const r = await J('/wp-json/wc/store/v1/products?per_page=100&page=' + pg + q); if (!Array.isArray(r.j)) { out.err.push(q + ' side ' + pg + ': ' + r.st); break; } tp = r.tp || 1;
          for (const x of r.j) if (!seen.has(x.id)) { seen.add(x.id); out.products.push({ id: x.id, t: x.name, h: x.permalink, sku: x.sku, ty: x.type, cat: (x.categories || []).map(y => y.name), tags: (x.tags || []).map(y => y.name), br: (x.brands || []).map(y => y.name), at: (x.attributes || []).map(a => [a.name, (a.terms || []).map(y => y.name)]), b: x.description, sb: x.short_description, im: x.images && x.images[0] && x.images[0].src, p: x.prices && x.prices.price, rp: x.prices && x.prices.regular_price, rng: x.prices && x.prices.price_range, mu: x.prices && x.prices.currency_minor_unit, cur: x.prices && x.prices.currency_code, a: x.is_in_stock, st: x.stock_availability && x.stock_availability.text }); }
        }
      }
      if (INFO) {
        const txt = h => { const e = new DOMParser().parseFromString(h, 'text/html'); e.querySelectorAll('script,style,header,footer,nav,svg').forEach(x => x.remove()); return (e.body ? e.body.textContent : '').replace(/\s+/g, ' ').trim(); };
        const rb = await get('/robots.txt'); out.robots = rb.ok ? rb.b.slice(0, 6000) : null; out.info = [];
        const front = document.body.innerText; out.front = (front.match(/[^\n]{0,80}(?:fragt|levering)[^\n]{0,100}/gi) || []).slice(0, 8);
        const links = [...new Set([...document.querySelectorAll('a[href]')].filter(a => /fragt|levering|shipping|forsendelse|handelsbeting|betingelser|terms/i.test(a.textContent + ' ' + a.getAttribute('href'))).map(a => a.href).filter(u => { try { return new URL(u).host === location.host; } catch (e) { return false; } }))].sort((a, b) => /fragt|levering|shipping/i.test(b) - /fragt|levering|shipping/i.test(a)).slice(0, 2);
        if (p === 'shopify') links.unshift('/policies/shipping-policy');
        for (const u of links) { const r = await get(u); if (!r.ok) continue; const t = txt(r.b); const m = t.match(/[^.!?]{0,160}(?:fragt|levering|shipping|forsendelse|porto)[^.!?]{0,200}/gi) || []; out.info.push([u, m.filter(x => /\d/.test(x)).slice(0, 10).map(x => x.trim())]); }
      }
      return out;
    }, { p: s.p, col: s.col, cat: s.cat, INFO });
    const f = path.join(OUT, s.id + '.json'); const old = fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : {};
    if (!INFO) for (const k of ['robots', 'info', 'front']) if (old[k]) d[k] = old[k];
    if (!d.products.length) throw new Error('ingen varer: ' + d.err.join('; '));
    fs.writeFileSync(f, JSON.stringify(Object.assign({ id: s.id, p: s.p, url: new URL(page.url()).origin, date: new Date().toISOString().slice(0, 10) }, d)));
    res.push([s.id, d.products.length, d.err.join('; '), Math.round((Date.now() - t0) / 1000)]);
  } catch (e) { res.push([s.id, 'FEJL', String(e.message || e).slice(0, 140), Math.round((Date.now() - t0) / 1000)]); }
  finally { await page.close().catch(() => { }); }
  console.log(res.at(-1).join(' | '));
}
let i = 0; await Promise.all(Array.from({ length: Math.min(PAR, SHOPS.length) }, async () => { while (i < SHOPS.length) await one(SHOPS[i++]); }));
await ctx.close(); console.log('\n' + res.filter(r => r[1] !== 'FEJL').length + ' butikker hentet, ' + res.filter(r => r[1] !== 'FEJL').reduce((a, r) => a + r[1], 0) + ' varer; fejl: ' + (res.filter(r => r[1] === 'FEJL').map(r => r[0]).join(', ') || 'ingen'));
