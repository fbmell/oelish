import { h, empty } from '../ui.js';
export async function render(el) { el.append(empty('Siden findes ikke', 'Prøv forsiden.', h('a.btn', { href: '#/' }, 'Til forsiden'))); }
