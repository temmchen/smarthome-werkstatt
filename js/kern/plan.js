// Zeichnet einen Plan (Grundriss, Anlagenschema, Netz) als technische Zeichnung (SVG) mit Ablageplätzen darüber.
// Koordinaten sind Einheiten des Plans; die Plätze liegen als HTML über der Zeichnung und skalieren mit.
// Die Geometrie (Sinnbilder, Fließpfeile, Knoten, Beschriftung) ist reine Rechnung und läuft auch in node.

const NS = 'http://www.w3.org/2000/svg';
const PB = 160, PH = 56; // Größe eines Platzes
let lfd = 0;             // eindeutige Kennungen für Muster und Marker je Zeichnung

function s(tag, attrs = {}, ...kinder) {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) if (v != null) e.setAttribute(k, v);
  for (const k of kinder) e.append(k);
  return e;
}

const LINIEN = {
  bus: { de: 'Feldbus', fr: 'Bus de terrain' },
  lan: { de: 'Datenleitung Kupfer', fr: 'Câble de données cuivre' },
  lwl: { de: 'Glasfaser', fr: 'Fibre optique' },
  funk: { de: 'Funkstrecke', fr: 'Liaison radio' },
  rohr: { de: 'Rohr / Kanal mit Fließrichtung', fr: 'Tuyau / gaine avec sens d’écoulement' },
  strom: { de: 'Energie', fr: 'Énergie' },
  signal: { de: 'Wirkungslinie', fr: 'Ligne d’action' },
};

const RK_TEXT = {
  w: { de: 'w · Führungsgröße', fr: 'w · consigne' },
  e: { de: 'e · Regeldifferenz', fr: 'e · écart de réglage' },
  regler: { de: 'Regeleinrichtung', fr: 'Régulateur' },
  y: { de: 'y · Stellgröße', fr: 'y · grandeur réglante' },
  stellglied: { de: 'Stellglied', fr: 'Organe de réglage' },
  strecke: { de: 'Regelstrecke', fr: 'Système réglé' },
  z: { de: 'z · Störgröße', fr: 'z · perturbation' },
  x: { de: 'x · Regelgröße', fr: 'x · grandeur réglée' },
  messglied: { de: 'Messglied', fr: 'Organe de mesure' },
};

// ---- Geometrie-Helfer --------------------------------------------------------------------------

const trifft = (a, b) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;
const rechteck = (x, y, w, h, rand = 0) => ({ x0: x - rand, y0: y - rand, x1: x + w + rand, y1: y + h + rand });
const platzRechteck = (p, rand = 0) => rechteck(p.x - PB / 2, p.y - PH / 2, PB, PH, rand);
const geraetName = r => String(r.t == null ? '' : typeof r.t === 'string' ? r.t : r.t.de ?? '').toLowerCase();

/** Abschnitt [t0, t1] der Strecke a→b, der im Rechteck liegt (Liang-Barsky), oder null. */
function imRechteck([ax, ay], [bx, by], k) {
  let t0 = 0, t1 = 1;
  const dx = bx - ax, dy = by - ay;
  for (const [p, q] of [[-dx, ax - k.x0], [dx, k.x1 - ax], [-dy, ay - k.y0], [dy, k.y1 - ay]]) {
    if (p === 0) { if (q < 0) return null; continue; }
    const r = q / p;
    if (p < 0) { if (r > t1) return null; if (r > t0) t0 = r; } else { if (r < t0) return null; if (r < t1) t1 = r; }
  }
  return t1 > t0 ? [t0, t1] : null;
}

/** Freie Abschnitte einer Strecke außerhalb der Hindernisse, in Planeinheiten: [[s0, s1], …]. */
function freieAbschnitte(a, b, hindernisse) {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  let frei = [[0, len]];
  for (const k of hindernisse) {
    const t = imRechteck(a, b, k);
    if (!t) continue;
    const [u0, u1] = [t[0] * len, t[1] * len];
    frei = frei.flatMap(([f0, f1]) => (u1 <= f0 || u0 >= f1 ? [[f0, f1]] : [[f0, u0], [u1, f1]].filter(([x0, x1]) => x1 - x0 > 0.5)));
  }
  return { len, frei };
}

// ---- Sinnbilder für Geräte ---------------------------------------------------------------------
// Erkannt am deutschen Namen. Figuren (Behälter, Filter, Wärmeübertrager, Pumpe, Verdichter, Leuchte, Tor) füllen
// ihren Kasten und tragen den Namen außen; alle anderen sind Gerätekästen mit einem kleinen Sinnbild.

const SINNBILDER = [
  ['batterie', /batterie|akku|stromspeicher|heimspeicher/],
  ['wr', /wechselrichter|umrichter|frequenzumrichter/],
  ['wallbox', /wallbox|ladestation|ladepunkt|ladesäule|ladestelle/],
  ['pv', /\bpv\b|pv-|photovolt|solarmodul|solarfeld|modulfeld|solaranlage/],
  ['wp', /wärmepumpe|kältemaschine|kälteerzeuger|kaltwassersatz/],
  ['kessel', /kessel|therme|brenner|wärmeerzeuger|heizgerät/],
  ['wt', /wärmeübertrager|wärmetauscher|übertrager|plattentauscher/],
  ['rueckkuehler', /rückkühler|kühlturm|trockenkühler|verflüssiger/],
  ['rlt', /lüftungsgerät|\brlt\b|rlt-|klimagerät|zentralgerät|lüftungsanlage|\bkwl\b/],
  ['filter', /filter/],
  ['behaelter', /behälter|speicher|tank|puffer|schwall|zisterne/],
  ['pumpe', /pumpe/],
  ['kompressor', /kompressor|verdichter/],
  ['zaehler', /zähler|smarty|messstelle/],
  ['leuchte', /leuchte|\bmast\b|laterne|lampe|strahler/],
  ['rack', /switch|router|firewall|patchfeld|\bev\b|etagenverteiler|gebäudeverteiler|medienverteiler|netzwerkschrank|rack|\bont\b/],
  ['server', /server|rechner|\bpc\b|\bnvr\b|rekorder|recorder|gateway/],
  ['zentrale', /zentrale|steuerung|\bsps\b|controller|\bddc\b|logo/],
  ['schrank', /schaltschrank|verteiler|verteilung|\buv\b|\bhv\b|\bhak\b|hausanschluss/],
  ['maschine', /maschine|spritzgieß|presse|fräs|drehbank/],
  ['hebe', /hebebühne/],
  ['tor', /\btor\b|rolltor|sektionaltor|schranke/],
];
const FIGUREN = new Set(['behaelter', 'filter', 'wt', 'pumpe', 'kompressor', 'leuchte', 'tor']);
const ZEICHEN = { geraet: 7.6, name: 8.0, namev: 6.7, text: 7.9, linie: 7.6 }; // Zeichenbreite der Mono-Schrift je Art
const HOEHE = { geraet: 12.5, name: 12, namev: 10, text: 13, linie: 12.5 };
const RAND = { geraet: 3, name: 7, namev: 3, text: 3, linie: 3 };
const ZEILE = 14.5; // Zeilenabstand zweizeiliger Gerätenamen
const KREISE = new Set(['wt', 'pumpe', 'kompressor', 'leuchte']);

