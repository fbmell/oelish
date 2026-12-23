// Fælles duftordbog til smagning og blindsmagning: vidensbasens og butikkernes mange ord samles til ét ord, og ordene er grupperet i
// familier til afkrydsning. Bruges af siden (js/views/blind.js, sip.js, room.js).
export const FAMILIES = [
  ['Malt og brød', ['brød', 'kiks', 'korn', 'honning', 'havre']],
  ['Karamel og nødder', ['karamel', 'toffee', 'nødder', 'mandel', 'marcipan']],
  ['Ristet', ['kaffe', 'chokolade', 'mørk chokolade', 'ristet malt', 'lakrids', 'røg']],
  ['Citrus', ['citron', 'lime', 'grapefrugt', 'appelsin', 'citrus']],
  ['Tropisk frugt', ['mango', 'ananas', 'passionsfrugt', 'tropisk frugt', 'litchi', 'kokos', 'melon']],
  ['Æble, pære og stenfrugt', ['æble', 'pære', 'fersken', 'abrikos', 'stikkelsbær', 'hvide druer']],
  ['Bær', ['hindbær', 'jordbær', 'kirsebær', 'solbær', 'blåbær', 'røde bær']],
  ['Tørret frugt', ['rosin', 'figen', 'blomme', 'portvin', 'sherry']],
  ['Gær og krydderi', ['banan', 'nellike', 'peber', 'koriander', 'krydderi', 'kanel']],
  ['Humle og urter', ['fyrretræ', 'harpiks', 'græs', 'urter', 'blomster', 'hyldeblomst', 'mynte']],
  ['Syre og vildgær', ['yoghurt', 'eddike', 'stald', 'læder', 'hø', 'salt']],
  ['Fad', ['vanilje', 'eg', 'bourbon', 'tobak']],
];
export const TERMS = FAMILIES.flatMap(f => f[1]);
// vidensbasens og butikkernes ord → ordbogens ord (ord, der allerede står i TERMS, behøver ikke at stå her)
const MAP = {
  'brødskorpe': 'brød', 'mørk brødskorpe': 'brød', 'toast': 'brød', 'ristet brød': 'brød', 'gær': 'brød', 'hvede': 'korn', 'malt': 'korn', 'havregrød': 'havre', 'smør': 'toffee', 'fløde': 'toffee', 'rørsukker': 'karamel', 'marshmallow': 'vanilje',
  'nød': 'nødder', 'hasselnød': 'nødder', 'valnød': 'nødder', 'peanutbutter': 'nødder', 'mandler': 'mandel', 'espresso': 'kaffe', 'kaffe med fløde': 'kaffe', 'mælkechokolade': 'chokolade', 'kakao': 'mørk chokolade', 'bøgerøg': 'røg', 'bacon': 'røg',
  'citrusskal': 'citrus', 'mandarin': 'appelsin', 'appelsinskal': 'appelsin', 'appelsinmarmelade': 'appelsin', 'pink grapefrugt': 'grapefrugt', 'papaya': 'tropisk frugt', 'overmoden frugt': 'tropisk frugt', 'honningmelon': 'melon',
  'æbleskal': 'æble', 'grøn frugt': 'æble', 'surkirsebær': 'kirsebær', 'bær': 'røde bær', 'ribs': 'røde bær', 'moden banan': 'banan', 'sort peber': 'peber', 'grøn peber': 'peber', 'svesker': 'blomme', 'dadel': 'figen',
  'jordet humle': 'urter', 'krydret humle': 'urter', 'jord': 'urter', 'te': 'urter', 'sort te': 'urter', 'salvie': 'urter', 'dild': 'urter', 'cannabis': 'harpiks', 'træ': 'eg', 'cedertræ': 'eg', 'rose': 'blomster', 'vinøs syre': 'eddike', 'balsamico': 'eddike', 'kælder': 'stald', 'havsalt': 'salt',
};
const T = new Set(TERMS);
export function canonAroma(w) {
  const t = String(w || '').toLowerCase().replace(/\s+/g, ' ').trim(); if (!t) return null;
  if (T.has(t)) return t; if (MAP[t]) return MAP[t];
  const u = t.replace(/\s*\(.*\)\s*$/, ''); if (T.has(u)) return u; return MAP[u] || null;
}
