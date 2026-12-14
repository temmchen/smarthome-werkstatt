// Zugangstor der Werkstatt (übernommen aus der Werkbank Elektrotechnik, gleicher Dienst, eigene Ablage, eigene Software):
// `pruefeZugang()` entscheidet, ob die Werkstatt starten darf, und zeichnet sonst eine eigene Anmeldemaske über die
// Seite, bis der Zugang frei ist. Liefert { frei, name, art } – art: 'lehrer' | 'schueler' | 'gast' | 'offen'.
//
// Ablauf (docs/ZUGANG.md):
//   - Host nicht in "hosts" aus shared/zugang.json (lokale Vorschau, file:// …) → frei mit art 'offen', ohne Aufruf
//     des Dienstes. Ebenso ohne Server-Adresse, mit "aktiv": false oder wenn die Datei nicht ladbar ist.
//   - Gespeichertes Zugangszeichen → beim Server prüfen (Widerruf wirkt sofort). Ohne Netz gilt ein früher
//     bestätigtes Zeichen bis zu seinem Ablauf weiter.
//   - Sonst: Mit ?einladung=<code> fragt die Maske nur einen Anzeigenamen, sendet die Anfrage und wartet auf die
//     Freigabe (regelmäßiges Nachfragen). Lehrkraft: Anmeldung mit Passkey.
//   - Zugang mit Passwort (docs/LIZENZEN.md): Anmeldename + Passwort → Zeichen wie bei Gästen. ?zugang=<name> füllt
//     den Anmeldenamen vor; das Passwort steht nie in der Adresse.
//   - Zugang beantragen (nur wenn /api/lage es meldet): Name + Passwort → wartet auf Freigabe (Nachfragen alle 4 s),
//     danach frei; der Antrag steht wie die Gastanfrage im Speicher des Browsers.
import { NetzFehler, ladeKonfig, rufe, torAktiv } from './api.js';
import { entfernen, geraeteKennung, lesen, lesenWerkbank, schreiben } from './ablage.js';
import { passkeyAnmelden, passkeysMoeglich } from './passkey.js';
import { spracheWechseln, t } from './texte.js';

const ZEICHEN = 'zeichen';
const ANFRAGE = 'anfrage';
const ANTRAG = 'antrag';
const CODE_FORM = /^[A-Za-z0-9_-]{22,64}$/;
const ANMELDENAME_FORM = /^[A-Za-z0-9.-]{3,24}$/;
const NACHFRAGEN_MS = 4000;
// Software dieses Tors (Dienst 1.3.0, docs/LIZENZEN.md › „Software je Zugang“): geht bei jeder Prüfung, Anfrage,
// Anmeldung und jedem Antrag mit; der Dienst gibt nur frei, wenn der Zugang diese Software enthält.
export const SOFTWARE = 'smarthome';

// ------------------------------------------------------------------ Entscheidung ohne Oberfläche (getestet)

function zeichenSpeichern(umg, d) {
  const z = { server: umg.server, zeichen: d.zeichen, bis: d.bis, name: d.name || '', art: d.art || 'gast', bestaetigt: umg.uhr() };
  if (d.quelle === 'zugang') { z.quelle = 'zugang'; z.kennung = d.kennung || ''; } // Anmeldename ist kein Geheimnis
  schreiben(ZEICHEN, z);
}

/** Anmeldename aus ?zugang=… (klein geschrieben) oder null. */
export function zugangAusUrl(url) {
  try {
    const k = new URL(url).searchParams.get('zugang');
    return k && ANMELDENAME_FORM.test(k) ? k.toLowerCase() : null;
  } catch { return null; }
}

/** Code aus ?einladung=… (oder null). */
export function einladungAusUrl(url) {
  try {
    const c = new URL(url).searchParams.get('einladung');
    return c && CODE_FORM.test(c) ? c : null;
  } catch { return null; }
}

/**
 * Entscheidet ohne Maske. Liefert { frei: true, name, art, offline? } oder { maske: { zustand, grund?, code? } }.
 * zustand: 'start' (ohne Einladung) | 'name' | 'wartet' | 'abgelehnt' | 'gesperrt' | 'offline'
 */
