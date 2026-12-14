// Zeichnet Verläufe und Kennlinien der Regelungstechnik als SVG.
// Drei Arten (Feld „art“):
//   regelkreis      – geschlossener Kreis aus Regler und Strecke, Führungssprung und wahlweise Störung
//   sprungantwort   – ein einzelnes Glied (Regler oder Strecke) am Einheitssprung
//   kennlinie      – statische Kennlinie aus Stützpunkten (Heizkurve, Hysterese, Ventil, 4–20 mA)
// Die Rechnung (berechneKurve) läuft ohne Browser und wird vom Prüfwerkzeug mitbenutzt.
//
// Wahlfelder (alle rückwärtsverträglich, ohne sie bleibt das Bild wie bisher):
//   strecke.basis      Ruhewert der Strecke (x bei y = 0), z. B. 15 °C; strecke.x0 ist der Anfangswert (absolut)
//   regler.laufzeit    DREIPUNKT als Schrittregler: Stellmotor fährt in laufzeit s von min nach max, y = Stellung
//   regler.windup      true: I-Anteil wird bei begrenzter Stellgröße nicht angehalten (Fehlerbild)
//   rauschen           Amplitude eines Messrauschens auf x (regelkreis), fest gesät, also reproduzierbar
//   stoer.bis          Ende der Störung (sonst bleibt sie bis zum Schluss)
//   rechts             Reihen auf einer zweiten y-Achse rechts, z. B. ['y'], mit y2min, y2max, y2achse (Text)
//   hilfslinien        [{ y } | { x }, name?] gestrichelte Bezugslinien; mit name erscheinen sie in der Legende
//   tangente           sprungantwort einer Strecke: Wendetangente, Endwertlinie und Maße Tu, Tg über der Kurve
//   xmarken, ymarken   feste Rasterwerte statt der selbst gewählten (z. B. [0, 100] für Aus/Ein), mit xschritt/yschritt für die Nachkommastellen
//   marken             [{ x, y, t?, lage? }] Punkte; t wird je nach lage ('o','u','l','r') neben den Punkt gesetzt

const NS = 'http://www.w3.org/2000/svg';
const DT = 0.02;

function s(tag, attrs = {}, ...kinder) {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) if (v != null) e.setAttribute(k, v);
  for (const k of kinder) e.append(k);
  return e;
}

/** Strecke als Zustandsmodell; schritt(u) liefert den Ausgang nach DT. */
function strecke(sp = {}) {
  const typ = (sp.typ || 'pt1').toLowerCase();
  const ks = sp.ks ?? 1, t1 = Math.max(sp.t1 ?? 10, DT), t2 = Math.max(sp.t2 ?? t1, DT), tt = sp.tt || 0;
  const basis = sp.basis || 0;
  let a = (sp.x0 ?? basis) - basis, b = a, zeiger = 0;
  // Totzeitspeicher mit dem Eingang füllen, der zum Anfangswert gehört (Beharrungszustand)
  const ruhe = /^(i|itt)$/.test(typ) || !ks ? 0 : a / ks;
  const puffer = new Array(Math.max(1, Math.round(tt / DT))).fill(ruhe);
  return u => {
    let ein = u;
    if (tt > 0) { const alt = puffer[zeiger]; puffer[zeiger] = u; zeiger = (zeiger + 1) % puffer.length; ein = alt; }
    if (typ === 'p') return basis + ks * ein;
    if (typ === 'tt') return basis + ks * ein;
    if (typ === 'i' || typ === 'itt') { a += (ks / t1) * ein * DT; return basis + a; }
    if (typ === 'pt2') { a += ((ks * ein - a) / t1) * DT; b += ((a - b) / t2) * DT; return basis + b; }
    a += ((ks * ein - a) / t1) * DT; // pt1, pt1tt
    return basis + a;
  };
}

