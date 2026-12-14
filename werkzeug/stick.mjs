// stick.mjs – baut die Stick-Fassung der Werkstatt Smarthome Smartbuilding: EINE Datei
// stick/Smarthome-Smartbuilding.html, die per Doppelklick (file://) ohne Internet, ohne Server und ohne Anmeldung
// läuft. Browser laden von file:// keine Modul-Skripte und keine JSON-Dateien; darum werden alle Module ab js/app.js
// in ein klassisches <script> gebündelt, jedes in einer eigenen Funktion mit eigenem Namensraum, und alle Daten aus
// daten/index.json stehen in einem eigenen <script> davor (globalThis.__WERKSTATT_DATEN, gelesen von ladeJson in
// js/app.js). globalThis.__WERKSTATT_STICK = true schaltet das Zugangstor (js/zugang/tor.js) und das Nachladen
// von css/master.css (js/master.js) ab. CSS steht inline; die Verweise auf Webschriften entfallen (die
// Ersatzschriften im CSS greifen).
// Node ≥ 20, ohne fremde Pakete.
//   node werkzeug/stick.mjs                 prüfen: ist stick/Smarthome-Smartbuilding.html aktuell? (Exit 1, wenn nicht)
//   node werkzeug/stick.mjs --schreiben     stick/Smarthome-Smartbuilding.html erzeugen
//   node werkzeug/stick.mjs --ziel <Ordner> zusätzlich nach <Ordner>/Smarthome Smartbuilding/ kopieren
//                                           (Smarthome-Smartbuilding.html, LIESMICH.txt mit CRLF und BOM)
//   --wurzel <Ordner>                       anderer Stand der App (Standard: der Ordner über werkzeug/)
//
// Umschreiben der Module (nur Anweisungen am Zeilenanfang, so wie der Code geschrieben ist):
//   import { a, b as c } from './x.js'   → const { a, b: c } = __hole('js/x.js');
//   import x from './x.js'               → const x = __hole('js/x.js').default;
//   import * as x from './x.js'          → const x = __hole('js/x.js');
//   import './x.js'                      → __hole('js/x.js');
//   import('./x.js')                     → Promise.resolve().then(() => __hole('js/x.js'))
//                                           (fehlt die Datei: Warnung; das Modul wirft beim Holen einen Fehler)
//   import.meta.url                      → Adresse der Datei neben der Stick-Seite (new URL(id, document.baseURI))
//   export function|class|const|let|var name …, export default …, export { a, b as c }
//                                        → Getter auf dem Namensraum (lebendige Bindung, auch für export let)
//   export { a, b as c } from './x.js'   → Import unter verborgenem Namen, Getter darauf
// Die Getter stehen vor den Importen eines Moduls; zusammen mit dem Hochziehen von Funktionen sind zirkuläre
// Importe von Funktionen damit sicher. Zirkuläre Importe von Konstanten lehnt das Werkzeug ab.
// Oberstes await ist nur im Einstiegsmodul erlaubt (es wird als async-Funktion ausgeführt).
import { readFileSync, writeFileSync, mkdirSync, existsSync, statSync, readdirSync, copyFileSync } from 'node:fs';
import { join, dirname, posix, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const argumente = process.argv.slice(2);
const wert = (name) => { const i = argumente.indexOf(name); return i >= 0 ? argumente[i + 1] : null; };
const WURZEL = resolve(wert('--wurzel') || join(dirname(fileURLToPath(import.meta.url)), '..'));
const EINSTIEG = 'js/app.js';
const ZIEL_NAME = 'Smarthome-Smartbuilding.html';
const ZIEL_HTML = 'stick/' + ZIEL_NAME;
const ZIEL_ORDNER = 'Smarthome Smartbuilding';
const LIESMICH = 'stick/LIESMICH.txt';
const DATEN_INDEX = 'daten/index.json';
const warnungen = [];
const warne = (text) => { if (!warnungen.includes(text)) warnungen.push(text); };

const lies = (p) => readFileSync(join(WURZEL, p), 'utf8');
const leseBytes = (p) => readFileSync(join(WURZEL, p));

class Fehler extends Error {}
const fehler = (text) => { throw new Fehler(text); };

// MARK: Module lesen und umschreiben

const BEZ = '[A-Za-z_$][\\w$]*';
const PFAD = `['"]([^'"\\n]+)['"]`;   // Gruppe: Pfad

/// Pfad eines Imports relativ zum importierenden Modul → Kennung (relativ zur Wurzel)
/// `fehlendErlaubt`: nur für dynamische Importe – dann gibt es statt des Abbruchs eine Warnung
function aufloesen(von, spez, fehlendErlaubt = false) {
  if (!spez.startsWith('./') && !spez.startsWith('../')) fehler(`${von}: nur relative Importe möglich ('${spez}')`);
  const id = posix.normalize(posix.join(posix.dirname(von), spez));
  if (id.startsWith('..')) fehler(`${von}: Import außerhalb der App ('${spez}')`);
  if (!existsSync(join(WURZEL, id))) {
    if (!fehlendErlaubt) fehler(`${von}: Datei fehlt ('${spez}' → ${id})`);
    warne(`${von}: dynamisch importierte Datei fehlt ('${spez}' → ${id}) – im Bündel wirft sie beim Holen einen Fehler`);
  }
  return id;
}

/// „a, b as c“ → [{ name: 'a', als: 'a' }, { name: 'b', als: 'c' }]
function namensliste(text, wo) {
  return text.split(',').map((s) => s.trim()).filter(Boolean).map((s) => {
    const m = new RegExp(`^(${BEZ}|default)(?:\\s+as\\s+(${BEZ}))?$`).exec(s);
    if (!m) fehler(`${wo}: unbekannte Schreibweise '${s}'`);
    return { name: m[1], als: m[2] || m[1] };
  });
}

/// liest ein Modul und schreibt Importe und Exporte um
function verarbeite(id) {
  let q = lies(id).replace(/\r\n/g, '\n');
  const importe = [];      // { ziel, namen: [{ name, als }] | null, art }
  const dynamisch = [];
  const exporte = new Map(); // außen → innen (Bezeichner im Modul)
  const konstant = new Set(); // Exporte, die keine Funktion sind (wichtig bei zirkulären Importen)

  const merkeImport = (spez, art, namen = null) => {
    const ziel = aufloesen(id, spez);
    importe.push({ ziel, art, namen });
    return ziel;
  };

  // Importe
  q = q.replace(new RegExp(`^import\\s*\\{([^}]*)\\}\\s*from\\s*${PFAD}\\s*;?`, 'gm'), (_, liste, spez) => {
    const namen = namensliste(liste.replace(/\n/g, ' '), id);
    const ziel = merkeImport(spez, 'namen', namen);
    const teile = namen.map((n) => (n.name === n.als ? n.name : `${n.name}: ${n.als}`));
    // Zeilenzahl erhalten (mehrzeilige Importe)
    const zeilen = (liste.match(/\n/g) || []).length;
    return `const { ${teile.join(', ')} } = __hole('${ziel}');` + '\n'.repeat(zeilen);
  });
  q = q.replace(new RegExp(`^import\\s+\\*\\s+as\\s+(${BEZ})\\s+from\\s*${PFAD}\\s*;?`, 'gm'), (_, name, spez) => {
    const ziel = merkeImport(spez, 'alles');
    return `const ${name} = __hole('${ziel}');`;
  });
  q = q.replace(new RegExp(`^import\\s+(${BEZ})\\s+from\\s*${PFAD}\\s*;?`, 'gm'), (_, name, spez) => {
    const ziel = merkeImport(spez, 'namen', [{ name: 'default', als: name }]);
    return `const ${name} = __hole('${ziel}').default;`;
  });
  q = q.replace(new RegExp(`^import\\s*${PFAD}\\s*;?`, 'gm'), (_, spez) => {
    const ziel = merkeImport(spez, 'seiteneffekt');
    return `__hole('${ziel}');`;
  });
  q = q.replace(new RegExp(`\\bimport\\(\\s*${PFAD}\\s*\\)`, 'g'), (_, spez) => {
    const ziel = aufloesen(id, spez, true);
    dynamisch.push(ziel);
    return `Promise.resolve().then(() => __hole('${ziel}'))`;
  });
  // import.meta.url → Adresse, an der die Datei neben der Stick-Seite läge (Verweise bleiben auflösbar)
  q = q.replace(/\bimport\.meta\.url\b/g, () => `new URL(${JSON.stringify(id)}, document.baseURI).href`);
  if (/\bimport\.meta\b/.test(q)) fehler(`${id}: import.meta wird nur als import.meta.url unterstützt`);

  // Exporte
  q = q.replace(new RegExp(`^export\\s+((?:async\\s+)?function\\s*\\*?\\s*)(${BEZ})`, 'gm'), (_, vor, name) => {
    exporte.set(name, name);
    return vor + name;
  });
  q = q.replace(new RegExp(`^export\\s+(class|const|let|var)\\s+(\\S+)`, 'gm'), (_, art, rest) => {
    const m = new RegExp(`^(${BEZ})`).exec(rest);
    if (!m) fehler(`${id}: Export mit Zerlegung wird nicht unterstützt ('export ${art} ${rest}')`);
    exporte.set(m[1], m[1]);
    konstant.add(m[1]);
    return `${art} ${rest}`;
  });
  q = q.replace(/^export\s+default\s+/gm, () => {
    if (exporte.has('default')) fehler(`${id}: zwei Standard-Exporte`);
    exporte.set('default', '__standard');
    konstant.add('default');
    return 'const __standard = ';
  });
  // export { a, b as c } from './x.js' → Import unter verborgenem Namen, dann Export
  q = q.replace(new RegExp(`^export\\s*\\{([^}]*)\\}\\s*from\\s*${PFAD}\\s*;?`, 'gm'), (_, liste, spez) => {
    const namen = namensliste(liste.replace(/\n/g, ' '), id);
    const intern = namen.map((n) => ({ name: n.name, als: '__weiter_' + n.als }));
    const ziel = merkeImport(spez, 'namen', intern);
    for (const n of namen) { exporte.set(n.als, '__weiter_' + n.als); konstant.add(n.als); }
    const zeilen = (liste.match(/\n/g) || []).length;
    return `const { ${intern.map((n) => `${n.name}: ${n.als}`).join(', ')} } = __hole('${ziel}');` + '\n'.repeat(zeilen);
  });
  q = q.replace(/^export\s*\{([^}]*)\}\s*(from\s*['"][^'"]*['"])?\s*;?/gm, (_, liste, von) => {
    if (von) fehler(`${id}: 'export … from' wird nicht unterstützt`);
    for (const n of namensliste(liste.replace(/\n/g, ' '), id)) { exporte.set(n.als, n.name); konstant.add(n.als); }
    return '';
  });

  const rest = q.match(/^(import|export)\b.*$/m);
  if (rest) fehler(`${id}: nicht umgeschriebene Anweisung: ${rest[0].slice(0, 80)}`);

  return { id, code: q, importe, dynamisch, exporte, konstant, async: false };
}

