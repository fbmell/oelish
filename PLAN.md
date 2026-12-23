# Ølish – plan og fremdrift

> Projektets hukommelse. En ny session læser den først og opdaterer **Fremdrift** og **Næste skridt**, før den slutter.

**Siden:** https://fbmell.github.io/oelish/ (GitHub Pages fra `main`, når Fredrik har slået det til)
**Søsterside:** [Vinish](https://vinish.dk) (mappen `../vinish`). Ølish er bygget over samme skabelon; koden er delt i to og udvikles hver for sig.

## Mål
Det samme som Vinish, bare med luksusøl: find god øl, forstå den, og se, hvor den er billigst.

## Beslutninger (godkendt af Fredrik 23/12 2026)
1. **Udvalg:** specialøl fra ca. 100 kr. pr. liter (33 kr. for 33 cl), plus alt trappist og al lambic. Almindelig pilsner er ikke med.
2. **Medaljer i stedet for kritikerpoint:** World Beer Cup, European Beer Star og Brussels Beer Challenge (2022 og frem). Intet fra Untappd, RateBeer eller BeerAdvocate.
3. **Mange butikker**, også bryggeriernes egne. Der er 64.
4. **Udseende:** samme opbygning som Vinish, egne farver (rav og mørk) og eget logo.
5. Druer er blevet til ølstile og humle, regioner til bryggerier, lande og egne, og drikkevindue til "drik den frisk" eller "kan gemmes". Priser sammenlignes pr. liter.
6. Synkode og "Smag sammen" er slået fra, til Fredrik har oprettet et Supabase-projekt.

## Næste skridt
- [ ] Fredrik: slå GitHub Pages til (Settings → Pages → Deploy from a branch → `main`, mappen `/ (root)`).
- [ ] Prisopdatering hver uge (`UGENTLIG.md`). Efter tre uger, fra 13/1 2027, virker "Virkelig gode tilbud" rigtigt.
- [ ] Eget domæne (Fredrik). Ret adressen i `scrape/pages.mjs` (`SITE`), `index.html`, `robots.txt`, `404.html`, `js/views/daily.js` og `js/lib/friend.js`, og læg en `CNAME`-fil i roden.
- [ ] Beer-me (ca. 236 øl) skriver hverken størrelse eller styrke på listen; produktsiderne kan læses.
- [ ] 69 øl mangler bryggeri, 230 land, 169 stil og 770 styrke. Udvid `tools/viden/bryggerier.txt`.
- [ ] Fragtprisen er kun kendt for nogle butikker (`fee`, `free_from`).

## Supabase (synkode og Smag sammen)
Kør `tools/sync.sql` og `tools/room_cleanup.sql` i Supabase → SQL Editor, og sæt adresse og den offentlige nøgle ind i `js/sync-config.js`.
Koden er overtaget fra Vinish og tilpasset øl, men **ikke testet på Ølish**, fordi den er slået fra. Lav en test som Vinishs `test_sync.mjs` og `test_room.mjs`, før den slås til.

## Erfaringer
- "Triple" om store dåser uden for Belgien og Holland er triple IPA, ikke tripel.
- "Blend No. 47)", "season 22|23" og "(Batch 7)" er ikke pakkestørrelser: kun størrelser i `PACKS` (tolk.mjs) tæller.
- Nemligs tilbud "2 stk. 85 kr." gælder pakker, så antallet ganges med pakkens størrelse.
- Mikkellers egen butik med åbne data sælger kun plakater.
- Stregkoder: næsten ingen ølbutikker viser dem. Scanneren er derfor slået fra (`js/features.js`).
- `.map(perLiter)` giver indekset med som pris. Skriv `.map(w => perLiter(w))`.
- Søgningen "to øl" består af fyldord; bryggerinavne af den slags findes, før fyldordene fjernes.

## Fremdrift (log – nyeste øverst)
- **23/12 2026** Første udgave: 64 butikker, 5.082 øl på lager, 548 bryggerier, 1.040 øl i flere butikker, 104 med medalje. Alle sider, tests, dokumentation og 486 sider til Google.
