// Hilfe-Seite der Werkstatt (Route #hilfe): Kurzfassung des Handbuchs, Deutsch und Französisch.
// Kapitel: Schnellstart, Aufbau, Stationen und Bedienung, Wertung, für Lehrkräfte, Stick-Fassung, Fragen.
// Schemata als gezeichnete SVG (keine Bildschirmfotos, damit die Stick-Fassung klein bleibt).
// Gestaltung über css/hilfe.css (Klassen hi-…), Farben nur über die Variablen aus css/app.css.
// Alle Texte gehen über textContent bzw. stammen aus dieser Datei.

const PDF = { de: 'handbuch/Handbuch-Smarthome-Smartbuilding.pdf', fr: 'handbuch/Manuel-Smarthome-Smartbuilding.pdf' };
const ONLINE = 'https://temmchen.github.io/smarthome-werkstatt/';
const D = (de, fr) => ({ de, fr });

function h(tag, eig = {}, ...kinder) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(eig || {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k === 'text') e.textContent = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else e.setAttribute(k, v === true ? '' : v);
  }
  for (const k of kinder.flat()) if (k !== null && k !== undefined && k !== false) e.append(k);
  return e;
}
/** SVG aus einer Zeichenkette dieser Datei (nur eigene Texte, Sonderzeichen maskiert). */
function svg(code, klasse, beschriftung) {
  const box = h('figure', { class: 'hi-bild ' + (klasse || '') });
  box.innerHTML = code;
  const s = box.querySelector('svg');
  if (s) { s.setAttribute('role', 'img'); s.setAttribute('aria-label', beschriftung || ''); }
  if (beschriftung) box.append(h('figcaption', { text: beschriftung }));
  return box;
}
const esc = t => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// ------------------------------------------------------------------ Schemata

function schemaAufbau(T) {
  const k = (x, y, w, t, u, kl) => `<rect x="${x}" y="${y}" width="${w}" height="46" rx="7" class="hi-s-kasten ${kl || ''}"/>` +
    `<text x="${x + w / 2}" y="${y + (u ? 20 : 28)}" class="hi-s-titel">${esc(t)}</text>` + (u ? `<text x="${x + w / 2}" y="${y + 36}" class="hi-s-klein">${esc(u)}</text>` : '');
  const p = (d) => `<path d="${d}" class="hi-s-pfeil" marker-end="url(#hi-spitze)"/>`;
  return `<svg viewBox="0 0 720 250" xmlns="http://www.w3.org/2000/svg">
<defs><marker id="hi-spitze" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10 Z" class="hi-s-spitze"/></marker></defs>
${k(10, 102, 100, T(D('Start', 'Accueil')))}
${k(160, 20, 150, 'Home', T(D('4 Objekte', '4 objets')), 'hi-s-akzent')}
${k(160, 102, 150, 'Building', T(D('8 Objekte', '8 objets')), 'hi-s-akzent')}
${k(160, 184, 150, T(D('Regelungstechnik', 'Régulation')), T(D('Verläufe, Kennlinien', 'Courbes, caractéristiques')), 'hi-s-akzent')}
${k(360, 102, 140, T(D('Objekt', 'Objet')), T(D('Ausgangslage', 'Situation de départ')))}
${k(550, 102, 160, T(D('Stationen', 'Postes')), T(D('Prüfen, Auflösung', 'Vérifier, correction')))}
${k(550, 20, 160, T(D('Theorie', 'Théorie')), T(D('Fragen je Thema', 'Questions par thème')))}
${k(550, 184, 160, T(D('Ergebnis', 'Résultat')), T(D('Prozent, Fehlerliste', 'Pour cent, erreurs')), 'hi-s-gut')}
${p('M110 125 H134 V43 H156')}${p('M110 125 H156')}${p('M134 125 V207 H156')}
${p('M310 43 H335 V125 H356')}${p('M310 125 H356')}<path d="M310 207 H335 V125" class="hi-s-pfeil"/>
${p('M500 125 H546')}${p('M630 148 V180')}${p('M630 66 V97')}
</svg>`;
}

