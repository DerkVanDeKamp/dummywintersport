# Wat de app kan

Alles wat de app "Hippach vandaag" (voor skigebied Mayrhofen) nu doet, per tabblad. Deze lijst wordt bij elke release bijgewerkt. Wat er per release veranderd is, staat in [RELEASE_NOTES.md](RELEASE_NOTES.md).

Live: https://wintersportmayrhofen.vercel.app · Huidige versie: **6.5** (13 december 2026)

## Vandaag ☀️

- **Vandaag in één oogopslag**: tegels met het weer op de Penken nu, verse sneeuw vandaag, hoeveel liften open zijn, windvlagen en het lawinegevaar.
- **Playlist van de dag**: knop met het Spotify-logo die een playlist zoekt die past bij het weer en het tijdstip (bijvoorbeeld "Powderdag" of "Après-ski"). Op de telefoon opent hij direct de Spotify-app, anders de website.
- **Nu op de berg**: Mayrhofen dorp (630 m) links en Penken (2000 m) rechts, met temperatuur, gevoelstemperatuur, wind, vriesgrens, sneeuwdek (schatting van het weermodel) en hoe laat de zon opkomt en ondergaat. De regels staan netjes naast elkaar.
- **Wind op de Penken**: drie tegels naast elkaar: verwachte wind van het weermodel (2000 m) en de gemeten wind op de Penken (1785 m) en de Rastkogel (2538 m) van de Lawinenwarndienst Tirol, met vlagen, richting en meettijd. De kleur geeft aan hoe hard het waait.
- **Onderweg**: waarschuwing als er de komende 3 dagen sneeuw in het dal valt (neem kettingen mee), plus live beelden van de verkeerscams op de B169 Zillertalstraße.

## Sneeuw ❄️

- **Verversknop op elk vak**: Komende dagen, Wie voorspelt het best?, Sneeuwtoestand, Sneeuwhoogte en Lawinegevaar hebben rechtsboven dezelfde ↻-knop als de liften. Bovenin elk vak staat hoe laat de gegevens zijn opgehaald.

- **Komende dagen**: 7 dagen verwachting voor de Penken, met per dag het weer, min/max temperatuur, zonuren en een **skidag-cijfer** van 1 tot 10 (hoger bij zon en verse sneeuw, lager bij harde wind, strenge kou of dooi). Met een verversknop rechtsboven (zelfde als bij de liften) en de tijd waarop de verwachting is opgehaald.
- **Drie sneeuwverwachtingen naast elkaar**: ICON (Duits weerinstituut), ECMWF (Europees weermodel) en Météo-France (AROME, ongeveer 4 dagen vooruit). De kaders staan wat ruimer uit elkaar. Het kader kleurt van groen (modellen zijn het eens) naar rood (10 cm of meer verschil tussen hoogste en laagste, dus onzeker). Het model dat de afgelopen dagen het best voorspelde staat bovenaan, dikgedrukt.
- **Grafiek opgeteld**: lijngrafiek met per model (vaste kleur) hoeveel verse sneeuw er vanaf vandaag in totaal valt. Elk punt staat onder het kader van die dag en schuift mee; tik op een dag voor de cijfers.
- **Wie voorspelt het best?** (ingeklapt, met eronder welk model nu het best voorspelt en hoeveel dagen historie er is, uit de vergelijking en uit het eigen archief; tik om te openen): de drie sneeuwmodellen op volgorde van hoe goed ze de afgelopen 14 dagen voorspelden. Per model: gemiddeld aantal cm ernaast op sneeuwdagen, hoe vaak "sneeuw ja/nee" klopte en het totaal voorspeld tegenover gemeten. Met een tabel per dag (kolommen even breed, getallen in cm recht onder elkaar). Gemeten = het midden van drie meetstations boven 1800 m (Lawinenwarndienst Tirol); verwacht = de verwachting van een dag eerder (archief van Open-Meteo).
- **Sneeuwtoestand**: de dagelijkse beschrijving van het sneeuwdek uit het lawinebulletin (Engels), ingekort met "Lees meer".
- **Sneeuwhoogte gemeten**: echte metingen van de dichtstbijzijnde meetstations van de Lawinenwarndienst Tirol.
- **Lawinegevaar**: het niveau per hoogte en de lawineproblemen voor de regio's rond Mayrhofen (Penken, Ahorn en Zillertaler Alpen), uit het dagelijkse bulletin.

## Pistes & route 🚡

