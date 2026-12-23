# Datamodel

## raw/<butik>.jsonl (fra scrape/tolk.mjs)
Én linje pr. vare: `shop, sid` (butikkens vare-id), `tt` (varenavn), `u` (link), `n` (ølnavn), `pr` (bryggeri), `px` (alle bryggerier ved samarbejder), `ab` (%), `st` (stile),
`co` (land), `z` (cl), `y` (årgang), `p` (stykpris), `mn` (sælges kun i pakker à), `t` (mængdepriser `[[antal, stykpris]]`), `pn` (førpris), `s` (1 = på lager),
`hu` (humle), `ta` (duftord), `o` (oko, glu, vegan), `ba` (fadlagret), `im` (billede), `ean`.

## data/
| fil | indhold |
|---|---|
| `beers.json` / `sold.json` | indekset (kolonner i `COLS` i assemble): på lager / udsolgt |
| `home.json` | forsidens øl |
| `w/<xx>.json` | én øl med alle tilbud: `offers [{s, p, t, mk, pn, u, st, nm}]`, `dw` (drikkevindue), `aw` (medaljer), `taste` (duftord), `taste_s` (hvilken butik) |
| `h/<xx>.json` | prishistorik |
| `id/<xx>.json` | opslag fra id til øl, så en ølside kan åbnes uden indekset |
| `deals.json` | tilbud, butikkernes førpriser, fund (prisforskelle) |
| `blind.json` | hvor ofte hver duft nævnes pr. stil og type, lande pr. stil, øvelser |
| `img.json`, `shops.json`, `producers.json`, `meta.json`, `gtin.json` | billeder, butikker, bryggerier, dato og tal, stregkoder |
| `moved.json` | gamle id'er → nye, så brugernes gemte øl følger med. Skal med i git |
| `kb/*.json` | vidensbasen, bygget af `tools/build_kb.py` ud fra `tools/viden/` |
| `pins/<butik>.json` | rettelser pr. vare |

## Regler i assemble
- **Udvalg:** mindst 100 kr. pr. liter (`PPL`) eller trappist/lambic/geuze/kriek. Industribryggerier (`INDU`), smagekasser, fustager, cider og mjød er ikke med.
- **Samme øl:** bryggeri + navn + årgang + størrelse. `tools/viden/samme.txt` samler skrivemåder.
- **Typer:** i IPA/pale ale, l lager, s stout/porter, u surt, b belgisk, w hvede, m ale/mørk, k barley wine/stærk, a andre.
- **Bedste køb:** log(kr. pr. liter) = type + stil + hældning · styrke + størrelse. `xp` er den forventede pris; `mp` i siden er procent under (+) eller over (−). Bedste køb = mindst 15 %.
- **Virkelig gode tilbud:** mindst 20 % og 10 kr. under butikkens egen normalpris (median, 90 dage) og 10 % under laveste normalpris i alle butikker (`OWN_DROP`, `OWN_MIN`, `MARKET_DROP`). Kræver 21 dages historik (`SPAN`).
- **Medaljer:** `scrape/medaljer.json` (1 bronze, 2 sølv, 3 guld) kobles, når bryggeri og ølnavn passer.
- **Drik frisk eller gem:** `js/lib/aging.js`, ud fra stil, styrke, fad og årgang. Altid et estimat.