export function sinnbildArt(r) {
  const n = geraetName(r);
  for (const [k, re] of SINNBILDER) if (re.test(n)) return k;
  return 'kasten';
}

const textBreite = (text, art) => (Array.isArray(text) ? Math.max(...text.map(z => z.length)) : String(text).length) * ZEICHEN[art];

/** Name in zwei möglichst gleich lange Zeilen teilen (an Leerzeichen oder nach Bindestrich), sonst null. */
function zweiZeilen(text) {
  let best = null;
  for (let i = 1; i < text.length - 1; i++) {
    const c = text[i];
    if (c !== ' ' && text[i - 1] !== '-') continue;
    const a = text.slice(0, c === ' ' ? i : i).trimEnd(), b = text.slice(c === ' ' ? i + 1 : i).trimStart();
    if (!a || !b) continue;
    const m = Math.max(a.length, b.length);
    if (!best || m < best.m) best = { m, z: [a, b] };
  }
  return best && best.m < text.length ? best.z : null;
}

/** Lage der Geräte: Sinnbild, Platz des Symbols und der Name innen (falls er passt). Reine Rechnung. */
function geraete(plan, T) {
  const plaetze = (plan.plaetze || []).map(p => platzRechteck(p, 4));
  return (plan.raeume || []).filter(r => r.art === 'geraet').map(r => {
    const art = sinnbildArt(r);
    const text = r.t ? T(r.t) : '';
    const g = { r, k: r, art, figur: FIGUREN.has(art), text, zeilen: zweiZeilen(text), icon: null, innen: null, gross: false };
    if (KREISE.has(art)) {
      const d = Math.min(r.w, r.h, 84);
      g.k = { x: r.x + (r.w - d) / 2, y: r.y + (r.h - d) / 2, w: d, h: d };
    }
    if (g.figur) return g;
    if (r.w >= 260 && r.h >= 140) {
      g.gross = true;
      g.icon = freierOrt(r, 30, plaetze, [[1, 0], [1, 1], [0, 1], [0.5, 0], [0.5, 1]]);
      return g;
    }
    // Name innen: erst mit Sinnbild, dann zweizeilig mit Sinnbild, dann ohne Sinnbild
    const sMax = art !== 'kasten' && r.h >= 30 ? Math.min(r.h - 14, 30) : 0;
    const versuche = [], formen = text ? [[text], g.zeilen].filter(Boolean) : [];
    for (const mitSymbol of [true, false]) for (const zeilen of formen) {
      const tw = textBreite(zeilen, 'geraet') + 6, th = zeilen.length * ZEILE + 6;
      if (th > r.h - 4) continue;
      if (!mitSymbol) { if (tw + 8 <= r.w) versuche.push({ zeilen, s: 0 }); continue; }
      if (sMax) for (let sz = sMax; sz >= 18; sz -= 2) if (tw + sz + 14 <= r.w) { versuche.push({ zeilen, s: sz }); break; }
    }
    const v = versuche[0];
    if (v) {
      if (v.s) g.icon = { x: r.x + 6 + v.s / 2, y: r.y + r.h / 2, s: v.s };
      const links = v.s ? r.x + v.s + 10 : r.x;
      g.innen = { x: (links + r.x + r.w) / 2, y: r.y + r.h / 2 + 4.3 - (v.zeilen.length - 1) * ZEILE / 2, anker: 'middle', zeilen: v.zeilen, innen: true };
    } else if (sMax) {
      const gs = Math.min(r.w - 16, r.h - 16, 64);
      if (gs >= 16) g.icon = freierOrt(r, gs, plaetze, [[0.5, 0.5], [0.5, 0], [0.5, 1], [0, 0], [1, 1]]);
    }
    return g;
  });
}

/** Mitte eines s×s-Feldes im Kasten r an einer der Lagen (Anteile), das keinen Platz berührt. */
function freierOrt(r, s, plaetze, lagen) {
  for (const [fx, fy] of lagen) {
    const x = r.x + 8 + s / 2 + (r.w - 16 - s) * fx, y = r.y + 8 + s / 2 + (r.h - 16 - s) * fy;
    const k = rechteck(x - s / 2, y - s / 2, s, s, 2);
    if (!plaetze.some(p => trifft(k, p))) return { x, y, s };
  }
  return null;
}

/** Fließpfeile auf Rohren (in Laufrichtung der Punktfolge) und Funkmarken – je freiem Abschnitt einer. */
function marken(plan) {
  const hindernisse = [
    ...(plan.plaetze || []).map(p => platzRechteck(p, 6)),
    ...(plan.raeume || []).filter(r => r.art === 'geraet').map(r => rechteck(r.x, r.y, r.w, r.h, 6)),
    ...(plan.raeume || []).filter(r => r.art !== 'geraet').flatMap(r => [rechteck(r.x, r.y, r.w, 0, 10), rechteck(r.x, r.y + r.h, r.w, 0, 10), rechteck(r.x, r.y, 0, r.h, 10), rechteck(r.x + r.w, r.y, 0, r.h, 10)]),
  ];
  const aus = [];
  (plan.linien || []).forEach((l, li) => {
    if (l.art !== 'rohr' && l.art !== 'funk') return;
    let bester = null;
    for (let i = 0; i + 1 < l.p.length; i++) {
      const a = l.p[i], b = l.p[i + 1];
      const { len, frei } = freieAbschnitte(a, b, hindernisse);
      if (!len) continue;
      const ux = (b[0] - a[0]) / len, uy = (b[1] - a[1]) / len, winkel = Math.atan2(uy, ux) * 180 / Math.PI;
      for (const [f0, f1] of frei) {
        const m = (f0 + f1) / 2, punkt = { li, art: l.art, x: a[0] + ux * m, y: a[1] + uy * m, winkel, frei: f1 - f0 };
        if (l.art === 'rohr' && f1 - f0 >= 34) aus.push(punkt);
        if (l.art === 'funk' && (!bester || punkt.frei > bester.frei)) bester = punkt;
      }
    }
    if (bester && bester.frei >= 32) aus.push(bester);
  });
  return aus;
}

