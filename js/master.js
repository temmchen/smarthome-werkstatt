// Lehrkraft-Ansicht („Master“): Klasse einladen (QR-Codes der Einladungen), Lösungen aller Szenarien und der
// Fragenbank, Umfang. Nur für ctx.zugang.art 'lehrer' oder 'offen' (Tor nicht aktiv, z. B. lokale Vorschau).
// Gestaltung über css/master.css (Klassen m-…), Farben nur über die Variablen aus css/app.css.
// Alle Texte aus Daten und vom Dienst gehen nur über textContent in die Seite.
import { lehrkraftAnmelden, passkeysMoeglich, verwaltungsSitzung, verwaltungsSitzungVergessen, zugangsEinstellung } from './zugang/tor.js';
import { rufe } from './zugang/api.js';
import { qrMatrix, qrSvg } from './zugang/qr.js';

const FREIGABE = 'https://temmchen.github.io/werkbank-elektrotechnik/zugang/';
const SOFTWARE = 'smarthome';

/** Nur Einladungen dieser Werkstatt (Dienst 1.3.0: Feld `software`; ohne Feld = nur Elektrotechnik). */
const fuerWerkstatt = (e) => Array.isArray(e.software) && e.software.includes(SOFTWARE);
const LEHRKRAFT = new Set(['lehrer', 'offen']);
const REITER = ['einladen', 'loesungen', 'umfang'];

const FELDER = {
  sensorik: { de: 'Sensorik', fr: 'Capteurs' },
  aktorik: { de: 'Aktorik', fr: 'Actionneurs' },
  gewerke: { de: 'Gewerke', fr: 'Corps de métier' },
  regelung: { de: 'Regelungstechnik', fr: 'Régulation' },
  signale: { de: 'Signale', fr: 'Signaux' },
  osi: { de: 'OSI-Modell', fr: 'Modèle OSI' },
  netz: { de: 'Netzwerk', fr: 'Réseau' },
  medien: { de: 'Übertragungsmedien', fr: 'Supports de transmission' },
  bus: { de: 'Bussysteme', fr: 'Systèmes de bus' },
  energie: { de: 'Energie', fr: 'Énergie' },
  sicherheit: { de: 'Sicherheit', fr: 'Sécurité' },
};
const WELTEN = { home: 'Smart Home', building: 'Smart Building' };
const ARTEN = {
  zuordnen: { de: 'Zuordnen', fr: 'Associer' },
  plan: { de: 'Plan', fr: 'Plan' },
  reihenfolge: { de: 'Reihenfolge', fr: 'Ordre' },
  mc: { de: 'Auswahlfragen', fr: 'QCM' },
};
const STUFEN = {
  1: { de: 'Stufe 1 – wissen', fr: 'Niveau 1 – savoir' },
  2: { de: 'Stufe 2 – verstehen', fr: 'Niveau 2 – comprendre' },
  3: { de: 'Stufe 3 – anwenden', fr: 'Niveau 3 – appliquer' },
};
// Feste Plätze der Vorlage Regelkreis (docs/SCHEMA.md)
const REGELKREIS = {
  w: { de: 'Führungsgröße w', fr: 'Grandeur de consigne w' },
  e: { de: 'Regeldifferenz e', fr: 'Écart de réglage e' },
  regler: { de: 'Regeleinrichtung', fr: 'Régulateur' },
  y: { de: 'Stellgröße y', fr: 'Grandeur réglante y' },
  stellglied: { de: 'Stellglied', fr: 'Organe de réglage' },
  strecke: { de: 'Regelstrecke', fr: 'Système réglé' },
  z: { de: 'Störgröße z', fr: 'Grandeur perturbatrice z' },
  x: { de: 'Regelgröße x', fr: 'Grandeur réglée x' },
  messglied: { de: 'Messglied', fr: 'Organe de mesure' },
};

let reiter = 'einladen';
const stand = new WeakMap(); // el → Zählnummer der letzten Zeichnung (späte Antworten verwerfen)
let druckVorbereitet = false;

// ------------------------------------------------------------------ Helfer

