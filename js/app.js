// Ølish – app-skal: router, topbar, global søgning, tema.
import { h, ICONS, LOGO, TYPES, toast } from './ui.js';
import { D, init, beers, allBeers, beerName, warmBeer } from './data.js';
import { fold } from './lib/norm.js';
import * as store from './store.js';
import { parseQuery, matchBeers, relSort } from './lib/search.js';
import { parseHash } from './nav.js';
import { price } from './lib/price.js';
import * as inst from './install.js';
import * as sync from './sync.js';

// Menuen: fem faste punkter (på mobil i bunden af skærmen), hver med sine undersider i rækken under toppen. more = sider, der hører til
// punktet uden at stå i rækken; [rute]: 'underside', der er markeret, når man står på ruten.
const NAV = [
  { r: '', t: 'Hjem', ic: 'home', sub: [] },
  { r: 'alle', t: 'Find øl', ic: 'search', sub: [['alle', 'Alle øl'], ['tilbud', 'Tilbud'], ['bedste-koeb', 'Bedste køb'], ['medaljer', 'Medaljer'], ['mad', 'Mad og øl'], ['forslag', 'Til dig'], ['tema', 'Temaer'], ['bryggerier', 'Bryggerier']], more: { oel: 'alle', scan: 'alle', bryggeri: 'bryggerier', butikker: '', sammenlign: '', delt: '' } },
  { r: 'smagning', t: 'Smag', ic: 'glass', sub: [['smagning', 'Smag en øl'], ['dagens', 'Dagens gæt'], ['blind', 'Blindsmagning'], ...(sync.enabled ? [['rum', 'Smag sammen']] : [])], more: { smag: 'smagning' } },
  { r: 'kaelder', t: 'Min øl', ic: 'cellar', sub: [['kaelder', 'Min kælder'], ['venner', 'Venner']], more: { ven: 'venner', eftersmag: '', saeson: '' } },
  { r: 'laer', t: 'Lær', ic: 'book', sub: [['laer', 'Forløb'], ['stilarter', 'Stilarter'], ['humle', 'Humle'], ['kort', 'Lande og kort'], ['quiz', 'Quiz']], more: { stil: 'stilarter', land: 'kort', region: 'kort' } },
];
const ROUTES = {
  '': 'home', alle: 'beers', oel: 'beer', tilbud: 'deals', stilarter: 'stile', stil: 'stil', humle: 'humle', kort: 'map', land: 'country', region: 'region', bryggerier: 'breweries', bryggeri: 'brewery', medaljer: 'medals',
  mad: 'food', laer: 'learn', quiz: 'quiz', kaelder: 'cellar', forslag: 'suggest', sammenlign: 'compare', butikker: 'shops', om: 'about', 'bedste-koeb': 'value', scan: 'scan', blind: 'blind', tema: 'theme', delt: 'shared', dagens: 'daily', smag: 'sip', eftersmag: 'season', saeson: 'season', venner: 'friends', ven: 'friend', rum: 'room', smagning: 'taste'
};

function theme(t) {
  if (!t) t = localStorage.getItem('oelish.theme') || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
  document.documentElement.dataset.theme = t; localStorage.setItem('oelish.theme', t);
  const b = document.querySelector('#themebtn'); if (b) b.innerHTML = t === 'dark' ? ICONS.sun : ICONS.moon;
}

