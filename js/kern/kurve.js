// Zeichnet Verläufe und Kennlinien der Regelungstechnik als SVG.
// Drei Arten (Feld „art“):
//   regelkreis      – geschlossener Kreis aus Regler und Strecke, Führungssprung und wahlweise Störung
//   sprungantwort   – ein einzelnes Glied (Regler oder Strecke) am Einheitssprung
//   kennlinie      – statische Kennlinie aus Stützpunkten (Heizkurve, Hysterese, Ventil, 4–20 mA)
// Die Rechnung (berechneKurve) läuft ohne Browser und wird vom Prüfwerkzeug mitbenutzt.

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
  const puffer = new Array(Math.max(1, Math.round(tt / DT))).fill(0);
  let a = sp.x0 || 0, b = sp.x0 || 0, zeiger = 0;
  return u => {
    let ein = u;
    if (tt > 0) { const alt = puffer[zeiger]; puffer[zeiger] = u; zeiger = (zeiger + 1) % puffer.length; ein = alt; }
    if (typ === 'p') return ks * ein;
    if (typ === 'tt') return ks * ein;
    if (typ === 'i' || typ === 'itt') { a += (ks / t1) * ein * DT; return a; }
    if (typ === 'pt2') { a += ((ks * ein - a) / t1) * DT; b += ((a - b) / t2) * DT; return b; }
    a += ((ks * ein - a) / t1) * DT; // pt1, pt1tt
    return a;
  };
}

