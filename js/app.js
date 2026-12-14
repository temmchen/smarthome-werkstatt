// Werkstatt Smarthome Smartbuilding – Oberfläche.
import { FELDER, auswertung, frageRichtig, legeModell, mische, pruefeFragen, pruefeLage, prozent, punkteVon } from './kern/wertung.js';
import { ziehbar } from './kern/ziehen.js';
import { zeichnePlan } from './kern/plan.js';
import { zeichneKurve } from './kern/kurve.js';
import { zeichneDemo } from './demo.js';

const WELTNAME = { home: 'Home', building: 'Building', regelung: { de: 'Regelungstechnik', fr: 'Régulation' } };
const WELTOBER = { home: 'wohnen', building: 'zweckbau', regelung: 'regeln' };
const BILD_REGELUNG = { art: 'regelkreis', regler: { typ: 'PI', kp: 2.6, tn: 14 }, strecke: { typ: 'pt2', ks: 1, t1: 14, t2: 5, tt: 2 }, w: 60, stoer: { t: 95, wert: -20 }, dauer: 170, zeige: ['w', 'x', 'y'], ohneZahlen: true, ohneLegende: true, klein: true };
import { UI, FELDNAME } from './texte.js';

const VERSION = '1.0.0';
const ABLAGE = 'smarthome-werkstatt.v1';
const $ = (sel, w = document) => w.querySelector(sel);

// ---------------------------------------------------------------- kleine Helfer

/** Element bauen: h('div', { class: 'x', onclick: f }, kind, 'Text'). */
function h(tag, attrs, ...kinder) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'class') e.className = v;
    else if (k === 'data') for (const [d, w] of Object.entries(v)) e.dataset[d] = w;
    else e.setAttribute(k, v === true ? '' : v);
  }
  for (const k of kinder.flat()) if (k != null && k !== false) e.append(k);
  return e;
}
const THEMEN = ['auto', 'light', 'dark'];
let THEMA = 'auto';
function setzeThema(t) {
  THEMA = THEMEN.includes(t) ? t : 'auto';
  if (THEMA === 'auto') document.documentElement.removeAttribute('data-theme');
  else document.documentElement.setAttribute('data-theme', THEMA);
}
const THEMA_BILD = {
  auto: '<circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 4a8 8 0 0 1 0 16z" fill="currentColor"/>',
  light: '<circle cx="12" cy="12" r="4.2" fill="currentColor"/><g stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 2.5v2.6M12 18.9v2.6M2.5 12h2.6M18.9 12h2.6M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M5.3 18.7l1.8-1.8M16.9 7.1l1.8-1.8"/></g>',
  dark: '<path d="M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5z" fill="currentColor"/>',
};
function themaKnopf() {
  const name = U('thema_' + THEMA);
  const b = h('button', { type: 'button', class: 'thema-knopf', title: U('themaTitel') + ': ' + name, 'aria-label': U('themaTitel') + ': ' + name,
    onclick: () => { const t = THEMEN[(THEMEN.indexOf(THEMA) + 1) % 3]; setzeThema(t); speicher(ABLAGE + '.thema', t); zeige(); } });
  b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true">' + THEMA_BILD[THEMA] + '</svg><span>' + name + '</span>';
  return b;
}
function speicher(schluessel, wert) {
  try {
    if (wert === undefined) return JSON.parse(localStorage.getItem(schluessel));
    localStorage.setItem(schluessel, JSON.stringify(wert));
  } catch { /* ohne Speicher läuft die Werkstatt weiter, nur ohne Merken */ }
  return null;
}

// ---------------------------------------------------------------- Zustand

const Z = {
  sp: 'de',
  daten: { szenarien: [], theorie: [] },
  erg: { st: {}, th: {} },
  zugang: { frei: true, name: '', art: 'offen' },
  arbeit: new Map(), // Stand der gerade bearbeiteten Stationen (bleibt beim Wechsel erhalten)
  station: {},       // gewählte Station je Szenario
  lauf: null,        // laufende Theorie-Runde
  wissen: [],
  master: null,
  hilfe: null,
};
const T = t => (t == null ? '' : typeof t === 'string' ? t : t[Z.sp] || t.de || '');
const U = (k, ...a) => { const t = UI[k]; const v = t ? T(t) : k; return a.length ? v.replace(/\{(\d)\}/g, (_, i) => a[i]) : v; };
// Master (Lösungen, Umfang) gibt es nur ohne Zugangstor: Stick-Fassung und lokale Vorschau.
// Auf der veröffentlichten Seite sieht niemand den Master; die Lehrkraft bekommt dort nur „Einladen“.
const lehrkraft = () => Z.zugang.art === 'offen';
const darfEinladen = () => Z.zugang.art === 'lehrer';
const ctx = () => ({ sp: Z.sp, T, daten: Z.daten, zugang: Z.zugang });

function ladeErgebnis() {
  const e = speicher(ABLAGE);
  if (e && typeof e === 'object') Z.erg = { st: e.st || {}, th: e.th || {} };
  setzeThema(speicher(ABLAGE + '.thema'));
  const sp = speicher(ABLAGE + '.sp');
  if (sp === 'de' || sp === 'fr') Z.sp = sp;
  else if ((navigator.language || '').toLowerCase().startsWith('fr')) Z.sp = 'fr';
}
const sichere = () => speicher(ABLAGE, Z.erg);

// ---------------------------------------------------------------- Bausteine

function ring(p, gross) {
  const r = 16, u = 2 * Math.PI * r;
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 40 40');
  svg.setAttribute('class', 'ring' + (gross ? ' ring-gross' : ''));
  svg.innerHTML = `<circle cx="20" cy="20" r="${r}" class="ring-bahn"/><circle cx="20" cy="20" r="${r}" class="ring-wert ${stufe(p)}" stroke-dasharray="${((p || 0) / 100) * u} ${u}" transform="rotate(-90 20 20)"/><text x="20" y="24" text-anchor="middle" class="ring-zahl">${p == null ? '–' : p}</text>`;
  return svg;
}
const stufe = p => (p == null ? 'neutral' : p >= 80 ? 'gut' : p >= 50 ? 'mittel' : 'schwach');
function balken(r, g, offen) {
  const ges = g + (offen || 0);
  const b = h('div', { class: 'balken', role: 'img', 'aria-label': g ? `${prozent(r, g)} %` : U('offen') });
  if (ges) {
    b.append(h('span', { class: 'balken-r', style: `width:${(100 * r) / ges}%` }), h('span', { class: 'balken-f', style: `width:${(100 * (g - r)) / ges}%` }));
  }
  return b;
}
const pille = (text, art) => h('span', { class: 'pille ' + (art || '') }, text);
const feldPille = f => h('span', { class: 'pille feld feld-' + f }, T(FELDNAME[f]));
const knopf = (text, onclick, art, extra) => h('button', { type: 'button', class: 'knopf ' + (art || ''), onclick, ...(extra || {}) }, text);

// ---------------------------------------------------------------- Rahmen

function zeichneKopf() {
  const a = auswertung(Z.daten, Z.erg);
  const p = prozent(a.gesamt.r, a.gesamt.g);
  const hier = location.hash.replace('#', '') || 'start';
  const eintrag = (ziel, text) => h('a', { href: '#' + ziel, class: 'nav-eintrag' + (hier === ziel || navWelt(hier) === ziel ? ' aktiv' : '') }, text);
  const kopf = $('#kopf');
  kopf.replaceChildren(
    h('a', { href: '#start', class: 'marke', 'aria-label': U('start') },
      h('span', { class: 'marke-zeichen', 'aria-hidden': 'true' }),
      h('span', { class: 'marke-text' }, h('strong', {}, 'Smarthome Smartbuilding'), h('span', {}, U('werkstatt')))),
    h('nav', { class: 'nav', 'aria-label': U('bereiche') },
      eintrag('start', U('start')), eintrag('home', 'Home'), eintrag('building', 'Building'), eintrag('regelung', T(WELTNAME.regelung)),
      eintrag('theorie', U('theorie')), eintrag('wissen', U('wissen')), eintrag('ergebnis', U('ergebnis')), eintrag('hilfe', U('hilfe')),
      lehrkraft() ? eintrag('master', 'Master') : null,
      darfEinladen() ? eintrag('einladen', U('einladen')) : null),
    h('div', { class: 'kopf-rechts' },
      h('a', { href: '#ergebnis', class: 'kopf-stand', title: U('ergebnis') }, ring(p), h('span', {}, p == null ? U('nochNichts') : U('richtigKurz', a.gesamt.r, a.gesamt.g))),
      themaKnopf(),
      h('div', { class: 'sprache', role: 'group', 'aria-label': 'Sprache / Langue' },
        ...['de', 'fr'].map(s => h('button', { type: 'button', class: Z.sp === s ? 'an' : '', 'aria-pressed': String(Z.sp === s), onclick: () => { Z.sp = s; speicher(ABLAGE + '.sp', s); document.documentElement.lang = s; zeige(); } }, s.toUpperCase())))),
  );
}
function navWelt(hash) {
  if (hash.startsWith('s-')) return Z.daten.szenarien.find(s => s.id === hash.slice(2))?.welt;
  if (hash.startsWith('t-')) return 'theorie';
  if (hash.startsWith('w-')) return 'wissen';
  return null;
}