/** Regler; schritt(e, x, w) liefert die Stellgröße. */
function regler(rp = {}) {
  const typ = (rp.typ || 'P').toUpperCase();
  const kp = rp.kp ?? 1, tn = rp.tn ?? 10, tv = rp.tv ?? 0, min = rp.min ?? 0, max = rp.max ?? 100;
  const hyst = rp.hyst ?? 2, y0 = rp.y0 ?? 0;
  let integ = 0, eAlt = null, dGefiltert = 0, ein = false, stufe = 0, stellung = rp.y0 ?? (min + max) / 2;
  return (e, x, w) => {
    if (typ === 'ZWEIPUNKT') {
      if (x <= w - hyst / 2) ein = true; else if (x >= w + hyst / 2) ein = false;
      return ein ? max : min;
    }
    if (typ === 'DREIPUNKT') {
      const tot = rp.tot ?? 2;
      if (e > tot / 2 + hyst / 2) stufe = 1; else if (e < -(tot / 2 + hyst / 2)) stufe = -1;
      else if (Math.abs(e) < tot / 2) stufe = 0;
      if (rp.laufzeit) { // Schrittregler: Motor fährt auf, steht oder fährt zu
        stellung = Math.min(max, Math.max(min, stellung + stufe * ((max - min) / rp.laufzeit) * DT));
        return stellung;
      }
      return stufe > 0 ? max : stufe < 0 ? min : (max + min) / 2;
    }
    const mitI = typ.includes('I'), mitD = typ.includes('D'), mitP = typ.includes('P');
    const roh = eAlt === null ? 0 : (e - eAlt) / DT;
    eAlt = e;
    const tf = Math.max(tv / 6, DT);
    dGefiltert += ((roh - dGefiltert) / tf) * DT;
    let y = y0 + (mitP ? kp * e : 0) + (mitD ? kp * tv * dGefiltert : 0);
    if (mitI) {
      const ki = mitP ? kp / tn : 1 / tn;
      const neu = integ + ki * e * DT;
      const voll = y + neu;
      const r = ki * e; // Richtung des I-Anteils (auch bei umgekehrtem Wirksinn, kp < 0)
      if (rp.windup || ((voll <= max || r < 0) && (voll >= min || r > 0))) integ = neu; // Begrenzung des I-Anteils
      y += integ;
    }
    return Math.min(max, Math.max(min, y));
  };
}

/** Kennwerte einer Sprungantwort mit Ausgleich: Wendetangente, Tu, Tg, Ks. */
function wendetangente(t, v, t0, hoehe, ende) {
  const v0 = v[0], vEnde = ende ?? v[v.length - 1];
  let iMax = 1, mMax = 0;
  for (let i = 1; i < v.length - 1; i++) {
    const m = (v[i + 1] - v[i - 1]) / (t[i + 1] - t[i - 1]);
    if (Math.abs(m) > Math.abs(mMax)) { mMax = m; iMax = i; }
  }
  if (!mMax) return null;
  const ta = t[iMax] - (v[iMax] - v0) / mMax, tb = t[iMax] + (vEnde - v[iMax]) / mMax;
  return { tw: t[iMax], vw: v[iMax], m: mMax, ta, tb, tu: ta - t0, tg: tb - ta, v0, vEnde, ks: (vEnde - v0) / (hoehe || 1) };
}

/** Pseudozufall mit festem Startwert (gleiches Bild bei jedem Aufruf). */
function zufall(saat = 7) {
  let z = saat >>> 0 || 1;
  return () => { z = (z * 1664525 + 1013904223) >>> 0; return z / 4294967296 - 0.5; };
}

