# Ugentlig prisopdatering

Kør fra repoets rod. Chrome-vinduet skal være åbent, mens der hentes.

1. `git pull`
2. `node tools/hent.mjs`, og derefter `node tools/hent_egen.mjs` (samme Chrome-profil, så ikke på samme tid).
3. `node scrape/tolk.mjs` – se efter butikker, der pludselig har langt færre varer. Hent dem igen: `node tools/hent.mjs <id>`.
4. `node scrape/assemble.mjs` – læs loggen: antal øl, i flere butikker, tilbud, uden bryggeri og land.
5. `bash tools/check_js.sh`, `node tools/scan_pages.mjs` og de fire `node tools/test_*.mjs`.
6. Se de største tilbud igennem på siden: er prisen rigtig hos butikken? Forkerte varer rettes i `data/pins/<butik>.json`.
7. Log i `PLAN.md`, commit `data raw stil humle land oel sitemap.xml`, og push til `main`.

De første tre uger (fra 23/12 2026) hedder tilbudslisten "Største prisfald", fordi der ikke er historik nok til en normalpris.