function zeige() {
  const hash = location.hash.replace('#', '') || 'start';
  const inhalt = $('#inhalt');
  inhalt.replaceChildren();
  inhalt.className = 'inhalt';
  zeichneKopf();
  const sz = hash.startsWith('s-') && Z.daten.szenarien.find(s => s.id === hash.slice(2));
  const th = hash.startsWith('t-') && Z.daten.theorie.find(t => t.id === hash.slice(2));
  const wi = hash.startsWith('w-') && Z.wissen.find(w => w.id === hash.slice(2));
  if (sz) seiteSzenario(inhalt, sz);
  else if (th) seiteThema(inhalt, th);
  else if (wi) seiteWissenEins(inhalt, wi);
  else if (hash === 'home' || hash === 'building' || hash === 'regelung') seiteWelt(inhalt, hash);
  else if (hash === 'theorie') seiteTheorie(inhalt);
  else if (hash === 'wissen') seiteWissen(inhalt);
  else if (hash === 'ergebnis') seiteErgebnis(inhalt);
  else if (hash === 'hilfe') seiteHilfe(inhalt);
  else if (hash === 'master' && lehrkraft()) seiteMaster(inhalt);
  else if (hash === 'einladen' && darfEinladen()) seiteMaster(inhalt, true);
  else seiteStart(inhalt);
}
function geheZu(hash) {
  if (location.hash === '#' + hash) zeige(); else location.hash = hash;
  scrollTo(0, 0);
}

// ---------------------------------------------------------------- Start

// ---------------------------------------------------------------- Illustrationen
// Isometrische Strichzeichnungen (Tiefgarage als Schnitt). Farben nur über CSS-Klassen kb-*, Strichstärken
// bleiben beim Skalieren gleich (vector-effect). Kein Text in den Bildern.

const IK = Math.cos(Math.PI / 6);

/** Zeichenbrett in isometrischer Projektion; viewBox ergibt sich aus den gezeichneten Punkten. */
function iso() {
  const teile = [], X = [], Y = [];
  const proj = (x, y, z) => { const p = [(x - y) * IK, (x + y) / 2 - z]; X.push(p[0]); Y.push(p[1]); return p; };
  const z1 = n => Math.round(n * 10) / 10;
  const pfad = (pts, zu) => 'M' + pts.map(q => proj(...q).map(z1).join(' ')).join(' L') + (zu ? ' Z' : '');
  const lerp = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  const B = {
    fl(pts, kl) { teile.push(`<path class="${kl}" d="${pfad(pts, true)}"/>`); return B; },
    ln(pts, kl = 'kb-fein') { teile.push(`<path class="${kl}" d="${pfad(pts, false)}"/>`); return B; },
    /** Quader: Deckfläche, Seite vorne links (y + d), Seite vorne rechts (x + w). */
    quader(x, y, z, w, d, h, { o = 'kb-o', l = 'kb-l', r = 'kb-r', oben = true } = {}) {
      B.fl([[x, y + d, z], [x + w, y + d, z], [x + w, y + d, z + h], [x, y + d, z + h]], l);
      B.fl([[x + w, y, z], [x + w, y + d, z], [x + w, y + d, z + h], [x + w, y, z + h]], r);
      if (oben) B.fl([[x, y, z + h], [x + w, y, z + h], [x + w, y + d, z + h], [x, y + d, z + h]], o);
      return B;
    },
    /** Rechteck auf der Seite y = Y (vorne links) bzw. x = X (vorne rechts). */
    aufL(Y, x0, z0, w, h, kl = 'kb-glas') { return B.fl([[x0, Y, z0], [x0 + w, Y, z0], [x0 + w, Y, z0 + h], [x0, Y, z0 + h]], kl); },
    aufR(X0, y0, z0, w, h, kl = 'kb-glas') { return B.fl([[X0, y0, z0], [X0, y0 + w, z0], [X0, y0 + w, z0 + h], [X0, y0, z0 + h]], kl); },
    reiheL(Y, x0, z0, w, h, nx, nz, gx, gz, kl) { for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) B.aufL(Y, x0 + i * gx, z0 + k * gz, w, h, kl); return B; },
    reiheR(X0, y0, z0, w, h, ny, nz, gy, gz, kl) { for (let i = 0; i < ny; i++) for (let k = 0; k < nz; k++) B.aufR(X0, y0 + i * gy, z0 + k * gz, w, h, kl); return B; },
    /** Satteldach; achse = Richtung des Firsts. Ueberstand nur an der Traufe. */
    sattel(x, y, z, w, d, rh, achse = 'x', ue = 2.5) {
      if (achse === 'x') {
        const ym = y + d / 2;
        B.fl([[x, y - ue, z - ue / 2], [x + w, y - ue, z - ue / 2], [x + w, ym, z + rh], [x, ym, z + rh]], 'kb-dach2');
        B.fl([[x + w, y, z], [x + w, y + d, z], [x + w, ym, z + rh]], 'kb-r');
        B.fl([[x, y + d + ue, z - ue / 2], [x + w, y + d + ue, z - ue / 2], [x + w, ym, z + rh], [x, ym, z + rh]], 'kb-dach');
      } else {
        const xm = x + w / 2;
        B.fl([[x - ue, y, z - ue / 2], [x - ue, y + d, z - ue / 2], [xm, y + d, z + rh], [xm, y, z + rh]], 'kb-dach2');
        B.fl([[x, y + d, z], [x + w, y + d, z], [xm, y + d, z + rh]], 'kb-l');
        B.fl([[x + w + ue, y, z - ue / 2], [x + w + ue, y + d, z - ue / 2], [xm, y + d, z + rh], [xm, y, z + rh]], 'kb-dach');
      }
      return B;
    },
    /** Raster von Feldern (z. B. PV-Module) auf einer Fläche aus vier Eckpunkten a-b-c-d. */
    raster(a, b, c, d, nu, nv, luft, kl) {
      for (let i = 0; i < nu; i++) for (let k = 0; k < nv; k++) {
        const u0 = (i + luft) / nu, u1 = (i + 1 - luft) / nu, v0 = (k + luft) / nv, v1 = (k + 1 - luft) / nv;
        const P = (u, v) => lerp(lerp(a, b, u), lerp(d, c, u), v);
        B.fl([P(u0, v0), P(u1, v0), P(u1, v1), P(u0, v1)], kl);
      }
      return B;
    },
    zylinder(x, y, z, r, h, kl = 'kb-l', deckel = 'kb-o') {
      const [ax, ay] = proj(x, y, z), [bx, by] = proj(x, y, z + h), rx = z1(r * 1.2247), ry = z1(r * 0.7071);
      X.push(ax - rx, ax + rx); Y.push(ay + ry, by - ry);
      teile.push(`<path class="${kl}" d="M${z1(ax - rx)} ${z1(by)} V${z1(ay)} A${rx} ${ry} 0 0 0 ${z1(ax + rx)} ${z1(ay)} V${z1(by)} Z"/>`,
        `<ellipse class="${deckel}" cx="${z1(bx)}" cy="${z1(by)}" rx="${rx}" ry="${ry}"/>`);
      return B;
    },
    punkt(x, y, z, kl = 'kb-sensor', r = 2.6) { const [px, py] = proj(x, y, z); teile.push(`<circle class="${kl}" cx="${z1(px)}" cy="${z1(py)}" r="${r}"/>`); return B; },
    marke(x, y, z, kl = 'kb-aktor', a = 4.4) { const [px, py] = proj(x, y, z); teile.push(`<rect class="${kl}" x="${z1(px - a / 2)}" y="${z1(py - a / 2)}" width="${a}" height="${a}"/>`); return B; },
    funk(x, y, z, n = 2) {
      const [px, py] = proj(x, y, z);
      let d = '';
      for (let i = 1; i <= n; i++) { const r = 4 + i * 4; d += `M${z1(px - r * 0.7)} ${z1(py - r * 0.7)} A${r} ${r} 0 0 1 ${z1(px + r * 0.7)} ${z1(py - r * 0.7)} `; Y.push(py - r); }
      teile.push(`<path class="kb-funk" d="${d.trim()}"/>`);
      return B;
    },
    svg(rand = 6) {
      const x0 = Math.min(...X) - rand, y0 = Math.min(...Y) - rand, w = Math.max(...X) - x0 + rand, h = Math.max(...Y) - y0 + rand;
      return `<svg viewBox="${z1(x0)} ${z1(y0)} ${z1(w)} ${z1(h)}" class="kachelbild" aria-hidden="true" preserveAspectRatio="xMidYMid meet">${teile.join('')}</svg>`;
    },
  };
  return B;
}

const grund = (B, x0, y0, x1, y1) => B.fl([[x0, y0, 0], [x1, y0, 0], [x1, y1, 0], [x0, y1, 0]], 'kb-grund');

/** Einfamilienhaus mit Satteldach, KNX-Linie, Sensoren und Aktoren. */
function zeichneEFH(B, ox = 0, oy = 0, pv = false) {
  const x = ox, y = oy;
  B.quader(x, y, 0, 64, 40, 34, { oben: false });
  B.reiheL(y + 40, x + 6, 6, 10, 10, 2, 2, 15, 15).aufL(y + 40, x + 38, 0, 9, 19, 'kb-tuer').reiheL(y + 40, x + 52, 6, 8, 10, 1, 2, 0, 15);
  B.reiheR(x + 64, y + 6, 6, 10, 10, 2, 2, 18, 15);
  B.sattel(x, y, 34, 64, 40, 18, 'x');
  if (pv) B.raster([x + 6, y + 40 + 1.5, 34 - 0.4], [x + 58, y + 40 + 1.5, 34 - 0.4], [x + 58, y + 22, 51], [x + 6, y + 22, 51], 5, 2, 0.06, 'kb-pv');
  B.ln([[x + 2, y + 40, 3], [x + 62, y + 40, 3], [x + 64, y + 38, 3], [x + 64, y + 2, 3]], 'kb-bus');
  B.ln([[x + 20, y + 40, 3], [x + 20, y + 40, 24]], 'kb-bus').ln([[x + 64, y + 30, 3], [x + 64, y + 30, 24]], 'kb-bus');
  B.punkt(x + 20, y + 40, 25).marke(x + 11, y + 40, 18.5).marke(x + 26, y + 40, 18.5).punkt(x + 64, y + 30, 25).marke(x + 64, y + 11, 18.5);
  return B;
}

