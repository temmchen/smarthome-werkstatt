#!/usr/bin/env node
// Mechanische Prüfung aller Daten gegen docs/SCHEMA.md. Gibt nur Befunde aus.
//   node werkzeug/pruefen.mjs            Befunde (Fehler); Ende mit 1, wenn es welche gibt
//   node werkzeug/pruefen.mjs --fr       zusätzlich fehlende französische Texte melden
//   node werkzeug/pruefen.mjs --index    daten/index.json neu schreiben
//   node werkzeug/pruefen.mjs <datei…>   nur diese Dateien
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join, basename } from 'node:path';
import { fileURLToPath } from 'node:url';

const WURZEL = join(dirname(fileURLToPath(import.meta.url)), '..');
const arg = process.argv.slice(2);
const MIT_FR = arg.includes('--fr');
const dateien = arg.filter(a => !a.startsWith('--'));
const FELDER = ['sensorik', 'aktorik', 'gewerke', 'regelung', 'signale', 'osi', 'netz', 'medien', 'bus', 'energie', 'sicherheit'];
const REGELKREIS = ['w', 'e', 'regler', 'y', 'stellglied', 'strecke', 'z', 'x', 'messglied'];
const RAUMART = ['raum', 'aussen', 'technik', 'wasser', 'geraet'];
const LINIENART = ['bus', 'lan', 'lwl', 'funk', 'rohr', 'strom', 'signal'];

const befunde = [];
let ort = '';
const fehler = m => befunde.push(`${ort}: ${m}`);
let frFehlt = 0;

function text(t, was, { pflicht = true, max = 0 } = {}) {
  if (t == null) { if (pflicht) fehler(`${was} fehlt`); return; }
  if (typeof t === 'string') { if (!t.trim()) fehler(`${was} leer`); if (max && t.length > max) fehler(`${was} länger als ${max} Zeichen: „${t}“`); return; }
  if (typeof t !== 'object' || typeof t.de !== 'string' || !t.de.trim()) { fehler(`${was}: kein Text (de)`); return; }
  if (max && t.de.length > max) fehler(`${was} länger als ${max} Zeichen: „${t.de}“`);
  if (typeof t.fr !== 'string' || !t.fr.trim()) { frFehlt++; if (MIT_FR) fehler(`${was}: fr fehlt`); }
  else if (max && t.fr.length > Math.round(max * 1.7)) fehler(`${was} (fr) länger als ${Math.round(max * 1.7)} Zeichen: „${t.fr}“`);
  if (/[<>]|\*\*|\\[a-z]/i.test(t.de)) fehler(`${was}: Auszeichnung im Text`);
}
const liste = v => (v == null ? [] : Array.isArray(v) ? v : [v]);
function eindeutig(arr, was) {
  const s = new Set();
  for (const e of arr) { if (!e || typeof e.id !== 'string') { fehler(`${was}: Eintrag ohne id`); continue; } if (s.has(e.id)) fehler(`${was}: id „${e.id}“ doppelt`); s.add(e.id); }
  return s;
}

function frage(f, alleIds) {
  const vor = ort; ort = `${vor} › ${f.id}`;
  if (alleIds) { if (alleIds.has(f.id)) fehler('Frage-id doppelt'); alleIds.add(f.id); }
  text(f.f, 'f'); text(f.e, 'e'); text(f.daten, 'daten', { pflicht: false });
  bild(f.bild, 'bild');
  if (!Array.isArray(f.a) || f.a.length < 3 || f.a.length > 5) fehler('a: 3 bis 5 Antworten nötig');
  else {
    f.a.forEach((a, i) => text(a, `a[${i}]`));
    const de = f.a.map(a => (typeof a === 'string' ? a : a?.de));
    if (new Set(de).size !== de.length) fehler('a: gleiche Antwort zweimal');
    const r = liste(f.r);
    if (!r.length) fehler('r fehlt');
    for (const i of r) if (!Number.isInteger(i) || i < 0 || i >= f.a.length) fehler(`r: Index ${i} ungültig`);
    if (new Set(r).size !== r.length) fehler('r: Index doppelt');
    if (r.length === f.a.length) fehler('r: alle Antworten richtig');
  }
  ort = vor;
}

