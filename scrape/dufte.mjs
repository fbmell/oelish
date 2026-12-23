// Duftord ud af butikkernes beskrivelser. Kun ordene gemmes (som i js/lib/aromas.js) – aldrig selve teksten. Sætninger om mad og
// servering springes over ("godt til chokoladekage" betyder ikke, at øllen dufter af chokolade).
import { fold } from './navne.mjs';
const R = {
  'brød': 'brod|bread|bready|brodskorpe|toast|toasted bread|ristet brod|rugbrod|dej', 'kiks': 'kiks|biscuits?|cracker|smakage\\w*|cookies?', 'korn': 'korn|kornet|hvede|wheat|grain|malt|maltet|maltede|malty|maltsodme', 'honning': 'honning\\w*|honey', 'havre': 'havre|oats?|oatmeal',
  'karamel': 'karamel\\w*|caramel\\w*|butterscotch|melasse|molasses', 'toffee': 'toffee|fudge', 'nødder': 'nodde\\w*|nutty|nuts?|hasselnod\\w*|hazelnuts?|valnod\\w*|walnuts?|peanut\\w*|pekan\\w*|pecan', 'mandel': 'mandel|mandler|almonds?', 'marcipan': 'marcipan|marzipan',
  'kaffe': 'kaffe|kaffebonne\\w*|coffee|espresso|mokka|mocha', 'chokolade': 'chokolade|maelkechokolade|chocolate|milk chocolate', 'mørk chokolade': 'mork chokolade|dark chocolate|kakao\\w*|cocoa|cacao', 'ristet malt': 'ristet malt|ristede malt\\w*|roasted malts?|ristet|ristede|roasty|roasted', 'lakrids': 'lakrids\\w*|licorice|liquorice|anis', 'røg': 'rog|roget|rogede|smoke|smoky|smoked',
  'citron': 'citron\\w*|lemon\\w*', 'lime': 'lime', 'grapefrugt': 'grapefrugt\\w*|grapefruit\\w*|grape', 'appelsin': 'appelsin\\w*|orange|oranges|mandarin\\w*|tangerin\\w*|clementin\\w*|klementin\\w*', 'citrus': 'citrus|citrusfrugt\\w*|citrusagtig\\w*|citrussy|citrusy',
  'mango': 'mango\\w*', 'ananas': 'ananas|pineapple', 'passionsfrugt': 'passionsfrugt\\w*|passion ?fruit|maracuja', 'tropisk frugt': 'tropisk\\w*|tropical|papaya|guava|eksotisk\\w* frugt\\w*', 'litchi': 'litchi|lychee', 'kokos': 'kokos\\w*|coconut', 'melon': '\\w*melon',
  'æble': 'aeble\\w*|apples?', 'pære': 'paere\\w*|pears?', 'fersken': 'fersken\\w*|peach\\w*|nektarin\\w*', 'abrikos': 'abrikos\\w*|apricots?', 'stikkelsbær': 'stikkelsbaer|gooseberr\\w*', 'hvide druer': 'hvide druer|white grapes?|hvidvin\\w*',
  'hindbær': 'hindbaer\\w*|raspberr\\w*|framboise', 'jordbær': 'jordbaer\\w*|strawberr\\w*', 'kirsebær': 'kirsebaer\\w*|cherr\\w*|kriek', 'solbær': 'solbaer\\w*|blackcurrants?|cassis', 'blåbær': 'blabaer\\w*|blueberr\\w*', 'røde bær': 'rode baer|red berr\\w*|baer|berries|ribs|tranebaer|brombaer|blackberr\\w*',
  'rosin': 'rosin\\w*|raisins?', 'figen': 'figen|figner|figs?|dadel|dadler|dates', 'blomme': 'blomme\\w*|plums?|svesker?|prunes?|torret frugt|torrede frugter|dried fruits?|dark fruits?|morke frugter', 'portvin': 'portvin\\w*|port wine', 'sherry': 'sherry\\w*',
  'banan': 'banan\\w*|bananas?', 'nellike': 'nellike\\w*|cloves?', 'peber': 'peber|pebret|peppery?|sort peber', 'koriander': 'koriander\\w*|coriander', 'krydderi': 'krydderi\\w*|krydret|krydrede|spicy|spices?|spiced|ingefaer|ginger|kardemomme', 'kanel': 'kanel\\w*|cinnamon',
  'fyrretræ': 'fyr|fyrretrae|fyrrenal\\w*|fyrreskov|pine|piney|gran|grannal\\w*', 'harpiks': 'harpiks\\w*|resin\\w*|dank|cannabis', 'græs': 'graes|graesset|grassy|nyslaet|grass', 'urter': 'urter|urtet|herbal|herbs?|timian|rosmarin|salvie', 'blomster': 'blomster\\w*|blomstret|blomstrede|floral|flowers?|rose|roser|lavendel', 'hyldeblomst': 'hyldeblomst\\w*|elderflower\\w*', 'mynte': 'mynte|mint',
  'yoghurt': 'yoghurt\\w*|maelkesyre\\w*|lactic', 'eddike': 'eddike\\w*|vinegar|acetic|balsamic\\w*', 'stald': 'stald\\w*|barnyard|funky|funk|brett|brettanomyces|vildgaer', 'læder': 'laeder\\w*|leather\\w*', 'hø': 'ho|halm|hay|straw', 'salt': 'salt|salte|saltet|salty|havsalt',
  'vanilje': 'vanilje\\w*|vanilla|marshmallow\\w*', 'eg': 'eg|egetrae\\w*|egefad\\w*|egetraesfad\\w*|oak|oaky|trae|woody', 'bourbon': 'bourbon\\w*|whisky\\w*|whiskey', 'tobak': 'tobak\\w*|tobacco',
};
const RX = Object.entries(R).map(([k, v]) => [k, new RegExp('(?<![a-z0-9])(?:' + v + ')(?![a-z0-9])')]);
const FOOD = /passer|server|serving|pair|til (?:mad|ost|kod|fisk|dessert|gril|fx|f eks|en god)|sammen med|goes well|perfect with|nyd den til|velegnet|perfekt til|ideel til|allerg|ingredien|indeholder|contains/;
const SENSE = /duft|smag|aroma|note|nose|taste|flavou?r|eftersmag|finish|palate|strejf|hint|toner|gane|naese|frugt|bitter|sod|syrlig|fyldig|cremet|juicy/;
// tekst (med ¶ som linjeskift) → op til 10 dufte i den rækkefølge, de nævnes
export function aromasOf(txt) {
  const out = new Map(); let i = 0;
  for (const s of String(txt || '').slice(0, 2500).split(/[.!?¶|]+/)) { i++; const f = ' ' + fold(s) + ' '; if (f.length < 8 || FOOD.test(f) || !SENSE.test(f)) continue;
    for (const [k, rx] of RX) { if (out.has(k)) continue; const m = f.match(rx); if (m) out.set(k, i * 1000 + m.index); } }
  const L = [...out].sort((a, b) => a[1] - b[1]).map(x => x[0]);
  // det brede ord springes over, når det præcise er der
  const drop = new Set(); if (L.some(x => ['citron', 'lime', 'grapefrugt', 'appelsin'].includes(x)) && L.length > 6) drop.add('citrus'); if (L.includes('mørk chokolade')) drop.add('chokolade'); if (L.some(x => ['mango', 'ananas', 'passionsfrugt', 'litchi'].includes(x)) && L.length > 6) drop.add('tropisk frugt'); if (L.length > 5) drop.add('korn');
  return L.filter(x => !drop.has(x)).slice(0, 10);
}