function bildEFH() { const B = iso(); grund(B, -8, -6, 78, 52); zeichneEFH(B); return B.svg(); }

function bildAltbau() {
  const B = iso(); grund(B, -6, -6, 50, 42);
  B.quader(0, 0, 0, 40, 32, 60, { oben: false });
  B.ln([[0, 32, 20], [40, 32, 20], [40, 0, 20]]).ln([[0, 32, 40], [40, 32, 40], [40, 0, 40]]).ln([[0, 32, 3], [40, 32, 3], [40, 0, 3]]);
  B.reiheL(32, 5, 6, 7, 11, 3, 3, 12, 20).reiheR(40, 6, 6, 7, 11, 2, 3, 13, 20);
  B.sattel(0, 0, 60, 40, 32, 22, 'x', 2);
  B.quader(28, 4, 66, 5, 5, 22, { o: 'kb-o' });
  // nachgerüstet per Funk: Sensoren mit Wellen, Aktor am Heizkörper
  B.punkt(9, 32, 20.5 + 13).funk(9, 32, 37, 2).punkt(40, 12, 54).funk(40, 12, 57, 2).marke(21, 32, 9).marke(40, 25, 29);
  return B.svg();
}

function bildEnergiehaus() {
  const B = iso(); grund(B, -6, -6, 74, 50);
  B.quader(0, 0, 0, 56, 40, 28, { oben: false });
  B.fl([[56, 0, 28], [56, 40, 28], [56, 0, 42]], 'kb-r');
  B.fl([[-2, -2, 43], [58, -2, 43], [58, 42, 27], [-2, 42, 27]], 'kb-dach');
  B.raster([1, 1, 41.9], [55, 1, 41.9], [55, 39, 28.2], [1, 39, 28.2], 6, 3, 0.05, 'kb-pv');
  B.reiheL(40, 6, 6, 14, 14, 2, 1, 20, 0).aufL(40, 46, 0, 7, 18, 'kb-tuer');
  B.aufR(56, 6, 6, 14, 14);
  // Carport mit Wallbox und Speicher an der Giebelseite
  B.quader(60, 6, 0, 6, 8, 12, { l: 'kb-l', r: 'kb-r' }).marke(66, 10, 7, 'kb-sensor', 3.6);
  B.aufR(56, 26, 8, 5, 8, 'kb-akzent').ln([[56, 28.5, 8], [56, 28.5, 1], [62, 32, 0]], 'kb-kabel');
  B.ln([[30, 40, 3], [56, 40, 3], [56, 28.5, 3]], 'kb-bus');
  B.punkt(13, 40, 23).marke(33, 40, 23);
  return B.svg();
}

function bildMFH() {
  const B = iso(); grund(B, -6, -6, 84, 48);
  B.quader(0, 0, 0, 74, 36, 64);
  B.ln([[0, 36, 64.5], [74, 36, 64.5], [74, 0, 64.5]], 'kb-fein');
  for (let k = 0; k < 4; k++) {
    const z = 4 + k * 15.5;
    B.reiheL(36, 5, z + 2, 8, 9, 3, 1, 11, 0);
    B.reiheL(36, 43, z + 2, 8, 9, 3, 1, 11, 0);
    if (k) B.quader(14, 36, z - 1, 16, 5, 1.4, { o: 'kb-o' }).ln([[14, 41, z + 0.4], [14, 41, z + 6], [30, 41, z + 6], [30, 41, z + 0.4]]);
  }
  B.reiheR(74, 4, 4, 6, 10, 1, 4, 0, 15.5).reiheR(74, 26, 4, 6, 10, 1, 4, 0, 15.5);
  // Treppenhaus mit Steigleitung (Bus) und Zählern je Geschoss
  B.aufR(74, 14, 0, 8, 64, 'kb-glas');
  B.ln([[74, 18, 1], [74, 18, 62]], 'kb-bus');
  for (let k = 0; k < 4; k++) B.punkt(74, 18, 8 + k * 15.5);
  B.quader(50, 8, 64, 12, 10, 5, { o: 'kb-o' });
  return B.svg();
}

function bildBuero() {
  const B = iso(); grund(B, -6, -6, 78, 48);
  B.quader(0, 0, 0, 40, 40, 104, { l: 'kb-glas', r: 'kb-glas2' });
  for (let z = 8; z < 104; z += 8) B.ln([[0, 40, z], [40, 40, z], [40, 0, z]]);
  for (let x = 8; x < 40; x += 8) B.ln([[x, 40, 0], [x, 40, 104]]).ln([[40, x, 0], [40, x, 104]]);
  B.quader(8, 8, 104, 22, 16, 8);
  B.aufL(24, 12, 106, 8, 4, 'kb-fein');
  B.ln([[34, 34, 104], [34, 34, 122]], 'kb-linie').funk(34, 34, 124, 2);
  B.quader(40, 12, 0, 32, 28, 16);
  B.reiheL(40, 44, 4, 6, 8, 4, 1, 7, 0);
  B.ln([[20, 40, 1], [20, 40, 102]], 'kb-bus');
  for (let z = 12; z < 104; z += 24) B.punkt(20, 40, z);
  B.marke(40, 20, 52).marke(40, 20, 84);
  return B.svg();
}

function bildSchule() {
  const B = iso(); grund(B, -6, -6, 120, 78);
  B.quader(0, 0, 0, 112, 30, 26);
  B.reiheL(30, 4, 4, 9, 7, 11, 2, 10, 11);
  B.quader(82, 30, 0, 30, 42, 26);
  B.reiheL(72, 86, 4, 6, 7, 3, 2, 8, 11).reiheR(112, 34, 4, 7, 7, 4, 2, 9, 11);
  B.fl([[60, 30, 10], [76, 30, 10], [76, 38, 10], [60, 38, 10]], 'kb-o').ln([[61, 37, 0], [61, 37, 10]]).ln([[75, 37, 0], [75, 37, 10]]);
  B.ln([[2, 30, 1.5], [82, 30, 1.5], [82, 72, 1.5], [112, 72, 1.5]], 'kb-bus');
  for (const x of [8, 28, 48]) B.punkt(x + 4, 30, 21);
  B.marke(18, 30, 15).marke(38, 30, 15).punkt(112, 46, 21);
  B.quader(20, 6, 26, 14, 10, 5);
  return B.svg();
}

function bildSchwimmhalle() {
  const B = iso(); grund(B, -6, -6, 94, 92);
  B.quader(0, 0, 0, 76, 48, 36, { oben: false });
  B.reiheR(76, 4, 26, 40, 6, 1, 1, 0, 0);
  B.sattel(0, 0, 36, 76, 48, 6, 'x', 1.5);
  B.reiheL(48, 4, 26, 68, 6, 1, 1, 0, 0);
  // Schwimmhalle davor im Schnitt: Wände gekappt, Becken sichtbar
  B.fl([[0, 48, 0], [76, 48, 0], [76, 86, 0], [0, 86, 0]], 'kb-boden');
  B.fl([[8, 54, 0], [66, 54, 0], [66, 78, 0], [8, 78, 0]], 'kb-wasser');
  for (let y = 60; y < 78; y += 6) B.ln([[10, y, 0], [64, y, 0]], 'kb-bahn');
  B.aufL(86, 0, 0, 76, 7, 'kb-schnitt');
  B.fl([[76, 48, 0], [76, 86, 0], [76, 86, 7], [76, 48, 7]], 'kb-schnitt');
  B.ln([[0, 86, 7], [76, 86, 7], [76, 48, 7]], 'kb-linie');
  B.zylinder(86, 30, 0, 5, 16).punkt(66, 66, 0.3).marke(8, 48, 18).punkt(40, 48, 18);
  B.ln([[86, 34, 2], [76, 50, 2]], 'kb-rohr');
  return B.svg();
}

function bildHotel() {
  const B = iso(); grund(B, -6, -6, 92, 42);
  B.quader(0, 0, 0, 84, 26, 84);
  for (let k = 0; k < 7; k++) B.reiheL(26, 4, 14 + k * 10, 6, 6, 8, 1, 10, 0);
  B.reiheR(84, 4, 14, 6, 6, 2, 7, 12, 10);
  B.aufL(26, 4, 2, 76, 9, 'kb-glas');
  B.fl([[26, 26, 11], [58, 26, 11], [58, 36, 11], [26, 36, 11]], 'kb-o').ln([[27, 35, 0], [27, 35, 11]]).ln([[57, 35, 0], [57, 35, 11]]);
  B.quader(56, 6, 84, 18, 12, 7);
  B.ln([[44, 26, 1], [44, 26, 82]], 'kb-bus');
  for (let k = 0; k < 7; k += 2) B.punkt(44, 26, 17 + k * 10);
  B.marke(84, 8, 20).marke(84, 8, 60);
  return B.svg();
}

function bildWerkstatt() {
  const B = iso(); grund(B, -6, -6, 92, 50);
  B.quader(0, 0, 0, 66, 42, 24, { oben: false });
  B.sattel(0, 0, 24, 66, 42, 6, 'y', 1.5);
  for (const x0 of [6, 36]) {
    B.aufL(42, x0, 0, 24, 18, 'kb-tor');
    for (let z = 3; z < 18; z += 3) B.ln([[x0, 42, z], [x0 + 24, 42, z]]);
    B.marke(x0 + 12, 42, 20.5);
  }
  B.quader(66, 12, 0, 20, 30, 14);
  B.aufL(42, 70, 4, 12, 7).aufR(86, 16, 4, 8, 7).aufR(86, 28, 0, 6, 11, 'kb-tuer');
  B.ln([[2, 42, 1.5], [66, 42, 1.5], [86, 42, 1.5]], 'kb-bus').punkt(4, 42, 12).punkt(86, 24, 12);
  return B.svg();
}

