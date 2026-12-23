import { h, kr } from '../ui.js';
import { D, beers } from '../data.js';
import { worldMap } from '../map.js';
import * as store from '../store.js';
import { passport } from '../lib/palate.js';

// Flasker i kælderen pr. region og land (øl fra Ølish via øllens region; egne flasker via den valgte region)
export function cellarPlaces() {
  const r = {}, co = {};
  for (const b of store.get().cellar) { const n = +b.qty || 0; if (!n) continue; const w = b.id && D.beer[b.id]; const rid = (w && w.r) || b.region || null; const cid = (w && w.co) || (rid && D.region[rid] ? D.region[rid].co : null) || b.co || null; if (rid && D.region[rid]) r[rid] = (r[rid] || 0) + n; else if (cid) co[cid] = (co[cid] || 0) + n; }
  return { r, co };
}

export function counts(ws) { const c = {}; ws.forEach(w => { c['co:' + w.co] = (c['co:' + w.co] || 0) + 1; if (w.r) c['r:' + w.r] = (c['r:' + w.r] || 0) + 1; }); return c; }
export async function render(el) {
  el.dataset.title = 'Kort';
  const ws = await beers(); const c = counts(ws);
  el.append(h('h1', 'Øllens verden'), h('p.lede', 'Tryk på et land eller en egn for at se bryggerier, stile og antal øl. Prikkernes størrelse viser, hvor mange øl Ølish har derfra.'));
  const pass = passport(store.get(), D);
  if (pass.C.size) el.append(h('p.small.muted', `🍺 Guld = dit ølpas: ${pass.C.size} ${pass.C.size === 1 ? 'land' : 'lande'} og ${pass.R.size} ${pass.R.size === 1 ? 'egn' : 'egne'}, du har smagt øl fra. `, h('a', { href: '#/kaelder?tab=smag' }, 'Se dine stempler →')));
  el.append(await worldMap({ counts: c, height: 600, mobileRatio: 1.2, jumps: true, cellar: cellarPlaces(), pass }));
  const countries = [...D.countries].sort((a, b) => (c['co:' + b.id] || 0) - (c['co:' + a.id] || 0) || a.name.localeCompare(b.name, 'da'));
  const withW = countries.filter(co => c['co:' + co.id]), without = countries.filter(co => !c['co:' + co.id]);
  el.append(h('section.section', h('div.section-h', h('h2', 'Lande')),
    h('div.colist', withW.map(co => h('a', { href: '#/land/' + co.id }, h('b', co.name), h('span', [kr(c['co:' + co.id]) + ' øl', co.regions.length ? co.regions.length + (co.regions.length === 1 ? ' egn' : ' egne') : null].filter(Boolean).join(' · '))))),
    without.length ? h('p.small.muted', { style: { marginTop: '12px' } }, 'Ingen øl i butikkerne lige nu: ', without.map((co, i) => [i ? ', ' : '', h('a', { href: '#/land/' + co.id }, co.name)]), '.') : null));
}