/// oberstes await? Probe: lässt sich der Rumpf als gewöhnliche Funktion übersetzen?
function brauchtAsync(code) {
  try { new vm.Script(`(function () {\n${code}\n})`); return false; } catch (e) {
    try { new vm.Script(`(async function () {\n${code}\n})`); } catch (x) { throw new Fehler(String(x)); }
    return true;
  }
}

// MARK: Abhängigkeiten

function sammleModule() {
  const module = new Map();
  const reihenfolge = [];         // Abhängigkeiten zuerst (wie die Auswertung von ES-Modulen)
  const zustand = new Map();      // id → 'laeuft' | 'fertig'
  const kreise = [];
  const pfad = [];
  const dynamischeZiele = new Set();

  function besuche(id) {
    if (zustand.get(id) === 'fertig') return;
    if (zustand.get(id) === 'laeuft') { kreise.push([...pfad.slice(pfad.indexOf(id)), id]); return; }
    zustand.set(id, 'laeuft');
    pfad.push(id);
    let m = module.get(id);
    if (!m) {
      // fehlende Datei (nur über einen dynamischen Import erreichbar, siehe aufloesen)
      m = existsSync(join(WURZEL, id)) ? verarbeite(id)
        : { id, fehlt: true, code: '', importe: [], dynamisch: [], exporte: new Map(), konstant: new Set(), async: false };
      module.set(id, m);
    }
    for (const imp of m.importe) besuche(imp.ziel);
    for (const d of m.dynamisch) dynamischeZiele.add(d);
    pfad.pop();
    zustand.set(id, 'fertig');
    reihenfolge.push(id);
  }
  besuche(EINSTIEG);
  // dynamisch geladene Module (und ihre Abhängigkeiten), die nicht schon statisch dabei sind
  for (let neu = true; neu;) {
    neu = false;
    for (const d of [...dynamischeZiele].sort()) if (!zustand.has(d)) { besuche(d); neu = true; }
  }
  return { module, reihenfolge, kreise };
}