function bildIndustrie() {
  const B = iso(); grund(B, -6, -6, 128, 72);
  B.quader(0, 0, 0, 104, 64, 26, { oben: false });
  for (let i = 0; i < 4; i++) {
    const y0 = i * 16, y1 = y0 + 16;
    B.fl([[0, y0, 26], [104, y0, 26], [104, y1, 34], [0, y1, 34]], 'kb-o');
    B.fl([[104, y0, 26], [104, y1, 26], [104, y1, 34]], 'kb-r');
    B.fl([[0, y1, 34], [104, y1, 34], [104, y1, 26], [0, y1, 26]], 'kb-glas');
  }
  B.aufL(64, 8, 0, 18, 18, 'kb-tor');
  for (let z = 3; z < 18; z += 3) B.ln([[8, 64, z], [26, 64, z]]);
  B.reiheL(64, 34, 8, 10, 8, 5, 1, 13, 0);
  B.quader(60, 4, 34, 18, 10, 8).ln([[62, 14, 38], [76, 14, 38]]);
  B.zylinder(118, 10, 0, 6, 34).zylinder(118, 28, 0, 6, 34);
  B.ln([[112, 12, 30], [104, 12, 30]], 'kb-rohr').ln([[2, 64, 1.5], [104, 64, 1.5], [104, 20, 1.5]], 'kb-bus');
  B.punkt(30, 64, 22).marke(104, 40, 18).punkt(104, 56, 22);
  return B.svg();
}

function bildStrasse() {
  const B = iso();
  B.fl([[0, 0, 0], [170, 0, 0], [170, 26, 0], [0, 26, 0]], 'kb-strasse');
  B.ln([[4, 13, 0], [166, 13, 0]], 'kb-mark');
  B.fl([[0, 26, 0], [170, 26, 0], [170, 36, 0], [0, 36, 0]], 'kb-boden');
  for (let i = 0; i < 4; i++) {
    const x = 20 + i * 42;
    B.fl([[x - 12, 6, 0], [x + 12, 6, 0], [x + 10, 30, 0], [x - 10, 30, 0]], 'kb-licht');
    B.ln([[x, 31, 0], [x, 31, 34], [x, 22, 36]], 'kb-mast');
    B.fl([[x - 2.5, 19, 36], [x + 2.5, 19, 36], [x + 2.5, 24, 36], [x - 2.5, 24, 36]], 'kb-o');
    B.punkt(x, 21.5, 34.4, 'kb-aktor', 2.2).punkt(x, 31, 12, 'kb-sensor', 2);
  }
  B.ln([[20, 31, 0.5], [146, 31, 0.5]], 'kb-kabel');
  B.quader(-2, 30, 0, 8, 6, 14).funk(146, 31, 40, 2);
  return B.svg();
}

/** Tiefgarage im Schnitt: Erdreich, Decke, Stützen, Rampe, Fahrzeuge, CO-Fühler, Strahlventilator, Schranke. */
function bildTiefgarage() {
  const auto = (x, y) => `<path class="kb-l" d="M${x} ${y} h44 v-7 l-6 -1 l-6 -7 h-18 l-7 7 l-7 1 Z"/><circle class="kb-rad" cx="${x + 9}" cy="${y}" r="3.6"/><circle class="kb-rad" cx="${x + 35}" cy="${y}" r="3.6"/>`;
  let s = `<svg viewBox="0 0 300 122" class="kachelbild" aria-hidden="true" preserveAspectRatio="xMidYMid meet">`;
  s += `<defs><pattern id="kb-erde" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="6" class="kb-erdlinie"/></pattern></defs>`;
  // Erdreich um den Baukörper, Geländelinie
  s += `<path class="kb-erde" d="M2 24 H290 V118 H2 Z" fill="url(#kb-erde)"/>`;
  s += `<path class="kb-l" style="stroke:none" d="M14 32 H200 V106 H14 Z M200 106 L282 30 H296 V24 L200 24 Z"/>`;
  // Decke, Bodenplatte, Außenwand, Rampe (Schnittflächen)
  s += `<path class="kb-o" d="M8 24 H204 V32 H14 V106 H204 V112 H8 Z"/>`;
  s += `<path class="kb-rampe" d="M200 106 L280 30 H292 L208 112 H200 Z"/>`;
  s += `<path class="kb-linie" d="M2 24 H8 M204 24 L282 24"/><path class="kb-fein" d="M204 32 V24"/>`;
  for (const x of [72, 140]) s += `<rect class="kb-o" x="${x}" y="32" width="5" height="74"/>`;
  s += auto(22, 103) + auto(88, 103) + auto(150, 103);
  // Strahlventilator, CO-Fühler am Bus, Aktor, Schranke an der Einfahrt
  s += `<circle class="kb-l" cx="110" cy="42" r="5.5"/><path class="kb-fein" d="M107 39 L114 42 L107 45 Z"/><path class="kb-linie" d="M110 32 V36.5"/>`;
  s += `<path class="kb-bus" d="M20 37 H196"/>`;
  for (const x of [44, 172]) s += `<circle class="kb-sensor" cx="${x}" cy="37" r="2.6"/>`;
  s += `<rect class="kb-aktor" x="186" y="34.8" width="4.4" height="4.4"/>`;
  s += `<path class="kb-mast" d="M286 30 V12"/><path class="kb-schranke" d="M286 14 H252"/><rect class="kb-akzent" x="283" y="18" width="6" height="5"/>`;
  return s + '</svg>';
}

const OBJEKTBILDER = {
  'h1-einfamilienhaus': bildEFH, 'h2-altbau-nachruestung': bildAltbau, 'h3-energiehaus': bildEnergiehaus, 'h4-mehrfamilienhaus': bildMFH,
  'b1-buerogebaeude': bildBuero, 'b2-schule': bildSchule, 'b3-sporthalle-schwimmbad': bildSchwimmhalle, 'b4-hotel': bildHotel,
  'b5-garagenwerkstatt': bildWerkstatt, 'b6-industriehalle': bildIndustrie, 'b7-oeffentliche-beleuchtung': bildStrasse, 'b8-tiefgarage': bildTiefgarage,
};
const objektBildCache = {};
/** Kleines Bild einer Objekt-Kachel (SVG-Zeichenkette) oder ''. */
function objektBild(id) {
  const f = OBJEKTBILDER[id];
  return f ? (objektBildCache[id] ??= f()) : '';
}

/** Große Bilder der Startseite: Wohnhaus mit PV, Wallbox und Bus / Zweckbauten mit Leitebene. */
function bildHome() {
  const B = iso(); grund(B, -8, -6, 112, 50);
  zeichneEFH(B, 0, 0, true);
  B.quader(70, 8, 0, 30, 32, 20, { oben: false });
  B.sattel(70, 8, 20, 30, 32, 5, 'y', 1.5);
  B.aufL(40, 74, 0, 22, 16, 'kb-tor');
  for (let z = 3; z < 16; z += 3) B.ln([[74, 40, z], [96, 40, z]]);
  B.aufR(100, 14, 7, 4, 6, 'kb-akzent').ln([[100, 16, 7], [100, 16, 1], [106, 22, 0]], 'kb-kabel');
  B.ln([[64, 20, 3], [70, 20, 3]], 'kb-bus');
  B.funk(100, 34, 30, 2);
  return B.svg(4);
}
function bildBuilding() {
  const B = iso(); grund(B, -8, -8, 142, 64);
  B.quader(0, 0, 0, 36, 36, 92, { l: 'kb-glas', r: 'kb-glas2' });
  for (let z = 8; z < 92; z += 8) B.ln([[0, 36, z], [36, 36, z], [36, 0, z]]);
  for (let x = 9; x < 36; x += 9) B.ln([[x, 36, 0], [x, 36, 92]]).ln([[36, x, 0], [36, x, 92]]);
  B.quader(6, 8, 92, 20, 14, 7);
  B.quader(36, 6, 0, 84, 50, 24, { oben: false });
  for (let i = 0; i < 3; i++) {
    const y0 = 6 + i * 16.67, y1 = y0 + 16.67;
    B.fl([[36, y0, 24], [120, y0, 24], [120, y1, 31], [36, y1, 31]], 'kb-o');
    B.fl([[120, y0, 24], [120, y1, 24], [120, y1, 31]], 'kb-r');
    B.fl([[36, y1, 31], [120, y1, 31], [120, y1, 24], [36, y1, 24]], 'kb-glas');
  }
  B.aufL(56, 44, 0, 16, 16, 'kb-tor').reiheL(56, 68, 6, 9, 8, 4, 1, 13, 0);
  B.zylinder(132, 20, 0, 5, 28);
  B.ln([[18, 36, 1.5], [18, 56, 1.5], [120, 56, 1.5], [120, 26, 1.5]], 'kb-bus').ln([[18, 36, 1.5], [18, 36, 88]], 'kb-bus');
  for (let z = 14; z < 92; z += 24) B.punkt(18, 36, z);
  B.punkt(70, 56, 20).marke(120, 40, 16).marke(52, 56, 18);
  B.ln([[34, 34, 99], [34, 34, 114]], 'kb-linie').funk(34, 34, 116, 2);
  return B.svg(4);
}
const BILD_HOME = bildHome();
const BILD_BUILDING = bildBuilding();

function weltStand(welt) {
  const a = auswertung(Z.daten, Z.erg);
  const liste = Z.daten.szenarien.filter(s => s.welt === welt);
  const w = a.welten[welt];
  return { anzahl: liste.length, stationen: liste.reduce((n, s) => n + s.stationen.length, 0), ...w };
}