/** Abzweigpunkte: Endpunkt einer Linie auf dem Verlauf einer anderen Linie derselben Art. */
function knoten(plan) {
  const L = plan.linien || [], aus = [];
  L.forEach((l, li) => {
    for (const e of [l.p[0], l.p[l.p.length - 1]]) {
      const auf = L.some((m, mi) => mi !== li && m.art === l.art && m.p.some((q, i) => {
        if (i + 1 >= m.p.length) return false;
        const a = q, b = m.p[i + 1];
        const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
        if (!len) return false;
        const t = ((e[0] - a[0]) * (b[0] - a[0]) + (e[1] - a[1]) * (b[1] - a[1])) / (len * len);
        if (t <= 0.001 || t >= 0.999) return false;
        return Math.hypot(a[0] + (b[0] - a[0]) * t - e[0], a[1] + (b[1] - a[1]) * t - e[1]) < 1.5;
      }));
      if (auf && !aus.some(k => k.x === e[0] && k.y === e[1])) aus.push({ x: e[0], y: e[1], art: l.art });
    }
  });
  return aus;
}

// ---- Beschriftung ohne Kollisionen -------------------------------------------------------------
// Jede Beschriftung bekommt mehrere mögliche Lagen; gewählt wird die Lage, die keinen Platz, keine
// andere Beschriftung und möglichst keine Linie, Wand oder kein Sinnbild berührt. Reine Rechnung.

function kasten(x, y, anker, text, art, zeilen) {
  const p = RAND[art], w = textBreite(zeilen || text, art) + 2 * p, fs = HOEHE[art];
  const extra = zeilen ? (zeilen.length - 1) * ZEILE : 0;
  if (art === 'namev') return { x0: x - fs * 0.8 - 1, y0: y - w / 2, x1: x + fs * 0.25 + 1, y1: y + w / 2 }; // um 90° gedreht
  const x0 = anker === 'middle' ? x - w / 2 : anker === 'end' ? x - w + p : x - p;
  const py = art === 'name' ? 4 : 2;
  return { x0, y0: y - fs * 0.8 - py, x1: x0 + w, y1: y + fs * 0.25 + py + extra };
}