function h(tag, eig = {}, ...kinder) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(eig)) {
    if (v === undefined || v === null || v === false) continue;
    if (k === 'text') e.textContent = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else e.setAttribute(k, v === true ? '' : v);
  }
  for (const kind of kinder.flat()) if (kind !== null && kind !== undefined && kind !== false) e.append(kind);
  return e;
}

function stilLaden() {
  if (globalThis.__WERKSTATT_STICK) return; // Stick-Fassung: css/master.css steht schon inline
  const href = new URL('../css/master.css', import.meta.url).href;
  if ([...document.querySelectorAll('link[rel="stylesheet"]')].some((l) => l.href === href)) return;
  document.head.append(h('link', { rel: 'stylesheet', href }));
}

function druckVorbereiten() {
  if (druckVorbereitet) return;
  druckVorbereitet = true;
  // Zugeklappte Abschnitte würden nicht gedruckt: vor dem Drucken alle Lösungen aufklappen.
  globalThis.addEventListener('beforeprint', () => {
    for (const d of document.querySelectorAll('.m-loesungen details')) d.open = true;
  });
}

const tx = (ctx, wert) => (wert === null || wert === undefined ? '' : ctx.T(wert));
const liste = (x) => (Array.isArray(x) ? x : []);
const datum = (ctx, ms) => new Date(ms).toLocaleDateString(ctx.sp === 'fr' ? 'fr-LU' : 'de-LU',
  { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'UTC' }); // Abläufe sind Tagesenden in UTC

function einladungsAdresse(code) {
  const u = new URL(globalThis.location.href);
  u.search = '';
  u.hash = '';
  u.searchParams.set('einladung', code);
  return u.href;
}

// ------------------------------------------------------------------ Einstieg

export function zeichneMaster(el, ctx) {
  stilLaden();
  druckVorbereiten();
  const nr = (stand.get(el) || 0) + 1;
  stand.set(el, nr);
  const aktuell = () => stand.get(el) === nr;
  const T = (de, fr) => ctx.T({ de, fr });
  const art = ctx.zugang?.art || '';

  el.replaceChildren();
  const wurzel = h('div', { class: 'm-master' });
  el.append(wurzel);

  if (!LEHRKRAFT.has(art)) {
    wurzel.append(nurLehrkraft(el, ctx, T));
    return;
  }

  const nurEinladen = ctx.nurEinladen === true || art !== 'offen';
  if (nurEinladen) reiter = 'einladen';
  const reiterNamen = {
    einladen: T('Klasse einladen', 'Inviter une classe'),
    loesungen: T('Lösungen', 'Solutions'),
    umfang: T('Umfang', 'Étendue'),
  };
  const nav = h('nav', { class: 'm-nav', 'aria-label': T('Lehrkraft-Bereich', 'Espace enseignant') },
    (nurEinladen ? ['einladen'] : REITER).map((r) => h('button', {
      type: 'button', class: 'm-reiter', 'aria-pressed': String(r === reiter), text: reiterNamen[r],
      onclick: () => { reiter = r; zeichneMaster(el, ctx); },
    })));
  const kopf = h('header', { class: 'm-kopf' },
    h('h2', { class: 'm-titel', text: T('Lehrkraft-Bereich', 'Espace enseignant') }),
    art === 'offen' && h('p', {
      class: 'm-hinweis',
      text: T('Vorschau ohne Anmeldung: Auf dieser Adresse ist das Zugangstor nicht aktiv.',
        'Aperçu sans connexion : la porte d’accès n’est pas active à cette adresse.'),
    }),
    nav);
  wurzel.append(kopf);

  const inhalt = h('div', { class: 'm-inhalt' });
  wurzel.append(inhalt);
  if (reiter === 'einladen') einladen(inhalt, el, ctx, T, art, aktuell);
  else if (reiter === 'loesungen') inhalt.append(loesungen(ctx, T));
  else inhalt.append(umfang(ctx, T));
}

// ------------------------------------------------------------------ Kein Zutritt

