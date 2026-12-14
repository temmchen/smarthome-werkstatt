// Demo auf der Startseite: eine Musterstation zeigt auf Knopfdruck, was zu tun ist (kein Selbststart).
// Karten wandern mit einem Zeiger in die Felder, danach wird geprüft und die Auflösung gezeigt.

const TX = {
  ober: { de: 'Demo', fr: 'Démo' },
  titel: { de: 'So läuft eine Station ab', fr: 'Déroulement d’un poste' },
  text: {
    de: 'Starte die Demo: Die Musterstation zeigt Schritt für Schritt, wie du in Home, Building und Regelungstechnik arbeitest.',
    fr: 'Lance la démo : le poste modèle montre pas à pas comment tu travailles dans Home, Building et Régulation.',
  },
  pause: { de: 'Anhalten', fr: 'Pause' },
  weiter: { de: 'Weiter', fr: 'Continuer' },
  start: { de: '▶ Demo starten', fr: '▶ Lancer la démo' },
  neu: { de: 'Von vorn', fr: 'Recommencer' },
  station: { de: 'Musterstation · Zuordnen · 4 Punkte', fr: 'Poste modèle · Associer · 4 points' },
  frage: { de: 'Wer misst, wer stellt, wer entscheidet?', fr: 'Qui mesure, qui agit, qui décide ?' },
  auftrag: {
    de: 'Ordne jedes Gerät seiner Rolle zu: Sensor, Aktor oder Regel- und Steuergerät.',
    fr: 'Associe chaque appareil à son rôle : capteur, actionneur ou appareil de régulation et de commande.',
  },
  vorrat: { de: 'Vorrat', fr: 'Réserve' },
  pruefen: { de: 'Prüfen', fr: 'Vérifier' },
  urteil: { de: '3 von 4 richtig', fr: '3 sur 4 corrects' },
  aufl: { de: 'Auflösung', fr: 'Correction' },
  grund: {
    de: 'Raumtemperaturregler → Regel- und Steuergerät: Er vergleicht Sollwert und Istwert und gibt die Stellgröße aus. Er bewegt selbst nichts.',
    fr: 'Régulateur de température ambiante → appareil de régulation et de commande : il compare la consigne et la valeur mesurée et délivre la grandeur réglante. Il ne déplace rien lui-même.',
  },
};
const ZIELE = [
  { id: 'sensor', t: { de: 'Sensor', fr: 'Capteur' } },
  { id: 'aktor', t: { de: 'Aktor', fr: 'Actionneur' } },
  { id: 'regler', t: { de: 'Regel- und Steuergerät', fr: 'Régulation et commande' } },
];
const KARTEN = [
  { id: 'k1', t: { de: 'CO₂-Fühler', fr: 'Sonde de CO₂' }, nach: 'sensor', ok: true },
  { id: 'k2', t: { de: 'Stellantrieb Heizkreis', fr: 'Servomoteur du circuit de chauffage' }, nach: 'aktor', ok: true },
  { id: 'k3', t: { de: 'Raumtemperaturregler', fr: 'Régulateur de température ambiante' }, nach: 'aktor', ok: false },
  { id: 'k4', t: { de: 'Präsenzmelder', fr: 'Détecteur de présence' }, nach: 'sensor', ok: true },
];
const SCHRITTE = [
  { t: { de: 'Auftrag lesen', fr: 'Lire la consigne' }, s: { de: 'Oben steht, was zuzuordnen ist.', fr: 'En haut figure ce qu’il faut associer.' } },
  { t: { de: 'Karten legen', fr: 'Placer les cartes' }, s: { de: 'Karte ziehen – oder Karte antippen und dann das Feld antippen.', fr: 'Glisser la carte – ou toucher la carte puis la zone.' } },
  { t: { de: 'Prüfen', fr: 'Vérifier' }, s: { de: 'Der erste Versuch zählt für das Ergebnis.', fr: 'Le premier essai compte pour le résultat.' } },
  { t: { de: 'Auflösung lesen', fr: 'Lire la correction' }, s: { de: 'Grün ist richtig, rot ist falsch – mit Begründung.', fr: 'Vert = correct, rouge = faux – avec justification.' } },
  { t: { de: 'Ergebnis in Prozent', fr: 'Résultat en pour cent' }, s: { de: 'Je Station, Objekt und Kompetenzfeld.', fr: 'Par poste, objet et domaine de compétence.' } },
];