- **Liften open of dicht**: per lift groen (open) of rood (dicht), gegroepeerd per gebied en op logische volgorde.
- **Pistes open of dicht**: idem voor de pistes.
- **Pistekaart**: de officiële interactieve kaart van Mayrhofen (Intermaps) met open en dichte liften en pistes. Eerst tikken om de kaart te gebruiken, zodat je gewoon langs kunt scrollen. Ook te openen op volledig scherm.
- **Route** (onderaan de tab, één blok met twee delen):
  - **Route op de berg**: van A naar B met liften en pistes. Van: je locatie (GPS), bovenaan of onderaan een lift, of een hut. Naar: een lift, een hut of terug naar het dal (met de dallift omlaag). Kies de zwaarste kleur: alleen blauw, tot rood of alles. Je krijgt de snelste route als stappenlijst (lift omhoog, piste met kleur en lengte) en de totale tijd. Alleen liften en pistes die nu open zijn tellen mee (live uit Intermaps). Lukt het niet, dan staat erbij waarom. Laatste keuze wordt onthouden. Het netwerk komt uit OpenStreetMap (`data/ski-network.json`, opnieuw op te halen met de GitHub-actie "Skinetwerk").
  - **Naar de lift**: vaste bestemmingen (Penkenbahn, Horbergbahn, Ahornbahn, Eggalm en Rastkogel, Hintertuxer Gletscher, Zillertal Arena) met de skibus of trein die erheen gaat. Tik voor de route in je kaartenapp (Apple Kaarten op iPhone, anders Google Maps), plus links naar de skibus-dienstregelingen en de reisplanner van het Zillertal.
- **Bron**: Intermaps, dezelfde pistekaart als mayrhofen.at, elke ochtend vers. Liftradar is reserve. Is er nog geen stand van vandaag, dan staat er een duidelijke waarschuwing.
- **Verversknop** rechtsboven op beide vakken haalt de status meteen vers opnieuw op (lijsten worden leeggemaakt en lichten op als ze klaar zijn); achter de stand staat hoe laat hij is opgehaald.

## Webcams 📷

- **9 webcams**: Mayrhofen (Penkenbahn, Ahornbahn, Penken Park, FlyingCam, Paulerhof Schwendberg) en Hintertux (Gefrorene Wand, Sommerberg, Tuxer Ferner Haus, Rastkogel).
- **Vinkjes** (blauw, in iOS-stijl): zet cams die je niet wilt zien uit. Je keuze wordt onthouden op je telefoon.
- **Eigen speler**: de cams spelen in de app zelf, zonder geluid. Een cam start vanzelf zodra hij helemaal in beeld is (niet half achter de rand of de tabbalk); cams uit beeld pauzeren (weinig data). Tik om te pauzeren; "open groot" opent de speler van feratel.

## Links 🔗

- **Skigebied**: pistekaart (Nederlands), snow-forecast, skipas online kopen, Hintertuxer Gletscher, Skiline voor je hoogtemeters en de evenementenkalender.
- **Vervoer en heenreis**: skibus-dienstregelingen, officiële info over het vignet en live files van de ÖAMTC.
- **Noodgevallen**: tik om direct 140 (bergredding), 144 (ambulance) of 112 te bellen, plus alle Oostenrijkse noodnummers.
- **Games**: skispellen voor onderweg (Grand Mountain Adventure 2, Alto's Odyssey, Alto's Adventure, Ski Safari 2) en Heads Up! voor in de hut. Opent de App Store of Google Play, afhankelijk van je telefoon. Plus browserspelletjes zonder app: GeoPeaks (echte skibergen in 3D) en de dagelijkse Trailforks-spelletjes Summit Locator, Trail Locator en Guess the Trail.
- **Bronnen**: alle bronnen van de app op één plek: Open-Meteo, Lawinenwarndienst Tirol, Intermaps, OpenStreetMap, liftradar, mayrhofen.at, bergfex, feratel en de verkeerscams van Land Tirol.
- **Over deze app**: knop naar de release notes (wat is nieuw per versie).

## Overal

- **Werkt als een app**: zet de link op je beginscherm, dan opent hij zonder browserbalken.
- **Tabs onderin**: Vandaag, Sneeuw, Pistes & route, Webcams en Links. Elk tabblad heeft een eigen link (bijvoorbeeld `#sneeuw`) die je kunt delen.
- **Uiterlijk zoals de iPhone Fitness-app**: lichtgrijze achtergrond met witte ronde widgetvakken, een gekleurde kop per onderwerp en grote ronde cijfers. Bij een donkere telefoon wordt de app zwart met donkergrijze vakken. Alle vakken, tegels en cams hebben dezelfde hoeken, ruimte en lettergroottes.
- **Altijd actueel**: ververst elke 15 minuten en meteen als je de app weer opent.
- **Werkt offline**: zonder bereik (gondel, hut) zie je de laatst opgehaalde gegevens, met een melding dat je offline bent.
- **Wat is nieuw**: link onderaan de app en in de tab Links met de release notes. Een stip laat zien dat er iets nieuws is sinds je laatste bezoek.
- **Sneeuwarchief**: elke ochtend om 07:45 bewaart de app automatisch de gemeten sneeuw en wat elk model verwacht voor de komende 7 dagen (`data/snow-archive.json`), met reserve-runs om 10:20 en 14:20 als de ochtendrun mislukt. Basis voor een eerlijkere vergelijking over meerdere dagen vooruit.