/// prüft Importnamen, zirkuläre Importe und oberstes await
function pruefeModule({ module, reihenfolge, kreise }) {
  for (const id of reihenfolge) {
    const m = module.get(id);
    if (m.fehlt) continue;
    for (const imp of m.importe) {
      if (!imp.namen) continue;
      const ziel = module.get(imp.ziel);
      for (const n of imp.namen) {
        if (!ziel.exporte.has(n.name)) fehler(`${id}: '${n.name}' wird von ${imp.ziel} nicht exportiert`);
      }
    }
    m.async = brauchtAsync(m.code);
    if (m.async && id !== EINSTIEG) fehler(`${id}: oberstes await ist nur in ${EINSTIEG} möglich`);
  }
  // zirkulär: der Import zurück darf nur Funktionen nennen (die sind beim Rücksprung schon da)
  for (const kreis of kreise) {
    const [von, nach] = [kreis[kreis.length - 2], kreis[kreis.length - 1]];
    const imp = module.get(von).importe.filter((i) => i.ziel === nach);
    for (const i of imp) {
      const namen = i.namen || [];
      const konst = namen.filter((n) => module.get(nach).konstant.has(n.name));
      if (konst.length || i.art === 'alles') {
        fehler(`zirkulärer Import ${kreis.join(' → ')}: ${konst.map((n) => n.name).join(', ') || '*'} ist keine Funktion`);
      }
    }
  }
}

