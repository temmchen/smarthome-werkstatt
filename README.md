# Werkstatt Smarthome Smartbuilding

Lernwerkstatt zur Gebäudeautomation für den Unterricht (DP2ET, Meisterkurs Modul M), Deutsch und Französisch.

- **Home** und **Building**: zwölf Objekte aus der Praxis, je zehn Stationen; **Regelungstechnik**: sechs Objekte mit Verläufen und Kennlinien (Sprungantworten, Reglertypen, Einstellen, Fehlerbilder). Karten ziehen: Sensoren, Aktoren,
  Gewerke, Steuern oder Regeln, Größen im Regelkreis, ISO/OSI-Schichten, Bussysteme, Netz-Topologie; dazu Auswahlfragen
  mit Rechnungen (4–20 mA, 0–10 V, Rohwert, Auflösung).
- **Theorie**: 360 Auswahlfragen in zehn Themen, mit Erklärung nach jeder Antwort.
- **Wissen**: 14 gezeichnete Erklärseiten (Kabel, RJ45, Glasfaser, OSI, Netzgrößen, Satellitenbahnen, Regler-Simulator,
  Stromschleife, Bussysteme, Powerline in der öffentlichen Beleuchtung …).
- **Ergebnis**: Wertung in Prozent je Station, Objekt, Kompetenzfeld und gesamt, mit Fehlerliste und Begründung.
  Der erste Versuch zählt. Die Wertung bleibt im Browser des Geräts.
- **Master**: Bereich für Lehrkräfte (Klasse einladen, Lösungen, Umfang).

## Aufbau

Statische Seite ohne Bauschritt: `index.html`, `css/`, `js/` (ES-Module), Inhalte als JSON unter `daten/`.
Format der Inhalte: [`docs/SCHEMA.md`](docs/SCHEMA.md). Anmeldung: [`docs/ZUGANG.md`](docs/ZUGANG.md).

```
node werkzeug/pruefen.mjs --fr        # Inhalte prüfen (nur Befunde)
node werkzeug/pruefen.mjs --index     # daten/index.json neu schreiben
node werkzeug/stick.mjs --schreiben   # Stick-Fassung: eine Datei stick/Smarthome-Smartbuilding.html
python3 -m http.server 8746           # lokal ansehen
```

## Stick-Fassung

Die Stick-Fassung ist eine einzige Datei `Smarthome-Smartbuilding.html`. Sie läuft per Doppelklick ohne Internet, ohne Server und ohne Anmeldung und enthält auch den Master (Lösungen, Umfang). Sie liegt nicht in diesem Repository; `node werkzeug/stick.mjs --schreiben --ziel <Ordner>` erzeugt sie.

Die veröffentlichte Seite ist nur auf Einladung zugänglich und zeigt keinen Master.

---
© 2026 Tom BLEYER
