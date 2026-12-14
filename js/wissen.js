// Wissen: Erklärseiten mit technischen Zeichnungen (SVG), kurzen Texten und Bedienelementen.
// Jede Seite: { id, feld, titel: {de,fr}, kurz: {de,fr}, zeichne(el, ctx) }.
// Farben nur über die CSS-Variablen der Oberfläche, Klassen mit Vorsatz „w-“.

// ---------------------------------------------------------------- Hilfen

let lauf = 0;
const uid = (p) => `w-${p}-${++lauf}`;
const D = (de, fr) => ({ de, fr });

function esc(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

/** Zahl mit Dezimalkomma; ab fünf Stellen mit schmalem Leerzeichen gegliedert, Minuszeichen typografisch. */
function zahl(v, st = 0) {
  const neg = v < 0 && Math.abs(v) >= 0.5 * Math.pow(10, -st);
  let [g, d] = Math.abs(v).toFixed(st).split('.');
  if (g.length > 4) g = g.replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  return (neg ? '−' : '') + g + (d ? ',' + d : '');
}

const farbe = (n) => (n === 'none' ? 'none' : n.startsWith('url(') ? n : `var(${n})`);
const r1 = (n) => Math.round(n * 10) / 10;

function attr(o) {
  return Object.entries(o)
    .filter(([, v]) => v !== undefined && v !== null && v !== false)
    .map(([k, v]) => `${k}="${esc(v)}"`).join(' ');
}

// SVG-Grundelemente (liefern Zeichenketten)
function tx(x, y, s, o = {}) {
  return `<text ${attr({
    x: r1(x), y: r1(y), 'font-size': o.g || 15, 'text-anchor': o.a || 'start',
    fill: farbe(o.f || '--text'), 'font-weight': o.b ? 600 : undefined,
    'font-style': o.i ? 'italic' : undefined, 'font-family': o.mono ? 'var(--f-mono)' : undefined,
    transform: o.rot ? `rotate(${o.rot} ${r1(x)} ${r1(y)})` : undefined, class: o.k,
  })}>${esc(s)}</text>`;
}
function zeilen(x, y, liste, o = {}) {
  const lh = o.lh || Math.round((o.g || 15) * 1.3);
  return liste.map((s, i) => tx(x, y + i * lh, s, i === 0 && o.erstFett ? { ...o, b: true } : o)).join('');
}
function ln(x1, y1, x2, y2, o = {}) {
  return `<line ${attr({
    x1: r1(x1), y1: r1(y1), x2: r1(x2), y2: r1(y2), stroke: farbe(o.s || '--text'),
    'stroke-width': o.w || 1.5, 'stroke-dasharray': o.d, 'stroke-linecap': o.cap,
  })}/>`;
}
function re(x, y, w, h, o = {}) {
  return `<rect ${attr({
    x: r1(x), y: r1(y), width: r1(w), height: r1(h), rx: o.rx, fill: farbe(o.f || '--flaeche'),
    'fill-opacity': o.op, stroke: o.s === 'none' ? 'none' : farbe(o.s || '--text'), 'stroke-width': o.w || 1.5,
    'stroke-dasharray': o.d, class: o.k,
  })}/>`;
}
function ci(cx, cy, r, o = {}) {
  return `<circle ${attr({
    cx: r1(cx), cy: r1(cy), r: r1(r), fill: farbe(o.f || '--flaeche'), 'fill-opacity': o.op,
    stroke: o.s === 'none' ? 'none' : farbe(o.s || '--text'), 'stroke-width': o.w || 1.5, 'stroke-dasharray': o.d,
  })}/>`;
}
function pa(d, o = {}) {
  return `<path ${attr({
    d, fill: farbe(o.f || 'none'), 'fill-opacity': o.op, stroke: o.s === 'none' ? 'none' : farbe(o.s || '--text'),
    'stroke-width': o.w || 1.5, 'stroke-dasharray': o.d, 'stroke-linejoin': 'round', 'stroke-linecap': o.cap, class: o.k,
  })}/>`;
}
function spitze(x1, y1, x2, y2, s, k) {
  const a = Math.atan2(y2 - y1, x2 - x1);
  const bx = x2 - k * Math.cos(a), by = y2 - k * Math.sin(a);
  const q = k * 0.42;
  return `<polygon points="${r1(x2)},${r1(y2)} ${r1(bx + q * Math.sin(a))},${r1(by - q * Math.cos(a))} ${r1(bx - q * Math.sin(a))},${r1(by + q * Math.cos(a))}" fill="${farbe(s)}"/>`;
}
/** Pfeil von (x1,y1) nach (x2,y2). */
function pf(x1, y1, x2, y2, o = {}) {
  const s = o.s || '--text', k = o.k || 10;
  const a = Math.atan2(y2 - y1, x2 - x1);
  return ln(x1, y1, x2 - k * 0.8 * Math.cos(a), y2 - k * 0.8 * Math.sin(a), { ...o, s }) + spitze(x1, y1, x2, y2, s, k);
}
/** Linienzug mit Pfeilspitze am Ende. */
function pfZug(punkte, o = {}) {
  const s = o.s || '--text', k = o.k || 10;
  const d = punkte.map((p, i) => (i ? 'L' : 'M') + r1(p[0]) + ' ' + r1(p[1])).join(' ');
  const [a, b] = punkte.slice(-2);
  return pa(d, { s, w: o.w || 1.6, d: o.d }) + spitze(a[0], a[1], b[0], b[1], s, k);
}
/** Maßlinie mit Pfeilen an beiden Enden und Text in der Mitte. */
function mass(x1, y1, x2, y2, s, o = {}) {
  const mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
  const f = o.s || '--text2';
  let a = pf(mx, my, x1, y1, { s: f, w: 1, k: 8 }) + pf(mx, my, x2, y2, { s: f, w: 1, k: 8 });
  if (s) a += tx(mx + (o.dx || 0), my + (o.dy ?? -6), s, { a: 'middle', g: o.g || 13, f: o.tf || '--text2', rot: o.rot });
  return a;
}
function schraffur(id, o = {}) {
  const w = o.w || 6;
  return `<pattern id="${id}" patternUnits="userSpaceOnUse" width="${w}" height="${w}" patternTransform="rotate(45)">` +
    `<rect width="${w}" height="${w}" fill="${farbe(o.grund || '--flaeche')}"/>` +
    `<line x1="0" y1="0" x2="0" y2="${w}" stroke="${farbe(o.s || '--text2')}" stroke-width="${o.d || 2}"/></pattern>`;
}
// Adernfarben nach TIA-568 / IEC 60708: Fachinhalt, darum feste Farbwerte mit dunkler Kontur (in beiden Modi erkennbar)
const ADERFARBE = { or: '#EE7A1E', gn: '#2FA04A', bl: '#2D6FD6', br: '#93602F' };
const ADER_KONTUR = '#1B1F24';
const KUPFER = '#C47A3D';
let aderSatz = '';
/** Streifenmuster „weiß mit Farbstrich“ je Farbe; liefert die defs und merkt sich den Satz für aderQuer/aderStreifen. */
function aderMuster() {
  aderSatz = uid('ader');
  return Object.entries(ADERFARBE).map(([k, f]) =>
    `<pattern id="${aderSatz}-${k}" patternUnits="userSpaceOnUse" width="8" height="8" patternTransform="rotate(45)">` +
    `<rect width="8" height="8" fill="#FFFFFF"/><rect width="3.2" height="8" fill="${f}"/></pattern>`).join('');
}
const aderStreifen = (k) => `url(#${aderSatz}-${k})`;
/** Ader im Querschnitt: Isolierung in Normfarbe (weiß mit Farbstrich), Kupferleiter; ohne Farbe ein blanker Beidraht. */
function aderQuer(x, y, r, k, weiss) {
  if (!k) return `<circle cx="${r1(x)}" cy="${r1(y)}" r="${r}" fill="${KUPFER}" stroke="${ADER_KONTUR}" stroke-width="1"/>`;
  return `<circle cx="${r1(x)}" cy="${r1(y)}" r="${r}" fill="${weiss ? aderStreifen(k) : ADERFARBE[k]}" stroke="${ADER_KONTUR}" stroke-width="1.2"/>` +
    `<circle cx="${r1(x)}" cy="${r1(y)}" r="${r1(r * 0.42)}" fill="${KUPFER}" stroke="${ADER_KONTUR}" stroke-width="0.8"/>`;
}
function svg(b, h, inhalt, label, o = {}) {
  return `<svg class="w-svg${o.breit ? ' w-breit' : ''}${o.k ? ' ' + o.k : ''}" viewBox="0 0 ${b} ${h}" role="img" aria-label="${esc(label)}" xmlns="http://www.w3.org/2000/svg">${inhalt}</svg>`;
}

// HTML-Bausteine
const H = {
  p: (s) => `<p class="w-p">${esc(s)}</p>`,
  h: (s) => `<h3 class="w-h">${esc(s)}</h3>`,
  merk: (s) => `<p class="w-merk">${esc(s)}</p>`,
  liste: (a) => `<ul class="w-liste">${a.map((s) => `<li>${esc(s)}</li>`).join('')}</ul>`,
  abb: (svgText, cap, o = {}) =>
    `<figure class="w-abb${o.k ? ' ' + o.k : ''}"${o.id ? ` id="${o.id}"` : ''}><div class="w-scroll"${o.innen ? ` id="${o.innen}"` : ''}>${svgText}</div>${cap ? `<figcaption>${esc(cap)}</figcaption>` : ''}</figure>`,
  tab: (kopf, zeilen, o = {}) =>
    `<div class="w-scroll"><table class="w-tab${o.k ? ' ' + o.k : ''}"${o.id ? ` id="${o.id}"` : ''}>` +
    (o.cap ? `<caption>${esc(o.cap)}</caption>` : '') +
    `<thead><tr>${kopf.map((s) => `<th scope="col">${esc(s)}</th>`).join('')}</tr></thead>` +
    `<tbody>${zeilen.map((z) => `<tr${z.attr ? ' ' + z.attr : ''}>${(z.zellen || z).map((s, i) => (i === 0 ? `<th scope="row">${esc(s)}</th>` : `<td>${esc(s)}</td>`)).join('')}</tr>`).join('')}</tbody></table></div>`,
  knoepfe: (id, label, optionen, aktiv) =>
    `<div class="w-knoepfe" role="group" aria-label="${esc(label)}" id="${id}"><span class="w-knoepfe-titel">${esc(label)}</span>` +
    optionen.map((o) => `<button type="button" class="w-knopf" data-wert="${esc(o.w)}" aria-pressed="${o.w === aktiv}">${esc(o.t)}</button>`).join('') + '</div>',
  regler: (id, label, min, max, step, wert, einheit = '') =>
    `<div class="w-regler"><label for="${id}">${esc(label)}</label>` +
    `<input type="range" id="${id}" min="${min}" max="${max}" step="${step}" value="${wert}">` +
    `<output for="${id}" id="${id}-wert">${esc(wert)}${einheit ? ' ' + esc(einheit) : ''}</output></div>`,
};

/** Knopfgruppe verdrahten: setzt aria-pressed und ruft weiter(wert). */
function knopfGruppe(root, id, weiter) {
  const g = root.querySelector('#' + id);
  if (!g) return;
  g.addEventListener('click', (ev) => {
    const b = ev.target.closest('button[data-wert]');
    if (!b) return;
    for (const k of g.querySelectorAll('button')) k.setAttribute('aria-pressed', String(k === b));
    weiter(b.dataset.wert);
  });
}

function fuelle(el, teile) {
  el.innerHTML = `<div class="w-seite">${teile.join('')}</div>`;
  return el.firstElementChild;
}

// ---------------------------------------------------------------- 1 Kupferkabel

function zeichneKabel(el, ctx) {
  const t = ctx.T;
  const sch = uid('geflecht');
  // Koaxialkabel 75 Ω (SAT): Innenleiter Ø 1,1 mm, Dielektrikum Ø 4,8 mm, Schirm bis Ø 5,6 mm, Mantel Ø 6,9 mm
  const k = 120 / 3.45, cx = 150, cy = 175;
  const rI = 0.55 * k, rD = 2.4 * k, rS = 2.8 * k, rM = 3.45 * k;
  let a = `<defs>${schraffur(sch)}</defs>`;
  a += ci(cx, cy, rM, { f: '--flaeche2' }) + ci(cx, cy, rS, { f: `url(#${sch})` }) + ci(cx, cy, rD, { f: '--flaeche' }) + ci(cx, cy, rI, { f: '--text2' });
  const teile = [
    { r: rI * 0.6, w: -50, y: 70, n: D('Innenleiter', 'Âme (conducteur central)'), s: D('Kupfer, Ø 1,1 mm', 'cuivre, Ø 1,1 mm') },
    { r: (rI + rD) / 2, w: -22, y: 135, n: D('Dielektrikum', 'Diélectrique'), s: D('PE-Schaum, Ø 4,8 mm', 'mousse PE, Ø 4,8 mm') },
    { r: (rD + rS) / 2, w: 8, y: 200, n: D('Schirm', 'Blindage'), s: D('Alu-Folie + Kupfergeflecht', 'feuillard alu + tresse cuivre') },
    { r: (rS + rM) / 2, w: 38, y: 265, n: D('Mantel', 'Gaine extérieure'), s: D('PVC oder PE, Ø 6,9 mm', 'PVC ou PE, Ø 6,9 mm') },
  ];
  for (const p of teile) {
    const px = cx + p.r * Math.cos((p.w * Math.PI) / 180), py = cy + p.r * Math.sin((p.w * Math.PI) / 180);
    a += ci(px, py, 3, { f: '--text', s: 'none' }) + pa(`M${r1(px)} ${r1(py)} L330 ${p.y} L345 ${p.y}`, { s: '--text', w: 1 });
    a += tx(352, p.y - 2, t(p.n), { b: true }) + tx(352, p.y + 17, t(p.s), { g: 14, f: '--text2' });
  }
  a += ln(cx - rM, cy, cx - rM, cy + rM + 38, { s: '--text2', w: 0.8 }) + ln(cx + rM, cy, cx + rM, cy + rM + 38, { s: '--text2', w: 0.8 });
  a += mass(cx - rM, cy + rM + 30, cx + rM, cy + rM + 30, 'Ø 6,9 mm', { dy: 18 });
  a += ln(cx - rD, cy, cx - rD, 22, { s: '--text2', w: 0.8, d: '3 3' }) + ln(cx + rD, cy, cx + rD, 22, { s: '--text2', w: 0.8, d: '3 3' });
  a += mass(cx - rD, 30, cx + rD, 30, 'Ø 4,8 mm', { dy: -6 });
  a += tx(352, 325, t(D('Wellenwiderstand Z = 75 Ω (TV, SAT)', 'Impédance caractéristique Z = 75 Ω (TV, SAT)')), { g: 14 });
  a += tx(352, 345, t(D('50 Ω bei Funk- und Messtechnik', '50 Ω en radio et en métrologie')), { g: 14, f: '--text2' });
  const koax = svg(800, 360, a, t(D('Schnitt durch ein Koaxialkabel', 'Coupe d’un câble coaxial')));

  // Twisted Pair: drei Schirmungsarten, Adern in den Normfarben (IEC 60708 / TIA-568)
  const sch2 = uid('geflecht');
  let b = `<defs>${schraffur(sch2, { w: 5 })}${aderMuster()}</defs>`;
  const varianten = [
    { x: 140, n: 'U/UTP', g: false, s: false, pf: false, z: [D('ohne Gesamtschirm,', 'sans écran global,'), D('Paare ungeschirmt', 'paires non écrantées')] },
    { x: 400, n: 'F/UTP', g: true, s: false, pf: false, z: [D('Gesamtschirm Folie,', 'écran global feuillard,'), D('Paare ungeschirmt', 'paires non écrantées')] },
    { x: 660, n: 'S/FTP', g: false, s: true, pf: true, z: [D('Gesamtschirm Geflecht,', 'tresse globale,'), D('jedes Paar mit Folie', 'chaque paire sous feuillard')] },
  ];
  const cy2 = 140;
  // Paarlage im Querschnitt: Blau oben links, Orange oben rechts, Grün unten links, Braun unten rechts
  const lage = [[-40, -40, 'bl'], [40, -40, 'or'], [-40, 40, 'gn'], [40, 40, 'br']];
  for (const v of varianten) {
    b += ci(v.x, cy2, 105, { f: '--flaeche2', w: 1.5 }) + ci(v.x, cy2, 97, { f: '--flaeche', w: 1 });
    if (v.s) b += ci(v.x, cy2, 92, { f: 'none', s: `url(#${sch2})`, w: 8 });
    if (v.g) b += ci(v.x, cy2, 92, { f: 'none', s: '--akzent', w: 3 }) + aderQuer(v.x + 62, cy2 + 62, 4, null);
    for (const [dx, dy, fa] of lage) {
      const px = v.x + dx, py = cy2 + dy;
      if (v.pf) b += ci(px, py, 33, { f: 'none', s: '--akzent', w: 2.5 });
      b += aderQuer(px - 14, py, 13, fa, false) + aderQuer(px + 14, py, 13, fa, true);
    }
    b += tx(v.x, 272, v.n, { a: 'middle', g: 18, b: true }) + zeilen(v.x, 294, v.z.map(t), { a: 'middle', g: 14, f: '--text2', lh: 18 });
  }
  // Legende der Schichten
  const leg = [
    [ci(0, 0, 9, { f: '--flaeche2', w: 1.5 }), D('Mantel', 'Gaine')],
    [ln(-10, 0, 10, 0, { s: '--akzent', w: 3 }), D('Folienschirm', 'Écran feuillard')],
    [re(-10, -5, 20, 10, { f: `url(#${sch2})`, w: 1 }), D('Geflechtschirm', 'Tresse')],
    [aderQuer(0, 0, 9, 'or', false), D('Ader, Kupferleiter isoliert', 'Conducteur cuivre isolé')],
    [aderQuer(0, 0, 4, null), D('Beidraht (blank)', 'Fil de continuité (nu)')],
  ];
  const legX = [20, 120, 260, 410, 625];
  leg.forEach(([sym, n], i) => { b += `<g transform="translate(${legX[i] + 10} 345)">${sym}</g>` + tx(legX[i] + 26, 350, t(n), { g: 13 }); });
  // Verdrillung: Paar Orange (orange und weiß-orange) in der Längsansicht
  const y0 = 435, amp = 13, per = 120;
  let d1 = '', d2 = '';
  for (let x = 60; x <= 740; x += 4) {
    const ph = ((x - 60) / per) * 2 * Math.PI;
    d1 += (x === 60 ? 'M' : 'L') + x + ' ' + r1(y0 + amp * Math.sin(ph)) + ' ';
    d2 += (x === 60 ? 'M' : 'L') + x + ' ' + r1(y0 - amp * Math.sin(ph)) + ' ';
  }
  const lang = (d, weiss) => `<path d="${d}" fill="none" stroke="${ADER_KONTUR}" stroke-width="8" stroke-linejoin="round"/>` +
    `<path d="${d}" fill="none" stroke="${weiss ? '#FFFFFF' : ADERFARBE.or}" stroke-width="5.5" stroke-linejoin="round"/>` +
    (weiss ? `<path d="${d}" fill="none" stroke="${ADERFARBE.or}" stroke-width="5.5" stroke-dasharray="7 9"/>` : '');
  b += lang(d2, true) + lang(d1, false);
  b += ln(60, y0 - 24, 60, y0 - 44, { s: '--text2', w: 0.8 }) + ln(180, y0 - 24, 180, y0 - 44, { s: '--text2', w: 0.8 });
  b += mass(60, y0 - 38, 180, y0 - 38, '');
  b += tx(192, y0 - 34, t(D('Schlaglänge: je Paar verschieden, etwa 10–30 mm', 'Pas de torsade : différent pour chaque paire, env. 10–30 mm')), { g: 14, f: '--text2' });
  b += tx(60, y0 + 42, t(D('Paar Orange: Ader orange und Ader weiß-orange (Längsansicht)', 'Paire orange : conducteur orange et conducteur blanc-orange (vue longitudinale)')), { g: 14 });
  const tp = svg(800, 492, b, t(D('Twisted-Pair-Kabel im Schnitt: U/UTP, F/UTP, S/FTP', 'Câbles à paires torsadées en coupe : U/UTP, F/UTP, S/FTP')));

  const kopf = [t(D('Kategorie', 'Catégorie')), t(D('Frequenz', 'Fréquence')), t(D('Datenrate', 'Débit')), t(D('Länge', 'Longueur')), t(D('Einsatz', 'Utilisation'))];
  const zeilenCat = [
    ['Cat 5e', '100 MHz', '1 Gbit/s', '100 m', t(D('Gigabit-Ethernet (1000BASE-T)', 'Gigabit Ethernet (1000BASE-T)'))],
    ['Cat 6', '250 MHz', t(D('1 Gbit/s (10 Gbit/s bis 55 m)', '1 Gbit/s (10 Gbit/s jusqu’à 55 m)')), '100 m', t(D('Hausnetz, Büro', 'Réseau domestique, bureau'))],
    ['Cat 6A', '500 MHz', '10 Gbit/s', '100 m', t(D('10GBASE-T, PoE, Gebäudeverkabelung', '10GBASE-T, PoE, câblage du bâtiment'))],
    ['Cat 7', '600 MHz', '10 Gbit/s', '100 m', t(D('nur S/FTP, Verlegekabel (Klasse F)', 'uniquement S/FTP, câble d’installation (classe F)'))],
    ['Cat 8', '2000 MHz', '25 / 40 Gbit/s', '30 m', t(D('Rechenzentrum, kurze Strecken', 'Centre de données, liaisons courtes'))],
  ];

  fuelle(el, [
    H.p(t(D(
      'Kupferkabel übertragen Daten als elektrische Signale. Zwei Bauformen sind verbreitet: das Koaxialkabel mit einem Innenleiter in der Mitte und das Twisted-Pair-Kabel mit vier verdrillten Adernpaaren. Beide müssen Störungen von außen abhalten und selbst möglichst wenig abstrahlen.',
      'Les câbles en cuivre transmettent les données sous forme de signaux électriques. Deux types sont répandus : le câble coaxial avec une âme centrale et le câble à paires torsadées avec quatre paires de conducteurs torsadés. Tous deux doivent se protéger des perturbations extérieures et rayonner le moins possible.'))),
    H.abb(koax, t(D('Abb. 1 – Koaxialkabel im Schnitt (Beispiel SAT-Kabel 75 Ω, maßstäblich)', 'Fig. 1 – Câble coaxial en coupe (exemple câble SAT 75 Ω, à l’échelle)'))),
    H.p(t(D(
      'Beim Koaxialkabel liegt das Feld zwischen Innenleiter und Schirm vollständig im Dielektrikum. Der Schirm umschließt den Innenleiter rundum und hält so Störfelder fern. Einsatz: Fernseh- und Satellitenanlagen, Funkantennen, ältere Netzwerke.',
      'Dans le câble coaxial, le champ entre l’âme et le blindage se trouve entièrement dans le diélectrique. Le blindage entoure complètement l’âme et écarte ainsi les champs perturbateurs. Utilisation : installations de télévision et satellite, antennes radio, anciens réseaux.'))),
    H.abb(tp, t(D('Abb. 2 – Twisted-Pair-Kabel mit vier Paaren (Blau, Orange, Grün, Braun): je Paar eine Ader in Vollfarbe und eine weiße Ader mit Farbstrich', 'Fig. 2 – Câble à quatre paires (bleu, orange, vert, marron) : par paire un conducteur de couleur pleine et un conducteur blanc à rayure de couleur'))),
    H.p(t(D(
      'Verdrillung: Ein Störfeld induziert in beiden Adern eines Paares fast gleich große Spannungen. Der Empfänger wertet nur die Differenz der beiden Adern aus, dadurch heben sich die Störungen auf. Unterschiedliche Schlaglängen der Paare verringern das Übersprechen zwischen den Paaren.',
      'Torsade : un champ perturbateur induit des tensions presque identiques dans les deux conducteurs d’une paire. Le récepteur n’exploite que la différence entre les deux conducteurs, les perturbations s’annulent donc. Des pas de torsade différents d’une paire à l’autre réduisent la diaphonie entre les paires.'))),
    H.p(t(D(
      'Kurzzeichen X/YTP: vor dem Schrägstrich steht der Gesamtschirm (U ungeschirmt, F Folie, S Geflecht, SF Geflecht und Folie), danach die Schirmung der einzelnen Paare, TP steht für Twisted Pair.',
      'Désignation X/YTP : avant la barre oblique figure l’écran global (U sans écran, F feuillard, S tresse, SF tresse et feuillard), après la barre l’écrantage de chaque paire ; TP signifie Twisted Pair (paire torsadée).'))),
    H.tab(kopf, zeilenCat, { cap: t(D('Kategorien von Twisted-Pair-Kabeln (Ethernet)', 'Catégories de câbles à paires torsadées (Ethernet)')) }),
    H.merk(t(D(
      'Die 100 m gelten für die ganze Übertragungsstrecke: höchstens 90 m Verlegekabel und 10 m Patchkabel. Für Cat 7 gibt es keinen RJ45-Stecker nach Norm; in der Praxis wird Cat-7-Verlegekabel mit Cat-6A-Dosen und -Steckern betrieben.',
      'Les 100 m valent pour l’ensemble de la liaison : au plus 90 m de câble d’installation et 10 m de cordons de brassage. Il n’existe pas de connecteur RJ45 normalisé pour la Cat 7 ; en pratique, le câble d’installation Cat 7 est utilisé avec des prises et connecteurs Cat 6A.'))),
  ]);
}

// ---------------------------------------------------------------- 2 RJ45

const ADERN = {
  ws_or: D('weiß-orange', 'blanc-orange'), or: D('orange', 'orange'),
  ws_gn: D('weiß-grün', 'blanc-vert'), gn: D('grün', 'vert'),
  ws_bl: D('weiß-blau', 'blanc-bleu'), bl: D('blau', 'bleu'),
  ws_br: D('weiß-braun', 'blanc-marron'), br: D('braun', 'marron'),
};
const BELEGUNG = {
  A: ['ws_gn', 'gn', 'ws_or', 'bl', 'ws_bl', 'or', 'ws_br', 'br'],
  B: ['ws_or', 'or', 'ws_gn', 'bl', 'ws_bl', 'gn', 'ws_br', 'br'],
};
const PAARNR = { or: 2, gn: 3, bl: 1, br: 4 };

function zeichneRJ45(el, ctx) {
  const t = ctx.T;
  let norm = 'B', modus = '1000';
  const idNorm = uid('norm'), idModus = uid('modus'), idAbb = uid('rj45');

  const signale = {
    '100': ['TX+', 'TX−', 'RX+', '–', '–', 'RX−', '–', '–'],
    '1000': ['BI_DA+', 'BI_DA−', 'BI_DB+', 'BI_DC+', 'BI_DC−', 'BI_DB−', 'BI_DD+', 'BI_DD−'],
  };

  function bild() {
    let a = `<defs>${aderMuster()}</defs>`;
    // Steckerkörper, Kontakte oben, Kabel unten
    a += pa('M110 60 L390 60 L390 300 L345 300 L330 330 L170 330 L155 300 L110 300 Z', { f: '--flaeche2', s: '--text', w: 2 });
    a += ln(110, 60, 110, 30, { s: '--text2', w: 0.8 }) + ln(390, 60, 390, 30, { s: '--text2', w: 0.8 });
    a += mass(110, 38, 390, 38, t(D('11,7 mm', '11,7 mm')), { dy: -6 });
    const benutzt = modus === '100' ? [0, 1, 2, 5] : [0, 1, 2, 3, 4, 5, 6, 7];
    for (let i = 0; i < 8; i++) {
      const x = 145 + i * 30;
      const ader = BELEGUNG[norm][i];
      const an = benutzt.includes(i);
      const fa = ader.replace('ws_', ''), weiss = ader.startsWith('ws_');
      // Kontaktfeder (vergoldet), genutzte Kontakte voll, ungenutzte nur umrandet
      a += `<rect x="${x - 10}" y="70" width="20" height="46" rx="2" fill="${an ? '#D9AE3A' : 'none'}" stroke="${ADER_KONTUR}" stroke-width="1.2"/>`;
      if (!an) a += re(x - 10, 70, 20, 46, { f: '--flaeche', rx: 2, w: 1.2 });
      a += `<text x="${x}" y="100" font-size="14" font-weight="600" text-anchor="middle" fill="${an ? ADER_KONTUR : 'var(--text2)'}">${i + 1}</text>`;
      a += `<rect x="${x - 9}" y="124" width="18" height="170" fill="${weiss ? aderStreifen(fa) : ADERFARBE[fa]}" stroke="${ADER_KONTUR}" stroke-width="1.2" opacity="${an ? 1 : 0.4}"/>`;
      a += tx(x - 5, 342, t(ADERN[ader]), { g: 13, rot: 90, f: an ? '--text' : '--text2' });
    }
    // Tabelle rechts
    const x0 = 440;
    a += tx(x0, 70, t(D('Kontakt', 'Contact')), { g: 14, b: true }) + tx(x0 + 80, 70, t(D('Ader', 'Conducteur')), { g: 14, b: true });
    a += tx(x0 + 205, 70, t(D('Paar', 'Paire')), { g: 14, b: true }) + tx(x0 + 260, 70, 'Signal', { g: 14, b: true });
    a += ln(x0, 78, 790, 78, { s: '--linie', w: 1 });
    for (let i = 0; i < 8; i++) {
      const y = 104 + i * 34;
      const ader = BELEGUNG[norm][i];
      const an = benutzt.includes(i);
      const f = an ? '--text' : '--text2';
      if (an) a += re(x0 - 6, y - 21, 356, 30, { f: '--akzent', op: 0.12, s: 'none' });
      a += tx(x0 + 20, y, String(i + 1), { g: 15, b: true, a: 'middle', f });
      const fa = ader.replace('ws_', '');
      a += `<rect x="${x0 + 52}" y="${y - 13}" width="18" height="16" fill="${ader.startsWith('ws_') ? aderStreifen(fa) : ADERFARBE[fa]}" stroke="${ADER_KONTUR}" stroke-width="1"/>`;
      a += tx(x0 + 80, y, t(ADERN[ader]), { g: 15, f });
      a += tx(x0 + 220, y, String(PAARNR[ader.replace('ws_', '')]), { g: 15, a: 'middle', f });
      a += tx(x0 + 260, y, signale[modus][i], { g: 15, mono: true, f });
    }
    a += tx(110, 472, t(D('Ansicht auf die Kontakte, Rastnase hinten, Kabel unten: Kontakt 1 links.', 'Vue côté contacts, ergot de verrouillage à l’arrière, câble en bas : contact 1 à gauche.')), { g: 14, f: '--text2' });
    return svg(800, 485, a, t(D('RJ45-Stecker mit Aderbelegung', 'Connecteur RJ45 avec affectation des conducteurs')));
  }

  const poeKopf = [t(D('Klasse', 'Classe')), t(D('Typ (Norm)', 'Type (norme)')), t(D('Leistung am Switch (PSE)', 'Puissance au switch (PSE)')), t(D('Leistung am Gerät (PD)', 'Puissance à l’appareil (PD)')), t(D('Paare', 'Paires')), t(D('Beispiele', 'Exemples'))];
  const poe = [
    ['0', 'Typ 1 (802.3af)', '15,4 W', '12,95 W', '2', t(D('ältere Geräte ohne Klasse', 'anciens appareils sans classe'))],
    ['1', 'Typ 1 (802.3af)', '4,0 W', '3,84 W', '2', t(D('Sensoren, Tür-Lesegeräte', 'capteurs, lecteurs de badge'))],
    ['2', 'Typ 1 (802.3af)', '7,0 W', '6,49 W', '2', t(D('IP-Telefon', 'téléphone IP'))],
    ['3', 'Typ 1 (802.3af)', '15,4 W', '12,95 W', '2', t(D('Kamera, Raumbediengerät', 'caméra, unité d’ambiance'))],
    ['4', 'Typ 2 (802.3at, PoE+)', '30 W', '25,5 W', '2', t(D('WLAN-Access-Point', 'point d’accès Wi-Fi'))],
    ['5', 'Typ 3 (802.3bt)', '45 W', '40 W', '4', t(D('Access Point Wi-Fi 7', 'point d’accès Wi-Fi 7'))],
    ['6', 'Typ 3 (802.3bt)', '60 W', '51 W', '4', t(D('Schwenk-Neige-Kamera', 'caméra orientable (PTZ)'))],
    ['7', 'Typ 4 (802.3bt)', '75 W', '62 W', '4', t(D('LED-Leuchte, Display', 'luminaire LED, écran'))],
    ['8', 'Typ 4 (802.3bt)', '90 W', '71,3 W', '4', t(D('Thin Client, Heizlüfter', 'client léger, petit chauffage'))],
  ].map((z) => { z[1] = z[1].replace('Typ', t(D('Typ', 'Type'))); return z; });

  const root = fuelle(el, [
    H.p(t(D(
      'Der RJ45-Stecker (genormt als 8P8C, acht Positionen, acht Kontakte) schließt Twisted-Pair-Kabel an. Wie die acht Adern auf die Kontakte gelegt werden, legen die Belegungen T568A und T568B fest. Sie unterscheiden sich nur darin, dass das orange und das grüne Paar getauscht sind.',
      'Le connecteur RJ45 (normalisé 8P8C : huit positions, huit contacts) raccorde les câbles à paires torsadées. Les brochages T568A et T568B fixent la position des huit conducteurs sur les contacts. Ils ne diffèrent que par l’inversion des paires orange et verte.'))),
    H.knoepfe(idNorm, t(D('Belegung', 'Brochage')), [{ w: 'A', t: 'T568A' }, { w: 'B', t: 'T568B' }], norm),
    H.knoepfe(idModus, t(D('Übertragung', 'Transmission')), [{ w: '100', t: '10/100 Mbit/s' }, { w: '1000', t: '1 Gbit/s' }], modus),
    H.abb(bild(), t(D('Abb. 1 – RJ45-Stecker mit Adern in den Normfarben; genutzte Kontakte voll, ungenutzte blass', 'Fig. 1 – Connecteur RJ45 avec conducteurs aux couleurs normalisées ; contacts utilisés pleins, inutilisés atténués')), { innen: idAbb }),
    H.p(t(D(
      '10BASE-T und 100BASE-TX nutzen nur zwei Paare: Kontakte 1 und 2 zum Senden (TX), 3 und 6 zum Empfangen (RX). Gigabit-Ethernet (1000BASE-T) nutzt alle vier Paare gleichzeitig in beide Richtungen. Wichtig ist, dass ein Kabel an beiden Enden dieselbe Belegung hat; wer an einem Ende A und am anderen B auflegt, erhält ein gekreuztes Kabel, das heutige Geräte mit Auto-MDI-X aber selbst ausgleichen.',
      'Le 10BASE-T et le 100BASE-TX n’utilisent que deux paires : contacts 1 et 2 pour l’émission (TX), 3 et 6 pour la réception (RX). Le Gigabit Ethernet (1000BASE-T) utilise les quatre paires simultanément dans les deux sens. Un câble doit avoir le même brochage aux deux extrémités ; avec A d’un côté et B de l’autre, on obtient un câble croisé, que les appareils actuels compensent eux-mêmes grâce à l’Auto-MDI-X.'))),
    H.h(t(D('Power over Ethernet (PoE)', 'Power over Ethernet (PoE)'))),
    H.p(t(D(
      'Bei PoE liefert der Switch (PSE, Power Sourcing Equipment) über dasselbe Kabel eine Gleichspannung von etwa 48 V (44–57 V) an das Gerät (PD, Powered Device). Typ 1 und 2 speisen über zwei Paare (Variante A über 1/2 und 3/6, Variante B über 4/5 und 7/8), Typ 3 und 4 über alle vier Paare. Am Gerät kommt wegen der Verluste im Kabel weniger an als am Switch.',
      'Avec le PoE, le switch (PSE, Power Sourcing Equipment) fournit par le même câble une tension continue d’environ 48 V (44–57 V) à l’appareil (PD, Powered Device). Les types 1 et 2 alimentent par deux paires (mode A par 1/2 et 3/6, mode B par 4/5 et 7/8), les types 3 et 4 par les quatre paires. À cause des pertes dans le câble, l’appareil reçoit moins que ce que fournit le switch.'))),
    H.tab(poeKopf, poe, { cap: t(D('PoE-Leistungsklassen nach IEEE 802.3', 'Classes de puissance PoE selon IEEE 802.3')) }),
    H.merk(t(D(
      'Viele PoE-Geräte erwärmen ein Kabelbündel. Für Typ 3 und 4 deshalb Cat 6A mit 0,5 mm Aderdurchmesser (AWG 23 oder dicker) verlegen und große Bündel vermeiden.',
      'De nombreux appareils PoE échauffent un faisceau de câbles. Pour les types 3 et 4, poser donc du Cat 6A avec des conducteurs de 0,5 mm (AWG 23 ou plus gros) et éviter les gros faisceaux.'))),
  ]);
  const neu = () => { root.querySelector('#' + idAbb).innerHTML = bild(); };
  knopfGruppe(root, idNorm, (w) => { norm = w; neu(); });
  knopfGruppe(root, idModus, (w) => { modus = w; neu(); });
}

// ---------------------------------------------------------------- 3 Glasfaser

function zeichneGlasfaser(el, ctx) {
  const t = ctx.T;
  // Längsschnitt mit Strahlengang (Winkel überhöht)
  let a = '';
  a += re(40, 50, 720, 200, { f: '--flaeche2', s: '--text' });
  a += re(40, 80, 720, 140, { f: '--flaeche', s: '--text' });
  a += re(40, 115, 720, 70, { f: '--akzent', op: 0.15, s: '--text' });
  const pts = [[40, 150], [110, 115], [250, 185], [390, 115], [530, 185], [670, 115], [740, 150], [760, 160]];
  a += pfZug(pts, { s: '--warn', w: 2.5 });
  // Lot und Winkel am Reflexionspunkt (250|185)
  a += ln(250, 185, 250, 130, { s: '--text2', w: 1, d: '4 3' });
  const wE = Math.atan2(-70, -140); // Richtung zurück zum einfallenden Strahl
  const rb = 36;
  a += pa(`M${r1(250 + rb * Math.cos(wE))} ${r1(185 + rb * Math.sin(wE))} A${rb} ${rb} 0 0 1 250 ${185 - rb}`, { s: '--text', w: 1 });
  a += tx(222, 140, 'α', { g: 16, i: true });
  // Strahl, der zu steil auftrifft und austritt
  a += pa('M40 160 L95 115', { s: '--schlecht', w: 1.5, d: '6 4' }) + pa('M95 115 L120 80 L160 30', { s: '--schlecht', w: 1.5, d: '6 4' });
  a += tx(170, 32, t(D('zu steil: Strahl tritt in den Mantel aus', 'trop incliné : le rayon sort dans la gaine')), { g: 13, f: '--schlecht' });
  // Beschriftung rechts außen
  a += tx(752, 70, t(D('Schutzschicht', 'Revêtement')), { g: 14, a: 'end', f: '--text2' });
  a += tx(752, 103, t(D('Mantel n₂ = 1,46', 'Gaine optique n₂ = 1,46')), { g: 14, a: 'end' });
  a += tx(700, 178, t(D('Kern n₁ = 1,47', 'Cœur n₁ = 1,47')), { g: 14, a: 'end', b: true });
  a += tx(40, 285, t(D('Totalreflexion, wenn α ≥ αG: sin αG = n₂ / n₁ = 0,993 → αG ≈ 83,3° (Winkel zum Lot)', 'Réflexion totale si α ≥ αL : sin αL = n₂ / n₁ = 0,993 → αL ≈ 83,3° (angle par rapport à la normale)')), { g: 13 });
  a += tx(40, 307, t(D('Winkel in der Zeichnung überhöht; Akzeptanzwinkel ≈ 9,9° (NA ≈ 0,17)', 'Angles exagérés sur le dessin ; angle d’acceptance ≈ 9,9° (ON ≈ 0,17)')), { g: 13, f: '--text2' });
  const laengs = svg(800, 320, a, t(D('Lichtwellenleiter im Längsschnitt mit Totalreflexion', 'Fibre optique en coupe longitudinale avec réflexion totale')));

  // Querschnitte maßstäblich: 1,2 Einheiten je µm
  const s = 1.2;
  let b = '';
  const fasern = [
    { x: 200, kern: 9, n: D('Singlemode 9/125 µm (OS2)', 'Monomode 9/125 µm (OS2)'), z: [D('1310 / 1550 nm, Laser', '1310 / 1550 nm, laser'), D('bis über 40 km', 'jusqu’à plus de 40 km'), D('FTTH, Backbone', 'FTTH, épine dorsale')] },
    { x: 600, kern: 50, n: D('Multimode 50/125 µm (OM3/OM4)', 'Multimode 50/125 µm (OM3/OM4)'), z: [D('850 nm, VCSEL', '850 nm, VCSEL'), D('10 Gbit/s bis 300 m / 400 m', '10 Gbit/s jusqu’à 300 m / 400 m'), D('Gebäude, Rechenzentrum', 'bâtiment, centre de données')] },
  ];
  const cyQ = 200;
  for (const f of fasern) {
    b += ci(f.x, cyQ, 125 * s, { f: '--flaeche2' }) + ci(f.x, cyQ, 62.5 * s, { f: '--flaeche' }) + ci(f.x, cyQ, (f.kern / 2) * s, { f: '--akzent', s: '--text', w: 1 });
    b += ln(f.x - 62.5 * s, cyQ, f.x - 62.5 * s, cyQ - 168, { s: '--text2', w: 0.8, d: '3 3' }) + ln(f.x + 62.5 * s, cyQ, f.x + 62.5 * s, cyQ - 168, { s: '--text2', w: 0.8, d: '3 3' });
    b += mass(f.x - 62.5 * s, cyQ - 160, f.x + 62.5 * s, cyQ - 160, 'Ø 125 µm', { dy: -6 });
    b += mass(f.x - 125 * s, cyQ + 125 * s + 18, f.x + 125 * s, cyQ + 125 * s + 18, 'Ø 250 µm', { dy: 18 });
    // Bezugslinie vom Kern zur Beschriftung außerhalb der Schutzschicht
    b += pf(f.x + 112, cyQ - 132, f.x + Math.max(2, (f.kern / 2) * s * 0.7), cyQ - Math.max(2, (f.kern / 2) * s * 0.7), { s: '--text', w: 1, k: 8 });
    b += ln(f.x + 112, cyQ - 132, f.x + 124, cyQ - 132, { s: '--text', w: 1 });
    b += tx(f.x + 128, cyQ - 127, (f.kern === 9 ? 'Ø 9 µm' : 'Ø 50 µm'), { g: 14, b: true });
    b += tx(f.x, 422, t(f.n), { a: 'middle', g: 16, b: true }) + zeilen(f.x, 445, f.z.map(t), { a: 'middle', g: 14, f: '--text2', lh: 19 });
  }
  b += re(60, 500, 22, 14, { f: '--akzent', w: 1 }) + tx(90, 512, t(D('Kern', 'Cœur')), { g: 14 });
  b += re(230, 500, 22, 14, { f: '--flaeche', w: 1 }) + tx(260, 512, t(D('Mantel (Glas)', 'Gaine optique (verre)')), { g: 14 });
  b += re(470, 500, 22, 14, { f: '--flaeche2', w: 1 }) + tx(500, 512, t(D('Schutzschicht (Coating)', 'Revêtement primaire')), { g: 14 });
  const quer = svg(800, 525, b, t(D('Querschnitte Singlemode und Multimode', 'Coupes monomode et multimode')));

  // FTTH-Kette
  let c = '';
  const glieder = [
    [D('Vermittlung', 'Central'), 'OLT'],
    [D('Glasfasernetz', 'Réseau fibre'), D('Splitter 1:32', 'coupleur 1:32')],
    ['ONT', D('Glasfaser-Modem', 'terminal optique')],
    ['Router', D('Firewall, WLAN', 'pare-feu, Wi-Fi')],
    ['Switch', D('Ethernet, PoE', 'Ethernet, PoE')],
    [D('Geräte', 'Appareils'), D('PC, KNX-IP, Kamera', 'PC, KNX IP, caméra')],
  ];
  const bw = 130, gap = 28;
  glieder.forEach((g, i) => {
    const x = 20 + i * (bw + gap);
    c += re(x, 60, bw, 76, { f: i === 1 ? '--flaeche2' : '--flaeche', rx: 6 });
    c += tx(x + bw / 2, 92, t(g[0]), { a: 'middle', g: 15, b: true }) + tx(x + bw / 2, 116, t(g[1]), { a: 'middle', g: 13, f: '--text2' });
    if (i < glieder.length - 1) {
      const lwl = i < 2;
      c += pf(x + bw + 2, 98, x + bw + gap - 2, 98, { s: lwl ? '--akzent' : '--text', w: lwl ? 3 : 2, k: 9 });
    }
  });
  const x2 = 20 + 2 * (bw + gap);
  c += ln(20, 160, x2 - 4, 160, { s: '--akzent', w: 3 });
  c += tx((20 + x2) / 2, 182, t(D('Singlemode-Glasfaser, bis 20 km, passiv', 'Fibre monomode, jusqu’à 20 km, passive')), { a: 'middle', g: 14 });
  c += tx((20 + x2) / 2, 202, t(D('↓ 1490 nm  ↑ 1310 nm (GPON)', '↓ 1490 nm  ↑ 1310 nm (GPON)')), { a: 'middle', g: 13, f: '--text2' });
  c += ln(x2 + 4, 160, 940, 160, { s: '--text', w: 2 });
  c += tx((x2 + 940) / 2, 182, t(D('Kupfer: Twisted Pair Cat 6A, WLAN', 'Cuivre : paires torsadées Cat 6A, Wi-Fi')), { a: 'middle', g: 14 });
  c += tx((x2 + 940) / 2, 202, t(D('im Haus', 'dans le bâtiment')), { a: 'middle', g: 13, f: '--text2' });
  c += tx(20, 36, t(D('Datenweg FTTH (Fibre to the Home)', 'Chemin des données FTTH (Fibre to the Home)')), { g: 16, b: true });
  const kette = svg(960, 220, c, t(D('Datenweg vom Netzbetreiber bis zum Gerät', 'Chemin des données de l’opérateur jusqu’à l’appareil')), { breit: true });

  fuelle(el, [
    H.p(t(D(
      'Ein Lichtwellenleiter (LWL) führt Licht in einem Glaskern. Der Kern hat eine etwas höhere Brechzahl als der umgebende Mantel. Trifft das Licht flach genug auf die Grenzfläche, wird es vollständig in den Kern zurückgeworfen: Totalreflexion. Die Kunststoff-Schutzschicht schützt das Glas mechanisch.',
      'Une fibre optique guide la lumière dans un cœur en verre. Le cœur a un indice de réfraction légèrement plus élevé que la gaine optique qui l’entoure. Si la lumière rencontre l’interface sous un angle assez rasant, elle est entièrement renvoyée dans le cœur : c’est la réflexion totale. Le revêtement en matière plastique protège le verre mécaniquement.'))),
    H.abb(laengs, t(D('Abb. 1 – Strahlengang im Lichtwellenleiter (schematisch)', 'Fig. 1 – Trajet des rayons dans la fibre optique (schématique)'))),
    H.abb(quer, t(D('Abb. 2 – Querschnitte maßstäblich: Singlemode und Multimode', 'Fig. 2 – Coupes à l’échelle : monomode et multimode'))),
    H.p(t(D(
      'Singlemode-Fasern haben einen so dünnen Kern, dass sich nur ein Lichtweg (Mode) ausbreitet. Es gibt keine Laufzeitunterschiede zwischen verschiedenen Wegen, deshalb überbrücken sie viele Kilometer. Multimode-Fasern führen viele Moden; die Wege sind verschieden lang, das Signal verschleift. Sie reichen für Strecken im Gebäude und sind mit günstigen Sendern zu betreiben.',
      'Les fibres monomodes ont un cœur si fin qu’un seul chemin lumineux (mode) se propage. Il n’y a pas de différences de temps de propagation entre plusieurs chemins, elles franchissent donc de nombreux kilomètres. Les fibres multimodes guident de nombreux modes ; les chemins ont des longueurs différentes et le signal s’étale. Elles suffisent pour les liaisons dans le bâtiment et fonctionnent avec des émetteurs bon marché.'))),
    H.abb(kette, t(D('Abb. 3 – Vom Netzbetreiber bis zum Gerät', 'Fig. 3 – De l’opérateur jusqu’à l’appareil'))),
    H.p(t(D(
      'Beim Glasfaseranschluss bis ins Haus (FTTH) beginnt die Strecke an der Vermittlungsstelle mit dem OLT (Optical Line Terminal). Ein passiver Splitter teilt eine Faser auf bis zu 32 oder 64 Anschlüsse auf. Im Haus wandelt das ONT (Optical Network Terminal) das Lichtsignal in Ethernet um. Dahinter verbindet der Router das Hausnetz mit dem Internet, der Switch verteilt die Daten auf die Geräte.',
      'Pour le raccordement en fibre jusqu’au domicile (FTTH), la liaison commence au central avec l’OLT (Optical Line Terminal). Un coupleur passif répartit une fibre sur 32 ou 64 raccordements. Dans le bâtiment, l’ONT (Optical Network Terminal) convertit le signal lumineux en Ethernet. Derrière, le routeur relie le réseau local à Internet et le switch distribue les données vers les appareils.'))),
    H.merk(t(D(
      'Glasfaser ist unempfindlich gegen elektromagnetische Störungen und trennt galvanisch. Sie eignet sich deshalb auch zwischen Gebäuden und neben Starkstromleitungen. Biegeradien beachten und Stecker sauber halten: Staub auf der Stirnfläche dämpft stark.',
      'La fibre est insensible aux perturbations électromagnétiques et assure une séparation galvanique. Elle convient donc aussi entre bâtiments et à côté de câbles de puissance. Respecter les rayons de courbure et garder les connecteurs propres : la poussière sur la face avant atténue fortement.'))),
  ]);
}

// ---------------------------------------------------------------- 4 OSI

const OSI = [
  { n: 7, s: D('Anwendung', 'Application'), pdu: D('Daten', 'Données'), pr: 'HTTP, MQTT, BACnet, Modbus', g: D('Gateway, Server', 'Passerelle, serveur'),
    e: D('Schnittstelle zum Programm: Hier stehen die Dienste und Objekte, etwa „Sollwert lesen“ in BACnet, „Register lesen“ in Modbus oder ein KNX-Gruppentelegramm „Licht ein“.',
      'Interface avec le programme : on y trouve les services et objets, par exemple « lire la consigne » en BACnet, « lire un registre » en Modbus ou un télégramme de groupe KNX « lumière allumée ».') },
  { n: 6, s: D('Darstellung', 'Présentation'), pdu: D('Daten', 'Données'), pr: 'TLS, UTF-8, JSON', g: '–',
    e: D('Bringt die Daten in eine gemeinsame Form: Zeichencodierung, Datenformat, Verschlüsselung. Beispiel: Werte als JSON, verschlüsselt mit TLS.',
      'Met les données sous une forme commune : codage des caractères, format des données, chiffrement. Exemple : valeurs en JSON, chiffrées avec TLS.') },
  { n: 5, s: D('Sitzung', 'Session'), pdu: D('Daten', 'Données'), pr: D('Sitzungen, RPC', 'sessions, RPC'), g: '–',
    e: D('Baut eine Sitzung zwischen zwei Programmen auf, hält sie und beendet sie. Beispiel: eine angemeldete Verbindung der GLT zu einer Automationsstation.',
      'Établit, maintient et termine une session entre deux programmes. Exemple : une connexion authentifiée de la GTC vers une station d’automatisation.') },
  { n: 4, s: D('Transport', 'Transport'), pdu: D('Segment', 'Segment'), pr: 'TCP, UDP', g: 'Firewall',
    e: D('Zerlegt die Daten in Segmente und adressiert das Programm über die Portnummer. TCP sichert die Lieferung mit Quittungen (Modbus TCP, Port 502), UDP sendet ohne Quittung (BACnet/IP, Port 47808; KNXnet/IP, Port 3671).',
      'Découpe les données en segments et adresse le programme par le numéro de port. TCP garantit la livraison par des acquittements (Modbus TCP, port 502), UDP envoie sans acquittement (BACnet/IP, port 47808 ; KNXnet/IP, port 3671).') },
  { n: 3, s: D('Vermittlung', 'Réseau'), pdu: D('Paket', 'Paquet'), pr: 'IPv4, IPv6, ICMP', g: 'Router',
    e: D('Findet den Weg durch mehrere Netze. Jedes Gerät hat eine logische Adresse (IP-Adresse); Router leiten Pakete anhand dieser Adresse weiter.',
      'Trouve le chemin à travers plusieurs réseaux. Chaque appareil a une adresse logique (adresse IP) ; les routeurs acheminent les paquets d’après cette adresse.') },
  { n: 2, s: D('Sicherung', 'Liaison de données'), pdu: D('Rahmen', 'Trame'), pr: 'Ethernet, WLAN (MAC)', g: D('Switch, Access Point', 'Switch, point d’accès'),
    e: D('Überträgt Rahmen zwischen direkt verbundenen Geräten, adressiert über die MAC-Adresse und erkennt Übertragungsfehler mit einer Prüfsumme. Der Switch arbeitet hier.',
      'Transmet des trames entre appareils directement reliés, adressés par l’adresse MAC, et détecte les erreurs de transmission par une somme de contrôle. Le switch travaille à ce niveau.') },
  { n: 1, s: D('Bitübertragung', 'Physique'), pdu: 'Bit', pr: D('Kabel, Funk, Glasfaser', 'câble, radio, fibre'), g: D('Repeater, Hub', 'Répéteur, hub'),
    e: D('Legt Stecker, Kabel, Spannungspegel, Lichtimpulse oder Funkfrequenzen fest, also wie ein einzelnes Bit über das Medium kommt. Beispiel: KNX TP mit 9,6 kbit/s auf der Zweidrahtleitung.',
      'Définit connecteurs, câbles, niveaux de tension, impulsions lumineuses ou fréquences radio, donc comment un bit passe sur le support. Exemple : KNX TP à 9,6 kbit/s sur la ligne bifilaire.') },
];

function zeichneOSI(el, ctx) {
  const t = ctx.T;
  const idDetail = uid('osi-detail'), idAbb = uid('osi');
  let aktiv = 4;
  const zh = 56, y0 = 50;

  function stapel() {
    let a = '';
    const sp = [20, 250, 380, 610];
    const kopf = [D('Schicht', 'Couche'), D('Dateneinheit', 'Unité de données'), D('Protokolle', 'Protocoles'), D('Geräte', 'Appareils')];
    kopf.forEach((k, i) => { a += tx(sp[i] + (i === 0 ? 0 : 0), 34, t(k), { g: 14, b: true, f: '--text2' }); });
    OSI.forEach((o, i) => {
      const y = y0 + i * zh;
      const an = o.n === aktiv;
      a += `<g class="w-osi-zeile" data-s="${o.n}" tabindex="0" role="button" aria-pressed="${an}" aria-label="${esc(t(D('Schicht', 'Couche')) + ' ' + o.n + ' ' + t(o.s))}">`;
      a += re(10, y, 780, zh - 6, { f: an ? '--akzent' : o.n >= 5 ? '--flaeche2' : '--flaeche', op: an ? 0.22 : undefined, rx: 4, s: an ? '--akzent' : '--linie', w: an ? 2 : 1 });
      a += tx(30, y + 32, String(o.n), { g: 20, b: true });
      a += tx(60, y + 32, t(o.s), { g: 16, b: an });
      a += tx(sp[1], y + 32, t(o.pdu), { g: 15 });
      a += tx(sp[2], y + 32, t(o.pr), { g: 14 });
      a += tx(sp[3], y + 32, t(o.g), { g: 14 });
      a += '</g>';
    });
    a += tx(10, y0 + 7 * zh + 18, t(D('Schichten 5–7: anwendungsorientiert · Schichten 1–4: transportorientiert', 'Couches 5–7 : orientées application · couches 1–4 : orientées transport')), { g: 13, f: '--text2' });
    return svg(800, y0 + 7 * zh + 30, a, t(D('Die sieben Schichten des OSI-Modells', 'Les sept couches du modèle OSI')));
  }

  // Zuordnung KNX TP, KNXnet/IP, BACnet/IP, Modbus TCP
  let b = '';
  const zh2 = 44, yb = 50, sx = [170, 330, 490, 650], bw = 148;
  OSI.forEach((o, i) => {
    const y = yb + i * zh2;
    b += tx(14, y + 28, `${o.n} ${t(o.s)}`, { g: 14 });
    b += ln(10, y, 795, y, { s: '--linie', w: 0.8 });
  });
  b += ln(10, yb + 7 * zh2, 795, yb + 7 * zh2, { s: '--linie', w: 0.8 });
  const spalten = [
    { k: 'KNX TP', bl: [[7, 7, D('KNX-Anwendung', 'Application KNX')], [6, 5, D('leer', 'vide'), true], [4, 4, D('Transport', 'Transport')], [3, 3, D('Vermittlung', 'Réseau')], [2, 2, 'CSMA/CA'], [1, 1, 'TP 9,6 kbit/s']] },
    { k: 'KNXnet/IP', bl: [[7, 7, D('KNX-Anwendung', 'Application KNX')], [6, 5, D('leer', 'vide'), true], [4, 4, 'UDP 3671'], [3, 3, 'IP'], [2, 1, 'Ethernet']] },
    { k: 'BACnet/IP', bl: [[7, 7, 'BACnet APDU'], [6, 5, D('leer', 'vide'), true], [4, 4, 'UDP 47808'], [3, 3, 'IP'], [2, 1, 'Ethernet']] },
    { k: 'Modbus TCP', bl: [[7, 7, 'Modbus PDU'], [6, 5, D('leer', 'vide'), true], [4, 4, 'TCP 502'], [3, 3, 'IP'], [2, 1, 'Ethernet']] },
  ];
  spalten.forEach((sp, j) => {
    const x = sx[j];
    b += tx(x + bw / 2, 34, sp.k, { a: 'middle', g: 15, b: true });
    for (const [oben, unten, txt, leer] of sp.bl) {
      const y = yb + (7 - oben) * zh2 + 3, h = (oben - unten + 1) * zh2 - 6;
      b += re(x, y, bw, h, { f: leer ? '--bg' : j === 0 ? '--flaeche2' : '--flaeche', rx: 4, s: leer ? '--linie' : '--text', d: leer ? '4 3' : undefined, w: 1.2 });
      b += tx(x + bw / 2, y + h / 2 + 5, t(txt), { a: 'middle', g: 13, f: leer ? '--text2' : '--text' });
    }
  });
  const bezug = svg(800, yb + 7 * zh2 + 10, b, t(D('Gebäudeautomations-Protokolle im OSI-Modell', 'Protocoles de la GTB dans le modèle OSI')));

  const detail = () => {
    const o = OSI.find((s) => s.n === aktiv);
    return `<h3 class="w-h">${esc(t(D('Schicht', 'Couche')))} ${o.n} – ${esc(t(o.s))}</h3><p class="w-p">${esc(t(o.e))}</p>`;
  };

  const root = fuelle(el, [
    H.p(t(D(
      'Das OSI-Referenzmodell (ISO/IEC 7498) teilt die Kommunikation in sieben Schichten. Jede Schicht erledigt eine Aufgabe und nutzt dafür die Dienste der Schicht darunter. Beim Senden wandern die Daten von Schicht 7 nach unten und erhalten je Schicht einen Kopf; beim Empfänger wird in umgekehrter Reihenfolge ausgepackt.',
      'Le modèle de référence OSI (ISO/IEC 7498) découpe la communication en sept couches. Chaque couche remplit une tâche en utilisant les services de la couche inférieure. À l’émission, les données descendent depuis la couche 7 et reçoivent un en-tête à chaque couche ; chez le récepteur, elles sont désencapsulées dans l’ordre inverse.'))),
    H.abb(stapel(), t(D('Abb. 1 – OSI-Schichten; eine Schicht antippen für die Erklärung', 'Fig. 1 – Couches OSI ; toucher une couche pour l’explication')), { innen: idAbb }),
    `<div class="w-detail" id="${idDetail}" aria-live="polite">${detail()}</div>`,
    H.abb(bezug, t(D('Abb. 2 – KNX, BACnet/IP und Modbus TCP im OSI-Modell (Schichten 5 und 6 bleiben leer)', 'Fig. 2 – KNX, BACnet/IP et Modbus TCP dans le modèle OSI (les couches 5 et 6 restent vides)'))),
    H.p(t(D(
      'Feldbusse wie KNX TP nutzen nur die Schichten 1, 2, 3, 4 und 7; die Schichten 5 und 6 bleiben leer, damit die Telegramme kurz bleiben. BACnet/IP und Modbus TCP legen ihre Anwendungsschicht auf das übliche IP-Netz: dieselben Switches und Router wie in der Büro-IT, unterschieden über die Portnummer.',
      'Les bus de terrain comme KNX TP n’utilisent que les couches 1, 2, 3, 4 et 7 ; les couches 5 et 6 restent vides pour que les télégrammes restent courts. BACnet/IP et Modbus TCP placent leur couche application sur le réseau IP habituel : mêmes switchs et routeurs que l’informatique de bureau, distingués par le numéro de port.'))),
    H.merk(t(D(
      'Merkhilfe: Je tiefer die Schicht, desto näher am Kabel. Hub und Repeater (1) kennen nur Bits, der Switch (2) kennt MAC-Adressen, der Router (3) kennt IP-Adressen, ein Gateway (7) übersetzt zwischen zwei Protokollen, etwa KNX und BACnet.',
      'Moyen mnémotechnique : plus la couche est basse, plus elle est proche du câble. Hub et répéteur (1) ne connaissent que des bits, le switch (2) connaît les adresses MAC, le routeur (3) les adresses IP, une passerelle (7) traduit entre deux protocoles, par exemple KNX et BACnet.'))),
  ]);
  const wahl = (n) => {
    aktiv = n;
    root.querySelector('#' + idAbb).innerHTML = stapel();
    root.querySelector('#' + idDetail).innerHTML = detail();
    const g = root.querySelector(`#${idAbb} .w-osi-zeile[data-s="${n}"]`);
    if (g) g.focus();
  };
  const behaelter = root.querySelector('#' + idAbb);
  behaelter.addEventListener('click', (ev) => {
    const g = ev.target.closest('.w-osi-zeile');
    if (g) wahl(Number(g.dataset.s));
  });
  behaelter.addEventListener('keydown', (ev) => {
    const g = ev.target.closest('.w-osi-zeile');
    if (!g) return;
    if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); wahl(Number(g.dataset.s)); }
    if (ev.key === 'ArrowDown' && aktiv > 1) { ev.preventDefault(); wahl(aktiv - 1); }
    if (ev.key === 'ArrowUp' && aktiv < 7) { ev.preventDefault(); wahl(aktiv + 1); }
  });
}