// MARK: Bündel

function modulText(m) {
  if (m.fehlt) {
    return `// ── ${m.id} (fehlt beim Bau) ──\n__def[${JSON.stringify(m.id)}] = function () {\n` +
      `  throw new Error(${JSON.stringify(`Modul fehlt in der Stick-Fassung: ${m.id}`)});\n};\n`;
  }
  const getter = [...m.exporte].map(([aussen, innen]) => `${JSON.stringify(aussen)}: () => ${innen}`);
  const kopf = getter.length ? `__exportiere(__ns, { ${getter.join(', ')} });\n` : '';
  return `// ── ${m.id} ──\n__def[${JSON.stringify(m.id)}] = ${m.async ? 'async ' : ''}function (__ns, __hole) {\n'use strict';\n` +
    kopf + m.code.replace(/\s+$/, '') + '\n};\n';
}

function buendel(stand) {
  const teile = stand.reihenfolge.map((id) => modulText(stand.module.get(id)));
  return [
    '(function () {',
    "'use strict';",
    'const __def = Object.create(null);',
    'const __m = Object.create(null);',
    'function __exportiere(ns, getter) {',
    '  for (const name of Object.keys(getter)) Object.defineProperty(ns, name, { get: getter[name], enumerable: true });',
    '}',
    '/// liefert den Namensraum eines Moduls und führt es beim ersten Bedarf aus',
    'function __hole(id) {',
    '  if (id in __m) return __m[id];',
    '  const ns = Object.create(null);',
    "  Object.defineProperty(ns, Symbol.toStringTag, { value: 'Module' });",
    '  __m[id] = ns;',
    '  let r;',
    '  try { r = __def[id](ns, __hole); } catch (e) { delete __m[id]; throw e; }',
    "  if (r && typeof r.then === 'function') r.catch((e) => { console.error(e); });",
    '  return ns;',
    '}',
    ...teile,
    '// Namensräume für die Prüfung im Browser',
    "Object.defineProperty(window, 'werkstattModule', { value: __m });",
    `__hole(${JSON.stringify(EINSTIEG)});`,
    '})();',
  ].join('\n');
}