// Verläufe und Kennlinien (js/kern/kurve.js): bekannte Art, Pflichtfelder, Texte zweisprachig
const BILDART = ['regelkreis', 'sprungantwort', 'kennlinie'];
const REGLERTYP = ['P', 'I', 'PI', 'PD', 'PID', 'ZWEIPUNKT', 'DREIPUNKT'];
const STRECKENTYP = ['p', 'pt1', 'pt2', 'i', 'itt', 'tt'];
const punktliste = p => Array.isArray(p) && p.length >= 2 && p.every(q => Array.isArray(q) && q.length === 2 && q.every(Number.isFinite));
function bildText(t, was) {
  // eine bloße Einheit (z. B. „%“, „°C“, „lx“) darf einsprachig sein, jeder Text mit Wörtern braucht de und fr
  if (typeof t === 'string' && (/\s/.test(t) || t.length > 4) && /[A-Za-zÄÖÜäöüß]/.test(t)) { fehler(`${was}: nicht zweisprachig („${t}“)`); return; }
  text(t, was, { pflicht: false });
}
function bild(b, wo) {
  if (b == null) return;
  const vor = ort; ort = `${vor} › ${wo}`;
  if (typeof b !== 'object' || Array.isArray(b)) { fehler('bild: kein Objekt'); ort = vor; return; }
  if (!BILDART.includes(b.art)) fehler(`bild.art „${b.art}“ unbekannt`);
  if (b.dauer != null && !(Number.isFinite(b.dauer) && b.dauer > 0)) fehler('bild.dauer ungültig');
  if (b.art === 'regelkreis') {
    if (!b.regler || !REGLERTYP.includes(String(b.regler.typ || '').toUpperCase())) fehler(`bild.regler.typ „${b.regler?.typ}“ unbekannt`);
    if (!b.strecke || !STRECKENTYP.includes(String(b.strecke.typ || 'pt1').toLowerCase())) fehler(`bild.strecke fehlt oder typ „${b.strecke?.typ}“ unbekannt`);
    if (b.stoer && !Number.isFinite(b.stoer.t)) fehler('bild.stoer.t fehlt');
    if (b.rechts && !Array.isArray(b.rechts)) fehler('bild.rechts: Liste erwartet');
  } else if (b.art === 'sprungantwort') {
    const typ = String(b.glied?.typ || '');
    if (!b.glied || !(STRECKENTYP.includes(typ.toLowerCase()) || REGLERTYP.includes(typ.toUpperCase()))) fehler(`bild.glied fehlt oder typ „${typ}“ unbekannt`);
  } else if (b.art === 'kennlinie') {
    if (!punktliste(b.punkte)) fehler('bild.punkte: mindestens zwei Paare [x, y] nötig');
    if (b.punkte2 != null && !punktliste(b.punkte2)) fehler('bild.punkte2 ungültig');
  }
  for (const k of ['xmarken', 'ymarken']) if (b[k] != null && !(Array.isArray(b[k]) && b[k].every(Number.isFinite))) fehler(`bild.${k}: Zahlenliste erwartet`);
  for (const k of ['t', 'xachse', 'yachse', 'y2achse', 'name1', 'name2']) bildText(b[k], `bild.${k}`);
  (b.hilfslinien || []).forEach((h, i) => { if (!Number.isFinite(h.y) && !Number.isFinite(h.x)) fehler(`bild.hilfslinien[${i}]: x oder y fehlt`); bildText(h.name, `bild.hilfslinien[${i}].name`); });
  (b.marken || []).forEach((m, i) => { if (!Number.isFinite(m.x) || !Number.isFinite(m.y)) fehler(`bild.marken[${i}]: Ort fehlt`); bildText(m.t, `bild.marken[${i}].t`); });
  ort = vor;
}

