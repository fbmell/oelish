// Tolker de hentede kataloger (tools/cache/katalog/<butik>.json) til én linje pr. øl: raw/<butik>.jsonl
// Kør: node scrape/tolk.mjs [butik …]   (VIN: se DATAMODEL.md for felterne)
import fs from 'node:fs';
import { plain, fold, brewer, known, mark, splitPrefix, collab, styleOf, isStyleOnly, learn, hopsOf, countryOf, STIL, BRYG } from './navne.mjs';
import { aromasOf } from './dufte.mjs';
const CFG = ['scrape/butikker.json', 'scrape/butikker2.json'].flatMap(f => JSON.parse(fs.readFileSync(f, 'utf8')).shops);
const only = process.argv.slice(2);
const num = s => { const n = parseFloat(String(s).replace(',', '.')); return isFinite(n) ? n : null; };

// ---- varer, der ikke er øl ---- (ordene foldes, så æ/ø/å og ordgrænser virker)
const list = w => new RegExp('(?:^| )(?:' + w.split(',').map(x => fold(x).replace(/ /g, ' ?')).filter(Boolean).join('|') + ')(?= |$)');
// aldrig øl, uanset hvad butikken ellers skriver
const HARD = list('gavekort,gift card,gift cards,giftcard,t shirt,t shirts,tshirt,hoodie,hoodies,poster,plakat,gavekurv,gavekurve,gavepose,gaveæske,gaveæsker,gavepakke,gavekasse,gift basket,smagekasse,smagskasse,smagekasser,smagepakke,smage pakke,ølpakke,ølkasse,julekalender,adventskalender,ølsmagning,ølsmagninger,smagning,rundvisning,beerwalk,teku,ølglas,øl glas,ølkrus,krus,kasket,beanie,sokker,abonnement,ølabonnement,subscription,sampak,bundle,bundles,kombucha,hop water,likør,øllikør,cider,cidre,æblecider,mjød,mead,gløgg,sodavand,snacks,chips,forsendelse,udlejning,leje,mystery,gavesæt,gift set,giftbox,gift box,cocktail,cocktails,ticket,billet,tasting,brus,saft,vingummi,sennep,eddike,øleddike,bryggesæt,solbriller,canvas,folkeaktie,aktie,bliv en del af,kort til,badge,tote bag,mulepose,bodegaglas,universal glass,stange glass,conil glass,harmony glass,sæt,gaver,gave til,koldpresset,snaps,gin,vodka,akvavit,whisky,mixed box,mixed case,mix pack,mixed pack,mixed 6 pack,blandet kasse,bland selv kasse,bland selv,small batch series,the label,product fees,hidden fee,gratis,fragt,pant,kursus,quiz,ølsafari,øl safari,cruise,draft beer system,fadølsanlæg,anlæg,brugte træfade,træfad,ølsæbe,shampoo,bog,book,wine glass,glasses,glass,glas,event,skibakker,honning,pølse,ost');
const HARD_OK = /(?:^| )(barrel|fad|fade|fadlagret|cask|aged|lagret|ba|bba|stout|porter|ipa|dipa|neipa|ale|sour|lager|pils|pilsner|quad|quadrupel|bock|barley ?wine|lambic|geuze|saison|gose|finish|infused|weisse|imperial|edition)(?= |$)/;
const STRONG = list('gavekort,gift card,gift cards,giftcard,t shirt,t shirts,hoodie,poster,plakat,gavekurv,gavepose,gaveæske,gaveæsker,gavepakke,gavekasse,smagekasse,smagskasse,julekalender,adventskalender,ølsmagning,smagning,rundvisning,ølglas,øl glas,sampak,bundle,bundles,abonnement,cider,cidre,mjød,mead,likør,øllikør,canvas,solbriller,mixed box,mixed case,mixed pack,mixed 6 pack,blandet kasse,bland selv kasse,sæt,teku,bliv en del af,folkeaktie,brus,kombucha,glas,chips,snacks');
const SOFT = list('cap,tour,festival,juice,most,æblemost,rom,rum,cognac,lemonade,limonade,tonic,cola,rødvin,hvidvin,portvin,magasin,opener,oplukker,perry,sidra,wine,vin');
const KEG = /(?:^|[^a-zæøå])(fustager?|kegs?|keykeg|polykeg|fadøl|fustagen)(?![a-zæøå])|(?<![\d.,])(?:[5-9]|[1-9]\d)(?:[.,]5)? ?(?:l|liter|ltr)\b\.?/i;
const BEERISH = /(?:^| |\|)(ol|beer|alle ol|specialol|craft beer|stout|ipa|sour|lager|pilsner|porter|ale|saison|belgisk|belgian|trappist|juleol|danish craft beer)(?= |$|\|)/;
// styrke
const abvIn = s => { for (const m of [...s.matchAll(/(?:abv|alc|alk|alkohol\w*|alcohol\w*)[ .:%–-]*(\d{1,2}(?:[ ]?[.,][ ]?\d{1,2})?)\s*%?/gi), ...s.matchAll(/(?<![\d.,])(\d{1,2}(?:[ ]?[.,][ ]?\d{1,2})?)\s*,?\s*%/g)]) { const v = num(m[1].replace(/\s/g, '')); if (v != null && v <= 20 && !/^\s*(?:rabat|off|citra|økolog|organic|af\b|of\b|hvede|wheat|cotton|bomuld|malt)/i.test(s.slice(m.index + m[0].length, m.index + m[0].length + 12)) && !/(?:spar|rabat|save|-)\s*$/i.test(s.slice(Math.max(0, m.index - 6), m.index))) return v; } return null; };
// størrelse i cl
const sizeIn = s => {
  let m;
  if ((m = s.match(/(?<![\d.,])(\d{2,3}(?:[.,]\d)?)\s*cl\b/i))) return num(m[1]);
  if ((m = s.match(/(?<![\d.,])0[.,](\d{2})\s*cl\b/i))) return +m[1]; // "0,33 cl" – skrivefejl for 33 cl
  if ((m = s.match(/(?<![\d.,])(\d{3,4})\s*ml\b/i))) return num(m[1]) / 10;
  if ((m = s.match(/(?<![\d.,])(0[.,]\d{1,3}|[1-4](?:[.,]\d{1,2})?)\s*(?:l|liter|ltr)\b/i))) return Math.round(num(m[1]) * 1000) / 10;
  if ((m = s.match(/(?:dåse|flaske|can|bottle)\s+(0[.,]\d{2,3})\b/i))) return Math.round(num(m[1]) * 1000) / 10;
  return null;
};
const okSize = z => z != null && z >= 18 && z <= 600 ? (Math.abs(z - 47) < .6 ? 47.3 : Math.abs(z - 35.5) < .6 ? 35.5 : z === 37 ? 37.5 : z) : null;
// antal i pakken
// "Blend No. 47)", "(Batch 7)", "season 22|23" og datoer er ikke pakker; og kun de pakkestørrelser, der findes, tæller
const PACKS = new Set([1, 2, 3, 4, 5, 6, 8, 9, 10, 12, 15, 16, 18, 20, 24, 30, 36, 48, 60]);
const packIn = s => { const n = packRaw(s.replace(/(?:blend|batch|sæson|season|seizoen|udgave|edition|vol\.?|nr\.?|no\.?|n[º°]|#)[\s.#]*(?:no\.?|nr\.?|n[º°]|#)?\s*\d{1,3}(?:\s*[|/]\s*\d{2})?/gi, ' ').replace(/\d{1,4}\s*[|/]\s*\d{2}(?:\s*[|/]\s*\d{2,4})?/g, ' ').replace(/\b(?:19|20)\d\d\b/g, ' ')); return n == null || PACKS.has(n) ? n : null; };
const packRaw = s => { let m; if ((m = s.match(/(?<![\d.,])(\d{1,2})\s*x\s*(?:\d{2,3}(?:[.,]\d)?\s*(?:cl|ml)|0[.,]\d)/i)) && +m[1] > 1) return +m[1]; if ((m = s.match(/\b(\d{1,2})\s*øl\s+(?:a|à)\b/i))) return +m[1]; if ((m = s.match(/(?:\(\s*\+\s*|\b)(\d{1,2})\s*(?:\)|[- ]?(?:stk|pack|pak|pk|case|cans?|dåser|dåseøl|fl|flasker|bottles?|x\s*(?=\d))\b)/i)) && +m[1] > 0) return +m[1]; if ((m = s.match(/(?:case|kasse|box|pack|pakke)\s*(?:of|med|à|a|m\.?|\()?\s*(\d{1,2})\b/i))) return +m[1]; if ((m = s.match(/^(\d{1,2})\s*x\s/i))) return +m[1]; if (/^(single|enkelt|can|dåse|flaske|bottle|1)\b/i.test(s)) return 1; return null; };
const yearIn = s => { const m = [...s.matchAll(/(?<!\d)(20[01]\d|202[0-7]|19[89]\d)(?!\d|\s*(?:g|gram|kr|stk))/g)]; return m.length ? +m[m.length - 1][1] : null; };
// renser navnestumper
const strip = s => s.replace(/\((?:\s*\d[^)]*(?:cl|ml|%|stk\.?|pack|l\.?)\s*)\)/gi, ' ').replace(/(?<![\d.,])\d{1,2}(?:\s?[.,]\s?\d{1,2})?\s*%(?:\s*(?:vol|abv|alk)\b\.?)?/gi, ' ').replace(/\b(?:abv|alk\.?|vol\.?)(?=\s|$)/gi, ' ').replace(/(?<![\d.,])\d{1,2}\s*x\s*(?=\d{2,3}\s*cl)/gi, ' ').replace(/(?<![\d.,])\d{2,4}(?:[.,]\d)?\s*(?:cl|ml)\b\.?/gi, ' ').replace(/(?<![\d.,])0[.,]\d{1,3}\s*l\b\.?/gi, ' ').replace(/(?<![\d.,])\d\s*(?:l|liter)\b\.?/gi, ' ')
  .replace(/\b(?:nyhed|tilbud|restsalg|dato ?øl|kort dato|datovare|bbd|bbf|bedst før|udgået|udsolgt|nedsat|on sale|sold out|pre-?order|forudbestilling|limited)\b[^|–-]*$/i, ' ').replace(/\b\d{1,2}\s*(?:stk|fl|pack|pk)\b\.?/gi, ' ').replace(/\(\s*\)|\[\s*\]/g, ' ').replace(/\s+/g, ' ').replace(/^[\s–—|,.:;/●•*-]+|[\s–—|,:;/●•*-]+$/g, '').trim();
const unq = s => s.replace(/[‘’‛´`]/g, "'").replace(/[“”„]/g, '"').replace(/^'+(.*?)'*$/, '$1').replace(/^"(.*)"$/, '$1').replace(/\s'([^']+)'$/, ' $1').trim();

function segs(t, sep) { // delene af varenavnet
  let a = t.split(/\s+[–—|●•-]\s*|\s*[–—|●•]\s+|\s*-\s+|\s*\|\s*|\s+·\s+/);
  if (sep === ',') a = a.flatMap(x => x.split(/,\s+(?=\D|\d{4})/));
  return a.map(x => x.trim()).filter(Boolean);
}
// butikker læst fra selve siden: menuer, varenumre og priser omkring beskrivelsen væk (kun linjer med rigtig tekst eller "felt: værdi")
const eanOk = x => { const d = x.padStart(13, '0'); let s = 0; for (let i = 0; i < 12; i++) s += +d[i] * (i % 2 ? 3 : 1); return (10 - s % 10) % 10 === +d[12]; }; // kontrolciffer
const lines = (b, S, t) => S.p !== 'egen' || S.pakke ? b : b.split('¶').map(x => x.trim()).filter(x => (x.length > 45 && !/^(forside|0 -->)/i.test(x) && fold(x) !== fold(t) || /^[^:]{3,16}:\s*\S/.test(x) || /^\d+(?:[.,]\d+)?\s*(?:cl|ml|l)\b/i.test(x) || /\d\s*%/.test(x) && x.length < 45 && !/spar|rabat/i.test(x)) && !/fri fragt|gratis (fragt|levering)|varenr|sku |læg i kurv|cookies/i.test(x)).join(' ¶ ');
const NOB = /^(smagss|alkoholfri$|juleliko|ex pant|is$|usa$|non alc|brewing$|trappisten$|flaske af|fadlagret|super$|cool fruit|ultra pres|false hope|krush on|the worst brewery|kentish strong|citron og kokos|ba porter|hophead$|every cloud$|brewery$|beer$|craft beer$|ol$)/;
const BADV = /^(best before|bedst før|nedsat|event|gavekort|min butik|diverse)/i;
function parse(p, S) {
  if (S.v && !new RegExp(S.v).test(p.v || '')) return [];
  if (S.felter) { const b = plain(p.b).split('Beskrivelse').pop().split('Produktdetaljer')[0], at = []; for (const m of b.matchAll(/¶\s*(Alkohol|Indhold|Øltype|Land|Bryggeri)\s+([^¶]+)/g)) at.push([m[1], [m[2].replace(/\.\s*$/, '').trim()]]); p = { ...p, at, b: b.replace(/¶\s*(?:Alkohol|Indhold|Øltype|Land|Bryggeri|Se den på Untappd)[^¶]*/g, ' ').replace(/Ingen beskrivelse tilgængelig/, '') }; }
  const fra = x => S.fra ? x.replace(/\s+(?:fra|from|by)\s+([^–-]+(?:-[^–\s][^–-]*)*)$/i, ' – $1') : x; // "Tont - Imperial Stout fra Pühaste"
  let t0 = plain(p.t); if (/^(?:en )?(?:dåse|flaske) (?:af|med) /i.test(t0)) t0 = String(p.h || '').split('/').filter(Boolean).pop().replace(/[-_]+/g, ' ').replace(/^./, c => c.toUpperCase()); // billedteksten i stedet for navnet: brug adressen
  t0 = t0.replace(/^trappisten,\s*/i, '');
  const t = fra(t0).replace(/\balk\.? ?fri\b/gi, 'Alkoholfri').replace(/\s*\((?:dåse|flaske)\)/gi, ''), woo = S.p !== 'shopify';
  const cats = (p.cat || []).map(plain), tags = (p.tags || []).map(plain), ty = woo ? '' : plain(p.ty);
  const at = Object.fromEntries((Array.isArray(p.at) ? p.at : []).map(([k, v]) => [fold(plain(k)), v.map(plain)]));
  const groups = [...cats, ...tags, ty].filter(Boolean), gstr = groups.join('|');
  if (S.only && !new RegExp(S.only).test(gstr)) return [];
  if (S.ty && fold(ty) !== fold(S.ty)) return [];
  const body = lines(plain(S.cut && p.b ? p.b.split(S.cut)[0] : p.b), S, t), sb = plain(p.sb || ''), txt = [sb, body].filter(Boolean).join(' ¶ ');
  const ft = fold(t), fg = groups.map(fold).join(' | '), beerish = BEERISH.test(' ' + fg) || S.fmt.startsWith('own:') && !!S.ty;
  if (/^(smagekasse|gaveartikler|gavekort|merch|merchandise|poster|event|ølsmagning|ølglas|glas & merch|bundle|julekalender|bryggeriudstyr|snacks|cider|spiritus|cocktails|saft|mjød|sodavand|øl kasse|beer packs|gaver|beer testing|mixed boxes|keg|gift cards?|case of \d+.*mixed.*)$/i.test(ty) || !S.packs && cats.some(c => /^(ølglas|glas|merch(andise)?|gavekort|smagekasser?.*|events?|snacks|spiritus|gin.*|rom|whisky.*|cider.*|sodavand.*|gaveæske|bundle.*|beer packs|6pack2go|fadøl.*|lej fadøl|ølsmagning.*|julekalender|christiania beerwalk)$/i.test(c))) return [];
  if (STRONG.test(ft) || /mjod(?!urt)|riedel|smagss|pokalglas|gave eksempel|tragave|solbaer shot|ornberg vin|domaine dupont|kasse m \d|tillykke med|\b20\d\d og 20\d\d|20\d\d \+ 20\d\d/.test(ft) || /\d{4} \+ \d{4}/.test(t)) return [];
  if (HARD.test(ft) && !HARD_OK.test(ft.replace(HARD, ' '))) return [];
  if (SOFT.test(ft) && !beerish && !HARD_OK.test(ft)) return [];
  { const m = t.match(/(?<![\d.,])(\d{2}(?:[.,]\d+)?)\s*%/); if (m && num(m[1]) > 24 && !/,\s*\d/.test(t.slice(m.index + m[0].length, m.index + m[0].length + 4))) return []; } // spiritus
  if (/(?:pakke|pakken|kassen|(?:^| )box|favoritter|mest solgte|mix a \d.*|beers of christmas|fodselsdag|the craft diaries .*)(?= |$)/.test(ft) || /kasse(?= |$)/.test(ft) && !/\d/.test(ft)) return [];
  if (KEG.test(t)) return [];
  // stil og styrke fra felter
  const field = re => { for (const [k, v] of Object.entries(at)) if (re.test(k)) return v.join(', '); return ''; };
  const tagv = re => { for (const g of tags) { const m = g.match(re); if (m) return m[1].trim(); } return ''; };
  const line = re => { const m = txt.match(re); return m ? m[1].split(/[¶|]|(?:abv|alkohol|alcohol|størrelse|size|untappd|land|country|ibu)\b/i)[0].trim().slice(0, 70) : ''; };
  let abv = num(field(/alc|alk|abv|styrke/)) ?? num(tagv(/info-ABV:\s*([\d.,]+)/i)) ?? num(tagv(/^([\d.,]+)\s*% ?ABV/i)); if (abv > 25) abv = null;
  if (abv == null) abv = abvIn(t); if (abv == null) abv = abvIn(txt.slice(0, 900));
  if (abv != null && abv < 1 && !/alkoholfri|alcohol|alkohol|alcool|fri\b|free|non|zero|\b0[.,][0-5]\b|\bAF\b/i.test(t + ' ' + gstr)) abv = null; // "0" i styrkefeltet betyder oftest "ikke udfyldt"
  let z0 = okSize(sizeIn(t)) ?? okSize(sizeIn(field(/st(?:ø|o)rrelse|size|indhold|volume/).split(',')[0])) ?? okSize(sizeIn(tagv(/(?:info-size:|Flaske Størrelse_)\s*(.+)/i))) ?? okSize(sizeIn(tags.find(x => /^\d+([.,]\d)?\s*(cl|ml)\b/i.test(x)) || '')) ?? okSize(sizeIn(ty));
  // "33/75 cl": prisen er for den mindste
  { const m = t.match(/(\d{2})\s*\/\s*\d{2,3}(?:\s*\/\s*\d{2,3})?\s*cl/i); if (m) z0 = +m[1]; }
  const zt = z0 ?? okSize(sizeIn(txt.replace(/\d+(?:[.,]\d+)?\s*l\b[^.]*(tank|fad|foeder|vand)/gi, ' ').slice(0, 1500)));
  const explicit = [field(/øltype|oltype|^type|style|stil|kategori/), tagv(/(?:info-style:|Øl Type_)\s*(.+)/i), /^(beer|øl|can|)$/i.test(ty) ? '' : ty, line(/(?:^|[¶.|]\s*|\b)(?:stil|style|type|øltype|beer type|beer style)\s*[:：]\s*([^¶]{3,90})/i), line(/er af typen\s+(.{3,60}?)\s+(?:og|med|på)\b/i)].filter(Boolean);
  const own = S.fmt.startsWith('own:') ? S.fmt.slice(4) : null;
  if (explicit.some(e => /\b(mj.d|mead|melomel|cider|cyser|braggot|hard seltzer|seltzer)\b/i.test(e)) || /meadery|cider/i.test(woo ? '' : plain(p.v))) return [];
  // navn og bryggeri
  let sg = segs(t, S.sep), pr = null, prs = [], stTitle = [];
  const paren = []; const tp = t.replace(/\(([^)]*)\)/g, (m, x) => { paren.push(x); return m; });
  const v = woo && !p.v ? '' : plain(p.v), vOk = v && !BADV.test(v) && fold(v) !== fold(S.name) && !fold(v).startsWith(fold(S.name)) && !fold(S.name).startsWith(fold(v)) && fold(v) !== fold(S.id) && !/webshop|\.dk$|^haandpluk$/i.test(v);
  sg = sg.map(strip).map(unq).filter(x => x && !/^[\d\s.,%x-]+$/.test(x));
  if (!sg.length) return [];
  const isB = x => { const c = collab(x)[0]; return c && known(c) || (x.includes(', ') && known(x.split(', ').pop())); };
  const bOf = x => { if (x.includes(', ') && !known(collab(x)[0])) { const l = x.split(', ').pop(); if (known(l)) return collab(l); } return collab(x); };
  if (own) { pr = vOk && known(v) && known(v).n !== own ? known(v).n : own; if (sg.length > 1) { const i = sg.findIndex(x => known(x) && known(x).n === pr); if (i >= 0) sg.splice(i, 1); } const s0 = splitPrefix(sg[0]); if (s0 && s0[0] === pr && s0[1] !== sg[0]) sg[0] = s0[1]; }
  else {
    let i = -1;
    if (S.fmt === 'v' && vOk) { const c = collab(v); pr = brewer(c[0]); prs = c.map(brewer); i = sg.length > 1 ? sg.findIndex(x => collab(x).some(y => brewer(y) === pr)) : -1; if (i >= 0) prs = [pr, ...collab(sg[i]).map(brewer)]; }
    if (!pr) { // kendt bryggeri et sted i navnet
      if (S.fmt === 'nb') { for (let k = sg.length - 1; k >= 0 && i < 0; k--) if (isB(sg[k]) && (k || sg.length > 1)) i = k; if (i < 0 && sg.length > 1) { const L = sg.map((x, k) => k).filter(k => k > 0 && !isStyleOnly(sg[k]) && !/\d/.test(sg[k])); if (L.length) i = L[L.length - 1]; } }
      else if (S.fmt !== 'pre') { i = sg.length > 1 ? sg.findIndex(isB) : -1; if (i < 0 && sg.length > 1) i = 0; }
      if (i >= 0) { const c = bOf(sg[i]); pr = brewer(c[0]); prs = c.map(brewer); }
    }
    { const m = i >= 0 && !known(pr) && mark(sg[i]); if (m) { pr = m.n; prs = [pr]; if (sg.length > 1) { const x = sg.splice(i, 1)[0]; if (x !== sg[0]) sg[0] = x + ' ' + sg[0]; } i = -1; } }
    if (i >= 0 && sg.length > 1) sg.splice(i, 1);
    const mb = mark(sg[0]);
    if (!pr) { const s0 = splitPrefix(sg.join(' ')); if (s0) { pr = s0[0]; if (sg.length === 1 || S.fmt === 'pre') sg = [s0[1], ...sg.slice(1)]; } else if (mb) pr = mb.n; else { const c = cats.map(x => known(x)).find(Boolean); if (c) pr = c.n; } }
    else { const s0 = splitPrefix(sg[0]); if (s0 && s0[0] === pr && s0[1] !== sg[0]) sg[0] = s0[1]; if (mb && !known(pr)) pr = mb.n; }
    if (vOk && !pr) pr = brewer(v);
  }
  if (pr) { pr = pr.replace(/\s*\((?:the |evil )?[^)]*collab[^)]*\)|\s*\(glutenfri\)|\s*\[[^\]]*\]?/gi, '').replace(/,?\s*(?:mumbo jumbo|:\s*(?:smoothie|echo|d-ton)).*$/i, '').trim(); if (NOB.test(fold(pr)) || /^[\d\s#[]/.test(pr) && !known(pr)) pr = ''; else pr = brewer(pr); }
  // "Navn / Stil", "Navn (Stil)", "Navn - Stil": stilen ud af navnet
  let y = yearIn(t);
  sg = sg.map(x => { const m = x.match(/^x\s+(.{2,40}?)\s+collab\s+(.+)$/i); if (m) { if (pr) prs = [pr, ...collab(m[1]).map(brewer)]; return m[2]; } return x.replace(/^\d{1,2}\s*(?:x|[- ]?pack)\s+/i, '').replace(/\s+(?:\d{1,2}\s*øl\s+a[.'’]*|a?\s*fl\.?|a|flaske|trappistøl|trappist øl)\s*$/i, '').replace(/\b(?:mega deal|full case offer|case offer)\b/gi, ' ').replace(/\b\d{1,2}\.(?=20\d\d\b)/, '').trim(); }).filter(Boolean);
  if (!sg.length) return [];
  if (sg.length > 1) { const keep = sg.filter((x, k) => { if (isStyleOnly(x)) { stTitle.push(x); return k === 0 && /geuze|gueuze|kriek|framboise|lambi|tripel|triple|dubbel|quadrupel|faro/i.test(x); } return true; }); if (keep.length) sg = keep; else { sg = [sg[0]]; stTitle.shift(); } }
  let n = sg.slice(0, 1).join(' '); const restSeg = sg.slice(1);
  for (const r of restSeg) { if (/^(19|20)\d\d$/.test(r)) continue; if (styleOf(r) && r.length > 14) stTitle.push(r); else if (r.length < 42 && !/^\d/.test(r)) n += ' – ' + r; else if (r.length < 42) n += ' ' + r; }
  { const m = n.match(/^(.*?)\s+\/\s+(.+)$/); if (m && isStyleOnly(m[2])) { stTitle.push(m[2]); n = m[1]; } }
  n = n.replace(/\(([^)]*)\)/g, (m, x) => { if (isStyleOnly(x)) { stTitle.push(x); return ' '; } if (/^(?:vintage |årgang |batch )?(19|20)\d\d$/i.test(x.trim())) return ' '; return m; });
  n = n.replace(/\s*\b(?:vintage|årgang)?\s*\b(?:19|20)\d\d\b\s*$/i, m => n.trim() === m.trim() ? m : ' ');
  n = unq(strip(n)); if (!n) n = unq(strip(t));
  n = n.replace(/^"([^"]+)"/, '$1').replace(/^['"]+|['"]+$/g, '').replace(/\s+([,.])/g, '$1').replace(/[,;:–-]+$/, '').trim();
  if (n.length > 3 && n === n.toUpperCase() && /[A-ZÆØÅ]{4}/.test(n)) n = n.toLowerCase().replace(/(^|[\s(–-])([a-zæøåäöüé])/g, (_, a, b) => a + b.toUpperCase()).replace(/\b(Ipa|Dipa|Neipa|Tipa|Ddh|Ba|Bba|Apa|Ii|Iii|Iv)\b/g, x => x.toUpperCase());
  n = n.replace(/^(.{5,40}?)\s+\1\b/i, '$1'); // "Gouden Carolus Gouden Carolus Easter"
  if (!n || /^(øl|beer|test|diverse)$/i.test(n) || /bordkalender|afrivningskalender|julegaven til|gavekort/i.test(n)) return [];
  // stil: felt → titel → tekst → kategori
  let st = null;
  const tstyle = [stTitle.join(' '), t].map(x => styleOf(x, x === stTitle.join(' '), abv));
  for (const e of explicit) { const s = styleOf(e + (/\b(barrel|fadlagret|ba|bba)\b/i.test(t) ? ' ba' : ''), true, abv); if (s) { st = s; break; } }
  if (tstyle[0] || tstyle[1]) { const ts = tstyle[0] || tstyle[1]; if (!st || ['lager', 'golden-ale', 'ipa', 'stout', 'frugt-sour', 'porter', 'belgisk-staerk-moerk', 'old-ale', 'juleoel', 'belgisk-blond', 'lambic', 'wild-ale'].includes(st)) st = ['ipa', 'lager', 'golden-ale'].includes(ts) && st ? st : ts; }
  { const ts = tstyle[0] || tstyle[1], fam = /\b(ipa|dipa|neipa|tipa)\b/i.test(t) ? 'i' : /\b(stout|porter)\b/i.test(t) ? 's' : null; if (fam && ts && st && STIL[ts].color === fam && STIL[st].color !== fam && !/\b(sour|black|brett|lager)\b/i.test(t)) st = ts; } // "February DIPA" er en DIPA, også når butikkens felt siger andet
  if (!st) st = styleOf(tags.filter(x => !/^(øl|beer|craft beer|18\+)$/i.test(x)).join(' ¶ '), false, abv);
  if (!st) st = styleOf(txt.slice(0, 220), false, abv) || styleOf(tags.join(' '), true, abv);
  if (!st) { const f = fold(gstr); st = /stout|porter/.test(f) && !/sour|ipa/.test(f) ? (abv >= 8.5 ? 'imperial-stout' : 'stout') : /saison/.test(f) ? 'saison' : /\bipa\b/.test(f) && !/stout|sour/.test(f) ? 'ipa' : /lambic/.test(f) ? 'lambic' : /syrligt|\bsour\b/.test(f) && !/ipa|stout/.test(f) ? 'frugt-sour' : /pilsner|lager/.test(f) && !/ipa|stout|sour/.test(f) ? 'lager' : /juleol|christmas/.test(f) ? 'juleoel' : null; }
  if (!st) st = styleOf(t, true, abv) || styleOf(txt.slice(0, 700), false, abv);
  if (st === 'tripel' && [44, 47.3, 56.8].includes(zt) && !/tripel/i.test(t) && !(pr && known(pr) && ['BE', 'NL'].includes(known(pr).co))) st = 'tipa'; // store dåser med "Triple" fra Nordamerika er triple IPA
  const g = st ? [st] : [];
  if (abv != null && abv <= 0.5 || /alkoholfri|alcohol[- ]free|non[- ]alcoholic/i.test(t + ' ' + ty)) { if (st !== 'alkoholfri') g.unshift('alkoholfri'); if (abv == null) abv = 0.5; }
  if (!st && abv == null && !z0 && !(beerish && !own) && !S.alt) return [];
  // land
  const co = countryOf(tagv(/Land_(.+)/i), true) || countryOf(field(/^land|oprindelse|brygget i|country/), true) || countryOf(line(/\b(?:land|country|oprindelsesland)\s*:\s*([^¶|]{3,40})/i)) || (own ? 'DK' : null) || cats.concat(tags).map(c => countryOf(c, true)).find(Boolean) || null;
  // duftord fra butikkens tekst (selve teksten gemmes ikke)
  const ta = S.pakke ? [] : aromasOf(txt.replace(/(?:untappd|ratebeer|beeradvocate)[^.¶]*/gi, ' '));
  const ean = [p.sku, p.gtin, p.ean, ...(p.vs || []).flatMap(v => [v.sku, v.gtin, v.barcode])].map(x => String(x || '').trim()).find(x => /^\d{13}$|^\d{12}$/.test(x) && eanOk(x)) || null; // stregkoden, når butikken bruger den som varenummer
  const base = { shop: S.id, sid: String(p.id), tt: t, u: woo ? p.h : S.url.replace(/\/$/, '') + '/products/' + p.h, n, pr: pr || '', ...(new Set(prs.filter(Boolean)).size > 1 ? { px: [...new Set(prs.filter(Boolean))] } : {}), ab: abv, st: g, co, im: p.im ? (/^\/(?!\/)/.test(p.im) ? S.url.replace(/\/$/, '') + p.im : p.im) : null, ...(ean ? { ean } : {}), ...(ta.length ? { ta } : {}), hu: hopsOf([t, field(/humle|hop/), txt.slice(0, 1200)].join(' ')), ...((o => o.length ? { o } : {})([/økolog|organic|\bøko\b/i.test(t + ' ' + gstr) && 'oko', /gluten(?:fri|[- ]?free| friendly)/i.test(t + ' ' + gstr + ' ' + txt.slice(0, 600)) && 'glu', /\bvegansk|\bvegan\b/i.test(gstr) && 'vegan'].filter(Boolean))), ...(/\b(ba|bba|barrel[- ]aged|fadlagret|bourbon)\b/i.test(t) ? { ba: 1 } : {}) };
  const awards = [...txt.matchAll(/((?:guld|sølv|bronze|gold|silver)\w*)[^.¶]{0,60}?(european beer star|world beer cup|brussels beer challenge)[^.¶]{0,40}/gi)].map(m => m[0].slice(0, 140)); if (awards.length) base.aw = awards;
  // priser: varianter → { størrelse, år, antal: pris }
  const cur = S.cur === 'EUR' ? 7.46 : 1, out = new Map();
  const put = (z, yy, k, kr, was, avail, g0) => { if (!(kr > 0)) return; const key = (z || '') + '|' + (yy || ''); const o = out.get(key) || { z, y: yy, n: {} }; const e = o.n[k]; if (!e || (avail && !e.a) || (avail === e.a && kr < e.kr)) o.n[k] = { kr, was, a: avail, id: g0 }; out.set(key, o); };
  const tpack = packIn(t.replace(/\b(19|20)\d\d\b/g, '')) || 1;
  if (woo) {
    const mu = 10 ** (p.mu || 0); let kr = +p.p / mu, was = +p.rp / mu; const minp = p.rng ? +p.rng.min_amount / mu : null; if (minp) { kr = minp; was = minp; }
    let k = tpack, z = zt; if (S.pakke) { const m = body.match(/^(\d{1,2})\s*x\s/); if (m) k = +m[1]; } if (p.ty === 'variable' && Object.values(at).some(a => a.some(x => /\d+\s*stk/i.test(x))) && k === 1) k = Math.min(...Object.values(at).flat().map(x => +(x.match(/(\d+)\s*stk/i) || [])[1]).filter(Boolean)); if (p.ty === 'variable') { const zs = Object.values(at).flat().map(x => okSize(sizeIn(x))).filter(Boolean); if (zs.length) z = Math.min(...zs); }
    put(z ?? S.z ?? null, y, k, kr, was, !!p.a); for (const [q, x] of p.tp || []) put(z ?? S.z ?? null, y, q * k, x * q, null, !!p.a);
  } else for (const vr of p.vs || []) {
    const vt = /^default title$/i.test(vr.t) ? '' : plain(vr.t); const kr = +vr.p * cur, was = vr.cp ? +vr.cp * cur : null;
    if (/fustage|keg/i.test(vt)) continue;
    let k = vt ? packIn(vt) : null; if (k == null) k = tpack; else if (tpack > 1 && k === 1) k = tpack;
    const z = (vt && okSize(sizeIn(vt))) || zt || S.z || null, ym = vt.match(/\((?:.*?)(20\d\d)(?:-\d+)?\s*(?:udgave)/i);
    put(z, ym ? +ym[1] : y, k, kr, was, !!vr.a, vr.id);
  }
  const rec = [];
  for (const o of out.values()) {
    const ks = Object.keys(o.n).map(Number).sort((a, b) => a - b), av = ks.filter(k => o.n[k].a), use = av.length ? av : ks; if (!use.length) continue;
    const k0 = use[0], unit = k => Math.round(o.n[k].kr / k * 100) / 100;
    const r = { ...base, z: o.z, y: o.y || null, p: unit(k0), s: av.length ? 1 : 0 }; if (k0 > 1) r.mn = k0;
    const w = o.n[k0].was; if (w && w > o.n[k0].kr * 1.005) r.pn = Math.round(w / k0 * 100) / 100;
    const tr = []; let best = r.p; for (const k of use.slice(1)) if (unit(k) < best - .01) { best = unit(k); tr.push([k, best]); } if (tr.length) r.t = tr;
    if (o.y !== y && o.n[k0].id) r.u = base.u + '?variant=' + o.n[k0].id;
    if (out.size > 1) r.sid += ':' + (o.z || '') + (o.y ? 'y' + o.y : '');
    if (r.p < 5 || r.p > 6000) continue; if (r.z && r.z > 600) continue; if (S.maxp && r.p > S.maxp && k0 === 1) continue;
    if (r.p > 250 && k0 === 1 && own && (r.z || 33) < 75 && !(abv >= 9) && !base.ba && !o.y) { console.log('  kasse uden antal?', S.id, t, r.p); continue; }
    rec.push(r);
  }
  return rec;
}
// To gennemløb: først lærer vi bryggerinavne, som andre butikker skriver tydeligt (mindst to butikker eller fire øl), så "Hoppy People Red
// Alert" også kan deles hos en butik uden bryggerifelt. Så skrives linjerne.
const load = S => { const f = `tools/cache/katalog/${S.id}.json`; return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : null; };
const run = (S, K) => K.products.flatMap(p => { try { return parse(p, S); } catch (e) { if (!quiet) console.log('FEJL', S.id, p.t, e.message); return []; } });
let quiet = true; const log = console.log;
{ const seen = new Map(); console.log = () => { };
  for (const S of CFG) { if (S.fmt.startsWith('own:') || S.fmt === 'pre') continue; const K = load(S); if (!K) continue; for (const r of run(S, K)) if (r.pr && !known(r.pr)) { const e = seen.get(r.pr) || { s: new Set(), n: new Set() }; e.s.add(S.id); e.n.add(r.n); seen.set(r.pr, e); } }
  console.log = log; const L = [...seen].filter(([n, e]) => (e.s.size > 1 || e.n.size >= 4) && fold(n).length >= 4 && n.split(' ').length <= 5 && !/\d{3}/.test(n) && !isStyleOnly(n) && !NOB.test(fold(n)) && !/^(salt$|floc$|jul|julebryg|juleol|mix|imperial|the|barrel|special|classic|summer|winter|christmas)/.test(fold(n))).map(x => x[0]);
  learn(L); if (process.env.VIS_LAERT) console.log('lært:', L.join(' | ')); else console.log('lærte bryggerinavne:', L.length); }
quiet = false;
let tot = 0; const rows = [];
for (const S of CFG) {
  if (only.length && !only.includes(S.id)) continue;
  const K = load(S); if (!K) { console.log(S.id, 'mangler – hent den med tools/hent.mjs eller tools/hent_egen.mjs'); continue; }
  const R = run(S, K);
  fs.writeFileSync(`raw/${S.id}.jsonl`, R.map(r => JSON.stringify(r)).join('\n') + '\n');
  const c = k => R.filter(r => r.s && (Array.isArray(r[k]) ? r[k].length : r[k] != null && r[k] !== '')).length, sN = R.filter(r => r.s).length; tot += sN; rows.push([S.id, K.products.length, R.length, sN, c('pr'), c('z'), c('ab'), c('st'), c('co'), c('t')]);
}
console.log(['butik', 'varer', 'øl', 'lager', 'bryggeri', 'str.', 'styrke', 'stil', 'land', 'rabat'].map((x, i) => i ? x.padStart(8) : x.padEnd(17)).join('')); for (const r of rows) console.log(r.map((x, i) => i ? String(x).padStart(8) : x.padEnd(17)).join('')); console.log('i alt på lager', tot);
