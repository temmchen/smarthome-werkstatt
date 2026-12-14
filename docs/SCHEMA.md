# Datenformat der Werkstatt

Alle Inhalte liegen als JSON unter `daten/`. Die Oberfläche liest `daten/index.json` und daraus die einzelnen Dateien.
Koordinaten in Plänen sind Einheiten im Raster des Plans (Vorgabe 1000 × 600), kein Pixelmaß.

## Text

Ein Text `T` ist entweder eine Zeichenkette, die in beiden Sprachen gleich bleibt (`"KNX"`, `"4–20 mA"`), oder ein
Objekt `{ "de": "…", "fr": "…" }`. Beide Sprachen sind Pflicht (`werkzeug/pruefen.mjs --fr` meldet fehlende).
Kein HTML, kein Markdown. Formelzeichen wie im Skript: w, x, y, z, e. Dezimalkomma. Einheit mit Leerzeichen (`21 °C`).

## Kompetenzfelder (`feld`)

`sensorik`, `aktorik`, `gewerke`, `regelung`, `signale`, `osi`, `netz`, `medien`, `bus`, `energie`, `sicherheit`

## Szenario (`daten/szenarien/<id>.json`)

```json
{
  "id": "h1-einfamilienhaus",
  "welt": "home",
  "nr": 1,
  "titel": { "de": "Einfamilienhaus, Neubau mit KNX" },
  "kurz": { "de": "Ein Satz für die Kachel." },
  "lage": { "de": "Ausgangslage in 3 bis 5 Sätzen: Gebäude, Bauherr, Wunsch, Randbedingungen." },
  "eckdaten": [ { "k": { "de": "Wohnfläche" }, "v": "165 m²" } ],
  "stationen": [ ]
}
```

`welt`: `home`, `building` oder `regelung`. `id` = Dateiname ohne `.json`; die Szenarien der Welt Regelungstechnik heißen
`r1-…` bis `r6-…` (`r1-raumtemperatur`, `r2-heizkreis-speicher`, `r3-lueftung`, `r4-co2-licht`, `r5-schwimmbad`,
`r6-regler-einstellen`). Wahlweise `bild` (siehe „Bilder“): ein Verlauf für die Kachel, ohne Zahlen und Legende gezeichnet.

## Station (gemeinsam)

`id` (im Szenario eindeutig, kurz, z. B. `s3`), `art`, `feld`, `titel` (T), `auftrag` (T, ein bis zwei Sätze, sagt
genau, was zu tun ist), wahlweise `hinweis` (T, erscheint erst nach dem Prüfen als Merksatz).

### `art: "zuordnen"` – Karten in Felder ziehen

```json
{ "id": "s1", "art": "zuordnen", "feld": "sensorik", "titel": {"de":"…"}, "auftrag": {"de":"…"},
  "layout": "spalten",
  "ziele": [ { "id": "sensor", "t": {"de":"Sensor"} }, { "id": "aktor", "t": {"de":"Aktor"} } ],
  "karten": [
    { "id": "k1", "t": {"de":"Präsenzmelder im Flur"}, "ziel": "sensor", "warum": {"de":"Er erfasst Bewegung und meldet sie an den Bus."} },
    { "id": "k2", "t": {"de":"Türklingel-Schild aus Messing"}, "ziel": null, "warum": {"de":"Kein Teil der Automation."} }
  ] }
```

- `ziel`: Ziel-`id`, eine Liste zulässiger Ziele oder `null` (Ablenker, bleibt im Vorrat liegen und ist dort richtig).
- `warum`: ein Satz Begründung, erscheint in der Auflösung. Pflicht.
- `layout`: `spalten` (Vorgabe) oder `stapel` (Ziele untereinander – für die OSI-Schichten, Schicht 7 zuerst, und
  für die Ebenen Management/Automation/Feld).
- 8 bis 14 Karten, 2 bis 7 Ziele, höchstens 2 Ablenker.

### `art: "plan"` – Karten auf Plätze in einem Plan legen