// ---------------------------------------------------------------- 5 Netzgrößen

function zeichneNetze(el, ctx) {
  const t = ctx.T;
  const netze = [
    { k: 'GAN', rx: 390, ry: 250, f: '--flaeche', n: D('Global Area Network', 'Global Area Network'), w: D('Welt', 'Monde'), r: D('weltweit', 'mondial') },
    { k: 'WAN', rx: 322, ry: 206, f: '--flaeche2', n: D('Wide Area Network', 'Wide Area Network'), w: D('Land', 'Pays'), r: D('über 100 km', 'plus de 100 km') },
    { k: 'MAN', rx: 254, ry: 162, f: '--flaeche', n: D('Metropolitan Area Network', 'Metropolitan Area Network'), w: D('Gemeinde, Stadt', 'Commune, ville'), r: D('bis ≈ 100 km', 'jusqu’à ≈ 100 km') },
    { k: 'LAN', rx: 186, ry: 118, f: '--flaeche2', n: D('Local Area Network', 'Local Area Network'), w: D('Gebäude', 'Bâtiment'), r: D('bis ≈ 1 km', 'jusqu’à ≈ 1 km') },
    { k: 'PAN', rx: 112, ry: 70, f: '--flaeche', n: D('Personal Area Network', 'Personal Area Network'), w: D('Haus, Raum', 'Maison, pièce') },
  ];
  // Ineinander liegende Bereiche als gerundete Rechtecke: oben Name und Bezeichnung, rechts die Reichweite
  let a = '';
  const kasten = netze.map((n, i) => ({ x: 20 + i * 62, y: 12 + i * 62, w: 760 - i * 124, h: 476 - i * 62 - i * 20 }));
  netze.forEach((n, i) => {
    const k = kasten[i];
    a += re(k.x, k.y, k.w, k.h, { f: n.f, rx: 14, w: 1.5 });
  });
  netze.forEach((n, i) => {
    const k = kasten[i];
    if (i < 4) {
      a += tx(k.x + 16, k.y + 25, `${n.k} – ${t(n.w)}`, { g: 16, b: true });
      a += tx(k.x + 16, k.y + 44, t(n.n), { g: 13, f: '--text2' });
      a += tx(k.x + k.w - 16, k.y + 25, t(n.r), { a: 'end', g: 13 });
    } else {
      const mx = k.x + k.w / 2, my = k.y + k.h / 2;
      a += tx(mx, my - 12, `${n.k} – ${t(n.w)}`, { a: 'middle', g: 16, b: true });
      a += tx(mx, my + 8, t(n.n), { a: 'middle', g: 13, f: '--text2' });
      a += tx(mx, my + 30, t(D('bis ≈ 10 m', 'jusqu’à ≈ 10 m')), { a: 'middle', g: 13 });
    }
  });
  const bild = svg(800, 500, a, t(D('Netzgrößen als ineinander liegende Reichweiten', 'Tailles de réseau sous forme de portées imbriquées')));

  // logarithmische Skala 1 m … 100 000 km
  let b = '';
  const xL = 70, dek = 85; // 1 m bei x=70, je Dekade 85
  const X = (m) => xL + Math.log10(m) * dek;
  for (let i = 0; i <= 8; i++) {
    const x = xL + i * dek;
    b += ln(x, 30, x, 230, { s: '--linie', w: 0.8 });
    const lab = ['1 m', '10 m', '100 m', '1 km', '10 km', '100 km', '1000 km', '10 000 km', '100 000 km'][i];
    b += tx(x, 252, lab.replace('10 000', zahl(10000)).replace('100 000', zahl(100000)), { a: 'middle', g: 13, f: '--text2' });
  }
  const balken = [['PAN', 0.1, 10], ['LAN', 10, 1000], ['MAN', 1000, 1e5], ['WAN', 1e5, 1e7], ['GAN', 1e7, 4e7]];
  balken.forEach(([k, v, bis], i) => {
    const y = 40 + i * 38;
    const x1 = Math.max(xL, X(v)), x2 = X(bis);
    b += re(x1, y, x2 - x1, 24, { f: '--akzent', op: 0.25 + i * 0.12, s: '--text', w: 1 });
    b += tx(x1 - 8, y + 18, k, { a: 'end', g: 14, b: true });
  });
  b += tx(X(4e7) - 6, 22, t(D('Erdumfang 40 000 km', 'Circonférence terrestre 40 000 km')).replace('40 000', zahl(40000)), { a: 'end', g: 13, f: '--text2' });
  b += ln(X(4e7), 14, X(4e7), 230, { s: '--text2', w: 1, d: '4 3' });
  const skala = svg(800, 265, b, t(D('Reichweiten auf logarithmischer Skala', 'Portées sur une échelle logarithmique')));

  const kopf = [t(D('Netz', 'Réseau')), t(D('Ausdehnung', 'Étendue')), t(D('Beispiel', 'Exemple')), t(D('Technik', 'Technique'))];
  const z = [
    ['PAN', t(D('wenige Meter, Haus/Raum', 'quelques mètres, maison/pièce')), t(D('Smartphone koppelt Kopfhörer und Smartwatch; Thermostat wird per Bluetooth eingerichtet', 'le smartphone relie écouteurs et montre ; un thermostat est configuré par Bluetooth')), 'Bluetooth, NFC, Zigbee'],
    ['LAN', t(D('bis ≈ 1 km, Gebäude/Gelände', 'jusqu’à ≈ 1 km, bâtiment/site')), t(D('Hausnetz mit Router und Switch; Gebäudenetz mit KNX-IP-Router und BACnet/IP', 'réseau domestique avec routeur et switch ; réseau du bâtiment avec routeur KNX IP et BACnet/IP')), t(D('Ethernet, WLAN', 'Ethernet, Wi-Fi'))],
    ['MAN', t(D('bis ≈ 100 km, Gemeinde/Stadt', 'jusqu’à ≈ 100 km, commune/ville')), t(D('Glasfasernetz der Gemeinde verbindet Rathaus, Schulen, Kläranlage und Straßenbeleuchtung', 'réseau fibre de la commune reliant mairie, écoles, station d’épuration et éclairage public')), t(D('Glasfaser, LoRaWAN', 'fibre, LoRaWAN'))],
    ['WAN', t(D('über 100 km, Land/Kontinent', 'plus de 100 km, pays/continent')), t(D('Netz eines Anbieters im ganzen Land; Fernwartung der GLT über VPN zwischen Standorten', 'réseau d’un opérateur dans tout le pays ; télémaintenance de la GTC par VPN entre sites')), t(D('Glasfaser, Mobilfunk, VPN', 'fibre, réseau mobile, VPN'))],
    ['GAN', t(D('weltweit', 'mondiale')), t(D('Internet, Cloud-Dienste, Satellitenverbindung zu einer entlegenen Anlage', 'Internet, services cloud, liaison satellite vers une installation isolée')), t(D('Seekabel, Satellit', 'câbles sous-marins, satellite'))],
  ];

  fuelle(el, [
    H.p(t(D(
      'Netze werden nach ihrer räumlichen Ausdehnung eingeteilt. Jede größere Stufe verbindet viele Netze der kleineren Stufe: Das Haus- oder Gebäudenetz (LAN) hängt am Netz der Gemeinde oder des Anbieters (MAN, WAN), diese wiederum am weltweiten Internet (GAN).',
      'Les réseaux sont classés selon leur étendue géographique. Chaque niveau supérieur relie de nombreux réseaux du niveau inférieur : le réseau de la maison ou du bâtiment (LAN) est relié au réseau de la commune ou de l’opérateur (MAN, WAN), qui est lui-même relié à l’Internet mondial (GAN).'))),
    H.abb(bild, t(D('Abb. 1 – Netzgrößen von PAN bis GAN', 'Fig. 1 – Tailles de réseau du PAN au GAN'))),
    H.abb(skala, t(D('Abb. 2 – Typische Reichweiten (logarithmische Skala, Grenzen fließend)', 'Fig. 2 – Portées typiques (échelle logarithmique, limites indicatives)'))),
    H.tab(kopf, z, { cap: t(D('Netzgrößen mit Beispielen', 'Tailles de réseau avec exemples')) }),
    H.merk(t(D(
      'Die Grenzen sind Richtwerte. Entscheidend ist, wer das Netz betreibt: PAN und LAN gehören dem Nutzer, MAN und WAN meist einem Netzbetreiber, mit dem ein Vertrag besteht.',
      'Les limites sont indicatives. L’élément décisif est l’exploitant du réseau : PAN et LAN appartiennent à l’utilisateur, MAN et WAN le plus souvent à un opérateur avec lequel un contrat est conclu.'))),
  ]);
}

