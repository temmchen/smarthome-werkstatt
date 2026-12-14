# Zugang zur Werkstatt

Die Werkstatt benutzt denselben Zugangsdienst wie die Werkbank Elektrotechnik
(`https://werkbank-zugang.temmchen.workers.dev`, ab Fassung 1.3.0), aber **eigene Zugänge**: Jeder Zugang gilt je
Software (`elektrotechnik` und/oder `smarthome`). Ein Zugang nur für die Werkbank öffnet die Werkstatt nicht und
umgekehrt. Ausführlich beschrieben ist der Dienst in der Werkbank (`docs/ZUGANG.md`, `docs/LIZENZEN.md` › „Software je
Zugang“); hier steht nur, was für die Werkstatt gilt.

**Ehrlicher Hinweis:** Das Repository ist öffentlich. Die Anmeldung schützt die gehostete Seite (wer sie im Browser
öffnet, sieht ohne Zulassung nur die Anmeldemaske), nicht den Quelltext. Wer das Repository herunterlädt, findet
darin alle Aufgaben samt Lösungen und kann die Werkstatt lokal ohne Anmeldung starten.

## Übernommen aus der Werkbank

| Teil | Ort | Stand |
| --- | --- | --- |
| Tor | `js/zugang/tor.js` | Ablauf wie in der Werkbank: Einladung `?einladung=`, Name eingeben, Warten auf Freigabe, Passkey für Lehrkräfte, Zugang mit Passwort, Zugang beantragen; sendet bei jedem Aufruf `software: "smarthome"` |
| Hilfsmodule | `js/zugang/api.js`, `ablage.js`, `passkey.js`, `qr.js`, `texte.js` | kopiert; Titel der Maske „Werkstatt Smarthome Smartbuilding“ (FR „Atelier Smarthome Smartbuilding“); eigener Vorsatz in `ablage.js` |
| Einstellung | `shared/zugang.json` | `{ "server": "…workers.dev", "aktiv": true, "hosts": ["temmchen.github.io"] }` |