export async function entscheide(umg) {
  const jetzt = umg.uhr();
  const z = lesen(ZEICHEN);
  let grund = null;
  let zugangVorher = null; // Anmeldename eines eben ungültig gewordenen Zugangs
  if (z && z.server === umg.server && typeof z.zeichen === 'string') {
    const offlineFrei = () => (z.bestaetigt && z.bis > jetzt
      ? { frei: true, name: z.name || '', art: z.art, offline: true } : { maske: { zustand: 'offline' } });
    let r;
    try {
      r = await rufe(umg.holen, umg.server, '/api/zeichen/pruefen', { zeichen: z.zeichen, software: SOFTWARE }, { zeitMs: 6000 });
    } catch (e) {
      if (e instanceof NetzFehler) return offlineFrei();
      throw e;
    }
    if (r.status === 200 && r.daten.gueltig === true) {
      zeichenSpeichern(umg, { ...r.daten, quelle: z.quelle, kennung: z.kennung });
      return { frei: true, name: r.daten.name || '', art: r.daten.art };
    }
    if (r.status === 200 && r.daten.gueltig === false) {
      entfernen(ZEICHEN);
      grund = r.daten.grund === 'abgelaufen' ? 'abgelaufen' : r.daten.grund === 'software' ? 'software' : 'widerrufen';
      if (z.quelle === 'zugang') {
        if (grund !== 'software') grund = `zugang_${grund}`;
        zugangVorher = typeof z.kennung === 'string' ? z.kennung : '';
      }
    } else {
      return offlineFrei(); // Server gestört (5xx, 429): wie ohne Netz
    }
  }

  const code = einladungAusUrl(umg.url);
  const antrag = lesen(ANTRAG);
  if (antrag && antrag.server === umg.server && !code) {
    let n;
    try { n = await antragNachfragen(umg); } catch { return { maske: { zustand: 'offline' } }; }
    if (n.zustand === 'frei') return { frei: true, name: n.name || '', art: n.art };
    if (n.zustand === 'beantragt') return { maske: { zustand: 'antrag_wartet', kennung: n.kennung, name: n.name, grund: null } };
    if (n.zustand === 'gesperrt' || n.zustand === 'abgelaufen') {
      return { maske: { zustand: 'zugang', kennung: n.kennung || '', grund: `zugang_${n.zustand}` } };
    }
    if (n.zustand === 'software') return { maske: { zustand: 'zugang', kennung: n.kennung || '', grund: 'software' } };
    if (n.zustand === 'abgelehnt') grund = 'antrag_abgelehnt';
  }
  const offen = lesen(ANFRAGE);
  const passendeAnfrage = offen && offen.server === umg.server && (!code || offen.code === code);
  if (passendeAnfrage) {
    let n;
    try { n = await nachfragen(umg); } catch { return { maske: { zustand: 'offline' } }; }
    if (n.zustand === 'frei') return { frei: true, name: n.name || '', art: 'gast' };
    if (n.zustand === 'wartet') return { maske: { zustand: 'wartet', name: n.name } };
    if (n.zustand === 'abgelehnt' || n.zustand === 'gesperrt') return { maske: { zustand: n.zustand, code } };
    grund = n.fehler || grund;
  }
  if (code) return { maske: { zustand: 'name', code, grund } };
  const kennung = zugangAusUrl(umg.url) ?? zugangVorher;
  if (kennung !== null) return { maske: { zustand: 'zugang', kennung, grund } };
  return { maske: { zustand: 'start', grund } };
}

/** Fehlerkennungen des Dienstes → Texte der Zugangs-Anmeldung. */
const ZUGANG_FEHLER = {
  anmeldung: 'zugang_anmeldung', gesperrt: 'zugang_gesperrt', abgelaufen: 'zugang_abgelaufen',
  zu_viele: 'zugang_zu_viele', eingabe: 'zugang_eingabe', wartet: 'zugang_wartet', software: 'software',
};

// ------------------------------------------------------------------ Zugang beantragen (getestet)

/** Ob der Dienst Anträge annimmt (/api/lage). Bei Fehlern oder ohne Netz: nein. */
export async function lageLaden(umg) {
  try {
    const r = await rufe(umg.holen, umg.server, '/api/lage', {}, { zeitMs: 5000 });
    return r.status === 200 && r.daten.antraege === true;
  } catch { return false; }
}

const ANTRAG_FEHLER = {
  aus: 'antrag_aus', voll: 'antrag_voll', name: 'antrag_name', passwort: 'antrag_passwort', notiz: 'antrag_notiz',
  zu_viele: 'zu_viele', nicht_eingerichtet: 'nicht_eingerichtet', software: 'software',
};

/**
 * Stellt einen Antrag. Liefert { zustand: 'beantragt', kennung, name } oder { fehler } (Textschlüssel).
 * Wirft NetzFehler ohne Netz. Gespeichert werden nur Antrag, Abholschlüssel, Anmeldename und Name, nie das Passwort.
 */
export async function antragStellen(umg, name, passwort, notiz = '') {
  const body = { name, passwort, software: SOFTWARE };
  if (typeof notiz === 'string' && notiz.trim()) body.notiz = notiz.trim();
  const r = await rufe(umg.holen, umg.server, '/api/antrag/stellen', body);
  const d = r.daten;
  if (r.status !== 200 || typeof d.antrag !== 'string' || typeof d.schluessel !== 'string') {
    return { fehler: ANTRAG_FEHLER[d.fehler] || 'fehler' };
  }
  schreiben(ANTRAG, { server: umg.server, antrag: d.antrag, schluessel: d.schluessel, kennung: d.kennung, name: d.name });
  return { zustand: 'beantragt', kennung: d.kennung, name: d.name };
}

/**
 * Fragt einmal nach, ob der Antrag freigegeben ist. Liefert { zustand: 'frei', name, art } |
 * { zustand: 'beantragt', kennung, name, fehler? } | { zustand: 'abgelehnt' | 'gesperrt' | 'abgelaufen' | 'software', kennung? }.
 * 'software': freigegeben, aber nicht für diese Software.
 * Wirft NetzFehler ohne Netz.
 */
