// Små UI-hjælpere uden afhængigheder.
import { kr, TYPES } from './lib/norm.js';
export { kr, TYPES };

// h('div.card#id', {onclick}, ...børn) – børn kan være strenge, noder, arrays, null.
export function h(sel, attrs, ...kids) {
  if (attrs == null || typeof attrs !== 'object' || attrs instanceof Node || Array.isArray(attrs)) { kids.unshift(attrs); attrs = {}; }
  const m = sel.match(/^([a-z0-9-]+)?((?:[.#][\w-]+)*)$/i);
  const el = m[1] === 'svg' || attrs.svg ? document.createElementNS('http://www.w3.org/2000/svg', m[1] || 'g') : document.createElement(m[1] || 'div');
  (m[2].match(/[.#][\w-]+/g) || []).forEach(t => t[0] === '.' ? el.classList.add(t.slice(1)) : el.id = t.slice(1));
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false || k === 'svg') continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'html') el.innerHTML = v;
    else if (k === 'style' && typeof v === 'object') for (const [sk, sv] of Object.entries(v)) { if (sk.startsWith('--')) el.style.setProperty(sk, sv); else el.style[sk] = sv; }
    else if (k === 'class') String(v).split(/\s+/).filter(Boolean).forEach(c => el.classList.add(c));
    else el.setAttribute(k, v === true ? '' : v);
  }
  add(el, kids); return el;
}
function add(el, kids) { for (const k of kids.flat(Infinity)) { if (k == null || k === false) continue; el.appendChild(k instanceof Node ? k : document.createTextNode(String(k))); } }
export const svgEl = (tag, attrs = {}, ...kids) => { const el = document.createElementNS('http://www.w3.org/2000/svg', tag); for (const [k, v] of Object.entries(attrs)) if (v != null) { if (k.startsWith('on')) el.addEventListener(k.slice(2), v); else el.setAttribute(k, v); } add(el, kids); return el; };
export const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export const icon = name => { const s = document.createElement('span'); s.innerHTML = ICONS[name] || ''; return s.firstChild; };
export const ICONS = {
  search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>',
  home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"><path d="m4 11 8-7 8 7v9h-5.5v-6h-5v6H4Z"/></svg>',
  book: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"><path d="M12 6.5C10 5 7 4.5 3.5 5v13.5c3.500-.5 6.500 0 8.500 1.500 2-1.500 5-2 8.500-1.500V5C17 4.500 14 5 12 6.500Z"/><path d="M12 6.500V20"/></svg>',
  moon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z"/></svg>',
  sun: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>',
  glass: '<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M17 19h30c2.5 8 3 17-2 23-2.5 3-5.5 4.5-9 5v7h-8v-7c-3.5-.5-6.5-2-9-5-5-6-4.5-15-2-23Z"/><path d="M15.5 19a6 6 0 0 1 1-11.5 8 8 0 0 1 13-2.5 8 8 0 0 1 12.5 1.5 6.3 6.3 0 0 1 6 12.5"/><path d="M22 57.500h20" /><path d="M26 28v8M33 30v9" opacity=".55"/></svg>',
  heart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10Z"/></svg>',
  heartf: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10Z"/></svg>',
  plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
  ext: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/></svg>',
  cellar: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M3 10 12 4l9 6v10H3Z"/><circle cx="8" cy="15" r="1.6"/><circle cx="12" cy="15" r="1.6"/><circle cx="16" cy="15" r="1.6"/></svg>',
  map: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="m3 6 6-2 6 2 6-2v14l-6 2-6-2-6 2Z"/><path d="M9 4v14M15 6v14"/></svg>',
  zoomin: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
  zoomout: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M5 12h14"/></svg>',
  reset: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 12a8 8 0 1 0 2.3-5.7M4 4v4h4"/></svg>',
  box: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"><path d="M3 10h18v10H3Z"/><path d="M3 10 5.5 5h13L21 10"/><path d="M9 10v10M15 10v10"/><path d="M7.2 5V3M12 5V2.5M16.8 5V3"/></svg>',
  tag: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M3 12V4h8l10 10-8 8Z"/><circle cx="7.5" cy="7.5" r="1.5"/></svg>',
  download: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 4v12m-5-5 5 5 5-5M4 20h16"/></svg>',
  upload: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 20V8m-5 5 5-5 5 5M4 4h16"/></svg>',
};
export const LOGO = '<svg viewBox="0 0 32 32"><defs><linearGradient id="lg" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#f2b544"/><stop offset="1" stop-color="#b8650f"/></linearGradient></defs><path d="M9.2 9.500h13.6c1.500 3.800 1.700 8.300-1.300 11.300-1.300 1.300-2.700 2-3.700 2.300V26c2 .2 3.700.8 3.700 1.700 0 .9-2.500 1.300-5.500 1.300s-5.500-.4-5.500-1.300c0-.9 1.700-1.500 3.700-1.700v-2.900c-1-.3-2.400-1-3.700-2.300-3-3-2.800-7.500-1.300-11.300Z" fill="url(#lg)"/><path d="M8.400 10.200a3 3 0 0 1 .5-5.600 4 4 0 0 1 6.600-1.200 4 4 0 0 1 6.400 1 3.100 3.100 0 0 1 1.700 5.800Z" fill="#fff6e0" stroke="#d99a34" stroke-width=".9"/><circle cx="13" cy="17.500" r="1" fill="#fff" fill-opacity=".55"/><circle cx="18" cy="14.500" r="1.200" fill="#fff" fill-opacity=".5"/><circle cx="17" cy="19.500" r=".8" fill="#fff" fill-opacity=".5"/></svg>';

// Ølflaske-silhuet i øltypens farve.
export function bottle(type, cls = 'bottle') {
  return svgEl('svg', { viewBox: '0 0 22 56', class: cls, 'aria-hidden': 'true' },
    svgEl('path', { d: 'M8.300 3h5.400v11c0 4.500 5 6 5 12v26.500a2.500 2.500 0 0 1-2.500 2.500H5.800a2.500 2.500 0 0 1-2.500-2.500V26c0-6 5-7.500 5-12Z', fill: `var(--t-${TYPES[type] ? type : 'a'})` }),
    svgEl('rect', { x: 7.600, y: 0.500, width: 6.800, height: 3.600, rx: 1, fill: '#d9a441' }),
    svgEl('rect', { x: 4.300, y: 30, width: 13.400, height: 14, rx: 1.500, fill: '#fff', opacity: .8 }));
}
export function typeDot(t) { return h('span.dot.t-' + (t || 'a'), { title: TYPES[t] || '' }); }
export function structBars(g) {
  const row = (lbl, v) => [h('span.muted', lbl), h('div.bar', { title: v + '/5' }, [1, 2, 3, 4, 5].map(i => h('i' + (i <= v ? '.on' : ''))))];
  return h('div.struct', row('Krop', g.body), row('Syre', g.acid), row('Bitterhed', g.bitter), g.sweet != null ? row('Sødme', g.sweet) : null, g.roast != null ? row('Ristet', g.roast) : null);
}
export function stars(n, on) {
  const el = h('span.stars' + (on ? '' : '.ro'));
  for (let i = 1; i <= 5; i++) el.appendChild(h('button' + (i <= (n || 0) ? '.on' : ''), { type: 'button', 'aria-label': i + ' stjerner', onclick: on ? () => on(i === n ? 0 : i) : null }, '★'));
  return el;
}
export function toast(msg, ms = 2200) {
  let t = document.querySelector('.toast'); if (!t) { t = h('div.toast'); document.body.appendChild(t); }
  t.textContent = msg; t.classList.add('on'); clearTimeout(t._t); t._t = setTimeout(() => t.classList.remove('on'), ms);
}
export function empty(title, text, ...extra) { return h('div.empty', { html: ICONS.glass }, h('h3', title), h('p', text), ...extra); }
export const plural = (n, one, many) => `${kr(n)} ${n === 1 ? one : many}`;
export const slug = s => String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/æ/g, 'ae').replace(/ø/g, 'o').replace(/å/g, 'a').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
export const fmtDate = d => d ? new Date(d + 'T12:00:00').toLocaleDateString('da-DK', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
export function dialog(title, body, actions) {
  const d = h('dialog', h('div.dlg', h('h3', title), body), h('div.dlg-f', actions.map(a => h('button.btn' + (a.pri ? '.pri' : ''), { type: 'button', onclick: async () => { if (a.fn && (await a.fn()) === false) return; d.close(); d.remove(); } }, a.label))));
  d.addEventListener('close', () => d.remove());
  document.body.appendChild(d); d.showModal(); return d;
}