/** Rechnet die Reihen einer Abbildung: { t:[], reihen:[{ id, werte:[] }], kenn:{…} }. */
export function berechneKurve(sp) {
  if (sp.art === 'kennlinie') return { kennlinie: true };
  const dauer = sp.dauer || 120, n = Math.round(dauer / DT), schritt = Math.max(1, Math.round(n / 600));
  const t = [], reihen = {};
  const merke = (id, i, v) => { if (i % schritt === 0) (reihen[id] ||= []).push(v); };
  if (sp.art === 'sprungantwort') {
    const t0 = sp.t0 ?? dauer * 0.1, hoehe = sp.hoehe ?? 1;
    const g = sp.glied || {};
    const istRegler = /^(P|I|D|PI|PD|PID)$/.test(String(g.typ || '').toUpperCase()) && !sp.alsStrecke;
    const r = istRegler ? regler({ min: -1e9, max: 1e9, ...g }) : null;
    const st = istRegler ? null : strecke(g);
    for (let i = 0; i <= n; i++) {
      const zeit = i * DT, u = zeit >= t0 ? hoehe : 0;
      const v = istRegler ? r(u, 0, u) : st(u);
      if (i % schritt === 0) t.push(zeit);
      merke('u', i, u); merke('v', i, v);
    }
    const kenn = {};
    if (!istRegler && !/^i/.test(String(g.typ || '').toLowerCase())) Object.assign(kenn, wendetangente(t, reihen.v, t0, hoehe, (g.basis || 0) + (g.ks ?? 1) * hoehe) || {});
    return { t, reihen: [{ id: 'u', werte: reihen.u }, { id: 'v', werte: reihen.v }], kenn };
  }
  // regelkreis
  const r = regler(sp.regler), st = strecke(sp.strecke);
  const w0 = sp.w0 ?? 0, w1 = sp.w ?? 60, tw = sp.tw ?? 0;
  const stoer = sp.stoer || null, rausch = sp.rauschen ? zufall(sp.saat) : null;
  let x = sp.strecke?.x0 ?? sp.strecke?.basis ?? 0, max = -Infinity, ende = 0, tAus = 0;
  for (let i = 0; i <= n; i++) {
    const zeit = i * DT, w = zeit >= tw ? w1 : w0;
    const xm = rausch ? x + sp.rauschen * 2 * rausch() : x;
    const y = r(w - xm, xm, w);
    const z = stoer && zeit >= stoer.t && (stoer.bis == null || zeit < stoer.bis) ? stoer.wert : 0;
    x = st(y + z);
    if (i % schritt === 0) t.push(zeit);
    merke('w', i, w); merke('x', i, rausch ? xm : x); merke('y', i, y);
    if (!stoer || zeit < stoer.t) { if (x > max) max = x; }
    if (Math.abs(x - w1) > Math.abs(w1 - w0) * 0.02 && (!stoer || zeit < stoer.t)) tAus = zeit;
    ende = x;
  }
  const vorStoer = stoer ? reihen.x[Math.max(0, Math.floor((stoer.t / dauer) * (reihen.x.length - 1)) - 1)] : ende;
  return {
    t, reihen: ['w', 'x', 'y'].map(id => ({ id, werte: reihen[id] })),
    kenn: {
      endwert: ende, bleibend: w1 - vorStoer, ueberschwingen: Math.max(0, max - w1),
      ueberschwingenProzent: Math.max(0, (max - w1) / Math.abs(w1 - w0 || 1)) * 100, ausregelzeit: tAus,
    },
  };
}

const NAMEN = {
  w: { de: 'Führungsgröße w', fr: 'Consigne w' },
  x: { de: 'Regelgröße x', fr: 'Grandeur réglée x' },
  y: { de: 'Stellgröße y', fr: 'Grandeur réglante y' },
  u: { de: 'Eingang (Sprung)', fr: 'Entrée (échelon)' },
  v: { de: 'Ausgang', fr: 'Sortie' },
};
const TANGENTE = { de: 'Wendetangente', fr: 'Tangente au point d’inflexion' };

function schoen(min, max, ziel = 5) {
  const spanne = max - min || 1, roh = spanne / ziel, pot = Math.pow(10, Math.floor(Math.log10(roh)));
  const schritt = [1, 2, 2.5, 5, 10].map(f => f * pot).find(q => spanne / q <= ziel + 1) || 10 * pot;
  const a = Math.floor(min / schritt + 1e-9) * schritt, b = Math.ceil(max / schritt - 1e-9) * schritt;
  const marken = [];
  for (let v = a; v <= b + schritt * 1e-6; v += schritt) marken.push(Math.round(v / schritt) * schritt);
  return { a, b, marken, schritt };
}
const zahl = (v, schritt) => {
  const st = schritt < 1 ? (schritt < 0.1 ? 2 : 1) : 0;
  return v.toFixed(st).replace('.', ',').replace(/^-/, '−');
};

/**
 * Baut die Abbildung. T übersetzt Texte. Rückgabe: <figure class="kurve">.
 * Gemeinsame Felder: t (Bildunterschrift), xachse, yachse, zeige (Reihen), ohneZahlen, klein.
 */
