// Ølish service worker: siden virker uden net, når den først har været åbnet.
// – App-filer (HTML, CSS, JS): nettet først (højst 3 s), ellers den gemte udgave – så en rettelse slår igennem med det samme.
// – D3/topojson og skrifttyper fra CDN: den gemte udgave først.
// – data/meta.json: nettet først, ellers den gemte. Øvrige data hentes med ?v=<build> og gemmes pr. udgave; når en ny udgave
//   gemmes, slettes den gamle. Uden net bruges den senest gemte udgave af filen.
// <app-filer>
const SHELL = ["./", "index.html", "css/oelish.css", "manifest.webmanifest", "img/icon-192.png", "img/icon-512.png", "img/apple-touch-icon.png", "js/app.js?v=1", "js/comp.js", "js/data.js", "js/features.js", "js/filters.js", "js/install.js", "js/map.js", "js/nav.js", "js/room.js", "js/store.js", "js/stylemap.js", "js/sync-config.js", "js/sync.js", "js/ui.js", "js/lib/aging.js", "js/lib/aromas.js", "js/lib/faces.js", "js/lib/friend.js", "js/lib/goodprice.js", "js/lib/img.js", "js/lib/libs.js", "js/lib/norm.js", "js/lib/palate.js", "js/lib/picks.js", "js/lib/price.js", "js/lib/qr.js", "js/lib/search.js", "js/lib/taste.js", "js/views/about.js", "js/views/beer.js", "js/views/beers.js", "js/views/blind.js", "js/views/breweries.js", "js/views/brewery.js", "js/views/cellar.js", "js/views/compare.js", "js/views/country.js", "js/views/daily.js", "js/views/deals.js", "js/views/food.js", "js/views/friend.js", "js/views/friends.js", "js/views/home.js", "js/views/humle.js", "js/views/learn.js", "js/views/map.js", "js/views/medals.js", "js/views/notfound.js", "js/views/quiz.js", "js/views/region.js", "js/views/room.js", "js/views/scan.js", "js/views/season.js", "js/views/shared.js", "js/views/shops.js", "js/views/sip.js", "js/views/stil.js", "js/views/stile.js", "js/views/suggest.js", "js/views/taste.js", "js/views/theme.js", "js/views/value.js"];
const SHELL_V = "oelish-app-49c9e341";
// </app-filer>
const DATA = 'oelish-data', LIBS = 'oelish-libs';

self.addEventListener('install', e => { e.waitUntil(caches.open(SHELL_V).then(c => c.addAll(SHELL)).catch(() => null).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('oelish-app-') && k !== SHELL_V).map(k => caches.delete(k)))).then(() => self.clients.claim())); });

self.addEventListener('fetch', e => {
  const req = e.request; if (req.method !== 'GET') return;
  const u = new URL(req.url);
  if (u.origin === location.origin) {
    if (/\/data\//.test(u.pathname)) e.respondWith(/\/meta\.json$/.test(u.pathname) ? netFirst(req, DATA, true) : data(req, u));
    else e.respondWith(netFirst(req, SHELL_V, false));
  } else if (/(^|\.)cdn\.jsdelivr\.net$|^fonts\.(googleapis|gstatic)\.com$/.test(u.hostname)) e.respondWith(cacheFirst(req, LIBS));
});

const timeout = (p, ms) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms))]);
async function netFirst(req, name, strip) {
  const c = await caches.open(name), key = strip ? stripSearch(req) : req;
  // app-filerne genvalideres hos GitHub Pages (som ellers lader browseren genbruge dem i 10 min. efter en ny udgave)
  const go = () => strip ? fetch(req) : fetch(req.mode === 'navigate' ? req.url : req, { cache: 'no-cache', credentials: 'same-origin' });
  try { const r = await timeout(go(), 3000); if (r.ok) c.put(key, r.clone()); return r; }
  catch (err) { const hit = (await c.match(key)) || (await c.match(req, { ignoreSearch: true })); if (hit) return hit; throw err; }
}
async function cacheFirst(req, name) {
  const c = await caches.open(name); const hit = await c.match(req); if (hit) return hit;
  const r = await fetch(req); if (r.ok || r.type === 'opaque') c.put(req, r.clone()); return r;
}
const stripSearch = req => new Request(new URL(req.url).origin + new URL(req.url).pathname);
async function data(req, u) {
  const c = await caches.open(DATA);
  const hit = await c.match(req); if (hit) return hit; // samme udgave (?v=) er allerede gemt
  try {
    const r = await fetch(req);
    if (r.ok) { const old = await c.keys(); for (const k of old) { const ku = new URL(k.url); if (ku.pathname === u.pathname && ku.search !== u.search) c.delete(k); } c.put(req, r.clone()); }
    return r;
  } catch (err) { const any = await c.match(req, { ignoreSearch: true }); if (any) return any; throw err; }
}