function seiteStart(el) {
  el.classList.add('start');
  const a = auswertung(Z.daten, Z.erg);
  const weltKachel = (welt, titel, text, bild) => {
    const st = weltStand(welt);
    const k = h('a', { href: '#' + welt, class: 'weltkachel welt-' + welt });
    const b = h('div', { class: 'weltkachel-bild' }); if (typeof bild === 'string') b.innerHTML = bild; else b.append(bild);
    k.append(b, h('div', { class: 'weltkachel-text' },
      h('span', { class: 'ober' }, U(WELTOBER[welt])),
      h('h2', {}, titel), h('p', {}, text),
      h('div', { class: 'weltkachel-fuss' },
        h('span', { class: 'zahl' }, U('nSzenarien', st.anzahl, st.stationen)),
        balken(st.r, st.g, st.offen),
        h('span', { class: 'weiter' }, U('oeffnen'), ' →'))));
    return k;
  };
  const nFragen = Z.daten.theorie.reduce((n, t) => n + t.fragen.length, 0);
  const klein = (ziel, ober, titel, text, fuss) => h('a', { href: '#' + ziel, class: 'kleinkachel' },
    h('span', { class: 'ober' }, ober), h('h3', {}, titel), h('p', {}, text), h('span', { class: 'zahl' }, fuss));
  el.append(
    h('section', { class: 'auftakt' },
      h('div', {},
        h('p', { class: 'ober' }, U('auftaktOber')),
        h('h1', {}, U('auftaktTitel')),
        h('p', { class: 'vorspann' }, U('auftaktText'))),
      h('div', { class: 'auftakt-stand' }, ring(prozent(a.gesamt.r, a.gesamt.g), true),
        h('div', {}, h('strong', {}, a.gesamt.g ? U('standSatz', a.gesamt.r, a.gesamt.g) : U('standLeer')),
          h('span', {}, U('standOffen', a.gesamt.offen))))),
    h('div', { class: 'demo-platz' }),
    h('section', { class: 'welten' },
      weltKachel('home', 'Home', U('homeText'), BILD_HOME),
      weltKachel('building', 'Building', U('buildingText'), BILD_BUILDING),
      weltKachel('regelung', T(WELTNAME.regelung), U('regelungText'), zeichneKurve(BILD_REGELUNG, T))),
    h('section', { class: 'kleinkacheln' },
      klein('theorie', U('training'), U('theorie'), U('theorieText'), U('nFragen', nFragen, Z.daten.theorie.length)),
      klein('wissen', U('nachschlagen'), U('wissen'), U('wissenText'), U('nSeiten', Z.wissen.length)),
      klein('ergebnis', U('auswertung'), U('ergebnis'), U('ergebnisText'), a.gesamt.g ? prozent(a.gesamt.r, a.gesamt.g) + ' %' : U('nochNichts'))),
    h('section', { class: 'handbuch-zeile' },
      h('div', {}, h('p', { class: 'ober' }, U('handbuch')), h('h2', {}, U('handbuchTitel')), h('p', {}, U('handbuchText'))),
      h('div', { class: 'handbuch-knoepfe' },
        ...[['Handbuch-Smarthome-Smartbuilding.pdf', 'Deutsch'], ['Manuel-Smarthome-Smartbuilding.pdf', 'Français']].map(([datei, sprache]) => {
          const pfad = (globalThis.__WERKSTATT_STICK === true ? '' : 'handbuch/') + datei;
          return h('div', { class: 'handbuch-satz' }, h('strong', {}, sprache),
            h('a', { href: pfad, target: '_blank', rel: 'noopener', class: 'knopf haupt' }, U('oeffnenPdf')),
            h('a', { href: pfad, download: datei, class: 'knopf still' }, U('laden')));
        }))),
    h('section', { class: 'ablauf' },
      h('h2', {}, U('soGehts')),
      h('ol', {}, ...[1, 2, 3, 4].map(i => h('li', {}, h('strong', {}, U('schritt' + i + 't')), h('span', {}, U('schritt' + i))))),
      h('div', { class: 'feldliste' }, ...FELDER.map(feldPille))),
  );
  try { zeichneDemo($('.demo-platz', el), ctx()); } catch (e) { console.error(e); }
}

// ---------------------------------------------------------------- Welt (Liste der Szenarien)

function seiteWelt(el, welt) {
  const a = auswertung(Z.daten, Z.erg);
  el.append(h('header', { class: 'seitenkopf' },
    h('p', { class: 'ober' }, U(WELTOBER[welt])),
    h('h1', {}, T(WELTNAME[welt])),
    h('p', { class: 'vorspann' }, U(welt + 'Lang'))));
  const liste = h('div', { class: 'szliste' });
  for (const s of Z.daten.szenarien.filter(x => x.welt === welt)) {
    const z = a.szenarien.find(x => x.id === s.id);
    const felder = [...new Set(s.stationen.map(st => st.feld))];
    const bild = h('div', { class: 'szkarte-bild' });
    if (s.bild) bild.append(zeichneKurve({ ...s.bild, t: null, klein: true, ohneZahlen: true, ohneLegende: true }, T)); else bild.innerHTML = objektBild(s.id);
    liste.append(h('a', { href: '#s-' + s.id, class: 'szkarte mit-bild' }, bild,
      h('div', { class: 'szkarte-kopf' }, h('span', { class: 'nr' }, String(s.nr || '').padStart(2, '0')), ring(prozent(z.r, z.g))),
      h('h2', {}, T(s.titel)), h('p', {}, T(s.kurz)),
      h('div', { class: 'feldliste' }, ...felder.map(feldPille)),
      h('div', { class: 'szkarte-fuss' }, h('span', { class: 'zahl' }, U('nStationen', z.fertig, z.anzahl, z.punkte)), h('span', { class: 'weiter' }, z.fertig ? U('weiterArbeiten') : U('beginnen'), ' →'))));
  }
  if (!liste.children.length) liste.append(h('p', { class: 'leer' }, U('keineDaten')));
  el.append(liste);
}

// ---------------------------------------------------------------- Szenario mit Stationen

function seiteSzenario(el, s) {
  el.classList.add('szenario');
  let i = Z.station[s.id] ?? Math.max(0, s.stationen.findIndex(st => !Z.erg.st[s.id + '/' + st.id]));
  if (i >= s.stationen.length) i = 0;
  Z.station[s.id] = i;

  const kopf = h('header', { class: 'seitenkopf sz-kopf' },
    h('a', { href: '#' + s.welt, class: 'zurueck' }, '← ', T(WELTNAME[s.welt])),
    h('h1', {}, T(s.titel)),
    h('details', { class: 'lage', open: !Object.keys(Z.erg.st).some(k => k.startsWith(s.id + '/')) },
      h('summary', {}, U('ausgangslage')),
      h('p', {}, T(s.lage)),
      (s.eckdaten || []).length ? h('dl', { class: 'eckdaten' }, ...s.eckdaten.map(e => h('div', {}, h('dt', {}, T(e.k)), h('dd', {}, T(e.v))))) : null));

  const leiste = h('nav', { class: 'stationen', 'aria-label': U('stationen') });
  s.stationen.forEach((st, n) => {
    const e = Z.erg.st[s.id + '/' + st.id];
    const p = e ? prozent(e.r, e.g) : null;
    leiste.append(h('button', { type: 'button', class: 'stationsknopf' + (n === i ? ' aktiv' : '') + (e ? ' fertig ' + stufe(p) : ''), 'aria-current': n === i ? 'step' : null, onclick: () => { Z.station[s.id] = n; zeige(); } },
      h('span', { class: 'nr' }, String(n + 1)), h('span', { class: 'name' }, T(st.titel)), h('span', { class: 'wert' }, e ? p + ' %' : '')));
  });

  const buehne = h('section', { class: 'buehne' });
  el.append(kopf, h('div', { class: 'sz-raster' }, leiste, buehne));
  zeichneStation(buehne, s, s.stationen[i], i);
}

const ART_NAME = { zuordnen: 'artZuordnen', plan: 'artPlan', reihenfolge: 'artReihenfolge', mc: 'artMc' };

