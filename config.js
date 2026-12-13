// Instellingen voor de app. Pas hier plekken en sleutels aan.
window.WINTERSPORT_CONFIG = {
  // Punten waarvoor we het weer tonen. Hoogte in meters, zodat Open-Meteo corrigeert voor de berg.
  places: {
    valley: { name: "Mayrhofen dorp", lat: 47.1667, lon: 11.8650, elevation: 630 },
    mountain: { name: "Penken", lat: 47.1560, lon: 11.8240, elevation: 2000 },
  },

  // Naar de lift: vaste bestemmingen met de bus die erheen gaat (gratis met de Zillertaler Superskipass).
  // "to" is wat de kaartenapp opzoekt. Bron buslijnen: zillertal.at/en/planning/getting-there/ski-bus (seizoen 2026/27).
  routes: [
    { title: "Penkenbahn", sub: "Mayrhofen · skibus Mayrhofen-Hippach, halte Penkenbahn", to: "Penkenbahn Talstation, Mayrhofen" },
    { title: "Horbergbahn", sub: "Schwendau · skibus Mayrhofen-Hippach, halte Horbergbahn", to: "Horbergbahn Talstation, Schwendau" },
    { title: "Ahornbahn", sub: "Mayrhofen · skibus Mayrhofen-Hippach, halte Ahornbahn", to: "Ahornbahn Talstation, Mayrhofen" },
    { title: "Eggalm en Rastkogel", sub: "Lanersbach · Red Line Mayrhofen–Eggalm (lijn 4104)", to: "Eggalmbahn Talstation, Lanersbach" },
    { title: "Hintertuxer Gletscher", sub: "Hintertux · Green Line vanaf Mayrhofen (vanaf 18 december)", to: "Gletscherbus Talstation, Hintertux" },
    { title: "Zillertal Arena", sub: "Zell am Ziller · lijn 4094 of de Zillertalbahn", to: "Zillertal Arena Talstation Rosenalmbahn, Zell am Ziller" },
  ],
  routeLinks: [
    { title: "Dienstregelingen skibus Mayrhofen-Hippach", href: "https://www.mayrhofen.at/en/mountopolis/winter/skibus" },
    { title: "Reisplanner Zillertal (bus en trein)", href: "https://www.myzillertal.at/en/routing" },
  ],

  // Gemeten wind: windmeters van de Lawinenwarndienst Tirol (naam zoals in hun stationsbestand).
  windStations: [
    { name: "Penken", label: "Penken" },
    { name: "Rastkogel Windstation", label: "Rastkogel" },
  ],

  // Gemeten sneeuwhoogte: de dichtstbijzijnde meetstations binnen deze straal.
  snowStationRadiusKm: 25,
  snowStationCount: 4,

  // "Wie voorspelt het best?": welke sneeuwmodellen we vergelijken met welke meetstations.
  // Stations: automatische stations van de Lawinenwarndienst Tirol rond Mayrhofen, hoger dan 1800 m.
  // We nemen per dag het midden (mediaan) van hun sneeuwaangroei in 24 uur, tot 07:00 's ochtends.
  scoreModels: [
    { key: "IC", name: "ICON (DWD)", model: "icon_seamless" },
    { key: "EC", name: "ECMWF", model: "ecmwf_ifs" },
    { key: "MF", name: "Météo-France", model: "meteofrance_seamless" },
  ],
  scoreStations: ["Lämmerbichlalm", "Tuxerjoch Schneestation", "Brandberg Kolmhaus"],
  scoreDays: 14,

  // Lawineregio's rond Mayrhofen (Lawinenwarndienst Tirol).
  avalancheRegions: {
    "AT-07-16": "Tuxer Alpen Oost (Penken)",
    "AT-07-23-01": "Zillertaler Alpen Noordwest",
    "AT-07-23-02": "Zillertaler Alpen Noordoost (Ahorn)",
  },

  // Webcams (feratel), dezelfde als op mayrhofen-zillertal.nl/webcams.
  // Elke cam heeft een vinkje in de app; uitvinken verbergt hem en de keuze wordt onthouden.
  webcams: [
    { name: "Hippach, Paulerhof Schwendberg", feratelId: 5639 },
    { name: "Mayrhofen, Penkenbahn", feratelId: 5635 },
    { name: "Mayrhofen, Ahornbahn", feratelId: 5636 },
    { name: "Mayrhofen, Penken Park", feratelId: 5638 },
    { name: "Mayrhofen, FlyingCam", feratelId: 75635 },
    { name: "Hintertux, Gefrorene Wand", feratelId: 5552 },
    { name: "Hintertux, Sommerberg", feratelId: 5551 },
    { name: "Hintertux, Tuxer Ferner Haus", feratelId: 5553 },
    { name: "Hintertux, Rastkogel", feratelId: 5554 },
  ],

  // Tab Links: handige sites die de app zelf niet toont. Groep → lijst van links.
  // href mag ook tel:… zijn voor een telefoonnummer.
  links: [
    {
      group: "Skigebied",
      items: [
        { title: "Pistekaart Mayrhofen", sub: "Snowplaza, in het Nederlands", href: "https://www.snowplaza.nl/oostenrijk/ski-zillertal-3000/mayrhofen-finkenberg-lanersbach/pistekaart/" },
        { title: "Snow-forecast Mayrhofen", sub: "6-daagse sneeuwverwachting op 2500, 1565 en 630 m", href: "https://www.snow-forecast.com/resorts/Mayrhofen/6day/mid" },
        { title: "Skipas online kopen", sub: "Webshop Mayrhofner Bergbahnen", href: "https://eticket.mayrhofner-bergbahnen.com" },
        { title: "Hintertuxer Gletscher actueel", sub: "Weer en info van de gletsjer, uitwijk bij weinig sneeuw", href: "https://hintertuxergletscher.at/en/information/currently/weather" },
        { title: "Skiline: je hoogtemeters", sub: "Vul je skipasnummer in en zie hoeveel je hebt gereden", href: "https://www.skiline.cc/resort/mayrhofen" },
        { title: "Evenementen in Mayrhofen", sub: "Mountopolis-events en après-ski-feesten", href: "https://www.mayrhofen.at/en/pages/mountopolis-events" },
      ],
    },
    {
      group: "Vervoer en heenreis",
      items: [
        { title: "Skibus dienstregelingen", sub: "Alle skibuslijnen in het Zillertal (gratis met skipas)", href: "https://www.zillertal.at/en/planning/getting-there/ski-bus" },
        { title: "Vignet Oostenrijk", sub: "Officiële uitleg van de overheid, let op dure nepsites", href: "https://www.oesterreich.gv.at/themen/mobilitaet/kfz/10/Vignette-und-Maut/Vignette-fuer-Fahrzeuge-bis-3,5-t.html" },
        { title: "Files en wegwerkzaamheden", sub: "ÖAMTC verkeersinfo, live", href: "https://www.oeamtc.at/verkehrsservice/" },
      ],
    },
    {
      group: "Noodgevallen",
      items: [
        { title: "📞 140 Bergredding", sub: "Ongeluk op de berg of de piste", href: "tel:140" },
        { title: "📞 144 Ambulance", sub: "Medische hulp in het dal", href: "tel:144" },
        { title: "📞 112 Europees noodnummer", sub: "Werkt in heel Europa, ook met een buitenlands nummer", href: "tel:112" },
        { title: "Alle noodnummers Oostenrijk", sub: "Overzicht van de Oostenrijkse overheid", href: "https://www.oesterreich.gv.at/themen/notfaelle_unfaelle_und_kriminalitaet/notrufnummern.html" },
      ],
    },
    {
      group: "🎮 Games",
      // ios = App Store, android = Google Play (de app kiest zelf de juiste winkel); href = speelt in de browser.
      items: [
        { title: "Grand Mountain Adventure 2", sub: "Zelf een skigebied verkennen, pistes, sprongen en wedstrijden", ios: "https://apps.apple.com/app/id6475040075", android: "https://play.google.com/store/search?q=Grand+Mountain+Adventure+2&c=apps" },
        { title: "Alto's Odyssey", sub: "Snowboarden door woestijn en bergen, rustig en mooi", ios: "https://apps.apple.com/app/id1182456409", android: "https://play.google.com/store/search?q=Alto's+Odyssey&c=apps" },
        { title: "Alto's Adventure", sub: "De klassieker: eindeloos snowboarden de berg af", ios: "https://apps.apple.com/app/id950812012", android: "https://play.google.com/store/search?q=Alto's+Adventure&c=apps" },
        { title: "Ski Safari 2", sub: "Voor de lawine uit skiën, met yeti's en pinguïns", ios: "https://apps.apple.com/app/id952555810", android: "https://play.google.com/store/search?q=Ski+Safari+2&c=apps" },
        { title: "GeoPeaks", sub: "Echte skibergen in 3D met pistes en liften, gratis in de browser", href: "https://play.geopeaks.com/?lang=en" },
        { title: "Summit Locator", sub: "Trailforks, elke dag nieuw: zoek een bergtop op de kaart", href: "https://www.trailforks.com/games/summitlocator/" },
        { title: "Trail Locator", sub: "Trailforks, elke dag nieuw: raad waar een trailfoto is gemaakt", href: "https://www.trailforks.com/games/traillocator/" },
        { title: "Guess the Trail", sub: "Trailforks, elke dag nieuw: welke trail hoort bij dit kaartje?", href: "https://www.trailforks.com/games/trailguesser/" },
        { title: "Heads Up!", sub: "Raadspel met de telefoon op je voorhoofd, ideaal in de hut", ios: "https://apps.apple.com/app/id623592465", android: "https://play.google.com/store/search?q=Heads+Up&c=apps" },
      ],
    },
    {
      group: "Bronnen",
      items: [
        { title: "Open-Meteo", sub: "Weer nu, verwachting, wind, sneeuw in het dal en de ECMWF-verwachting", href: "https://open-meteo.com" },
        { title: "Lawinenwarndienst Tirol", sub: "Lawinebulletin en gemeten sneeuwhoogte van de meetstations (CC BY 4.0)", href: "https://avalanche.report" },
        { title: "Intermaps (pistekaart Mayrhofen)", sub: "Liften en pistes open of dicht, dezelfde bron als mayrhofen.at", href: "https://zillertal.intermaps.com/mayrhofen?show=lifts,slopes" },
        { title: "OpenStreetMap", sub: "Liften, pistes en hutten voor de route op de berg (© OpenStreetMap-bijdragers, ODbL)", href: "https://www.openstreetmap.org/#map=13/47.18/11.80" },
        { title: "liftradar.eu", sub: "Reserve voor liften en pistes, als Intermaps niet bereikbaar is", href: "https://liftradar.eu" },
        { title: "Liftstatus mayrhofen.at", sub: "Officiële liftstatus van Mayrhofen", href: "https://www.mayrhofen.at/en/service/lifts/" },
        { title: "bergfex Mayrhofen", sub: "Sneeuwhoogte en pisteberichten", href: "https://www.bergfex.com/mayrhofen/" },
        { title: "feratel", sub: "De 9 webcams", href: "https://www.feratel.com" },
        { title: "Meer livecams", sub: "mayrhofen.at, panorama's van Penken en Ahorn", href: "https://www.mayrhofen.at/en/pages/livecams" },
        { title: "Verkeerscams B169 Zillertalstraße", sub: "Land Tirol, van Strass tot Mayrhofen", href: "https://www.tirol.gv.at/verkehr/strassenbau-und-strassenerhaltung/webcams/webcams-bezirk-schwaz/b-169-zillertalstrasse/" },
        { title: "Alle verkeerscams Tirol", sub: "Ook de A12 Inntal en de grens bij Kufstein", href: "https://www.tirol.gv.at/verkehr/strassenbau-und-strassenerhaltung/webcams/" },
      ],
    },
    {
      group: "Over deze app",
      items: [
        { title: "📝 Release notes", sub: "Wat er per versie nieuw is in de app", action: "whatsnew" },
      ],
    },
  ],
};
