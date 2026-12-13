# Wintersport

Actuele info over Mayrhofen voor ons reisgezelschap. Eén pagina die je op je telefoon opent en op je beginscherm zet, zodat hij werkt als een app.

## Wat erin zit

| Onderdeel | Bron | Hoe |
|---|---|---|
| Weer nu, dorp en Penken | [Open-Meteo](https://open-meteo.com) | Live data, gratis, geen account |
| Verwachting 7 dagen, verse sneeuw | Open-Meteo: ICON (DWD), ECMWF en Météo-France naast elkaar | Live data |
| Wie voorspelt het best? | Open-Meteo (oude verwachtingen) tegen de meetstations, plus eigen archief `data/snow-archive.json` | Elke ochtend bijgewerkt door een GitHub Action |
| Lawinegevaar en sneeuwtoestand | [Lawinenwarndienst Tirol](https://avalanche.report) | Live data uit het dagelijkse bulletin |
| Sneeuwhoogte en wind gemeten | Meetstations [Lawinenwarndienst Tirol](https://avalanche.report) | Live data (CC BY 4.0) |
| Liften en pistes open of dicht | [Intermaps](https://zillertal.intermaps.com/mayrhofen?show=lifts,slopes), reserve [liftradar.eu](https://liftradar.eu) | Zelfde bron als mayrhofen.at |
| Route op de berg | [OpenStreetMap](https://www.openstreetmap.org) (`data/ski-network.json`) | Netwerk opnieuw bouwen met de GitHub Action Skinetwerk |
| Webcams (9 stuks) | feratel | Eigen speler: `api/cam.js` haalt de actuele video op, per cam aan/uit te vinken |
| Verkeerscams B169 | Land Tirol | Live beelden |

De sneeuwhoogte in "Nu op de berg" komt uit het weermodel en is een schatting. De gemeten waarde staat bij "Sneeuwhoogte (gemeten)". De app werkt offline met de laatst opgehaalde gegevens (`sw.js`).

Wat de app allemaal kan staat in [FEATURES.md](FEATURES.md), wat er per versie veranderd is in [RELEASE_NOTES.md](RELEASE_NOTES.md) (ook in de app via "Wat is nieuw"). Werk beide bij elke release bij, zie [CLAUDE.md](CLAUDE.md).

## Instellen

Alles staat in `config.js`: de plekken voor het weer, de sneeuwmodellen, de lawineregio's, de webcams, de bestemmingen bij Naar de lift en de links.

## Lokaal bekijken

Geen build nodig. Start een simpele server in deze map, bijvoorbeeld:

```
python3 -m http.server 8000
```

en open http://localhost:8000.

## Online zetten

De app staat op [Vercel](https://wintersportmayrhofen.vercel.app): elke merge naar `main` gaat vanzelf live. De map `api/` draait daar als serverfunctie (nodig voor de webcams).

Op de telefoon: open de link, dan "Deel" → "Zet op beginscherm" (iPhone) of menu → "Toevoegen aan startscherm" (Android).
