// Kleine Ablage im Browser (localStorage) für den Zugang. Alle Schlüssel bekommen einen eigenen Vorsatz, weil sich
// alle Seiten unter temmchen.github.io denselben Speicher teilen. Ohne localStorage (privates Fenster, Tests)
// wird im Arbeitsspeicher abgelegt.
// Werkstatt: eigener Vorsatz (seit Dienst 1.3.0, Zugänge je Software). Zeichen, Anfrage, Antrag und Gerätekennung der
// Werkbank Elektrotechnik (gleicher Ursprung https://temmchen.github.io) sind hier unsichtbar: Ein Zugang der Werkbank
// öffnet die Werkstatt nicht, auch nicht „offline frei“. Nur die Verwaltungssitzung der Lehrkraft (Freigabeseite der
// Werkbank) wird aus dem Vorsatz der Werkbank gelesen (`lesenWerkbank`), weil die Lehrkraft alles verwalten darf.
const VORSATZ = 'smarthome-werkstatt.zugang.';
const VORSATZ_WERKBANK = 'werkbank-elektrotechnik.zugang.';
const ersatz = new Map();

function speicher() {
  try { return globalThis.localStorage || null; } catch { return null; }
}

export function lesen(name) {
  const s = speicher();
  let roh = null;
  try { roh = s ? s.getItem(VORSATZ + name) : ersatz.get(name) ?? null; } catch { roh = ersatz.get(name) ?? null; }
  if (roh === null || roh === undefined) return null;
  try { return JSON.parse(roh); } catch { return null; }
}

/** Nur lesen, aus der Ablage der Werkbank Elektrotechnik (für die Verwaltungssitzung der Freigabeseite). */
export function lesenWerkbank(name) {
  const st = speicher();
  let roh = null;
  try { roh = st ? st.getItem(VORSATZ_WERKBANK + name) : null; } catch { roh = null; }
  if (roh === null || roh === undefined) return null;
  try { return JSON.parse(roh); } catch { return null; }
}

export function schreiben(name, wert) {
  const roh = JSON.stringify(wert);
  const s = speicher();
  try { if (s) { s.setItem(VORSATZ + name, roh); return; } } catch { /* voll oder gesperrt */ }
  ersatz.set(name, roh);
}

export function entfernen(name) {
  const s = speicher();
  try { if (s) s.removeItem(VORSATZ + name); } catch { /* egal */ }
  ersatz.delete(name);
}

/** Zufällige Kennung (128 Bit, base64url) – z. B. die Gerätekennung. */
export function zufallsKennung() {
  const b = new Uint8Array(16);
  crypto.getRandomValues(b);
  let s = '';
  for (const x of b) s += String.fromCharCode(x);
  return btoa(s).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
}

/** Gerätekennung: einmal erzeugt, bleibt auf diesem Gerät (nur zum Wiedererkennen derselben Anfrage). */
export function geraeteKennung() {
  let k = lesen('geraet');
  if (typeof k !== 'string' || !/^[A-Za-z0-9_-]{22}$/.test(k)) {
    k = zufallsKennung();
    schreiben('geraet', k);
  }
  return k;
}