function schemaZuordnen(T) {
  const karte = (x, y, w, kl) => `<rect x="${x}" y="${y}" width="${w}" height="16" rx="3" class="hi-s-karte ${kl || ''}"/>`;
  return `<svg viewBox="0 0 220 130" xmlns="http://www.w3.org/2000/svg">
<rect x="6" y="6" width="208" height="40" rx="5" class="hi-s-vorrat"/>
<text x="14" y="19" class="hi-s-mini">${esc(T(D('VORRAT', 'RÉSERVE')))}</text>
${karte(14, 24, 60)}${karte(80, 24, 48, 'hi-s-gewaehlt')}${karte(134, 24, 70)}
${[0, 1, 2].map(i => `<rect x="${6 + i * 71}" y="56" width="66" height="68" rx="5" class="hi-s-ziel"/>`).join('')}
${karte(12, 78, 54)}${karte(83, 78, 54)}${karte(83, 98, 54)}
<path d="M104 41 C 120 60, 170 60, 180 80" class="hi-s-pfeil hi-s-strich" marker-end="url(#hi-spitze2)"/>
<defs><marker id="hi-spitze2" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 0 L10 5 L0 10 Z" class="hi-s-spitze"/></marker></defs>
</svg>`;
}
function schemaPlan(T) {
  return `<svg viewBox="0 0 220 130" xmlns="http://www.w3.org/2000/svg">
<rect x="6" y="6" width="208" height="118" rx="5" class="hi-s-flaeche"/>
<path d="M18 22 H150 V112 H18 Z M90 22 V112 M90 70 H150" class="hi-s-wand"/>
<path d="M24 104 H200" class="hi-s-bus"/>
<rect x="30" y="34" width="46" height="18" rx="2" class="hi-s-platz"/>
<rect x="100" y="80" width="40" height="18" rx="2" class="hi-s-karte"/>
<rect x="160" y="34" width="44" height="18" rx="2" class="hi-s-platz"/>
<rect x="160" y="70" width="44" height="18" rx="2" class="hi-s-karte"/>
<text x="196" y="118" class="hi-s-mini hi-s-busfarbe" text-anchor="end">${esc(T(D('Bus', 'Bus')))}</text>
</svg>`;
}
function schemaRegelkreis(T) {
  const b = (x, y, w, t) => `<rect x="${x}" y="${y}" width="${w}" height="22" rx="2" class="hi-s-karte"/><text x="${x + w / 2}" y="${y + 14}" class="hi-s-block">${esc(T(t))}</text>`;
  const p = d => `<path d="${d}" class="hi-s-pfeil" marker-end="url(#hi-spitze3)"/>`;
  return `<svg viewBox="0 0 220 130" xmlns="http://www.w3.org/2000/svg">
<defs><marker id="hi-spitze3" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 0 L10 5 L0 10 Z" class="hi-s-spitze"/></marker></defs>
<circle cx="26" cy="52" r="7" class="hi-s-summe"/>
${p('M4 52 H17')}${p('M33 52 H42')}
${b(44, 41, 50, D('Regler', 'Régulateur'))}
${p('M94 52 H103')}
${b(105, 41, 52, D('Stellglied', 'Org. réglage'))}
${p('M157 52 H166')}
${b(168, 41, 48, D('Strecke', 'Système'))}
${p('M192 12 V39')}
${p('M192 63 V100 H137')}
${b(85, 89, 50, D('Messglied', 'Org. mesure'))}
${p('M85 100 H26 V61')}
<text x="198" y="22" class="hi-s-mini">z</text><text x="6" y="44" class="hi-s-mini">w</text><text x="34" y="44" class="hi-s-mini">e</text><text x="97" y="36" class="hi-s-mini">y</text><text x="198" y="80" class="hi-s-mini">x</text>
</svg>`;
}
function schemaReihenfolge() {
  return `<svg viewBox="0 0 220 130" xmlns="http://www.w3.org/2000/svg">
<defs><marker id="hi-spitze4" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 0 L10 5 L0 10 Z" class="hi-s-spitze"/></marker></defs>
${[0, 1, 2, 3].map(i => `<rect x="${8 + i * 53}" y="50" width="40" height="30" rx="4" class="${i < 3 ? 'hi-s-karte' : 'hi-s-platz'}"/><text x="${28 + i * 53}" y="44" class="hi-s-mini hi-s-mitte">${i + 1}</text>` +
    (i ? `<path d="M${50 + (i - 1) * 53} 65 H${6 + i * 53}" class="hi-s-pfeil" marker-end="url(#hi-spitze4)"/>` : '')).join('')}
</svg>`;
}
function schemaMc() {
  return `<svg viewBox="0 0 220 130" xmlns="http://www.w3.org/2000/svg">
<rect x="8" y="10" width="204" height="18" rx="3" class="hi-s-flaeche"/>
${['A', 'B', 'C', 'D'].map((b, i) => `<rect x="8" y="${36 + i * 22}" width="204" height="18" rx="3" class="hi-s-antwort ${i === 1 ? 'hi-s-gewaehlt' : ''}"/><text x="18" y="${49 + i * 22}" class="hi-s-mini">${b}</text>`).join('')}
</svg>`;
}
function schemaKurve(T) {
  return `<svg viewBox="0 0 220 130" xmlns="http://www.w3.org/2000/svg">
<rect x="6" y="6" width="208" height="118" rx="5" class="hi-s-flaeche"/>
<path d="M26 16 V110 H208" class="hi-s-achse"/>
<path d="M26 62 H208" class="hi-s-soll"/>
<path d="M26 110 C 50 110, 56 40, 80 52 S 110 66, 130 60 S 170 62, 208 62" class="hi-s-kurve"/>
<text x="204" y="122" class="hi-s-mini" text-anchor="end">t</text>
<text x="34" y="22" class="hi-s-mini">x</text>
<text x="204" y="56" class="hi-s-mini" text-anchor="end">w</text>
<text x="120" y="122" class="hi-s-mini hi-s-mitte">${esc(T(D('Verlauf lesen', 'Lire la courbe')))}</text>
</svg>`;
}