/** Regler; schritt(e, x, w) liefert die Stellgröße. */
function regler(rp = {}) {
  const typ = (rp.typ || 'P').toUpperCase();
  const kp = rp.kp ?? 1, tn = rp.tn ?? 10, tv = rp.tv ?? 0, min = rp.min ?? 0, max = rp.max ?? 100;
  const hyst = rp.hyst ?? 2, y0 = rp.y0 ?? 0;
  let integ = 0, eAlt = null, dGefiltert = 0, ein = false, stufe = 0;
  return (e, x, w) => {
    if (typ === 'ZWEIPUNKT') {
      if (x <= w - hyst / 2) ein = true; else if (x >= w + hyst / 2) ein = false;
      return ein ? max : min;
    }
    if (typ === 'DREIPUNKT') {
      const tot = rp.tot ?? 2;
      if (e > tot / 2 + hyst / 2) stufe = 1; else if (e < -(tot / 2 + hyst / 2)) stufe = -1;
      else if (Math.abs(e) < tot / 2) stufe = 0;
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
      if ((voll <= max || e < 0) && (voll >= min || e > 0)) integ = neu; // Begrenzung des I-Anteils
      y += integ;
    }
    return Math.min(max, Math.max(min, y));
  };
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
    return { t, reihen: [{ id: 'u', werte: reihen.u }, { id: 'v', werte: reihen.v }], kenn: {} };
  }
  // regelkreis
  const r = regler(sp.regler), st = strecke(sp.strecke);
  const w0 = sp.w0 ?? 0, w1 = sp.w ?? 60, tw = sp.tw ?? 0;
  const stoer = sp.stoer || null;
  let x = sp.strecke?.x0 || 0, max = -Infinity, ende = 0, tAus = 0;
  for (let i = 0; i <= n; i++) {
    const zeit = i * DT, w = zeit >= tw ? w1 : w0;
    const y = r(w - x, x, w);
    const z = stoer && zeit >= stoer.t ? stoer.wert : 0;
    x = st(y + z);
    if (i % schritt === 0) t.push(zeit);
    merke('w', i, w); merke('x', i, x); merke('y', i, y);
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
  const B = 640, H = sp.klein ? 250 : 300, L = 58, R = 16, O = 34, U = 44;
  const pb = B - L - R, ph = H - O - U;
  const svg = s('svg', { viewBox: `0 0 ${B} ${H}`, class: 'kurve-svg', role: 'img' });
  const fig = document.createElement('figure');
  fig.className = 'kurve' + (sp.klein ? ' kurve-klein' : '');
  let linien = [], xr, yr, xname, yname;

  if (sp.art === 'kennlinie') {
    const alle = [...(sp.punkte || []), ...(sp.punkte2 || [])];
    xr = schoen(sp.xmin ?? Math.min(...alle.map(p => p[0])), sp.xmax ?? Math.max(...alle.map(p => p[0])), 6);
    yr = schoen(sp.ymin ?? Math.min(...alle.map(p => p[1])), sp.ymax ?? Math.max(...alle.map(p => p[1])), 5);
    linien.push({ id: 'k1', klasse: 'ku-x', punkte: sp.punkte, name: sp.name1, pfeile: sp.pfeile });
    if (sp.punkte2) linien.push({ id: 'k2', klasse: 'ku-y', punkte: sp.punkte2, name: sp.name2, pfeile: sp.pfeile });
    xname = sp.xachse; yname = sp.yachse;
  } else {
    const d = berechneKurve(sp);
    const zeige = sp.zeige || (sp.art === 'regelkreis' ? ['w', 'x'] : ['u', 'v']);
    const gewaehlt = d.reihen.filter(r => zeige.includes(r.id));
    const werte = gewaehlt.flatMap(r => r.werte);
    xr = schoen(0, d.t[d.t.length - 1], 6);
    yr = schoen(sp.ymin ?? Math.min(0, ...werte), sp.ymax ?? Math.max(...werte) * 1.02, 5);
    linien = gewaehlt.map(r => ({ id: r.id, klasse: 'ku-' + r.id, punkte: d.t.map((zeit, i) => [zeit, r.werte[i]]), name: NAMEN[r.id] }));
    xname = sp.xachse || { de: 't in s', fr: 't en s' };
    yname = sp.yachse || (sp.art === 'regelkreis' ? '%' : '');
    if (sp.art === 'regelkreis' && sp.stoer) linien.stoer = sp.stoer;
  }
  const X = v => L + ((v - xr.a) / (xr.b - xr.a)) * pb;
  const Y = v => O + ph - ((v - yr.a) / (yr.b - yr.a)) * ph;

  // Raster und Achsen
  for (const v of xr.marken) {
    svg.append(s('line', { x1: X(v), y1: O, x2: X(v), y2: O + ph, class: 'ku-raster' }));
    if (!sp.ohneZahlen) { const tx = s('text', { x: X(v), y: O + ph + 17, 'text-anchor': 'middle', class: 'ku-zahl' }); tx.textContent = zahl(v, xr.schritt); svg.append(tx); }
  }
  for (const v of yr.marken) {
    svg.append(s('line', { x1: L, y1: Y(v), x2: L + pb, y2: Y(v), class: 'ku-raster' }));
    if (!sp.ohneZahlen) { const tx = s('text', { x: L - 8, y: Y(v) + 4, 'text-anchor': 'end', class: 'ku-zahl' }); tx.textContent = zahl(v, yr.schritt); svg.append(tx); }
  }
  svg.append(s('rect', { x: L, y: O, width: pb, height: ph, class: 'ku-rahmen' }));
  if (yr.a < 0 && yr.b > 0) svg.append(s('line', { x1: L, y1: Y(0), x2: L + pb, y2: Y(0), class: 'ku-null' }));
  const xt = s('text', { x: L + pb, y: H - 8, 'text-anchor': 'end', class: 'ku-achse' }); xt.textContent = xname ? T(xname) : ''; svg.append(xt);
  const yt = s('text', { x: 6, y: 16, class: 'ku-achse' }); yt.textContent = yname ? T(yname) : ''; svg.append(yt);

  // Störung als senkrechte Marke, Beschriftung unter der Achse (kollidiert mit keiner Kurve)
  if (linien.stoer) {
    const xs = X(linien.stoer.t);
    svg.append(s('line', { x1: xs, y1: O, x2: xs, y2: O + ph, class: 'ku-stoer' }));
    const tx = s('text', { x: xs, y: H - 8, 'text-anchor': 'middle', class: 'ku-achse ku-stoertext' });
    tx.textContent = 'z'; svg.append(tx);
  }
  // Kurven, auf die Zeichenfläche begrenzt
  const clip = 'kc' + Math.random().toString(36).slice(2, 8);
  svg.append(s('clipPath', { id: clip }, s('rect', { x: L, y: O - 1, width: pb, height: ph + 2 })));
  const g = s('g', { 'clip-path': `url(#${clip})` });
  for (const l of linien) {
    g.append(s('polyline', { points: l.punkte.map(p => `${X(p[0]).toFixed(1)},${Y(p[1]).toFixed(1)}`).join(' '), class: 'ku-linie ' + l.klasse }));
    if (l.pfeile) for (let i = 0; i + 1 < l.punkte.length; i++) {
      const [ax, ay] = l.punkte[i], [bx, by] = l.punkte[i + 1];
      const mx = (X(ax) + X(bx)) / 2, my = (Y(ay) + Y(by)) / 2, w = Math.atan2(Y(by) - Y(ay), X(bx) - X(ax)) * 180 / Math.PI;
      if (Math.hypot(X(bx) - X(ax), Y(by) - Y(ay)) > 40) g.append(s('path', { d: 'M-6 -4 L4 0 L-6 4 z', transform: `translate(${mx.toFixed(1)} ${my.toFixed(1)}) rotate(${w.toFixed(1)})`, class: 'ku-pfeil ' + l.klasse }));
    }
  }
  svg.append(g);
  for (const m of sp.marken || []) { // benannte Punkte, z. B. Schaltpunkte
    svg.append(s('circle', { cx: X(m.x), cy: Y(m.y), r: 4, class: 'ku-punkt' }));
  }
  // Legende oberhalb der Zeichenfläche
  let lx = L + 44;
  if (!sp.ohneLegende) for (const l of linien) {
    if (!l.name) continue;
    const name = T(l.name);
    svg.append(s('line', { x1: lx, y1: 12, x2: lx + 26, y2: 12, class: 'ku-linie ' + l.klasse }));
    const tx = s('text', { x: lx + 32, y: 16, class: 'ku-legende' }); tx.textContent = name; svg.append(tx);
    lx += 32 + name.length * 7.2 + 22;
  }
  fig.append(svg);
  if (sp.t) { const c = document.createElement('figcaption'); c.textContent = T(sp.t); fig.append(c); }
  svg.setAttribute('aria-label', sp.t ? T(sp.t) : 'Diagramm');
  return fig;
}