function shell() {
  const search = h('input', { type: 'search', placeholder: 'Søg øl, bryggeri, stil …', 'aria-label': 'Søg', autocomplete: 'off' });
  const res = h('div.gresults', { hidden: true });
  // ønskelisten: hjerte med antal øl (prisvagten – forsiden viser, hvad der er blevet billigere siden sidst)
  const hbadge = h('span.badge');
  const wishLink = h('a.iconbtn.boxlink', { href: '#/kaelder?tab=oenskeliste', title: 'Min ønskeliste (prisvagt)', 'aria-label': 'Min ønskeliste', html: ICONS.heart }, hbadge);
  const updW = () => { const n = store.get().wish.length; hbadge.textContent = n > 99 ? '99+' : n; hbadge.hidden = !n; };
  store.onChange(updW); updW();
  const top = h('header.top', h('div.top-in',
    h('a.logo', { href: '#/', html: LOGO + '<span>Ølish</span>' }),
    h('nav.nav', { 'aria-label': 'Hovedmenu' }, NAV.map(n => h('a', { href: '#/' + n.r, 'data-r': n.r }, n.t))),
    h('div.top-r', h('div.gsearch', { html: ICONS.search }, search, res),
      wishLink,
      h('button.iconbtn#themebtn', { type: 'button', title: 'Lys/mørk', onclick: () => theme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark') }))), h('nav.subnav', { 'aria-label': 'Undersider', hidden: true }));
  const bar = h('nav.bbar', { 'aria-label': 'Hovedmenu' }, NAV.map(n => h('a', { href: '#/' + n.r, 'data-r': n.r }, h('span', { html: ICONS[n.ic] }), n.t)));
  const main = h('main#main');
  const foot = h('footer', h('div.in',
    h('div', h('b', 'Ølish'), ' – øl fra danske netbutikker, forklaret. Data fra butikkernes egne sider, konkurrencernes vinderlister og Natural Earth. Nyd med omtanke.'),
    h('div', h('a', { href: '#/om' }, 'Metode og kilder'), ' · ', h('a', { href: '#/butikker' }, 'Butikker og fragt'), ' · ', h('a', { href: 'https://github.com/fbmell/oelish' }, 'GitHub'), ' · ', h('a.themelink', { href: 'javascript:void 0', onclick: () => theme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark') }, 'Lyst/mørkt'), ' ', inst.installLink())));
  document.body.replaceChildren(top, main, foot, bar);
  globalSearch(search, res);
}

function globalSearch(inp, box) {
  let sel = -1, items = [];
  const run = async () => {
    const q0 = fold(inp.value.trim()); box.replaceChildren(); sel = -1; items = [];
    if (q0.length < 2) { box.hidden = true; return; }
    const ws = await beers();
    const P = parseQuery(inp.value, D);
    // stavefejl rettet ("cantilon" → "cantillon") – også for stile og regioner
    let q = q0; for (const [a, b] of P.fixed) q = q.replace(new RegExp('\\b' + a + '\\b'), b);
    const words = q.split(/\s+/);
    if (P.chips.length > P.words.length || P.fixed.length) box.appendChild(h('div.grp', 'Søger efter: ' + P.chips.join(' · ')));
    const hit = t => words.every(w => t.includes(w));
    const grp = (title, list) => { if (!list.length) return; box.appendChild(h('div.grp', title)); list.forEach(([href, label, sub]) => { const a = h('a', { href }, h('span', label), sub ? h('span.faint.small', { style: { marginLeft: 'auto' } }, sub) : null); items.push(a); box.appendChild(a); }); };
    grp('Stile', D.stile.filter(g => hit(fold(g.name + ' ' + g.syn.join(' ')))).slice(0, 5).map(g => ['#/stil/' + g.id, g.name, TYPES[g.color]]));
    grp('Bryggerier', D.producers.filter(p => hit(fold(p))).slice(0, 5).map(p => ['#/bryggeri/' + encodeURIComponent(p), p, 'bryggeri']));
    grp('Humle', D.humle.filter(x => hit(fold(x.name + ' ' + x.aliases.join(' ')))).slice(0, 3).map(x => ['#/humle/' + x.id, x.name, 'humle']));
    grp('Lande og egne', [...D.countries.filter(c => hit(fold(c.name))).map(c => ['#/land/' + c.id, c.name, 'land']), ...D.regions.filter(r => hit(fold(r.name + ' ' + r.aliases.join(' ')))).map(r => ['#/region/' + r.id, r.name, (D.country[r.co] || {}).name])].slice(0, 6));
    const rs = relSort(P); const L = matchBeers(ws, P, D).sort((a, b) => ((b.s & 1) - (a.s & 1)) || rs(a, b));
    grp('Øl', L.slice(0, 8).map(w => ['#/oel/' + w.id, beerName(w), w.p ? Math.round(price(w)) + ' kr.' : '']));
    if (ws.length) box.appendChild(h('a', { href: '#/alle?q=' + encodeURIComponent(inp.value.trim()) }, h('b', L.length ? `Vis alle ${L.length.toLocaleString('da-DK')} øl →` : 'Søg blandt alle øl →')));
    box.style.setProperty('--gtop', Math.round(inp.getBoundingClientRect().bottom + 6) + 'px');
    box.hidden = !box.children.length;
  };
  let t; inp.addEventListener('input', () => { clearTimeout(t); t = setTimeout(run, 120); });
  inp.addEventListener('focus', () => { run(); beers().then(() => allBeers()).then(() => { if (document.activeElement === inp) run(); }).catch(() => { }); }); // de udsolgte kommer med i søgningen
  inp.addEventListener('keydown', e => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); sel = Math.max(0, Math.min(items.length - 1, sel + (e.key === 'ArrowDown' ? 1 : -1))); items.forEach((a, i) => a.classList.toggle('sel', i === sel)); }
    if (e.key === 'Enter') { const a = items[sel] || (hasBeersNow() ? null : items[0]); if (a) location.hash = a.getAttribute('href'); else location.hash = '#/alle?q=' + encodeURIComponent(inp.value.trim()); box.hidden = true; inp.blur(); }
    if (e.key === 'Escape') { box.hidden = true; inp.blur(); }
  });
  document.addEventListener('click', e => { if (!e.target.closest('.gsearch')) box.hidden = true; });
  box.addEventListener('click', () => { box.hidden = true; inp.value = ''; });
}
const hasBeersNow = () => D.beers.length > 0;

function markNav(route) {
  const S = NAV.find(n => n.r === route || n.sub.some(x => x[0] === route) || (n.more && route in n.more));
  document.querySelectorAll('.nav a, .bbar a').forEach(a => { const on = !!S && a.dataset.r === S.r; a.classList.toggle('on', on); on ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'); });
  const bar = document.querySelector('.subnav'), cur = S && S.more && route in S.more ? S.more[route] : route;
  bar.hidden = !S || !S.sub.length; if (bar.hidden) return;
  if (bar.dataset.s !== S.r) { bar.dataset.s = S.r; bar.replaceChildren(h('div.subnav-in', S.sub.map(([r, t]) => h('a', { href: '#/' + r, 'data-r': r }, t)))); }
  bar.querySelectorAll('a').forEach(a => { const on = a.dataset.r === cur; a.classList.toggle('on', on); if (on) { const p = a.parentNode; p.scrollLeft = Math.max(0, a.offsetLeft - p.clientWidth / 2 + a.offsetWidth / 2); } });
}
let seq = 0;
async function route(stay) { // stay = tegn siden igen samme sted (prisvalget)
  const my = ++seq;
  const { route, args, q } = parseHash();
  const view = ROUTES[route] || 'notfound';
  markNav(route);
  const main = document.querySelector('#main');
  try {
    const mod = await import('./views/' + view + '.js');
    if (my !== seq) return;
    const el = h('div.fade-in');
    await mod.render(el, args, q);
    if (my !== seq) return;
    main.replaceChildren(el);
    if (stay !== true && !q._keep) window.scrollTo(0, 0);
    document.title = (el.dataset.title ? el.dataset.title + ' · ' : '') + 'Ølish';
  } catch (e) {
    console.error(e);
    main.replaceChildren(h('div.empty', h('h3', 'Noget gik galt'), h('p', String(e.message || e))));
  }
}

// Link fra en anden enhed: #synk=<kode> → spørg, forbind og vis Min kælder → Eksport og import. Koden står kun i #-delen
// (sendes aldrig til GitHub Pages) og fjernes fra adressen med det samme.
function syncArrive() {
  const m = location.hash.match(/^#synk=([a-z0-9-]+)$/i); if (!m) return false;
  history.replaceState(null, '', location.pathname + '#/kaelder?tab=data'); route();
  const c = sync.clean(m[1]), cur = sync.status();
  if (!sync.enabled) { toast('Synkronisering er ikke slået til på Ølish endnu.', 6000); return true; }
  if (!sync.validCode(c) || cur.code === c) return true;
  setTimeout(() => {
    if (!confirm('Forbind denne enhed med synkoden?\n\nDine data her (kælder, vurderinger, noter, ønskeliste og likes) flettes sammen med dataene fra den anden enhed.' + (cur.on ? '\n\nDenne enhed bruger i dag en anden synkode – den slås fra.' : ''))) return;
    sync.turnOn(c).then(() => { route(); const s = sync.status(); toast(s.err ? 'Kunne ikke synkronisere: ' + s.err : 'Forbundet – dine data er synkroniseret.', 6000); });
  }, 300);
  return true;
}

async function start() {
  inst.init();
  shell();
  theme();
  document.querySelector('#main').appendChild(h('div', h('div.skeleton', { style: { height: '260px', borderRadius: '24px' } })));
  { const { route: r, args } = parseHash(); if (r === 'oel' && args[0]) { warmBeer(args[0]).catch(() => { }); import('./views/beer.js').catch(() => { }); } } // et delt link til en øl
  await init();
  window.addEventListener('hashchange', () => { if (!syncArrive()) route(); });
  window.addEventListener('oelish:antal', () => route(true)); // prisvalget 1/6/12 stk.
  if (!syncArrive()) await route();
  sync.start();
  setTimeout(() => beers(), 1200); // hent ølindekset i baggrunden, når den første side er vist (søgning og næste side er så klar)
  setTimeout(() => { try { if (localStorage.getItem('oelish.rum')) import('./room.js').then(m => m.sweep()).catch(() => { }); } catch (e) { } }, 6000); // slet glemte "Smag sammen"-rum
  // Uden net: service worker (sw.js) leverer de gemte filer; en lille linje fortæller, hvilke priser der vises
  if ('serviceWorker' in navigator && (!/^(127\.0\.0\.1|localhost)$/.test(location.hostname) || localStorage.getItem('oelish.sw'))) navigator.serviceWorker.register('sw.js').catch(() => null);
  const off = () => { let b = document.querySelector('.offline'); if (navigator.onLine) { if (b) b.remove(); return; } if (!b) { b = h('div.offline'); document.body.appendChild(b); } b.textContent = 'Uden net – Ølish viser de gemte data' + (D.meta && D.meta.updated ? ` (priser fra ${new Date(D.meta.updated + 'T12:00').toLocaleDateString('da-DK', { day: 'numeric', month: 'short' })})` : '') + '.'; };
  window.addEventListener('online', off); window.addEventListener('offline', off); off();
}
start();
