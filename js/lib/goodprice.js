// "God pris nu?" – en kort dom over øllens pris lige nu. Ren funktion (ingen DOM), så både scrape/assemble.mjs (kolonnen gp i
// beers.json, mærket i øllisterne) og ølsiden (forklaringen) bruger samme regel.
//
// Alt regnes på kassepris (laveste stykpris ved køb af højst 12 stk.), kun butikker med øllen på lager .
//  1 = god pris:   den billigste butik er mindst 10 % (og 8 kr.) under gennemsnittet af de andre butikker med øllen,
//                  eller Ølish har fulgt prisen i mindst 3 uger, og prisen nu er den laveste set og mindst 5 % under medianen.
// -1 = plejer at være billigere: fulgt i mindst 3 uger, og laveste pris set (90 dage) er mindst 8 % (og 8 kr.) under prisen nu.
//  0 = intet at sige (eller for lidt at gå ud fra).
export const caseOf = o => { let c = o.p; for (const [q, p] of o.t || []) if (q <= 12 && p > 0 && p < c) c = p; return c; };
const median = a => { const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const days = (a, b) => Math.round((new Date(b + 'T12:00:00') - new Date(a + 'T12:00:00')) / 864e5);

export function goodPrice(offers, hist, today) {
  const L = (offers || []).filter(o => o.st && !o.ep && o.p > 0).map(o => ({ s: o.s, c: caseOf(o) })).sort((a, b) => a.c - b.c);
  const out = { k: 0, why: [], now: L.length ? L[0].c : null, shop: L.length ? L[0].s : null };
  if (!L.length) return out;
  const now = L[0].c;
  // 1) mod de andre butikker lige nu
  if (L.length >= 2) {
    const rest = L.slice(1).map(x => x.c), avg = rest.reduce((a, b) => a + b, 0) / rest.length, pct = (1 - now / avg) * 100;
    out.vsShops = { n: L.length, avg: Math.round(avg * 100) / 100, pct: Math.round(pct) };
    if (pct >= 10 && avg - now >= 8) { out.k = 1; out.why.push(`${Math.round(pct)} % under gennemsnittet af de ${L.length - 1 === 1 ? 'anden butik' : L.length - 1 + ' andre butikker'}`); }
  }
  // 2) mod prisen over tid (laveste kassepris pr. dato på tværs af butikker, seneste 90 dage)
  if (hist && today) {
    const byDate = {};
    for (const h of Object.values(hist)) for (const [d, p] of Object.entries(h || {})) if (p > 0 && days(d, today) <= 90 && days(d, today) >= 0) byDate[d] = Math.min(byDate[d] ?? Infinity, p);
    const ds = Object.keys(byDate).sort();
    if (ds.length) {
      const span = days(ds[0], today), vals = ds.map(d => byDate[d]), lo = Math.min(...vals), med = median(vals);
      out.hist = { from: ds[0], n: ds.length, span, lo: Math.round(lo * 100) / 100, med: Math.round(med * 100) / 100 };
      if (span >= 21 && ds.length >= 3) {
        if (now <= lo + 0.5 && now <= med * 0.95) { out.k = 1; out.why.push(`laveste pris Ølish har set siden ${ds[0].slice(8, 10).replace(/^0/, '')}/${+ds[0].slice(5, 7)}`); }
        else if (out.k !== 1 && lo <= now * 0.92 && now - lo >= 8) { out.k = -1; out.why.push(`har været ${Math.round((1 - lo / now) * 100)} % billigere de seneste ${span} dage`); }
      }
    }
  }
  return out;
}