export async function antragNachfragen(umg) {
  const a = lesen(ANTRAG);
  if (!a || a.server !== umg.server) return { zustand: 'abgelehnt' };
  const r = await rufe(umg.holen, umg.server, '/api/antrag/status', { antrag: a.antrag, schluessel: a.schluessel, software: SOFTWARE });
  const d = r.daten;
  if (r.status === 200) {
    if (d.zustand === 'aktiv' && typeof d.zeichen === 'string') {
      zeichenSpeichern(umg, { ...d, quelle: 'zugang', kennung: d.kennung || a.kennung });
      entfernen(ANTRAG);
      return { zustand: 'frei', name: d.name || '', art: d.art };
    }
    if (d.zustand === 'beantragt') return { zustand: 'beantragt', kennung: d.kennung || a.kennung, name: d.name || a.name };
    entfernen(ANTRAG);
    if (d.zustand === 'gesperrt' || d.zustand === 'abgelaufen' || d.zustand === 'software') {
      return { zustand: d.zustand, kennung: d.kennung || a.kennung };
    }
    return { zustand: 'abgelehnt' };
  }
  if (r.status === 404 || r.status === 400) { entfernen(ANTRAG); return { zustand: 'abgelehnt' }; }
  return { zustand: 'beantragt', kennung: a.kennung, name: a.name, fehler: d.fehler }; // vorübergehend (z. B. 429)
}

/** Antrag auf diesem Gerät vergessen (beim Dienst bleibt er, bis die Lehrkraft entscheidet oder er verfällt). */
export function antragVerwerfen() { entfernen(ANTRAG); }

/**
 * Anmeldung mit Anmeldename und Passwort. Liefert { ok: true, name } oder { fehler } (Textschlüssel aus texte.js).
 * Wirft NetzFehler ohne Netz. Das Passwort wird nirgends gespeichert.
 */
export async function zugangAnmelden(umg, kennung, passwort) {
  const k = typeof kennung === 'string' ? kennung.trim() : '';
  if (!k || typeof passwort !== 'string' || !passwort.trim() || k.length > 100 || passwort.length > 200) {
    return { fehler: 'zugang_eingabe' };
  }
  const r = await rufe(umg.holen, umg.server, '/api/lizenz/anmelden', { kennung: k, passwort, software: SOFTWARE });
  if (r.status === 200 && typeof r.daten.zeichen === 'string') {
    zeichenSpeichern(umg, { ...r.daten, quelle: 'zugang', kennung: k.toLowerCase() });
    entfernen(ANFRAGE);
    return { ok: true, name: r.daten.name || '', art: r.daten.art || 'schueler' };
  }
  const f = r.daten.fehler;
  return { fehler: ZUGANG_FEHLER[f] || (f === 'nicht_eingerichtet' ? f : 'fehler') };
}

/** Sendet die Anfrage eines Gasts. Liefert { zustand, fehler?, name? }. Wirft NetzFehler ohne Netz. */
export async function anfrageSenden(umg, code, name) {
  const r = await rufe(umg.holen, umg.server, '/api/gast/anfrage', { einladung: code, name, geraet: geraeteKennung(), software: SOFTWARE });
  if (r.status !== 200) return { zustand: 'fehler', fehler: r.daten.fehler || 'fehler' };
  const d = r.daten;
  if (d.zustand === 'frei' && d.zeichen) {
    zeichenSpeichern(umg, { ...d, art: 'gast' });
    entfernen(ANFRAGE);
    return { zustand: 'frei', name: d.name };
  }
  if (d.schluessel) schreiben(ANFRAGE, { server: umg.server, code, gast: d.gast, schluessel: d.schluessel, name: d.name });
  return { zustand: d.zustand, name: d.name };
}

/** Fragt einmal nach, ob die Lehrkraft entschieden hat. Wirft NetzFehler ohne Netz. */
export async function nachfragen(umg) {
  const offen = lesen(ANFRAGE);
  if (!offen) return { zustand: 'fehler', fehler: null };
  const r = await rufe(umg.holen, umg.server, '/api/gast/status', { gast: offen.gast, schluessel: offen.schluessel, software: SOFTWARE });
  const d = r.daten;
  if (r.status === 200) {
    if (d.zustand === 'frei' && d.zeichen) {
      zeichenSpeichern(umg, { ...d, art: 'gast' });
      entfernen(ANFRAGE);
      return { zustand: 'frei', name: d.name };
    }
    if (d.zustand === 'abgelehnt' || d.zustand === 'gesperrt') { entfernen(ANFRAGE); return { zustand: d.zustand }; }
    return { zustand: 'wartet', name: d.name };
  }
  if (r.status === 404 || r.status === 410 || (r.status === 403 && d.fehler === 'software')) {
    entfernen(ANFRAGE);
    return { zustand: 'fehler', fehler: d.fehler === 'unbekannt' ? 'widerrufen' : d.fehler };
  }
  return { zustand: 'wartet', name: offen.name, fehler: d.fehler }; // vorübergehend (z. B. 429): weiter warten
}

/** Lehrkraft meldet sich mit Passkey an: danach dauerhaft frei (auch auf weiteren Geräten). */
export async function lehrerAnmelden(umg) {
  const r = await passkeyAnmelden(umg.holen, umg.server);
  if (r.fehler) return r;
  zeichenSpeichern(umg, { zeichen: r.zeichen, bis: r.bis, name: '', art: 'lehrer' });
  entfernen(ANFRAGE);
  return { ok: true };
}

/** Anfrage verwerfen (z. B. „Abbrechen“). */
export function anfrageVerwerfen() { entfernen(ANFRAGE); }

// ------------------------------------------------------------------ Einstieg

const OFFEN = Object.freeze({ frei: true, name: '', art: 'offen' });

/**
 * Einstellung samt Entscheidung, ob das Tor hier gilt: { server, aktiv, hosts, host, tor }.
 * Lädt nur shared/zugang.json von der eigenen Seite; auf file:// nicht einmal das.
 * @param opt  nur für Tests: { fetch, konfig, host }
 */
