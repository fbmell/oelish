// Scan stregkoden på en flaske: kameraet læser den med browserens BarcodeDetector (Chrome på Android), eller man taster tallet.
// Opslaget bruger data/gtin.json (stregkode → øl), som assemble skriver ud fra de butikker, der oplyser stregkoden.
import { h, empty } from '../ui.js';
import { D, allBeers, load, beerName } from '../data.js';
import { beerRow } from '../comp.js';

const normG = g => { let x = String(g || '').replace(/\D/g, ''); if (x.length === 14 && x[0] === '0') x = x.slice(1); if (x.length === 12) x = '0' + x; return x; };

export async function render(el) {
  el.dataset.title = 'Scan stregkode';
  await allBeers();
  const G = (await load('gtin.json', { map: {} })).map || {};
  const known = Object.values(G).filter(id => D.beer[id]).length;
  el.append(h('h1', 'Scan stregkoden'), h('p.lede', 'Peg telefonens kamera på stregkoden på flasken eller dåsen – så viser Ølish øllen med priserne i alle butikkerne.'));
  const result = h('div.scanres');
  const video = h('video.scanvid', { playsinline: true, muted: true, autoplay: true });
  const stage = h('div.scanstage', { hidden: true }, video, h('div.scanframe'));
  let stream = null, running = false;
  const stop = () => { running = false; if (stream) stream.getTracks().forEach(t => t.stop()); stream = null; stage.hidden = true; startBtn.hidden = !canCam; };
  const show = code => {
    const g = normG(code); const id = G[g]; const w = id && D.beer[id];
    if (w) { location.hash = '#/oel/' + w.id; return; }
    result.replaceChildren(h('div.card', h('h3', { style: { marginTop: 0 } }, 'Ølish kender ikke stregkoden ' + g),
      h('p.muted', 'De fleste butikker oplyser ikke stregkoden, så øllen kan godt findes alligevel. Søg på navnet på etiketten:'),
      searchBox()));
  };
  const canCam = 'BarcodeDetector' in window && !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
  const startBtn = h('button.btn.pri', { type: 'button', hidden: !canCam, onclick: async () => {
    result.replaceChildren();
    try {
      const det = new window.BarcodeDetector({ formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e'] });
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false });
      video.srcObject = stream; stage.hidden = false; startBtn.hidden = true; running = true; await video.play();
      const loop = async () => {
        if (!running) return;
        try { const codes = await det.detect(video); if (codes.length) { const c = codes[0].rawValue; stop(); if (navigator.vibrate) navigator.vibrate(60); show(c); return; } } catch (e) { }
        setTimeout(loop, 180);
      };
      loop();
    } catch (e) { stop(); result.replaceChildren(h('div.note', 'Kameraet kunne ikke startes' + (e && e.name === 'NotAllowedError' ? ' – giv siden lov til at bruge kameraet, eller tast tallet nedenfor.' : '. Tast tallet nedenfor i stedet.'))); }
  } }, '📷 Start kameraet');
  window.addEventListener('hashchange', stop, { once: true });
  const inp = h('input.input', { inputmode: 'numeric', pattern: '[0-9]*', placeholder: 'Tallet under stregkoden, fx 5701234567890', autocomplete: 'off' });
  const go = () => { const v = inp.value.replace(/\D/g, ''); if (v.length >= 8) show(v); else inp.focus(); };
  inp.addEventListener('keydown', e => { if (e.key === 'Enter') go(); });
  el.append(h('div.card.scancard',
    canCam ? null : h('p.small.muted', { style: { marginTop: 0 } }, 'Din browser kan ikke læse stregkoder med kameraet (det kan Chrome på Android). Tast tallet under stregkoden i stedet.'),
    startBtn, stage,
    h('div.scanman', inp, h('button.btn', { type: 'button', onclick: go }, 'Find')),
    h('p.tiny.muted', { style: { marginBottom: 0 } }, `Ølish kender stregkoden på ${known.toLocaleString('da-DK')} øl – kun få butikker viser den. Finder Ølish ikke øllen, så søg på navnet.`)),
    result);
  // et par eksempler, man kan prøve (øl på lager med kendt stregkode)
  const ex = Object.entries(G).map(([g, id]) => [g, D.beer[id]]).filter(([, w]) => w && (w.s & 1) && w.ps > 1).slice(0, 3);
  if (ex.length) el.append(h('div.section', h('h2', 'Prøv fx'), h('div.card', { style: { padding: 0, overflow: 'hidden' } }, ex.map(([g, w]) => beerRow(w, { price: h('div', h('div.tiny.muted', 'stregkode'), h('div.small.num', g)) })))));
}
function searchBox() {
  const i = h('input.input', { type: 'search', placeholder: 'Bryggeri og navn, fx "Westmalle Tripel"' });
  i.addEventListener('keydown', e => { if (e.key === 'Enter' && i.value.trim()) location.hash = '#/alle?q=' + encodeURIComponent(i.value.trim()); });
  return h('div.scanman', i, h('button.btn', { type: 'button', onclick: () => { if (i.value.trim()) location.hash = '#/alle?q=' + encodeURIComponent(i.value.trim()); } }, 'Søg'));
}
