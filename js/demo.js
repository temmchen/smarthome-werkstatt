// Demo auf der Startseite: eine Musterstation zeigt auf Knopfdruck, was zu tun ist (kein Selbststart).
// Das Beispiel (Auto) kommt in der Werkstatt bewusst nicht vor; es zeigt nur die Bedienung.

const TX = {
  ober: { de: 'Demo', fr: 'Démo' },
  titel: { de: 'So läuft eine Station ab', fr: 'Déroulement d’un poste' },
  text: {
    de: 'Starte die Demo: Ein Beispiel aus dem Auto zeigt Schritt für Schritt die Bedienung. Es gehört nicht zu den Aufgaben und zählt nicht.',
    fr: 'Lance la démo : un exemple tiré de l’automobile montre pas à pas la manipulation. Il ne fait pas partie des exercices et ne compte pas.',
  },
  pause: { de: 'Anhalten', fr: 'Pause' },
  weiter: { de: 'Weiter', fr: 'Continuer' },
  start: { de: '▶ Demo starten', fr: '▶ Lancer la démo' },
  neu: { de: 'Von vorn', fr: 'Recommencer' },
  bereit: { de: 'Drücke „Demo starten“.', fr: 'Appuie sur « Lancer la démo ».' },
  station: { de: 'Beispiel · Zuordnen · 4 Punkte', fr: 'Exemple · Associer · 4 points' },
  frage: { de: 'Im Auto: Wer misst, wer stellt, wer entscheidet?', fr: 'Dans la voiture : qui mesure, qui agit, qui décide ?' },
  auftrag: {
    de: 'Ordne jedes Teil seiner Rolle zu. Eine Karte gehört nirgends hin.',
    fr: 'Associe chaque élément à son rôle. Une carte n’a sa place nulle part.',
  },
  vorrat: { de: 'Vorrat', fr: 'Réserve' },
  pruefen: { de: 'Prüfen', fr: 'Vérifier' },
  ueben: { de: 'Neu üben', fr: 'Réessayer' },
  urteil: { de: '3 von 4 richtig', fr: '3 sur 4 corrects' },
  urteil2: { de: 'Übung: alles richtig – die Wertung bleibt bei 75 %', fr: 'Exercice : tout est correct – la note reste à 75 %' },
  aufl: { de: 'Auflösung', fr: 'Correction' },
  grund: {
    de: 'Motorsteuergerät → Steuergerät: Es wertet die Messwerte aus und gibt Befehle. Es bewegt selbst nichts. Das Reserverad misst, stellt und entscheidet nichts – es bleibt im Vorrat.',
    fr: 'Calculateur moteur → appareil de commande : il exploite les mesures et donne des ordres. Il ne déplace rien lui-même. La roue de secours ne mesure, n’agit ni ne décide – elle reste dans la réserve.',
  },
  mcStation: { de: 'Beispiel · Auswahlfrage · 1 Punkt', fr: 'Exemple · Question à choix · 1 point' },
  mcFrage: { de: 'Der Regensensor meldet starken Regen. Was macht das Steuergerät?', fr: 'Le capteur de pluie signale une forte pluie. Que fait le calculateur ?' },
  mcGrund: {
    de: 'Richtig: Das Steuergerät gibt dem Aktor (Wischermotor) den Befehl. Der Sensor liefert nur den Messwert.',
    fr: 'Correct : le calculateur donne l’ordre à l’actionneur (moteur d’essuie-glace). Le capteur ne fournit que la mesure.',
  },
  mcUrteil: { de: 'richtig', fr: 'correct' },
  ergTitel: { de: 'Ergebnis dieses Beispiels', fr: 'Résultat de cet exemple' },
  ergText: {
    de: '4 von 5 Punkten. In der Werkstatt siehst du diese Wertung je Station, je Objekt und je Kompetenzfeld.',
    fr: '4 points sur 5. Dans l’atelier, tu vois cette évaluation par poste, par objet et par domaine de compétence.',
  },
};
const ZIELE = [
  { id: 'sensor', t: { de: 'Sensor', fr: 'Capteur' } },
  { id: 'aktor', t: { de: 'Aktor', fr: 'Actionneur' } },
  { id: 'regler', t: { de: 'Steuergerät', fr: 'Appareil de commande' } },
];
const KARTEN = [
  { id: 'k1', t: { de: 'Regensensor', fr: 'Capteur de pluie' }, nach: 'sensor', ok: true },
  { id: 'k2', t: { de: 'Wischermotor', fr: 'Moteur d’essuie-glace' }, nach: 'aktor', ok: true },
  { id: 'k3', t: { de: 'Motorsteuergerät', fr: 'Calculateur moteur' }, nach: 'aktor', ok: false },
  { id: 'k4', t: { de: 'Raddrehzahlfühler', fr: 'Capteur de vitesse de roue' }, nach: 'sensor', ok: true },
  { id: 'k5', t: { de: 'Reserverad', fr: 'Roue de secours' }, nach: null },
];
const WAHL = [
  { t: { de: 'Es misst den Regen noch einmal selbst.', fr: 'Il mesure lui-même la pluie une seconde fois.' } },
  { t: { de: 'Es schaltet den Wischermotor auf die schnelle Stufe.', fr: 'Il fait passer le moteur d’essuie-glace en vitesse rapide.' } },
  { t: { de: 'Es wischt die Scheibe selbst.', fr: 'Il essuie lui-même le pare-brise.' } },
];
const BALKEN = [
  { t: { de: 'Sensoren', fr: 'Capteurs' }, p: 100 },
  { t: { de: 'Aktoren', fr: 'Actionneurs' }, p: 100 },
  { t: { de: 'Steuern und Regeln', fr: 'Commande et régulation' }, p: 50 },
];
const SCHRITTE = [
  { t: { de: 'Auftrag lesen', fr: 'Lire la consigne' }, s: { de: 'Oben steht die Frage und was zuzuordnen ist. Daneben siehst du Art und Punkte der Station.', fr: 'En haut figurent la question et ce qu’il faut associer, ainsi que le type et les points du poste.' } },
  { t: { de: 'Karten ziehen', fr: 'Glisser les cartes' }, s: { de: 'Ziehe eine Karte aus dem Vorrat in das passende Feld.', fr: 'Glisse une carte de la réserve dans la zone qui convient.' } },
  { t: { de: 'Oder antippen', fr: 'Ou toucher' }, s: { de: 'Am Handy: erst die Karte antippen (sie wird markiert), dann das Feld antippen.', fr: 'Sur téléphone : touche d’abord la carte (elle est marquée), puis la zone.' } },
  { t: { de: 'Nicht jede Karte passt', fr: 'Cartes en trop' }, s: { de: 'Manche Karten gehören nirgends hin. Sie bleiben im Vorrat.', fr: 'Certaines cartes n’ont leur place nulle part. Elles restent dans la réserve.' } },
  { t: { de: 'Prüfen', fr: 'Vérifier' }, s: { de: 'Erst prüfen, wenn du fertig bist: Der erste Versuch zählt für das Ergebnis.', fr: 'Ne vérifie que lorsque tu as terminé : le premier essai compte pour le résultat.' } },
  { t: { de: 'Auflösung lesen', fr: 'Lire la correction' }, s: { de: 'Grün ist richtig, rot ist falsch. Die Begründung erklärt jeden Fehler.', fr: 'Vert = correct, rouge = faux. La justification explique chaque erreur.' } },
  { t: { de: 'Neu üben', fr: 'S’exercer à nouveau' }, s: { de: 'Du darfst die Station wiederholen. Das ist Übung – die Wertung des ersten Versuchs bleibt.', fr: 'Tu peux refaire le poste. C’est un exercice – la note du premier essai reste.' } },
  { t: { de: 'Auswahlfrage', fr: 'Question à choix' }, s: { de: 'Andere Stationen fragen direkt: Antwort wählen, dann prüfen.', fr: 'D’autres postes posent une question directe : choisir la réponse, puis vérifier.' } },
  { t: { de: 'Ergebnis in Prozent', fr: 'Résultat en pour cent' }, s: { de: 'Unter „Ergebnis“ siehst du Prozent je Objekt und Kompetenzfeld – und wo noch Punkte fehlen.', fr: 'Sous « Résultat », tu vois les pour cent par objet et par domaine – et où il manque des points.' } },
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
  const knopfNeu = e('button', 'knopf still dm-knopf', T(TX.neu)); knopfNeu.type = 'button'; knopfNeu.hidden = true;
  const kopf = e('div', 'dm-kopf',
    e('div', '', e('p', 'ober', T(TX.ober)), e('h2', '', T(TX.titel)), e('p', 'dm-text', T(TX.text))),
    e('div', 'dm-knoepfe', knopfPause, knopfNeu));

  // Ansicht 1: Zuordnen
  const auftrag = e('div', 'dm-auftrag', e('span', 'dm-marke', T(TX.station)), e('strong', '', T(TX.frage)), e('span', '', T(TX.auftrag)));
  const vorratKarten = e('div', 'dm-karten');
  const vorrat = e('div', 'dm-vorrat', e('span', 'dm-marke', T(TX.vorrat)), vorratKarten);
  const zielEl = {}, zielKasten = {};
  const ziele = e('div', 'dm-ziele', ...ZIELE.map(z => {
    const karten = e('div', 'dm-karten');
    zielEl[z.id] = karten;
    return (zielKasten[z.id] = e('div', 'dm-ziel', e('span', 'dm-zieltitel', T(z.t)), karten));
  }));
  const pruefen = e('span', 'dm-pruefen', T(TX.pruefen));
  const ueben = e('span', 'dm-zweit', T(TX.ueben));
  const urteilText = document.createTextNode(T(TX.urteil));
  const urteil = e('span', 'dm-urteil', e('strong', '', '75 %'), ' ', urteilText);
  const fuss = e('div', 'dm-fuss', pruefen, ueben, urteil);
  const aufl = e('div', 'dm-aufl', e('strong', '', T(TX.aufl) + ' '), T(TX.grund));
  const sichtA = e('div', 'dm-sicht', auftrag, vorrat, ziele, fuss, aufl);

  // Ansicht 2: Auswahlfrage
  const wahlEl = WAHL.map(w => e('div', 'dm-wahl', e('span', 'dm-punkt'), e('span', '', T(w.t))));
  const pruefen2 = e('span', 'dm-pruefen', T(TX.pruefen));
  const urteil2 = e('span', 'dm-urteil', e('strong', 'gut', '1/1'), ' ', T(TX.mcUrteil));
  const aufl2 = e('div', 'dm-aufl gut', e('strong', '', T(TX.aufl) + ' '), T(TX.mcGrund));
  const sichtB = e('div', 'dm-sicht', e('div', 'dm-auftrag', e('span', 'dm-marke', T(TX.mcStation)), e('strong', '', T(TX.mcFrage))),
    e('div', 'dm-wahlen', ...wahlEl), e('div', 'dm-fuss', pruefen2, urteil2), aufl2);

  // Ansicht 3: Ergebnis
  const ring = e('div', 'dm-ring', e('strong', '', '80 %'));
  const balkenEl = BALKEN.map(b => { const f = e('i'); return { f, p: b.p, el: e('div', 'dm-balken', e('span', '', T(b.t)), e('div', 'dm-bahn', f), e('b', '', b.p + ' %')) }; });
  const sichtC = e('div', 'dm-sicht dm-erg', e('div', 'dm-ergkopf', ring, e('div', '', e('strong', '', T(TX.ergTitel)), e('span', '', T(TX.ergText)))),
    e('div', 'dm-balkenliste', ...balkenEl.map(b => b.el)));

  const zeiger = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  zeiger.setAttribute('viewBox', '0 0 24 24'); zeiger.setAttribute('class', 'dm-zeiger'); zeiger.setAttribute('aria-hidden', 'true');
  zeiger.innerHTML = '<path d="M4 2 L4 19 L8.6 14.9 L11.6 21.6 L14.3 20.4 L11.4 13.8 L17.6 13.8 Z"/>';
  const zeile = e('p', 'dm-zeile', T(TX.bereit));
  const buehne = e('div', 'dm-buehne', sichtA, sichtB, sichtC, zeiger);
  buehne.setAttribute('aria-hidden', 'true');

  const schrittEl = SCHRITTE.map((s, i) => e('li', 'dm-schritt', e('span', 'dm-nr', String(i + 1)), e('strong', '', T(s.t))));
  const liste = e('ol', 'dm-schritte', ...schrittEl);
  const abschnitt = e('section', 'demo', kopf, e('div', 'dm-inhalt', e('div', 'dm-links', buehne, zeile), liste));
  ziel.append(abschnitt);

  const karteEl = {};
  const sicht = s => { for (const x of [sichtA, sichtB, sichtC]) x.hidden = x !== s; };
  const schritt = n => {
    schrittEl.forEach((el, i) => { el.classList.toggle('an', i === n); el.classList.toggle('fertig', i < n); });
    zeile.textContent = n < 0 ? T(TX.bereit) : (n + 1) + ' · ' + T(SCHRITTE[n].s);
    zeile.classList.toggle('an', n >= 0);
  };
  const aufbau = () => {
    vorratKarten.replaceChildren(); for (const z of ZIELE) { zielEl[z.id].replaceChildren(); zielKasten[z.id].classList.remove('dm-wahlziel'); }
    for (const k of KARTEN) { const el = e('span', 'dm-karte', T(k.t)); karteEl[k.id] = el; vorratKarten.append(el); }
    buehne.className = 'dm-buehne';
    urteilText.textContent = T(TX.urteil);
    wahlEl.forEach(w => { w.className = 'dm-wahl'; });
    ring.style.setProperty('--p', '0'); balkenEl.forEach(b => { b.f.style.width = '0'; });
    zeiger.style.opacity = '0';
    sicht(sichtA); schritt(-1);
  };
  const lebt = nr => abschnitt.isConnected && nr === lauf;
  const warte = async (ms, nr) => {
    let rest = ms;
    while (rest > 0) { await new Promise(r => setTimeout(r, 60)); if (!lebt(nr)) throw 0; if (laeuft) rest -= 60; }
  };
  const mitte = el => { const r = el.getBoundingClientRect(), b = buehne.getBoundingClientRect(); return [r.left - b.left + r.width / 2, r.top - b.top + r.height / 2]; };
  const zeigerNach = async (el, nr, ms = 700, dy = 0) => {
    const [x, y] = mitte(el);
    zeiger.style.transitionDuration = ms + 'ms'; zeiger.style.opacity = '1';
    zeiger.style.transform = `translate(${x - 4}px, ${y - 2 + dy}px)`;
    await warte(ms + 60, nr);
  };
  const klick = async (nr) => { zeiger.classList.add('dm-klick'); await warte(240, nr); zeiger.classList.remove('dm-klick'); };
  const fliege = (el, zielKarten, ms) => { // Karte umhängen und von der alten Lage aus gleiten lassen
    const vor = el.getBoundingClientRect();
    zielKarten.append(el);
    const nach = el.getBoundingClientRect();
    el.style.transition = 'none';
    el.style.transform = `translate(${vor.left - nach.left}px, ${vor.top - nach.top}px)`;
    el.getBoundingClientRect();
    el.style.transition = `transform ${ms}ms cubic-bezier(.3,.1,.2,1)`;
    el.style.transform = '';
  };
  const ziehe = async (k, nach, nr) => {
    const el = karteEl[k.id];
    await zeigerNach(el, nr);
    el.classList.add('dm-gegriffen');
    await warte(200, nr);
    fliege(el, zielEl[nach], 850);
    const [x, y] = mitte(zielKasten[nach]);
    zeiger.style.transitionDuration = '850ms';
    zeiger.style.transform = `translate(${x - 4}px, ${y + 6}px)`;
    await warte(950, nr);
    el.classList.remove('dm-gegriffen');
    await warte(350, nr);
  };
  const tippe = async (k, nach, nr) => {
    const el = karteEl[k.id];
    await zeigerNach(el, nr); await klick(nr);
    el.classList.add('dm-gewaehlt');
    await warte(1100, nr);
    await zeigerNach(zielKasten[nach], nr, 800, 6);
    zielKasten[nach].classList.add('dm-wahlziel'); await klick(nr);
    fliege(el, zielEl[nach], 350);
    await warte(450, nr);
    el.classList.remove('dm-gewaehlt'); zielKasten[nach].classList.remove('dm-wahlziel');
    await warte(500, nr);
  };
  const druck = async (knopf, nr) => { await zeigerNach(knopf, nr, 800); await klick(nr); knopf.classList.add('dm-druck'); await warte(240, nr); knopf.classList.remove('dm-druck'); };

  const ende = () => {
    schrittEl.forEach(el => { el.classList.remove('an'); el.classList.add('fertig'); });
    aktiv = false; laeuft = false; knopfPause.textContent = T(TX.start); knopfPause.className = 'knopf haupt dm-knopf';
  };
  const ablauf = async () => {
    const nr = ++lauf;
    aktiv = true; laeuft = true;
    knopfPause.textContent = T(TX.pause); knopfPause.className = 'knopf still dm-knopf'; knopfNeu.hidden = false;
    try {
      aufbau();
      await warte(500, nr);
      schritt(0); buehne.classList.add('dm-lesen');
      await warte(4200, nr);
      buehne.classList.remove('dm-lesen');
      schritt(1);
      await warte(900, nr);
      await ziehe(KARTEN[0], 'sensor', nr);
      await ziehe(KARTEN[1], 'aktor', nr);
      schritt(2);
      await warte(1200, nr);
      await tippe(KARTEN[2], 'aktor', nr);
      await ziehe(KARTEN[3], 'sensor', nr);
      schritt(3);
      await zeigerNach(karteEl.k5, nr, 800);
      karteEl.k5.classList.add('dm-bleibt');
      await warte(3200, nr);
      karteEl.k5.classList.remove('dm-bleibt');
      schritt(4);
      await warte(1400, nr);
      await druck(pruefen, nr);
      buehne.classList.add('dm-geprueft');
      for (const k of KARTEN) if (k.nach) karteEl[k.id].classList.add(k.ok ? 'dm-richtig' : 'dm-falsch');
      zeiger.style.opacity = '0';
      await warte(2400, nr);
      schritt(5); buehne.classList.add('dm-aufgeloest');
      await warte(6500, nr);
      schritt(6);
      await warte(1200, nr);
      await druck(ueben, nr);
      buehne.classList.remove('dm-aufgeloest');
      for (const k of KARTEN) karteEl[k.id].classList.remove('dm-richtig', 'dm-falsch');
      await warte(600, nr);
      await ziehe(KARTEN[2], 'regler', nr);
      for (const k of KARTEN) if (k.nach) karteEl[k.id].classList.add('dm-richtig');
      urteilText.textContent = T(TX.urteil2);
      zeiger.style.opacity = '0';
      await warte(3800, nr);
      sicht(sichtB); buehne.classList.remove('dm-geprueft'); schritt(7);
      await warte(3200, nr);
      await zeigerNach(wahlEl[1], nr, 800); await klick(nr);
      wahlEl[1].classList.add('dm-gewaehlt');
      await warte(1000, nr);
      await druck(pruefen2, nr);
      wahlEl[1].classList.add('dm-richtig'); buehne.classList.add('dm-geprueft', 'dm-aufgeloest');
      zeiger.style.opacity = '0';
      await warte(4800, nr);
      sicht(sichtC); buehne.classList.remove('dm-geprueft', 'dm-aufgeloest'); schritt(8);
      await warte(300, nr);
      ring.style.setProperty('--p', '80'); balkenEl.forEach(b => { b.f.style.width = b.p + '%'; });
      await warte(6000, nr);
      ende();
    } catch { /* Seite gewechselt oder neu gestartet */ }
  };
  const standbild = () => { // ohne Bewegung: Endzustand der Zuordnung zeigen
    lauf++; aufbau();
    for (const k of KARTEN) if (k.nach) { zielEl[k.nach].append(karteEl[k.id]); karteEl[k.id].classList.add(k.ok ? 'dm-richtig' : 'dm-falsch'); }
    buehne.classList.add('dm-geprueft', 'dm-aufgeloest'); schrittEl.forEach(el => el.classList.add('fertig'));
    zeile.textContent = T(SCHRITTE[5].s);
  };

  knopfPause.onclick = () => {
    if (!aktiv) { if (ruhig) standbild(); else ablauf(); return; }
    laeuft = !laeuft; knopfPause.textContent = T(laeuft ? TX.pause : TX.weiter);
  };
  knopfNeu.onclick = () => { if (ruhig) standbild(); else ablauf(); };
  aufbau();
}
