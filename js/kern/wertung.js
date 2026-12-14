// Wertung ohne Oberfläche: Modell einer Station, Prüfen, Zusammenzählen.

export const FELDER = ['sensorik', 'aktorik', 'gewerke', 'regelung', 'signale', 'osi', 'netz', 'medien', 'bus', 'energie', 'sicherheit'];
export const REGELKREIS = ['w', 'e', 'regler', 'y', 'stellglied', 'strecke', 'z', 'x', 'messglied'];

const liste = v => (v == null ? [] : Array.isArray(v) ? v : [v]);

/** Einheitliches Lege-Modell für zuordnen, plan und reihenfolge. */
export function legeModell(st) {
  if (st.art === 'zuordnen') {
    return { einzel: false, ziele: st.ziele, karten: st.karten.map(k => ({ id: k.id, t: k.t, soll: liste(k.ziel), warum: k.warum })) };
  }
  if (st.art === 'plan') {
    const ziele = st.plan.vorlage === 'regelkreis' ? REGELKREIS.map(id => ({ id })) : st.plan.plaetze;
    return { einzel: true, ziele, karten: st.karten.map(k => ({ id: k.id, t: k.t, soll: liste(k.platz), warum: k.warum })) };
  }
  if (st.art === 'reihenfolge') {
    return {
      einzel: true,
      ziele: st.glieder.map((g, i) => ({ id: 'p' + i, t: String(i + 1) })),
      karten: st.glieder.map((g, i) => ({ id: g.id, t: g.t, soll: ['p' + i], warum: st.warum })),
    };
  }
  return null;
}

/** Punkte einer Station. */
export function punkteVon(st) {
  return (st.karten || st.glieder || st.fragen || []).length;
}

/** Lege-Station prüfen: lage = { kartenId: zielId }. Liefert { r, g, falsch: [kartenId] }. */
export function pruefeLage(modell, lage) {
  const falsch = [];
  for (const k of modell.karten) {
    const ist = lage[k.id] ?? null;
    const ok = k.soll.length === 0 ? ist == null : k.soll.includes(ist);
    if (!ok) falsch.push(k.id);
  }
  return { r: modell.karten.length - falsch.length, g: modell.karten.length, falsch };
}

/** Eine Auswahlfrage: wahl = Liste gewählter Indizes. Nur die genau richtige Auswahl zählt. */
export function frageRichtig(f, wahl) {
  const soll = liste(f.r).slice().sort();
  const ist = [...new Set(wahl)].sort();
  return soll.length === ist.length && soll.every((v, i) => v === ist[i]);
}

export function pruefeFragen(fragen, antworten) {
  const falsch = fragen.filter(f => !frageRichtig(f, antworten[f.id] || [])).map(f => f.id);
  return { r: fragen.length - falsch.length, g: fragen.length, falsch };
}

export const prozent = (r, g) => (g ? Math.round((100 * r) / g) : null);

/**
 * Gesamtbild aus den gespeicherten Ergebnissen.
 * erg.st = { "<szenario>/<station>": { r, g, falsch, zeit } } (erster Versuch), erg.th = { "<frageId>": 0|1 }.
 */
export function auswertung(daten, erg) {
  const leer = () => ({ r: 0, g: 0, offen: 0 });
  const felder = Object.fromEntries(FELDER.map(f => [f, leer()]));
  const welten = { home: leer(), building: leer(), regelung: leer(), theorie: leer() };
  const gesamt = leer();
  const zaehle = (ziel, r, g) => { ziel.r += r; ziel.g += g; };
  const szenarien = daten.szenarien.map(s => {
    const z = { id: s.id, r: 0, g: 0, fertig: 0, anzahl: s.stationen.length, punkte: 0 };
    for (const st of s.stationen) {
      const p = punkteVon(st);
      z.punkte += p;
      const e = erg.st[s.id + '/' + st.id];
      if (!e) { felder[st.feld].offen += p; welten[s.welt].offen += p; gesamt.offen += p; continue; }
      z.fertig++; zaehle(z, e.r, e.g);
      zaehle(felder[st.feld], e.r, e.g); zaehle(welten[s.welt], e.r, e.g); zaehle(gesamt, e.r, e.g);
    }
    return z;
  });
  const themen = daten.theorie.map(t => {
    const z = { id: t.id, r: 0, g: 0, anzahl: t.fragen.length };
    for (const f of t.fragen) {
      const e = erg.th[f.id];
      if (e == null) { felder[t.feld].offen++; welten.theorie.offen++; gesamt.offen++; continue; }
      zaehle(z, e, 1); zaehle(felder[t.feld], e, 1); zaehle(welten.theorie, e, 1); zaehle(gesamt, e, 1);
    }
    return z;
  });
  return { gesamt, felder, welten, szenarien, themen };
}

/** Mischen (Fisher-Yates). */
export function mische(arr, zufall = Math.random) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(zufall() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
