// Passkeys im Browser (WebAuthn): Optionen vom Server in Browser-Form bringen und die Antwort als JSON zurückgeben.
// Ohne Paket. Die Prüfung macht der Server (server/src/webauthn.js).
import { rufe } from './api.js';

const nachBytes = (text) => {
  const s = text.replaceAll('-', '+').replaceAll('_', '/');
  return Uint8Array.from(atob(s + '='.repeat((4 - (s.length % 4)) % 4)), (c) => c.charCodeAt(0));
};
const nachText = (puffer) => {
  let s = '';
  for (const b of new Uint8Array(puffer)) s += String.fromCharCode(b);
  return btoa(s).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
};

export function passkeysMoeglich() {
  return typeof globalThis.PublicKeyCredential === 'function' && !!globalThis.navigator?.credentials;
}

async function erzeugen(o) {
  const c = await navigator.credentials.create({
    publicKey: {
      ...o,
      challenge: nachBytes(o.challenge),
      user: { ...o.user, id: nachBytes(o.user.id) },
      excludeCredentials: (o.excludeCredentials || []).map((x) => ({ ...x, id: nachBytes(x.id) })),
    },
  });
  return {
    id: c.id, rawId: nachText(c.rawId), type: c.type,
    response: {
      clientDataJSON: nachText(c.response.clientDataJSON),
      attestationObject: nachText(c.response.attestationObject),
    },
  };
}

async function holen(o) {
  const c = await navigator.credentials.get({
    publicKey: {
      ...o,
      challenge: nachBytes(o.challenge),
      allowCredentials: (o.allowCredentials || []).map((x) => ({ ...x, id: nachBytes(x.id) })),
    },
  });
  return {
    id: c.id, rawId: nachText(c.rawId), type: c.type,
    response: {
      clientDataJSON: nachText(c.response.clientDataJSON),
      authenticatorData: nachText(c.response.authenticatorData),
      signature: nachText(c.response.signature),
      userHandle: c.response.userHandle ? nachText(c.response.userHandle) : null,
    },
  };
}

/**
 * Anmelden mit Passkey. Liefert { sitzung, sitzungBis, zeichen, bis } oder { fehler }.
 * Fehler 'abbruch' = vom Benutzer abgebrochen oder kein passender Passkey.
 */
export async function passkeyAnmelden(fetchFn, server) {
  if (!passkeysMoeglich()) return { fehler: 'passkeyFehlt' };
  const o = await rufe(fetchFn, server, '/api/passkey/anmelden/optionen', {});
  if (o.status !== 200) return { fehler: o.daten.fehler || 'fehler' };
  let antwort;
  try { antwort = await holen(o.daten.optionen); } catch { return { fehler: 'passkeyAbbruch' }; }
  const r = await rufe(fetchFn, server, '/api/passkey/anmelden', { vorgang: o.daten.vorgang, antwort });
  if (r.status !== 200) return { fehler: r.daten.fehler === 'passkey' ? 'passkeyAbbruch' : r.daten.fehler || 'fehler' };
  return r.daten;
}

/** Passkey einrichten: erster mit Einrichtungscode, weitere mit Sitzung. */
export async function passkeyEinrichten(fetchFn, server, { einrichtung, sitzung } = {}) {
  if (!passkeysMoeglich()) return { fehler: 'passkeyFehlt' };
  const o = await rufe(fetchFn, server, '/api/passkey/registrieren/optionen', einrichtung ? { einrichtung } : {}, { token: sitzung });
  if (o.status !== 200) return { fehler: o.daten.fehler || 'fehler' };
  let antwort;
  try { antwort = await erzeugen(o.daten.optionen); } catch { return { fehler: 'passkeyAbbruch' }; }
  const r = await rufe(fetchFn, server, '/api/passkey/registrieren', { vorgang: o.daten.vorgang, antwort });
  if (r.status !== 200) return { fehler: r.daten.fehler === 'passkey' ? 'passkeyAbbruch' : r.daten.fehler || 'fehler' };
  return r.daten;
}
