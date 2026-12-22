// Ton-Einstellung für Videos auf dem TV / in der Vorschau (pro Gerät gespeichert).
// iPhone/iPad erlauben Ton nur für einen Video-Player, der einmal per Antippen gestartet wurde.
// Darum benutzt die TV-Ausgabe EINEN gemeinsamen Player, der beim Antippen von „Ton an“ freigeschaltet wird
// und danach alle Intros/Werbespots mit Ton abspielt.
import { useSyncExternalStore } from 'react';

const KEY = 'sjb:soundOn';
let soundOn = localStorage.getItem(KEY) === '1';
const listeners = new Set();

let shared = null;
/** Gemeinsamer Video-Player für Clips mit Ton */
export function getSharedVideo() {
  if (!shared) {
    shared = document.createElement('video');
    shared.setAttribute('playsinline', '');
    shared.setAttribute('webkit-playsinline', '');
    shared.setAttribute('data-tv', '');
    shared.loop = true;
    shared.preload = 'auto';
    shared.className = 'absolute inset-0 h-full w-full bg-black';
  }
  return shared;
}

export const getSoundOn = () => soundOn;
export function useSoundOn() {
  return useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, getSoundOn);
}

/** Player innerhalb eines Tipps freischalten (muss synchron aus dem Klick heraus aufgerufen werden) */
export function unlockSound() {
  const v = getSharedVideo();
  v.muted = false;
  const p = v.play();
  if (p?.catch) p.catch(() => {}); // ohne Quelle schlägt play() fehl – die Freischaltung gilt trotzdem
}

/** Muss direkt aus einem Tipp/Klick aufgerufen werden, damit iOS den Ton freigibt */
export function setSoundOn(on) {
  soundOn = on;
  localStorage.setItem(KEY, on ? '1' : '0');
  document.querySelectorAll('video[data-tv]').forEach((v) => {
    v.muted = !on;
    if (on) v.play().catch(() => {});
  });
  if (on) unlockSound();
  listeners.forEach((l) => l());
}