function zeichneStation(buehne, s, st, i) {
  const key = s.id + '/' + st.id;
  if (!Z.arbeit.has(key)) {
    const modell = legeModell(st);
    Z.arbeit.set(key, {
      lage: {}, wahl: {}, geprueft: null, loesung: false,
      vorrat: modell ? mische(modell.karten.map(k => k.id)) : [],
      folge: st.art === 'mc' ? Object.fromEntries(st.fragen.map(f => [f.id, mische(f.a.map((_, n) => n))])) : {},
    });
  }
  const A = Z.arbeit.get(key);
  const modell = legeModell(st);
  const neu = () => { buehne.replaceChildren(); zeichneStation(buehne, s, st, i); };
  const weiter = () => {
    if (i + 1 < s.stationen.length) { Z.station[s.id] = i + 1; zeige(); scrollTo(0, 0); }
    else geheZu('ergebnis');
  };

  buehne.append(h('header', { class: 'st-kopf' },
    h('div', { class: 'st-meta' }, h('span', { class: 'nr' }, U('stationN', i + 1, s.stationen.length)), feldPille(st.feld), pille(U(ART_NAME[st.art]), 'art'), pille(U('nPunkte', punkteVon(st)), 'art')),
    h('h2', {}, T(st.titel)), h('p', { class: 'auftrag' }, T(st.auftrag)),
    st.bild ? h('div', { class: 'st-bild' }, zeichneKurve(st.bild, T)) : null));

  const flaeche = h('div', { class: 'st-flaeche art-' + st.art });
  buehne.append(flaeche);
  if (modell) zeichneLege(flaeche, st, modell, A, neu);
  else zeichneFragen(flaeche, st.fragen, A);

  // Leiste mit den Knöpfen
  const fuss = h('div', { class: 'st-fuss' });
  if (!A.geprueft) {
    fuss.append(...[
      knopf(U('pruefen'), () => {
        A.geprueft = modell ? pruefeLage(modell, A.lage) : pruefeFragen(st.fragen, A.wahl);
        if (!Z.erg.st[key]) { Z.erg.st[key] = { ...A.geprueft, zeit: Date.now() }; sichere(); }
        zeige();
      }, 'haupt'),
      modell ? knopf(U('leeren'), () => { A.lage = {}; neu(); }, 'still') : null,
      lehrkraft() ? knopf(U('loesungLehrkraft'), () => { A.loesung = !A.loesung; neu(); }, 'still', { 'aria-pressed': String(A.loesung) }) : null,
      h('span', { class: 'st-hinweis' }, Z.erg.st[key] ? U('schonGewertet') : U('ersterZaehlt'))].filter(Boolean));
  } else {
    const g = A.geprueft, p = prozent(g.r, g.g);
    fuss.append(...[
      h('div', { class: 'st-urteil ' + stufe(p) }, ring(p), h('div', {}, h('strong', {}, U('richtigVon', g.r, g.g)), h('span', {}, U(p === 100 ? 'urteil100' : p >= 80 ? 'urteil80' : p >= 50 ? 'urteil50' : 'urteil0')))),
      modell && g.falsch.length ? knopf(A.loesung ? U('meineAntwort') : U('loesungZeigen'), () => { A.loesung = !A.loesung; neu(); }, 'still') : null,
      knopf(U('nochmal'), () => { Z.arbeit.delete(key); neu(); }, 'still'),
      knopf(i + 1 < s.stationen.length ? U('naechste') + ' →' : U('zumErgebnis') + ' →', weiter, 'haupt')].filter(Boolean));
  }
  buehne.append(fuss);

  if (A.geprueft) {
    const aufl = h('section', { class: 'aufloesung' }, h('h3', {}, U('aufloesung')));
    if (st.hinweis) aufl.append(h('p', { class: 'merke' }, h('strong', {}, U('merke') + ' '), T(st.hinweis)));
    if (modell) {
      const zielName = id => { const z = modell.ziele.find(x => x.id === id); return z ? (st.art === 'reihenfolge' ? U('platzN', z.t) : T(z.t) || zielText(st, id)) : ''; };
      const zeile = (k, falsch) => h('li', { class: falsch ? 'falsch' : 'richtig' },
        h('span', { class: 'marke-rf' }, falsch ? '✕' : '✓'),
        h('div', {}, h('strong', {}, T(k.t)), ' → ', h('em', {}, k.soll.length ? k.soll.map(zielName).join(' / ') : U('gehoertNirgends')),
          st.art === 'reihenfolge' ? null : h('p', {}, T(k.warum))));
      const falsche = modell.karten.filter(k => A.geprueft.falsch.includes(k.id));
      const richtige = modell.karten.filter(k => !A.geprueft.falsch.includes(k.id));
      if (falsche.length) aufl.append(h('h4', {}, U('zuKorrigieren', falsche.length)), h('ul', { class: 'begruendung' }, ...falsche.map(k => zeile(k, true))));
      if (st.art === 'reihenfolge') aufl.append(h('p', { class: 'kette-loesung' }, ...st.glieder.flatMap((gl, n) => [n ? h('span', { class: 'pfeil' }, '→') : null, h('span', { class: 'glied' }, T(gl.t))])), h('p', {}, T(st.warum)));
      else if (richtige.length) aufl.append(h('details', {}, h('summary', {}, U('richtigGeloest', richtige.length)), h('ul', { class: 'begruendung' }, ...richtige.map(k => zeile(k, false)))));
    }
    buehne.append(aufl);
  }
}

function zielText(st, id) {
  if (st.art !== 'plan') return id;
  const p = (st.plan.plaetze || []).find(x => x.id === id);
  return p && p.t ? T(p.t) : U('rk_' + id);
}

/** Lege-Stationen: zuordnen, plan, reihenfolge. */
function zeichneLege(flaeche, st, modell, A, neu) {
  const fest = !!A.geprueft;
  const zeigeLoesung = A.loesung;
  const lage = zeigeLoesung ? Object.fromEntries(modell.karten.filter(k => k.soll.length).map(k => [k.id, k.soll.includes(A.lage[k.id]) ? A.lage[k.id] : k.soll[0]])) : A.lage;
  // Bei gleichwertigen Plätzen darf die Lösung keinen Platz doppelt belegen.
  if (zeigeLoesung && modell.einzel) {
    const belegt = new Set();
    for (const k of modell.karten) {
      if (!k.soll.length) continue;
      let z = lage[k.id];
      if (belegt.has(z)) z = k.soll.find(x => !belegt.has(x)) ?? z;
      lage[k.id] = z; belegt.add(z);
    }
  }
  const falsch = new Set(A.geprueft ? A.geprueft.falsch : []);
  const karte = k => {
    const klassen = ['karte'];
    if (fest && !zeigeLoesung) klassen.push(falsch.has(k.id) ? 'falsch' : 'richtig');
    if (zeigeLoesung) klassen.push('loesung');
    return h('button', { type: 'button', class: klassen.join(' '), data: { karte: k.id }, 'data-fest': fest || zeigeLoesung }, T(k.t));
  };
  const inZiel = id => modell.karten.filter(k => lage[k.id] === id);
  const imVorrat = A.vorrat.map(id => modell.karten.find(k => k.id === id)).filter(k => lage[k.id] == null);

  const vorrat = h('div', { class: 'vorrat', data: { ziel: '' }, tabindex: '0', role: 'button', 'aria-label': U('vorrat') },
    h('span', { class: 'vorrat-titel' }, U('vorrat'), ' ', h('span', { class: 'zahl' }, String(imVorrat.length))),
    h('div', { class: 'vorrat-karten' }, ...imVorrat.map(karte), !imVorrat.length ? h('span', { class: 'leer' }, U('vorratLeer')) : null));
  flaeche.append(vorrat);

  if (st.art === 'zuordnen') {
    const ziele = h('div', { class: 'ziele ' + (st.layout === 'stapel' ? 'stapel' : 'spalten'), style: st.layout === 'stapel' ? null : `--n:${st.ziele.length}` });
    for (const z of st.ziele) {
      ziele.append(h('div', { class: 'ziel', data: { ziel: z.id }, tabindex: '0', role: 'button', 'aria-label': T(z.t) },
        h('span', { class: 'ziel-titel' }, T(z.t)), z.bild ? zeichneKurve({ klein: true, ...z.bild }, T) : null, h('div', { class: 'ziel-karten' }, ...inZiel(z.id).map(karte))));
    }
    flaeche.append(ziele);
  } else if (st.art === 'plan') {
    const { rahmen, legende } = zeichnePlan(st.plan, T, p => { const k = inZiel(p.id)[0]; return k ? karte(k) : null; });
    flaeche.append(rahmen);
    if (legende) flaeche.append(legende);
  } else {
    const kette = h('div', { class: 'kette' });
    modell.ziele.forEach((z, n) => {
      const k = inZiel(z.id)[0];
      if (n) kette.append(h('span', { class: 'pfeil', 'aria-hidden': 'true' }, '→'));
      kette.append(h('div', { class: 'kettenplatz', data: { ziel: z.id }, tabindex: '0', role: 'button', 'aria-label': U('platzN', n + 1) }, h('span', { class: 'nr' }, String(n + 1)), k ? karte(k) : null));
    });
    flaeche.append(kette);
  }

  if (!fest && !zeigeLoesung) {
    ziehbar(flaeche, (kartenId, zielId) => {
      if (zielId === '') delete A.lage[kartenId];
      else {
        if (modell.einzel) {
          const sitzt = Object.keys(A.lage).find(id => A.lage[id] === zielId);
          const vorher = A.lage[kartenId];
          if (sitzt && sitzt !== kartenId) { if (vorher) A.lage[sitzt] = vorher; else delete A.lage[sitzt]; }
        }
        A.lage[kartenId] = zielId;
      }
      neu();
    });
  }
}

/** Auswahlfragen einer Station (alle auf einmal, Prüfen am Ende). */
function zeichneFragen(flaeche, fragen, A) {
  fragen.forEach((f, n) => flaeche.append(frageKarte(f, n + 1, A.wahl, A.folge[f.id], !!A.geprueft)));
}

function frageKarte(f, nr, wahl, folge, fest, beiWahl) {
  const mehr = Array.isArray(f.r);
  const soll = new Set(Array.isArray(f.r) ? f.r : [f.r]);
  const meine = new Set(wahl[f.id] || []);
  const box = h('article', { class: 'frage' + (fest ? (frageRichtig(f, [...meine]) ? ' richtig' : ' falsch') : '') });
  box.append(h('div', { class: 'frage-kopf' }, h('span', { class: 'nr' }, String(nr)), h('div', {},
    f.daten ? h('p', { class: 'gegeben' }, h('span', {}, U('gegeben')), T(f.daten)) : null,
    h('p', { class: 'frage-text' }, T(f.f)), mehr ? h('p', { class: 'mehrfach' }, U('mehrfach')) : null)));
  if (f.bild) box.append(h('div', { class: 'frage-bild' }, zeichneKurve(f.bild, T)));
  const antworten = h('div', { class: 'antworten', role: mehr ? 'group' : 'radiogroup' });
  folge.forEach((idx, pos) => {
    const an = meine.has(idx);
    const kl = ['antwort'];
    if (an) kl.push('an');
    if (fest) { if (soll.has(idx)) kl.push('soll'); else if (an) kl.push('daneben'); }
    antworten.append(h('button', {
      type: 'button', class: kl.join(' '), role: mehr ? 'checkbox' : 'radio', 'aria-checked': String(an), disabled: fest,
      onclick: e => {
        if (mehr) { an ? meine.delete(idx) : meine.add(idx); } else { meine.clear(); meine.add(idx); }
        wahl[f.id] = [...meine];
        const neuBox = frageKarte(f, nr, wahl, folge, fest, beiWahl);
        box.replaceWith(neuBox);
        neuBox.querySelectorAll('.antwort')[pos]?.focus();
        beiWahl?.();
      },
    }, h('span', { class: 'buchstabe' }, 'ABCDE'[pos]), h('span', {}, T(f.a[idx])), fest && soll.has(idx) ? h('span', { class: 'marke-rf' }, '✓') : fest && an ? h('span', { class: 'marke-rf' }, '✕') : null));
  });
  box.append(antworten);
  if (fest) box.append(h('p', { class: 'erklaerung' }, h('strong', {}, U('erklaerung') + ' '), T(f.e)));
  return box;
}