// ---------------------------------------------------------------- 6 Satelliten

function zeichneSatelliten(el, ctx) {
  const t = ctx.T;
  const RE = 6371, C = 300000;
  const idH = uid('sat-hoehe'), idAbb = uid('sat'), idAus = uid('sat-aus');
  let h = 550;
  const cx = 30, cy = 740, s = 730 / (RE + 35786);
  const bogen = (R) => `M${cx} ${r1(cy - R * s)} A${r1(R * s)} ${r1(R * s)} 0 0 1 ${r1(cx + R * s)} ${cy}`;
  const ring = (R1, R2) => `${bogen(R2)} L${r1(cx + R1 * s)} ${cy} A${r1(R1 * s)} ${r1(R1 * s)} 0 0 0 ${cx} ${r1(cy - R1 * s)} Z`;
  const pol = (R, w) => [cx + R * s * Math.cos((w * Math.PI) / 180), cy - R * s * Math.sin((w * Math.PI) / 180)];

  function bild() {
    let a = '';
    a += pa(ring(RE + 2000, RE + 35786), { f: '--akzent', op: 0.06, s: 'none' });
    a += pa(ring(RE + 160, RE + 2000), { f: '--akzent', op: 0.3, s: 'none' });
    a += pa(`M${cx} ${cy} L${cx} ${r1(cy - RE * s)} A${r1(RE * s)} ${r1(RE * s)} 0 0 1 ${r1(cx + RE * s)} ${cy} Z`, { f: '--flaeche2', s: '--text', w: 2 });
    a += tx(cx + 22, cy - 22, t(D('Erde', 'Terre')), { g: 15, b: true });
    a += tx(cx + 22, cy - 5, 'R = 6371 km', { g: 13, f: '--text2' });
    const bahnen = [
      { hh: 20180, n: 'GPS 20 180 km', w: 1.2, d: '6 4' },
      { hh: 23222, n: 'Galileo 23 222 km', w: 1.2, d: '6 4' },
      { hh: 35786, n: 'GEO 35 786 km', w: 2.5 },
    ];
    for (const b of bahnen) {
      a += pa(bogen(RE + b.hh), { s: '--text', w: b.w, d: b.d });
      a += tx(cx + 8, cy - (RE + b.hh) * s + 34, b.n.replace(/(\d+) (\d{3})/, (m, x, y) => zahl(Number(x + y))), { g: 14, b: b.hh === 35786 });
    }
    // Beschriftung der Bänder
    let [lx, ly] = pol(RE + 1000, 30);
    a += pa(`M${r1(lx)} ${r1(ly)} L250 610 L262 610`, { s: '--text', w: 1 });
    a += tx(268, 606, t(D('LEO 160–2000 km', 'LEO 160–2000 km')), { g: 15, b: true });
    a += tx(268, 624, t(D('ISS ≈ 420 km, Internet ≈ 550 km', 'ISS ≈ 420 km, Internet ≈ 550 km')), { g: 13, f: '--text2' });
    [lx, ly] = pol(RE + 12000, 38);
    a += tx(lx, ly, t(D('MEO 2000–35 786 km', 'MEO 2000–35 786 km')).replace('35 786', zahl(35786)), { g: 15, b: true });
    // Höhenachse
    a += ln(cx + RE * s, cy, cx + (RE + 35786) * s, cy, { s: '--text2', w: 1 });
    for (const km of [0, 10000, 20000, 30000]) {
      const x = cx + (RE + km) * s;
      a += ln(x, cy, x, cy + 6, { s: '--text2', w: 1 });
      a += tx(x, cy + 22, zahl(km), { a: 'middle', g: 13, f: '--text2' });
    }
    a += tx(cx + (RE + 35786) * s, cy + 42, t(D('Höhe über der Erdoberfläche in km', 'Altitude au-dessus de la surface en km')), { a: 'end', g: 13, f: '--text2' });
    // gewählte Bahn und Signalweg
    a += pa(bogen(RE + h), { s: '--warn', w: 2, d: '3 3' });
    const [sx, sy] = pol(RE + h, 62), [ex, ey] = pol(RE, 62);
    a += pf(ex, ey, sx, sy, { s: '--warn', w: 2, k: 10 });
    a += re(sx - 7, sy - 7, 14, 14, { f: '--warn', s: '--text', w: 1 });
    a += ln(sx - 18, sy + 9, sx + 18, sy - 9, { s: '--text', w: 3 });
    const lauf = (h / C) * 1000;
    a += tx(785, 40, `h = ${zahl(h)} km`, { a: 'end', g: 16, b: true });
    a += tx(785, 62, `t = h / c = ${zahl(lauf, lauf < 10 ? 2 : 1)} ms`, { a: 'end', g: 16, b: true, f: '--warn' });
    return svg(800, 792, a, t(D('Erde mit Satellitenbahnen, maßstäblich', 'La Terre avec les orbites des satellites, à l’échelle')));
  }

  function ausgabe() {
    const tt = (h / C) * 1000;
    const f = (v) => zahl(v, v < 10 ? 2 : 1);
    return `<dl class="w-werte">
      <div><dt>${esc(t(D('Bahnhöhe h', 'Altitude h')))}</dt><dd>${zahl(h)} km</dd></div>
      <div><dt>${esc(t(D('Laufzeit einfache Strecke t = h / c', 'Temps de propagation simple t = h / c')))}</dt><dd>${f(tt)} ms</dd></div>
      <div><dt>${esc(t(D('Bodenstation → Satellit → Nutzer (2 t)', 'Station sol → satellite → utilisateur (2 t)')))}</dt><dd>${f(2 * tt)} ms</dd></div>
      <div><dt>${esc(t(D('Anfrage und Antwort über den Satelliten (4 t)', 'Requête et réponse via le satellite (4 t)')))}</dt><dd>${f(4 * tt)} ms</dd></div>
    </dl>`;
  }

  const kopf = [t(D('Bahn', 'Orbite')), t(D('Höhe', 'Altitude')), t(D('Umlaufzeit', 'Période')), t(D('Laufzeit t', 'Temps t')), t(D('Anwendungen', 'Applications'))];
  const z = [
    ['LEO (Low Earth Orbit)', '160–2000 km', t(D('≈ 90–127 min', '≈ 90–127 min')), t(D('0,5–7 ms (550 km: 1,8 ms)', '0,5–7 ms (550 km : 1,8 ms)')), t(D('Satelliten-Internet mit tausenden Satelliten, Erdbeobachtung, Raumstation ISS', 'Internet par satellite avec des milliers de satellites, observation de la Terre, station spatiale ISS'))],
    ['MEO (Medium Earth Orbit)', '2000–35 786 km'.replace('35 786', zahl(35786)), t(D('GPS 11 h 58 min, Galileo 14 h 05 min', 'GPS 11 h 58 min, Galileo 14 h 05 min')), t(D('GPS: 67,3 ms', 'GPS : 67,3 ms')), t(D('Satellitennavigation (GPS, Galileo), Datenverbindungen mittlerer Laufzeit', 'navigation par satellite (GPS, Galileo), liaisons de données à temps de propagation moyen'))],
    ['GEO (Geostationary Orbit)', '35 786 km'.replace('35 786', zahl(35786)), t(D('23 h 56 min – steht scheinbar still', '23 h 56 min – paraît immobile')), '119,3 ms', t(D('Fernseh-Direktempfang mit fest ausgerichteter Schüssel, Wettersatelliten, Kommunikation', 'réception TV directe avec parabole fixe, satellites météo, communication'))],
  ];

  const root = fuelle(el, [
    H.p(t(D(
      'Satelliten umkreisen die Erde auf drei Bahnklassen. Je höher die Bahn, desto größer das abgedeckte Gebiet, aber desto länger braucht das Funksignal. Funkwellen breiten sich mit Lichtgeschwindigkeit aus, gerechnet mit c = 300 000 km/s.',
      'Les satellites tournent autour de la Terre sur trois classes d’orbites. Plus l’orbite est haute, plus la zone couverte est grande, mais plus le signal radio met de temps. Les ondes radio se propagent à la vitesse de la lumière, calculée avec c = 300 000 km/s.')).replace('300 000', zahl(300000))),
    H.regler(idH, t(D('Bahnhöhe h in km', 'Altitude h en km')), 160, 36000, 10, h, 'km'),
    `<div id="${idAus}" aria-live="polite">${ausgabe()}</div>`,
    H.abb(bild(), t(D('Abb. 1 – Erde und Bahnen maßstäblich (Viertelansicht); Pfeil: Signalweg senkrecht zum Satelliten', 'Fig. 1 – Terre et orbites à l’échelle (vue d’un quart) ; flèche : trajet du signal à la verticale du satellite')), { innen: idAbb }),
    H.p(t(D(
      'Beispiel GEO: t = 35 786 km / 300 000 km/s = 0,1193 s ≈ 119 ms. Ein Signal von der Bodenstation über den Satelliten zum Nutzer braucht etwa 239 ms, eine Anfrage mit Antwort rund 477 ms. Für Fernsehen spielt das keine Rolle, für Telefonie und Fernsteuerung ist die Verzögerung spürbar. LEO-Satelliten erreichen kurze Laufzeiten, müssen aber in großer Zahl kreisen, weil jeder nur wenige Minuten über einem Ort steht.',
      'Exemple GEO : t = 35 786 km / 300 000 km/s = 0,1193 s ≈ 119 ms. Un signal de la station sol au satellite puis à l’utilisateur met environ 239 ms, une requête avec réponse environ 477 ms. Pour la télévision, cela ne joue aucun rôle ; pour la téléphonie et la commande à distance, le retard est perceptible. Les satellites LEO offrent des temps courts, mais doivent être très nombreux, car chacun ne reste que quelques minutes au-dessus d’un lieu.'))
      .replace(/35 786/g, zahl(35786)).replace(/300 000/g, zahl(300000))),
    H.tab(kopf, z, { cap: t(D('Bahnklassen im Vergleich', 'Comparaison des classes d’orbites')) }),
    H.merk(t(D(
      'Die Rechnung gilt für den Satelliten genau senkrecht über dem Ort. Steht er tiefer am Himmel, ist der Weg länger; dazu kommen Verarbeitungszeiten in Satellit, Bodenstation und Netz.',
      'Le calcul vaut pour un satellite exactement à la verticale du lieu. S’il est plus bas sur l’horizon, le trajet est plus long ; s’y ajoutent les temps de traitement dans le satellite, la station sol et le réseau.'))),
  ]);
  const inp = root.querySelector('#' + idH);
  inp.addEventListener('input', () => {
    h = Number(inp.value);
    root.querySelector('#' + idH + '-wert').textContent = `${zahl(h)} km`;
    root.querySelector('#' + idAbb).innerHTML = bild();
    root.querySelector('#' + idAus).innerHTML = ausgabe();
  });
}