export async function zugangsEinstellung(opt = {}) {
  const host = opt.host ?? globalThis.location?.hostname ?? '';
  const holen = opt.fetch ?? ((...a) => globalThis.fetch(...a));
  const konfig = opt.konfig ?? (host ? await ladeKonfig(holen) : { server: '', aktiv: false, hosts: [] });
  return { ...konfig, host, tor: torAktiv(konfig, host) };
}

/**
 * @param opt  nur für Tests: { fetch, konfig, host, url, uhr, ohneMaske }
 * @returns {Promise<{frei: boolean, name: string, art: string}>}
 */
export async function pruefeZugang(opt = {}) {
  // Stick-Fassung (eine Datei, file://): keine Anmeldung, kein Aufruf
  if (globalThis.__WERKSTATT_STICK) return { frei: true, name: '', art: 'offen' };
  const holen = opt.fetch ?? ((...a) => globalThis.fetch(...a));
  const einst = await zugangsEinstellung({ ...opt, fetch: holen });
  if (!einst.tor) return { ...OFFEN };
  const umg = {
    holen, server: einst.server, uhr: opt.uhr ?? (() => Date.now()),
    url: opt.url ?? globalThis.location?.href ?? 'http://localhost/',
  };
  const e = await entscheide(umg);
  if (e.frei) {
    einladungAusAdresseEntfernen();
    return { frei: true, name: e.name, art: e.art || 'gast' };
  }
  if (opt.ohneMaske || !globalThis.document) return { frei: false, name: '', art: '', maske: e.maske };
  const ergebnis = await zeigeMaske(umg, e.maske);
  einladungAusAdresseEntfernen();
  return ergebnis;
}

// ------------------------------------------------------------------ Für die App (Lehrkraft-Ansicht, Abmelden)

const SITZUNG = 'sitzung'; // Verwaltungssitzung, gleicher Schlüssel wie die Freigabeseite der Werkbank

/**
 * Gültige Verwaltungssitzung (Bearer) für diesen Server oder null: zuerst die eigene (Passkey-Anmeldung hier), sonst
 * die der Freigabeseite der Werkbank im selben Browser (nur gelesen; die Lehrkraft verwaltet beide Softwaren).
 */
export function verwaltungsSitzung(server) {
  const gueltig = (s) => s && server && s.server === server && typeof s.sitzung === 'string' && s.bis > Date.now();
  const eigene = lesen(SITZUNG);
  if (gueltig(eigene)) return eigene.sitzung;
  const werkbank = lesenWerkbank(SITZUNG);
  return gueltig(werkbank) ? werkbank.sitzung : null;
}

/** Eigene Verwaltungssitzung vergessen (z. B. nach 401); die der Freigabeseite bleibt dort unberührt. */
export function verwaltungsSitzungVergessen() { entfernen(SITZUNG); }

/** Ob dieses Gerät Passkeys kann (für den Knopf „Lehrkraft-Anmeldung“). */
export { passkeysMoeglich };

/**
 * Lehrkraft-Anmeldung mit Passkey außerhalb der Maske (z. B. aus der Lehrkraft-Ansicht). Speichert das Zugangszeichen
 * (art 'lehrer') und die Verwaltungssitzung (12 h, wie die Freigabeseite). Liefert { ok: true } oder { fehler, text }.
 * Ohne aktives Tor (art 'offen') geschieht nichts: { fehler: 'aus' }.
 */
export async function lehrkraftAnmelden(opt = {}) {
  const holen = opt.fetch ?? ((...a) => globalThis.fetch(...a));
  const einst = await zugangsEinstellung({ ...opt, fetch: holen });
  if (!einst.tor) return { fehler: 'aus', text: '' };
  const umg = { holen, server: einst.server, uhr: () => Date.now() };
  let r;
  try { r = await passkeyAnmelden(holen, einst.server); } catch { return { fehler: 'keinNetz', text: t('keinNetz') }; }
  if (r.fehler) return { fehler: r.fehler, text: t(r.fehler) };
  zeichenSpeichern(umg, { zeichen: r.zeichen, bis: r.bis, name: '', art: 'lehrer' });
  if (r.sitzung) schreiben(SITZUNG, { server: einst.server, sitzung: r.sitzung, bis: r.sitzungBis });
  entfernen(ANFRAGE);
  return { ok: true };
}

/**
 * Abmelden auf diesem Gerät: Zugangszeichen, offene Anfrage, Antrag und die eigene Verwaltungssitzung entfernen (die
 * Sitzung auch beim Dienst beenden). Gilt nur für die Werkstatt (eigene Ablage); die Werkbank im selben Browser bleibt
 * angemeldet. Danach die Seite neu laden, damit das Tor wieder entscheidet.
 */
export async function abmelden(opt = {}) {
  const einst = await zugangsEinstellung(opt);
  if (einst.tor) {
    const s = lesen(SITZUNG);
    const token = s && s.server === einst.server && typeof s.sitzung === 'string' ? s.sitzung : null;
    if (token) {
      const holen = opt.fetch ?? ((...a) => globalThis.fetch(...a));
      try { await rufe(holen, einst.server, '/api/abmelden', {}, { token, zeitMs: 4000 }); } catch { /* lokal trotzdem */ }
    }
  }
  for (const k of [ZEICHEN, ANFRAGE, ANTRAG, SITZUNG]) entfernen(k);
  return { ok: true };
}

