// Update-Prüfung: vergleicht die laufende Version mit version.json auf dem Server
import { useEffect, useState } from 'react';

export const APP_VERSION = __APP_VERSION__;

export async function latestVersion() {
  try {
    const r = await fetch(`${import.meta.env.BASE_URL}version.json?t=${Date.now()}`, { cache: 'no-store' });
    if (!r.ok) return null;
    return (await r.json()).v || null;
  } catch { return null; }
}

/** Neueste Version laden: nur den App-Zwischenspeicher leeren – Turnierdaten (IndexedDB) bleiben unangetastet */
export async function forceUpdate() {
  try {
    const regs = (await navigator.serviceWorker?.getRegistrations?.()) || [];
    await Promise.all(regs.map((r) => r.unregister()));
    if (window.caches) await Promise.all((await caches.keys()).map((k) => caches.delete(k)));
  } catch { /* trotzdem neu laden */ }
  location.reload();
}

/** Liefert die neuere Server-Version, falls es eine gibt (prüft beim Start, alle 10 Min. und beim Zurückkehren) */
export function useNewerVersion() {
  const [v, setV] = useState(null);
  useEffect(() => {
    if (import.meta.env.DEV) return undefined;
    const check = async () => { const l = await latestVersion(); setV(l && l > APP_VERSION ? l : null); };
    check();
    const t = setInterval(check, 600000);
    const vis = () => document.visibilityState === 'visible' && check();
    document.addEventListener('visibilitychange', vis);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', vis); };
  }, []);
  return v;
}