/** Liefert die Lagen aller Beschriftungen eines Plans: [{ art, klasse, x, y, anker, text, konflikt, kasten }]. */
export function planBeschriftung(plan, T) {
  const b = plan.b || 1000, h = plan.h || 600;
  const fest = (plan.plaetze || []).map(p => platzRechteck(p, 3));
  const striche = [];
  (plan.linien || []).forEach((l, li) => {
    for (let i = 0; i + 1 < l.p.length; i++) {
      const [ax, ay] = l.p[i], [bx, by] = l.p[i + 1];
      const d = l.art === 'rohr' ? 9 : 7;
      striche.push({ li, x0: Math.min(ax, bx) - d, y0: Math.min(ay, by) - d, x1: Math.max(ax, bx) + d, y1: Math.max(ay, by) + d, schraeg: ax !== bx && ay !== by, a: [ax, ay], b: [bx, by] });
    }
  });
  const kanten = [];
  for (const r of plan.raeume || []) {
    const d = r.art === 'geraet' || r.art === 'aussen' ? 3 : 4;
    kanten.push(rechteck(r.x, r.y, r.w, 0, d), rechteck(r.x, r.y + r.h, r.w, 0, d), rechteck(r.x, r.y, 0, r.h, d), rechteck(r.x + r.w, r.y, 0, r.h, d));
  }
  const G = geraete(plan, T);
  const symbole = G.filter(g => g.icon).map(g => rechteck(g.icon.x - g.icon.s / 2, g.icon.y - g.icon.s / 2, g.icon.s, g.icon.s, 3));
  const koerperK = G.map(g => ({ g, k: rechteck(g.k.x, g.k.y, g.k.w, g.k.h, -1) }));
  const M = marken(plan).map(m => rechteck(m.x - 7, m.y - 7, 14, 14));
  const K = knoten(plan).map(m => rechteck(m.x - 6, m.y - 6, 12, 12));
  const gesetzt = [], aus = [];
  const waehle = (lagen, text, art, klasse, { eigeneLinie = -1, eigenesGeraet = null } = {}) => {
    let best = null;
    lagen.forEach((l, i) => {
      const la = l.art || art;
      let k = kasten(l.x, l.y, l.anker, text, la, l.zeilen);
      // in die Zeichenfläche schieben
      const dx = k.x0 < 4 ? 4 - k.x0 : k.x1 > b - 4 ? b - 4 - k.x1 : 0;
      const dy = k.y0 < 3 ? 3 - k.y0 : k.y1 > h - 3 ? h - 3 - k.y1 : 0;
      const lage = { ...l, x: l.x + dx, y: l.y + dy };
      k = { x0: k.x0 + dx, x1: k.x1 + dx, y0: k.y0 + dy, y1: k.y1 + dy };
      let hart = 0, weich = 0;
      for (const f of fest) if (trifft(k, f)) hart++;
      for (const g of gesetzt) if (trifft(k, g)) hart++;
      if (!l.innen) for (const st of striche) {
        // eigene Linie: nur der Strich selbst, nicht der Abstandsrand
        const kk = st.li === eigeneLinie ? { x0: st.x0 + 4, y0: st.y0 + 4, x1: st.x1 - 4, y1: st.y1 - 4 } : st;
        if (st.schraeg) { if (!imRechteck(st.a, st.b, { x0: k.x0 - 4, y0: k.y0 - 4, x1: k.x1 + 4, y1: k.y1 + 4 })) continue; }
        else if (!trifft(k, kk)) continue;
        if (st.li === eigeneLinie && st.schraeg) continue;
        weich += 3;
      }
      if (!l.innen) for (const ka of kanten) if (trifft(k, ka)) weich += 2;
      for (const ko of koerperK) if (ko.g !== eigenesGeraet && trifft(k, ko.k)) weich += 3;
      if (!l.innen && eigenesGeraet && trifft(k, rechteck(eigenesGeraet.k.x, eigenesGeraet.k.y, eigenesGeraet.k.w, eigenesGeraet.k.h, 2))) weich += 3;
      for (const sy of symbole) if (trifft(k, sy)) weich += 4;
      for (const m of M) if (trifft(k, m)) weich += 3;
      for (const m of K) if (trifft(k, m)) weich += 2;
      const note = hart * 1000 + weich * 10 + i * 0.5 + (l.malus || 0);
      if (!best || note < best.note) best = { note, lage, k, hart, weich };
    });
    gesetzt.push(best.k);
    const senkrecht = best.lage.art === 'namev';
    aus.push({ art, klasse: klasse + (senkrecht ? ' pl-senkrecht' : ''), x: best.lage.x, y: best.lage.y, anker: best.lage.anker, text, zeilen: best.lage.zeilen || null, senkrecht, konflikt: best.hart > 0, weich: best.weich, kasten: best.k });
  };
  const raumLagen = r => [
    { x: r.x + 14, y: r.y + 30, anker: 'start' },
    { x: r.x + r.w - 14, y: r.y + 30, anker: 'end' },
    { x: r.x + r.w / 2, y: r.y + 30, anker: 'middle', malus: 1 },
    { x: r.x + 14, y: r.y + r.h - 15, anker: 'start', malus: 1 },
    { x: r.x + r.w - 14, y: r.y + r.h - 15, anker: 'end', malus: 1 },
    { x: r.x + r.w / 2, y: r.y + r.h - 15, anker: 'middle', malus: 2 },
    { x: r.x + 14, y: r.y + r.h / 2 + 5, anker: 'start', malus: 4 },
    { x: r.x + r.w - 14, y: r.y + r.h / 2 + 5, anker: 'end', malus: 4 },
    ...[0.25, 0.5, 0.75].flatMap(f => [0.3, 0.5, 0.7].map(q => ({ x: r.x + r.w * f, y: r.y + r.h * q + 5, anker: 'middle', malus: 6 }))),
    // senkrecht im schmalen Streifen an der Wand, wenn der Raum sonst voll ist
    ...(r.art === 'geraet' ? [] : [0.5, 0.3, 0.7].flatMap(f => [
      { x: r.x + 13.2, y: r.y + r.h * f, anker: 'middle', art: 'namev', malus: 7 },
      { x: r.x + r.w - 7.4, y: r.y + r.h * f, anker: 'middle', art: 'namev', malus: 7.2 }])),
    { x: r.x + 8, y: r.y - 10, anker: 'start', malus: 8 },
    { x: r.x + r.w - 8, y: r.y - 10, anker: 'end', malus: 8 },
    { x: r.x + 8, y: r.y + r.h + 20, anker: 'start', malus: 9 },
    { x: r.x + r.w - 8, y: r.y + r.h + 20, anker: 'end', malus: 9 },
  ];

  for (const r of plan.raeume || []) {
    if (!r.t || r.art === 'geraet') continue;
    const art = r.art || 'raum';
    waehle(raumLagen(r), T(r.t).toUpperCase(), 'name', art === 'aussen' ? 'pl-name pl-name-aussen' : 'pl-name pl-stempel');
  }
  for (const g of G) {
    if (!g.text) continue;
    const r = g.k, cx = r.x + r.w / 2, cy = r.y + r.h / 2;
    const aussen = (zeilen, m) => {
      const n = zeilen ? zeilen.length - 1 : 0, z = zeilen || undefined;
      return [
        { x: cx, y: r.y - 12 - n * ZEILE, anker: 'middle', zeilen: z, malus: m },
        { x: cx, y: r.y + r.h + 20, anker: 'middle', zeilen: z, malus: m + 0.5 },
        { x: r.x + r.w + 10, y: cy + 4.3 - n * ZEILE / 2, anker: 'start', zeilen: z, malus: m + 1 },
        { x: r.x - 10, y: cy + 4.3 - n * ZEILE / 2, anker: 'end', zeilen: z, malus: m + 1 },
        { x: r.x + 4, y: r.y - 12 - n * ZEILE, anker: 'start', zeilen: z, malus: m + 1.5 },
        { x: r.x + r.w - 4, y: r.y - 12 - n * ZEILE, anker: 'end', zeilen: z, malus: m + 1.5 },
        { x: r.x + 4, y: r.y + r.h + 20, anker: 'start', zeilen: z, malus: m + 2 },
        { x: r.x + r.w - 4, y: r.y + r.h + 20, anker: 'end', zeilen: z, malus: m + 2 },
        // schräg neben dem Sinnbild, wenn senkrecht eine Leitung ankommt
        { x: r.x - 4, y: r.y - 10 - n * ZEILE, anker: 'end', zeilen: z, malus: m + 3 },
        { x: r.x + r.w + 4, y: r.y - 10 - n * ZEILE, anker: 'start', zeilen: z, malus: m + 3 },
        { x: r.x - 4, y: r.y + r.h + 18, anker: 'end', zeilen: z, malus: m + 3.5 },
        { x: r.x + r.w + 4, y: r.y + r.h + 18, anker: 'start', zeilen: z, malus: m + 3.5 },
        { x: cx, y: r.y - 30 - n * ZEILE, anker: 'middle', zeilen: z, malus: m + 6 },
        { x: cx, y: r.y + r.h + 38, anker: 'middle', zeilen: z, malus: m + 6 },
      ];
    };
    const draussen = [...aussen(null, 0), ...(g.zeilen ? aussen(g.zeilen, 2.5) : [])];
    let lagen;
    if (g.gross) lagen = raumLagen(g.r).filter(l => !l.art).slice(0, 8).concat(draussen.map(l => ({ ...l, malus: (l.malus || 0) + 8 })));
    else if (g.innen) lagen = [g.innen, ...draussen];
    else lagen = draussen;
    waehle(lagen, g.text, 'geraet', 'pl-name pl-name-geraet', { eigenesGeraet: g });
  }
  for (const t of plan.texte || []) {
    const lagen = [];
    for (const dy of [0, -20, 20, -40, 40]) for (const dx of [0, -90, 90, -180, 180]) lagen.push({ x: t.x + dx, y: t.y + dy, anker: 'middle', malus: Math.abs(dx) / 30 + Math.abs(dy) / 10 });
    waehle(lagen, T(t.t), 'text', 'pl-text');
  }
  (plan.linien || []).forEach((l, li) => {
    if (!l.t) return;
    const text = T(l.t), lagen = [];
    const teile = [];
    for (let i = 0; i + 1 < l.p.length; i++) teile.push([l.p[i], l.p[i + 1], Math.hypot(l.p[i + 1][0] - l.p[i][0], l.p[i + 1][1] - l.p[i][1])]);
    teile.sort((a, c) => c[2] - a[2]);
    teile.forEach(([[ax, ay], [bx, by]], rang) => {
      const waag = Math.abs(bx - ax) >= Math.abs(by - ay);
      if (waag) for (const dy of [-10, 20]) lagen.push({ x: Math.min(ax, bx) - 6, y: ay + dy, anker: 'end', malus: rang * 2 + 3 }, { x: Math.max(ax, bx) + 6, y: ay + dy, anker: 'start', malus: rang * 2 + 3 });
      for (const f of [0.5, 0.25, 0.75, 0.1, 0.9, 0.35, 0.65, 0.18, 0.82, 0.04, 0.96]) {
        const x = ax + (bx - ax) * f, y = ay + (by - ay) * f, m = rang * 2 + Math.abs(f - 0.5) * 2;
        if (waag) lagen.push({ x, y: y - 11, anker: 'middle', malus: m }, { x, y: y + 21, anker: 'middle', malus: m + 0.3 });
        else lagen.push({ x: x + 11, y: y + 4, anker: 'start', malus: m }, { x: x - 11, y: y + 4, anker: 'end', malus: m + 0.3 });
        if (waag) for (const d of [28, 46, 64]) lagen.push({ x, y: y - d, anker: 'middle', malus: m + d / 5 }, { x, y: y + d + 10, anker: 'middle', malus: m + d / 5 });
        else for (const d of [90, 100]) lagen.push({ x: x + d, y: y + 4, anker: 'start', malus: m + 8 }, { x: x - d, y: y + 4, anker: 'end', malus: m + 8 });
      }
    });
    waehle(lagen, text, 'linie', 'pl-linientext pl-lt-' + l.art, { eigeneLinie: li });
  });
  return aus;
}

