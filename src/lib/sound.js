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

// Lautstärke über Web Audio (auf iPhone/iPad ist audio.volume fest auf 100 %)
let ctx = null;
let gain = null;
let level = 0;
function ensureAudioGraph() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume().catch(() => {}); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  try {
    ctx = new AC();
    const src = ctx.createMediaElementSource(getSharedAudio());
    gain = ctx.createGain();
    gain.gain.value = level;
    src.connect(gain).connect(ctx.destination);
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  } catch { ctx = null; gain = null; }
}
/** Musik-Lautstärke 0…1 */
export function setMusicLevel(v) {
  level = v;
  if (gain) gain.gain.value = v;
  else getSharedAudio().volume = v;
}
export const getMusicLevel = () => level;

export const getSoundOn = () => soundOn;
export const isUnlocked = () => unlocked;
export const useSoundOn = () => useSyncExternalStore(sub, getSoundOn);
export const useUnlocked = () => useSyncExternalStore(sub, isUnlocked);

// Musik-Wunsch der TV-Ausgabe (damit das Freischalten weiss, ob die Musik weiterlaufen soll)
let musicWanted = false;
export function setMusicWanted(v) { musicWanted = v; }

/** Player innerhalb eines Tipps freischalten (muss synchron aus dem Tipp/Klick heraus laufen) */
export function unlockSound() {
  const v = getSharedVideo();
  if (soundOn) {
    v.muted = false;
    const p = v.play(); if (p?.catch) p.catch(() => {}); // ohne Quelle schlägt play() fehl – die Freischaltung gilt trotzdem
  }
  ensureAudioGraph();
  const a = getSharedAudio();
  const pa = a.play();
  if (pa?.catch) pa.catch(() => {});
  if (!musicWanted || !soundOn) a.pause();
  if (!unlocked) { unlocked = true; }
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
  const onTap = () => { if (soundOn && (!unlocked || sharedVideo?.muted)) unlockSound(); };
  document.addEventListener('pointerdown', onTap, true);
  document.addEventListener('touchend', onTap, true);
  document.addEventListener('keydown', onTap, true);
}