```json
{ "id": "s2", "art": "plan", "feld": "aktorik", "titel": {"de":"…"}, "auftrag": {"de":"…"},
  "plan": {
    "b": 1000, "h": 600,
    "raeume": [ { "x": 20, "y": 20, "w": 460, "h": 280, "t": {"de":"Wohnen"}, "art": "raum" } ],
    "linien": [ { "p": [[60,560],[940,560]], "art": "bus", "t": "KNX TP" } ],
    "texte": [ { "x": 500, "y": 590, "t": {"de":"Erdgeschoss"} } ],
    "plaetze": [ { "id": "p1", "x": 120, "y": 90, "t": {"de":"an der Decke"} } ]
  },
  "karten": [ { "id": "k1", "t": {"de":"Präsenzmelder"}, "platz": "p1", "warum": {"de":"…"} } ] }
```

- `raeume[].art`: `raum`, `aussen`, `technik`, `wasser` (Becken), `geraet` (Kasten für ein Gerät oder einen Verteiler).
- `linien[].art`: `bus` (Feldbus), `lan` (Kupfer-Datenleitung), `lwl` (Glasfaser), `funk`, `rohr` (Heizung, Wasser, Luft),
  `strom` (Energie), `signal` (Wirkungslinie mit Pfeil am Ende). `t` beschriftet die Linie in der Legende nicht, sondern
  an ihrem ersten Punkt.
- Ein Platz ist 160 × 56 Einheiten groß, `x`/`y` ist seine Mitte. Plätze dürfen sich nicht überlappen
  (Mittenabstand waagrecht ≥ 170 oder senkrecht ≥ 62) und müssen ganz im Plan liegen. `t` ist eine kurze Ortsangabe
  unter dem Platz (höchstens 22 Zeichen) – sie darf die Lösung nicht verraten.
- Kartentext höchstens 26 Zeichen. `platz`: Platz-`id`, Liste gleichwertiger Plätze oder `null` (Ablenker).
- Jeder Platz nimmt genau eine Karte. 6 bis 12 Plätze. Auch Netz- und Bus-Topologien sind Pläne:
  Geräte als `raeume` mit `art: "geraet"` zeichnen oder gleich als Plätze abfragen, Leitungen als `linien`.

### Vorlage Regelkreis

```json
{ "id": "s5", "art": "plan", "feld": "regelung", "titel": {"de":"Regelkreis Raumtemperatur"}, "auftrag": {"de":"…"},
  "plan": { "vorlage": "regelkreis" },
  "karten": [ { "id": "k1", "t": {"de":"Sollwert 21 °C"}, "platz": "w", "warum": {"de":"…"} } ] }
```

Feste Plätze: `w` (Führungsgröße), `e` (Regeldifferenz), `regler` (Regeleinrichtung), `y` (Stellgröße), `stellglied`,
`strecke` (Regelstrecke), `z` (Störgröße), `x` (Regelgröße), `messglied`. Für jeden Platz genau eine Karte mit dem
konkreten Gegenstand des Szenarios (z. B. `strecke` = „Schwimmbecken 25 m“), dazu 1 bis 2 Ablenker.

### `art: "reihenfolge"` – Glieder in die richtige Reihenfolge bringen

```json
{ "id": "s6", "art": "reihenfolge", "feld": "netz", "titel": {"de":"Der Datenweg ins Haus"}, "auftrag": {"de":"…"},
  "glieder": [ { "id": "g1", "t": {"de":"Glasfaser der Straße"} }, { "id": "g2", "t": "ONT" } ],
  "warum": {"de":"Ein bis zwei Sätze zur richtigen Kette."} }
```

`glieder` stehen in der richtigen Reihenfolge, 4 bis 8 Stück, Text höchstens 26 Zeichen.

### `art: "mc"` – Auswahlfragen

```json
{ "id": "s8", "art": "mc", "feld": "signale", "titel": {"de":"…"}, "auftrag": {"de":"…"},
  "fragen": [
    { "id": "f1", "daten": {"de":"Fühler 0…50 °C, Ausgang 4–20 mA, gemessen 12 mA"},
      "f": {"de":"Welche Temperatur liegt an?"},
      "a": [ "25 °C", "30 °C", "20 °C", "12 °C" ], "r": 0,
      "e": {"de":"(12 mA − 4 mA) / 16 mA = 0,5; 0,5 · 50 °C = 25 °C."} } ] }
```