function nurLehrkraft(el, ctx, T) {
  const karte = h('section', { class: 'm-karte' },
    h('h2', { class: 'm-titel', text: T('Lehrkraft-Bereich', 'Espace enseignant') }),
    h('p', { text: T('Dieser Bereich ist Lehrkräften vorbehalten. Er enthält die Lösungen aller Stationen.',
      'Cet espace est réservé aux enseignants. Il contient les solutions de toutes les stations.') }));
  if (passkeysMoeglich()) {
    const meldung = h('p', { class: 'm-fehler', 'aria-live': 'polite' });
    const knopf = h('button', { type: 'button', class: 'm-knopf m-haupt', text: T('Als Lehrkraft mit Passkey anmelden', 'Se connecter comme enseignant avec une clé d’accès') });
    knopf.addEventListener('click', async () => {
      knopf.disabled = true;
      meldung.textContent = '';
      const r = await lehrkraftAnmelden();
      knopf.disabled = false;
      if (r.ok) {
        const zugang = { ...ctx.zugang, frei: true, art: 'lehrer' };
        globalThis.dispatchEvent?.(new CustomEvent('werkstatt-zugang', { detail: zugang }));
        zeichneMaster(el, { ...ctx, zugang });
        return;
      }
      meldung.textContent = r.fehler === 'aus' ? T('Das Zugangstor ist hier nicht aktiv.', 'La porte d’accès n’est pas active ici.') : r.text;
    });
    karte.append(knopf, meldung);
  }
  return karte;
}

// ------------------------------------------------------------------ a) Klasse einladen

function erklaerung(T, zusatz = []) {
  return h('section', { class: 'm-karte' },
    h('h3', { text: T('So kommt eine Klasse herein', 'Comment une classe obtient l’accès') }),
    h('ol', { class: 'm-schritte' },
      h('li', { text: T('In der App „Werkbank-Zugänge“ unter „Smarthome Smartbuilding“ eine Einladung anlegen – oder auf der Freigabeseite der Werkbank mit „Gilt für: Smarthome Smartbuilding“ (Bezeichnung = Klasse, Ablaufdatum).',
        'Créer une invitation dans l’app « Werkbank-Zugänge » sous « Smarthome Smartbuilding » – ou sur la page de validation de l’établi avec « Valable pour : Smarthome Smartbuilding » (désignation = classe, date d’expiration).') }),
      h('li', { text: T('Den QR-Code hier oder dort groß zeigen. Die Schüler scannen ihn und geben einen Vornamen oder ein Kürzel ein.',
        'Afficher le code QR en grand ici ou là-bas. Les élèves le scannent et saisissent un prénom ou des initiales.') }),
      h('li', { text: T('Die Anfragen in der App oder auf der Freigabeseite zulassen. Hier erscheinen nur Einladungen, die für diese Werkstatt gelten; ein Zugang der Werkbank allein öffnet die Werkstatt nicht.',
        'Accepter les demandes dans l’app ou sur la page de validation. Seules les invitations valables pour cet atelier apparaissent ici ; un accès à l’établi seul n’ouvre pas l’atelier.') })),
    h('p', {}, h('a', { class: 'm-link', href: FREIGABE, target: '_blank', rel: 'noopener', text: T('Freigabeseite öffnen', 'Ouvrir la page de validation') })),
    zusatz);
}

