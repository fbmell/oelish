import { h } from '../ui.js';
import { D } from '../data.js';
import { quizBlock } from './learn.js';
import * as store from '../store.js';
const pick = (a, n) => [...a].sort(() => Math.random() - .5).slice(0, n);
const shuffle = (opts, right) => { const o = pick(opts, opts.length); return { a: o, c: o.indexOf(right) }; };
function gen() {
  const G = D.stile, Q = [];
  const names = (right, others) => shuffle([right.name, ...others.map(x => x.name)], right.name);
  const most = (key, q, floor) => { const four = pick(G, 4); const t = Math.max(...four.map(x => x[key])); if (t < floor || four.filter(x => x[key] >= t - 1).length > 1) return null; /* tydelig vinder: mindst 2 trin over de andre */ const top = four.find(x => x[key] === t); return { q, ...names(top, four.filter(x => x !== top)), why: four.map(x => `${x.name} ${x[key]}/5`).join(', ') }; };
  const mk = { // spørgsmålstyper ud fra vidensbasen
    aroma: () => { const g = pick(G, 1)[0]; const others = pick(G.filter(x => x.id !== g.id && !x.aromas.some(a => g.aromas.slice(0, 3).some(b => a.includes(b) || b.includes(a)))), 3); return { q: `Hvilken stil dufter typisk af ${g.aromas.slice(0, 3).join(', ')}?`, ...names(g, others), why: `${g.name}: ${g.text}` }; },
    humle: () => { const x = pick(D.humle, 1)[0]; const others = pick(D.humle.filter(y => y !== x && !y.aromas.some(a => x.aromas.includes(a))), 3); return others.length < 3 ? null : { q: `Hvilken humle er kendt for ${x.aromas.slice(0, 3).join(', ')}?`, ...names(x, others), why: `${x.name}: ${x.text}` }; },
    humleland: () => { const x = pick(D.humle, 1)[0], c = D.country[x.co]; if (!c) return null; const cos = [...new Set(D.humle.map(y => y.co))].filter(y => y !== x.co && D.country[y]).map(y => D.country[y]); return { q: `Hvor kommer humlen ${x.name} fra?`, ...names(c, pick(cos, 3)), why: x.text }; },
    parent: () => { const g = pick(G.filter(x => x.parents && x.parents.length), 1)[0]; const p = pick(g.parents, 1)[0]; const others = pick(G.filter(x => x.id !== g.id && x.name !== p.name && !g.parents.some(pp => pp.name === x.name) && !(g.children || []).includes(x.id)), 3); return { q: `Hvilken stil er ${g.name} vokset ud af?`, ...names(p, others), why: `${g.name}: ${g.text}` }; },
    syn: () => { const g = pick(G, 1)[0], s = g.syn.find(x => { const a = x.toLowerCase(), b = g.name.toLowerCase(); return !a.includes(b) && !b.includes(a); }); if (!s) return null; const others = pick(G.filter(x => x.id !== g.id), 3); return { q: `"${s}" er et andet navn for …`, ...names(g, others), why: `${g.name} kaldes også ${g.syn.slice(0, 5).join(', ')}.` }; },
    bitter: () => most('bitter', 'Hvilken af disse stile er typisk mest bitter?', 4),
    acid: () => most('acid', 'Hvilken af disse stile har typisk højest syre?', 4),
    roast: () => most('roast', 'Hvilken af disse stile smager mest ristet?', 4),
    abv: () => { const four = pick(G.filter(x => x.id !== 'alkoholfri'), 4).map(x => [x, (x.abv[0] + x.abv[1]) / 2]).sort((a, b) => b[1] - a[1]); return four[0][1] - four[1][1] < 2 ? null : { q: 'Hvilken af disse stile er typisk stærkest?', ...names(four[0][0], four.slice(1).map(x => x[0])), why: four.map(([x]) => `${x.name} ${x.abv.map(v => String(v).replace('.', ',')).join('–')} %`).join(', ') }; },
    country: () => { const g = pick(G.filter(x => x.co && D.country[x.co]), 1)[0]; const c = D.country[g.co]; const others = pick([...new Set(G.map(x => x.co))].filter(x => x && x !== g.co && D.country[x]).map(x => D.country[x]), 3); return { q: `Hvilket land kommer ${g.name} fra?`, ...names(c, others), why: `Oprindelse: ${g.origin}. ${g.text}` }; },
    lesson: () => { const l = pick(D.lessons, 1)[0]; const q = pick(l.quiz, 1)[0]; return { ...q, ...shuffle(q.a, q.a[q.c]) }; },
  };
  const kinds = Object.keys(mk); let guard = 0;
  while (Q.length < 10 && guard++ < 200) { const k = kinds[Q.length % kinds.length === 0 ? Math.floor(Math.random() * kinds.length) : Math.floor(Math.random() * kinds.length)]; const q = mk[k](); if (q && q.c >= 0 && !Q.some(x => x.q === q.q)) Q.push(q); }
  return Q;
}
export async function render(el) {
  el.dataset.title = 'Smagsquiz';
  const S = store.get();
  const body = h('div.lesson');
  const start = () => body.replaceChildren(h('p.muted', `Bedste resultat: ${S.quiz.best || 0} af 10 · spillet ${S.quiz.played || 0} gange`), quizBlock(gen(), r => { S.quiz.played = (S.quiz.played || 0) + 1; S.quiz.best = Math.max(S.quiz.best || 0, r); store.save(); body.append(h('button.btn.pri', { type: 'button', onclick: start, style: { marginTop: '14px' } }, 'Ny runde')); }));
  el.append(h('h1', 'Smagsquiz'), h('p.lede', 'Ti spørgsmål, lavet ud fra Ølish' + "'" + 's vidensbase: stile, humle, aromaer, slægtskab og styrke.'), body);
  start();
}