// ---------------------------------------------------------------- 7 Topologien

function zeichneTopologien(el, ctx) {
  const t = ctx.T;
  const kn = (x, y) => re(x - 13, y - 10, 26, 20, { f: '--flaeche', rx: 3 });
  const zentral = (x, y, s) => re(x - 32, y - 13, 64, 26, { f: '--flaeche2', rx: 3 }) + tx(x, y + 5, s, { a: 'middle', g: 13, b: true });
  let a = '';
  const panel = (i) => [i < 3 ? 133 + i * 267 : 267 + (i - 3) * 267, i < 3 ? 110 : 345];
  // Bus
  {
    const [x, y] = panel(0);
    a += ln(x - 110, y, x + 110, y, { w: 2.5 });
    a += re(x - 118, y - 8, 8, 16, { f: '--text', s: 'none' }) + re(x + 110, y - 8, 8, 16, { f: '--text', s: 'none' });
    [-80, -30, 20, 70].forEach((dx, i) => { const yy = y + (i % 2 ? 45 : -45); a += ln(x + dx, y, x + dx, yy, {}) + kn(x + dx, yy); });
  }
  // Stern
  {
    const [x, y] = panel(1);
    for (let k = 0; k < 6; k++) {
      const w = (k * 60 * Math.PI) / 180, px = x + 80 * Math.cos(w), py = y + 62 * Math.sin(w);
      a += ln(x, y, px, py, {}) + kn(px, py);
    }
    a += zentral(x, y, 'Switch');
  }
  // Ring
  {
    const [x, y] = panel(2);
    a += `<ellipse cx="${x}" cy="${y}" rx="80" ry="62" fill="none" stroke="${farbe('--text')}" stroke-width="1.5"/>`;
    for (let k = 0; k < 6; k++) { const w = ((k * 60 + 30) * Math.PI) / 180; a += kn(x + 80 * Math.cos(w), y + 62 * Math.sin(w)); }
  }
  // Baum
  {
    const [x, y] = panel(3);
    const w = [x, y - 60], z1 = [x - 70, y], z2 = [x + 70, y];
    a += ln(w[0], w[1], z1[0], z1[1], {}) + ln(w[0], w[1], z2[0], z2[1], {});
    for (const [zx, zy] of [z1, z2]) for (const dx of [-35, 0, 35]) a += ln(zx, zy, zx + dx, zy + 60, {}) + kn(zx + dx, zy + 60);
    a += zentral(w[0], w[1], 'Router') + zentral(z1[0], z1[1], 'Switch') + zentral(z2[0], z2[1], 'Switch');
  }
  // Masche
  {
    const [x, y] = panel(4);
    const p = [[-85, -40], [-15, -70], [70, -50], [-60, 40], [20, 15], [85, 50]].map(([dx, dy]) => [x + dx, y + dy]);
    const kanten = [[0, 1], [1, 2], [0, 3], [1, 4], [2, 4], [3, 4], [4, 5], [2, 5], [0, 4], [3, 5]];
    for (const [i, j] of kanten) a += ln(p[i][0], p[i][1], p[j][0], p[j][1], {});
    for (const [px, py] of p) a += kn(px, py);
  }
  const namen = [D('Bus (Linie)', 'Bus (ligne)'), D('Stern', 'Étoile'), D('Ring', 'Anneau'), D('Baum', 'Arbre'), D('Masche', 'Maillage')];
  const bsp = [D('RS-485, Modbus RTU', 'RS-485, Modbus RTU'), D('Ethernet mit Switch', 'Ethernet avec switch'), D('Glasfaserring mit Redundanz', 'anneau fibre redondant'), D('KNX, Gebäudeverkabelung', 'KNX, câblage du bâtiment'), D('Zigbee, Thread, Z-Wave', 'Zigbee, Thread, Z-Wave')];
  for (let i = 0; i < 5; i++) {
    const [x, y] = panel(i);
    a += tx(x, y + 95, t(namen[i]), { a: 'middle', g: 16, b: true }) + tx(x, y + 114, t(bsp[i]), { a: 'middle', g: 13, f: '--text2' });
  }
  a += re(48, 236, 6, 12, { f: '--text', s: 'none' }) + tx(62, 247, t(D('Abschlusswiderstand', 'résistance de terminaison')), { g: 13, f: '--text2' });
  const grund = svg(800, 470, a, t(D('Grundformen der Netztopologie', 'Topologies de base')));

  // KNX-Topologie
  let b = '';
  b += ln(30, 60, 770, 60, { w: 3 }) + tx(30, 45, t(D('Bereichslinie (0.0.x) bzw. IP-Backbone', 'Ligne de zones (0.0.x) ou dorsale IP')), { g: 14, b: true });
  for (const [bx, nr] of [[200, 1], [580, 2]]) {
    b += ln(bx, 60, bx, 95, {}) + re(bx - 42, 95, 84, 32, { f: '--flaeche2', rx: 3 }) + tx(bx, 116, `${t(D('BK', 'CZ'))} ${nr}.0.0`, { a: 'middle', g: 13, b: true });
    b += ln(bx, 127, bx, 155, {}) + ln(bx - 150, 155, bx + 150, 155, { w: 2.5 });
    b += tx(bx - 150, 148, `${t(D('Hauptlinie', 'Ligne principale'))} ${nr}.0.x`, { g: 13, f: '--text2' });
    for (const [dx, ln_] of [[-80, 1], [80, 2]]) {
      const lx = bx + dx;
      b += ln(lx, 155, lx, 180, {}) + re(lx - 42, 180, 84, 30, { f: '--flaeche2', rx: 3 }) + tx(lx, 200, `${t(D('LK', 'CL'))} ${nr}.${ln_}.0`, { a: 'middle', g: 13, b: true });
      b += ln(lx, 210, lx, 395, { w: 2 });
      b += ln(lx, 232, lx + 12, 232, { w: 1.5 }) + re(lx + 12, 222, 30, 20, { f: '--bg', rx: 2, w: 1 }) + tx(lx + 27, 237, t(D('SV', 'AL')), { a: 'middle', g: 13 });
      const tn = [`${nr}.${ln_}.1`, `${nr}.${ln_}.2`, '⋮', `${nr}.${ln_}.64`];
      tn.forEach((s, i) => {
        const y = 262 + i * 36;
        if (s === '⋮') { b += tx(lx - 44, y + 16, s, { a: 'middle', g: 16 }); return; }
        b += ln(lx - 14, y + 11, lx, y + 11, { w: 1.5 }) + ci(lx, y + 11, 2.5, { f: '--text', s: 'none' }) + re(lx - 74, y, 60, 22, { f: '--flaeche', rx: 3, w: 1 }) + tx(lx - 44, y + 16, s, { a: 'middle', g: 13, mono: true });
      });
    }
  }
  b += tx(770, 116, t(D('… bis 15 Bereiche', '… jusqu’à 15 zones')), { a: 'end', g: 13, f: '--text2' });
  b += tx(30, 425, t(D('BK Bereichskoppler · LK Linienkoppler · SV Spannungsversorgung mit Drossel · Adresse Bereich.Linie.Teilnehmer', 'CZ coupleur de zone · CL coupleur de ligne · AL alimentation avec self · adresse zone.ligne.participant')), { g: 13, f: '--text2' });
  const knx = svg(800, 440, b, t(D('KNX-Topologie mit Bereichen, Linien und Teilnehmern', 'Topologie KNX avec zones, lignes et participants')));

  const kopf = [t(D('Topologie', 'Topologie')), t(D('Vorteile', 'Avantages')), t(D('Nachteile', 'Inconvénients'))];
  const z = [
    [t(namen[0]), t(D('wenig Kabel, einfach zu erweitern', 'peu de câble, extension simple')), t(D('ein Leitungsfehler stört alle; Teilnehmer teilen sich die Datenrate; Abschluss an beiden Enden nötig', 'un défaut de ligne perturbe tous les participants ; débit partagé ; terminaison nécessaire aux deux extrémités'))],
    [t(namen[1]), t(D('Ausfall einer Leitung trifft nur ein Gerät; Fehler leicht zu finden; volle Datenrate je Anschluss', 'la panne d’une liaison ne touche qu’un appareil ; défauts faciles à localiser ; plein débit par port')), t(D('viel Kabel; fällt der zentrale Knoten aus, steht alles', 'beaucoup de câble ; si le nœud central tombe en panne, tout s’arrête'))],
    [t(namen[2]), t(D('berechenbare Laufzeit; als Redundanzring übersteht er eine Unterbrechung', 'temps de propagation prévisible ; en anneau redondant, il supporte une coupure')), t(D('ohne Redundanz trennt eine Unterbrechung den Ring; Erweitern unterbricht den Betrieb', 'sans redondance, une coupure sépare l’anneau ; une extension interrompt le fonctionnement'))],
    [t(namen[3]), t(D('klar gegliedert, große Ausdehnung, Verkehr bleibt im Ast', 'structure claire, grande étendue, le trafic reste dans la branche')), t(D('fällt ein Knoten aus, ist der Ast darunter getrennt', 'si un nœud tombe en panne, la branche en dessous est isolée'))],
    [t(namen[4]), t(D('mehrere Wege, sehr ausfallsicher, Funknetze heilen sich selbst', 'plusieurs chemins, très fiable, les réseaux radio se réorganisent seuls')), t(D('aufwendig; Wege und Laufzeiten schwer vorherzusagen', 'complexe ; chemins et temps de propagation difficiles à prévoir'))],
  ];

  fuelle(el, [
    H.p(t(D(
      'Die Topologie beschreibt, wie die Teilnehmer eines Netzes miteinander verbunden sind. Sie bestimmt Kabelmenge, Ausfallsicherheit und Fehlersuche.',
      'La topologie décrit comment les participants d’un réseau sont reliés entre eux. Elle détermine la quantité de câble, la fiabilité et la recherche de défauts.'))),
    H.abb(grund, t(D('Abb. 1 – Bus, Stern, Ring, Baum und Masche', 'Fig. 1 – Bus, étoile, anneau, arbre et maillage'))),
    H.tab(kopf, z, { cap: t(D('Vor- und Nachteile der Topologien', 'Avantages et inconvénients des topologies')) }),
    H.h(t(D('KNX: Bereich, Linie, Teilnehmer', 'KNX : zone, ligne, participant'))),
    H.abb(knx, t(D('Abb. 2 – Hierarchische KNX-Topologie (Baum)', 'Fig. 2 – Topologie hiérarchique KNX (arbre)'))),
    H.p(t(D(
      'KNX TP ist als Baum aufgebaut. Eine Linie trägt bis zu 64 Teilnehmer je Liniensegment, mit Linienverstärkern bis 255. Jede Linie hat eine eigene Spannungsversorgung. Linienkoppler verbinden bis zu 15 Linien über die Hauptlinie zu einem Bereich, Bereichskoppler bis zu 15 Bereiche über die Bereichslinie. Koppler filtern Telegramme, sodass Verkehr einer Linie nicht das ganze Netz belastet. Heute übernehmen oft KNX-IP-Router die Aufgabe der Koppler, die Bereichslinie ist dann ein IP-Netz.',
      'Le KNX TP est organisé en arbre. Une ligne accepte jusqu’à 64 participants par segment de ligne, jusqu’à 255 avec des répéteurs de ligne. Chaque ligne a sa propre alimentation. Les coupleurs de ligne relient jusqu’à 15 lignes via la ligne principale pour former une zone, les coupleurs de zone jusqu’à 15 zones via la ligne de zones. Les coupleurs filtrent les télégrammes, de sorte que le trafic d’une ligne ne charge pas tout le réseau. Aujourd’hui, des routeurs KNX IP remplacent souvent les coupleurs ; la ligne de zones est alors un réseau IP.'))),
    H.merk(t(D(
      'Die physikalische Adresse Bereich.Linie.Teilnehmer gibt den Ort eines Geräts in der Topologie an. Koppler tragen die Teilnehmernummer 0 (z. B. 1.2.0), KNX TP erlaubt beliebige Verzweigungen, aber keine Ringe.',
      'L’adresse physique zone.ligne.participant indique la place d’un appareil dans la topologie. Les coupleurs portent le numéro de participant 0 (p. ex. 1.2.0) ; le KNX TP autorise toutes les dérivations, mais pas les boucles.'))),
  ]);
}

// ---------------------------------------------------------------- 8 Regelkreis