function plan(st) {
  const p = st.plan;
  if (!p || typeof p !== 'object') return fehler('plan fehlt');
  let plaetze;
  if (p.vorlage) {
    if (p.vorlage !== 'regelkreis') return fehler(`plan.vorlage „${p.vorlage}“ unbekannt`);
    plaetze = new Set(REGELKREIS);
    const belegt = new Set(st.karten.flatMap(k => liste(k.platz)));
    for (const id of REGELKREIS) if (!belegt.has(id)) fehler(`Regelkreis: Platz „${id}“ hat keine Karte`);
  } else {
    const b = p.b || 1000, h = p.h || 600;
    for (const [i, r] of (p.raeume || []).entries()) {
      if (![r.x, r.y, r.w, r.h].every(Number.isFinite)) fehler(`raeume[${i}]: Maße fehlen`);
      else if (r.x < 0 || r.y < 0 || r.x + r.w > b || r.y + r.h > h) fehler(`raeume[${i}] ragt aus dem Plan`);
      if (r.art && !RAUMART.includes(r.art)) fehler(`raeume[${i}].art „${r.art}“ unbekannt`);
      text(r.t, `raeume[${i}].t`, { pflicht: false });
    }
    for (const [i, l] of (p.linien || []).entries()) {
      if (!LINIENART.includes(l.art)) fehler(`linien[${i}].art „${l.art}“ unbekannt`);
      if (!Array.isArray(l.p) || l.p.length < 2 || !l.p.every(q => Array.isArray(q) && q.length === 2 && q.every(Number.isFinite))) fehler(`linien[${i}].p ungültig`);
      text(l.t, `linien[${i}].t`, { pflicht: false });
    }
    for (const [i, t] of (p.texte || []).entries()) { if (!Number.isFinite(t.x) || !Number.isFinite(t.y)) fehler(`texte[${i}]: Ort fehlt`); text(t.t, `texte[${i}].t`); }
    const pl = p.plaetze || [];
    plaetze = eindeutig(pl, 'plaetze');
    if (pl.length < 4 || pl.length > 14) fehler(`plaetze: ${pl.length} (4 bis 14 erlaubt)`);
    for (const a of pl) {
      if (!Number.isFinite(a.x) || !Number.isFinite(a.y)) { fehler(`Platz ${a.id}: Ort fehlt`); continue; }
      if (a.x - 80 < 0 || a.x + 80 > b || a.y - 28 < 0 || a.y + 28 > h) fehler(`Platz ${a.id} ragt aus dem Plan`);
      text(a.t, `Platz ${a.id}.t`, { pflicht: false, max: 22 });
      for (const c of pl) if (c !== a && a.id < c.id && Math.abs(a.x - c.x) < 170 && Math.abs(a.y - c.y) < 62) fehler(`Plätze ${a.id} und ${c.id} überlappen`);
    }
    const belegt = new Set(st.karten.flatMap(k => liste(k.platz)));
    for (const id of plaetze) if (!belegt.has(id)) fehler(`Platz „${id}“ hat keine Karte`);
  }
  for (const k of st.karten) for (const z of liste(k.platz)) if (!plaetze.has(z)) fehler(`Karte ${k.id}: Platz „${z}“ gibt es nicht`);
}