function einladungAusAdresseEntfernen() {
  try {
    const u = new URL(globalThis.location.href);
    if (!u.searchParams.has('einladung') && !u.searchParams.has('zugang')) return;
    u.searchParams.delete('einladung');
    u.searchParams.delete('zugang');
    globalThis.history.replaceState(globalThis.history.state, '', u.pathname + u.search + u.hash);
  } catch { /* ohne Browser nichts zu tun */ }
}

// ------------------------------------------------------------------ Maske (eigene Oberfläche im Shadow DOM)

// Farben und Schriften nur über die Variablen aus css/app.css (heller und dunkler Modus). Eigene Variablen gehen
// durch den Schatten hindurch (`all: initial` setzt sie nicht zurück); Ersatzwerte gelten nur ohne app.css.
const STIL = `
:host { all: initial; }
.flaeche { position: fixed; inset: 0; z-index: 2147483000; display: flex; align-items: center; justify-content: center;
  background: var(--bg, #0f2236); color: var(--text, #1b1b1b);
  font: 16px/1.45 var(--f-text, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif);
  padding: max(16px, env(safe-area-inset-top)) 16px max(16px, env(safe-area-inset-bottom)); box-sizing: border-box; }
.karte { background: var(--flaeche, #fff); border: 1px solid var(--linie, #9aa7b4); border-radius: 16px;
  width: min(440px, 100%); padding: 24px 22px; box-shadow: 0 10px 40px #0004; box-sizing: border-box; position: relative; }
h1 { font-size: 20px; margin: 0 0 14px; padding-right: 48px; color: var(--text, #0f2236); }
p { margin: 0 0 12px; }
.hinweis { color: var(--text2, #555); font-size: 14px; }
.fehler { color: var(--schlecht, #b00020); font-weight: 600; min-height: 1.2em; }
label { display: block; font-weight: 600; margin: 4px 0 6px; }
input { width: 100%; box-sizing: border-box; font: inherit; font-size: 18px; padding: 12px; border: 2px solid var(--linie, #9aa7b4);
  border-radius: 10px; background: var(--flaeche2, #fff); color: var(--text, #1b1b1b); }
input:focus { outline: none; border-color: var(--akzent, #1f6feb); }
button { font: inherit; font-weight: 600; border-radius: 10px; padding: 12px 16px; border: 0; cursor: pointer; }
.haupt { background: var(--akzent, #1f6feb); color: var(--flaeche, #fff); width: 100%; margin-top: 12px; font-size: 17px; }
.haupt:disabled { opacity: 0.55; }
.neben { display: block; background: none; color: var(--akzent, #1f6feb); padding: 8px 0; margin-top: 6px; text-decoration: underline; text-align: left; }
.sprache { position: absolute; top: 16px; right: 16px; background: var(--flaeche2, #eef2f6); color: var(--text, #0f2236);
  border: 1px solid var(--linie, #d6e2f0); padding: 6px 10px; font-size: 14px; }
.kennung { font-weight: 700; font-size: 18px; color: var(--text, #0f2236); overflow-wrap: anywhere; }
.kreisel { width: 36px; height: 36px; border: 4px solid var(--linie, #d6e2f0); border-top-color: var(--akzent, #1f6feb); border-radius: 50%;
  animation: drehen 1s linear infinite; margin: 8px auto 16px; }
@keyframes drehen { to { transform: rotate(360deg); } }
@media (prefers-reduced-motion: reduce) { .kreisel { animation: none; } }
`;