- `r`: Index der richtigen Antwort (ab 0) oder Liste von Indizes (Mehrfachauswahl; dann sagt die Frage „Mehrere
  Antworten sind richtig.“). Die Oberfläche mischt die Antworten.
- 4 Antworten, alle plausibel, typische Fehler als falsche Antworten (z. B. den Nullpunkt 4 mA vergessen).
- `e`: Rechenweg oder Begründung. Pflicht. Rechnungen zweimal nachrechnen.
- 4 bis 7 Fragen je Station.

## Bilder (`bild`): Verläufe und Kennlinien

Ein `bild` zeichnet `js/kern/kurve.js` als SVG; gerechnet wird mit `berechneKurve` (läuft auch in Node, damit jeder Wert
vor dem Schreiben nachgerechnet werden kann). Erlaubt am Szenario (Kachelbild), an der Station (über dem Auftrag),
an `ziele[]` einer Zuordnung (Verlauf A, B, C …) und an `fragen[]` einer Auswahlstation.

```json
{ "art": "regelkreis",
  "regler": { "typ": "PI", "kp": 9, "tn": 40, "min": 0, "max": 100, "y0": 12.5 },
  "strecke": { "typ": "pt1", "ks": 0.4, "t1": 60, "tt": 10, "basis": 15, "x0": 20 },
  "w0": 20, "w": 25, "tw": 10, "dauer": 300, "stoer": { "t": 120, "wert": -25, "bis": 200 },
  "zeige": ["w", "x", "y"], "rechts": ["y"], "y2min": 0, "y2max": 100, "y2achse": {"de":"rechte Achse","fr":"axe de droite"},
  "ymin": 18, "ymax": 28, "xachse": {"de":"t in s","fr":"t en s"}, "yachse": {"de":"ϑ in °C","fr":"ϑ en °C"} }
```

- `art`: `regelkreis` (geschlossener Kreis, Führungssprung bei `tw` und wahlweise Störung), `sprungantwort` (ein Glied
  `glied` am Sprung der Höhe `hoehe` bei `t0`; die Strecke `i` heißt wie der I-Regler und
  braucht deshalb `"alsStrecke": true`) oder `kennlinie` (`punkte`, wahlweise `punkte2`, je mindestens zwei Paare `[x, y]`,
  Namen `name1`/`name2`).
- Pflicht: `regelkreis` braucht `regler.typ` (`P`, `I`, `PI`, `PD`, `PID`, `ZWEIPUNKT`, `DREIPUNKT`) und `strecke`
  (`typ`: `p`, `pt1`, `pt2`, `i`, `itt`, `tt`; `ks`, `t1`, `t2`, `tt` Totzeit); `sprungantwort` braucht `glied`.
- Regler: `kp`, `tn`, `tv`, `min`, `max`, `y0`; Zweipunkt mit `hyst`; Dreipunkt mit `hyst`, `tot` und wahlweise
  `laufzeit` (Schrittregler: Stellmotor fährt in `laufzeit` von min nach max); `windup: true` zeigt das Fehlerbild ohne
  Begrenzung des I-Anteils. Ein negatives `kp` (zusammen mit negativem `ks`) bildet umgekehrten Wirksinn ab.
- Strecke: `basis` ist der Ruhewert bei y = 0 (z. B. 15 °C), `x0` der Anfangswert. Die Störung `stoer.wert` wirkt am
  Eingang der Strecke in Einheiten der Stellgröße, `stoer.bis` beendet sie.
- Darstellung: `zeige` (Reihen `w`, `x`, `y` bzw. `u`, `v`), `rechts` (Reihen auf zweiter y-Achse mit `y2min`, `y2max`,
  `y2achse`), `xmin`/`xmax`/`ymin`/`ymax`, feste Raster `xmarken`/`ymarken` (Zahlenlisten, Nachkommastellen über
  `xschritt`/`yschritt`), `hilfslinien` (`[{ "y": 25.5, "name": T }]`, mit Namen in der Legende), `marken`
  (`[{ "x", "y", "t": T, "lage": "o"|"u"|"l"|"r" }]`), `tangente: true` (Sprungantwort einer Strecke mit Wendetangente,
  Endwertlinie und Maßen Tu, Tg), `rauschen` mit `saat` (reproduzierbares Messrauschen auf x).
