import { useSoundOn, setSoundOn, useUnlocked } from '../lib/sound';

/** Ton-Schalter für die TV-Ausgabe (Videos + Hintergrundmusik) */
export function SoundToggle({ className = '' }) {
  const on = useSoundOn();
  const unlocked = useUnlocked();
  const waiting = on && !unlocked;
  const label = waiting ? '🔈 Antippen für Ton' : on ? '🔊 Ton an' : '🔇 Ton aus';
  const cls = waiting ? 'bg-amber-500 text-slate-950 ring-amber-200 animate-pulse' : on ? 'bg-emerald-600/90 text-white ring-emerald-300/60' : 'bg-black/75 text-white ring-white/40';
  return (
    <button
      onClick={(e) => { e.stopPropagation(); setSoundOn(waiting ? true : !on); }}
      className={`rounded-full px-3 py-1.5 text-sm font-bold shadow-lg ring-1 ${cls} ${className}`}
      title="Ton für Videos und Hintergrundmusik"
    >
      {label}
    </button>
  );
}