/// Inhalt für ein Inline-Element: Folgen, die das HTML-Element vorzeitig schließen würden, entschärfen
function sicherFuerHtml(text, tag) {
  if (tag === 'script') return text.replace(/<\/script/gi, '\\x3C/script').replace(/<!--/g, '\\x3C!--').replace(/<script/gi, '\\x3Cscript');
  return text.replace(/<\/style/gi, '<\\/style');
}

const MIME = { svg: 'image/svg+xml', png: 'image/png', woff2: 'font/woff2', woff: 'font/woff', ttf: 'font/ttf' };
const dataUrl = (p) => `data:${MIME[p.split('.').pop()] || 'application/octet-stream'};base64,${leseBytes(p).toString('base64')}`;

/// Verweise url(…) eines Stylesheets auf Dateien der App (z. B. die Schriften von KaTeX) → data:-URL
function cssMitDaten(text, pfad) {
  return text.replace(/url\(\s*(['"]?)([^'")]+)\1\s*\)/g, (ganz, _, ziel) => {
    if (/^(data:|#|[a-z]+:)/i.test(ziel)) return ganz;
    const id = posix.normalize(posix.join(posix.dirname(pfad), ziel.split(/[?#]/)[0]));
    if (id.startsWith('..') || !existsSync(join(WURZEL, id))) fehler(`${pfad}: Datei fehlt ('${ziel}')`);
    return `url(${dataUrl(id)})`;
  });
}

/// TT.MM.JJJJ
const alsDatum = (d) => `${String(d.getDate()).padStart(2, '0')}.${String(d.getMonth() + 1).padStart(2, '0')}.${d.getFullYear()}`;

/// Version aus `const VERSION = '…'` in js/app.js. Datum aus CHANGELOG.md („## 1.0.0 – 14.12.2026“), sonst der
/// jüngste Änderungstag der eingebauten Dateien – nie die Uhrzeit des Laufs (sonst wäre die Prüfung nie „aktuell“).
function versionUndDatum(dateien) {
  const v = (lies(EINSTIEG).match(/const VERSION = '([^']+)'/) || [])[1];
  if (!v) fehler(`${EINSTIEG}: const VERSION = '…' fehlt`);
  if (existsSync(join(WURZEL, 'CHANGELOG.md'))) {
    const esc = v.replace(/\./g, '\\.');
    const m = new RegExp(`^##\\s*${esc}\\s*[–-]\\s*(.+)$`, 'm').exec(lies('CHANGELOG.md'));
    if (m) return { v, datum: m[1].trim() };
  }
  const juengste = Math.max(...dateien.filter((p) => existsSync(join(WURZEL, p))).map((p) => statSync(join(WURZEL, p)).mtimeMs));
  return { v, datum: alsDatum(new Date(juengste)) };
}

/// alle Dateien aus daten/index.json, Schlüssel genau wie im Aufruf von ladeJson in js/app.js
function sammleDaten() {
  const leseJson = (p) => {
    if (!existsSync(join(WURZEL, p))) fehler(`${p} fehlt (steht in ${DATEN_INDEX})`);
    try { return JSON.parse(lies(p)); } catch (e) { fehler(`${p}: kein gültiges JSON (${e.message})`); }
  };
  const index = leseJson(DATEN_INDEX);
  const daten = { [DATEN_INDEX]: index };
  for (const [art, ordner] of [['szenarien', 'szenarien'], ['theorie', 'theorie']]) {
    if (!Array.isArray(index[art])) fehler(`${DATEN_INDEX}: Liste "${art}" fehlt`);
    for (const id of index[art]) {
      const p = `daten/${ordner}/${id}.json`;
      daten[p] = leseJson(p);
    }
  }
  return { daten, zahl: { szenarien: index.szenarien.length, theorie: index.theorie.length } };
}

/// Daten als Skript: JSON ist gültiges JavaScript; „<“ als \u003c macht </script und <!-- unschädlich
function datenSkript(daten) {
  const json = JSON.stringify(daten).replace(/</g, '\\u003c').replace(/[\u2028\u2029]/g, (z) => '\\u' + z.charCodeAt(0).toString(16));
  return `globalThis.__WERKSTATT_STICK = true;\nglobalThis.__WERKSTATT_DATEN = ${json};`;
}

function baueHtml() {
  const stand = sammleModule();
  pruefeModule(stand);
  const { daten, zahl } = sammleDaten();
  let html = lies('index.html').replace(/\r\n/g, '\n');

  // Webschriften (preconnect und Stylesheet) entfallen – die Ersatzschriften im CSS greifen
  html = html.replace(/^[ \t]*<link\b[^>]*\bhref="https?:\/\/fonts\.(?:googleapis|gstatic)\.com[^"]*"[^>]*>\n/gm, '');
  // Hinweise für Suchdienste (<meta name="…:search">) gehören nicht auf den Stick
  html = html.replace(/^[ \t]*<meta name="[\w-]+:search"[^>]*>\n/gm, '');
  // Manifest, Symbole für den Startbildschirm entfallen; Symbole des Tabs als data:-URL
  html = html.replace(/^[ \t]*<link rel="manifest"[^>]*>\n/m, '');
  html = html.replace(/^[ \t]*<link rel="apple-touch-icon"[^>]*>\n/m, '');
  html = html.replace(/(<link rel="icon"[^>]*href=")([^"]+)(")/g, (_, a, p, b) => a + dataUrl(p) + b);
  // Stylesheets der App inline (fehlende oder leere Datei: Hinweis bzw. nichts)
  const stile = [];
  html = html.replace(/^([ \t]*)<link rel="stylesheet" href="([^"]+)">\n/gm, (_, einzug, p) => {
    if (/^[a-z]+:/i.test(p)) fehler(`index.html: Stylesheet aus dem Netz ('${p}')`);
    if (!existsSync(join(WURZEL, p))) { warne(`index.html: ${p} fehlt – ausgelassen`); return ''; }
    stile.push(p);
    const text = lies(p).replace(/\r\n/g, '\n').replace(/\s+$/, '');
    if (!text) return '';
    return `${einzug}<style>/* ${p} */\n${sicherFuerHtml(cssMitDaten(text, p), 'style')}\n${einzug}</style>\n`;
  });
  // Modul-Skript → zwei klassische Skripte am Ende von <body> (dann steht das DOM schon): Daten, dann Bündel
  const skriptTag = /^[ \t]*<script type="module" src="([^"]+)"><\/script>\n/m;
  const m = skriptTag.exec(html);
  if (!m || m[1] !== EINSTIEG) fehler(`index.html: <script type="module" src="${EINSTIEG}"> fehlt`);
  html = html.replace(skriptTag, '');
  const skript = sicherFuerHtml(buendel(stand), 'script');
  if (!html.includes('</body>')) fehler('index.html: </body> fehlt');
  html = html.replace('</body>', () => `<script>\n${datenSkript(daten)}\n</script>\n<script>\n${skript}\n</script>\n</body>`);

  const quellen = ['index.html', ...stile, ...Object.keys(daten), ...stand.reihenfolge.filter((id) => !stand.module.get(id).fehlt)];
  const { v, datum } = versionUndDatum(quellen);
  html = html.replace(/^<!doctype html>\n/i, (d) => `${d}<!-- Werkstatt Smarthome Smartbuilding ${v} · Stick-Fassung · ${datum} -->\n`);
  return { html, stand, v, datum, zahl };
}

// MARK: Prüfung des Ergebnisses

function pruefeHtml(html, stand) {
  const probleme = [];
  if (/type="module"/.test(html)) probleme.push('type="module" ist noch enthalten');
  if (/<link[^>]+rel="(manifest|stylesheet|preconnect)"/.test(html)) probleme.push('Manifest-, Stylesheet- oder preconnect-Verweis ist noch enthalten');
  for (const m of html.matchAll(/<(?:link|script|img)\b[^>]*\b(?:href|src)="([^"]+)"/g)) {
    if (!m[1].startsWith('data:')) probleme.push(`Verweis auf eine Datei: ${m[1]}`);
  }
  if (/\bhttps?:\/\/(?!www\.w3\.org\/)/.test(html.replace(/<script>[\s\S]*?\n<\/script>/g, ''))) probleme.push('Adresse ins Internet im HTML');
  // beide Skripte müssen sich übersetzen lassen (Daten zuerst, dann das Bündel)
  const skripte = [...html.matchAll(/<script>\n([\s\S]*?)\n<\/script>/g)].map((x) => x[1]);
  if (skripte.length !== 2) probleme.push(`2 Skripte erwartet, ${skripte.length} gefunden`);
  for (const [i, s] of skripte.entries()) {
    try { new vm.Script(s, { filename: i ? 'buendel.js' : 'daten.js' }); } catch (e) { probleme.push(`Skript ${i + 1} lässt sich nicht übersetzen: ${e.message}`); }
  }
  if ((html.match(/<\/script>/gi) || []).length !== 2) probleme.push('nicht genau zwei </script>');
  if (skripte[0]) {
    // Daten-Skript ausführen: liefert es dieselben Daten wie die Dateien?
    const umg = { globalThis: {} };
    umg.globalThis = umg;
    try {
      vm.runInNewContext(skripte[0], umg);
      if (umg.__WERKSTATT_STICK !== true) probleme.push('__WERKSTATT_STICK fehlt');
      const { daten } = sammleDaten();
      if (JSON.stringify(umg.__WERKSTATT_DATEN) !== JSON.stringify(daten)) probleme.push('Daten im Skript weichen von den Dateien ab');
    } catch (e) { probleme.push('Daten-Skript läuft nicht: ' + e.message); }
  }
  const fehlend = stand.reihenfolge.filter((id) => !html.includes(`__def[${JSON.stringify(id)}]`));
  if (fehlend.length) probleme.push('Module fehlen: ' + fehlend.join(', '));
  return probleme;
}

// MARK: Ablauf

function kopiereNach(ordner, html) {
  const ziel = join(resolve(ordner), ZIEL_ORDNER);
  mkdirSync(ziel, { recursive: true });
  writeFileSync(join(ziel, ZIEL_NAME), html);
  // LIESMICH für Windows-Editoren: Zeilenenden CRLF, UTF-8 mit BOM
  if (existsSync(join(WURZEL, LIESMICH))) {
    const text = lies(LIESMICH).replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').replace(/\n/g, '\r\n');
    writeFileSync(join(ziel, 'LIESMICH.txt'), '\uFEFF' + text);
  } else warne(`${LIESMICH} fehlt – nicht kopiert`);
  // Handbücher (Deutsch, Französisch) liegen neben der Werkstatt, damit sie mit auf den Stick kommen
  const hb = join(WURZEL, 'handbuch');
  let n = 0;
  if (existsSync(hb)) for (const f of readdirSync(hb)) if (f.toLowerCase().endsWith('.pdf')) { copyFileSync(join(hb, f), join(ziel, f)); n++; }
  console.log(`kopiert nach ${ziel}` + (n ? ` (mit ${n} Handbuch-PDF)` : ''));
}

try {
  const { html, stand, v, datum, zahl } = baueHtml();
  const probleme = pruefeHtml(html, stand);
  if (probleme.length) { console.log('Stick-Fassung fehlerhaft:\n  ' + probleme.join('\n  ')); process.exit(1); }
  const groesse = `${(Buffer.byteLength(html) / 1024).toFixed(0)} KiB`;
  const info = `${stand.reihenfolge.length} Module, ${zahl.szenarien} Szenarien, ${zahl.theorie} Theorie-Felder, ${groesse}, Version ${v} (${datum})`;
  const pfad = join(WURZEL, ZIEL_HTML);
  for (const w of warnungen) console.warn('Warnung: ' + w);

  if (argumente.includes('--schreiben')) {
    mkdirSync(dirname(pfad), { recursive: true });
    writeFileSync(pfad, html);
    console.log(`${ZIEL_HTML} geschrieben: ${info}`);
  } else if (!existsSync(pfad) || readFileSync(pfad, 'utf8') !== html) {
    console.log(`${ZIEL_HTML} ist nicht aktuell – neu erzeugen mit: node werkzeug/stick.mjs --schreiben`);
    process.exit(1);
  } else {
    console.log(`${ZIEL_HTML}: aktuell – ${info}`);
  }
  if (stand.kreise.length) console.log('zirkuläre Importe (nur Funktionen, sicher):\n  ' + stand.kreise.map((k) => k.join(' → ')).join('\n  '));

  const ziel = wert('--ziel');
  if (ziel) kopiereNach(ziel, html);
} catch (e) {
  if (e instanceof Fehler) { console.log('Stick-Fassung: ' + e.message); process.exit(1); }
  throw e;
}
