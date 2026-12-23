import { h, empty } from '../ui.js';
import { D } from '../data.js';
import { crumbs } from '../comp.js';
import * as store from '../store.js';
export async function render(el, [id]) {
  const S = store.get();
  if (!id) {
    el.dataset.title = 'Lær';
    const done = S.lessons.done.length;
    el.append(h('h1', 'Lær om øl'), h('p.lede', 'Korte forløb, der hver tager 5–10 minutter. Hvert forløb slutter med et par spørgsmål. Start fra toppen, hvis du er ny.'),
      h('div.card', { style: { marginBottom: '20px' } }, h('div', { style: { display: 'flex', justifyContent: 'space-between' } }, h('b', 'Din fremgang'), h('span.muted', `${done} af ${D.lessons.length} forløb`)), h('div.progress', { style: { marginTop: '8px' } }, h('i', { style: { width: (done / D.lessons.length * 100) + '%' } }))),
      h('div.grid.gauto', D.lessons.map((l, i) => h('a.card', { href: '#/laer/' + l.id }, h('div.small.muted', `${i + 1} · ${l.level} · ${l.mins} min.`), h('h3', { style: { margin: '6px 0' } }, l.title), h('p.small.muted', { style: { margin: 0 } }, l.intro), S.lessons.done.includes(l.id) ? h('div.chip.green', { style: { marginTop: '10px' } }, '✓ Gennemført') : null))),
      h('div.section', h('div.card', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', flexWrap: 'wrap' } }, h('div', h('h3', { style: { margin: 0 } }, 'Smagsquiz'), h('p.muted', { style: { margin: 0 } }, '10 spørgsmål om stile, humle, bryggerier og smag – nye hver gang.')), h('a.btn.pri', { href: '#/quiz' }, 'Start quizzen'))));
    return;
  }
  const l = D.lessons.find(x => x.id === id); if (!l) { el.append(empty('Ukendt forløb', '')); return; }
  el.dataset.title = l.title;
  const i = D.lessons.indexOf(l), next = D.lessons[i + 1];
  el.append(crumbs(['#/laer', 'Lær'], l.title), h('div.lesson', h('div.small.muted', `${l.level} · ${l.mins} min.`), h('h1', l.title), h('p.lede', l.intro),
    l.sections.map(s => [h('h2', s.h), h('p', s.p)]),
    h('div.section', h('h2', 'Test dig selv'), quizBlock(l.quiz, score => { if (score === l.quiz.length && !S.lessons.done.includes(l.id)) { S.lessons.done.push(l.id); store.save(); } })),
    h('div.section', { style: { display: 'flex', gap: '10px' } }, h('a.btn', { href: '#/laer' }, '← Alle forløb'), next ? h('a.btn.pri', { href: '#/laer/' + next.id }, 'Næste: ' + next.title + ' →') : h('a.btn.pri', { href: '#/quiz' }, 'Tag smagsquizzen →'))));
}
export function quizBlock(qs, done) {
  const wrap = h('div'); let right = 0, answered = 0;
  const res = h('div.note', { hidden: true, style: { marginTop: '12px' } });
  qs.forEach((q, qi) => {
    const why = h('p.small.muted', { hidden: true });
    const opts = q.a.map((a, ai) => h('button.qopt', { type: 'button', onclick: () => {
      if (box.dataset.done) return; box.dataset.done = 1; answered++;
      if (ai === q.c) right++;
      opts.forEach((b, bi) => { if (bi === q.c) b.classList.add('right'); else if (bi === ai) b.classList.add('wrong'); });
      why.hidden = false;
      if (answered === qs.length) { res.hidden = false; res.textContent = `${right} af ${qs.length} rigtige.` + (right === qs.length ? ' Flot – forløbet er markeret som gennemført.' : ' Læs afsnittet igen og prøv en anden gang.'); done && done(right); }
    } }, a));
    const box = h('div.card', { style: { marginBottom: '12px' } }, h('b', `${qi + 1}. ${q.q}`), opts, why);
    why.textContent = q.why || '';
    wrap.append(box);
  });
  wrap.append(res); return wrap;
}