// ---------------------------------------------------------------- Theorie

function seiteTheorie(el) {
  const a = auswertung(Z.daten, Z.erg);
  el.append(h('header', { class: 'seitenkopf' }, h('p', { class: 'ober' }, U('training')), h('h1', {}, U('theorie')), h('p', { class: 'vorspann' }, U('theorieLang'))));
  const liste = h('div', { class: 'szliste themen' });
  for (const t of Z.daten.theorie) {
    const z = a.themen.find(x => x.id === t.id);
    liste.append(h('a', { href: '#t-' + t.id, class: 'szkarte feldrand feld-' + t.feld },
      h('div', { class: 'szkarte-kopf' }, feldPille(t.feld), ring(prozent(z.r, z.g))),
      h('h2', {}, T(t.titel)), h('p', {}, T(t.kurz)),
      h('div', { class: 'szkarte-fuss' }, h('span', { class: 'zahl' }, U('nBeantwortet', z.g, z.anzahl)), h('span', { class: 'weiter' }, U('trainieren'), ' →'))));
  }
  if (!liste.children.length) liste.append(h('p', { class: 'leer' }, U('keineDaten')));
  el.append(liste);
}

function seiteThema(el, t) {
  el.classList.add('thema');
  el.append(h('header', { class: 'seitenkopf' }, h('a', { href: '#theorie', class: 'zurueck' }, '← ', U('theorie')), h('h1', {}, T(t.titel)), h('p', { class: 'vorspann' }, T(t.kurz))));
  const L = Z.lauf && Z.lauf.thema === t.id ? Z.lauf : null;
  if (!L) return themaStart(el, t);
  if (L.pos >= L.fragen.length) return themaEnde(el, t, L);
  const f = L.fragen[L.pos];
  const beantwortet = L.fest;
  const box = h('section', { class: 'buehne runde' });
  box.append(h('div', { class: 'runde-kopf' }, h('span', { class: 'nr' }, U('frageN', L.pos + 1, L.fragen.length)), pille(U('stufe' + f.stufe), 'art'),
    h('div', { class: 'fortschritt' }, h('span', { style: `width:${(100 * (L.pos + (beantwortet ? 1 : 0))) / L.fragen.length}%` })), h('span', { class: 'zahl' }, U('richtigKurz', L.r, L.pos + (beantwortet ? 1 : 0)))));
  const pruefKnopf = knopf(U('antwortPruefen'), () => {
    const ok = frageRichtig(f, L.wahl[f.id] || []);
    L.fest = true; L.r += ok ? 1 : 0; if (!ok) L.falsch.push(f.id);
    if (Z.erg.th[f.id] == null) { Z.erg.th[f.id] = ok ? 1 : 0; sichere(); }
    zeige();
  }, 'haupt', { disabled: !(L.wahl[f.id] || []).length });
  box.append(frageKarte(f, L.pos + 1, L.wahl, L.folge[f.id], beantwortet, () => { pruefKnopf.disabled = !(L.wahl[f.id] || []).length; }));
  box.append(h('div', { class: 'st-fuss' },
    beantwortet ? knopf(L.pos + 1 < L.fragen.length ? U('naechsteFrage') + ' →' : U('rundeBeenden') + ' →', () => { L.pos++; L.fest = false; zeige(); scrollTo(0, 0); }, 'haupt') : pruefKnopf,
    knopf(U('abbrechen'), () => { Z.lauf = null; zeige(); }, 'still')));
  el.append(box);
}

function themaStart(el, t) {
  const offen = t.fragen.filter(f => Z.erg.th[f.id] == null);
  const falsch = t.fragen.filter(f => Z.erg.th[f.id] === 0);
  const starte = (fragen, n) => {
    const wahl = mische(fragen).slice(0, n || fragen.length);
    Z.lauf = { thema: t.id, fragen: wahl, pos: 0, r: 0, falsch: [], wahl: {}, fest: false, folge: Object.fromEntries(wahl.map(f => [f.id, mische(f.a.map((_, i) => i))])) };
    zeige();
  };
  const opt = (titel, text, fragen, n) => h('button', { type: 'button', class: 'wahlkarte', disabled: !fragen.length, onclick: () => starte(fragen, n) },
    h('strong', {}, titel), h('span', {}, text), h('span', { class: 'zahl' }, U('nFragenKurz', Math.min(n || fragen.length, fragen.length))));
  const a = auswertung(Z.daten, Z.erg).themen.find(x => x.id === t.id);
  el.append(h('section', { class: 'buehne' },
    h('div', { class: 'st-urteil ' + stufe(prozent(a.r, a.g)) }, ring(prozent(a.r, a.g)), h('div', {}, h('strong', {}, a.g ? U('richtigVon', a.r, a.g) : U('nochNichts')), h('span', {}, U('nBeantwortet', a.g, a.anzahl)))),
    h('h2', {}, U('rundeWaehlen')),
    h('div', { class: 'wahlkarten' },
      opt(U('rundeKurz'), U('rundeKurzText'), offen.length >= 10 ? offen : t.fragen, 10),
      opt(U('rundeLang'), U('rundeLangText'), offen.length >= 20 ? offen : t.fragen, 20),
      opt(U('rundeAlle'), U('rundeAlleText'), t.fragen),
      opt(U('rundeFehler'), U('rundeFehlerText'), falsch),
      ...[1, 2, 3].map(s => opt(U('stufe' + s), U('stufeText' + s), t.fragen.filter(f => f.stufe === s)))),
    h('p', { class: 'st-hinweis' }, U('ersterZaehlt'))));
}

function themaEnde(el, t, L) {
  const p = prozent(L.r, L.fragen.length);
  const box = h('section', { class: 'buehne' },
    h('div', { class: 'st-urteil ' + stufe(p) }, ring(p, true), h('div', {}, h('strong', {}, U('richtigVon', L.r, L.fragen.length)), h('span', {}, U(p === 100 ? 'urteil100' : p >= 80 ? 'urteil80' : p >= 50 ? 'urteil50' : 'urteil0')))),
    h('div', { class: 'st-fuss' }, knopf(U('neueRunde'), () => { Z.lauf = null; zeige(); }, 'haupt'), knopf(U('zumErgebnis') + ' →', () => { Z.lauf = null; geheZu('ergebnis'); }, 'still')));
  const fehl = L.fragen.filter(f => L.falsch.includes(f.id));
  if (fehl.length) {
    box.append(h('h3', {}, U('zuKorrigieren', fehl.length)));
    fehl.forEach((f, n) => box.append(frageKarte(f, n + 1, L.wahl, L.folge[f.id], true)));
  }
  el.append(box);
}

// ---------------------------------------------------------------- Wissen

function seiteWissen(el) {
  el.append(h('header', { class: 'seitenkopf' }, h('p', { class: 'ober' }, U('nachschlagen')), h('h1', {}, U('wissen')), h('p', { class: 'vorspann' }, U('wissenLang'))));
  const liste = h('div', { class: 'szliste themen' });
  for (const w of Z.wissen) {
    liste.append(h('a', { href: '#w-' + w.id, class: 'szkarte feldrand feld-' + w.feld }, h('div', { class: 'szkarte-kopf' }, feldPille(w.feld)), h('h2', {}, T(w.titel)), h('p', {}, T(w.kurz)),
      h('div', { class: 'szkarte-fuss' }, h('span', {}), h('span', { class: 'weiter' }, U('oeffnen'), ' →'))));
  }
  if (!liste.children.length) liste.append(h('p', { class: 'leer' }, U('keineDaten')));
  el.append(liste);
}
function seiteWissenEins(el, w) {
  el.append(h('header', { class: 'seitenkopf' }, h('a', { href: '#wissen', class: 'zurueck' }, '← ', U('wissen')), h('h1', {}, T(w.titel)), h('p', { class: 'vorspann' }, T(w.kurz))));
  const flaeche = h('section', { class: 'buehne wissen-seite' });
  el.append(flaeche);
  try { w.zeichne(flaeche, ctx()); } catch (e) { flaeche.append(h('p', { class: 'leer' }, U('fehlerSeite'))); console.error(e); }
  const i = Z.wissen.indexOf(w), vor = Z.wissen[i - 1], nach = Z.wissen[i + 1];
  el.append(h('div', { class: 'st-fuss blaettern' }, vor ? h('a', { href: '#w-' + vor.id, class: 'knopf still' }, '← ', T(vor.titel)) : h('span', {}), nach ? h('a', { href: '#w-' + nach.id, class: 'knopf still' }, T(nach.titel), ' →') : null));
}

// ---------------------------------------------------------------- Ergebnis