/** Zeichnet die Maske, bis der Zugang frei ist. */
function zeigeMaske(umg, start) {
  return new Promise((fertig) => {
    const wirt = document.createElement('div');
    wirt.setAttribute('data-werkstatt-tor', '');
    const schatten = wirt.attachShadow({ mode: 'open' });
    const stil = document.createElement('style');
    stil.textContent = STIL;
    const flaeche = document.createElement('div');
    flaeche.className = 'flaeche';
    flaeche.setAttribute('role', 'dialog');
    flaeche.setAttribute('aria-modal', 'true');
    schatten.append(stil, flaeche);
    (document.body || document.documentElement).append(wirt);

    let zustand = { ...start };
    let uhr = null;
    let beschaeftigt = false;
    let antraegeAn = false; // „Zugang beantragen“ nur, wenn der Dienst es meldet
    lageLaden(umg).then((an) => {
      antraegeAn = an;
      if (an && ['start', 'abgelehnt', 'gesperrt'].includes(zustand.zustand)) zeichne();
    });

    const el = (tag, eig = {}, ...kinder) => {
      const e = document.createElement(tag);
      for (const [k, v] of Object.entries(eig)) {
        if (k === 'text') e.textContent = v;
        else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
        else e.setAttribute(k, v);
      }
      e.append(...kinder);
      return e;
    };

    function frei(name, art = 'gast') {
      stopp();
      document.removeEventListener('visibilitychange', sichtbar);
      wirt.remove();
      fertig({ frei: true, name: name || '', art: art || 'gast' });
    }
    function stopp() { if (uhr) { clearTimeout(uhr); uhr = null; } }
    function setze(neu) { zustand = neu; zeichne(); }

    async function nachfragenSchleife() {
      stopp();
      if (zustand.zustand !== 'wartet') return;
      try {
        const n = await nachfragen(umg);
        if (n.zustand === 'frei') return frei(n.name);
        if (n.zustand === 'wartet') {
          if (zustand.netz === false || zustand.grund !== n.fehler) setze({ ...zustand, netz: true, grund: n.fehler || null });
        } else if (n.zustand === 'abgelehnt' || n.zustand === 'gesperrt') return setze({ zustand: n.zustand });
        else return setze({ zustand: zustand.code ? 'name' : 'start', code: zustand.code, grund: n.fehler });
      } catch {
        if (zustand.netz !== false) setze({ ...zustand, netz: false });
      }
      uhr = setTimeout(nachfragenSchleife, NACHFRAGEN_MS);
    }
    async function antragSchleife() {
      stopp();
      if (zustand.zustand !== 'antrag_wartet') return;
      try {
        const n = await antragNachfragen(umg);
        if (n.zustand === 'frei') return frei(n.name, n.art);
        if (n.zustand === 'beantragt') {
          if (zustand.netz === false || zustand.grund !== (n.fehler || null)) setze({ ...zustand, netz: true, grund: n.fehler || null });
        } else if (n.zustand === 'gesperrt' || n.zustand === 'abgelaufen' || n.zustand === 'software') {
          return setze({ zustand: 'zugang', kennung: n.kennung || '', grund: n.zustand === 'software' ? 'software' : `zugang_${n.zustand}` });
        } else return setze({ zustand: 'start', grund: 'antrag_abgelehnt' });
      } catch {
        if (zustand.netz !== false) setze({ ...zustand, netz: false });
      }
      uhr = setTimeout(antragSchleife, NACHFRAGEN_MS);
    }
    function sichtbar() {
      if (document.visibilityState !== 'visible') return;
      if (zustand.zustand === 'wartet') nachfragenSchleife();
      if (zustand.zustand === 'antrag_wartet') antragSchleife();
    }
    document.addEventListener('visibilitychange', sichtbar);

    async function lehrer(knopf, fehlerZeile) {
      if (beschaeftigt) return;
      beschaeftigt = true;
      knopf.disabled = true;
      try {
        const r = await lehrerAnmelden(umg);
        if (r.ok) return frei('', 'lehrer');
        fehlerZeile.textContent = t(r.fehler);
      } catch {
        fehlerZeile.textContent = t('keinNetz');
      } finally {
        beschaeftigt = false;
        knopf.disabled = false;
      }
    }

    function zeichne() {
      flaeche.replaceChildren();
      for (const kind of [...wirt.children]) kind.remove(); // Anmeldeformular (Licht-DOM, siehe zugangFormular)
      const karte = el('div', { class: 'karte' });
      karte.append(
        el('button', { class: 'sprache', type: 'button', text: t('sprache'), onclick: () => { spracheWechseln(); zeichne(); } }),
        el('h1', { text: t('titel') }),
      );
      const fehlerZeile = el('p', { class: 'fehler', 'aria-live': 'polite', text: zustand.grund ? t(zustand.grund) : '' });
      const lehrerKnopf = () => {
        if (!passkeysMoeglich()) return [];
        const k = el('button', { class: 'neben', type: 'button', text: t('lehrer') });
        k.addEventListener('click', () => lehrer(k, fehlerZeile));
        return [k];
      };
      const zugangKnopf = () => [el('button', {
        class: 'neben', type: 'button', text: t('zugangKnopf'),
        onclick: () => setze({ zustand: 'zugang', kennung: '', zurueck: { ...zustand, grund: null } }),
      })];
      const antragKnopf = () => (antraegeAn ? [el('button', {
        class: 'neben', type: 'button', text: t('antragKnopf'),
        onclick: () => setze({ zustand: 'antrag', zurueck: { ...zustand, grund: null } }),
      })] : []);

      if (zustand.zustand === 'antrag') {
        karte.append(el('p', { class: 'hinweis', text: t('antragHinweis') }), el('slot', { name: 'zugang' }), fehlerZeile);
        if (zustand.zurueck) {
          karte.append(el('button', { class: 'neben', type: 'button', text: t('zurueck'), onclick: () => setze(zustand.zurueck) }));
        }
        flaeche.append(karte);
        antragFormular(fehlerZeile);
        return;
      }

      if (zustand.zustand === 'antrag_wartet') {
        karte.append(
          el('div', { class: 'kreisel', 'aria-hidden': 'true' }),
          el('p', { text: t('wartet'), 'aria-live': 'polite' }),
          el('p', { class: 'kennung', text: t('antragKennung', zustand.kennung || '') }),
          el('p', { class: 'hinweis', text: t('antragWartetHinweis') }),
          el('p', { class: 'fehler', text: zustand.netz === false ? t('keinNetz') : zustand.grund ? t(zustand.grund) : '' }),
          el('button', {
            class: 'neben', type: 'button', text: t('abbrechen'),
            onclick: () => { stopp(); antragVerwerfen(); setze({ zustand: 'start' }); },
          }),
        );
        flaeche.append(karte);
        return;
      }

      if (zustand.zustand === 'zugang') {
        karte.append(el('p', { class: 'hinweis', text: t('zugangHinweis') }), el('slot', { name: 'zugang' }), fehlerZeile);
        if (zustand.zurueck) {
          karte.append(el('button', { class: 'neben', type: 'button', text: t('zurueck'), onclick: () => setze(zustand.zurueck) }));
        }
        karte.append(...antragKnopf(), ...lehrerKnopf());
        flaeche.append(karte);
        zugangFormular(fehlerZeile);
        return;
      }

      if (zustand.zustand === 'name') {
        const eingabe = el('input', {
          id: 'name', type: 'text', maxlength: '24', minlength: '2', autocomplete: 'given-name', autocapitalize: 'words',
          enterkeyhint: 'send', placeholder: t('namePlatzhalter'), 'aria-describedby': 'hinweis',
        });
        eingabe.value = zustand.name || '';
        const senden = el('button', { class: 'haupt', type: 'submit', text: t('anfrageSenden') });
        const formular = el('form', {},
          el('label', { for: 'name', text: t('nameFrage') }), eingabe,
          el('p', { class: 'hinweis', id: 'hinweis', text: t('nameHinweis') }), fehlerZeile, senden);
        formular.addEventListener('submit', async (ev) => {
          ev.preventDefault();
          if (beschaeftigt) return;
          const name = eingabe.value.replace(/\s+/g, ' ').trim();
          if ([...name].length < 2 || [...name].length > 24) { fehlerZeile.textContent = t('name'); return; }
          beschaeftigt = true;
          senden.disabled = true;
          try {
            const r = await anfrageSenden(umg, zustand.code, name);
            beschaeftigt = false;
            if (r.zustand === 'frei') return frei(r.name);
            if (r.zustand === 'wartet') { setze({ zustand: 'wartet', code: zustand.code, name: r.name }); nachfragenSchleife(); return; }
            if (r.zustand === 'abgelehnt' || r.zustand === 'gesperrt') return setze({ zustand: r.zustand, code: zustand.code });
            fehlerZeile.textContent = t(r.fehler);
          } catch {
            beschaeftigt = false;
            fehlerZeile.textContent = t('keinNetz');
          }
          senden.disabled = false;
        });
        karte.append(formular, ...zugangKnopf(), ...lehrerKnopf());
        flaeche.append(karte);
        setTimeout(() => eingabe.focus(), 50);
        return;
      }

      if (zustand.zustand === 'wartet') {
        karte.append(
          el('div', { class: 'kreisel', 'aria-hidden': 'true' }),
          el('p', { text: t('wartet') + (zustand.name ? ` (${zustand.name})` : ''), 'aria-live': 'polite' }),
          el('p', { class: 'hinweis', text: t('wartetHinweis') }),
          el('p', { class: 'fehler', text: zustand.netz === false ? t('keinNetz') : zustand.grund ? t(zustand.grund) : '' }),
          el('button', {
            class: 'neben', type: 'button', text: t('abbrechen'),
            onclick: () => { stopp(); anfrageVerwerfen(); setze({ zustand: zustand.code ? 'name' : 'start', code: zustand.code }); },
          }),
        );
        flaeche.append(karte);
        return;
      }

      if (zustand.zustand === 'offline') {
        const erneut = el('button', { class: 'haupt', type: 'button', text: t('erneut') });
        erneut.addEventListener('click', async () => {
          erneut.disabled = true;
          try {
            const e = await entscheide(umg);
            if (e.frei) return frei(e.name, e.art);
            setze(e.maske);
            if (e.maske.zustand === 'wartet') nachfragenSchleife();
            if (e.maske.zustand === 'antrag_wartet') antragSchleife();
          } catch { erneut.disabled = false; }
        });
        karte.append(el('p', { text: t('keinNetz') }), erneut, ...zugangKnopf(), ...lehrerKnopf());
        flaeche.append(karte);
        return;
      }

      // start, abgelehnt, gesperrt
      const text = zustand.zustand === 'abgelehnt' ? t('abgelehnt') : zustand.zustand === 'gesperrt' ? t('gesperrt') : t('nurMitEinladung');
      karte.append(el('p', { text }), fehlerZeile, ...zugangKnopf(), ...antragKnopf(), ...lehrerKnopf());
      flaeche.append(karte);
    }

    /**
     * Formular „Mit Zugang anmelden“. Es liegt bewusst im normalen DOM (in die Karte eingeblendet über <slot>), damit
     * der Schlüsselbund des Browsers Anmeldename und Passwort erkennt und sich merkt. Darum Stil direkt am Element
     * (die Regeln im Schatten gelten hier nicht). Kein GET: Das Passwort kann nie in die Adresse geraten.
     */
    const FELD = 'display:block;width:100%;box-sizing:border-box;font:inherit;font-size:18px;line-height:1.3;'
      + 'padding:12px;margin:0 0 8px;border:2px solid var(--linie,#9aa7b4);border-radius:10px;'
      + 'background:var(--flaeche2,#fff);color:var(--text,#1b1b1b);'
      + 'min-height:0;user-select:text;-webkit-user-select:text;';
    const MARKE = 'display:block;font-weight:600;margin:4px 0 6px;color:var(--text,#1b1b1b);font-size:16px;';
    const KNOPF = 'display:block;width:100%;margin:12px 0 0;padding:12px 16px;border:0;border-radius:10px;'
      + 'background:var(--akzent,#1f6feb);color:var(--flaeche,#fff);font:inherit;font-weight:600;font-size:17px;'
      + 'cursor:pointer;min-height:0;';
    const neu = (tag, eig, stil) => {
      const e = el(tag, eig);
      if (stil) e.style.cssText = stil;
      return e;
    };

    function zugangFormular(fehlerZeile) {
      const feld = FELD;
      const marke = MARKE;
      const name = neu('input', {
        id: 'werkbank-tor-kennung', name: 'username', type: 'text', autocomplete: 'username', autocapitalize: 'none',
        autocorrect: 'off', spellcheck: 'false', maxlength: '24', enterkeyhint: 'next', required: '',
      }, feld);
      name.value = zustand.kennung || '';
      name.addEventListener('input', () => { zustand.kennung = name.value; }); // bleibt beim Sprachwechsel
      const passwort = neu('input', {
        id: 'werkbank-tor-passwort', name: 'password', type: 'password', autocomplete: 'current-password',
        autocapitalize: 'none', autocorrect: 'off', spellcheck: 'false', maxlength: '64', enterkeyhint: 'go', required: '',
      }, feld);
      const senden = neu('button', { type: 'submit', text: t('anmeldenKnopf') }, KNOPF);
      const formular = neu('form', { method: 'post', action: '#', slot: 'zugang', novalidate: '' }, 'display:block;margin:0;');
      formular.append(
        neu('label', { for: 'werkbank-tor-kennung', text: t('anmeldename') }, marke), name,
        neu('label', { for: 'werkbank-tor-passwort', text: t('passwort') }, marke), passwort, senden);
      formular.addEventListener('submit', async (ev) => {
        ev.preventDefault();
        if (beschaeftigt) return;
        if (!name.value.trim() || !passwort.value.trim()) { fehlerZeile.textContent = t('zugang_eingabe'); return; }
        beschaeftigt = true;
        senden.disabled = true;
        fehlerZeile.textContent = '';
        try {
          const r = await zugangAnmelden(umg, name.value, passwort.value);
          if (r.ok) { beschaeftigt = false; return frei(r.name, r.art); }
          fehlerZeile.textContent = t(r.fehler);
          passwort.value = '';
          passwort.focus();
        } catch {
          fehlerZeile.textContent = t('keinNetz');
        }
        beschaeftigt = false;
        senden.disabled = false;
      });
      wirt.append(formular);
      setTimeout(() => (name.value ? passwort : name).focus(), 50);
    }

    /** Formular „Zugang beantragen“ (wie oben im normalen DOM; neues Passwort für den Schlüsselbund). */
    function antragFormular(fehlerZeile) {
      const feld = (id, typ, extra = {}) => neu('input', {
        id, type: typ, autocapitalize: typ === 'password' ? 'none' : 'words', autocorrect: 'off', spellcheck: 'false', ...extra,
      }, FELD);
      const name = feld('werkbank-tor-antrag-name', 'text', { name: 'name', autocomplete: 'name', maxlength: '40', enterkeyhint: 'next' });
      const pw1 = feld('werkbank-tor-antrag-pw1', 'password', { name: 'new-password', autocomplete: 'new-password', maxlength: '64', enterkeyhint: 'next' });
      const pw2 = feld('werkbank-tor-antrag-pw2', 'password', { name: 'new-password-2', autocomplete: 'new-password', maxlength: '64', enterkeyhint: 'next' });
      const notiz = feld('werkbank-tor-antrag-notiz', 'text', { name: 'notiz', autocomplete: 'off', maxlength: '40', enterkeyhint: 'send' });
      name.value = zustand.name || '';
      notiz.value = zustand.notiz || '';
      name.addEventListener('input', () => { zustand.name = name.value; });
      notiz.addEventListener('input', () => { zustand.notiz = notiz.value; });
      const senden = neu('button', { type: 'submit', text: t('antragSenden') }, KNOPF);
      const formular = neu('form', { method: 'post', action: '#', slot: 'zugang', novalidate: '' }, 'display:block;margin:0;');
      const marke = (fuer, text) => neu('label', { for: fuer, text }, MARKE);
      formular.append(
        marke(name.id, t('antragName')), name,
        marke(pw1.id, t('passwort')), pw1,
        marke(pw2.id, t('antragPasswort2')), pw2,
        marke(notiz.id, t('antragNotiz')), notiz, senden);
      formular.addEventListener('submit', async (ev) => {
        ev.preventDefault();
        if (beschaeftigt) return;
        const n = name.value.replace(/\s+/g, ' ').trim();
        const laenge = [...pw1.value.trim()].length;
        let fehler = null;
        if ([...n].length < 2 || [...n].length > 40) fehler = 'antrag_name';
        else if (laenge < 8 || laenge > 64) fehler = 'antrag_passwort';
        else if (pw1.value !== pw2.value) fehler = 'antrag_ungleich';
        else if ([...notiz.value.trim()].length > 40) fehler = 'antrag_notiz';
        if (fehler) { fehlerZeile.textContent = t(fehler); return; }
        beschaeftigt = true;
        senden.disabled = true;
        fehlerZeile.textContent = '';
        try {
          const r = await antragStellen(umg, n, pw1.value, notiz.value);
          beschaeftigt = false;
          if (r.zustand === 'beantragt') {
            setze({ zustand: 'antrag_wartet', kennung: r.kennung, name: r.name, grund: null });
            antragSchleife();
            return;
          }
          fehlerZeile.textContent = t(r.fehler);
        } catch {
          beschaeftigt = false;
          fehlerZeile.textContent = t('keinNetz');
        }
        senden.disabled = false;
      });
      wirt.append(formular);
      setTimeout(() => name.focus(), 50);
    }

    zeichne();
    if (zustand.zustand === 'wartet') nachfragenSchleife();
    if (zustand.zustand === 'antrag_wartet') antragSchleife();
  });
}