function schemaWertung(T) {
  const k = (x, w, t, u, kl) => `<rect x="${x}" y="20" width="${w}" height="58" rx="7" class="hi-s-kasten ${kl || ''}"/><text x="${x + w / 2}" y="44" class="hi-s-titel">${esc(t)}</text><text x="${x + w / 2}" y="62" class="hi-s-klein">${esc(u)}</text>`;
  const p = x => `<path d="M${x} 49 H${x + 30}" class="hi-s-pfeil" marker-end="url(#hi-spitze5)"/>`;
  return `<svg viewBox="0 0 720 100" xmlns="http://www.w3.org/2000/svg">
<defs><marker id="hi-spitze5" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0 L10 5 L0 10 Z" class="hi-s-spitze"/></marker></defs>
${k(6, 150, T(D('Erster Versuch', 'Premier essai')), T(D('„Prüfen“ zählt', '« Vérifier » compte')), 'hi-s-akzent')}
${p(160)}
${k(194, 150, T(D('Station', 'Poste')), T(D('r von g Punkten', 'r points sur g')))}
${p(348)}
${k(382, 150, T(D('Browser', 'Navigateur')), T(D('nur dieses Gerät', 'cet appareil seul')))}
${p(536)}
${k(570, 144, T(D('Ergebnis', 'Résultat')), T(D('Feld, Objekt, gesamt', 'domaine, objet, total')), 'hi-s-gut')}
</svg>`;
}

// ------------------------------------------------------------------ Bausteine

const absatz = (T, t) => h('p', { text: T(t) });
const liste = (T, punkte, art = 'ul') => h(art, { class: 'hi-liste' }, punkte.map(p => (Array.isArray(p)
  ? h('li', {}, h('strong', { text: T(p[0]) }), ' ', T(p[1])) : h('li', { text: T(p) }))));
const kasten = (T, titel, text, art) => h('aside', { class: 'hi-kasten ' + (art || '') }, h('strong', { text: T(titel) }), h('p', { text: T(text) }));
const tasten = (...t) => t.map((x, i) => [i ? ' + ' : '', h('kbd', { class: 'hi-taste', text: x })]);

function stationsArt(T, titel, text, bild) {
  return h('article', { class: 'hi-art' }, svg(bild, 'hi-art-bild', ''), h('h4', { text: T(titel) }), h('p', { text: T(text) }));
}

// ------------------------------------------------------------------ Kapitel