/** Plan der Vorlage „regelkreis“ im allgemeinen Format. */
export function regelkreisPlan() {
  const Y = 190, YM = 350;
  return {
    b: 1160, h: 430, regelkreis: true,
    plaetze: [
      { id: 'w', x: 82, y: 120 }, { id: 'e', x: 250, y: 120 }, { id: 'regler', x: 395, y: Y },
      { id: 'y', x: 562, y: 120 }, { id: 'stellglied', x: 665, y: Y }, { id: 'strecke', x: 905, y: Y },
      { id: 'z', x: 905, y: 50 }, { id: 'x', x: 1078, y: 120 }, { id: 'messglied', x: 665, y: YM },
    ].map(p => ({ ...p, t: RK_TEXT[p.id] })),
    linien: [
      { p: [[10, Y], [152, Y]], art: 'signal' },
      { p: [[188, Y], [315, Y]], art: 'signal' },
      { p: [[475, Y], [585, Y]], art: 'signal' },
      { p: [[745, Y], [825, Y]], art: 'signal' },
      { p: [[985, Y], [1150, Y]], art: 'signal' },
      { p: [[905, 78], [905, Y - 28]], art: 'signal' },
      { p: [[1090, Y], [1090, YM], [745, YM]], art: 'signal' },
      { p: [[585, YM], [170, YM], [170, Y + 18]], art: 'signal' },
    ],
    summe: { x: 170, y: Y },
  };
}

// ---- Zeichnen ----------------------------------------------------------------------------------

/** Kessel (Behälter mit gewölbten Böden) als Pfad, stehend oder liegend je nach Kasten. */
function kesselPfad(r) {
  if (r.h >= r.w * 0.8) {
    const k = Math.min(r.h * 0.14, r.w * 0.28), a = r.w / 2;
    return `M${r.x} ${r.y + k} A${a} ${k} 0 0 1 ${r.x + r.w} ${r.y + k} V${r.y + r.h - k} A${a} ${k} 0 0 1 ${r.x} ${r.y + r.h - k} Z`;
  }
  const k = Math.min(r.w * 0.14, r.h * 0.28), a = r.h / 2;
  return `M${r.x + k} ${r.y + r.h} A${k} ${a} 0 0 1 ${r.x + k} ${r.y} H${r.x + r.w - k} A${k} ${a} 0 0 1 ${r.x + r.w - k} ${r.y + r.h} Z`;
}

/** Fließrichtung eines Rohrs durch den Kasten (für Pumpe und Verdichter), Winkel in Grad. */
function richtungDurch(plan, r) {
  const k = rechteck(r.x, r.y, r.w, r.h, 4);
  for (const l of plan.linien || []) {
    if (l.art !== 'rohr') continue;
    for (let i = 0; i + 1 < l.p.length; i++) if (imRechteck(l.p[i], l.p[i + 1], k)) return Math.atan2(l.p[i + 1][1] - l.p[i][1], l.p[i + 1][0] - l.p[i][0]) * 180 / Math.PI;
  }
  return 0;
}

