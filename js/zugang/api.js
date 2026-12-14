// Aufrufe an den Zugangs-Server und Laden von shared/zugang.json.

export class NetzFehler extends Error {}

/** Hosts, auf denen das Tor gilt, wenn shared/zugang.json keine Liste nennt. */
export const STANDARD_HOSTS = Object.freeze(['temmchen.github.io']);

function hostsAus(liste) {
  if (!Array.isArray(liste)) return [...STANDARD_HOSTS];
  return liste.filter((h) => typeof h === 'string' && h.trim()).map((h) => h.trim().toLowerCase());
}

/**
 * Lädt die Einstellung { server, aktiv, hosts } von der eigenen Seite (nie vom Dienst). Schlägt das fehl
 * (z. B. file://), gilt der Zugang als aus.
 * @param basis  Adresse, gegen die "shared/zugang.json" aufgelöst wird (Standard: Wurzel der Werkstatt)
 */
export async function ladeKonfig(holen = globalThis.fetch, basis = new URL('../../', import.meta.url)) {
  try {
    const r = await holen(new URL('shared/zugang.json', basis), { cache: 'no-store' });
    if (!r.ok) return { server: '', aktiv: false, hosts: [...STANDARD_HOSTS] };
    const k = await r.json();
    const server = typeof k.server === 'string' ? k.server.trim().replace(/\/+$/, '') : '';
    return { server: /^https?:\/\/[^\s]+$/.test(server) ? server : '', aktiv: k.aktiv === true, hosts: hostsAus(k.hosts) };
  } catch {
    return { server: '', aktiv: false, hosts: [...STANDARD_HOSTS] };
  }
}

/** Ob das Tor auf diesem Host gilt: Server eingetragen, eingeschaltet und Host in der Liste. */
export function torAktiv(konfig, host) {
  const h = String(host || '').toLowerCase();
  return !!(konfig && konfig.aktiv && konfig.server && h && hostsAus(konfig.hosts).includes(h));
}

/**
 * POST mit JSON an den Server. Liefert { status, daten }; wirft NetzFehler, wenn der Server nicht erreichbar ist.
 */
export async function rufe(holen, server, pfad, body = {}, { token, zeitMs = 8000 } = {}) {
  const abbruch = typeof AbortController === 'function' ? new AbortController() : null;
  const uhr = abbruch ? setTimeout(() => abbruch.abort(), zeitMs) : null;
  try {
    const headers = { 'Content-Type': 'application/json' };
    if (token) headers.Authorization = `Bearer ${token}`;
    const r = await holen(server + pfad, {
      method: 'POST', headers, body: JSON.stringify(body), signal: abbruch?.signal, cache: 'no-store',
    });
    let daten = null;
    try { daten = await r.json(); } catch { daten = null; }
    return { status: r.status, daten: daten || {} };
  } catch (e) {
    throw new NetzFehler(String(e && e.message));
  } finally {
    if (uhr) clearTimeout(uhr);
  }
}