function kapitel(ctx) {
  const T = ctx.T;
  // Stick-Fassung und lokale Vorschau: alles offen, mit Master. Veröffentlichte Seite: kein Master, Lehrkraft nur „Einladen“.
  const offen = ctx.zugang?.art === 'offen';
  const sz = ctx.daten?.szenarien || [];
  const th = ctx.daten?.theorie || [];
  const nStationen = sz.reduce((n, s) => n + (s.stationen || []).length, 0);
  const nPunkte = sz.reduce((n, s) => n + (s.stationen || []).reduce((m, st) => m + (st.karten || st.glieder || st.fragen || []).length, 0), 0);
  const nFragen = th.reduce((n, t) => n + (t.fragen || []).length, 0);

  return [
    {
      id: 'schnellstart', titel: D('Schnellstart', 'Démarrage rapide'),
      inhalt: () => [
        absatz(T, D('Die Werkstatt läuft im Browser, ohne Installation, auf Rechner, Tablet und Smartphone. Sie ist zweisprachig und passt sich dem Gerät an.',
          'L’atelier fonctionne dans le navigateur, sans installation, sur ordinateur, tablette et smartphone. Il est bilingue et s’adapte à l’appareil.')),
        liste(T, [
          [D('Adresse:', 'Adresse :'), D(ONLINE + ' – im Unterricht über den QR-Code der Lehrkraft.', ONLINE + ' – en classe par le code QR de l’enseignant.')],
          [D('Sprache:', 'Langue :'), D('Knopf DE oder FR oben rechts. Die Wahl bleibt auf dem Gerät gespeichert; beim ersten Besuch gilt die Sprache des Browsers.', 'Bouton DE ou FR en haut à droite. Le choix reste enregistré sur l’appareil ; lors de la première visite, la langue du navigateur s’applique.')],
          [D('Hell oder dunkel:', 'Clair ou sombre :'), D('Knopf rechts neben dem Ergebnisring in der Kopfleiste, drei Stufen der Reihe nach: Auto (folgt dem Gerät), Hell, Dunkel. Die Wahl bleibt im Browser gespeichert.', 'bouton à droite de l’anneau de résultat dans la barre du haut, trois niveaux à tour de rôle : Auto (suit l’appareil), Clair, Sombre. Le choix reste enregistré dans le navigateur.')],
          [D('Anmeldung:', 'Connexion :'), D('auf der veröffentlichten Seite über die Einladung der Klasse (Kapitel „Für Lehrkräfte“). Die Stick-Fassung braucht keine Anmeldung.', 'sur la page publiée par l’invitation de la classe (chapitre « Pour les enseignants »). La version sur clé USB ne demande aucune connexion.')],
        ]),
        h('p', {}, T(D('Zum Einstieg: Auf der Startseite zeigt die Demo „So läuft eine Station ab“ nach einem Klick auf „▶ Demo starten“ in neun Schritten die Bedienung – an einem Beispiel aus dem Auto, das nicht zu den Aufgaben gehört und nicht zählt. Eine Karte liegt dort absichtlich falsch. ',
          'Pour commencer : sur la page d’accueil, après un clic sur « ▶ Lancer la démo », la démo « Déroulement d’un poste » montre la manipulation en neuf étapes – avec un exemple tiré de l’automobile, qui ne fait pas partie des exercices et ne compte pas. Une carte y est placée faux exprès. ')),
          h('a', { href: '#start', text: T(D('Zur Demo auf der Startseite', 'Vers la démo de l’accueil')) })),
        h('ol', { class: 'hi-schritte' },
          [[D('Objekt wählen', 'Choisir un objet'), D('Home oder Building öffnen, ein Objekt wählen und die Ausgangslage lesen.', 'Ouvrir Home ou Building, choisir un objet et lire la situation de départ.')],
            [D('Station bearbeiten', 'Traiter un poste'), D('Karten legen oder Antworten wählen.', 'Placer les cartes ou choisir les réponses.')],
            [D('Prüfen', 'Vérifier'), D('Der erste Versuch zählt. Danach erscheinen die Auflösung und jede Begründung.', 'Le premier essai compte. Ensuite s’affichent la correction et chaque justification.')],
            [D('Ergebnis lesen', 'Lire le résultat'), D('Die Auswertung zeigt, wo noch Punkte fehlen.', 'L’évaluation montre où il manque encore des points.')]]
            .map(([t, x]) => h('li', {}, h('strong', { text: T(t) }), h('span', { text: T(x) })))),
      ],
    },
    {
      id: 'aufbau', titel: D('Aufbau der Werkstatt', 'Structure de l’atelier'),
      inhalt: () => [
        svg(schemaAufbau(T), 'hi-breit', T(D('Vom Start über Objekt und Station zum Ergebnis', 'De l’accueil au résultat, en passant par l’objet et le poste'))),
        h('dl', { class: 'hi-begriffe' }, [
          [D('Start', 'Accueil'), D('Überblick mit dem eigenen Stand in Prozent und den Einstiegen in alle Bereiche.', 'Vue d’ensemble avec son propre niveau en pour cent et les accès à toutes les rubriques.')],
          ['Home', D('Wohngebäude: Einfamilienhaus, Altbau mit Funk, Energiehaus, Mehrfamilienhaus.', 'Bâtiments d’habitation : maison individuelle, maison ancienne équipée par radio, maison à énergie, immeuble collectif.')],
          ['Building', D('Zweckgebäude und Anlagen: Büro, Schule, Sporthalle mit Schwimmbad, Hotel, Werkstatt, Industriehalle, öffentliche Beleuchtung, Tiefgarage.', 'Bâtiments fonctionnels et installations : bureaux, école, hall sportif avec piscine, hôtel, atelier, hall industriel, éclairage public, parking souterrain.')],
          [D('Regelungstechnik', 'Régulation'), D('Regelkreise am Verlauf untersuchen: Sprungantworten, Reglerarten, Heizkurve, Hysterese. Dieser Bereich wird laufend ergänzt.', 'Étudier des boucles de régulation à partir des courbes : réponses indicielles, types de régulateurs, courbe de chauffe, hystérésis. Cette rubrique est complétée au fur et à mesure.')],
          [D('Theorie', 'Théorie'), D(`${nFragen} Auswahlfragen in ${th.length} Themen, jede mit Erklärung. Runden: kurz (10), lang (20), alle, nur die eigenen Fehler, oder nach Stufe.`, `${nFragen} questions à choix dans ${th.length} thèmes, chacune avec explication. Séries : courte (10), longue (20), toutes, uniquement ses erreurs, ou par niveau.`)],
          [D('Wissen', 'Savoir'), D('Gezeichnete Erklärseiten zum Nachschlagen, teils mit Rechnern und Simulator.', 'Pages explicatives illustrées à consulter, en partie avec calculateurs et simulateur.')],
          [D('Ergebnis', 'Résultat'), D('Prozent je Kompetenzfeld, Bereich, Objekt und Thema, dazu die Fehlerliste mit Begründung.', 'Pour cent par domaine de compétence, rubrique, objet et thème, avec la liste des erreurs et leur justification.')],
          [D('Hilfe', 'Aide'), D('Diese Seite.', 'Cette page.')],
          offen
            ? ['Master', D('Bereich für Lehrkräfte: Klasse einladen, Lösungen, Umfang. Nur in der Stick-Fassung und der lokalen Vorschau.', 'Espace enseignants : inviter une classe, solutions, étendue. Seulement dans la version sur clé USB et l’aperçu local.')]
            : [D('Einladen', 'Inviter'), D('Nur für die mit Passkey angemeldete Lehrkraft: Einladung und QR-Code der Klasse zeigen.', 'Seulement pour l’enseignant connecté avec une clé d’accès : afficher l’invitation et le code QR de la classe.')],
        ].map(([t, x]) => h('div', {}, h('dt', { text: T(t) }), h('dd', { text: T(x) })))),
        absatz(T, D(`Zurzeit: ${sz.length} Objekte mit ${nStationen} Stationen und ${nPunkte} Punkten.`, `Actuellement : ${sz.length} objets avec ${nStationen} postes et ${nPunkte} points.`)),
      ],
    },
    {
      id: 'stationen', titel: D('Stationen und Bedienung', 'Postes et utilisation'),
      inhalt: () => [
        absatz(T, D('Jedes Objekt hat zehn Stationen. Oben steht die Ausgangslage (aufklappbar), links die Liste der Stationen mit ihrem Ergebnis, rechts die Arbeitsfläche. Jede Station nennt Kompetenzfeld, Art und Punktzahl.',
          'Chaque objet comporte dix postes. En haut se trouve la situation de départ (dépliable), à gauche la liste des postes avec leur résultat, à droite la surface de travail. Chaque poste indique le domaine de compétence, le type et le nombre de points.')),
        h('div', { class: 'hi-arten' },
          stationsArt(T, D('Zuordnen', 'Associer'), D('Karten aus dem Vorrat in die passenden Felder legen, z. B. Sensor, Aktor, Gewerk oder OSI-Schicht. Einzelne Karten gehören nirgends hin und bleiben im Vorrat.', 'Placer les cartes de la réserve dans les bonnes cases, p. ex. capteur, actionneur, lot technique ou couche OSI. Certaines cartes n’ont pas de place et restent dans la réserve.'), schemaZuordnen(T)),
          stationsArt(T, D('Plan', 'Plan'), D('Geräte auf ihren Platz im Grundriss oder Schema legen. Jeder Platz nimmt genau eine Karte; die Beschriftung unter dem Platz nennt nur den Ort.', 'Placer les appareils à leur emplacement sur le plan ou le schéma. Chaque emplacement reçoit exactement une carte ; l’inscription sous l’emplacement n’indique que le lieu.'), schemaPlan(T)),
          stationsArt(T, D('Regelkreis', 'Boucle de régulation'), D('Die Gegenstände des Objekts auf die Plätze des Regelkreises legen: w, e, Regeleinrichtung, y, Stellglied, Strecke, z, x, Messglied.', 'Placer les éléments de l’objet sur les emplacements de la boucle : w, e, régulateur, y, organe de réglage, système réglé, z, x, organe de mesure.'), schemaRegelkreis(T)),
          stationsArt(T, D('Reihenfolge', 'Ordre'), D('Glieder einer Kette in die richtige Reihenfolge bringen, z. B. den Datenweg ins Haus oder den Ablauf eines Projekts.', 'Mettre les éléments d’une chaîne dans le bon ordre, p. ex. le chemin des données vers la maison ou le déroulement d’un projet.'), schemaReihenfolge()),
          stationsArt(T, D('Auswahlfragen', 'Questions à choix'), D('Vier Antworten je Frage, oft mit Rechnung. Steht „Mehrere Antworten sind richtig“, zählt nur die vollständige Auswahl.', 'Quatre réponses par question, souvent avec calcul. Si « Plusieurs réponses sont correctes » est indiqué, seule la sélection complète compte.'), schemaMc()),
          stationsArt(T, D('Verläufe und Kennlinien', 'Courbes et caractéristiques'), D('In der Regelungstechnik zeigt die Station einen gezeichneten Verlauf oder eine Kennlinie; daraus Regler, Strecke oder Einstellung erkennen.', 'En régulation, le poste montre une courbe ou une caractéristique dessinée ; en déduire le régulateur, le système ou le réglage.'), schemaKurve(T))),
        h('h3', { class: 'hi-unter', text: T(D('Karten legen', 'Placer les cartes')) }),
        h('div', { class: 'hi-wege' },
          h('div', {}, h('strong', { text: T(D('Maus', 'Souris')) }), h('p', { text: T(D('Karte ziehen und über dem Ziel loslassen.', 'Glisser la carte et la relâcher sur la cible.')) })),
          h('div', {}, h('strong', { text: T(D('Finger', 'Doigt')) }), h('p', { text: T(D('Karte antippen (sie wird markiert), dann das Ziel antippen. Ziehen geht ebenfalls.', 'Toucher la carte (elle est marquée), puis toucher la cible. Glisser fonctionne aussi.')) })),
          h('div', {}, h('strong', { text: T(D('Tastatur', 'Clavier')) }), h('p', {}, ...tasten('Tab'), ' ', T(D('zur Karte,', 'jusqu’à la carte,')), ' ', ...tasten(T(D('Eingabe', 'Entrée'))), ' ', T(D('wählt; mit', 'la choisit ; avec')), ' ', ...tasten('Tab'), ' ', T(D('zum Ziel,', 'jusqu’à la cible,')), ' ', ...tasten(T(D('Eingabe', 'Entrée'))), ' ', T(D('legt ab.', 'la dépose.')), ' ', ...tasten('Esc'), ' ', T(D('hebt die Wahl auf.', 'annule le choix.'))))),
        absatz(T, D('Zurücklegen: Karte in den Vorrat ziehen oder „Alles zurücklegen“. Liegt schon eine Karte auf einem Platz, tauschen die beiden.',
          'Retirer : glisser la carte dans la réserve ou « Tout retirer ». Si une carte occupe déjà un emplacement, les deux s’échangent.')),
      ],
    },
    {
      id: 'wertung', titel: D('Wertung', 'Évaluation'),
      inhalt: () => [
        svg(schemaWertung(T), 'hi-breit', T(D('Der erste Versuch wird gespeichert und zusammengezählt', 'Le premier essai est enregistré et additionné'))),
        liste(T, [
          [D('Ein Punkt je Karte, Glied oder Frage.', 'Un point par carte, élément ou question.'), D('Auch eine Karte, die richtig im Vorrat liegen bleibt, zählt.', 'Une carte laissée à juste titre dans la réserve compte aussi.')],
          [D('Der erste Versuch zählt.', 'Le premier essai compte.'), D('„Neu üben“ ist jederzeit möglich, ändert die Wertung aber nicht mehr. In der Theorie zählt die erste Antwort auf jede Frage.', '« Recommencer » est toujours possible, mais ne change plus l’évaluation. En théorie, la première réponse à chaque question compte.')],
          [D('Nach dem Prüfen:', 'Après la vérification :'), D('grün richtig, rot falsch; „Lösung zeigen“ legt die Karten richtig; die Auflösung nennt zu jeder Karte die Begründung und einen Merksatz.', 'vert correct, rouge faux ; « Afficher la solution » place les cartes correctement ; la correction donne la justification de chaque carte et une phrase à retenir.')],
          [D('Prozent:', 'Pour cent :'), D('je Station, Objekt, Bereich, Kompetenzfeld und gesamt. Ab 80 % grün, ab 50 % gelb, darunter rot.', 'par poste, objet, rubrique, domaine de compétence et au total. Vert à partir de 80 %, jaune à partir de 50 %, rouge en dessous.')],
          [D('Fehlerliste:', 'Liste des erreurs :'), D('im Ergebnis jede falsche Karte und Frage mit der richtigen Lösung und der Begründung; druckbar.', 'dans le résultat, chaque carte et question fausse avec la bonne solution et sa justification ; imprimable.')],
        ]),
        kasten(T, D('Gespeichert wird nur im Browser dieses Geräts', 'L’enregistrement se fait uniquement dans le navigateur de cet appareil'),
          D('Nichts geht an einen Server. Auf einem anderen Gerät oder in einem anderen Browser beginnt die Werkstatt neu; Schulrechner löschen den Speicher oft beim Abmelden. Für eine Abgabe das Ergebnis drucken oder als PDF sichern.',
            'Rien n’est envoyé à un serveur. Sur un autre appareil ou dans un autre navigateur, l’atelier recommence à zéro ; les ordinateurs de l’école effacent souvent la mémoire à la déconnexion. Pour un rendu, imprimer le résultat ou l’enregistrer en PDF.'), 'hi-achtung'),
        absatz(T, D('Zurücksetzen: Ergebnis › „Ergebnis löschen“ › „Ja, löschen“. Das löscht alle Wertungen auf diesem Gerät.',
          'Réinitialiser : Résultat › « Effacer le résultat » › « Oui, effacer ». Cela efface toutes les évaluations sur cet appareil.')),
      ],
    },
    {
      id: 'lehrkraefte', titel: D('Für Lehrkräfte', 'Pour les enseignants'),
      inhalt: () => [
        offen ? null : kasten(T, D('Zugang nur auf Einladung', 'Accès uniquement sur invitation'),
          D('Die veröffentlichte Seite ist nur nach Einladung und Freigabe durch Tom BLEYER zugänglich. Sie enthält alles zum Üben, aber keinen Master: keine Lösungen, keinen Umfang. Lösungen gibt es nur in der Stick-Fassung (Masterfassung).',
            'La page publiée n’est accessible que sur invitation et après validation par Tom BLEYER. Elle contient tout pour s’exercer, mais pas de Master : ni solutions, ni étendue. Les solutions se trouvent uniquement dans la version sur clé USB (version maître).'), 'hi-info'),
        absatz(T, D('Die Werkstatt nutzt dieselbe Anmeldung wie die Werkbank Elektrotechnik. Wer dort zugelassen ist, ist es hier auch.',
          'L’atelier utilise la même connexion que l’établi d’électrotechnique. Qui y est accepté l’est aussi ici.')),
        h('ol', { class: 'hi-liste' }, [
          D('Auf der Freigabeseite der Werkbank oder in der App „Werkbank-Zugänge“ eine Einladung für die Klasse anlegen (Bezeichnung, Ablaufdatum).', 'Sur la page de validation de l’établi ou dans l’app « Werkbank-Zugänge », créer une invitation pour la classe (désignation, date d’expiration).'),
          offen
            ? D('Im Bereich Master › „Klasse einladen“ den QR-Code der Einladung zeigen, auf Wunsch groß für den Beamer.', 'Dans Master › « Inviter une classe », afficher le code QR de l’invitation, en grand pour le projecteur si besoin.')
            : D('Auf der Anmeldeseite mit Passkey als Lehrkraft anmelden; dann im Menüpunkt „Einladen“ den QR-Code der Einladung zeigen, auf Wunsch groß für den Beamer.', 'Se connecter comme enseignant avec une clé d’accès sur la page de connexion ; puis, dans la rubrique « Inviter », afficher le code QR de l’invitation, en grand pour le projecteur si besoin.'),
          D('Die Lernenden scannen, geben einen Vornamen oder ein Kürzel ein und warten; die Anfragen auf der Freigabeseite bzw. in „Werkbank-Zugänge“ zulassen.', 'Les élèves scannent, saisissent un prénom ou des initiales et attendent ; accepter les demandes sur la page de validation ou dans « Werkbank-Zugänge ».'),
        ].map(t => h('li', { text: T(t) }))),
        offen ? absatz(T, D('Master zeigt außerdem alle Lösungen (aufklappbar, druckfreundlich) und den Umfang je Objekt; in jeder Station gibt es den Knopf „Lösung ansehen (Lehrkraft)“. Das gibt es nur hier in der Stick-Fassung bzw. der lokalen Vorschau.',
          'Master montre en outre toutes les solutions (dépliables, imprimables) et l’étendue par objet ; chaque poste a le bouton « Voir la solution (enseignant) ». Cela n’existe qu’ici, dans la version sur clé USB ou l’aperçu local.')) : null,
        kasten(T, D('Ehrlicher Hinweis', 'Remarque honnête'), D('Die Anmeldung schützt die veröffentlichte Seite, nicht den Quelltext: Das Repository ist öffentlich und enthält auch die Aufgaben samt Lösungen. Die Werkstatt dient zum Üben, nicht für Prüfungen.', 'La connexion protège la page publiée, pas le code source : le dépôt est public et contient aussi les tâches avec leurs solutions. L’atelier sert à s’exercer, pas aux épreuves.'), 'hi-info'),
      ],
    },
    {
      id: 'stick', titel: D('Stick-Fassung und iPhone', 'Version sur clé USB et iPhone'),
      inhalt: () => [
        absatz(T, D('Die Stick-Fassung ist eine einzige HTML-Datei „Smarthome-Smartbuilding.html“ im Ordner „Programme“ des Schulsticks, mit einer LIESMICH-Datei auf Deutsch und Französisch. Doppelklick genügt: kein Internet, keine Anmeldung, keine Installation, in jedem aktuellen Browser.',
          'La version sur clé USB est un seul fichier HTML « Smarthome-Smartbuilding.html » dans le dossier « Programme » de la clé de l’école, avec un fichier LIESMICH en allemand et en français. Un double-clic suffit : ni Internet, ni connexion, ni installation, dans tout navigateur récent.')),
        liste(T, [
          D('Masterfassung: zu 100 % frei, ohne Anmeldung, mit Master (Lösungen und Umfang). Die Datei liegt nur auf dem Schulstick, nicht im öffentlichen Repository.', 'Version maître : entièrement libre, sans connexion, avec Master (solutions et étendue). Le fichier se trouve uniquement sur la clé de l’école, pas dans le dépôt public.'),
          D('Die Handbücher (Deutsch und Französisch, PDF) liegen im selben Ordner; der Schulstick nimmt sie mit „Programme auf den Stick kopieren“ mit.', 'Les manuels (allemand et français, PDF) se trouvent dans le même dossier ; la clé de l’école les emporte avec « Programme auf den Stick kopieren ».'),
          D('Ergebnisse bleiben im Browser des Rechners, auf dem die Datei geöffnet wurde.', 'Les résultats restent dans le navigateur de l’ordinateur sur lequel le fichier a été ouvert.'),
          D('Am iPhone: Seite in Safari öffnen, Teilen › „Zum Home-Bildschirm“; dann startet die Werkstatt wie eine App.', 'Sur iPhone : ouvrir la page dans Safari, Partager › « Sur l’écran d’accueil » ; l’atelier démarre alors comme une app.'),
          D('iPhone am Monitor oder Beamer: In der App „Schreibtisch“ läuft die Stick-Fassung als Fenster „Smarthome Smartbuilding“, ohne Netz; das iPhone dient als Tastfläche.', 'iPhone sur écran ou projecteur : dans l’app « Schreibtisch », la version sur clé USB s’ouvre comme fenêtre « Smarthome Smartbuilding », sans réseau ; l’iPhone sert de pavé tactile.'),
        ]),
      ],
    },
    {
      id: 'fragen', titel: D('Fragen und Fehlerbehebung', 'Questions et dépannage'),
      inhalt: () => [
        ...[
          [D('Mein Ergebnis ist weg.', 'Mon résultat a disparu.'), D('Anderes Gerät, anderer Browser, privates Fenster oder ein Schulrechner, der beim Abmelden löscht. Die Wertung liegt nur im Browser.', 'Autre appareil, autre navigateur, fenêtre privée ou ordinateur de l’école qui efface à la déconnexion. L’évaluation se trouve uniquement dans le navigateur.')],
          [D('Eine Karte lässt sich nicht ziehen.', 'Une carte ne se laisse pas glisser.'), D('Nach dem Prüfen sind die Karten fest. „Neu üben“ gibt sie wieder frei. Am Tablet: antippen, dann das Ziel antippen.', 'Après la vérification, les cartes sont figées. « Recommencer » les libère. Sur tablette : toucher, puis toucher la cible.')],
          [D('Ich habe mich verklickt und schon geprüft.', 'J’ai vérifié trop vite.'), D('Der erste Versuch bleibt gewertet. Üben geht weiter; ganz neu nur mit „Ergebnis löschen“.', 'Le premier essai reste évalué. On peut continuer à s’exercer ; tout recommencer seulement avec « Effacer le résultat ».')],
          [D('Ich sehe nur die Anmeldemaske.', 'Je ne vois que le masque de connexion.'), D('Den QR-Code der Klasse scannen und auf die Freigabe der Lehrkraft warten, oder mit Zugang und Passwort anmelden.', 'Scanner le code QR de la classe et attendre la validation de l’enseignant, ou se connecter avec identifiant et mot de passe.')],
          [D('Der Bereich Master fehlt.', 'La rubrique Master manque.'), D('Auf der veröffentlichten Seite gibt es keinen Master; die Lehrkraft sieht dort nur „Einladen“. Lösungen und Umfang gibt es in der Stick-Fassung.', 'La page publiée n’a pas de Master ; l’enseignant n’y voit que « Inviter ». Solutions et étendue se trouvent dans la version sur clé USB.')],
          [D('Die Seite bleibt leer oder meldet einen Ladefehler.', 'La page reste vide ou signale une erreur de chargement.'), D('Seite neu laden. Hilft das nicht, einen aktuellen Browser nehmen oder die Stick-Fassung benutzen.', 'Recharger la page. Si cela ne suffit pas, utiliser un navigateur récent ou la version sur clé USB.')],
          [D('Die Sprache stimmt nicht.', 'La langue ne convient pas.'), D('Oben rechts DE oder FR wählen; die Wahl bleibt gespeichert.', 'Choisir DE ou FR en haut à droite ; le choix reste enregistré.')],
        ].map(([f, a]) => h('details', { class: 'hi-frage' }, h('summary', { text: T(f) }), h('p', { text: T(a) }))),
      ],
    },
  ];
}

