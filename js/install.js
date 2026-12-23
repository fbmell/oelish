// "Installér Ølish som app": Chrome/Edge/Android giver en installationsdialog (beforeinstallprompt); iPhone/iPad har ingen,
// så der vises en kort vejledning (Del → Føj til hjemmeskærm). Skjules, når Ølish allerede kører som app, eller brugeren har lukket kortet.
import { h, dialog, toast } from './ui.js';
let deferred = null; const subs = new Set();
const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const ios = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const hidden = () => { try { return !!localStorage.getItem('oelish.installHide'); } catch (e) { return false; } };
export const canInstall = () => !standalone() && (!!deferred || ios());
export function init() {
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferred = e; subs.forEach(f => f()); });
  window.addEventListener('appinstalled', () => { deferred = null; subs.forEach(f => f()); toast('Ølish er installeret 🎉'); });
}
export async function install() {
  if (deferred) { deferred.prompt(); const r = await deferred.userChoice.catch(() => null); deferred = null; subs.forEach(f => f()); return r; }
  dialog('Læg Ølish på hjemmeskærmen', h('div', h('ol', { style: { paddingLeft: '20px', lineHeight: 1.7 } }, h('li', 'Tryk på ', h('b', 'Del'), '-knappen (firkanten med en pil op) i Safari.'), h('li', 'Vælg ', h('b', 'Føj til hjemmeskærm'), '.'), h('li', 'Tryk ', h('b', 'Tilføj'), '.')), h('p.small.muted', 'Ølish åbner så som en app – uden adresselinje, og den virker også uden net med de gemte priser.')), [{ label: 'OK', pri: true }]);
}
// lille knap (topbar/footer) – vises kun, når installation er mulig
export function installLink() {
  const a = h('a', { href: 'javascript:void 0', onclick: install, hidden: true }, '📲 Installér som app');
  const upd = () => { a.hidden = !canInstall(); }; subs.add(upd); upd(); return a;
}
// kort til forsiden (kan lukkes)
export function installCard() {
  const c = h('section.section', { hidden: true }, h('div.card.install-card', h('span.de', '📲'), h('div', h('h3', { style: { margin: 0 } }, 'Brug Ølish som app'), h('p.muted.small', { style: { margin: '2px 0 0' } }, 'Ét tryk fra hjemmeskærmen – og den virker også uden net med de gemte priser.')),
    h('span', { style: { marginLeft: 'auto', display: 'flex', gap: '6px' } }, h('button.btn.sm.pri', { type: 'button', onclick: install }, 'Installér'), h('button.btn.sm.ghost', { type: 'button', title: 'Skjul', onclick: () => { try { localStorage.setItem('oelish.installHide', '1'); } catch (e) { } c.hidden = true; } }, '×'))));
  const upd = () => { c.hidden = hidden() || !canInstall(); }; subs.add(upd); upd(); return c;
}