const RK_BSP = {
  raum: {
    n: D('Raumtemperatur', 'Température ambiante'),
    regler: [D('Raumtemperatur-', 'Régulateur de'), D('regler (KNX, PI)', 'température (KNX, PI)')],
    stellglied: [D('Stellantrieb am', 'Servomoteur sur'), D('Heizkörperventil', 'vanne de radiateur')],
    strecke: [D('Raum mit', 'Pièce avec'), D('Heizkörper', 'radiateur')],
    messglied: [D('Temperaturfühler', 'Sonde de température'), D('im Raum (PT1000)', 'ambiante (PT1000)')],
    w: D('Sollwert 21 °C am Raumbediengerät', 'consigne 21 °C sur l’unité d’ambiance'),
    y: D('Stellsignal 0–100 % an den Stellantrieb', 'signal de commande 0–100 % vers le servomoteur'),
    z: D('Sonne, offenes Fenster, Personen, Außentemperatur', 'soleil, fenêtre ouverte, personnes, température extérieure'),
    zk: D('Sonne, Fenster', 'soleil, fenêtre'),
    x: D('Ist-Temperatur im Raum', 'température réelle de la pièce'),
  },
  becken: {
    n: D('Beckenwasser', 'Eau de bassin'),
    regler: [D('DDC-Regler', 'Régulateur DDC'), D('Schwimmbad (PI)', 'piscine (PI)')],
    stellglied: [D('Dreiwege-Mischventil', 'Vanne trois voies'), D('am Wärmetauscher', 'de l’échangeur')],
    strecke: [D('Schwimmbecken', 'Bassin de natation'), D('25 m, 375 m³', '25 m, 375 m³')],
    messglied: [D('Tauchfühler PT100', 'Sonde PT100,'), D('im Filterkreis', 'circuit de filtration')],
    w: D('Sollwert 28 °C', 'consigne 28 °C'),
    y: D('0–10 V an den Ventilantrieb', '0–10 V vers le servomoteur de vanne'),
    z: D('kaltes Frischwasser, Badegäste, Verdunstung', 'eau d’appoint froide, baigneurs, évaporation'),
    zk: D('Frischwasser, Badegäste', 'eau d’appoint, baigneurs'),
    x: D('Temperatur des Beckenwassers', 'température de l’eau du bassin'),
  },
  druck: {
    n: D('Druckluft', 'Air comprimé'),
    regler: [D('Druckregler', 'Régulateur de pression'), D('in der SPS (PI)', 'dans l’API (PI)')],
    stellglied: [D('Frequenzumrichter', 'Variateur de fréquence'), D('+ Kompressormotor', '+ moteur compresseur')],
    strecke: [D('Druckluftbehälter', 'Réservoir d’air'), D('und Leitungsnetz', 'et réseau de conduites')],
    messglied: [D('Drucktransmitter', 'Capteur de pression'), D('0–16 bar, 4–20 mA', '0–16 bar, 4–20 mA')],
    w: D('Solldruck 7 bar', 'pression de consigne 7 bar'),
    y: D('Drehzahlsollwert 4–20 mA an den Umrichter', 'consigne de vitesse 4–20 mA vers le variateur'),
    z: D('Druckluftentnahme durch Maschinen, Leckagen', 'consommation des machines, fuites'),
    zk: D('Entnahme, Leckage', 'consommation, fuites'),
    x: D('Druck im Netz', 'pression dans le réseau'),
  },
  licht: {
    n: D('Konstantlicht', 'Éclairage constant'),
    regler: [D('Lichtregler', 'Régulateur d’éclairage'), D('(DALI-Steuergerät)', '(contrôleur DALI)')],
    stellglied: [D('Dimmbares LED-', 'Driver LED'), D('Betriebsgerät (DALI)', 'gradable (DALI)')],
    strecke: [D('Raum mit Leuchten,', 'Local avec luminaires,'), D('Arbeitsfläche', 'plan de travail')],
    messglied: [D('Helligkeitssensor', 'Capteur de luminosité'), D('an der Decke', 'au plafond')],
    w: D('Sollwert 500 lx auf der Arbeitsfläche', 'consigne 500 lx sur le plan de travail'),
    y: D('Dimmwert 0–100 % als DALI-Befehl', 'valeur de gradation 0–100 % par commande DALI'),
    z: D('Tageslicht durch die Fenster', 'lumière du jour par les fenêtres'),
    zk: D('Tageslicht', 'lumière du jour'),
    x: D('Beleuchtungsstärke im Raum', 'éclairement dans le local'),
  },
};

function zeichneRegelkreis(el, ctx) {
  const t = ctx.T;
  let bsp = 'raum';
  const idWahl = uid('rk-wahl'), idAbb = uid('rk'), idTab = uid('rk-tab');

  function bild() {
    const B = RK_BSP[bsp];
    let a = '';
    const yM = 125, bh = 96, by = yM - bh / 2;
    const block = (x, w, titel, zeil) =>
      re(x, by, w, bh, { f: '--flaeche', rx: 4, w: 2 }) + tx(x + w / 2, by + 26, titel, { a: 'middle', g: 15, b: true }) +
      zeilen(x + w / 2, by + 52, zeil.map(t), { a: 'middle', g: 13, f: '--text2', lh: 18 });
    // Summierstelle
    const sx = 66;
    a += ci(sx, yM, 16, { f: '--bg', w: 2 }) + ln(sx - 11, yM - 11, sx + 11, yM + 11, { w: 1 }) + ln(sx - 11, yM + 11, sx + 11, yM - 11, { w: 1 });
    a += pf(4, yM, sx - 16, yM, { w: 2 }) + tx(8, yM - 10, 'w', { g: 17, b: true, i: true }) + tx(sx - 30, yM - 14, '+', { g: 15 });
    a += pf(sx + 16, yM, 120, yM, { w: 2 }) + tx(92, yM - 10, 'e', { g: 17, b: true, i: true });
    a += block(120, 160, t(D('Regler', 'Régulateur')), B.regler);
    a += pf(280, yM, 335, yM, { w: 2 }) + tx(300, yM - 10, 'y', { g: 17, b: true, i: true });
    a += block(335, 160, t(D('Stellglied', 'Organe de réglage')), B.stellglied);
    a += pf(495, yM, 545, yM, { w: 2 });
    a += block(545, 160, t(D('Regelstrecke', 'Système réglé')), B.strecke);
    a += pf(705, yM, 795, yM, { w: 2 }) + tx(770, yM - 10, 'x', { g: 17, b: true, i: true });
    // Störgröße
    a += pf(625, 14, 625, by, { w: 2, s: '--schlecht' }) + tx(637, 26, 'z', { g: 17, b: true, i: true, f: '--schlecht' });
    a += tx(615, 26, t(B.zk), { g: 13, a: 'end', f: '--schlecht' });
    // Rückführung über Messglied
    const yR = 300;
    a += ci(745, yM, 4, { f: '--text', s: 'none' });
    a += pfZug([[745, yM], [745, yR], [495, yR]], { w: 2 });
    a += re(335, yR - 42, 160, 84, { f: '--flaeche', rx: 4, w: 2 }) + tx(415, yR - 16, t(D('Messglied', 'Organe de mesure')), { a: 'middle', g: 15, b: true });
    a += zeilen(415, yR + 10, B.messglied.map(t), { a: 'middle', g: 13, f: '--text2', lh: 18 });
    a += pfZug([[335, yR], [sx, yR], [sx, yM + 16]], { w: 2 });
    a += tx(sx + 8, yM + 38, '−', { g: 18, b: true }) + tx(sx + 10, yR - 8, t(D('x (Messwert)', 'x (mesure)')), { g: 14, i: true });
    a += tx(560, yR + 30, t(D('Rückführung (Gegenkopplung)', 'Retour (contre-réaction)')), { g: 13, f: '--text2' });
    a += tx(10, 380, t(D('e = w − x · Wirkungsweg geschlossen: Regeln statt Steuern', 'e = w − x · chaîne fermée : réguler et non commander')), { g: 14 });
    return svg(800, 395, a, t(D('Blockschaltbild des Regelkreises', 'Schéma fonctionnel de la boucle de régulation')));
  }

  function tabelle() {
    const B = RK_BSP[bsp];
    const kopf = [t(D('Größe', 'Grandeur')), t(D('Name', 'Nom')), t(D('im Beispiel', 'dans l’exemple'))];
    return H.tab(kopf, [
      ['w', t(D('Führungsgröße (Sollwert)', 'grandeur de consigne')), t(B.w)],
      ['e', t(D('Regeldifferenz e = w − x', 'écart de réglage e = w − x')), t(D('vom Regler gebildet', 'formé par le régulateur'))],
      ['y', t(D('Stellgröße', 'grandeur réglante')), t(B.y)],
      ['z', t(D('Störgröße', 'grandeur perturbatrice')), t(B.z)],
      ['x', t(D('Regelgröße (Istwert)', 'grandeur réglée (valeur réelle)')), t(B.x)],
    ], { cap: t(D('Größen im Regelkreis', 'Grandeurs de la boucle de régulation')) });
  }

  const root = fuelle(el, [
    H.p(t(D(
      'Ein Regelkreis hält eine Größe trotz Störungen auf einem Sollwert. Das Messglied erfasst die Regelgröße x, der Regler vergleicht sie mit der Führungsgröße w und bildet aus der Regeldifferenz e die Stellgröße y. Das Stellglied greift in die Regelstrecke ein. Weil der Messwert zurückgeführt wird, ist der Wirkungsweg geschlossen.',
      'Une boucle de régulation maintient une grandeur à une valeur de consigne malgré les perturbations. L’organe de mesure saisit la grandeur réglée x, le régulateur la compare à la grandeur de consigne w et forme, à partir de l’écart de réglage e, la grandeur réglante y. L’organe de réglage agit sur le système réglé. Comme la mesure est renvoyée, la chaîne d’action est fermée.'))),
    H.knoepfe(idWahl, t(D('Beispiel', 'Exemple')), Object.entries(RK_BSP).map(([k, v]) => ({ w: k, t: t(v.n) })), bsp),
    H.abb(bild(), t(D('Abb. 1 – Regelkreis nach DIN IEC 60050-351 mit den Geräten des Beispiels', 'Fig. 1 – Boucle de régulation selon CEI 60050-351 avec les appareils de l’exemple')), { innen: idAbb }),
    `<div id="${idTab}">${tabelle()}</div>`,
    H.merk(t(D(
      'Im Summierpunkt wird der Messwert abgezogen (Minuszeichen): Ist x zu groß, wird e negativ und der Regler nimmt die Stellgröße zurück. Diese Gegenkopplung macht den Kreis stabil.',
      'Au comparateur, la mesure est soustraite (signe moins) : si x est trop grand, e devient négatif et le régulateur réduit la grandeur réglante. Cette contre-réaction rend la boucle stable.'))),
  ]);
  knopfGruppe(root, idWahl, (w) => {
    bsp = w;
    root.querySelector('#' + idAbb).innerHTML = bild();
    root.querySelector('#' + idTab).innerHTML = tabelle();
  });
}

// ---------------------------------------------------------------- 9 Regler-Simulator

/** Simuliert PT1-Strecke mit Totzeit, Messfühler (PT1) und Regler (Euler). Werte in %. */
function simuliere(p) {
  const Ks = 1, T1 = 20, Tt = 4, Tm = 3, dt = 0.05, tEnde = 200, W = 60, Z = -20, Tf = 1;
  const n = Math.round(tEnde / dt), nt = Math.round(Tt / dt);
  const yHist = new Float64Array(n + 1);
  const erg = { t: [], x: [], y: [], w: [] };
  let x = 0, xm = 0, I = 0, d = 0, yZp = 100, schaltungen = 0;
  for (let k = 0; k <= n; k++) {
    const tk = k * dt;
    const z = tk >= tEnde / 2 ? Z : 0;
    const e = W - xm; // der Regler sieht den Messwert
    let y;
    if (p.art === 'zp') {
      const neu = xm < W - p.H / 2 ? 100 : xm > W + p.H / 2 ? 0 : yZp;
      if (neu !== yZp) schaltungen++;
      yZp = neu; y = neu;
    } else {
      const mitI = p.art === 'PI' || p.art === 'PID';
      const mitD = p.art === 'PD' || p.art === 'PID';
      const dxm = (x - xm) / Tm; // Änderungsgeschwindigkeit des Messwerts
      d += (dt / Tf) * (dxm - d);
      const u = p.Kp * (e + (mitI ? I / p.Tn : 0) - (mitD ? p.Tv * d : 0));
      y = Math.min(100, Math.max(0, u));
      // Integrator nur, wenn die Stellgröße nicht begrenzt wird oder e aus der Begrenzung herausführt
      if (mitI && (u === y || (u > 100 && e < 0) || (u < 0 && e > 0))) I += e * dt;
    }
    yHist[k] = y;
    if (k % 5 === 0) { erg.t.push(tk); erg.x.push(x); erg.y.push(y); erg.w.push(W); }
    const yd = k >= nt ? yHist[k - nt] : 0;
    x += (dt * (Ks * (yd + z) - x)) / T1;
    xm += (dt * (x - xm)) / Tm;
  }
  erg.schaltungen = schaltungen;
  erg.W = W; erg.tEnde = tEnde;
  return erg;
}

function kennwerte(s) {
  const bereich = (a, b) => s.t.map((tk, i) => [tk, s.x[i]]).filter(([tk]) => tk >= a && tk < b).map(([, v]) => v);
  const mittel = (v) => v.reduce((q, w) => q + w, 0) / v.length;
  const h = s.tEnde / 2;
  const v1 = bereich(0.8 * h, h), v2 = bereich(1.8 * h, 2 * h + 1);
  const x1 = mittel(v1), x2 = mittel(v2);
  const sw1 = Math.max(...v1) - Math.min(...v1), sw2 = Math.max(...v2) - Math.min(...v2);
  const vor = bereich(0, h);
  const xmax = Math.max(...vor);
  const ue = x1 > 1 ? Math.max(0, ((xmax - x1) / x1) * 100) : 0;
  // Ausregelzeit: letzter Zeitpunkt vor der Störung außerhalb ±2 % um den Endwert
  let taus = null;
  if (sw1 < 1) {
    taus = 0;
    s.t.forEach((tk, i) => { if (tk < h && Math.abs(s.x[i] - x1) > 0.02 * x1) taus = tk; });
  }
  return { e1: s.W - x1, e2: s.W - x2, sw1, sw2, ue, taus, ruhig: sw1 < 1 && sw2 < 1 };
}

function zeichneSimulator(el, ctx) {
  const t = ctx.T;
  const p = { art: 'PI', Kp: 3, Tn: 15, Tv: 2, H: 4 };
  const id = { art: uid('sim-art'), Kp: uid('sim-kp'), Tn: uid('sim-tn'), Tv: uid('sim-tv'), H: uid('sim-h'), abb: uid('sim'), kw: uid('sim-kw') };
  const L = 64, R = 785, O = 36, U = 390, tE = 200;
  const X = (tk) => L + ((R - L) * tk) / tE, Y = (v) => U - ((U - O) * v) / 100;

  function bild(s) {
    let a = '';
    for (let tk = 0; tk <= tE; tk += 20) {
      a += ln(X(tk), O, X(tk), U, { s: '--linie', w: tk % 100 === 0 ? 1.2 : 0.7 });
      a += tx(X(tk), U + 20, String(tk), { a: 'middle', g: 13, f: '--text2' });
    }
    for (let v = 0; v <= 100; v += 20) {
      a += ln(L, Y(v), R, Y(v), { s: '--linie', w: 0.7 });
      a += tx(L - 8, Y(v) + 5, String(v), { a: 'end', g: 13, f: '--text2' });
    }
    a += ln(L, U, R + 8, U, { w: 1.5 }) + ln(L, U, L, O - 8, { w: 1.5 });
    a += tx(R, U + 40, t(D('t in s', 't en s')), { a: 'end', g: 14 }) + tx(L - 8, O - 16, '%', { a: 'end', g: 14 });
    // Störung
    a += ln(X(100), O, X(100), U, { s: '--schlecht', w: 1.5, d: '6 4' });
    a += tx(X(100) + 6, O + 16, t(D('Störung z = −20 %', 'perturbation z = −20 %')), { g: 13, f: '--schlecht' });
    const pfad = (werte) => werte.map((v, i) => (i ? 'L' : 'M') + r1(X(s.t[i])) + ' ' + r1(Y(v))).join(' ');
    a += pa(`M${X(0)} ${Y(0)} L${X(0)} ${Y(s.W)} L${X(tE)} ${Y(s.W)}`, { s: '--text2', w: 2, d: '8 5' });
    a += pa(pfad(s.y), { s: '--warn', w: 1.6 });
    a += pa(pfad(s.x), { s: '--akzent', w: 3 });
    return svg(800, 442, a, t(D('Verlauf von Führungsgröße, Regelgröße und Stellgröße', 'Évolution de la consigne, de la grandeur réglée et de la grandeur réglante')));
  }

  function werte(s) {
    const k = kennwerte(s);
    const f1 = (v) => zahl(v, 1);
    const zeilen_ = [];
    if (p.art === 'zp') {
      zeilen_.push([t(D('Mittlere Abweichung vor / nach der Störung', 'Écart moyen avant / après la perturbation')), `${f1(k.e1)} % / ${f1(k.e2)} %`]);
      zeilen_.push([t(D('Schwankung von x (Spitze–Spitze)', 'Oscillation de x (crête à crête)')), `${f1(k.sw1)} % / ${f1(k.sw2)} %`]);
      zeilen_.push([t(D('Schaltspiele in 200 s', 'Commutations en 200 s')), String(s.schaltungen)]);
    } else {
      zeilen_.push([t(D('Bleibende Regelabweichung vor der Störung', 'Écart permanent avant la perturbation')), k.sw1 < 1 ? `${f1(k.e1)} %` : t(D('nicht eingeschwungen', 'non stabilisé'))]);
      zeilen_.push([t(D('Bleibende Regelabweichung nach der Störung', 'Écart permanent après la perturbation')), k.sw2 < 1 ? `${f1(k.e2)} %` : t(D('nicht eingeschwungen', 'non stabilisé'))]);
      zeilen_.push([t(D('Überschwingen (bezogen auf den Endwert)', 'Dépassement (rapporté à la valeur finale)')), k.sw1 < 1 ? `${f1(k.ue)} %` : t(D('Dauerschwingung', 'oscillation entretenue'))]);
      zeilen_.push([t(D('Ausregelzeit (±2 %)', 'Temps de réponse (±2 %)')), k.taus !== null ? `${zahl(k.taus, 0)} s` : '–']);
    }
    let hinweis;
    if (p.art === 'zp') hinweis = D('Der Zweipunktregler schaltet nur ein oder aus. Die Regelgröße pendelt um den Sollwert; wegen Totzeit und Fühlerverzögerung ist die Schwankung größer als die Hysterese. Größere Hysterese: weniger Schaltspiele, aber größere Schwankung.', 'Le régulateur tout ou rien ne fait qu’enclencher ou déclencher. La grandeur réglée oscille autour de la consigne ; à cause du temps mort et du retard de la sonde, l’oscillation est plus grande que l’hystérésis. Hystérésis plus grande : moins de commutations, mais oscillation plus forte.');
    else if (!k.ruhig) hinweis = D('Die Verstärkung ist zu groß: Der Kreis schwingt dauernd, weil die Totzeit die Korrektur verspätet. Kp verkleinern oder Tn vergrößern.', 'Le gain est trop élevé : la boucle oscille en permanence, car le temps mort retarde la correction. Diminuer Kp ou augmenter Tn.');
    else if (p.art === 'P' || p.art === 'PD') hinweis = D('Ohne I-Anteil bleibt eine Regelabweichung: Der Regler braucht ein e ≠ 0, um überhaupt eine Stellgröße auszugeben. Größeres Kp verkleinert sie, macht den Kreis aber unruhiger.', 'Sans action I, un écart subsiste : le régulateur a besoin d’un e ≠ 0 pour fournir une grandeur réglante. Un Kp plus grand le réduit, mais rend la boucle plus nerveuse.');
    else hinweis = D('Der I-Anteil summiert die Regelabweichung auf, bis sie verschwunden ist – auch nach der Störung. Kleines Tn: schneller, aber stärkeres Überschwingen.', 'L’action I cumule l’écart jusqu’à ce qu’il disparaisse – même après la perturbation. Tn petit : plus rapide, mais dépassement plus fort.');
    return `<dl class="w-werte">${zeilen_.map(([a, b]) => `<div><dt>${esc(a)}</dt><dd>${esc(b)}</dd></div>`).join('')}</dl><p class="w-merk">${esc(t(hinweis))}</p>`;
  }

  const root = fuelle(el, [
    H.p(t(D(
      'Die Strecke ist ein PT1-Glied mit Totzeit: Verstärkung Ks = 1, Zeitkonstante T1 = 20 s, Totzeit Tt = 4 s. Der Messfühler meldet mit einer eigenen Zeitkonstante von 3 s, wie ein Fühler in einer Tauchhülse. Bei t = 0 springt die Führungsgröße auf w = 60 %, bei t = 100 s wirkt eine Störung von −20 % auf den Eingang der Strecke. Die Stellgröße ist auf 0–100 % begrenzt.',
      'Le système réglé est un élément PT1 avec temps mort : gain Ks = 1, constante de temps T1 = 20 s, temps mort Tt = 4 s. La sonde de mesure réagit avec sa propre constante de temps de 3 s, comme une sonde dans un doigt de gant. À t = 0, la consigne passe à w = 60 % ; à t = 100 s, une perturbation de −20 % agit à l’entrée du système. La grandeur réglante est limitée à 0–100 %.'))),
    H.knoepfe(id.art, t(D('Regler', 'Régulateur')), [
      { w: 'P', t: 'P' }, { w: 'PI', t: 'PI' }, { w: 'PD', t: 'PD' }, { w: 'PID', t: 'PID' }, { w: 'zp', t: t(D('Zweipunkt', 'Tout ou rien')) },
    ], p.art),
    `<div class="w-regler-gruppe">`,
    H.regler(id.Kp, t(D('Proportionalbeiwert Kp', 'Gain proportionnel Kp')), 0.1, 10, 0.1, p.Kp),
    H.regler(id.Tn, t(D('Nachstellzeit Tn in s', 'Temps d’intégration Tn en s')), 2, 100, 1, p.Tn, 's'),
    H.regler(id.Tv, t(D('Vorhaltzeit Tv in s', 'Temps de dérivation Tv en s')), 0, 20, 0.5, p.Tv, 's'),
    H.regler(id.H, t(D('Hysterese in %', 'Hystérésis en %')), 0, 20, 0.5, p.H, '%'),
    `</div>`,
    H.abb('', t(D('Abb. 1 – Sprungantwort mit Störung: w gestrichelt, x dick, y dünn', 'Fig. 1 – Réponse indicielle avec perturbation : w en tirets, x en trait épais, y en trait fin')), { innen: id.abb }),
    `<div class="w-legende"><span class="w-leg w-leg-w">w</span><span class="w-leg w-leg-x">x</span><span class="w-leg w-leg-y">y</span><span class="w-leg w-leg-z">z</span></div>`,
    `<div id="${id.kw}" aria-live="polite"></div>`,
    H.h(t(D('So wirken die Anteile', 'Effet des différentes actions'))),
    H.liste([
      t(D('P: Stellgröße proportional zur Regeldifferenz, y = Kp · e. Schnell, lässt aber eine bleibende Regelabweichung.', 'P : grandeur réglante proportionnelle à l’écart, y = Kp · e. Rapide, mais laisse un écart permanent.')),
      t(D('I: summiert e über die Zeit (Nachstellzeit Tn) und beseitigt so die bleibende Abweichung; macht den Kreis langsamer und schwingfreudiger.', 'I : cumule e dans le temps (temps d’intégration Tn) et élimine ainsi l’écart permanent ; rend la boucle plus lente et plus oscillante.')),
      t(D('D: reagiert auf die Änderungsgeschwindigkeit (Vorhaltzeit Tv); bremst, bevor x den Sollwert überschießt, dämpft und erlaubt ein schnelleres Einstellen.', 'D : réagit à la vitesse de variation (temps de dérivation Tv) ; freine avant que x ne dépasse la consigne, amortit et permet un réglage plus rapide.')),
      t(D('Zu großes Kp: Wegen der Totzeit kommt jede Korrektur zu spät, der Kreis schwingt. Hier liegt die Grenze für den P-Regler bei etwa Kp = 7.', 'Kp trop grand : à cause du temps mort, chaque correction arrive trop tard, la boucle oscille. Ici, la limite du régulateur P se situe vers Kp = 7.')),
    ]),
    H.merk(t(D(
      'Rechnung im Programm: Euler-Verfahren mit Schrittweite 0,05 s, D-Anteil auf den Messwert mit Filter 1 s, I-Anteil angehalten, solange die Stellgröße an der Grenze steht (Anti-Windup).',
      'Calcul dans le programme : méthode d’Euler avec un pas de 0,05 s, action D sur la mesure avec filtre de 1 s, action I gelée tant que la grandeur réglante est en butée (anti-windup).'))),
  ]);

  const einheit = { Kp: '', Tn: 's', Tv: 's', H: '%' };
  function aktualisiere() {
    const s = simuliere(p);
    root.querySelector('#' + id.abb).innerHTML = bild(s);
    root.querySelector('#' + id.kw).innerHTML = werte(s);
    const aktiv = {
      Kp: p.art !== 'zp', Tn: p.art === 'PI' || p.art === 'PID', Tv: p.art === 'PD' || p.art === 'PID', H: p.art === 'zp',
    };
    for (const k of ['Kp', 'Tn', 'Tv', 'H']) {
      const inp = root.querySelector('#' + id[k]);
      inp.disabled = !aktiv[k];
      inp.closest('.w-regler').classList.toggle('w-aus', !aktiv[k]);
    }
  }
  for (const k of ['Kp', 'Tn', 'Tv', 'H']) {
    const inp = root.querySelector('#' + id[k]);
    inp.addEventListener('input', () => {
      p[k] = Number(inp.value);
      root.querySelector('#' + id[k] + '-wert').textContent = zahl(p[k], k === 'Kp' || k === 'Tv' || k === 'H' ? 1 : 0) + (einheit[k] ? ' ' + einheit[k] : '');
      aktualisiere();
    });
    root.querySelector('#' + id[k] + '-wert').textContent = zahl(p[k], k === 'Kp' || k === 'Tv' || k === 'H' ? 1 : 0) + (einheit[k] ? ' ' + einheit[k] : '');
  }
  knopfGruppe(root, id.art, (w) => { p.art = w; aktualisiere(); });
  aktualisiere();
}