function station(st) {
  text(st.titel, 'titel'); text(st.auftrag, 'auftrag'); text(st.hinweis, 'hinweis', { pflicht: false });
  if (!FELDER.includes(st.feld)) fehler(`feld „${st.feld}“ unbekannt`);
  bild(st.bild, 'bild');
  if (st.art === 'zuordnen') {
    const ziele = eindeutig(st.ziele || [], 'ziele');
    if (ziele.size < 2) fehler('zu wenige Ziele');
    (st.ziele || []).forEach(z => { text(z.t, `Ziel ${z.id}.t`); bild(z.bild, `Ziel ${z.id}.bild`); });
    eindeutig(st.karten || [], 'karten');
    if ((st.karten || []).length < 5) fehler('zu wenige Karten');
    for (const k of st.karten || []) {
      text(k.t, `Karte ${k.id}.t`, { max: 96 }); text(k.warum, `Karte ${k.id}.warum`);
      if (!('ziel' in k)) fehler(`Karte ${k.id}: ziel fehlt`);
      for (const z of liste(k.ziel)) if (!ziele.has(z)) fehler(`Karte ${k.id}: Ziel „${z}“ gibt es nicht`);
    }
    if (st.layout && !['spalten', 'stapel'].includes(st.layout)) fehler(`layout „${st.layout}“ unbekannt`);
  } else if (st.art === 'plan') {
    eindeutig(st.karten || [], 'karten');
    for (const k of st.karten || []) { text(k.t, `Karte ${k.id}.t`, { max: 26 }); text(k.warum, `Karte ${k.id}.warum`); if (!('platz' in k)) fehler(`Karte ${k.id}: platz fehlt`); }
    if (Array.isArray(st.karten)) plan(st);
  } else if (st.art === 'reihenfolge') {
    eindeutig(st.glieder || [], 'glieder');
    if ((st.glieder || []).length < 4 || st.glieder.length > 8) fehler('glieder: 4 bis 8 nötig');
    (st.glieder || []).forEach(g => text(g.t, `Glied ${g.id}.t`, { max: 26 }));
    text(st.warum, 'warum');
  } else if (st.art === 'mc') {
    eindeutig(st.fragen || [], 'fragen');
    if ((st.fragen || []).length < 3) fehler('zu wenige Fragen');
    (st.fragen || []).forEach(f => frage(f));
  } else fehler(`art „${st.art}“ unbekannt`);
}

function lies(pfad) {
  try { return JSON.parse(readFileSync(pfad, 'utf8')); }
  catch (e) { ort = basename(pfad); fehler(`kein gültiges JSON (${e.message})`); return null; }
}

const szDir = join(WURZEL, 'daten/szenarien'), thDir = join(WURZEL, 'daten/theorie');
const json = d => readdirSync(d).filter(f => f.endsWith('.json')).sort();
const nur = f => !dateien.length || dateien.some(d => basename(d) === f);
const szenarien = [], theorie = [], frageIds = new Set();
let punkte = 0, stationen = 0, fragen = 0;

for (const f of json(szDir)) {
  const s = lies(join(szDir, f)); if (!s) continue;
  szenarien.push(f.replace(/\.json$/, ''));
  if (!nur(f)) continue;
  ort = f;
  if (s.id !== f.replace(/\.json$/, '')) fehler(`id „${s.id}“ passt nicht zum Dateinamen`);
  if (!['home', 'building', 'regelung'].includes(s.welt)) fehler(`welt „${s.welt}“ unbekannt`);
  text(s.titel, 'titel'); text(s.kurz, 'kurz'); text(s.lage, 'lage');
  (s.eckdaten || []).forEach((e, i) => { text(e.k, `eckdaten[${i}].k`); text(e.v, `eckdaten[${i}].v`); });
  bild(s.bild, 'bild');
  eindeutig(s.stationen || [], 'stationen');
  for (const st of s.stationen || []) {
    ort = `${f} › ${st.id}`; station(st); stationen++;
    punkte += (st.karten || st.glieder || st.fragen || []).length;
  }
}
for (const f of json(thDir)) {
  const t = lies(join(thDir, f)); if (!t) continue;
  theorie.push(f.replace(/\.json$/, ''));
  if (!nur(f)) continue;
  ort = f;
  if (t.id !== f.replace(/\.json$/, '')) fehler(`id „${t.id}“ passt nicht zum Dateinamen`);
  if (!FELDER.includes(t.feld)) fehler(`feld „${t.feld}“ unbekannt`);
  text(t.titel, 'titel'); text(t.kurz, 'kurz');
  for (const q of t.fragen || []) { ort = f; if (![1, 2, 3].includes(q.stufe)) fehler(`${q.id}: stufe fehlt`); frage(q, frageIds); fragen++; }
}

if (arg.includes('--index')) {
  writeFileSync(join(WURZEL, 'daten/index.json'), JSON.stringify({ szenarien, theorie }, null, 2) + '\n');
}
for (const b of befunde) console.log(b);
console.log(`${befunde.length} Befunde · ${szenarien.length} Szenarien, ${stationen} Stationen, ${punkte} Punkte · ${theorie.length} Themen, ${fragen} Fragen · ${frFehlt} Texte ohne fr`);
process.exit(befunde.length ? 1 : 0);