- Texte (`t`, `xachse`, `yachse`, `y2achse`, `name1`, `name2`, `hilfslinien[].name`, `marken[].t`) zweisprachig; eine bloße
  Einheit wie `"%"` oder `"°C"` darf als einfacher Text stehen. Farben kommen nur aus den CSS-Klassen `ku-*`.
- Ablesewerte so wählen, dass sie auf Rasterlinien liegen oder sich klar von den falschen Antworten unterscheiden, und
  jeden Wert vor dem Schreiben mit `berechneKurve` nachrechnen. Zielfelder mit Bild: höchstens drei bis vier Ziele
  nebeneinander (`spalten`); bei mehr als vier Zielen `stapel`.

## Fragenbank (`daten/theorie/<thema>.json`)

```json
{ "id": "regelung", "feld": "regelung", "titel": {"de":"Regelungstechnik"}, "kurz": {"de":"…"},
  "fragen": [ { "id": "reg-001", "stufe": 1, "f": {"de":"…"}, "a": ["…"], "r": 0, "e": {"de":"…"} } ] }
```

`stufe`: 1 wissen, 2 verstehen, 3 anwenden/rechnen. Frage-`id` über alle Dateien eindeutig (Vorsatz je Thema).

## Verzeichnis (`daten/index.json`)

`{ "szenarien": ["h1-einfamilienhaus", …], "theorie": ["regelung", …] }` – schreibt `werkzeug/pruefen.mjs --index`.

## Oberfläche für Helfer-Module

Gestaltung nur über die Variablen aus `css/app.css`:
`--bg --flaeche --flaeche2 --linie --text --text2 --akzent --akzent2 --gut --schlecht --warn`,
Gewerke `--g-netz --g-licht --g-beschattung --g-heizung --g-lueftung --g-klima --g-energie --g-sicherheit`,
Rollen `--c-sensor --c-aktor --c-bus`, Schriften `--f-text --f-mono`. Keine festen Farben in Zeichnungen
(heller und dunkler Modus). Kein `alert/confirm/prompt`, kein Download, keine fremden Adressen.

- `js/wissen.js`: `export const WISSEN = [ { id, feld, titel: T, kurz: T, zeichne(el, ctx) } ]`
- `js/master.js`: `export function zeichneMaster(el, ctx)`
- `ctx = { sp: "de"|"fr", T(text) → Zeichenkette, daten: { szenarien: [...], theorie: [...] }, zugang: { frei, name, art } }`
- `js/zugang/tor.js`: `export async function pruefeZugang()` → `{ frei, name, art }`

## Fachliche Leitplanken

- Grundlage: CdM-Skript Modul M und PRODI2-Skript des Unterrichts. Begriffe wie dort:
  Feldebene / Automationsebene / Managementebene, GA, GLT, DDC, Führungsgröße w, Regelgröße x, Stellgröße y,
  Störgröße z, Regeldifferenz e = w − x, Strecke mit/ohne Ausgleich, Verzugszeit Tu, Ausgleichszeit Tg.
- LOGO!: Analogeingang 0–10 V ergibt den Rohwert 0…1000; 4–20 mA mit Nullpunkt 4 mA (Drahtbruch erkennbar).
- Luxemburg: Smart Meter „smarty“, Netzbetreiber z. B. Creos, Glasfaser bis ins Haus (FTTH) mit ONT.
- Praxisnah und genau: echte Gerätearten, echte Größenordnungen, keine Marken außer Normnamen
  (KNX, DALI, BACnet, Modbus, M-Bus, LON, EnOcean, Zigbee, Z-Wave, Thread, Matter, LoRaWAN, SMI, PROFINET, IO-Link, AS-i).
- Ton: sachlich, wie in einem Fachbuch für angehende Techniker. Sie-Form vermeiden, neutrale Aufträge
  („Ordne zu …“, „Lege … auf den richtigen Platz“). Keine Ausrufezeichen, keine Emojis.
- Keine Personennamen.
