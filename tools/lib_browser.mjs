// Fælles for testene: en browser, der læser siden direkte fra mappen (ingen lokal server), så testene er hurtige og ens hver gang.
import { chromium } from 'playwright'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
export const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url))), BASE = 'http://oelish.localhost/';
const MIME = { html: 'text/html; charset=utf-8', js: 'application/javascript; charset=utf-8', css: 'text/css; charset=utf-8', json: 'application/json; charset=utf-8', png: 'image/png', jpg: 'image/jpeg', svg: 'image/svg+xml', webmanifest: 'application/manifest+json' };
const cdn = new Map(); // CDN-filer hentes én gang pr. kørsel
export const launch = () => chromium.launch();
// images: true henter også butikkernes billeder (til skærmbilleder)
export async function context(b, { errs = [], images = false, extra = null, ...o } = {}) {
  const x = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block', locale: 'da-DK', timezoneId: 'Europe/Copenhagen', ...o });
  await x.route('**/*', async r => {
    const u = r.request().url();
    if (extra) { const e = await extra(r, u); if (e) return; }
    if (u.startsWith(BASE)) { let f = decodeURIComponent(new URL(u).pathname); if (f.endsWith('/')) f += 'index.html'; const p = path.join(ROOT, f); if (!p.startsWith(ROOT) || !fs.existsSync(p)) return r.fulfill({ status: 404, body: '' }); return r.fulfill({ body: fs.readFileSync(p), contentType: MIME[p.split('.').pop()] || 'application/octet-stream' }); }
    if (u.includes('cdn.jsdelivr.net')) { if (!cdn.has(u)) cdn.set(u, fetch(u).then(async s => ({ body: Buffer.from(await s.arrayBuffer()), contentType: s.headers.get('content-type'), headers: { 'access-control-allow-origin': '*' } }))); return r.fulfill(await cdn.get(u)); }
    return images ? r.continue() : r.abort();
  });
  x.on('page', p => { p.on('pageerror', e => errs.push(p.url().replace(BASE, '') + ' ' + e.message)); p.on('console', m => { if (m.type() === 'error' && !/net::ERR|Failed to load resource/.test(m.text())) errs.push(p.url().replace(BASE, '') + ' konsol: ' + m.text().slice(0, 200)); }); p.on('response', s => { if (s.status() >= 400 && s.url().startsWith(BASE)) errs.push(p.url().replace(BASE, '') + ' ' + s.status() + ' ' + s.url().replace(BASE, '')); }); });
  return x;
}
export const J = f => JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8'));
let bad = 0; export const ok = (c, t) => { if (!c) bad++; console.log((c ? 'ok   ' : 'FEJL ') + t); return !!c; };
export const slut = errs => { console.log([...new Set(errs || [])].join('\n') || 'ingen JS-fejl'); if (errs && errs.length) bad++; console.log(bad ? bad + ' FEJL' : 'ALT OK'); process.exitCode = bad ? 1 : 0; };
