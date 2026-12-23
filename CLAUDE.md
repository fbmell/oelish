# Ølish – instruks til Claude Code

Ølish (https://fbmell.github.io/oelish/) er en dansk ølside: priser på specialøl fra danske netbutikker og bryggerier samlet pr. øl, medaljer,
tilbud, "Bedste køb", stile, humle, kort, blindsmagning, mad og øl. Søsterside til Vinish (`../vinish`). Ejer: Fredrik. **Svar altid på dansk.**

Læs `PLAN.md` (beslutninger, erfaringer, log) før større ændringer. `UGENTLIG.md` er prisopdateringen, `SCRAPING.md` butikkerne, `DATAMODEL.md` data.

## Faste regler (ufravigelige)

- Scrap ALDRIG Untappd, RateBeer, BeerAdvocate eller andre rating-tjenester. Står en bedømmelse derfra i en butiks tekst, sorteres den fra.
- Prøv ALDRIG at udtrække API-nøgler fra sider. Brug kun butikkernes egne offentlige søgninger, kategorisider, sitemaps og JSON-endpoints.
  Skån butikkerne med pauser.
- Omgå aldrig Cloudflare, aldersbekræftelser eller andre kontroller – spring butikken over og prøv senere.
- Butikkernes beskrivelser gemmes ikke. Kun duftord trækkes ud (`scrape/dufte.mjs`). Alle tekster på siden er vores egne.
- Medaljer vises som medaljer, aldrig som point.
- Statisk side: ingen server, intet byggetrin, ingen GitHub Actions. Biblioteker hentes fra CDN. `package.json` er KUN til lokale værktøjer.
- Betaling, MitID og oprettelse af konti gør Fredrik selv. Grene og Pages-indstillinger styrer Fredrik.
- "Byg en kasse" findes ikke på Ølish. Foreslå eller byg den ikke, før Fredrik selv beder om det.
- Er du i tvivl om bryggeri eller land, så lad feltet stå tomt.
- GitHub: push direkte til `main`; Pages bygger fra `main`.

## Arbejdsgang

- Commit og push ofte, med beskrivende danske commit-beskeder.
- Efter hver afsluttet opgave: en linje i `PLAN.md` lige under `## Fremdrift (log – nyeste øverst)`, og opdatér `## Næste skridt`.
- Kom der filer til eller væk under `js/`, `css/` eller `data/kb`: kør `python -X utf8 tools/build_sw.py` (offline-listen i `sw.js`).
- Windows: brug `python`, ikke `python3`, og `-X utf8`.

## Pipeline (prisopdatering)

1. `node tools/hent.mjs` (Shopify og WooCommerce) og `node tools/hent_egen.mjs` (resten) → `tools/cache/katalog/<butik>.json`.
2. `node scrape/tolk.mjs` → `raw/<butik>.jsonl`. En rettet læsefejl kræver ikke nye opslag.
3. `node scrape/assemble.mjs` → `data/*.json` og siderne til Google (`stil/ humle/ land/ oel/ sitemap.xml`). Læs loggen.
4. Tests, og commit `data raw scrape stil humle land oel sitemap.xml`.
   **Slet ikke `data/w`, `data/h`, `data/id` eller `data/moved.json`**: de bærer prishistorikken og brugernes gemte øl videre.

Viden: ret `tools/viden/*.txt` (stile, humle, lande, egne, mad, bryggerier, samme øl), og kør `python -X utf8 tools/build_kb.py`.
Rettelser pr. vare: `data/pins/<butik>.json` = `{vare-id: {n, pr, st, z, ab, drop}}`.

## Tests (kræver `npm install`; ingen server – testene læser filerne direkte, se `tools/lib_browser.mjs`)

```
bash tools/check_js.sh        # "alle moduler ok"
node tools/scan_pages.mjs     # 111 sider: "ingen fund", "ingen JS-fejl" (W=1280 for computerbredde)
node tools/test_data.mjs      # priser, størrelser, stile, intet fra ratingtjenester
node tools/test_priser.mjs    # prisvalget 1/6/12, Bedste køb, tilbud
node tools/test_smag.mjs      # Jeg drikker den nu, Min smag, dagens blindgæt, blindsmagning
node tools/test_sider.mjs     # ølside, søgning, kælder, venner, quiz, kort
```

Skærmbilleder: `node tools/shots.mjs <mappe> pc . tilbud oel/<id>`. Ingen konsolfejl er acceptable.

## Frontend

`index.html` + ES-moduler i `js/` (hash-router i `js/app.js`, visninger i `js/views/`), fælles filterpanel i `js/filters.js`.
`beers()` = øl på lager, `allBeers()` = også udsolgte, `home()` = forsidens lille fil, `findBeer(id)` = én øl uden at vente på indekset.
Alle priser vises med `price(w)`, som følger prisvalget 1/6/12; literprisen med `perLiter(w)`. Brug ikke `.map(perLiter)`: indekset bliver til prisen.
Slået fra: scanneren (`SCAN` i `js/features.js`) og synkronisering/Smag sammen (tomme felter i `js/sync-config.js`).