// ---------------------------------------------------------------- 10 Stromschleife

function zeichneStromschleife(el, ctx) {
  const t = ctx.T;
  const vorlagen = [
    { k: 't1', n: D('Temperatur 0…50 °C', 'Température 0…50 °C'), min: 0, max: 50, e: '°C' },
    { k: 't2', n: D('Temperatur −20…80 °C', 'Température −20…80 °C'), min: -20, max: 80, e: '°C' },
    { k: 'p', n: D('Druck 0…10 bar', 'Pression 0…10 bar'), min: 0, max: 10, e: 'bar' },
    { k: 'rf', n: D('Feuchte 0…100 % rF', 'Humidité 0…100 % HR'), min: 0, max: 100, e: '%' },
    { k: 'lx', n: D('Helligkeit 0…2000 lx', 'Luminosité 0…2000 lx'), min: 0, max: 2000, e: 'lx' },
    { k: 'co2', n: D('CO₂ 0…2000 ppm', 'CO₂ 0…2000 ppm'), min: 0, max: 2000, e: 'ppm' },
  ];
  const st = { min: 0, max: 50, e: '°C', v: 25, bruch: false };
  const id = { vor: uid('sl-vorlage'), min: uid('sl-min'), max: uid('sl-max'), v: uid('sl-wert'), bruch: uid('sl-bruch'), abb: uid('sl'), aus: uid('sl-aus') };
  const nk = () => (st.max - st.min <= 200 ? 1 : 0);

  function rechne() {
    const p = (st.v - st.min) / (st.max - st.min);
    const I = st.bruch ? 0 : 4 + 16 * p;
    const U10 = st.bruch ? 0 : 10 * p;
    return { p, I, U250: I * 0.25, U10, roh: Math.round(1000 * p) };
  }

  function bild() {
    const r = rechne();
    const L = 70, R = 730, O = 30, U = 330;
    const X = (v) => L + ((R - L) * (v - st.min)) / (st.max - st.min);
    const Y = (mA) => U - ((U - O) * mA) / 24; // 24 mA ≙ 12 V rechts
    let a = '';
    a += re(L, Y(3.6), R - L, Y(0) - Y(3.6), { f: '--schlecht', op: 0.14, s: 'none' });
    a += re(L, Y(24), R - L, Y(21) - Y(24), { f: '--schlecht', op: 0.14, s: 'none' });
    a += tx(R - 6, Y(1.2), t(D('Fehler: I < 3,6 mA (Drahtbruch)', 'Défaut : I < 3,6 mA (rupture de fil)')), { a: 'end', g: 13, f: '--schlecht' });
    a += tx(R - 6, Y(22.1), t(D('Fehler: I > 21 mA (Kurzschluss)', 'Défaut : I > 21 mA (court-circuit)')), { a: 'end', g: 13, f: '--schlecht' });
    for (let mA = 0; mA <= 24; mA += 4) {
      if (mA >= 4 && mA <= 20) a += ln(L, Y(mA), R, Y(mA), { s: '--linie', w: 0.7 });
      a += ln(L - 5, Y(mA), L, Y(mA), { s: '--akzent', w: 1 }) + ln(R, Y(mA), R + 5, Y(mA), { s: '--warn', w: 1 });
      a += tx(L - 8, Y(mA) + 5, String(mA), { a: 'end', g: 13, f: '--akzent' });
      a += tx(R + 8, Y(mA) + 5, String(mA / 2), { g: 13, f: '--warn' });
    }
    for (let i = 0; i <= 4; i++) {
      const v = st.min + ((st.max - st.min) * i) / 4;
      // Raster nur im gültigen Bereich 3,6–21 mA, damit die Fehlerfelder frei bleiben
      a += ln(X(v), Y(21), X(v), Y(3.6), { s: '--linie', w: 0.7 });
      a += ln(X(v), U, X(v), U + 5, { s: '--text', w: 1 });
      a += tx(X(v), U + 20, zahl(v, Number.isInteger(v) ? 0 : 1), { a: 'middle', g: 13, f: '--text2' });
    }
    a += ln(L, U, R, U, {}) + ln(L, U, L, O - 6, {}) + ln(R, U, R, O - 6, {});
    a += tx(L, O - 12, t(D('I in mA', 'I en mA')), { g: 14, f: '--akzent', b: true }) + tx(R, O - 12, t(D('U in V (0–10 V)', 'U en V (0–10 V)')), { g: 14, a: 'end', f: '--warn', b: true });
    a += tx((L + R) / 2, U + 42, `${t(D('Messwert in', 'Valeur mesurée en'))} ${st.e}`, { a: 'middle', g: 14 });
    a += ln(X(st.min), Y(4), X(st.max), Y(20), { s: '--akzent', w: 3 });
    a += ln(X(st.min), Y(0), X(st.max), Y(20), { s: '--warn', w: 2, d: '8 4' });
    const xv = X(st.v);
    a += ln(xv, U, xv, Y(Math.max(r.I, r.U10 * 2)), { s: '--text2', w: 1, d: '3 3' });
    a += ln(L, Y(r.I), xv, Y(r.I), { s: '--akzent', w: 1, d: '3 3' }) + ln(xv, Y(r.U10 * 2), R, Y(r.U10 * 2), { s: '--warn', w: 1, d: '3 3' });
    a += ci(xv, Y(r.I), 7, { f: '--akzent', s: '--text', w: 1.5 }) + ci(xv, Y(r.U10 * 2), 6, { f: '--warn', s: '--text', w: 1.5 });
    a += tx(L + 10, Y(4) - 20, '4 mA', { g: 13, f: '--akzent' });
    return svg(800, 385, a, t(D('Kennlinie 4–20 mA und 0–10 V mit Arbeitspunkt', 'Caractéristique 4–20 mA et 0–10 V avec point de fonctionnement')));
  }

  // Schaltung der Stromschleife in Zweileitertechnik (Schaltzeichen nach IEC 60617)
  function schaltung() {
    let a = '';
    const yO = 120, yU = 200, xS = 170, xM = 560;
    // Speisung: Gleichspannungsquelle, lange Platte +, kurze Platte −
    a += ln(xS, yO, xS, 150, { w: 1.6 }) + ln(xS - 22, 150, xS + 22, 150, { w: 2 }) + ln(xS - 11, 164, xS + 11, 164, { w: 4 }) + ln(xS, 164, xS, yU, { w: 1.6 });
    a += tx(xS + 28, 147, '+', { g: 15, b: true }) + tx(xS + 28, 178, '−', { g: 15, b: true });
    a += tx(xS - 32, 152, t(D('Speisung', 'Alimentation')), { a: 'end', g: 14, b: true }) + tx(xS - 32, 171, '24 V DC', { a: 'end', g: 13, f: '--text2' });
    // obere Leitung mit Stromrichtung
    a += ln(xS, yO, xM, yO, { w: 1.6 }) + spitze(300, yO, 316, yO, '--akzent', 12);
    a += tx(308, yO - 12, 'I = 4…20 mA', { a: 'middle', g: 14, b: true, f: '--akzent' });
    // Messumformer mit Fühler
    a += re(xM, 90, 130, 140, { f: '--flaeche', rx: 4, w: 2 });
    a += ci(xM, yO, 3.5, { f: '--bg', w: 1.4 }) + ci(xM, yU, 3.5, { f: '--bg', w: 1.4 });
    a += tx(xM + 10, yO + 5, '+', { g: 14, b: true }) + tx(xM + 10, yU + 5, '−', { g: 14, b: true });
    a += tx(xM + 70, 146, t(D('Mess-', 'Trans-')), { a: 'middle', g: 14, b: true }) + tx(xM + 70, 163, t(D('umformer', 'metteur')), { a: 'middle', g: 14, b: true });
    a += tx(xM + 70, 182, t(D('Zweileiter', '2 fils')), { a: 'middle', g: 13, f: '--text2' });
    const xF = 748;
    a += pa(`M${xM + 130} 140 L${xF} 140 L${xF} 146`, { w: 1.4 }) + pa(`M${xF} 176 L${xF} 182 L${xM + 130} 182`, { w: 1.4 });
    a += re(xF - 8, 146, 16, 30, { f: '--flaeche', w: 1.6 }) + ln(xF - 14, 186, xF + 14, 136, { w: 1.2 });
    a += tx(xF, 210, 'Pt100', { a: 'middle', g: 13, f: '--text2' }) + tx(xF + 18, 132, 'ϑ', { g: 15, i: true });
    // untere Leitung mit Bürde im Analogeingang
    const xR = 360, wR = 56;
    a += ln(xM, yU, xR + wR, yU, { w: 1.6 }) + ln(xR, yU, xS, yU, { w: 1.6 });
    a += re(300, 150, 190, 140, { f: 'none', s: '--text2', w: 1.2, d: '6 4', rx: 4 });
    a += re(xR, yU - 9, wR, 18, { f: '--flaeche', w: 1.8 });
    a += `<text x="${xR + wR / 2}" y="${yU - 18}" font-size="13" font-weight="600" text-anchor="middle" fill="var(--text)">R<tspan font-size="10" dy="3">B</tspan><tspan dy="-3"> = 250 Ω</tspan></text>`;
    // Spannungspfeil an der Bürde in Stromrichtung (von + nach −)
    a += pf(xR + wR + 4, yU + 22, xR - 4, yU + 22, { s: '--warn', w: 1.6, k: 9 });
    a += tx(xR + wR / 2, yU + 42, 'U = 1…5 V', { a: 'middle', g: 13, b: true, f: '--warn' });
    a += tx(395, 280, t(D('Analogeingang (SPS)', 'Entrée analogique (API)')), { a: 'middle', g: 13, f: '--text2' });
    a += zeilenUmbruch(20, 318, t(D('Zweileitertechnik: Der Messumformer bezieht seine Energie aus der Schleife und stellt nur den Strom ein. Der Strom ist an jeder Stelle der Schleife gleich, der Leitungswiderstand verfälscht ihn nicht.', 'Technique 2 fils : le transmetteur tire son énergie de la boucle et ne règle que le courant. Le courant est le même en tout point de la boucle ; la résistance de ligne ne le fausse pas.')), 100, { g: 13, f: '--text2' });
    return svg(800, 290, `<g transform="translate(0 -64)">${a}</g>`, t(D('Stromschleife 4–20 mA mit Speisung, Messumformer und Bürde', 'Boucle 4–20 mA avec alimentation, transmetteur et résistance de charge')));
  }

  function ausgabe() {
    const r = rechne();
    const fehler = r.I < 3.6;
    return `<dl class="w-werte">
      <div><dt>${esc(t(D('Messwert', 'Valeur mesurée')))}</dt><dd>${st.bruch ? '–' : zahl(st.v, nk()) + ' ' + esc(st.e)}</dd></div>
      <div><dt>${esc(t(D('Anteil am Messbereich', 'Part de l’étendue de mesure')))}</dt><dd>${st.bruch ? '–' : zahl(r.p * 100, 1) + ' %'}</dd></div>
      <div><dt>${esc(t(D('Strom 4–20 mA', 'Courant 4–20 mA')))}</dt><dd>${zahl(r.I, 2)} mA</dd></div>
      <div><dt>${esc(t(D('Spannung an 250 Ω', 'Tension aux bornes de 250 Ω')))}</dt><dd>${zahl(r.U250, 2)} V</dd></div>
      <div><dt>${esc(t(D('Spannung 0–10 V', 'Tension 0–10 V')))}</dt><dd>${zahl(r.U10, 2)} V</dd></div>
      <div><dt>${esc(t(D('LOGO!-Rohwert (0–10 V bzw. 4–20 mA)', 'Valeur brute LOGO! (0–10 V ou 4–20 mA)')))}</dt><dd>${st.bruch ? '0' : r.roh}</dd></div>
    </dl>
    <p class="w-merk${fehler ? ' w-alarm' : ''}">${esc(fehler
      ? t(D('Strom unter 3,6 mA: Die Steuerung meldet Drahtbruch. Beim 0–10-V-Signal wäre 0 V dagegen nicht von „Messbereichsanfang“ zu unterscheiden.', 'Courant inférieur à 3,6 mA : l’automate signale une rupture de fil. Avec le signal 0–10 V, en revanche, 0 V ne se distinguerait pas du « début de l’étendue de mesure ».'))
      : t(D('Rechnung: I = 4 mA + 16 mA · (M − Mmin) / (Mmax − Mmin); U = 10 V · (M − Mmin) / (Mmax − Mmin); Rohwert = 1000 · (M − Mmin) / (Mmax − Mmin).', 'Calcul : I = 4 mA + 16 mA · (M − Mmin) / (Mmax − Mmin) ; U = 10 V · (M − Mmin) / (Mmax − Mmin) ; valeur brute = 1000 · (M − Mmin) / (Mmax − Mmin).')))}</p>`;
  }

  const root = fuelle(el, [
    H.p(t(D(
      'Analoge Fühler geben ihren Messwert als genormtes Signal aus. Beim Einheitssignal 4–20 mA fließt am Messbereichsanfang 4 mA, am Ende 20 mA. Der Strom ist auf der ganzen Leitung gleich, Leitungswiderstände verfälschen ihn nicht. Weil der Nullpunkt bei 4 mA liegt, erkennt die Steuerung einen Drahtbruch. Beim Signal 0–10 V entspricht 0 V dem Messbereichsanfang.',
      'Les capteurs analogiques délivrent leur mesure sous forme de signal normalisé. Avec le signal 4–20 mA, il circule 4 mA au début de l’étendue de mesure et 20 mA à la fin. Le courant est le même sur toute la ligne, les résistances de ligne ne le faussent pas. Comme le zéro se situe à 4 mA, l’automate détecte une rupture de fil. Avec le signal 0–10 V, 0 V correspond au début de l’étendue de mesure.'))),
    H.abb(schaltung(), t(D('Abb. 1 – Stromschleife 4–20 mA in Zweileitertechnik: Speisung, Messumformer mit Fühler, Bürde im Analogeingang', 'Fig. 1 – Boucle 4–20 mA en technique 2 fils : alimentation, transmetteur avec sonde, résistance de charge dans l’entrée analogique'))),
    `<div class="w-feldreihe">
      <label class="w-feld"><span>${esc(t(D('Messbereich', 'Étendue de mesure')))}</span><select id="${id.vor}">${vorlagen.map((v) => `<option value="${v.k}">${esc(t(v.n))}</option>`).join('')}</select></label>
      <label class="w-feld"><span>${esc(t(D('Anfang', 'Début')))}</span><input type="number" id="${id.min}" value="${st.min}" step="any"></label>
      <label class="w-feld"><span>${esc(t(D('Ende', 'Fin')))}</span><input type="number" id="${id.max}" value="${st.max}" step="any"></label>
      <label class="w-feld w-feld-check"><input type="checkbox" id="${id.bruch}"><span>${esc(t(D('Drahtbruch nachstellen', 'Simuler une rupture de fil')))}</span></label>
    </div>`,
    H.regler(id.v, t(D('Messwert', 'Valeur mesurée')), st.min, st.max, 0.1, st.v, st.e),
    `<div id="${id.aus}" aria-live="polite">${ausgabe()}</div>`,
    H.abb(bild(), t(D('Abb. 2 – Kennlinien: 4–20 mA (durchgezogen, Achse links) und 0–10 V (gestrichelt, Achse rechts)', 'Fig. 2 – Caractéristiques : 4–20 mA (trait plein, axe de gauche) et 0–10 V (tirets, axe de droite)')), { innen: id.abb }),
    H.p(t(D(
      'Ein Widerstand von 250 Ω wandelt 4–20 mA in 1–5 V um (U = R · I). Die LOGO! liest an einem Analogeingang 0–10 V den Rohwert 0…1000; ein Analogmodul für 4–20 mA bildet 4 mA auf 0 und 20 mA auf 1000 ab. Im Programm wird der Rohwert mit Verstärkung und Nullpunktverschiebung wieder in die physikalische Größe umgerechnet.',
      'Une résistance de 250 Ω convertit 4–20 mA en 1–5 V (U = R · I). La LOGO! lit sur une entrée analogique 0–10 V la valeur brute 0…1000 ; un module analogique 4–20 mA fait correspondre 4 mA à 0 et 20 mA à 1000. Dans le programme, la valeur brute est reconvertie en grandeur physique par un gain et un décalage du zéro.'))),
    H.merk(t(D(
      'Nach NAMUR NE 43 gelten Ströme unter 3,6 mA und über 21 mA als Fehler. Zwischen 3,8 und 20,5 mA darf der Fühler leicht über den Messbereich hinaus anzeigen.',
      'Selon NAMUR NE 43, les courants inférieurs à 3,6 mA et supérieurs à 21 mA sont des défauts. Entre 3,8 et 20,5 mA, le capteur peut indiquer légèrement au-delà de l’étendue de mesure.'))),
  ]);

  const q = (k) => root.querySelector('#' + id[k]);
  function neu(sliderNeu) {
    if (sliderNeu) {
      const s = q('v');
      s.min = String(st.min); s.max = String(st.max);
      s.step = String((st.max - st.min) / 500);
      st.v = Math.min(st.max, Math.max(st.min, st.v));
      s.value = String(st.v);
    }
    q('v').disabled = st.bruch;
    root.querySelector('#' + id.v + '-wert').textContent = `${zahl(st.v, nk())} ${st.e}`;
    root.querySelector('#' + id.abb).innerHTML = bild();
    root.querySelector('#' + id.aus).innerHTML = ausgabe();
  }
  q('vor').addEventListener('change', () => {
    const v = vorlagen.find((x) => x.k === q('vor').value);
    st.min = v.min; st.max = v.max; st.e = v.e; st.v = (v.min + v.max) / 2;
    q('min').value = String(v.min); q('max').value = String(v.max);
    neu(true);
  });
  const grenze = () => {
    const a = Number(q('min').value), b = Number(q('max').value);
    if (!Number.isFinite(a) || !Number.isFinite(b) || b <= a) return;
    st.min = a; st.max = b; neu(true);
  };
  q('min').addEventListener('change', grenze);
  q('max').addEventListener('change', grenze);
  q('v').addEventListener('input', () => { st.v = Number(q('v').value); neu(false); });
  q('bruch').addEventListener('change', () => { st.bruch = q('bruch').checked; neu(false); });
  neu(true);
}

// ---------------------------------------------------------------- 11 Bussysteme

const BUSSE = [
  { n: 'KNX', art: 'beides', m: D('TP (Zweidraht), Powerline, Funk 868 MHz, IP', 'TP (paire), courant porteur, radio 868 MHz, IP'), top: D('Linie, Stern, Baum (ohne Ring); Bereich/Linie', 'ligne, étoile, arbre (sans boucle) ; zone/ligne'), tn: D('64 je Liniensegment, über 57 000 im System', '64 par segment de ligne, plus de 57 000 au total'), dr: D('TP 9,6 kbit/s', 'TP 9,6 kbit/s'), auf: D('Raumautomation: Licht, Beschattung, Heizung, Präsenz', 'automatisation des pièces : éclairage, stores, chauffage, présence'), eb: D('Feld, Automation', 'terrain, automatisation'), r: [9600, 9600] },
  { n: 'DALI', art: 'draht', m: D('Zweidraht, im Netzkabel mitführbar, max. 300 m', 'paire, peut cheminer dans le câble secteur, max. 300 m'), top: D('Linie, Stern, Baum (ohne Ring)', 'ligne, étoile, arbre (sans boucle)'), tn: D('64 Betriebsgeräte (+ 64 Eingabegeräte bei DALI-2)', '64 appareillages (+ 64 dispositifs d’entrée en DALI-2)'), dr: '1,2 kbit/s', auf: D('Leuchten schalten, dimmen, Ausfall melden', 'commuter, graduer les luminaires, signaler les pannes'), eb: D('Feld', 'terrain'), r: [1200, 1200] },
  { n: 'Modbus', art: 'draht', m: D('RS-485 (RTU), Ethernet (TCP)', 'RS-485 (RTU), Ethernet (TCP)'), top: D('RTU: Linie mit 120-Ω-Abschluss; TCP: Stern', 'RTU : ligne avec terminaison 120 Ω ; TCP : étoile'), tn: D('RTU: 32 je Segment, Adressen 1–247', 'RTU : 32 par segment, adresses 1–247'), dr: D('RTU 9,6–115,2 kbit/s; TCP 100 Mbit/s', 'RTU 9,6–115,2 kbit/s ; TCP 100 Mbit/s'), auf: D('Zähler, Wechselrichter, Wärmepumpen, Lüftungsgeräte anbinden', 'raccorder compteurs, onduleurs, pompes à chaleur, centrales de ventilation'), eb: D('Feld, Automation', 'terrain, automatisation'), r: [9600, 1e8] },
  { n: 'M-Bus', art: 'beides', m: D('Zweidraht verpolungssicher; Wireless M-Bus 868 MHz', 'paire sans polarité ; M-Bus sans fil 868 MHz'), top: D('Linie, Stern, Baum', 'ligne, étoile, arbre'), tn: D('bis 250 Zähler je Segment', 'jusqu’à 250 compteurs par segment'), dr: D('0,3–9,6 kbit/s (meist 2,4)', '0,3–9,6 kbit/s (souvent 2,4)'), auf: D('Verbrauchszähler auslesen: Wärme, Wasser, Gas, Strom', 'relever les compteurs : chaleur, eau, gaz, électricité'), eb: D('Feld', 'terrain'), r: [300, 9600] },
  { n: 'BACnet', art: 'draht', m: D('Ethernet/IP, RS-485 (MS/TP)', 'Ethernet/IP, RS-485 (MS/TP)'), top: D('IP: Stern; MS/TP: Linie', 'IP : étoile ; MS/TP : ligne'), tn: D('MS/TP: 128 Master je Segment; IP: rund 4,2 Mio. Geräteinstanzen', 'MS/TP : 128 maîtres par segment ; IP : environ 4,2 millions d’instances'), dr: D('IP 100 Mbit/s; MS/TP 9,6–115,2 kbit/s', 'IP 100 Mbit/s ; MS/TP 9,6–115,2 kbit/s'), auf: D('GLT, HLK-Anlagen, herstellerübergreifend', 'GTC, installations CVC, multi-constructeurs'), eb: D('Automation, Management', 'automatisation, gestion'), r: [9600, 1e8] },
  { n: 'LON', art: 'draht', m: D('TP (FT-10), Powerline, IP', 'TP (FT-10), courant porteur, IP'), top: D('frei (Linie, Stern, Ring)', 'libre (ligne, étoile, anneau)'), tn: D('64 je FT-10-Segment, 32 385 je Domäne', '64 par segment FT-10, 32 385 par domaine'), dr: '78 kbit/s (FT-10)', auf: D('HLK, Straßenbeleuchtung (meist Bestand)', 'CVC, éclairage public (surtout existant)'), eb: D('Feld, Automation', 'terrain, automatisation'), r: [78000, 78000] },
  { n: 'EnOcean', art: 'funk', m: D('Funk 868,3 MHz, batterielos (Energy Harvesting)', 'radio 868,3 MHz, sans pile (récupération d’énergie)'), top: D('Stern zum Gateway, bis 2 Repeater-Stufen', 'étoile vers la passerelle, jusqu’à 2 niveaux de répéteurs'), tn: D('eindeutige 32-Bit-ID; Grenze setzt das Gateway', 'identifiant unique 32 bits ; la passerelle fixe la limite'), dr: '125 kbit/s', auf: D('Funktaster, Fensterkontakte, Raumfühler zum Nachrüsten', 'boutons radio, contacts de fenêtre, sondes d’ambiance en rénovation'), eb: D('Feld', 'terrain'), r: [125000, 125000] },
  { n: 'Zigbee', art: 'funk', m: D('Funk 2,4 GHz (IEEE 802.15.4)', 'radio 2,4 GHz (IEEE 802.15.4)'), top: D('Masche', 'maillage'), tn: D('bis 65 000 Adressen, praktisch einige 100', 'jusqu’à 65 000 adresses, en pratique quelques centaines'), dr: '250 kbit/s', auf: D('Smarthome: Leuchten, Sensoren, Steckdosen', 'maison connectée : luminaires, capteurs, prises'), eb: D('Feld', 'terrain'), r: [250000, 250000] },
  { n: 'Z-Wave', art: 'funk', m: D('Funk 868,4 MHz (Europa)', 'radio 868,4 MHz (Europe)'), top: D('Masche', 'maillage'), tn: D('232 Knoten je Netz', '232 nœuds par réseau'), dr: '9,6 / 40 / 100 kbit/s', auf: D('Smarthome-Nachrüstung', 'équipement domotique en rénovation'), eb: D('Feld', 'terrain'), r: [9600, 100000] },
  { n: 'Thread / Matter', art: 'beides', m: D('Thread: Funk 2,4 GHz (802.15.4, IPv6); Matter auch über WLAN und Ethernet', 'Thread : radio 2,4 GHz (802.15.4, IPv6) ; Matter aussi via Wi-Fi et Ethernet'), top: D('Masche (Thread), Stern (WLAN, Ethernet)', 'maillage (Thread), étoile (Wi-Fi, Ethernet)'), tn: D('bis 32 Router je Thread-Netz, praktisch etwa 250 Geräte', 'jusqu’à 32 routeurs par réseau Thread, en pratique env. 250 appareils'), dr: D('Thread 250 kbit/s', 'Thread 250 kbit/s'), auf: D('herstellerübergreifendes Smarthome auf IP-Basis', 'maison connectée multi-constructeurs sur base IP'), eb: D('Feld', 'terrain'), r: [250000, 250000] },
  { n: 'LoRaWAN', art: 'funk', m: D('Funk 868 MHz (Europa), Reichweite 2–15 km', 'radio 868 MHz (Europe), portée 2–15 km'), top: D('Stern von Sternen: Geräte → Gateways → Netzserver', 'étoile d’étoiles : appareils → passerelles → serveur de réseau'), tn: D('tausende Endgeräte je Gateway', 'des milliers d’appareils par passerelle'), dr: '0,3–50 kbit/s', auf: D('Zählerfernauslesung, Sensoren in der Gemeinde (Parkplätze, Pegel)', 'télérelève de compteurs, capteurs dans la commune (parkings, niveaux)'), eb: D('Feld', 'terrain'), r: [300, 50000] },
  { n: 'SMI', art: 'draht', m: D('Zweidraht-Datenleitung im 5-adrigen Motorkabel, max. 350 m', 'ligne de données bifilaire dans le câble moteur à 5 conducteurs, max. 350 m'), top: D('Linie, Stern', 'ligne, étoile'), tn: D('16 Antriebe je SMI-Leitung', '16 moteurs par ligne SMI'), dr: '2,4 kbit/s', auf: D('Jalousie- und Rollladenantriebe mit Positionsrückmeldung', 'moteurs de stores et volets avec retour de position'), eb: D('Feld', 'terrain'), r: [2400, 2400] },
  { n: 'Powerline', art: 'draht', m: D('Energieleitung 230/400 V', 'câble d’énergie 230/400 V'), top: D('Baum des Energienetzes', 'arbre du réseau d’énergie'), tn: D('hunderte Knoten je Segment', 'des centaines de nœuds par segment'), dr: D('Schmalband 1,2–128 kbit/s; Breitband > 100 Mbit/s', 'bande étroite 1,2–128 kbit/s ; large bande > 100 Mbit/s'), auf: D('Straßenbeleuchtung, Zählerauslesung, KNX PL im Altbau', 'éclairage public, relève des compteurs, KNX PL en rénovation'), eb: D('Feld', 'terrain'), r: [1200, 128000] },
];

