// Kleine Ablage im Browser (localStorage) für den Zugang. Alle Schlüssel bekommen einen eigenen Vorsatz, weil sich
// alle Seiten unter temmchen.github.io denselben Speicher teilen. Ohne localStorage (privates Fenster, Tests)
// wird im Arbeitsspeicher abgelegt.
// Werkstatt: bewusst derselbe Vorsatz wie die Werkbank Elektrotechnik – wer dort zugelassen ist (gleicher Ursprung
// https://temmchen.github.io), ist es auch hier, und die Sitzung der Freigabeseite ist hier lesbar.
const VORSATZ = 'werkbank-elektrotechnik.zugang.';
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