function e(tag, klasse, ...kinder) {
  const el = document.createElement(tag);
  if (klasse) el.className = klasse;
  for (const k of kinder) if (k != null) el.append(k);
  return el;
}

export function zeichneDemo(ziel, ctx) {
  const T = ctx.T;
  const ruhig = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  let laeuft = false, lauf = 0, aktiv = false;

  const knopfPause = e('button', 'knopf haupt dm-knopf', T(TX.start)); knopfPause.type = 'button';
  const knopfNeu = e('button', 'knopf still dm-knopf', T(TX.neu)); knopfNeu.type = 'button';
  const kopf = e('div', 'dm-kopf',
    e('div', '', e('p', 'ober', T(TX.ober)), e('h2', '', T(TX.titel)), e('p', 'dm-text', T(TX.text))),
    e('div', 'dm-knoepfe', knopfPause, knopfNeu));

  const auftrag = e('div', 'dm-auftrag', e('span', 'dm-marke', T(TX.station)), e('strong', '', T(TX.frage)), e('span', '', T(TX.auftrag)));
  const vorratKarten = e('div', 'dm-karten');
  const vorrat = e('div', 'dm-vorrat', e('span', 'dm-marke', T(TX.vorrat)), vorratKarten);
  const zielEl = {};
  const ziele = e('div', 'dm-ziele', ...ZIELE.map(z => {
    const karten = e('div', 'dm-karten');
    zielEl[z.id] = karten;
    return e('div', 'dm-ziel', e('span', 'dm-zieltitel', T(z.t)), karten);
  }));
  const pruefen = e('span', 'dm-pruefen', T(TX.pruefen));
  const urteil = e('span', 'dm-urteil', e('strong', '', '75 %'), ' ', T(TX.urteil));
  const fuss = e('div', 'dm-fuss', pruefen, urteil);
  const aufl = e('div', 'dm-aufl', e('strong', '', T(TX.aufl) + ' '), T(TX.grund));
  const zeiger = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  zeiger.setAttribute('viewBox', '0 0 24 24'); zeiger.setAttribute('class', 'dm-zeiger'); zeiger.setAttribute('aria-hidden', 'true');
  zeiger.innerHTML = '<path d="M4 2 L4 19 L8.6 14.9 L11.6 21.6 L14.3 20.4 L11.4 13.8 L17.6 13.8 Z"/>';
  const buehne = e('div', 'dm-buehne', auftrag, vorrat, ziele, fuss, aufl, zeiger);
  buehne.setAttribute('aria-hidden', 'true');

  const schrittEl = SCHRITTE.map((s, i) => e('li', 'dm-schritt', e('span', 'dm-nr', String(i + 1)), e('div', '', e('strong', '', T(s.t)), e('span', '', T(s.s)))));
  const liste = e('ol', 'dm-schritte', ...schrittEl);
  const abschnitt = e('section', 'demo', kopf, e('div', 'dm-inhalt', buehne, liste));
  ziel.append(abschnitt);

  const karteEl = {};
  const aufbau = () => {
    vorratKarten.replaceChildren(); for (const z of ZIELE) zielEl[z.id].replaceChildren();
    for (const k of KARTEN) { const el = e('span', 'dm-karte', T(k.t)); karteEl[k.id] = el; vorratKarten.append(el); }
    buehne.classList.remove('dm-geprueft', 'dm-aufgeloest', 'dm-lesen', 'dm-druck');
    zeiger.style.opacity = '0';
    schritt(-1);
  };
  const schritt = n => schrittEl.forEach((el, i) => { el.classList.toggle('an', i === n); el.classList.toggle('fertig', i < n); });
  const lebt = nr => abschnitt.isConnected && nr === lauf;
  const warte = async (ms, nr) => {
    let rest = ms;
    while (rest > 0) { await new Promise(r => setTimeout(r, 60)); if (!lebt(nr)) throw 0; if (laeuft) rest -= 60; }
  };
  const mitte = el => { const r = el.getBoundingClientRect(), b = buehne.getBoundingClientRect(); return [r.left - b.left + r.width / 2, r.top - b.top + r.height / 2]; };
  const zeigerNach = async (el, nr, ms = 700) => {
    const [x, y] = mitte(el);
    zeiger.style.transitionDuration = ms + 'ms'; zeiger.style.opacity = '1';
    zeiger.style.transform = `translate(${x - 4}px, ${y - 2}px)`;
    await warte(ms + 60, nr);
  };
  const lege = async (k, nr) => {
    const el = karteEl[k.id], zielKarten = zielEl[k.nach];
    await zeigerNach(el, nr);
    el.classList.add('dm-gegriffen');
    const vor = el.getBoundingClientRect();
    zielKarten.append(el);
    const nach = el.getBoundingClientRect();
    el.style.transition = 'none';
    el.style.transform = `translate(${vor.left - nach.left}px, ${vor.top - nach.top}px)`;
    el.getBoundingClientRect();
    el.style.transition = 'transform 800ms cubic-bezier(.3,.1,.2,1)';
    el.style.transform = '';
    const [x, y] = mitte(zielKarten.parentElement);
    zeiger.style.transitionDuration = '800ms';
    zeiger.style.transform = `translate(${x - 4}px, ${y + 6}px)`;
    await warte(900, nr);
    el.classList.remove('dm-gegriffen');
    await warte(250, nr);
  };

  const ablauf = async () => {
    const nr = ++lauf;
    aktiv = true; laeuft = true;
    knopfPause.textContent = T(TX.pause); knopfPause.className = 'knopf still dm-knopf'; knopfNeu.hidden = false;
    try {
      {
        aufbau();
        await warte(700, nr);
        schritt(0); buehne.classList.add('dm-lesen');
        await warte(2600, nr);
        buehne.classList.remove('dm-lesen'); schritt(1);
        for (const k of KARTEN) await lege(k, nr);
        schritt(2);
        await zeigerNach(pruefen, nr, 800);
        buehne.classList.add('dm-druck'); await warte(260, nr); buehne.classList.remove('dm-druck');
        buehne.classList.add('dm-geprueft');
        for (const k of KARTEN) karteEl[k.id].classList.add(k.ok ? 'dm-richtig' : 'dm-falsch');
        zeiger.style.opacity = '0';
        await warte(1900, nr);
        schritt(3); buehne.classList.add('dm-aufgeloest');
        await warte(4200, nr);
        schritt(4);
        await warte(2400, nr);
        schrittEl.forEach(el => { el.classList.remove('an'); el.classList.add('fertig'); });
        aktiv = false; laeuft = false; knopfPause.textContent = T(TX.start); knopfPause.className = 'knopf haupt dm-knopf';
      }
    } catch { /* Seite gewechselt oder neu gestartet */ }
  };
  const standbild = () => { // ohne Bewegung: fertiger Zustand
    lauf++; aufbau();
    for (const k of KARTEN) { zielEl[k.nach].append(karteEl[k.id]); karteEl[k.id].classList.add(k.ok ? 'dm-richtig' : 'dm-falsch'); }
    buehne.classList.add('dm-geprueft', 'dm-aufgeloest'); schrittEl.forEach(el => el.classList.add('fertig'));
  };

  knopfPause.onclick = () => {
    if (!aktiv) { if (ruhig) { standbild(); return; } ablauf(); return; }
    laeuft = !laeuft; knopfPause.textContent = T(laeuft ? TX.pause : TX.weiter);
  };
  knopfNeu.onclick = () => { if (ruhig) standbild(); else ablauf(); };
  knopfNeu.hidden = true;
  aufbau();
}