function seiteErgebnis(el) {
  el.classList.add('ergebnis');
  const a = auswertung(Z.daten, Z.erg);
  const p = prozent(a.gesamt.r, a.gesamt.g);
  const datum = new Date().toLocaleDateString(Z.sp === 'fr' ? 'fr-LU' : 'de-LU', { day: '2-digit', month: '2-digit', year: 'numeric' });
  el.append(h('header', { class: 'seitenkopf' }, h('p', { class: 'ober' }, U('auswertung')), h('h1', {}, U('ergebnis')),
    h('p', { class: 'vorspann' }, [Z.zugang.name, datum].filter(Boolean).join(' · '))));

  const zahl = (wert, text, art) => h('div', { class: 'kennzahl ' + (art || '') }, h('strong', {}, wert), h('span', {}, text));
  el.append(h('section', { class: 'buehne gesamt' },
    h('div', { class: 'gesamt-ring ' + stufe(p) }, ring(p, true), h('div', {}, h('strong', {}, p == null ? U('nochNichts') : p + ' % ' + U('richtig')), h('span', {}, U(p == null ? 'standLeer' : p >= 80 ? 'urteil80' : p >= 50 ? 'urteil50' : 'urteil0')))),
    h('div', { class: 'kennzahlen' }, zahl(String(a.gesamt.r), U('richtig'), 'gut'), zahl(String(a.gesamt.g - a.gesamt.r), U('falsch'), 'schlecht'), zahl(String(a.gesamt.offen), U('offen')), zahl(String(a.gesamt.g + a.gesamt.offen), U('punkteGesamt')))));

  const zeile = (name, z, link) => h('tr', {},
    h('th', { scope: 'row' }, link ? h('a', { href: link }, name) : name),
    h('td', { class: 'num' }, z.g ? prozent(z.r, z.g) + ' %' : '–'), h('td', { class: 'num' }, String(z.r)), h('td', { class: 'num' }, String(z.g - z.r)),
    h('td', { class: 'breit' }, balken(z.r, z.g, z.offen ?? 0)));
  const tabelle = (titel, zeilen) => h('section', { class: 'buehne' }, h('h2', {}, titel), h('div', { class: 'tabelle-rahmen' }, h('table', { class: 'tabelle' },
    h('thead', {}, h('tr', {}, h('th', {}, ''), h('th', { class: 'num' }, '%'), h('th', { class: 'num' }, U('richtig')), h('th', { class: 'num' }, U('falsch')), h('th', {}, U('verlauf')))),
    h('tbody', {}, ...zeilen))));

  el.append(tabelle(U('nachFeld'), FELDER.map(f => zeile(T(FELDNAME[f]), a.felder[f]))));
  el.append(tabelle(U('nachBereich'), [zeile('Home', a.welten.home, '#home'), zeile('Building', a.welten.building, '#building'), zeile(T(WELTNAME.regelung), a.welten.regelung, '#regelung'), zeile(U('theorie'), a.welten.theorie, '#theorie')]));
  el.append(tabelle(U('nachSzenario'), a.szenarien.map(z => { const s = Z.daten.szenarien.find(x => x.id === z.id); return zeile(T(s.titel), { ...z, offen: z.punkte - z.g }, '#s-' + s.id); })));
  el.append(tabelle(U('nachThema'), a.themen.map(z => { const t = Z.daten.theorie.find(x => x.id === z.id); return zeile(T(t.titel), { ...z, offen: z.anzahl - z.g }, '#t-' + t.id); })));

  // Fehlerliste: jede Station des ersten Versuchs mit den falschen Karten bzw. Fragen
  const fehler = h('section', { class: 'buehne' }, h('h2', {}, U('fehlerliste')));
  let n = 0;
  for (const s of Z.daten.szenarien) for (const st of s.stationen) {
    const e = Z.erg.st[s.id + '/' + st.id];
    if (!e || !e.falsch.length) continue;
    const modell = legeModell(st);
    const punkte = e.falsch.map(id => {
      if (modell) {
        const k = modell.karten.find(x => x.id === id); if (!k) return null;
        const ziel = k.soll.length ? k.soll.map(z => st.art === 'reihenfolge' ? U('platzN', +z.slice(1) + 1) : T(modell.ziele.find(x => x.id === z)?.t) || zielText(st, z)).join(' / ') : U('gehoertNirgends');
        return h('li', {}, h('strong', {}, T(k.t)), ' → ', h('em', {}, ziel), st.art === 'reihenfolge' ? null : h('p', {}, T(k.warum)));
      }
      const f = st.fragen.find(x => x.id === id); if (!f) return null;
      return h('li', {}, h('strong', {}, T(f.f)), ' → ', h('em', {}, (Array.isArray(f.r) ? f.r : [f.r]).map(i => T(f.a[i])).join(' · ')), h('p', {}, T(f.e)));
    });
    n += e.falsch.length;
    fehler.append(h('details', {}, h('summary', {}, h('span', {}, T(s.titel), ' · ', T(st.titel)), pille(U('nFehler', e.falsch.length), 'schlecht')), h('ul', { class: 'begruendung' }, ...punkte)));
  }
  const thFalsch = Z.daten.theorie.flatMap(t => t.fragen.filter(f => Z.erg.th[f.id] === 0).map(f => [t, f]));
  if (thFalsch.length) {
    n += thFalsch.length;
    fehler.append(h('details', {}, h('summary', {}, h('span', {}, U('theorie')), pille(U('nFehler', thFalsch.length), 'schlecht')), h('ul', { class: 'begruendung' },
      ...thFalsch.map(([t, f]) => h('li', {}, h('strong', {}, T(f.f)), ' → ', h('em', {}, (Array.isArray(f.r) ? f.r : [f.r]).map(i => T(f.a[i])).join(' · ')), h('p', {}, T(f.e)))))));
  }
  if (!n) fehler.append(h('p', { class: 'leer' }, a.gesamt.g ? U('keineFehler') : U('standLeer')));
  el.append(fehler);

  const frage = h('div', { class: 'rueckfrage', hidden: true }, h('span', {}, U('loeschenFrage')),
    knopf(U('jaLoeschen'), () => { Z.erg = { st: {}, th: {} }; Z.arbeit.clear(); Z.lauf = null; sichere(); zeige(); }, 'gefahr'), knopf(U('abbrechen'), () => { frage.hidden = true; }, 'still'));
  el.append(h('div', { class: 'st-fuss nicht-drucken' },
    knopf(U('drucken'), () => { try { window.print(); } catch { /* in manchen Rahmen gesperrt */ } }, 'still'),
    knopf(U('zuruecksetzen'), () => { frage.hidden = false; }, 'still'), frage));
}

// ---------------------------------------------------------------- Master

function seiteHilfe(el) {
  el.append(h('header', { class: 'seitenkopf' }, h('p', { class: 'ober' }, U('handbuch')), h('h1', {}, U('hilfe')), h('p', { class: 'vorspann' }, U('hilfeLang'))));
  const flaeche = h('section', { class: 'hilfe-seite' });
  el.append(flaeche);
  if (Z.hilfe) { try { Z.hilfe(flaeche, ctx()); } catch (e) { console.error(e); flaeche.append(h('p', { class: 'leer' }, U('fehlerSeite'))); } }
  else flaeche.append(h('p', { class: 'leer' }, U('keineDaten')));
}

function seiteMaster(el, nurEinladen = false) {
  el.append(h('header', { class: 'seitenkopf' }, h('p', { class: 'ober' }, U('lehrkraefte')), h('h1', {}, nurEinladen ? U('einladen') : 'Master'), h('p', { class: 'vorspann' }, U(nurEinladen ? 'einladenLang' : 'masterLang'))));
  const flaeche = h('section', { class: 'master-seite' });
  el.append(flaeche);
  if (Z.master) { try { Z.master(flaeche, { ...ctx(), nurEinladen }); } catch (e) { console.error(e); flaeche.append(h('p', { class: 'leer' }, U('fehlerSeite'))); } }
  else flaeche.append(h('p', { class: 'leer' }, U('keineDaten')));
}

// ---------------------------------------------------------------- Start der Seite

async function ladeJson(pfad) {
  // Stick-Fassung (eine Datei, file://): die Daten stehen dann schon in der Seite.
  const fest = globalThis.__WERKSTATT_DATEN;
  if (fest && fest[pfad]) return fest[pfad];
  const a = await fetch(pfad, { cache: 'no-cache' });
  if (!a.ok) throw new Error(pfad + ' ' + a.status);
  return a.json();
}

async function start() {
  ladeErgebnis();
  document.documentElement.lang = Z.sp;
  const inhalt = $('#inhalt');
  try {
    const tor = await import('./zugang/tor.js');
    const z = await tor.pruefeZugang();
    if (z) Z.zugang = { frei: true, name: z.name || '', art: z.art || 'gast' };
  } catch (e) { console.warn('Zugang nicht geladen – offen', e); }
  try {
    const idx = await ladeJson('daten/index.json');
    const [sz, th] = await Promise.all([
      Promise.all(idx.szenarien.map(id => ladeJson(`daten/szenarien/${id}.json`))),
      Promise.all(idx.theorie.map(id => ladeJson(`daten/theorie/${id}.json`))),
    ]);
    const rang = { home: 0, building: 1, regelung: 2 };
    Z.daten.szenarien = sz.sort((a, b) => rang[a.welt] - rang[b.welt] || (a.nr || 0) - (b.nr || 0));
    Z.daten.theorie = th.sort((a, b) => FELDER.indexOf(a.feld) - FELDER.indexOf(b.feld));
  } catch (e) {
    console.error(e);
    inhalt.replaceChildren(h('p', { class: 'leer' }, U('ladeFehler')));
    return;
  }
  try { Z.wissen = (await import('./wissen.js')).WISSEN || []; } catch (e) { console.warn('Wissen nicht geladen', e); }
  try { Z.hilfe = (await import('./hilfe.js')).zeichneHilfe; } catch (e) { console.warn('Hilfe nicht geladen', e); }
  try { Z.master = (await import('./master.js')).zeichneMaster; } catch (e) { console.warn('Master nicht geladen', e); }
  $('#fuss-version').textContent = 'Version ' + VERSION;
  addEventListener('hashchange', () => { zeige(); scrollTo(0, 0); });
  addEventListener('werkstatt-zugang', e => { if (e.detail) { Z.zugang = { frei: true, name: e.detail.name || '', art: e.detail.art || 'gast' }; zeige(); } });
  zeige();
}

start();