Nicht übernommen: die Freigabeseite und der Dienst selbst. Zugänge und Einladungen für die Werkstatt legt die
Lehrkraft in der App „Werkbank-Zugänge“ unter „Smarthome Smartbuilding“ an, oder auf der Freigabeseite der Werkbank
(<https://temmchen.github.io/werkbank-elektrotechnik/zugang/>) mit „Gilt für: Smarthome Smartbuilding“ bzw. „beide“.

## Was anders ist

- **Host-Liste:** Das Tor gilt nur, wenn `location.hostname` in `hosts` steht (Vorgabe `temmchen.github.io`). Auf
  jedem anderen Host (lokale Vorschau, Vorschauseite, `file://`) ist alles frei mit
  `{ frei: true, name: "", art: "offen" }`, und es geht kein Aufruf an den Dienst. Ebenso bei `"aktiv": false` oder
  ohne Server-Adresse.
- **`art` im Ergebnis:** `pruefeZugang()` liefert `{ frei, name, art }` mit `art` = `lehrer` (Passkey oder Zugang
  der Art Lehrkraft), `schueler` (Zugang mit Passwort), `gast` (Einladung) oder `offen` (Tor nicht aktiv).
- **Getrennter Zugang je Software (seit Dienst 1.3.0):** Das Tor nennt dem Dienst bei jeder Prüfung, Anfrage,
  Anmeldung und jedem Antrag `software: "smarthome"`. Der Dienst gibt nur frei, wenn der Zugang (Lizenz, Gast über
  seine Einladung, Antrag) `smarthome` enthält; sonst zeigt die Maske „Dieser Zugang gilt nicht für die Werkstatt
  Smarthome Smartbuilding“ (FR „Cet accès ne vaut pas pour l’atelier …“). Ein Zugang für „beide“ gilt in Werkbank
  und Werkstatt. Die Lehrkraft (Passkey) hat immer alles.
- **Eigene Ablage im Browser:** Vorsatz `smarthome-werkstatt.zugang.` in localStorage (gleicher Ursprung
  `https://temmchen.github.io` wie die Werkbank). Zeichen, offene Anfrage, Antrag und Gerätekennung der Werkbank sind
  hier unsichtbar – ein Elektrotechnik-Zugang im selben Browser öffnet die Werkstatt auch ohne Netz nicht („offline
  frei“ gilt nur für ein Zeichen, das die Werkstatt selbst bestätigt hat). Einzige Ausnahme: Die Verwaltungssitzung
  der Freigabeseite (`werkbank-elektrotechnik.zugang.sitzung`) wird nur gelesen, damit „Klasse einladen“ ohne zweite
  Anmeldung geht; eine eigene Passkey-Anmeldung hier hat Vorrang. Abmelden in der Werkstatt betrifft nur die Werkstatt.
- **Umstellung:** Wer vor der Umstellung über die gemeinsame Ablage angemeldet war, sieht einmal die Anmeldemaske und
  meldet sich neu an (Einladung, Zugang oder Passkey).
- **Farben der Maske** über die Variablen aus `css/app.css` (heller und dunkler Modus).

Funktionen für die App (`js/zugang/tor.js`): `pruefeZugang()`, `lehrkraftAnmelden()` (Passkey; speichert Zeichen und
Verwaltungssitzung für 12 Stunden), `abmelden()` (danach Seite neu laden), `zugangsEinstellung()`,
`verwaltungsSitzung(server)`, `passkeysMoeglich()`.

## Lehrkraft-Ansicht (`js/master.js`)

Nur für `art` `lehrer` oder `offen`; sonst ein Hinweis mit Knopf zur Passkey-Anmeldung.

- **Klasse einladen:** Mit gültiger Verwaltungssitzung (Freigabeseite der Werkbank im selben Browser oder Anmeldung
  über den Knopf hier) lädt die Ansicht die Einladungen und zeigt **nur Einladungen, deren `software` `smarthome`
  enthält** (Einladungen ohne Feld gelten nur für die Werkbank), je gültiger Einladung Bezeichnung, Ablauf,
  Gästezahl und einen QR-Code auf `…/?einladung=<Code>` dieser Werkstatt, groß schaltbar für den Beamer (Esc
  schließt). Ohne Sitzung oder bei `offen`: Erklärung in drei Schritten und Link zur Freigabeseite.
- **Lösungen:** alle Szenarien und die Fragenbank, aufklappbar, druckfreundlich (beim Drucken klappt alles auf).
- **Umfang:** Stationen, Karten, Glieder, Fragen und Punkte je Szenario mit Summe.

## Was die Lehrkraft tun muss

1. Der Dienst muss mindestens Fassung 1.3.0 haben (vor dieser Seite einspielen); die Werkstatt muss unter
   `https://temmchen.github.io/…` veröffentlicht sein. Die Ursprungsliste des Dienstes erlaubt diesen Ursprung schon.
2. Für eine Klasse in der App unter „Smarthome Smartbuilding“ (oder auf der Freigabeseite mit „Gilt für:
   Smarthome“) eine Einladung anlegen und den QR-Code aus der App oder der Lehrkraft-Ansicht der Werkstatt zeigen.
   Bestehende Einladungen gelten nur für die Werkbank; in der App lassen sie sich nicht umstellen, besser neu anlegen.
3. Die Anfragen in der App oder auf der Freigabeseite zulassen.
4. Selbst einmal „Lehrkraft? Mit Passkey anmelden“ wählen (Face ID). Die Anmeldung in der Werkbank gilt hier nicht
   mehr mit (eigene Ablage); die Verwaltungssitzung der Freigabeseite wird aber für „Klasse einladen“ mitbenutzt.

Abschalten nur für die Werkstatt: in `shared/zugang.json` `"aktiv": false` setzen und veröffentlichen.