async function einladen(inhalt, el, ctx, T, art, aktuell) {
  if (art === 'offen') { inhalt.append(erklaerung(T)); return; } // Vorschau: kein Aufruf des Dienstes
  const lade = h('p', { class: 'm-hinweis', text: T('Lade Einladungen …', 'Chargement des invitations …') });
  inhalt.append(lade);
  const einst = await zugangsEinstellung();
  if (!aktuell()) return;
  if (!einst.tor) { inhalt.replaceChildren(erklaerung(T)); return; }

  const ohneSitzung = (hinweis = '') => {
    const zusatz = [];
    if (hinweis) zusatz.push(h('p', { class: 'm-fehler', text: hinweis }));
    if (passkeysMoeglich()) {
      const meldung = h('p', { class: 'm-fehler', 'aria-live': 'polite' });
      const knopf = h('button', { type: 'button', class: 'm-knopf', text: T('Mit Passkey anmelden und Einladungen hier zeigen', 'Se connecter avec une clé d’accès et afficher les invitations ici') });
      knopf.addEventListener('click', async () => {
        knopf.disabled = true;
        const r = await lehrkraftAnmelden();
        knopf.disabled = false;
        if (r.ok) zeichneMaster(el, ctx); else meldung.textContent = r.text;
      });
      zusatz.push(knopf, meldung);
    }
    inhalt.replaceChildren(erklaerung(T, zusatz));
  };

  const token = verwaltungsSitzung(einst.server);
  if (!token) { ohneSitzung(); return; }
  let r;
  try {
    r = await rufe((...a) => globalThis.fetch(...a), einst.server, '/api/verwaltung/uebersicht', {}, { token });
  } catch {
    if (!aktuell()) return;
    inhalt.replaceChildren(erklaerung(T, [h('p', { class: 'm-fehler', text: T('Keine Verbindung zum Zugangsdienst.', 'Pas de connexion au service d’accès.') })]));
    return;
  }
  if (!aktuell()) return;
  if (r.status === 401) {
    verwaltungsSitzungVergessen();
    ohneSitzung(T('Die Sitzung ist abgelaufen. Bitte erneut anmelden.', 'La session a expiré. Merci de vous reconnecter.'));
    return;
  }
  if (r.status !== 200 || !Array.isArray(r.daten.einladungen)) {
    inhalt.replaceChildren(erklaerung(T, [h('p', { class: 'm-fehler', text: T('Die Einladungen ließen sich nicht laden.', 'Impossible de charger les invitations.') })]));
    return;
  }

  const eigene = r.daten.einladungen.filter(fuerWerkstatt);
  const aktiv = eigene.filter((e) => e.zustand === 'offen' || e.zustand === 'geschlossen');
  const andere = eigene.length - aktiv.length;
  const kopf = h('div', { class: 'm-zeile' },
    h('button', { type: 'button', class: 'm-knopf', text: T('Aktualisieren', 'Actualiser'), onclick: () => zeichneMaster(el, ctx) }),
    h('a', { class: 'm-link', href: FREIGABE, target: '_blank', rel: 'noopener', text: T('Freigabeseite (Anfragen zulassen)', 'Page de validation (accepter les demandes)') }));
  inhalt.replaceChildren(kopf);
  if (!aktiv.length) {
    inhalt.append(erklaerung(T, [h('p', { class: 'm-hinweis', text: T('Zurzeit gibt es keine gültige Einladung für diese Werkstatt.', 'Aucune invitation valable pour cet atelier pour le moment.') })]));
  }
  const raster = h('div', { class: 'm-einladungen' });
  for (const e of aktiv) raster.append(einladungsKarte(e, ctx, T));
  inhalt.append(raster);
  if (andere > 0) {
    inhalt.append(h('p', { class: 'm-hinweis', text: T(`${andere} beendete oder abgelaufene Einladung(en) – nur auf der Freigabeseite.`, `${andere} invitation(s) terminée(s) ou expirée(s) – uniquement sur la page de validation.`) }));
  }
}

function einladungsKarte(e, ctx, T) {
  const gaeste = liste(e.gaeste);
  const frei = gaeste.filter((g) => g.zustand === 'frei').length;
  const wartet = gaeste.filter((g) => g.zustand === 'wartet').length;
  const adresse = einladungsAdresse(e.code);
  const qr = h('div', { class: 'm-qr' });
  // Das SVG entsteht nur aus der eigenen Matrix (keine fremden Zeichen darin).
  qr.innerHTML = qrSvg(qrMatrix(adresse), { beschriftung: 'QR-Code' });
  const angaben = [
    `${T('gültig bis', 'valable jusqu’au')} ${datum(ctx, e.bis)}`,
    `${T('zugelassen', 'acceptés')}: ${frei}${e.hoechst ? ` / ${e.hoechst}` : ''}`,
    wartet ? `${T('wartend', 'en attente')}: ${wartet}` : '',
    e.zustand === 'geschlossen' ? T('Anmeldung geschlossen', 'Demandes fermées') : '',
  ].filter(Boolean).join(' · ');
  return h('section', { class: 'm-karte m-einladung' },
    h('h3', { text: e.bezeichnung || '' }),
    h('p', { class: 'm-hinweis', text: angaben }),
    qr,
    h('p', { class: 'm-adresse', text: adresse }),
    h('button', { type: 'button', class: 'm-knopf m-haupt', text: T('Groß zeigen (Beamer)', 'Afficher en grand (projecteur)'), onclick: () => beamer(e, adresse, T) }));
}

