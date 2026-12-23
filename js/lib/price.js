// Prisen, Ølish viser: stykprisen ved køb af højst QTY flasker (1, 6 eller 12 – brugeren vælger, 12 som udgangspunkt), når den er
// lavere end prisen for én flaske. Enkeltprisen står med småt under. w.pm/w.pq (og w.sh, w.dl, w.gp, w.mp) er altid regnet for det
// valgte antal: data.js kalder applyQty(), når øllene er hentet, og når valget ændres – resten af siden bruger bare price(w).
export const QTYS = [1, 6, 12];
let qty = 12; if (typeof window !== 'undefined') try { const v = +localStorage.getItem('oelish.antal'); if (QTYS.includes(v)) qty = v; } catch (e) { }
export const getQty = () => qty;
export function setQty(n) { qty = QTYS.includes(n) ? n : 12; try { localStorage.setItem('oelish.antal', qty); } catch (e) { } }
// kasseprisen (højst 12 stk.) uanset valget – ønskelistens prisfald sammenligner altid på den
export const basePrice = w => { const b = w.b12; const m = b ? b.pm : w.pm; return m && m < w.p - 0.001 ? m : w.p; };
// w.mp = hvor mange procent prisen er under (+) eller over (−) det typiske for en øl af samme stil og styrke (w.xp, regnet i assemble)
export function applyQty(w) {
  if (!w.b12) w.b12 = { pm: w.pm, pq: w.pq, dl: w.dl, gp: w.gp, sh: w.sh };
  const o = w.b12; Object.assign(w, o);
  if (qty !== 12 && o.pm) {
    const pm = qty === 6 ? (w.p6 || null) : null;
    w.pm = pm && pm < w.p - 0.001 ? pm : null; w.pq = w.pm ? w.q6 : null;
    if (o.pq > qty) { w.dl = 0; w.gp = null; } // tilbuddet og "God pris" gælder kun, når man køber flere
  }
  if (qty !== 12 && o.sh && o.sh.length && w.sx) w.sh = w.sx.map(x => [x[0], qty === 6 ? x[2] : x[1]]).sort((a, b) => a[1] - b[1]);
  w.mp = w.xp ? Math.round((1 - price(w) / w.xp) * 100) : null;
}
export const price = w => (w.pm && w.pm < w.p - 0.001 ? w.pm : w.p);
export const casePrice = w => !!(w.pm && w.pm < w.p - 0.001);

// kroner pr. liter: den ærlige måde at sammenligne en 33 cl flaske med en 75 cl
export const perLiter = (w, p = price(w)) => w.z ? p / w.z * 100 : null;

// Over 500 kr. pr. stk. er sjældent relevant: vises efter de andre, er ikke med i fremhævede lister ("Ugens fund", forslag …)
// og vises mere afdæmpet. Man kan stadig finde dem (søg "over 500 kr." eller sortér efter højeste pris).
export const PRICEY = 500;
export const pricey = w => price(w) > PRICEY;
export const cheapFirst = (a, b) => pricey(a) - pricey(b);
