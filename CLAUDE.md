# Werkafspraken

- Statische app (HTML/CSS/JS), geen build. Merge naar `main` gaat automatisch live op Vercel.
- Teksten in de app en in de docs zijn Nederlands, in gewone taal voor het reisgezelschap.

## Werkwijze met Derk

- **Overal dezelfde vormgeving.** Soortgelijke lijsten, tabellen en onderdelen (bijvoorbeeld webcams en verkeerscams, sneeuwkaders, linklijsten) zien er overal in de app hetzelfde uit. Pas je er één aan, pas dan de tegenhangers mee aan. Leg gedeelde maten vast in CSS-variabelen of gedeelde classes in `style.css` (such as `--cam-gap`, `--radius-card`, `--radius-inner`, `--radius-media`, `--pad-card`, `--pad-inner`, `--fs-small`, `--glass-inner`, `--font-round`), zodat ze vanzelf gelijk blijven. Derk wil dit niet zelf hoeven bewaken.
- **Ontwerp: iOS-widgets zoals de Fitness-app** (Derk koos dit in v4.2, na eerst de Weer-app in v4.0; reden: beter leesbaar). Blijf zo dicht mogelijk bij Apple: systeemlettertype, lichtgrijze achtergrond, witte ronde vakken (`--card`, `--radius-card`), gekleurde kop per onderwerp (`--head` met Apple-systeemkleuren `--c-*`), grote cijfers in `--font-round`. Licht en donker via `prefers-color-scheme`. De bewegende lucht staat uit.
- **Eerst keuzes, dan bouwen.** Leg Derk bij elke vraag eerst 2 tot 4 opties voor, met één aanbevolen, en bouw pas na zijn keuze. Daarna zelf bouwen, mergen en releasen; Derk merget niet zelf.

## Bij elke release (elke PR die naar main gaat)

1. **RELEASE_NOTES.md**: voeg bovenaan een nieuwe `## Versie X.Y · <datum>` toe met alleen wat er veranderd is (de delta), als korte bullets. Kleine aanpassing = Y+1, grote nieuwe functies = X+1. De app leest dit bestand voor "Wat is nieuw", dus houd dit formaat aan (`## ` koppen, `- ` bullets, `**vet**`).
2. **FEATURES.md**: werk de lijst bij zodat hij beschrijft wat de app nu kan, en zet het versienummer bovenaan goed.
3. **sw.js**: verhoog `CACHE` (bijvoorbeeld `wintersport-v4` → `v5`) zodat telefoons de nieuwe versie ophalen.
