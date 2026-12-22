// Ton für TV-Ausgabe und Vorschau (pro Gerät).
// iPhone/iPad erlauben Ton nur für Player, die einmal durch Antippen gestartet wurden.
// Darum gibt es EINEN gemeinsamen Video-Player und EINEN Musik-Player; beide werden beim ersten Antippen
// irgendwo auf der Seite freigeschaltet und spielen danach alle Clips bzw. die Hintergrundmusik mit Ton.
import { useSyncExternalStore } from 'react';

const KEY = 'sjb:soundOn';
let soundOn = localStorage.getItem(KEY) !== '0'; // Standard: Ton an
let unlocked = false;
const listeners = new Set();
const emit = () => listeners.forEach((l) => l());
const sub = (l) => { listeners.add(l); return () => listeners.delete(l); };

let sharedVideo = null;
export function getSharedVideo() {
  if (!sharedVideo) {
    const v = document.createElement('video');
    v.setAttribute('playsinline', '');
    v.setAttribute('webkit-playsinline', '');
    v.setAttribute('data-tv', '');
    v.loop = true;
    v.preload = 'auto';
    v.className = 'absolute inset-0 h-full w-full bg-black';
    sharedVideo = v;
  }
  return sharedVideo;
}
let sharedAudio = null;
export function getSharedAudio() {
  if (!sharedAudio) { sharedAudio = new Audio(); sharedAudio.preload = 'auto'; }
  return sharedAudio;
}

// Musik-Lautstärke direkt am Player (Web Audio wird bewusst NICHT verwendet: iPhone/iPad schalten
// Web-Audio-Ton im Lautlos-Modus stumm, normale Player nicht). Auf iOS ist die Lautstärke fest –
// dort bestimmt die Gerätelautstärke; die mitgelieferte Musik ist deshalb bereits leise gemischt.
let level = 0;
export function setMusicLevel(v) {
  level = v;
  try { getSharedAudio().volume = v; } catch { /* iOS: fest */ }
}
export const getMusicLevel = () => level;

// iOS 17+: Ton als „Wiedergabe“ behandeln (spielt auch im Lautlos-Modus, wie ein Video)
try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { /* */ }

export const getSoundOn = () => soundOn;
export const isUnlocked = () => unlocked;
export const useSoundOn = () => useSyncExternalStore(sub, getSoundOn);
export const useUnlocked = () => useSyncExternalStore(sub, isUnlocked);

// Musik-Wunsch der TV-Ausgabe (damit das Freischalten weiss, ob die Musik weiterlaufen soll)
let musicWanted = false;
export function setMusicWanted(v) { musicWanted = v; }
export const isMusicWanted = () => musicWanted && soundOn;

export const DEFAULT_MUSIC = `${import.meta.env.BASE_URL}music/ambient.mp3`;

/** Player innerhalb eines Tipps freischalten (muss synchron aus dem Tipp/Klick heraus laufen) */
export function unlockSound() {
  const v = getSharedVideo();
  if (soundOn) {
    v.muted = false;
    const p = v.play(); if (p?.catch) p.catch(() => {});
    // Nicht sichtbar (kein Video auf dem Bildschirm) → sofort wieder anhalten, sonst läuft z. B. der
    // Intro-Ton unsichtbar weiter und iPhone/iPad stoppen dafür die Hintergrundmusik
    if (!v.isConnected) v.pause();
  }
  const a = getSharedAudio();
  // iOS zählt die Freischaltung nur, wenn der Player eine Quelle hat
  if (!a.getAttribute('src')) { a.dataset.src = DEFAULT_MUSIC; a.src = DEFAULT_MUSIC; }
  const pa = a.play();
  if (pa?.catch) pa.catch(() => {});
  if (!musicWanted || !soundOn) a.pause();
  unlocked = true;
  emit();
}

/** Musik wurde vom Gerät blockiert → wieder „Antippen für Ton“ anzeigen, nächster Tipp schaltet frei */
export function markSoundBlocked() {
  if (!unlocked) return;
  unlocked = false;
  emit();
}

/** Ton an/aus – direkt aus einem Tipp aufrufen */
export function setSoundOn(on) {
  soundOn = on;
  localStorage.setItem(KEY, on ? '1' : '0');
  const v = getSharedVideo();
  v.muted = !on;
  if (on) unlockSound();
  else { getSharedAudio().pause(); emit(); }
}

// Erstes Antippen irgendwo auf der Seite schaltet den Ton frei (nötig nach jedem Neustart der App)
if (typeof document !== 'undefined') {
  const onTap = () => { if (soundOn && (!unlocked || sharedVideo?.muted || (musicWanted && sharedAudio?.paused))) unlockSound(); };
  document.addEventListener('pointerdown', onTap, true);
  document.addEventListener('touchend', onTap, true);
  document.addEventListener('keydown', onTap, true);
}