export function zeichneKurve(sp, T) {
  // Auf schmalen Bildschirmen wird die Zeichenfläche schmaler gerechnet, damit die Schrift lesbar bleibt;
  // kleine Bilder (in Zielfeldern) bekommen größere Schrift.
  const eng = typeof matchMedia === 'function' && matchMedia('(max-width: 620px)').matches;
  const f = sp.klein && !sp.ohneZahlen ? 1.3 : 1, zw = 7.4 * f;
  const B = eng ? 440 : 640;
  let H = Math.round((sp.klein ? 250 : 300) * (eng ? 0.85 : 1) * (f > 1 ? 1.08 : 1));
  const rechts = sp.art === 'regelkreis' && Array.isArray(sp.rechts) && sp.rechts.length ? sp.rechts : null;
  const L = Math.round(58 * f), R = rechts ? Math.round(50 * f) : 16, U = Math.round(44 * f);
  const svg = s('svg', { viewBox: `0 0 ${B} ${H}`, class: 'kurve-svg', role: 'img' });
  const fig = document.createElement('figure');
  fig.className = 'kurve' + (sp.klein ? ' kurve-klein' : '') + (f > 1 ? ' kurve-gross' : '');
  let linien = [], xr, yr, y2r = null, xname, yname, tang = null, daten = null;
  const yZiel = Math.max(3, Math.min(5, Math.floor((H - 34 * f - U) / (24 * f)))); // so viele y-Rasterlinien, wie Platz für Zahlen ist

  if (sp.art === 'kennlinie') {
    const alle = [...(sp.punkte || []), ...(sp.punkte2 || [])];
    xr = schoen(sp.xmin ?? Math.min(...alle.map(p => p[0])), sp.xmax ?? Math.max(...alle.map(p => p[0])), eng ? 5 : 6);
    yr = schoen(sp.ymin ?? Math.min(...alle.map(p => p[1])), sp.ymax ?? Math.max(...alle.map(p => p[1])), yZiel);
    linien.push({ id: 'k1', klasse: 'ku-x', punkte: sp.punkte, name: sp.name1, pfeile: sp.pfeile });
    if (sp.punkte2) linien.push({ id: 'k2', klasse: 'ku-y', punkte: sp.punkte2, name: sp.name2, pfeile: sp.pfeile });
    xname = sp.xachse; yname = sp.yachse;
  } else {
    daten = berechneKurve(sp);
    const d = daten;
    const zeige = sp.zeige || (sp.art === 'regelkreis' ? ['w', 'x'] : ['u', 'v']);
    const gewaehlt = d.reihen.filter(r => zeige.includes(r.id));
    const links = gewaehlt.filter(r => !rechts || !rechts.includes(r.id));
    const werte = links.flatMap(r => r.werte);
    xr = schoen(0, d.t[d.t.length - 1], eng ? 5 : 6);
    if (sp.tangente && d.kenn && d.kenn.tb != null) tang = d.kenn;
    const wmin = Math.min(0, ...werte), wmax = Math.max(...werte), luft = (wmax - wmin) * 0.22;
    const faellt = tang && tang.vEnde < tang.v0;
    const oben = tang && !faellt ? wmax + luft : wmax * 1.02;
    yr = schoen(sp.ymin ?? (faellt ? Math.min(...werte) - luft : wmin), sp.ymax ?? oben, yZiel);
    if (rechts) {
      const w2 = gewaehlt.filter(r => rechts.includes(r.id)).flatMap(r => r.werte);
      y2r = schoen(sp.y2min ?? Math.min(0, ...w2), sp.y2max ?? Math.max(...w2), yZiel);
    }
    linien = gewaehlt.map(r => ({
      id: r.id, klasse: 'ku-' + r.id, rechts: !!(rechts && rechts.includes(r.id)),
      punkte: d.t.map((zeit, i) => [zeit, r.werte[i]]), name: NAMEN[r.id],
    }));
    xname = sp.xachse || { de: 't in s', fr: 't en s' };
    yname = sp.yachse || (sp.art === 'regelkreis' ? '%' : '');
    if (sp.art === 'regelkreis' && sp.stoer) linien.stoer = sp.stoer;
  }

  // Legende vorab setzen: beginnt hinter der Achsbeschriftung, bricht bei Bedarf in eine zweite Zeile um
  if (Array.isArray(sp.xmarken)) xr = { a: sp.xmin ?? xr.a, b: sp.xmax ?? xr.b, marken: sp.xmarken, schritt: sp.xschritt ?? 1 };
  if (Array.isArray(sp.ymarken)) yr = { a: sp.ymin ?? yr.a, b: sp.ymax ?? yr.b, marken: sp.ymarken, schritt: sp.yschritt ?? 1 };
  const ytext = yname ? T(yname) : '';
  const eintraege = [];
  if (!sp.ohneLegende) {
    for (const l of linien) if (l.name) eintraege.push({ klasse: 'ku-linie ' + l.klasse, name: T(l.name) + (l.rechts && sp.y2achse ? ' (' + T(sp.y2achse) + ')' : '') });
    for (const h of sp.hilfslinien || []) if (h.name) eintraege.push({ klasse: 'ku-hilf', name: T(h.name) });
    if (tang) eintraege.push({ klasse: 'ku-tangente', name: T(TANGENTE) });
  }
  const start = Math.max(L + 44 * f, 6 + ytext.length * zw + 22);
  const zeilen = [];
  let lx = start, zeile = 0;
  for (const e of eintraege) {
    const breite = 32 + e.name.length * zw;
    if (lx + breite > B - 6 && (lx > 6 || zeile === 0)) { zeile++; lx = 6; }
    zeilen.push({ ...e, x: lx, zeile });
    lx += breite + 22;
  }
  // jede weitere Legendenzeile macht das Bild höher, die Zeichenfläche bleibt gleich groß
  const O = Math.round(34 * f) + zeile * Math.round(20 * f);
  H += zeile * Math.round(20 * f);
  svg.setAttribute('viewBox', `0 0 ${B} ${H}`);
  const pb = B - L - R, ph = H - O - U;

  const X = v => L + ((v - xr.a) / (xr.b - xr.a)) * pb;
  const Y = v => O + ph - ((v - yr.a) / (yr.b - yr.a)) * ph;
  const Y2 = v => O + ph - ((v - y2r.a) / (y2r.b - y2r.a)) * ph;

  // Raster und Achsen
  for (const v of xr.marken) {
    svg.append(s('line', { x1: X(v), y1: O, x2: X(v), y2: O + ph, class: 'ku-raster' }));
    // Randzahlen nach innen ausrichten, damit sie die Zahlen der y-Achsen nicht berühren
    const anker = Math.abs(X(v) - L) < 1 ? 'start' : Math.abs(X(v) - L - pb) < 1 ? 'end' : 'middle';
    if (!sp.ohneZahlen) { const tx = s('text', { x: X(v), y: O + ph + 17 * f, 'text-anchor': anker, class: 'ku-zahl' }); tx.textContent = zahl(v, xr.schritt); svg.append(tx); }
  }
  for (const v of yr.marken) {
    svg.append(s('line', { x1: L, y1: Y(v), x2: L + pb, y2: Y(v), class: 'ku-raster' }));
    if (!sp.ohneZahlen) { const tx = s('text', { x: L - 8, y: Y(v) + 4 * f, 'text-anchor': 'end', class: 'ku-zahl' }); tx.textContent = zahl(v, yr.schritt); svg.append(tx); }
  }
  if (y2r) for (const v of y2r.marken) { // rechte Achse mit eigenen runden Werten und kurzen Strichen
    svg.append(s('line', { x1: L + pb, y1: Y2(v), x2: L + pb + 5, y2: Y2(v), class: 'ku-rahmen ku-strich2' }));
    if (!sp.ohneZahlen) { const tx = s('text', { x: L + pb + 8, y: Y2(v) + 4 * f, 'text-anchor': 'start', class: 'ku-zahl ku-zahl2' }); tx.textContent = zahl(v, y2r.schritt); svg.append(tx); }
  }
  svg.append(s('rect', { x: L, y: O, width: pb, height: ph, class: 'ku-rahmen' }));
  if (yr.a < 0 && yr.b > 0) svg.append(s('line', { x1: L, y1: Y(0), x2: L + pb, y2: Y(0), class: 'ku-null' }));
  const xt = s('text', { x: L + pb, y: H - 8, 'text-anchor': 'end', class: 'ku-achse' }); xt.textContent = xname ? T(xname) : ''; svg.append(xt);
  const yt = s('text', { x: 6, y: 16 * f, class: 'ku-achse' }); yt.textContent = ytext; svg.append(yt);

  // Störung als senkrechte Marke, Beschriftung unter der Achse (kollidiert mit keiner Kurve)
  if (linien.stoer) {
    for (const zt of [linien.stoer.t, linien.stoer.bis].filter(v => v != null && v <= xr.b)) {
      const xs = X(zt);
      svg.append(s('line', { x1: xs, y1: O, x2: xs, y2: O + ph, class: 'ku-stoer' }));
    }
    const tx = s('text', { x: X(linien.stoer.t), y: H - 8, 'text-anchor': 'middle', class: 'ku-achse ku-stoertext' });
    tx.textContent = 'z'; svg.append(tx);
  }
  // Kurven, auf die Zeichenfläche begrenzt
  const clip = 'kc' + Math.random().toString(36).slice(2, 8);
  svg.append(s('clipPath', { id: clip }, s('rect', { x: L, y: O - 1, width: pb, height: ph + 2 })));
  const g = s('g', { 'clip-path': `url(#${clip})` });
  for (const h of sp.hilfslinien || []) {
    if (h.y != null) g.append(s('line', { x1: L, y1: Y(h.y), x2: L + pb, y2: Y(h.y), class: 'ku-hilf' }));
    else if (h.x != null) g.append(s('line', { x1: X(h.x), y1: O, x2: X(h.x), y2: O + ph, class: 'ku-hilf' }));
  }
  if (tang) { // Wendetangente von der Anfangs- bis zur Endwertlinie, Endwertlinie gestrichelt
    g.append(s('line', { x1: L, y1: Y(tang.vEnde), x2: L + pb, y2: Y(tang.vEnde), class: 'ku-hilf' }));
    g.append(s('line', { x1: X(tang.ta), y1: Y(tang.v0), x2: X(tang.tb), y2: Y(tang.vEnde), class: 'ku-tangente' }));
    for (const zt of [tang.ta, tang.tb]) g.append(s('line', { x1: X(zt), y1: Y(tang.vEnde), x2: X(zt), y2: O + ph, class: 'ku-hilf' }));
  }
  for (const l of linien) {
    const YY = l.rechts ? Y2 : Y;
    g.append(s('polyline', { points: l.punkte.map(p => `${X(p[0]).toFixed(1)},${YY(p[1]).toFixed(1)}`).join(' '), class: 'ku-linie ' + l.klasse }));
    if (l.pfeile) for (let i = 0; i + 1 < l.punkte.length; i++) {
      const [ax, ay] = l.punkte[i], [bx, by] = l.punkte[i + 1];
      const mx = (X(ax) + X(bx)) / 2, my = (Y(ay) + Y(by)) / 2, w = Math.atan2(Y(by) - Y(ay), X(bx) - X(ax)) * 180 / Math.PI;
      if (Math.hypot(X(bx) - X(ax), Y(by) - Y(ay)) > 40) g.append(s('path', { d: 'M-6 -4 L4 0 L-6 4 z', transform: `translate(${mx.toFixed(1)} ${my.toFixed(1)}) rotate(${w.toFixed(1)})`, class: 'ku-pfeil ' + l.klasse }));
    }
  }
  svg.append(g);
  if (tang) { // Maßpfeile Tu und Tg im freien Streifen über der Endwertlinie
    const faellt = tang.vEnde < tang.v0; // Maße immer auf der Seite der Endwertlinie, auf der keine Kurve liegt
    const ym = Y(tang.vEnde) + (faellt ? 26 : -14) * f, t0 = tang.ta - tang.tu;
    const mass = (a, b, name) => {
      if (X(b) - X(a) < 6) return;
      svg.append(s('line', { x1: X(a), y1: ym, x2: X(b), y2: ym, class: 'ku-mass' }));
      for (const [p, r] of [[a, 1], [b, -1]]) svg.append(s('path', { d: `M${X(p)} ${ym} l${6 * r} -3.5 l0 7 z`, class: 'ku-masspfeil' }));
      const tx = s('text', { x: (X(a) + X(b)) / 2, y: ym - 6, 'text-anchor': 'middle', class: 'ku-achse' });
      tx.textContent = name; svg.append(tx);
    };
    mass(t0, tang.ta, 'Tu'); mass(tang.ta, tang.tb, 'Tg');
  }
  for (const m of sp.marken || []) { // benannte Punkte, z. B. Schaltpunkte
    svg.append(s('circle', { cx: X(m.x), cy: Y(m.y), r: 4, class: 'ku-punkt' }));
    if (m.t) {
      const ab = { o: [0, -10, 'middle'], u: [0, 20, 'middle'], l: [-9, 5, 'end'], r: [9, 5, 'start'] }[m.lage || 'o'];
      const tx = s('text', { x: X(m.x) + ab[0] * f, y: Y(m.y) + ab[1] * f, 'text-anchor': ab[2], class: 'ku-marke' });
      tx.textContent = T(m.t); svg.append(tx);
    }
  }
  // Legende oberhalb der Zeichenfläche
  for (const e of zeilen) {
    const yl = (12 + e.zeile * 20) * f;
    svg.append(s('line', { x1: e.x, y1: yl, x2: e.x + 26, y2: yl, class: e.klasse }));
    const tx = s('text', { x: e.x + 32, y: yl + 4 * f, class: 'ku-legende' }); tx.textContent = e.name; svg.append(tx);
  }
  fig.append(svg);
  if (sp.t) { const c = document.createElement('figcaption'); c.textContent = T(sp.t); fig.append(c); }
  svg.setAttribute('aria-label', sp.t ? T(sp.t) : 'Diagramm');
  return fig;
}