// ------------------------------------------------------------------ Einstieg

export function zeichneHilfe(el, ctx) {
  const T = ctx.T;
  const stick = globalThis.__WERKSTATT_STICK === true;
  const kap = kapitel(ctx);
  el.replaceChildren();

  // Online liegen die PDFs unter handbuch/, auf dem Stick im selben Ordner wie die HTML-Datei.
  const pdfDatei = (ctx.sp === 'fr' ? PDF.fr : PDF.de).replace(stick ? 'handbuch/' : '', '');
  const pdf = h('a', { class: 'knopf haupt hi-pdf', href: pdfDatei, target: '_blank', rel: 'noopener', text: T(D('Handbuch als PDF öffnen', 'Ouvrir le manuel (PDF)')) });
  const pdfHinweis = stick
    ? h('p', { class: 'hi-pdf-hinweis', text: T(D(`Das PDF liegt im selben Ordner wie diese Datei. Online: ${ONLINE} › Hilfe.`, `Le PDF se trouve dans le même dossier que ce fichier. En ligne : ${ONLINE} › Aide.`)) })
    : null;

  const nav = h('nav', { class: 'hi-nav', 'aria-label': T(D('Kapitel der Hilfe', 'Chapitres de l’aide')) },
    kap.map((k, i) => h('a', {
      href: '#hilfe', class: 'hi-sprung', 'data-ziel': 'hi-' + k.id,
      onclick: e => { e.preventDefault(); document.getElementById('hi-' + k.id)?.scrollIntoView({ behavior: 'smooth', block: 'start' }); },
    }, h('span', { class: 'hi-nr', text: String(i + 1) }), T(k.titel))));

  const wurzel = h('div', { class: 'hi-hilfe' },
    h('div', { class: 'hi-oben' }, nav, h('div', { class: 'hi-pdf-feld' }, pdf, pdfHinweis, stick ? null : h('span', { class: 'hi-pdf-text', text: T(D('ausführlich, mit Bildern, Übersicht aller Objekte und Glossar DE/FR', 'détaillé, avec images, vue d’ensemble des objets et glossaire FR/DE')) }))),
    kap.map((k, i) => h('section', { class: 'hi-kapitel', id: 'hi-' + k.id },
      h('h2', {}, h('span', { class: 'hi-nr', text: String(i + 1) }), T(k.titel)),
      h('div', { class: 'hi-text' }, k.inhalt()))));
  el.append(wurzel);
}
