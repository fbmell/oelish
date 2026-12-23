// "Smag sammen" (#/rum, #/rum/<KODE>): alle om bordet smager den samme øl på hver sin telefon. Svarene er skjult, til alle er færdige –
// så vises de side om side. Hver smagning gemmes også i ens egen dagbog. Rummet: js/room.js. Smagetrinnene er de samme som i sip.js.
import { h, toast, TYPES } from '../ui.js';
import { D, allBeers, beerDetail, beerName, load, countryName } from '../data.js';
import { qrSvg } from '../lib/qr.js';
import * as P from '../lib/palate.js';
import * as store from '../store.js';
import { cleanName } from '../lib/friend.js';
import * as R from '../room.js';
import { X_SVG, faceSvg, faceRow, bubbles, mouthQ, beerMatches, aromaGame, saveSip } from './sip.js';

const nameOf = w => w.free ? P.freeName(w) : beerName(w);
const sub = w => [TYPES[w.c], w.co ? countryName(w.co) : '', (D.stil[w.g[0]] || {}).name].filter(Boolean).join(' · ');
const names = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' og ' + a[a.length - 1];
const mean = a => a.reduce((s, x) => s + x, 0) / a.length, dec = v => String(Math.round(v * 10) / 10).replace('.', ',');
const KS = ['syre', 'bitter', 'krop'];