function beamer(e, adresse, T) {
  const qr = h('div', { class: 'm-beamer-qr' });
  qr.innerHTML = qrSvg(qrMatrix(adresse), { beschriftung: 'QR-Code' });
  const zu = () => { ebene.remove(); document.removeEventListener('keydown', taste); };
  const taste = (ev) => { if (ev.key === 'Escape') zu(); };
  const ebene = h('div', { class: 'm-beamer', role: 'dialog', 'aria-modal': 'true' },
    h('h2', { text: `${T('Werkstatt Smarthome Smartbuilding', 'Atelier Smarthome Smartbuilding')} – ${e.bezeichnung || ''}` }),
    qr,
    h('p', { class: 'm-beamer-hinweis', text: T('QR-Code scannen, Vornamen eingeben, auf Freigabe warten.', 'Scanner le code QR, saisir le prénom, attendre la validation.') }),
    h('p', { class: 'm-adresse', text: adresse }),
    h('button', { type: 'button', class: 'm-knopf', text: T('Schließen', 'Fermer'), onclick: zu }));
  document.addEventListener('keydown', taste);
  document.body.append(ebene);
  ebene.querySelector('button').focus();
}

// ------------------------------------------------------------------ b) Lösungen

function loesungen(ctx, T) {
  const box = h('div', { class: 'm-loesungen' });
  const alle = (offen) => { for (const d of box.querySelectorAll('details')) d.open = offen; };
  box.append(h('div', { class: 'm-zeile m-nicht-drucken' },
    h('button', { type: 'button', class: 'm-knopf', text: T('Alle aufklappen', 'Tout déplier'), onclick: () => alle(true) }),
    h('button', { type: 'button', class: 'm-knopf', text: T('Alle zuklappen', 'Tout replier'), onclick: () => alle(false) }),
    h('button', { type: 'button', class: 'm-knopf', text: T('Drucken', 'Imprimer'), onclick: () => globalThis.print() })));

  const szenarien = liste(ctx.daten?.szenarien);
  box.append(h('h3', { class: 'm-abschnitt', text: T('Szenarien', 'Scénarios') }));
  if (!szenarien.length) box.append(h('p', { class: 'm-hinweis', text: T('Keine Szenarien geladen.', 'Aucun scénario chargé.') }));
  for (const s of szenarien) {
    const stationen = liste(s.stationen);
    box.append(h('details', { class: 'm-szenario' },
      h('summary', {}, h('span', { class: 'm-sz-titel', text: `${WELTEN[s.welt] || ''} ${s.nr ?? ''} · ${tx(ctx, s.titel)}` }),
        h('span', { class: 'm-hinweis', text: ` (${stationen.length} ${T('Stationen', 'stations')})` })),
      s.lage && h('p', { class: 'm-lage', text: tx(ctx, s.lage) }),
      stationen.map((st, i) => station(st, i, ctx, T))));
  }

  const theorie = liste(ctx.daten?.theorie);
  box.append(h('h3', { class: 'm-abschnitt', text: T('Fragenbank', 'Banque de questions') }));
  if (!theorie.length) box.append(h('p', { class: 'm-hinweis', text: T('Keine Fragenbank geladen.', 'Aucune banque de questions chargée.') }));
  for (const th of theorie) {
    const fragen = liste(th.fragen);
    box.append(h('details', { class: 'm-szenario' },
      h('summary', {}, h('span', { class: 'm-sz-titel', text: tx(ctx, th.titel) }),
        h('span', { class: 'm-hinweis', text: ` (${fragen.length} ${T('Fragen', 'questions')} · ${feldName(ctx, th.feld)})` })),
      th.kurz && h('p', { class: 'm-lage', text: tx(ctx, th.kurz) }),
      h('ol', { class: 'm-fragen' }, fragen.map((f) => frage(f, ctx, T, true)))));
  }
  return box;
}