const BUS_FARBE = { draht: '--akzent', funk: '--warn', beides: '--c-bus' };

function zeichneBussysteme(el, ctx) {
  const t = ctx.T;
  let filter = 'alle';
  const idF = uid('bus-filter'), idTab = uid('bus-tab'), idAbb = uid('bus-abb');
  const artText = { draht: D('drahtgebunden', 'filaire'), funk: D('Funk', 'radio'), beides: D('Draht + Funk', 'filaire + radio') };
  const passt = (b) => filter === 'alle' || b.art === filter || b.art === 'beides';

  function tabelle() {
    const kopf = [t(D('System', 'Système')), t(D('Art', 'Type')), t(D('Medium', 'Support')), t(D('Topologie', 'Topologie')), t(D('Teilnehmer', 'Participants')), t(D('Datenrate', 'Débit')), t(D('Typische Aufgabe', 'Tâche typique')), t(D('Ebene', 'Niveau'))];
    return H.tab(kopf, BUSSE.filter(passt).map((b) => [b.n, t(artText[b.art]), t(b.m), t(b.top), t(b.tn), t(b.dr), t(b.auf), t(b.eb)]), { k: 'w-tab-klein', cap: t(D('Bussysteme der Gebäudeautomation', 'Systèmes de bus de la GTB')) });
  }

  function bild() {
    const liste = BUSSE.filter(passt);
    const L = 170, R = 735, zh = 30, O = 40;
    const X = (b) => L + ((R - L) * (Math.log10(b) - 2)) / 6; // 100 bit/s … 100 Mbit/s
    const h = O + liste.length * zh + 62;
    let a = '';
    const stufen = ['100 bit/s', '1 kbit/s', '10 kbit/s', '100 kbit/s', '1 Mbit/s', '10 Mbit/s', '100 Mbit/s'];
    stufen.forEach((s, i) => {
      const x = L + ((R - L) * i) / 6;
      a += ln(x, O - 8, x, O + liste.length * zh, { s: '--linie', w: 0.8 });
      a += tx(x, O - 14, s, { a: 'middle', g: 13, f: '--text2' });
    });
    liste.forEach((b, i) => {
      const y = O + i * zh;
      a += tx(L - 10, y + 20, b.n, { a: 'end', g: 14, b: true });
      const x1 = X(b.r[0]), x2 = X(b.r[1]);
      const f = BUS_FARBE[b.art];
      if (x2 - x1 < 4) a += ci(x1, y + 15, 7, { f, s: '--text', w: 1 });
      else a += re(x1, y + 8, x2 - x1, 14, { f, rx: 7, s: '--text', w: 1 });
    });
    // Legende mit Farbfeldern und Formen statt Farbnamen
    const yL = O + liste.length * zh + 22;
    let xl = L;
    for (const art of ['draht', 'funk', 'beides']) {
      a += re(xl, yL - 11, 22, 14, { f: BUS_FARBE[art], rx: 3, s: '--text', w: 1 });
      a += tx(xl + 30, yL, t(artText[art]), { g: 13 });
      xl += art === 'beides' ? 0 : 150;
    }
    const yL2 = yL + 24;
    a += ci(L + 11, yL2 - 4, 7, { f: '--flaeche2', s: '--text', w: 1 }) + tx(L + 30, yL2, t(D('fester Wert', 'valeur fixe')), { g: 13 });
    a += re(L + 150, yL2 - 11, 40, 14, { f: '--flaeche2', rx: 7, s: '--text', w: 1 }) + tx(L + 198, yL2, t(D('Bereich (logarithmische Achse, Bitrate auf dem Medium)', 'plage (axe logarithmique, débit sur le support)')), { g: 13 });
    return svg(800, h, a, t(D('Datenraten der Bussysteme', 'Débits des systèmes de bus')));
  }

  const root = fuelle(el, [
    H.p(t(D(
      'Kein Bussystem kann alles. Für Licht und Raum ist KNX verbreitet, für Leuchten DALI, für Zähler M-Bus oder Modbus, für die übergeordnete Leittechnik BACnet. Funksysteme helfen beim Nachrüsten, LoRaWAN überbrückt Kilometer bei sehr kleinen Datenmengen. Gateways verbinden die Systeme.',
      'Aucun système de bus ne sait tout faire. Pour l’éclairage et les pièces, KNX est répandu, pour les luminaires DALI, pour les compteurs M-Bus ou Modbus, pour la gestion technique de niveau supérieur BACnet. Les systèmes radio facilitent la rénovation, LoRaWAN franchit des kilomètres avec de très petites quantités de données. Des passerelles relient les systèmes.'))),
    H.knoepfe(idF, t(D('Anzeigen', 'Afficher')), [{ w: 'alle', t: t(D('alle', 'tous')) }, { w: 'draht', t: t(D('drahtgebunden', 'filaires')) }, { w: 'funk', t: t(D('Funk', 'radio')) }], filter),
    `<div id="${idTab}">${tabelle()}</div>`,
    H.abb(bild(), t(D('Abb. 1 – Datenraten im Vergleich (Legende unter dem Diagramm)', 'Fig. 1 – Comparaison des débits (légende sous le diagramme)')), { innen: idAbb }),
    H.merk(t(D(
      'Eine hohe Datenrate ist in der Gebäudeautomation selten nötig: Ein KNX-Telegramm „Licht ein“ dauert etwa 20 ms. Wichtiger sind Zuverlässigkeit, Reichweite, Energiebedarf der Geräte und die Frage, ob das System offen genormt ist.',
      'Un débit élevé est rarement nécessaire en GTB : un télégramme KNX « lumière allumée » dure environ 20 ms. Plus importants sont la fiabilité, la portée, la consommation des appareils et le fait que le système soit une norme ouverte.'))),
  ]);
  knopfGruppe(root, idF, (w) => {
    filter = w;
    root.querySelector('#' + idTab).innerHTML = tabelle();
    root.querySelector('#' + idAbb).innerHTML = bild();
  });
}

// ---------------------------------------------------------------- 12 Ebenen

function zeichneEbenen(el, ctx) {
  const t = ctx.T;
  // Stumpfe Pyramide: oben 70 breit, unten 390 breit
  const ax = 262, ay = 20, by = 440, oben = 35, unten = 195;
  const breite = (y) => oben + ((y - ay) / (by - ay)) * (unten - oben);
  const dp = ctx.sp === 'fr' ? ' :' : ':';
  const ebenen = [
    { y1: 20, y2: 160, n: D('Managementebene', 'Niveau gestion'), kn: D('Management', 'Gestion'), k: D('GLT', 'GTC'), f: '--flaeche2',
      g: D('GLT-Server, Bedienplatz, Energiemanagement, Alarmierung', 'serveur GTC, poste de conduite, gestion de l’énergie, alarmes'),
      b: D('BACnet/IP, OPC UA, MQTT über Ethernet', 'BACnet/IP, OPC UA, MQTT sur Ethernet'),
      r: D('Sekunden bis Minuten', 'secondes à minutes') },
    { y1: 160, y2: 300, n: D('Automationsebene', 'Niveau automatisation'), kn: D('Automation', 'Automatisation'), k: 'DDC / SPS', f: '--flaeche',
      g: D('DDC-Automationsstationen, SPS, KNX-IP-Router, Gateways', 'stations d’automatisation DDC, API, routeurs KNX IP, passerelles'),
      b: D('BACnet/IP, BACnet MS/TP, Modbus, KNX', 'BACnet/IP, BACnet MS/TP, Modbus, KNX'),
      r: D('0,1 bis 1 s (Regelzyklus)', '0,1 à 1 s (cycle de régulation)') },
    { y1: 300, y2: 440, n: D('Feldebene', 'Niveau terrain'), kn: D('Feld', 'Terrain'), k: D('Sensoren, Aktoren', 'capteurs, actionneurs'), f: '--flaeche2',
      g: D('Fühler, Präsenzmelder, Taster, Stellantriebe, Ventile, Leuchten, Zähler', 'sondes, détecteurs de présence, boutons, servomoteurs, vannes, luminaires, compteurs'),
      b: D('KNX TP, DALI, SMI, M-Bus, EnOcean, 0–10 V, 4–20 mA', 'KNX TP, DALI, SMI, M-Bus, EnOcean, 0–10 V, 4–20 mA'),
      r: D('Millisekunden bis 100 ms', 'millisecondes à 100 ms') },
  ];
  let a = '';
  for (const e of ebenen) {
    const w1 = breite(e.y1), w2 = breite(e.y2);
    a += pa(`M${r1(ax - w1)} ${e.y1} L${r1(ax + w1)} ${e.y1} L${r1(ax + w2)} ${e.y2} L${r1(ax - w2)} ${e.y2} Z`, { f: e.f, s: '--text', w: 2 });
    const ym = (e.y1 + e.y2) / 2 + 2;
    a += tx(ax, ym, t(e.kn), { a: 'middle', g: 15, b: true }) + tx(ax, ym + 20, t(e.k), { a: 'middle', g: 13, f: '--text2' });
    // rechte Erläuterung
    const x0 = 480, y0 = e.y1 + 28;
    a += ln(ax + breite((e.y1 + e.y2) / 2) + 6, (e.y1 + e.y2) / 2, x0 - 8, (e.y1 + e.y2) / 2, { s: '--linie', w: 1, d: '3 3' });
    a += tx(x0, y0, t(e.n), { g: 15, b: true });
    const zg = umbrechen(t(e.g), 33), zn = umbrechen(t(e.b), 33);
    const yN = y0 + 22 + zg.length * 16 + 4, yR = yN + zn.length * 16 + 4;
    a += tx(x0, y0 + 22, `${t(D('Geräte', 'Appareils'))}${dp}`, { g: 13, f: '--text2' });
    a += zeilen(x0 + 76, y0 + 22, zg, { g: 13, lh: 16 });
    a += tx(x0, yN, `${t(D('Netze', 'Réseaux'))}${dp}`, { g: 13, f: '--text2' });
    a += zeilen(x0 + 76, yN, zn, { g: 13, lh: 16 });
    a += tx(x0, yR, `${t(D('Reaktion', 'Réaction'))}${dp} ${t(e.r)}`, { g: 13, b: true });
  }
  // Pfeile links
  a += pf(20, 430, 20, 30, { w: 1.5 }) + tx(14, 230, t(D('Datenverdichtung, Bedienung', 'agrégation des données, conduite')), { g: 13, a: 'middle', rot: -90 });
  a += pf(48, 30, 48, 430, { w: 1.5, s: '--text2' }) + tx(42, 230, t(D('Anzahl der Geräte', 'nombre d’appareils')), { g: 13, a: 'middle', rot: -90, f: '--text2' });
  a += tx(20, 470, t(D('Nach unten: mehr Geräte, kürzere Reaktionszeit · nach oben: mehr Daten je Meldung', 'Vers le bas : plus d’appareils, réaction plus rapide · vers le haut : plus de données par message')), { g: 13, f: '--text2' });
  const bild = svg(800, 485, a, t(D('Ebenenmodell der Gebäudeautomation', 'Modèle à niveaux de la GTB')));

  fuelle(el, [
    H.p(t(D(
      'Die Gebäudeautomation (GA) gliedert sich in drei Ebenen. Auf der Feldebene erfassen Sensoren Zustände und Aktoren greifen ein. Die Automationsebene verknüpft, regelt und steuert die Gewerke. Die Managementebene mit der Gebäudeleittechnik (GLT) bedient, überwacht, protokolliert und wertet aus.',
      'L’automatisation du bâtiment (GTB) se divise en trois niveaux. Au niveau terrain, les capteurs saisissent les états et les actionneurs agissent. Le niveau automatisation relie, régule et commande les corps de métier. Le niveau gestion, avec la gestion technique centralisée (GTC), assure la conduite, la surveillance, l’archivage et l’analyse.'))),
    H.abb(bild, t(D('Abb. 1 – Pyramide der Gebäudeautomation mit Geräten, Netzen und Reaktionszeiten', 'Fig. 1 – Pyramide de la GTB avec appareils, réseaux et temps de réaction'))),
    H.p(t(D(
      'Nach unten werden die Reaktionszeiten kürzer: Ein Taster muss das Licht ohne spürbare Verzögerung schalten, ein Heizungsregler arbeitet im Sekundentakt, ein Energiebericht darf Minuten brauchen. Nach oben werden die Datenmengen größer und die Geräte weniger, aber leistungsfähiger.',
      'Vers le bas, les temps de réaction raccourcissent : un bouton doit allumer la lumière sans retard perceptible, un régulateur de chauffage travaille à la seconde, un rapport énergétique peut prendre quelques minutes. Vers le haut, les volumes de données augmentent et les appareils sont moins nombreux, mais plus puissants.'))),
    H.merk(t(D(
      'Moderne Anlagen verwischen die Grenzen: Ein KNX-IP-Router oder ein Raumcontroller mit BACnet/IP gehört zugleich zur Feld- und zur Automationsebene. Das Modell bleibt trotzdem nützlich, um Aufgaben und Netze zu ordnen.',
      'Les installations modernes estompent les limites : un routeur KNX IP ou un contrôleur de pièce BACnet/IP appartient à la fois au niveau terrain et au niveau automatisation. Le modèle reste néanmoins utile pour classer tâches et réseaux.'))),
  ]);
}

/** Text in Zeilen mit höchstens n Zeichen aufteilen (an Leerzeichen). */
function umbrechen(s, n) {
  const z = [];
  let akt = '';
  for (const w of s.split(' ')) {
    if ((akt + ' ' + w).trim().length > n && akt) { z.push(akt); akt = w; } else akt = (akt + ' ' + w).trim();
  }
  if (akt) z.push(akt);
  return z;
}
function zeilenUmbruch(x, y, s, n, o = {}) {
  return zeilen(x, y, umbrechen(s, n), { ...o, lh: o.lh || 17 });
}

// ---------------------------------------------------------------- 13 Funk und OTA