/** Sinnbild als Figur, das den Kasten füllt. */
function figur(g, plan, id) {
  const r = g.k, cx = r.x + r.w / 2, cy = r.y + r.h / 2, grp = s('g', { class: 'pl-figur pl-sb-' + g.art });
  if (g.art === 'behaelter' || g.art === 'filter') {
    const d = kesselPfad(r), clip = 'kl' + id + '-' + Math.round(r.x) + '-' + Math.round(r.y);
    grp.append(s('clipPath', { id: clip }, s('path', { d })), s('path', { d, class: 'pl-sb' }));
    const stehend = r.h >= r.w * 0.8;
    if (g.art === 'behaelter') {
      const yl = stehend ? r.y + r.h * 0.34 : r.y + r.h * 0.36;
      grp.append(s('rect', { x: r.x, y: yl, width: r.w, height: r.h, class: 'pl-fluessig', 'clip-path': `url(#${clip})` }),
        s('line', { x1: r.x, y1: yl, x2: r.x + r.w, y2: yl, class: 'pl-spiegel', 'clip-path': `url(#${clip})` }));
      const xs = r.x + r.w * 0.74;
      grp.append(s('path', { d: `M${xs - 6} ${yl - 11} H${xs + 6} L${xs} ${yl - 1.5} Z M${xs - 5} ${yl + 4} H${xs + 5} M${xs - 2.5} ${yl + 8} H${xs + 2.5}`, class: 'pl-sb-fein pl-sb-pegel' }));
    } else {
      const y0 = r.y + r.h * 0.46, y1 = r.y + r.h * 0.8;
      grp.append(s('rect', { x: r.x, y: y0, width: r.w, height: y1 - y0, fill: `url(#bett${id})`, class: 'pl-bett', 'clip-path': `url(#${clip})` }),
        s('path', { d: `M${r.x} ${y0} H${r.x + r.w} M${r.x} ${y1} H${r.x + r.w}`, class: 'pl-sb-fein', 'clip-path': `url(#${clip})` }),
        s('path', { d: `M${r.x} ${(y0 + y1) / 2} H${r.x + r.w}`, class: 'pl-sb-fein pl-sb-strich', 'clip-path': `url(#${clip})` }));
    }
    grp.append(s('path', { d, class: 'pl-sb pl-sb-kontur' }));
  } else if (g.art === 'wt') {
    const rr = Math.min(r.w, r.h) / 2 - 1, z = rr * 0.62;
    grp.append(s('circle', { cx, cy, r: rr, class: 'pl-sb' }),
      s('path', { d: `M${cx - rr} ${cy} H${cx - z} L${cx - z * 0.6} ${cy - z * 0.55} L${cx - z * 0.2} ${cy + z * 0.55} L${cx + z * 0.2} ${cy - z * 0.55} L${cx + z * 0.6} ${cy + z * 0.55} L${cx + z} ${cy} H${cx + rr}`, class: 'pl-sb-fein pl-sb-zack' }));
  } else if (g.art === 'pumpe' || g.art === 'kompressor') {
    const rr = Math.min(r.w, r.h) / 2 - 1, wi = richtungDurch(plan, r);
    const innen = g.art === 'pumpe'
      ? `M${-rr * 0.5} ${-rr * 0.87} L${rr} 0 L${-rr * 0.5} ${rr * 0.87}`
      : `M${-rr * 0.7} ${-rr * 0.71} L${rr * 0.92} ${-rr * 0.36} M${-rr * 0.7} ${rr * 0.71} L${rr * 0.92} ${rr * 0.36}`;
    grp.append(s('circle', { cx, cy, r: rr, class: 'pl-sb' }), s('path', { d: innen, class: 'pl-sb-fein', transform: `translate(${cx} ${cy}) rotate(${wi})` }));
  } else if (g.art === 'leuchte') {
    const rr = Math.min(r.w, r.h) / 2 - 1, q = rr * 0.7071;
    grp.append(s('circle', { cx, cy, r: rr, class: 'pl-sb' }), s('path', { d: `M${cx - q} ${cy - q} L${cx + q} ${cy + q} M${cx + q} ${cy - q} L${cx - q} ${cy + q}`, class: 'pl-sb-fein' }));
  } else if (g.art === 'tor') {
    const quer = r.w >= r.h;
    grp.append(s('rect', { x: r.x, y: r.y, width: r.w, height: r.h, class: 'pl-oeffnung' }),
      s('path', { d: quer ? `M${r.x} ${r.y} V${r.y + r.h} M${r.x + r.w} ${r.y} V${r.y + r.h}` : `M${r.x} ${r.y} H${r.x + r.w} M${r.x} ${r.y + r.h} H${r.x + r.w}`, class: 'pl-sb' }),
      s('path', { d: quer ? `M${r.x} ${cy} H${r.x + r.w}` : `M${cx} ${r.y} V${r.y + r.h}`, class: 'pl-sb-fein pl-sb-strich' }));
  }
  return grp;
}

/** Kleines Sinnbild im Feld 40 × 40, skaliert auf s und mittig an (x, y). */
function symbol(art, { x, y, s: gr }) {
  const P = (d, kl = 'pl-ic') => s('path', { d, class: kl, 'vector-effect': 'non-scaling-stroke' });
  const R = (x0, y0, w, h, kl = 'pl-ic') => s('rect', { x: x0, y: y0, width: w, height: h, class: kl, 'vector-effect': 'non-scaling-stroke' });
  const C = (cx, cy, r, kl = 'pl-ic') => s('circle', { cx, cy, r, class: kl, 'vector-effect': 'non-scaling-stroke' });
  const g = s('g', { class: 'pl-symbol', transform: `translate(${x - gr / 2} ${y - gr / 2}) scale(${gr / 40})` });
  const teile = {
    rack: () => [R(5, 3, 30, 34), ...[11, 20, 29].flatMap(yy => [R(8, yy - 3, 24, 6), ...[0, 1, 2, 3].map(i => R(10.5 + i * 5.2, yy - 1.4, 3, 2.8, 'pl-ic-voll'))])],
    server: () => [R(6, 3, 28, 34), P('M6 14 H34 M6 25 H34'), ...[8.5, 19.5, 30.5].flatMap(yy => [P(`M10 ${yy} H22`), C(29, yy, 1.8, 'pl-ic-voll')])],
    zentrale: () => [R(4, 5, 32, 30), R(9, 10, 22, 9), C(12, 27, 2.2, 'pl-ic-voll pl-ic-aktor'), C(20, 27, 2.2), C(28, 27, 2.2)],
    schrank: () => [R(6, 3, 28, 34), P('M23 8 L15 21 H21 L18 32 L27 17 H21 L24 8 Z', 'pl-ic-voll')],
    zaehler: () => [R(4, 4, 32, 32), P('M4 14 H36'), R(9, 20, 22, 8), P('M14.5 20 V28 M20 20 V28 M25.5 20 V28')],
    wallbox: () => [R(9, 3, 22, 29), C(20, 15, 6), C(17.8, 15, 1.2, 'pl-ic-voll'), C(22.2, 15, 1.2, 'pl-ic-voll'), P('M20 32 C20 38 29 38 31 33')],
    wr: () => [R(4, 4, 32, 32), P('M4 36 L36 4 M9 11 H18 M9 15.5 H18 M22 28 q2.5 -4.5 5 0 t5 0')],
    batterie: () => [P('M4 20 H12 M12 9 V31 M28 20 H36'), P('M18 14 V26 M24 9 V31', 'pl-ic'), P('M18 14 V26', 'pl-ic-dick'), P('M28 14 V26', 'pl-ic-dick'), P('M8 9 H12 M10 7 V11')],
    pv: () => [P('M3 34 L9 8 H37 L31 34 Z'), P('M5 25.3 H33 M7 16.6 H35 M17.6 8 L11.6 34 M27.3 8 L21.3 34')],
    wp: () => [R(3, 5, 34, 30), C(20, 20, 6), P('M15.8 15.8 L25.5 18 M15.8 24.2 L25.5 22 M8 9 L11 13 L8 17 L11 21 L8 25 L11 29 L8 31 M32 9 L29 13 L32 17 L29 21 L32 25 L29 29 L32 31')],
    kessel: () => [R(8, 3, 24, 34), P('M20 31 C13 31 13 23 17 18 C17 22 19 23 20 22 C19 17 22 13 24 10 C24 16 28 19 27 25 C27 29 24 31 20 31 Z')],
    rlt: () => [R(2, 8, 36, 24), P('M6 10 L9.5 14 L6 18 L9.5 22 L6 26 L9.5 30 M14 12 V28 H22 V12 Z M14 28 L22 12'), C(30, 20, 6.2), P('M26.5 15.5 V24.5 L35 20 Z')],
    rueckkuehler: () => [R(3, 3, 34, 34), C(12.5, 13, 6.5), C(27.5, 13, 6.5), P('M8 8.5 L17 17.5 M17 8.5 L8 17.5 M23 8.5 L32 17.5 M32 8.5 L23 17.5'), P('M6 25 L10 32 L14 25 L18 32 L22 25 L26 32 L30 25 L34 32')],
    maschine: () => [R(3, 6, 34, 24), P('M3 34 H37', 'pl-ic-dick'), C(14, 18, 6.5), P('M11 21 V15 L14 18.5 L17 15 V21'), P('M24 12 H33 V24 H24 Z M24 18 H33')],
    hebe: () => [R(3, 3, 7, 7, 'pl-ic-voll'), R(30, 3, 7, 7, 'pl-ic-voll'), R(3, 30, 7, 7, 'pl-ic-voll'), R(30, 30, 7, 7, 'pl-ic-voll'), P('M6.5 10 V30 M33.5 10 V30 M10 14 H30 M10 26 H30')],
  };
  for (const t of (teile[art] || (() => []))()) g.append(t);
  return g;
}