const feldName = (ctx, feld) => (FELDER[feld] ? ctx.T(FELDER[feld]) : String(feld || ''));

function station(st, i, ctx, T) {
  const kopf = h('h4', { class: 'm-st-titel', text: `${i + 1}. ${tx(ctx, st.titel)}` });
  const meta = h('p', { class: 'm-meta', text: `${ARTEN[st.art] ? ctx.T(ARTEN[st.art]) : st.art} · ${feldName(ctx, st.feld)} · ${st.id || ''}` });
  const teile = [kopf, meta,
    h('p', { class: 'm-auftrag' }, h('strong', { text: `${T('Auftrag', 'Consigne')}: ` }), tx(ctx, st.auftrag))];
  if (st.art === 'zuordnen') teile.push(zuordnenLoesung(st, ctx, T));
  else if (st.art === 'plan') teile.push(planLoesung(st, ctx, T));
  else if (st.art === 'reihenfolge') teile.push(reihenfolgeLoesung(st, ctx, T));
  else if (st.art === 'mc') teile.push(h('ol', { class: 'm-fragen' }, liste(st.fragen).map((f) => frage(f, ctx, T, false))));
  if (st.hinweis) teile.push(h('p', { class: 'm-merksatz' }, h('strong', { text: `${T('Merksatz', 'À retenir')}: ` }), tx(ctx, st.hinweis)));
  return h('article', { class: 'm-station' }, teile);
}

function tabelle(kopfzeile, zeilen) {
  return h('table', { class: 'm-tabelle' },
    h('thead', {}, h('tr', {}, kopfzeile.map((k) => h('th', { scope: 'col', text: k })))),
    h('tbody', {}, zeilen.map((z) => h('tr', { class: z.klasse || null }, z.zellen.map((c) => h('td', { text: c }))))));
}

function zielText(ziel, namen, ctx, T, ablenker) {
  if (ziel === null || ziel === undefined) return ablenker;
  const ids = Array.isArray(ziel) ? ziel : [ziel];
  return ids.map((id) => namen[id] ?? id).join(` ${T('oder', 'ou')} `);
}

function zuordnenLoesung(st, ctx, T) {
  const namen = Object.fromEntries(liste(st.ziele).map((z) => [z.id, tx(ctx, z.t)]));
  const ablenker = T('Ablenker – bleibt im Vorrat', 'Distracteur – reste dans la réserve');
  return tabelle([T('Karte', 'Carte'), T('Ziel', 'Cible'), T('Begründung', 'Justification')],
    liste(st.karten).map((k) => ({
      klasse: k.ziel === null ? 'm-ablenker' : null,
      zellen: [tx(ctx, k.t), zielText(k.ziel, namen, ctx, T, ablenker), tx(ctx, k.warum)],
    })));
}

function planLoesung(st, ctx, T) {
  const namen = {};
  if (st.plan?.vorlage === 'regelkreis') {
    for (const [id, t] of Object.entries(REGELKREIS)) namen[id] = ctx.T(t);
  }
  for (const p of liste(st.plan?.plaetze)) namen[p.id] = p.t ? `${tx(ctx, p.t)} (${p.id})` : p.id;
  const ablenker = T('Ablenker – bleibt liegen', 'Distracteur – reste à côté');
  return tabelle([T('Karte', 'Carte'), T('Platz', 'Emplacement'), T('Begründung', 'Justification')],
    liste(st.karten).map((k) => ({
      klasse: k.platz === null ? 'm-ablenker' : null,
      zellen: [tx(ctx, k.t), zielText(k.platz, namen, ctx, T, ablenker), tx(ctx, k.warum)],
    })));
}

function reihenfolgeLoesung(st, ctx, T) {
  return h('div', {},
    h('ol', { class: 'm-kette' }, liste(st.glieder).map((g) => h('li', { text: tx(ctx, g.t) }))),
    st.warum && h('p', {}, h('strong', { text: `${T('Begründung', 'Justification')}: ` }), tx(ctx, st.warum)));
}