export async function render(el, [arg], q) {
  const h0 = location.hash; await allBeers(); el.dataset.title = 'Smag sammen';
  if (location.hash !== h0) return;
  const ov = h('div.sip.rum', { role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Smag sammen' });
  document.querySelectorAll('body > .sip').forEach(x => x.remove());
  document.body.append(ov); document.body.classList.add('sip-open');
  let dead = false, timer = 0, poll = null;
  const wake = () => { if (document.visibilityState === 'visible' && !dead && poll) { clearTimeout(timer); poll(); } };
  document.addEventListener('visibilitychange', wake);
  window.addEventListener('hashchange', () => { dead = true; clearTimeout(timer); document.removeEventListener('visibilitychange', wake); ov.remove(); document.body.classList.remove('sip-open'); }, { once: true });
  const leave = () => { if (window.__rumFrom) { window.__rumFrom = null; history.back(); } else location.replace('#/smagning'); };

  // én skærm: { kick, body: [...], go: [tekst, fn, låst], sec: [tekst, fn], skip }
  let body = null, stage = '';
  const paint = (s, V) => {
    const same = s === stage, keep = same && body ? body.scrollTop : 0; stage = s;
    body = h('div.sip-body' + (same ? '' : '.rise'), { tabindex: '-1' }, V.body);
    ov.replaceChildren(h('div.sip-in',
      h('div.sip-top', h('button.sip-x', { type: 'button', 'aria-label': 'Luk', html: X_SVG, onclick: leave }), h('div.rum-top', V.top || ''), h('div.sip-skip', V.skip ? h('button', { type: 'button', onclick: V.skip }, 'Spring over') : null)),
      h('div.sip-kick', V.kick), body,
      V.go || V.sec ? h('div.sip-foot', V.go ? h('button.sip-go', { type: 'button', disabled: V.go[2] || null, onclick: V.go[1] }, V.go[0]) : null, V.sec ? h('button.sip-sec', { type: 'button', onclick: V.sec[1] }, V.sec[0]) : null) : null));
    body.scrollTop = keep; if (!same) (body.querySelector('input[data-auto]') || body).focus({ preventScroll: true });
  };
  // et tryk, der venter på nettet: knappen låses imens, og fejl vises som en besked
  const busy = async (fn, txt) => {
    const b = ov.querySelector('.sip-go'), old = b && b.textContent; if (b) { b.disabled = true; if (txt) b.textContent = txt; }
    try { return await fn(); } catch (e) {
      if (dead) return null; if (e instanceof R.Closed) { gone(); return null; }
      toast(/fetch|network|load failed/i.test(e.message || '') ? 'Ingen forbindelse – prøv igen' : e.message || 'Noget gik galt – prøv igen', 3500);
      if (b && b.isConnected) { b.disabled = false; b.textContent = old; } return null;
    }
  };
  const gone = () => { clearTimeout(timer); poll = null;
    paint('væk', { kick: 'Smag sammen', body: [h('div', h('h2', 'Rummet er lukket'), h('p.sip-lede', 'Koden findes ikke, eller rummet er lukket af den, der åbnede det. Har du sendt dine svar, ligger din smagning i din øldagbog.'))],
      go: ['Åbn et nyt rum', () => location.replace('#/rum')], sec: ['Min øldagbog', () => location.replace('#/kaelder?tab=noter')] }); };

  // ---------- vælg øl (også til næste øl): søg i Ølish, eller skriv den selv ----------
  function picker(sel, changed) {
    const f = { sel, name: '', c: null, g: '' }, box = h('div.sip-list'), ok = () => !!f.sel || (f.name.trim().length >= 2 && !!f.c);
    const draw = () => {
      if (f.sel) { box.replaceChildren(h('div.sip-card.rum-w', h('div', h('b', nameOf(f.sel)), h('div.sip-lede', sub(f.sel))), h('button.sip-sec', { type: 'button', onclick: () => { f.sel = null; draw(); box.querySelector('input').focus(); } }, 'Skift'))); changed(ok()); return; }
      const hits = h('div.sip-list'), self = h('div.sip-list');
      const upd = () => {
        const L = f.name.trim().length >= 3 ? beerMatches(f.name) : [];
        hits.replaceChildren(...L.map(x => h('button.sip-card.rum-hit', { type: 'button', onclick: () => { f.sel = x; draw(); } }, h('b', beerName(x)), h('span.sip-lede', sub(x)))));
        self.style.display = f.name.trim().length < 2 ? 'none' : ''; changed(ok());
      };
      const drawSelf = () => { const col = f.c;
        self.replaceChildren(h('div.sip-lbl', 'Ikke på listen? Vælg type'),
          h('div.sip-chips', Object.entries(TYPES).map(([k, t]) => h('button.sip-chip' + (f.c === k ? '.on' : ''), { type: 'button', 'aria-pressed': String(f.c === k), onclick: () => { f.c = k; f.g = ''; drawSelf(); changed(ok()); } }, t))),
          ...(f.c ? [h('label.sip-field', h('span.sip-lbl', 'Stil (giver duftspillet)'), h('select.sip-input', { onchange: e => { f.g = e.target.value; } }, h('option', { value: '' }, 'Ved ikke / flere'), D.stile.filter(g => !col || g.color === col).sort((a, b) => a.name.localeCompare(b.name, 'da')).map(g => h('option', { value: g.id }, g.name))))] : [])); };
      drawSelf();
      box.replaceChildren(h('label.sip-field', h('span.sip-lbl', 'Hvilken øl?'), h('input.sip-input', { type: 'text', value: f.name, placeholder: 'Søg, eller skriv navnet', autocomplete: 'off', oninput: e => { f.name = e.target.value; upd(); } })), hits, self); upd();
    };
    draw();
    // øllen og duftspillet, som de lægges i rummet
    const round = async () => {
      const w = f.sel || P.freeBeer({ uid: 'rum_ny' + f.name.length, free: { name: f.name.trim().replace(/\s+/g, ' ').slice(0, 90), c: f.c, g: f.g || null } });
      const [d, B] = await Promise.all([w.free ? null : beerDetail(w.id).catch(() => null), load('blind.json', { g: {}, t: {} })]);
      return { w: R.packBeer(w), G: R.packGame(aromaGame(w, d, B)) };
    };
    return { node: box, ok, round };
  }
  const remember = n => { if (!store.me().name) store.setMe({ name: n }); };
  const nameField = (val, on) => h('label.sip-field', h('span.sip-lbl', 'Dit fornavn'), h('input.sip-input', { type: 'text', value: val, maxlength: 24, placeholder: 'Så de andre kan se, hvem du er', autocomplete: 'given-name', 'data-auto': val ? null : true, oninput: e => on(e.target.value) }));

  if (!R.enabled) { paint('fra', { kick: 'Smag sammen', body: [h('h2', 'Smag sammen er ikke slået til')], go: ['Tilbage', leave] }); return; }
  if (!arg) { start(); return; }
  const code = R.cleanCode(arg);
  if (!R.validCode(code)) { gone(); return; }

  // ---------- #/rum: åbn et rum, eller skriv en kode ----------
  function start() {
    let name = store.me().name, typed = '', pk = null;
    const set = () => { const b = ov.querySelector('.sip-go'); if (b && pk) b.disabled = !(pk.ok() && cleanName(name)); };
    pk = picker(q.oel && D.beer[q.oel] || null, set);
    const enter = () => { const c = R.cleanCode(typed); if (R.validCode(c)) location.hash = '#/rum/' + c; else toast('Koden er seks tegn, fx K7M 2QX'); };
    const act = R.myRooms();
    paint('start', { kick: 'Smag sammen', body: [h('div', h('h2', 'Samme øl, hver sin telefon'), h('p.sip-lede', 'I smager hver for sig og ser svarene samtidig: Hvem fandt duftene, og hvor er I uenige?')),
      act.length ? h('div.sip-list', act.map(r => h('a.sip-card.rum-hit', { href: '#/rum/' + r.code }, h('b', 'Fortsæt i rum ' + R.pretty(r.code))))) : null,
      q.oel ? null : h('form.rum-code', { onsubmit: e => { e.preventDefault(); enter(); } }, h('label.sip-field', h('span.sip-lbl', 'Har du fået en kode?'), h('input.sip-input', { type: 'text', placeholder: 'K7M 2QX', autocomplete: 'off', autocapitalize: 'characters', spellcheck: 'false', maxlength: 8, oninput: e => { typed = e.target.value; } })), h('button.sip-chip', { type: 'submit' }, 'Gå ind')),
      q.oel ? null : h('div.rum-or', 'eller åbn et rum'), pk.node, nameField(name, v => { name = v; set(); }),
      h('p.sip-lede.rum-fine', 'Fornavne, øllen og jeres svar ligger hos Supabase i EU, så længe rummet er åbent. Alle med koden kan se dem.')],
    go: ['Åbn rummet', () => busy(async () => { const n = cleanName(name); remember(n); const c = await R.create(n, await pk.round()); location.replace('#/rum/' + c); }, 'Åbner …'), true] });
    set();
  }

  // ---------- #/rum/<KODE> ----------
  let room = null, rev = -1, off = false, still = 0, step = 0, seen = 0, a = { face: null, picked: new Set(), lv: {} }, qr = null;
  const me = () => R.mine(code), my = () => { const m = me(); return m && room.P.find(x => x.pid === m.pid); };
  // ny runde: tomme svar – eller kladden, hvis siden blev genindlæst midt i en smagning
  const fresh = () => { a = { face: null, picked: new Set(), lv: {} }; step = 0; const m = me(), dr = m && m.draft; if (dr && dr.r === room.r) { a = { face: dr.face, picked: new Set(dr.picked), lv: dr.lv || {} }; step = dr.step; } seen = room.r; };
  const draft = () => R.setMine(code, { draft: { r: room.r, face: a.face, picked: [...a.picked], lv: a.lv, step } });
  const take = x => { if (x.rev === rev) return false; rev = x.rev; room = R.read(x.data, code); if (room.r !== seen) fresh(); return true; };
  // hent rummet hvert 2,5 sek. (8 sek., når intet er sket i 5 min.; slet ikke, når skærmen er slukket). Midt i en smagning tegnes intet om
  poll = async () => {
    try {
      const ch = take(await R.pull(code)); if (dead) return; const back = off; off = false; still = ch ? 0 : still + 1;
      // step 0 på et smagetrin: runden er skiftet, mens jeg smagte
      if ((ch || back) && (['', 'bord', 'vent', 'svar'].includes(stage) || (step === 0 && ['1', '2', '3'].includes(stage)))) show();
    } catch (e) {
      if (dead) return;
      if (e instanceof R.Closed) { if (stage !== 'svar') gone(); poll = null; return; }
      if (!off) { off = true; if (!room) paint('', { kick: 'Rum ' + R.pretty(code), body: [h('h2', 'Ingen forbindelse'), h('p.sip-lede', 'Ølish prøver igen, så snart der er net.')] }); else if (stage === 'vent' || stage === 'bord') show(); }
    }
    clearTimeout(timer); if (!dead && poll && document.visibilityState === 'visible') timer = setTimeout(poll, still > 120 ? 8000 : 2500);
  };
  const top = () => h('span', R.pretty(code)), net = () => off ? h('p.sip-lede', { role: 'status' }, 'Ingen forbindelse lige nu – prøver igen.') : null;
  const beerCard = () => h('div.sip-card', h('b', nameOf(room.w)), h('div.sip-lede', sub(room.w)));
  const isMe = x => x.pid === (me() || {}).pid, who = x => x.n + (isMe(x) ? ' (dig)' : '');
  const people = done => h('div.rum-ppl', room.P.map(x => h('div.rum-p', h('span', who(x)), done ? h('span' + (x.a ? '.ok' : ''), x.a ? 'Færdig' : 'Smager …') : null)));
  const to = n => () => { step = n; draft(); show(); };
  paint('', { kick: 'Rum ' + R.pretty(code), body: [h('p.sip-lede', 'Finder rummet …')] });
  poll();

  function show() {
    if (dead || !room) return;
    const m = my(); if (!m) return joinView();
    if (m.a) { saveMine(m.a, room); return room.open ? result() : wait(); }
    [table, face, nose, mouth][step]();
  }
  function joinView() {
    let name = store.me().name;
    paint('deltag', { kick: 'Rum ' + R.pretty(code), body: [h('div', h('h2', 'Smag med'), h('p.sip-lede', room.P.length ? `${names(room.P.map(x => x.n))} er ved bordet.` : 'Du er den første.')), beerCard(),
      nameField(name, v => { name = v; ov.querySelector('.sip-go').disabled = !cleanName(name); }), h('p.sip-lede.rum-fine', 'De andre ser dit fornavn og dine svar, når alle er færdige. Svarene ligger hos Supabase i EU, til rummet lukkes.')],
    go: ['Sæt dig til bords', () => busy(async () => { const n = cleanName(name); remember(n); take(await R.join(code, n)); stage = ''; show(); }, 'Et øjeblik …'), !cleanName(name)] });
  }
  function table() {
    if (!qr) { qr = h('div.rum-qr'); qrSvg(R.link(code)).then(s => { qr.innerHTML = s; }).catch(() => { qr.remove(); }); }
    const share = async () => { const url = R.link(code), text = `Smag med på Ølish – kode ${R.pretty(code)}`;
      try { if (navigator.share && matchMedia('(pointer: coarse)').matches) { await navigator.share({ title: 'Smag sammen', text, url }); return; } } catch (e) { if (e.name === 'AbortError') return; }
      try { await navigator.clipboard.writeText(url); toast('Linket er kopieret'); } catch (e) { prompt('Kopiér linket:', url); } };
    const first = room.r === 1;
    paint('bord', { kick: first ? 'Smag sammen' : `Øl nr. ${room.r}`, body: [h('div', h('h2', first ? 'Bordet er dækket' : 'Næste øl'), h('p.sip-lede', first ? 'De andre scanner koden eller skriver den på fbmell.github.io/oelish under Min kælder → Min smag → Venner.' : 'Skænk op, og smag, når du er klar.')),
      first ? h('div.rum-inv', qr, h('div', h('div.rum-c', R.pretty(code)), h('button.sip-chip', { type: 'button', onclick: share }, 'Send link'))) : null, beerCard(), h('div', h('div.sip-lbl', 'Ved bordet'), people(false)), net()],
    go: ['Smag nu', to(1)], sec: me().host ? ['Luk rummet', shut] : null });
  }
  const shut = () => { if (confirm('Luk rummet for alle? Smagningerne bliver i jeres egne dagbøger.')) busy(async () => { await R.close(code); poll = null; toast('Rummet er lukket og slettet'); leave(); }); };
  const face = () => paint('1', { top: top(), kick: 'Første indtryk', body: [h('div', h('h2', 'Hvad synes du?'), h('p.sip-lede', 'De andre ser det først, når alle er færdige.')), faceRow(a.face, i => { a.face = i; draft(); face(); })],
    go: ['Videre', to(room.game.n >= 3 ? 2 : 3), a.face == null], sec: a.face == null ? null : ['Send – det var nok', send] });
  const nose = () => paint('2', { top: top(), kick: 'Duften', skip: to(3), body: [h('div', h('h2', 'Stik næsen i glasset'), h('p.sip-lede', `${room.game.n} af duftene ${room.game.src === 'shop' ? 'står i butikkens beskrivelse' : 'er typiske for stilen'}. Tryk på dem, du kan dufte.`)),
    bubbles(room.game.list, a.picked, x => { a.picked.has(x) ? a.picked.delete(x) : a.picked.add(x); draft(); nose(); })], go: ['Videre', to(3)], sec: ['Tilbage', to(1)] });
  const mouth = () => paint('3', { top: top(), kick: 'Smagen', body: [h('div', h('h2', 'Tag en slurk'), h('p.sip-lede', 'Mærk efter i munden. Er du i tvivl, så lad den stå tom.')),
    mouthQ(room.w.c).map(([k, t, s, opts]) => h('div.sip-q', h('div', h('div', { style: { fontWeight: 600, fontSize: '17px' } }, t), h('div.sip-lede', { style: { fontSize: '14px' } }, s)),
      h('div.sip-seg', opts.map((o, i) => h('button.sip-opt' + (a.lv[k] === i ? '.on' : ''), { type: 'button', 'aria-pressed': String(a.lv[k] === i), onclick: () => { if (a.lv[k] === i) delete a.lv[k]; else a.lv[k] = i; draft(); mouth(); } }, o)))))],
    go: ['Send mine svar', send], sec: ['Tilbage', to(room.game.n >= 3 ? 2 : 1)] });
  function send() {
    const was = room, mineA = { face: a.face, picked: new Set(a.picked), lv: { ...a.lv } };
    return busy(async () => {
      let x; try { x = await R.answer(code, me().pid, was.r, mineA); } catch (e) { if (e instanceof R.Closed) saveMine(mineA, was); throw e; }
      if (dead) { saveMine(mineA, was); return; }
      take(x); if (room.r !== was.r) { saveMine(mineA, was); toast('De andre er gået videre. Din smagning er gemt i din dagbog.', 3500); }
      stage = ''; show(); wake();
    }, 'Sender …');
  }
  // smagningen i min egen dagbog – én gang pr. runde; navnene på de andre føjes til, når de har svaret
  function saveMine(ans, rm) {
    const L = me(); if (!L) return; const med = rm.P.filter(x => x.pid !== L.pid && x.a).map(x => x.n), uid = (L.saved || {})[rm.r];
    if (!uid) { const id = saveSip(rm.w, nameOf(rm.w), rm.game, ans, { med }); R.setMine(code, { saved: { ...L.saved, [rm.r]: id }, draft: null }); return; }
    const n = store.get().notes.find(x => x.uid === uid); if (n && JSON.stringify(n.med || []) !== JSON.stringify(med)) store.updateNote(uid, { med });
  }
  function wait() {
    const left = room.P.filter(x => !x.a).map(x => x.n), alone = room.P.length < 2;
    paint('vent', { top: top(), kick: 'Dine svar er sendt', body: [h('div', h('h2', alone ? 'Du er alene ved bordet' : 'Venter på de andre'), h('p.sip-lede', alone ? `Giv koden ${R.pretty(code)} til dem, der smager med.` : `${names(left)} smager stadig. Røb ikke noget!`)), people(true), net()],
      go: alone ? null : ['Vis svarene nu', () => busy(async () => { take(await R.showNow(code, room.r)); show(); })], sec: me().host ? ['Luk rummet', shut] : null });
  }

  function result() {
    const A = room.P.filter(x => x.a), late = room.P.filter(x => !x.a).map(x => x.n), f = A.map(x => x.a.face), lo = Math.min(...f), hi = Math.max(...f), gap = hi - lo, G = room.game;
    const by = t => A.filter(t).map(x => x.n), avg = `${dec(mean(f) + 1)} stjerner i snit.`;
    const title = A.length < 2 ? 'Dine svar' : ['Helt enige', 'Næsten enige', 'Lidt uenighed', 'Delte vande', 'Delte vande'][gap];
    // duftene: hvem fandt hvad (de rigtige først)
    const rows = G.list.map(t => ({ t, real: G.real.has(t), n: by(x => x.a.picked.has(t)) })).filter(x => x.real || x.n.length).sort((x, y) => y.real - x.real || y.n.length - x.n.length);
    const hit = A.map(x => ({ n: x.n, k: [...x.a.picked].filter(t => G.real.has(t)).length })), mx = Math.max(...hit.map(x => x.k)), smelt = G.n && A.some(x => x.a.picked.size);
    // de to, der ligner hinanden mest (kun ved tre eller flere)
    const dist = (x, y) => { const k = KS.filter(k => x.a.lv[k] != null && y.a.lv[k] != null); return Math.abs(x.a.face - y.a.face) + (k.length ? mean(k.map(k => Math.abs(x.a.lv[k] - y.a.lv[k]))) : 0.7); };
    const near = A.length < 3 ? null : A.flatMap((x, i) => A.slice(i + 1).map(y => ({ x, y, d: dist(x, y) }))).sort((p, q) => p.d - q.d)[0];
    const Q = mouthQ(room.w.c).filter(([k]) => A.some(x => x.a.lv[k] != null));
    const H = room.H.map(o => ({ w: o.w, v: Object.values(o.s) })).concat({ w: room.w, v: f }).filter(o => o.v.length).map(o => ({ w: o.w, m: mean(o.v) + 1 })).sort((x, y) => y.m - x.m);
    paint('svar', { top: top(), kick: nameOf(room.w), body: [
      h('div', h('h2', title), h('p.sip-lede', A.length < 2 ? 'De andre har ikke svaret endnu.' : gap >= 2 ? `${names(by(x => x.a.face === hi))} er mest begejstret, ${names(by(x => x.a.face === lo))} mindst. ${avg}` : avg)),
      h('div.rum-faces', A.map(x => h('div.rum-f.f' + x.a.face, h('span', { html: faceSvg(x.a.face) }), h('b', who(x)), h('span', P.FACES[x.a.face])))),
      late.length ? h('p.sip-lede', { style: { fontSize: '14px' } }, `${names(late)} smager stadig og dukker op her.`) : null,
      smelt ? h('div.sip-q', h('div.sip-lbl', 'Hvem fandt duftene?'), mx ? h('p', { style: { margin: 0 } }, h('b', 'Skarpeste næse: '), `${names(hit.filter(x => x.k === mx).map(x => x.n))} med ${mx} af ${G.n}.`) : null,
        h('div.rum-ar', rows.map(x => h('div.rum-a' + (x.real ? '.real' : ''), h('b', x.t), h('span', !x.n.length ? 'Ingen fandt den' : x.n.length === A.length && A.length > 1 ? 'Alle' : names(x.n))))), h('p.sip-lede.rum-fine', `Duftene i guld ${G.src === 'shop' ? 'står i butikkens beskrivelse' : 'er typiske for stilen'}.`)) : null,
      Q.length ? h('div.sip-q', h('div.sip-lbl', 'I munden'), Q.map(([k, , , opts]) => h('div.rum-m', h('b', { syre: 'Syre', bitter: 'Bitterhed', krop: 'Krop' }[k]), h('div.rum-seg', opts.map((o, i) => { const n = by(x => x.a.lv[k] === i); return h('div' + (n.length ? '.on' : ''), h('span', o), n.map(y => h('b', y))); }))))) : null,
      near ? h('p', { style: { margin: 0 } }, h('b', 'Mest på bølgelængde: '), `${near.x.n} og ${near.y.n}.`) : null,
      H.length > 1 ? h('div.sip-q', h('div.sip-lbl', 'Øllene indtil nu'), h('div.rum-h', H.map((o, i) => h('div', h('span', `${i + 1}. ${nameOf(o.w)}`), h('b', dec(o.m) + '★'))))) : null,
      h('p.sip-lede.rum-fine', 'Din egen smagning er gemt i din øldagbog.')],
    go: ['Næste øl', nextView], sec: me().host ? ['Luk rummet', shut] : ['Færdig', leave] });
  }
  function nextView() {
    const r = room.r; let pk = null; const set = () => { const b = ov.querySelector('.sip-go'); if (b && pk) b.disabled = !pk.ok(); }; pk = picker(null, set);
    paint('næste', { top: top(), kick: `Øl nr. ${r + 1}`, body: [h('div', h('h2', 'Hvad skænker I nu?'), h('p.sip-lede', 'Alle i rummet skifter til den nye øl.')), pk.node],
      go: ['Skænk op', () => busy(async () => { const n = await pk.round(); take(await R.next(code, r, n)); stage = ''; show(); }, 'Et øjeblik …'), true], sec: ['Tilbage', () => { stage = ''; show(); }] });
  }
}
