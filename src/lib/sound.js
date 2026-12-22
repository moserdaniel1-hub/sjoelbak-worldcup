// Ton-Einstellung für Videos in der Admin-Vorschau (pro Gerät gespeichert).
// iPhone/iPad spielen Videos automatisch nur stumm ab – Ton ist erst nach einem Antippen erlaubt.
import { useSyncExternalStore } from 'react';

const KEY = 'sjb:soundOn';
let soundOn = localStorage.getItem(KEY) === '1';
const listeners = new Set();

export const getSoundOn = () => soundOn;
export function useSoundOn() {
  return useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, getSoundOn);
}
/** Muss direkt aus einem Tipp/Klick aufgerufen werden, damit iOS den Ton freigibt */
export function setSoundOn(on) {
  soundOn = on;
  localStorage.setItem(KEY, on ? '1' : '0');
  // laufende Videos sofort (noch innerhalb des Tipps) umschalten
  document.querySelectorAll('video[data-tv]').forEach((v) => {
    v.muted = !on;
    if (on) v.play().catch(() => {});
  });
  listeners.forEach((l) => l());
}
