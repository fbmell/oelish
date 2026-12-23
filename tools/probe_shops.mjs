#!/usr/bin/env node
// Ølish – afprøv butikker: hvilken platform kører de, og kan kataloget hentes via butikkens egne offentlige produktlister?
//   node tools/probe_shops.mjs tools/cache/kandidater.json [ud.json]      kandidater: [{"id","url"}]
// Synligt Chrome-vindue (som scrape_local). Møder vi en robot-kontrol, ventes kort på, at den går over af sig selv – ellers springes over.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { createRequire } from 'node:module';
const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url))); const { chromium } = createRequire(import.meta.url)('playwright');
const cand = JSON.parse(fs.readFileSync(process.argv[2], 'utf8')); const outF = process.argv[3] || path.join(ROOT, 'tools/cache/probe.json');
const profile = path.join(ROOT, 'tools/cache/chrome-profile'); fs.mkdirSync(profile, { recursive: true });
const ctx = await chromium.launchPersistentContext(profile, { channel: 'chrome', headless: false, viewport: { width: 1200, height: 800 }, locale: 'da-DK' });
const sleep = ms => new Promise(r => setTimeout(r, ms)); const res = [];
const CH = /just a moment|verifying your connection|verify you are human|attention required|et øjeblik|captcha|access denied/i;
async function one({ id, url }) {
  const page = await ctx.newPage(); const o = { id, url };
  try {
    const r = await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 }); o.http = r ? r.status() : 0; await sleep(1500);
    for (let k = 0; k < 8; k++) { o.title = await page.title().catch(() => ''); if (!CH.test(o.title)) { o.blocked = false; break; } o.blocked = true; await sleep(2000); }
    o.final = page.url(); if (o.blocked) return;
    Object.assign(o, await page.evaluate(async () => {
      const get = async u => { try { const c = new AbortController(); const t = setTimeout(() => c.abort(), 15000); const r = await fetch(u, { signal: c.signal }); const b = await r.text(); clearTimeout(t); return { s: r.status, h: r.headers.get('x-wp-total'), b }; } catch (e) { return { s: 0, b: '' }; } };
      const out = {}; const html = document.documentElement.innerHTML;
      out.hint = [...new Set((html.match(/cdn\.shopify|woocommerce|mage-|dandomain|shoporama|scannet|golden-planet|smartweb|dynamicweb|prestashop|squarespace|wix\.com|webflow|bigcommerce|ideal\.shop|weebly|one\.com|simplero|umbraco|hostedshop/gi) || []).map(x => x.toLowerCase()))].join(',');
      const s = await get('/products.json?limit=250'); let j = null; try { j = JSON.parse(s.b); } catch (e) { }
      if (j && j.products) { out.platform = 'shopify'; out.n = j.products.length; const t = {}; j.products.forEach(p => { t[p.product_type || '-'] = (t[p.product_type || '-'] || 0) + 1; }); out.types = Object.entries(t).sort((a, b) => b[1] - a[1]).slice(0, 12); out.avail = j.products.filter(p => p.variants.some(v => v.available)).length; out.sample = j.products.slice(0, 40).filter((_, i) => i % 13 === 0).map(p => ({ t: p.title, v: p.vendor, ty: p.product_type, tags: (p.tags || []).slice(0, 14), pr: p.variants.map(v => [v.title, v.price]).slice(0, 3), b: (p.body_html || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').slice(0, 260) })); return out; }
      const w = await get('/wp-json/wc/store/v1/products?per_page=10'); let k = null; try { k = JSON.parse(w.b); } catch (e) { }
      if (Array.isArray(k)) { out.platform = 'woo'; out.n = +w.h || k.length; out.sample = k.slice(0, 4).map(p => ({ t: p.name, cat: (p.categories || []).map(c => c.name), at: (p.attributes || []).map(a => a.name + ': ' + (a.terms || []).map(t => t.name).slice(0, 3).join('/')), pr: p.prices && p.prices.price, cur: p.prices && p.prices.currency_code, b: (p.short_description || p.description || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').slice(0, 260) })); return out; }
      out.platform = '?'; out.links = [...new Set([...document.querySelectorAll('a[href]')].map(a => a.getAttribute('href')).filter(h => /(oel|øl|%C3%B8l|beer|\/ol[\/-]|ipa|stout|shop)/i.test(h)))].slice(0, 14);
      return out;
    }));
  } catch (e) { o.err = String(e.message || e).slice(0, 120); } finally { res.push(o); await page.close().catch(() => { }); }
}
let i = 0; await Promise.all(Array.from({ length: 8 }, async () => { while (i < cand.length) await one(cand[i++]); }));
await ctx.close(); fs.writeFileSync(outF, JSON.stringify(res, null, 1));
for (const o of res.sort((a, b) => (a.platform || 'z').localeCompare(b.platform || 'z') || (b.n || 0) - (a.n || 0))) console.log([o.id, o.blocked ? 'ROBOTKONTROL' : o.err ? 'FEJL ' + o.err.slice(0, 60) : o.platform + ' n=' + (o.n ?? '') + (o.avail != null ? ' lager=' + o.avail : ''), o.http, o.platform === '?' ? (o.hint || '') + ' ' + (o.title || '').slice(0, 40) + ' ' + (o.links || []).slice(0, 5).join(' ') : ''].join(' | '));
