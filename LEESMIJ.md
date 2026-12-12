# Promptbibliotheek

Pak het archief uit. Open index.html om de meegeleverde versie lokaal te bekijken. Voor pdf en de actuele Markdownbestanden gebruik je de website via HTTPS. De lokale weergave gebruikt de momentopname in lokaal.js. Op GitHub Pages leest de website de bestanden in prompts rechtstreeks.

## Publiceren

Plaats de inhoud van dit pakket in de hoofdmap van de bestaande repository Prompts. Behoud CNAME, Archief en Voorbeelden. De bestaande workflow voor de index kan blijven staan. Als _CursusTemplate.md nog aanwezig is, vervangt ToetsplanKwaliteitControleren.md dit bestand in de collectie. Laat vendor naast index.html staan. Controleer na publicatie of de pagina twee kopieerknoppen toont.

## Gebruik

Beide kopieerknoppen nemen de bewerkte prompt, eventuele eigen tekst en ingelezen bijlagen mee. De tweede voegt de voorbeeldinvoer toe. Kopiëren vereist geen sleutel. Als automatisch kopiëren mislukt, verschijnt de geselecteerde tekst.

De twee uitvoerknoppen sturen dezelfde combinaties naar Google Gemini. Gebruik alleen een eigen sleutel en controleer de inhoud voor verzending. Deze versie gebruikt de sleutel in het geheugen van de geopende pagina. De oude versie kon een sleutel opslaan in de browser. Wis zo nodig de oude sitegegevens. Neem nooit een gedeelde sleutel op in de website. Voor instellingsbreed gebruik verdient een afgeschermde server de voorkeur.

## Controle

Getest in Chromium met 68 prompts, met en zonder voorbeeld, met geweigerde klembordtoegang, lokale weergave, tekst, Word en PDF. De API is gesimuleerd. Directe uitvoering vereist een geldige sleutel, beschikbaar model en tegoed.
