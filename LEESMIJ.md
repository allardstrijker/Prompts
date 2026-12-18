# Promptbibliotheek

Pak het archief uit. Open index.html om de meegeleverde versie lokaal te bekijken. Voor pdf en de actuele Markdownbestanden gebruik je de website via HTTPS. De lokale weergave gebruikt de momentopname in lokaal.js. Op GitHub Pages leest de website de bestanden in prompts rechtstreeks.

## Publiceren

Plaats de inhoud van dit pakket in de hoofdmap van de bestaande repository Prompts. Behoud CNAME, Archief en Voorbeelden. De bestaande workflow voor de index kan blijven staan. Als _CursusTemplate.md nog aanwezig is, vervangt ToetsplanKwaliteitControleren.md dit bestand in de collectie. Laat vendor naast index.html staan. Controleer na publicatie of de pagina twee kopieerknoppen toont.

## Gebruik

Beide kopieerknoppen nemen de bewerkte prompt, eventuele eigen tekst en ingelezen bijlagen mee. De tweede voegt de voorbeeldinvoer toe. Kopiëren vereist geen sleutel. Als automatisch kopiëren mislukt, verschijnt de geselecteerde tekst.

De twee uitvoerknoppen sturen dezelfde combinaties naar Google Gemini. Gebruik alleen een eigen sleutel en controleer de inhoud voor verzending. Deze versie gebruikt de sleutel in het geheugen van de geopende pagina. De oude versie kon een sleutel opslaan in de browser. Wis zo nodig de oude sitegegevens. Neem nooit een gedeelde sleutel op in de website. Voor instellingsbreed gebruik verdient een afgeschermde server de voorkeur.

## Controle

Getest in Chromium met 68 prompts, met en zonder voorbeeld, met geweigerde klembordtoegang, lokale weergave, tekst, Word en PDF. De API is gesimuleerd. Directe uitvoering vereist een geldige sleutel, beschikbaar model en tegoed.

## Markdown opslaan

Kies bij een antwoord voor Antwoord opslaan als .md. Alleen de tekst van dat antwoord wordt opgeslagen. Als de browser geen bestandskiezer biedt, wordt een download gestart.

Kies Nieuwe prompt. Vul minimaal titel, korte omschrijving en taak in. Optionele velden blijven weg uit de instructie als ze leeg zijn. Kies voor een eigen prompt het pictogram naast de titel om het sjabloon opnieuw te openen. Bewaar het bestand voor eigen gebruik. De vermelding in het menu hoort bij deze browser en dit webadres. Na het wissen van sitegegevens kan die verdwijnen.

Voor publicatie in de bestaande repository plaats je het bestand in prompts en verwerk je het in Git. De bestaande workflow bouwt de online index opnieuw na een push. Het lokale bestand lokaal.js is een momentopname.

## Voorbeelden beheren
Selecteer één voorbeeld. Bij kopiëren en uitvoeren met voorbeeld gaat alleen die tekst mee. Kies Voorbeelden bewerken om per situatie een titel en invoer toe te voegen. De knop Opslaan als .md maakt een bestand met alle voorbeelden. Bij een bestaande collectietekst blijft de originele instructie behouden. Kies Uit bestand herstellen om lokale aanpassingen aan de voorbeelden te wissen. Eigen prompts bewerk je via het formulier.
## Opslag en controle
Voorbeelden blijven in deze browser totdat je ze wist. Gebruik fictieve of geanonimiseerde gegevens. Publiceer alleen geschikte voorbeelden. Voor gedeeld gebruik vervang je het betreffende bestand in prompts via Git. Het veld voorbeelden is een lijst van titel en tekst. Het oude veld voorbeeld blijft leesbaar. Behoud de inspringing van de gegenereerde bestanden. ControleVoorbeelden.html bevat de vergelijking bij oplevering.

## Prompt delen
Kies Delen bij de titel en gebruik Kopieer link. De URL opent dezelfde prompt op de gepubliceerde website. De link wijst alleen naar de prompt. Een eigen prompt die uitsluitend in je browser staat, moet eerst als Markdownbestand aan de websitecollectie worden toegevoegd voordat anderen die kunnen openen.

## Verder werken met een andere prompt
Kies Verder met dit antwoord onder het gewenste antwoord. Selecteer een prompt en voeg eventueel een opdracht toe. Open als nieuwe stap zet het geselecteerde antwoord klaar bij de aanvullende invoer. Controleer die invoer en start de prompt wanneer je klaar bent. Gebruik in dit gesprek stuurt de geselecteerde prompt met de lopende gesprekscontext naar Gemini. Gebruik Andere prompt in gesprek om vanuit het gesprek een prompt te kiezen zonder een specifiek antwoord te selecteren.

## Suggesties beheren
Kies Suggesties bewerken bij Suggesties voor je workflow. Zoek op promptnaam en vink per prompt Ervoor of Erna aan. Bewaar in browser houdt je keuzes op dit apparaat bij. Opslaan als .md maakt een bestand met alle voorbeelden en suggesties. Voeg dat bestand toe aan de map prompts in je repository om de suggesties voor anderen zichtbaar te maken. De suggesties worden ook getoond bij het kiezen van een volgende stap.


## Terminologie en invoer

De bibliotheek gebruikt Onderwerp, Subonderwerp, Opleidingsdoel, Cursusdoel, Lesdoel en KVA (kennis, vaardigheden en attitude). Beoordelingscriteria zijn kwaliteitsmaatstaven, geen doelen. De invoervelden, vereiste informatie en voorbeeldlabels worden per prompt gelijk gehouden. Vraag ontbrekende informatie eerst na. Is een ontwerpgegeven niet beschikbaar, stel een concreet voorstel op, markeer het als nog niet bevestigd en vraag om akkoord. Presenteer ontbrekende officiële gegevens nooit als feiten. De bestandsnamen en deelbare links zijn behouden vanwege compatibiliteit. De lokale momentopname en index zijn bijgewerkt.
