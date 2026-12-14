# Zugang zur Werkstatt

Die Werkstatt benutzt dieselbe Anmeldung wie die Werkbank Elektrotechnik: denselben Zugangsdienst
(`https://werkbank-zugang.temmchen.workers.dev`), dieselben Zugangszeichen und dieselbe Ablage im Browser.
Ausführlich beschrieben ist der Dienst in der Werkbank (`docs/ZUGANG.md`, `docs/LIZENZEN.md`); hier steht nur, was für
die Werkstatt gilt.

**Ehrlicher Hinweis:** Das Repository ist öffentlich. Die Anmeldung schützt die gehostete Seite (wer sie im Browser
öffnet, sieht ohne Zulassung nur die Anmeldemaske), nicht den Quelltext. Wer das Repository herunterlädt, findet
darin alle Aufgaben samt Lösungen und kann die Werkstatt lokal ohne Anmeldung starten.

## Übernommen aus der Werkbank

| Teil | Ort | Stand |
| --- | --- | --- |
| Tor | `js/zugang/tor.js` | Ablauf unverändert: Einladung `?einladung=`, Name eingeben, Warten auf Freigabe, Passkey für Lehrkräfte, Zugang mit Passwort, Zugang beantragen |
| Hilfsmodule | `js/zugang/api.js`, `ablage.js`, `passkey.js`, `qr.js`, `texte.js` | kopiert; Titel der Maske „Werkstatt Smarthome Smartbuilding“ (FR „Atelier Smarthome Smartbuilding“) |
| Einstellung | `shared/zugang.json` | `{ "server": "…workers.dev", "aktiv": true, "hosts": ["temmchen.github.io"] }` |

Nicht übernommen: die Freigabeseite und der Dienst selbst. Einladungen anlegen und Schüler zulassen geht weiter nur
auf der Freigabeseite der Werkbank (<https://temmchen.github.io/werkbank-elektrotechnik/zugang/>) oder in der App
„Werkbank-Zugänge“.

## Was anders ist

- **Host-Liste:** Das Tor gilt nur, wenn `location.hostname` in `hosts` steht (Vorgabe `temmchen.github.io`). Auf
  jedem anderen Host (lokale Vorschau, Vorschauseite, `file://`) ist alles frei mit
  `{ frei: true, name: "", art: "offen" }`, und es geht kein Aufruf an den Dienst. Ebenso bei `"aktiv": false` oder
  ohne Server-Adresse.
- **`art` im Ergebnis:** `pruefeZugang()` liefert `{ frei, name, art }` mit `art` = `lehrer` (Passkey oder Zugang
  der Art Lehrkraft), `schueler` (Zugang mit Passwort), `gast` (Einladung) oder `offen` (Tor nicht aktiv).
- **Gemeinsamer Zugang:** Gleicher Ursprung `https://temmchen.github.io` und gleicher Vorsatz in localStorage
  (`werkbank-elektrotechnik.zugang.`). Wer in der Werkbank zugelassen ist, ist es auch hier, und umgekehrt. Ein
  QR-Code einer Klasse gilt für beide; der Code in der Lehrkraft-Ansicht führt direkt in die Werkstatt. Sperren,
  Löschen oder Beenden auf der Freigabeseite wirkt auf beide. Abmelden in der Werkstatt meldet auch in der Werkbank
  im selben Browser ab.
- **Farben der Maske** über die Variablen aus `css/app.css` (heller und dunkler Modus).

Funktionen für die App (`js/zugang/tor.js`): `pruefeZugang()`, `lehrkraftAnmelden()` (Passkey; speichert Zeichen und
Verwaltungssitzung für 12 Stunden), `abmelden()` (danach Seite neu laden), `zugangsEinstellung()`,
`verwaltungsSitzung(server)`, `passkeysMoeglich()`.

## Lehrkraft-Ansicht (`js/master.js`)

Nur für `art` `lehrer` oder `offen`; sonst ein Hinweis mit Knopf zur Passkey-Anmeldung.

- **Klasse einladen:** Mit gültiger Verwaltungssitzung (Freigabeseite der Werkbank im selben Browser oder Anmeldung
  über den Knopf hier) lädt die Ansicht die Einladungen und zeigt je gültiger Einladung Bezeichnung, Ablauf,
  Gästezahl und einen QR-Code auf `…/?einladung=<Code>` dieser Werkstatt, groß schaltbar für den Beamer (Esc
  schließt). Ohne Sitzung oder bei `offen`: Erklärung in drei Schritten und Link zur Freigabeseite.
- **Lösungen:** alle Szenarien und die Fragenbank, aufklappbar, druckfreundlich (beim Drucken klappt alles auf).
- **Umfang:** Stationen, Karten, Glieder, Fragen und Punkte je Szenario mit Summe.

## Was die Lehrkraft tun muss

1. Nichts einrichten: Der Dienst läuft bereits für die Werkbank; die Werkstatt muss nur unter
   `https://temmchen.github.io/…` veröffentlicht sein. Die Ursprungsliste des Dienstes erlaubt diesen Ursprung schon.
2. Für eine Klasse auf der Freigabeseite eine Einladung anlegen (oder eine bestehende benutzen) und den QR-Code aus
   der Lehrkraft-Ansicht der Werkstatt zeigen.
3. Die Anfragen auf der Freigabeseite zulassen.
4. Selbst einmal „Lehrkraft? Mit Passkey anmelden“ wählen (Face ID). Wer in der Werkbank schon angemeldet ist, ist
   es hier ebenfalls.

Abschalten nur für die Werkstatt: in `shared/zugang.json` `"aktiv": false` setzen und veröffentlichen.