/**
 * Baut den Plan. T übersetzt Texte, platzInhalt(platz) liefert das Element im Platz (Karte) oder null.
 * Rückgabe: { rahmen, legende }.
 */
export function zeichnePlan(planRoh, T, platzInhalt) {
  const plan = planRoh.vorlage === 'regelkreis' ? regelkreisPlan() : planRoh;
  const b = plan.b || 1000, h = plan.h || 600, id = ++lfd;
  const svg = s('svg', { viewBox: `0 0 ${b} ${h}`, class: 'plan-svg', 'aria-hidden': 'true' });
  svg.append(s('defs', {},
    s('marker', { id: 'pfeil' + id, viewBox: '0 0 12 10', refX: 11, refY: 5, markerWidth: 12, markerHeight: 10, markerUnits: 'userSpaceOnUse', orient: 'auto' },
      s('path', { d: 'M0 0.5 L12 5 L0 9.5 z', class: 'pl-pfeil' })),
    s('pattern', { id: 'schraffur' + id, width: 10, height: 10, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(45)' },
      s('line', { x1: 0, y1: 0, x2: 0, y2: 10, class: 'pl-schraffur' })),
    s('pattern', { id: 'wasser' + id, width: 14, height: 14, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(-45)' },
      s('line', { x1: 0, y1: 0, x2: 0, y2: 14, class: 'pl-wasserschraffur' })),
    s('pattern', { id: 'bett' + id, width: 7, height: 7, patternUnits: 'userSpaceOnUse' },
      s('path', { d: 'M0 7 L7 0 M0 0 L7 7', class: 'pl-bettschraffur' })),
  ));

  const R = plan.raeume || [];
  const flaechen = s('g', { class: 'pl-flaechen' }), waende = s('g', { class: 'pl-waende' });
  for (const r of R) {
    const art = r.art || 'raum';
    if (art === 'aussen') flaechen.append(s('rect', { x: r.x, y: r.y, width: r.w, height: r.h, class: 'pl-aussen' }));
    if (art === 'raum' || art === 'technik') {
      flaechen.append(s('rect', { x: r.x, y: r.y, width: r.w, height: r.h, class: 'pl-boden pl-boden-' + art }));
      if (art === 'technik') flaechen.append(s('rect', { x: r.x, y: r.y, width: r.w, height: r.h, fill: `url(#schraffur${id})`, class: 'pl-fuell' }));
      waende.append(s('rect', { x: r.x, y: r.y, width: r.w, height: r.h, class: 'pl-wand' }));
    }
    if (art === 'wasser') {
      const yl = r.y + Math.min(18, r.h * 0.15);
      flaechen.append(s('rect', { x: r.x, y: r.y, width: r.w, height: r.h, class: 'pl-becken' }),
        s('rect', { x: r.x, y: yl, width: r.w, height: r.y + r.h - yl, class: 'pl-wasser-f' }),
        s('rect', { x: r.x, y: yl, width: r.w, height: r.y + r.h - yl, fill: `url(#wasser${id})`, class: 'pl-fuell' }),
        s('line', { x1: r.x, y1: yl, x2: r.x + r.w, y2: yl, class: 'pl-spiegel' }));
      const xs = r.x + r.w - 34;
      flaechen.append(s('path', { d: `M${xs - 7} ${yl - 12} H${xs + 7} L${xs} ${yl - 1.5} Z M${xs - 6} ${yl + 5} H${xs + 6} M${xs - 3} ${yl + 9} H${xs + 3}`, class: 'pl-sb-fein pl-sb-pegel' }));
      waende.append(s('rect', { x: r.x, y: r.y, width: r.w, height: r.h, class: 'pl-beckenrand' }));
    }
  }
  svg.append(flaechen, waende);

  // Leitungen, dazu kurze Anschlussstücke bis zur Mitte eines Geräts, an dem eine Leitung endet
  const G = geraete(plan, T);
  const arten = new Set();
  const leitungen = s('g', { class: 'pl-leitungen' });
  for (const l of plan.linien || []) {
    arten.add(l.art);
    leitungen.append(s('polyline', {
      points: l.p.map(q => q.join(',')).join(' '), class: 'pl-linie pl-l-' + l.art,
      'marker-end': l.art === 'signal' ? `url(#pfeil${id})` : null,
    }));
    if (l.art === 'signal') continue;
    for (const [e, n] of [[l.p[0], l.p[1]], [l.p[l.p.length - 1], l.p[l.p.length - 2]]]) {
      const g = G.find(q => trifft(rechteck(e[0], e[1], 0, 0), rechteck(q.r.x, q.r.y, q.r.w, q.r.h, 3)));
      if (!g || !n) continue;
      const len = Math.hypot(e[0] - n[0], e[1] - n[1]) || 1, ux = (e[0] - n[0]) / len, uy = (e[1] - n[1]) / len;
      const tiefe = Math.abs(ux) > Math.abs(uy) ? Math.abs(g.r.x + g.r.w / 2 - e[0]) : Math.abs(g.r.y + g.r.h / 2 - e[1]);
      leitungen.append(s('line', { x1: e[0], y1: e[1], x2: e[0] + ux * tiefe, y2: e[1] + uy * tiefe, class: 'pl-linie pl-l-' + l.art + ' pl-stich' }));
    }
  }
  svg.append(leitungen);
  for (const m of marken(plan)) {
    if (m.art === 'rohr') svg.append(s('path', { d: 'M-8 -6 L8 0 L-8 6 Z', class: 'pl-fliesspfeil', transform: `translate(${m.x} ${m.y}) rotate(${m.winkel})` }));
    else svg.append(s('g', { transform: `translate(${m.x} ${m.y}) rotate(${m.winkel})` },
      s('rect', { x: -13, y: -9, width: 26, height: 18, class: 'pl-funkgrund' }),
      s('path', { d: 'M-13 0 H-6 L-2 -7 L2 7 L6 0 H13', class: 'pl-funkzeichen' })));
  }
  for (const k of knoten(plan)) svg.append(s('circle', { cx: k.x, cy: k.y, r: k.art === 'rohr' ? 5 : 4, class: 'pl-knoten pl-kn-' + k.art }));

  // Geräte
  for (const g of G) {
    const r = g.r;
    if (g.figur) { svg.append(figur(g, plan, id)); continue; }
    const grp = s('g', { class: 'pl-geraet pl-sb-' + g.art });
    grp.append(s('rect', { x: r.x, y: r.y, width: r.w, height: r.h, rx: 3, class: 'pl-geraet-kasten' }));
    if (g.gross) grp.append(s('rect', { x: r.x + 5, y: r.y + 5, width: r.w - 10, height: r.h - 10, rx: 1.5, class: 'pl-geraet-tuer' }));
    if (g.icon) grp.append(symbol(g.art, g.icon));
    svg.append(grp);
  }

  if (plan.summe) {
    const { x, y } = plan.summe, q = 18 * 0.7071;
    svg.append(s('circle', { cx: x, cy: y, r: 18, class: 'pl-summe' }),
      s('path', { d: `M${x - q} ${y - q} L${x + q} ${y + q} M${x + q} ${y - q} L${x - q} ${y + q}`, class: 'pl-summe-kreuz' }));
    const plus = s('text', { x: x - 30, y: y - 9, class: 'pl-zeichen', 'text-anchor': 'middle' }); plus.textContent = '+';
    const minus = s('text', { x: x - 13, y: y + 38, class: 'pl-zeichen', 'text-anchor': 'middle' }); minus.textContent = '−';
    svg.append(plus, minus);
  }
  for (const t of planBeschriftung(plan, T)) {
    if (t.klasse.includes('pl-stempel') && !t.senkrecht) {
      const k = t.kasten;
      svg.append(s('rect', { x: k.x0, y: k.y0, width: k.x1 - k.x0, height: k.y1 - k.y0, class: 'pl-stempelfeld' }));
    }
    const tx = s('text', { x: t.x, y: t.y, 'text-anchor': t.anker, class: t.klasse + ' pl-halo', transform: t.senkrecht ? `rotate(-90 ${t.x} ${t.y})` : null });
    if (t.zeilen) t.zeilen.forEach((z, i) => tx.append(s('tspan', { x: t.x, dy: i ? ZEILE : null }, z)));
    else tx.textContent = t.text;
    svg.append(tx);
  }

  const flaeche = document.createElement('div');
  flaeche.className = 'plan' + (plan.regelkreis ? ' plan-regelkreis' : '');
  flaeche.style.aspectRatio = `${b} / ${h}`;
  flaeche.style.setProperty('--plan-b', b);
  flaeche.append(svg);
  for (const p of plan.plaetze || []) {
    const d = document.createElement('div');
    d.className = 'platz';
    d.dataset.ziel = p.id;
    d.tabIndex = 0;
    d.setAttribute('role', 'button');
    d.style.left = ((p.x - PB / 2) / b) * 100 + '%';
    d.style.top = ((p.y - PH / 2) / h) * 100 + '%';
    d.style.width = (PB / b) * 100 + '%';
    d.style.height = (PH / h) * 100 + '%';
    const inhalt = platzInhalt(p);
    if (inhalt) d.append(inhalt);
    else {
      const ort = document.createElement('span');
      ort.className = 'platz-ort';
      ort.textContent = p.t ? T(p.t) : '';
      d.append(ort);
    }
    d.setAttribute('aria-label', (p.t ? T(p.t) : p.id));
    flaeche.append(d);
  }
  const rahmen = document.createElement('div');
  rahmen.className = 'plan-rahmen';
  rahmen.append(flaeche);

  let legende = null;
  arten.delete('signal');
  if (arten.size) {
    legende = document.createElement('div');
    legende.className = 'plan-legende';
    for (const a of ['rohr', 'strom', 'bus', 'lan', 'lwl', 'funk'].filter(x => arten.has(x))) {
      const e = document.createElement('span');
      e.className = 'leg';
      const strich = s('svg', { viewBox: '0 0 44 12', class: 'leg-strich' }, s('line', { x1: 1, y1: 6, x2: 43, y2: 6, class: 'pl-linie pl-l-' + a }));
      if (a === 'rohr') strich.append(s('path', { d: 'M-6 -4.5 L6 0 L-6 4.5 Z', class: 'pl-fliesspfeil', transform: 'translate(22 6)' }));
      if (a === 'funk') strich.append(s('rect', { x: 14, y: 0, width: 16, height: 12, class: 'pl-funkgrund' }), s('path', { d: 'M14 6 H17 L20 1 L24 11 L27 6 H30', class: 'pl-funkzeichen' }));
      e.append(strich, T(LINIEN[a]));
      legende.append(e);
    }
  }
  return { rahmen, legende };
}