function frage(f, ctx, T, mitStufe) {
  const richtig = new Set(Array.isArray(f.r) ? f.r : [f.r]);
  return h('li', { class: 'm-frage' },
    mitStufe && STUFEN[f.stufe] && h('span', { class: 'm-meta', text: `${ctx.T(STUFEN[f.stufe])} · ${f.id || ''}` }),
    f.daten && h('p', { class: 'm-daten', text: tx(ctx, f.daten) }),
    h('p', { class: 'm-frage-text', text: tx(ctx, f.f) + (richtig.size > 1 ? ` ${T('(Mehrere Antworten sind richtig.)', '(Plusieurs réponses sont correctes.)')}` : '') }),
    h('ul', { class: 'm-antworten' }, liste(f.a).map((a, i) => h('li', {
      class: richtig.has(i) ? 'm-richtig' : 'm-falsch',
    }, h('span', { class: 'm-marke', text: richtig.has(i) ? T('richtig', 'correct') : T('falsch', 'faux') }), ` ${tx(ctx, a)}`))),
    f.e && h('p', { class: 'm-erklaerung' }, h('strong', { text: `${T('Erklärung', 'Explication')}: ` }), tx(ctx, f.e)));
}

// ------------------------------------------------------------------ c) Umfang

/** Zählt eine Station: { karten, glieder, fragen }. */
function zaehle(st) {
  return {
    karten: st.art === 'zuordnen' || st.art === 'plan' ? liste(st.karten).length : 0,
    glieder: st.art === 'reihenfolge' ? liste(st.glieder).length : 0,
    fragen: st.art === 'mc' ? liste(st.fragen).length : 0,
  };
}

function umfang(ctx, T) {
  const summe = { stationen: 0, karten: 0, glieder: 0, fragen: 0 };
  const alleFelder = new Set();
  const zeilen = liste(ctx.daten?.szenarien).map((s) => {
    const z = { karten: 0, glieder: 0, fragen: 0 };
    const felder = new Set();
    for (const st of liste(s.stationen)) {
      const c = zaehle(st);
      z.karten += c.karten; z.glieder += c.glieder; z.fragen += c.fragen;
      if (st.feld) { felder.add(st.feld); alleFelder.add(st.feld); }
    }
    const n = liste(s.stationen).length;
    summe.stationen += n; summe.karten += z.karten; summe.glieder += z.glieder; summe.fragen += z.fragen;
    return {
      zellen: [`${WELTEN[s.welt] || ''} ${s.nr ?? ''} · ${tx(ctx, s.titel)}`, String(n), String(z.karten), String(z.glieder),
        String(z.fragen), String(z.karten + z.glieder + z.fragen), [...felder].map((f) => feldName(ctx, f)).join(', ')],
    };
  });
  zeilen.push({
    klasse: 'm-summe',
    zellen: [T('Summe', 'Total'), String(summe.stationen), String(summe.karten), String(summe.glieder), String(summe.fragen),
      String(summe.karten + summe.glieder + summe.fragen), `${alleFelder.size} / ${Object.keys(FELDER).length}`],
  });
  const theorie = liste(ctx.daten?.theorie);
  const theorieFragen = theorie.reduce((s, th) => s + liste(th.fragen).length, 0);
  return h('div', { class: 'm-umfang' },
    tabelle([T('Szenario', 'Scénario'), T('Stationen', 'Stations'), T('Karten', 'Cartes'), T('Glieder', 'Éléments'),
      T('Fragen', 'Questions'), T('Punkte', 'Points'), T('Kompetenzfelder', 'Domaines de compétence')], zeilen),
    h('p', { class: 'm-hinweis', text: T('Punkte = Karten + Glieder + Fragen. Karten zählen samt Ablenkern.',
      'Points = cartes + éléments + questions. Les cartes comptent avec les distracteurs.') }),
    h('p', { text: T(`Fragenbank: ${theorieFragen} Fragen in ${theorie.length} Themen.`, `Banque de questions : ${theorieFragen} questions dans ${theorie.length} thèmes.`) }));
}