function zeichneFunk(el, ctx) {
  const t = ctx.T;
  // 2,4-GHz-Band mit Kanälen
  let a = '';
  const X = (f) => 50 + (f - 2400) * 7;
  const yB = 220;
  a += re(X(2400), 40, X(2483.5) - X(2400), yB - 40, { f: '--flaeche2', s: 'none', op: 0.6 });
  for (let n = 1; n <= 13; n++) {
    const fm = 2412 + 5 * (n - 1);
    const haupt = n === 1 || n === 6 || n === 11;
    const hh = haupt ? 150 : 110;
    const d = `M${r1(X(fm - 10))} ${yB} C${r1(X(fm - 8))} ${yB - hh} ${r1(X(fm + 8))} ${yB - hh} ${r1(X(fm + 10))} ${yB}`;
    a += pa(d, haupt ? { f: '--akzent', op: 0.25, s: '--akzent', w: 2.5 } : { s: '--text2', w: 1, d: '4 3' });
    // Kanalnummer auf der Achse unter der Mittenfrequenz
    a += ln(X(fm), yB, X(fm), yB + 5, { s: haupt ? '--akzent' : '--text2', w: haupt ? 2 : 1 });
    a += tx(X(fm), yB + 21, String(n), { a: 'middle', g: haupt ? 15 : 13, b: haupt, f: haupt ? '--text' : '--text2' });
  }
  a += ln(30, yB, 770, yB, {});
  a += tx(30, yB + 21, t(D('Kanal', 'Canal')), { g: 13, f: '--text2' });
  for (let f = 2400; f <= 2500; f += 20) {
    a += ln(X(f), yB + 28, X(f), yB + 34, {}) + tx(X(f), yB + 50, String(f), { a: 'middle', g: 13, f: '--text2' });
  }
  a += ln(X(2400), yB + 28, X(2500), yB + 28, { s: '--text2', w: 1 });
  a += tx(770, yB + 70, t(D('Frequenz in MHz', 'Fréquence en MHz')), { a: 'end', g: 13 });
  // Maße mit Hilfslinien: Kanalbreite oben, Kanalabstand unten
  a += ln(X(2402), yB, X(2402), 20, { s: '--text2', w: 0.8, d: '3 3' }) + ln(X(2422), yB, X(2422), 20, { s: '--text2', w: 0.8, d: '3 3' });
  a += mass(X(2402), 28, X(2422), 28, '20 MHz', { dy: -6 });
  a += ln(X(2412), yB + 58, X(2412), yB + 92, { s: '--text2', w: 0.8 }) + ln(X(2437), yB + 58, X(2437), yB + 92, { s: '--text2', w: 0.8 });
  a += mass(X(2412), yB + 86, X(2437), yB + 86, t(D('25 MHz Abstand', '25 MHz d’écart')), { dy: 18 });
  a += tx(X(2400), yB + 132, t(D('Band 2400–2483,5 MHz, Raster 5 MHz: nur 1, 6 und 11 überlappen sich nicht', 'Bande 2400–2483,5 MHz, pas de 5 MHz : seuls 1, 6 et 11 ne se chevauchent pas')), { g: 14 });
  const band24 = svg(800, 364, a, t(D('WLAN-Kanäle im 2,4-GHz-Band', 'Canaux Wi-Fi dans la bande 2,4 GHz')));

  // Reichweite gegen Datenrate (schematisch)
  let b = '';
  const L = 70, R = 760, O = 30, U = 280;
  b += ln(L, U, R, U, {}) + ln(L, U, L, O, {});
  b += pf(R - 20, U, R + 10, U, { k: 9 }) + pf(L, O + 20, L, O - 10, { k: 9 });
  b += tx(R, U + 26, t(D('Entfernung / Anzahl Wände', 'Distance / nombre de murs')), { a: 'end', g: 14 });
  b += tx(L + 8, O - 4, t(D('Datenrate', 'Débit')), { g: 14 });
  const kurven = [
    { n: '2,4 GHz', s: 640, h: 0.3, f: '--akzent', d: undefined },
    { n: '5 GHz', s: 430, h: 0.65, f: '--warn', d: '8 4' },
    { n: '6 GHz', s: 300, h: 0.95, f: '--schlecht', d: '2 4' },
  ];
  for (const k of kurven) {
    let d = '';
    for (let x = 0; x <= k.s; x += 10) {
      const v = k.h * Math.pow(1 - x / k.s, 1.6);
      d += (x ? 'L' : 'M') + r1(L + x) + ' ' + r1(U - v * (U - O - 20));
    }
    b += pa(d, { s: k.f, w: 3, d: k.d });
  }
  // Legende oben rechts mit Linienart und Farbe
  kurven.forEach((k, i) => {
    const y = O + 40 + i * 24;
    b += ln(R - 150, y - 5, R - 110, y - 5, { s: k.f, w: 3, d: k.d }) + tx(R - 100, y, k.n, { g: 14, b: true, f: k.f });
  });
  b += tx(R, O + 10, t(D('schematisch, ohne Messwerte', 'schématique, sans valeurs mesurées')), { a: 'end', g: 13, f: '--text2', i: true });
  const reich = svg(800, 310, b, t(D('Reichweite und Datenrate der WLAN-Bänder', 'Portée et débit des bandes Wi-Fi')));

  // OTA-Ablauf
  let c = '';
  const schritte = [
    D('1  Hersteller stellt neue Firmware bereit, digital signiert', '1  Le fabricant publie un nouveau firmware, signé numériquement'),
    D('2  Gerät fragt den Update-Server ab oder erhält eine Meldung', '2  L’appareil interroge le serveur de mise à jour ou reçoit un avis'),
    D('3  Download in den freien Speicherbereich (Partition B)', '3  Téléchargement dans la zone mémoire libre (partition B)'),
    D('4  Prüfung von Prüfsumme und Signatur', '4  Vérification de la somme de contrôle et de la signature'),
    D('5  Umschalten auf B und Neustart im Wartungsfenster', '5  Bascule sur B et redémarrage pendant la fenêtre de maintenance'),
    D('6  Selbsttest: Funktion und Verbindung in Ordnung?', '6  Autotest : fonctionnement et connexion corrects ?'),
    D('7  Ja: Rückmeldung an den Server · Nein: Rückfall auf A', '7  Oui : retour au serveur · Non : retour à A (rollback)'),
  ];
  const risiken = {
    0: D('Manipulierte Firmware → nur signierte Pakete annehmen', 'Firmware manipulé → n’accepter que des paquets signés'),
    2: D('Funkabbruch → Download fortsetzen, alter Stand läuft weiter', 'Coupure radio → reprendre le téléchargement, l’ancienne version continue'),
    4: D('Stromausfall beim Schreiben → nie den laufenden Stand überschreiben (A/B)', 'Coupure de courant pendant l’écriture → ne jamais écraser la version active (A/B)'),
    5: D('Neuer Fehler oder geänderte Funktion → gestaffelt ausrollen, Rollback', 'Nouvelle erreur ou fonction modifiée → déploiement progressif, rollback'),
  };
  schritte.forEach((s, i) => {
    const y = 20 + i * 62;
    c += re(20, y, 470, 46, { f: i === 6 ? '--flaeche2' : '--flaeche', rx: 5 });
    c += tx(34, y + 28, t(s), { g: 13 });
    if (i < schritte.length - 1) c += pf(255, y + 46, 255, y + 62, { k: 8 });
    if (risiken[i]) {
      c += ln(490, y + 23, 520, y + 23, { s: '--schlecht', d: '4 3' });
      c += re(520, y - 6, 268, 58, { f: '--schlecht', op: 0.1, s: '--schlecht', rx: 5, w: 1 });
      c += zeilenUmbruch(530, y + 12, t(risiken[i]), 36, { g: 13, lh: 16 });
    }
  });
  const ota = svg(800, 460, c, t(D('Ablauf eines OTA-Updates mit Risiken', 'Déroulement d’une mise à jour OTA avec risques')));

  const kopf = [t(D('Band', 'Bande')), t(D('Bereich in Europa', 'Plage en Europe')), t(D('Kanäle à 20 MHz', 'Canaux de 20 MHz')), t(D('Datenrate (2 Antennen, brutto)', 'Débit (2 antennes, brut)')), t(D('Eigenschaft', 'Caractéristique'))];
  const z = [
    ['2,4 GHz', '2400–2483,5 MHz', t(D('13, davon 3 überlappungsfrei', '13, dont 3 sans chevauchement')), t(D('bis ≈ 0,6 Gbit/s', 'jusqu’à ≈ 0,6 Gbit/s')), t(D('große Reichweite, durchdringt Wände, oft überfüllt (auch Bluetooth, Zigbee, Mikrowelle)', 'grande portée, traverse les murs, souvent encombrée (aussi Bluetooth, Zigbee, micro-ondes)'))],
    ['5 GHz', '5150–5350, 5470–5725 MHz', t(D('19 (ab Kanal 52 mit DFS)', '19 (DFS à partir du canal 52)')), t(D('bis ≈ 2,4 Gbit/s', 'jusqu’à ≈ 2,4 Gbit/s')), t(D('guter Kompromiss; DFS weicht Wetterradar aus', 'bon compromis ; la DFS évite les radars météo'))],
    ['6 GHz', '5945–6425 MHz', '24', t(D('bis ≈ 2,4 Gbit/s (Wi-Fi 6E), ≈ 5,8 Gbit/s (Wi-Fi 7)', 'jusqu’à ≈ 2,4 Gbit/s (Wi-Fi 6E), ≈ 5,8 Gbit/s (Wi-Fi 7)')), t(D('frei von Altgeräten, hohe Rate, kurze Reichweite, meist ein Raum', 'pas d’anciens appareils, débit élevé, faible portée, souvent une pièce'))],
  ];

  fuelle(el, [
    H.p(t(D(
      'WLAN (IEEE 802.11) funkt in drei Bändern. Je höher die Frequenz, desto mehr Bandbreite steht zur Verfügung und desto höher ist die Datenrate. Gleichzeitig werden Wände stärker gedämpft, die Reichweite sinkt.',
      'Le Wi-Fi (IEEE 802.11) émet dans trois bandes. Plus la fréquence est élevée, plus la largeur de bande disponible est grande et plus le débit est élevé. En même temps, les murs atténuent davantage et la portée diminue.'))),
    H.abb(band24, t(D('Abb. 1 – Kanäle im 2,4-GHz-Band; hervorgehoben die überlappungsfreien Kanäle 1, 6 und 11', 'Fig. 1 – Canaux de la bande 2,4 GHz ; en évidence les canaux sans chevauchement 1, 6 et 11'))),
    H.abb(reich, t(D('Abb. 2 – Reichweite gegen Datenrate (qualitativ)', 'Fig. 2 – Portée en fonction du débit (qualitatif)'))),
    H.tab(kopf, z, { cap: t(D('WLAN-Bänder im Vergleich', 'Comparaison des bandes Wi-Fi')) }),
    H.h(t(D('OTA-Update (Over-the-Air)', 'Mise à jour OTA (Over-the-Air)'))),
    H.p(t(D(
      'Vernetzte Geräte wie Thermostate, Aktoren oder Kameras erhalten neue Firmware über das Netz, ohne dass jemand vor Ort ist. Das schließt Sicherheitslücken, kann aber auch eine laufende Anlage stören. Sichere Geräte halten zwei Speicherbereiche vor (A/B) und schalten erst nach erfolgreicher Prüfung um.',
      'Les appareils connectés comme les thermostats, actionneurs ou caméras reçoivent un nouveau firmware par le réseau, sans intervention sur place. Cela corrige des failles de sécurité, mais peut aussi perturber une installation en service. Les appareils sûrs disposent de deux zones mémoire (A/B) et ne basculent qu’après une vérification réussie.'))),
    H.abb(ota, t(D('Abb. 3 – Ablauf eines OTA-Updates; rechts Risiken und Gegenmaßnahmen', 'Fig. 3 – Déroulement d’une mise à jour OTA ; à droite risques et contre-mesures'))),
    H.merk(t(D(
      'In der Gebäudeautomation Updates nicht blind automatisch einspielen: zuerst an einem Gerät testen, dann im Wartungsfenster ausrollen und vorher den Stand dokumentieren. Geräte ohne Sicherheitsupdates gehören in ein abgetrenntes Netz.',
      'En GTB, ne pas installer les mises à jour automatiquement à l’aveugle : tester d’abord sur un appareil, puis déployer pendant la fenêtre de maintenance et documenter l’état au préalable. Les appareils sans mises à jour de sécurité doivent être placés dans un réseau séparé.'))),
  ]);
}

// ---------------------------------------------------------------- 14 Powerline

function zeichnePLC(el, ctx) {
  const t = ctx.T;
  let zustand = 'voll';
  const idZ = uid('plc-zustand'), idAbb = uid('plc');

  function anlage() {
    let a = '';
    // Schaltschrank
    a += re(20, 90, 170, 250, { f: '--flaeche2', rx: 4, w: 2 });
    a += tx(105, 112, t(D('Schaltschrank', 'Armoire de commande')), { a: 'middle', g: 14, b: true });
    const inhalt = [
      [D('Zähler', 'Compteur'), '--flaeche'],
      [D('Schutz, Schütz', 'Protection, contacteur'), '--flaeche'],
      [D('Segmentsteuerung', 'Contrôleur de segment'), '--akzent'],
      [D('Koppelfilter', 'Filtre de couplage'), '--flaeche'],
    ];
    inhalt.forEach(([n, f], i) => {
      const y = 125 + i * 48;
      a += re(32, y, 146, 36, { f, op: f === '--akzent' ? 0.3 : undefined, rx: 3, w: 1.2 });
      a += tx(105, y + 23, t(n), { a: 'middle', g: 13 });
    });
    // Verbindung zur Leitstelle
    a += pf(105, 90, 105, 44, { s: '--text', w: 1.5, d: '5 4' });
    a += tx(118, 40, t(D('zur Leitstelle: Mobilfunk oder Glasfaser', 'vers le poste central : réseau mobile ou fibre')), { g: 13, f: '--text2' });
    // Erdkabel
    const yK = 320;
    a += ln(190, yK, 790, yK, { w: 4 });
    a += tx(200, yK + 22, t(D('Erdkabel 4 × 16 mm² (L1, L2, L3, PEN): Energie und Daten', 'Câble enterré 4 × 16 mm² (L1, L2, L3, PEN) : énergie et données')), { g: 13 });
    // Datenwelle auf dem Kabel
    let d = '';
    for (let x = 200; x <= 780; x += 2) d += (x === 200 ? 'M' : 'L') + x + ' ' + r1(yK - 10 + 3 * Math.sin((x - 200) / 3)) + ' ';
    a += pa(d, { s: '--akzent', w: 1 });
    const masten = [280, 400, 520, 640, 760];
    masten.forEach((mx, i) => {
      const aus = zustand === 'ausfall' && i === 2;
      const op = zustand === 'nacht' ? 0.18 : 0.38;
      a += ln(mx, yK, mx, 120, { w: 3 }) + pa(`M${mx} 120 Q${mx} 100 ${mx - 30} 100`, { w: 3 });
      a += re(mx - 58, 94, 34, 12, { f: '--flaeche2', rx: 2, w: 1.5 });
      if (!aus) a += pa(`M${mx - 56} 106 L${mx - 26} 106 L${mx + 2} 300 L${mx - 84} 300 Z`, { f: '--g-licht', op, s: 'none' });
      a += re(mx - 8, 250, 16, 22, { f: aus ? '--schlecht' : '--akzent', op: aus ? 0.9 : 0.35, rx: 2, w: 1 });
      a += tx(mx - 41, 84, `L${i + 1}`, { a: 'middle', g: 13, b: true, f: aus ? '--schlecht' : '--text' });
    });
    if (zustand === 'ausfall') {
      a += pfZug([[520, 262], [470, 262], [470, 300], [200, 300]], { s: '--schlecht', w: 2, d: '6 4' });
      a += re(322, 277, 236, 20, { f: '--bg', op: 0.9, s: 'none', rx: 3 });
      a += tx(330, 292, t(D('Meldung: Leuchte L3 ausgefallen', 'Message : luminaire L3 en panne')), { g: 13, f: '--schlecht', b: true });
    }
    // Mastabstand oben zwischen L4 und L5, Lichtpunkthöhe rechts, je mit Hilfslinien
    a += ln(640, 116, 640, 58, { s: '--text2', w: 0.8 }) + ln(760, 116, 760, 58, { s: '--text2', w: 0.8 });
    a += mass(640, 64, 760, 64, '≈ 30 m', { dy: -6 });
    a += ln(766, 120, 796, 120, { s: '--text2', w: 0.8 });
    a += mass(790, 120, 790, yK, '8 m', { rot: -90, dx: -6, dy: 0 });
    a += re(600, 366, 10, 14, { f: '--akzent', op: 0.35, rx: 2, w: 1 }) + tx(618, 378, t(D('PLC-Knoten im Mast', 'nœud CPL dans le mât')), { g: 13, f: '--text2' });
    return svg(800, 395, a, t(D('Öffentliche Beleuchtung mit Powerline-Kommunikation', 'Éclairage public avec courants porteurs en ligne')));
  }

  // Netzspannung mit überlagertem Datensignal
  let b = '';
  const L = 70, R = 770, M1 = 130, M2 = 300, A = 90; // ±325 V auf ±90
  const X = (ms) => L + ((R - L) * ms) / 40;
  for (let ms = 0; ms <= 40; ms += 5) {
    b += ln(X(ms), M1 - A - 10, X(ms), M1 + A + 10, { s: '--linie', w: 0.7 }) + ln(X(ms), M2 - 34, X(ms), M2 + 40, { s: '--linie', w: 0.7 });
    b += tx(X(ms), M2 + 60, String(ms), { a: 'middle', g: 13, f: '--text2' });
  }
  b += ln(L, M1, R, M1, { s: '--text2', w: 1 }) + ln(L, M2, R, M2, { s: '--text2', w: 1 });
  b += tx(L - 8, M1 - A + 5, '+325', { a: 'end', g: 13, f: '--text2' }) + tx(L - 8, M1 + 5, '0', { a: 'end', g: 13, f: '--text2' }) + tx(L - 8, M1 + A + 5, '−325', { a: 'end', g: 13, f: '--text2' });
  const burst = (ms) => (ms > 4 && ms < 14) || (ms > 24 && ms < 34);
  let d1 = '', d2 = '';
  for (let i = 0; i <= 1400; i++) {
    const ms = (40 * i) / 1400;
    const hf = burst(ms) ? 9 * Math.sin(2 * Math.PI * ms * 6) : 0; // Träger stark verlangsamt und überhöht
    d1 += (i ? 'L' : 'M') + r1(X(ms)) + ' ' + r1(M1 - A * Math.sin((2 * Math.PI * ms) / 20) - hf) + ' ';
    d2 += (i ? 'L' : 'M') + r1(X(ms)) + ' ' + r1(M2 - hf * 3) + ' ';
  }
  b += pa(d1, { s: '--text', w: 2 });
  b += pa(d2, { s: '--akzent', w: 1.5 });
  b += tx(L, 20, t(D('u(t) im Kabel: 230 V / 50 Hz (Scheitelwert 325 V, Periode 20 ms) mit Datensignal', 'u(t) dans le câble : 230 V / 50 Hz (valeur de crête 325 V, période 20 ms) avec signal de données')), { g: 14, b: true });
  b += tx(L, M2 - 50, t(D('nach dem Koppelfilter (Hochpass): nur das Datensignal', 'après le filtre de couplage (passe-haut) : signal de données seul')), { g: 14, b: true, f: '--akzent' });
  b += tx(R, M2 + 80, t(D('t in ms', 't en ms')), { a: 'end', g: 13 });
  b += tx(L, M2 + 80, t(D('Träger z. B. 35–91 kHz, wenige Volt: im Bild verlangsamt und überhöht', 'Porteuse p. ex. 35–91 kHz, quelques volts : ralentie et exagérée sur le dessin')), { g: 13, f: '--text2', i: true });
  const signal = svg(800, 395, b, t(D('Netzspannung mit überlagertem Datensignal', 'Tension secteur avec signal de données superposé')));

  const kopf = [t(D('Kürzel', 'Sigle')), t(D('Deutsch', 'Allemand')), t(D('Englisch', 'Anglais')), t(D('Französisch', 'Français'))];
  const z = [
    [t(D('PLC (Datenübertragung)', 'PLC (transmission)')), 'Powerline-Kommunikation', 'Power Line Communication', 'CPL – courants porteurs en ligne'],
    [t(D('PLC (Steuerung)', 'PLC (commande)')), 'SPS – speicherprogrammierbare Steuerung', 'Programmable Logic Controller', 'API – automate programmable industriel'],
  ];

  const root = fuelle(el, [
    H.p(t(D(
      'Bei der Powerline-Kommunikation (PLC) laufen die Daten über die Leitung, die ohnehin die Energie führt. In der öffentlichen Beleuchtung entfällt so ein eigenes Steuerkabel: Die Segmentsteuerung im Schaltschrank spricht jede Leuchte einzeln an, dimmt nach Zeitplan und erhält Meldungen zurück, etwa einen Ausfall oder den Energieverbrauch.',
      'Avec les courants porteurs en ligne (CPL), les données circulent sur le câble qui transporte de toute façon l’énergie. Dans l’éclairage public, un câble de commande séparé devient inutile : le contrôleur de segment dans l’armoire s’adresse à chaque luminaire individuellement, gradue selon un horaire et reçoit des messages en retour, par exemple une panne ou la consommation d’énergie.'))),
    H.knoepfe(idZ, t(D('Betrieb', 'Fonctionnement')), [
      { w: 'voll', t: t(D('Abend 100 %', 'Soir 100 %')) }, { w: 'nacht', t: t(D('Nachtabsenkung 50 %', 'Réduction de nuit 50 %')) }, { w: 'ausfall', t: t(D('Leuchte meldet Ausfall', 'Luminaire signale une panne')) },
    ], zustand),
    H.abb(anlage(), t(D('Abb. 1 – Ein Segment der Straßenbeleuchtung: Leuchten und Daten am selben Kabel', 'Fig. 1 – Un segment d’éclairage public : luminaires et données sur le même câble')), { innen: idAbb }),
    H.abb(signal, t(D('Abb. 2 – Datensignal auf der 50-Hz-Spannung überlagert (nicht maßstäblich)', 'Fig. 2 – Signal de données superposé à la tension 50 Hz (pas à l’échelle)'))),
    H.p(t(D(
      'Das Datensignal ist eine hochfrequente Schwingung von einigen Volt, die der Netzspannung überlagert wird. In Europa legt EN 50065 die Bänder fest: Band A (3–95 kHz) ist den Netzbetreibern vorbehalten, die Bänder B bis D (95–148,5 kHz) stehen Kunden offen. Koppelfilter trennen Daten und Energie: Ein Hochpass lässt nur das Datensignal zum Empfänger, die 50-Hz-Spannung bleibt draußen.',
      'Le signal de données est une oscillation haute fréquence de quelques volts superposée à la tension du réseau. En Europe, la norme EN 50065 fixe les bandes : la bande A (3–95 kHz) est réservée aux gestionnaires de réseau, les bandes B à D (95–148,5 kHz) sont ouvertes aux clients. Des filtres de couplage séparent données et énergie : un passe-haut ne laisse passer que le signal de données vers le récepteur, la tension 50 Hz reste à l’extérieur.'))),
    H.h(t(D('Achtung, Verwechslungsgefahr: PLC', 'Attention, risque de confusion : PLC'))),
    H.tab(kopf, z, { cap: t(D('Zwei Bedeutungen derselben Abkürzung', 'Deux significations du même sigle')) }),
    H.merk(t(D(
      'Im Englischen steht PLC sowohl für die Datenübertragung über die Stromleitung als auch für die speicherprogrammierbare Steuerung (SPS, französisch API). Im Schaltschrank der Straßenbeleuchtung können beide vorkommen. Darum immer den Zusammenhang prüfen oder gleich SPS bzw. CPL schreiben.',
      'En anglais, PLC désigne aussi bien la transmission de données par la ligne d’énergie que l’automate programmable (allemand SPS, français API). Les deux peuvent se trouver dans l’armoire de l’éclairage public. Il faut donc toujours vérifier le contexte ou écrire directement API ou CPL.'))),
  ]);
  knopfGruppe(root, idZ, (w) => { zustand = w; root.querySelector('#' + idAbb).innerHTML = anlage(); });
}

// ---------------------------------------------------------------- Verzeichnis

export const WISSEN = [
  { id: 'kabel-kupfer', feld: 'medien', titel: D('Kupferkabel: Koax und Twisted Pair', 'Câbles cuivre : coaxial et paires torsadées'),
    kurz: D('Aufbau im Schnitt, Schirmungsarten und Kabelkategorien von Cat 5e bis Cat 8.', 'Structure en coupe, types d’écrantage et catégories de câbles de Cat 5e à Cat 8.'), zeichne: zeichneKabel },
  { id: 'rj45', feld: 'medien', titel: D('RJ45 und Power over Ethernet', 'RJ45 et Power over Ethernet'),
    kurz: D('Aderbelegung T568A und T568B, genutzte Paare je Geschwindigkeit, PoE-Leistungsklassen.', 'Brochage T568A et T568B, paires utilisées selon le débit, classes de puissance PoE.'), zeichne: zeichneRJ45 },
  { id: 'glasfaser', feld: 'medien', titel: D('Lichtwellenleiter und FTTH', 'Fibre optique et FTTH'),
    kurz: D('Totalreflexion, Singlemode und Multimode, Datenweg von der Vermittlung bis zum Gerät.', 'Réflexion totale, monomode et multimode, chemin des données du central jusqu’à l’appareil.'), zeichne: zeichneGlasfaser },
  { id: 'osi', feld: 'osi', titel: D('Das OSI-Modell', 'Le modèle OSI'),
    kurz: D('Sieben Schichten mit Dateneinheit, Protokollen und Geräten; Bezug zu KNX, BACnet/IP und Modbus TCP.', 'Sept couches avec unité de données, protocoles et appareils ; lien avec KNX, BACnet/IP et Modbus TCP.'), zeichne: zeichneOSI },
  { id: 'netzgroessen', feld: 'netz', titel: D('Netzgrößen von PAN bis GAN', 'Tailles de réseau du PAN au GAN'),
    kurz: D('Reichweiten der Netze mit Beispielen aus Haus, Gebäude, Gemeinde, Land und Welt.', 'Portées des réseaux avec exemples de la maison, du bâtiment, de la commune, du pays et du monde.'), zeichne: zeichneNetze },
  { id: 'satelliten', feld: 'netz', titel: D('Satellitenbahnen und Laufzeit', 'Orbites des satellites et temps de propagation'),
    kurz: D('LEO, MEO und GEO maßstäblich, Signallaufzeit aus der Bahnhöhe berechnet.', 'LEO, MEO et GEO à l’échelle, temps de propagation calculé à partir de l’altitude.'), zeichne: zeichneSatelliten },
  { id: 'topologien', feld: 'netz', titel: D('Netztopologien', 'Topologies de réseau'),
    kurz: D('Bus, Stern, Ring, Baum und Masche mit Vor- und Nachteilen; KNX-Topologie Bereich, Linie, Teilnehmer.', 'Bus, étoile, anneau, arbre et maillage avec avantages et inconvénients ; topologie KNX zone, ligne, participant.'), zeichne: zeichneTopologien },
  { id: 'regelkreis', feld: 'regelung', titel: D('Der Regelkreis', 'La boucle de régulation'),
    kurz: D('Blockschaltbild mit w, e, y, z und x an vier Beispielen aus der Gebäudetechnik.', 'Schéma fonctionnel avec w, e, y, z et x sur quatre exemples de la technique du bâtiment.'), zeichne: zeichneRegelkreis },
  { id: 'regler-simulator', feld: 'regelung', titel: D('Regler-Simulator', 'Simulateur de régulateur'),
    kurz: D('P, PI, PD, PID und Zweipunktregler an einer Strecke mit Totzeit ausprobieren.', 'Essayer les régulateurs P, PI, PD, PID et tout ou rien sur un système avec temps mort.'), zeichne: zeichneSimulator },
  { id: 'stromschleife', feld: 'signale', titel: D('Einheitssignale 4–20 mA und 0–10 V', 'Signaux normalisés 4–20 mA et 0–10 V'),
    kurz: D('Messwert in Strom, Spannung und LOGO!-Rohwert umrechnen; Drahtbruch erkennen.', 'Convertir une mesure en courant, tension et valeur brute LOGO! ; détecter une rupture de fil.'), zeichne: zeichneStromschleife },
  { id: 'bussysteme', feld: 'bus', titel: D('Bussysteme im Vergleich', 'Comparaison des systèmes de bus'),
    kurz: D('Medium, Topologie, Teilnehmer, Datenrate und Aufgabe von 13 Systemen, filterbar nach Draht und Funk.', 'Support, topologie, participants, débit et tâche de 13 systèmes, filtrables selon filaire et radio.'), zeichne: zeichneBussysteme },
  { id: 'ebenen', feld: 'bus', titel: D('Ebenen der Gebäudeautomation', 'Niveaux de l’automatisation du bâtiment'),
    kurz: D('Feld-, Automations- und Managementebene mit Geräten, Netzen und Reaktionszeiten.', 'Niveaux terrain, automatisation et gestion avec appareils, réseaux et temps de réaction.'), zeichne: zeichneEbenen },
  { id: 'funk-ota', feld: 'medien', titel: D('WLAN-Bänder und OTA-Updates', 'Bandes Wi-Fi et mises à jour OTA'),
    kurz: D('2,4, 5 und 6 GHz mit Kanälen, Reichweite gegen Datenrate; Ablauf und Risiken eines Updates über Funk.', '2,4, 5 et 6 GHz avec canaux, portée en fonction du débit ; déroulement et risques d’une mise à jour par radio.'), zeichne: zeichneFunk },
  { id: 'plc', feld: 'bus', titel: D('Powerline in der Straßenbeleuchtung', 'Courants porteurs dans l’éclairage public'),
    kurz: D('Daten auf der Energieleitung: Schaltschrank, Segmentsteuerung, Leuchten; PLC ist nicht SPS.', 'Données sur le câble d’énergie : armoire, contrôleur de segment, luminaires ; CPL n’est pas API.'), zeichne: zeichnePLC },
];
