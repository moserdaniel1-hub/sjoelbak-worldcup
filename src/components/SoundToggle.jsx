import { useSoundOn, setSoundOn } from '../lib/sound';

/** Ton-Schalter für die TV-Vorschau (Videos/Intros) */
export function SoundToggle({ className = '' }) {
  const on = useSoundOn();
  return (
    <button
      onClick={(e) => { e.stopPropagation(); setSoundOn(!on); }}
      className={`rounded-full px-3 py-1.5 text-sm font-bold shadow-lg ring-1 ${on ? 'bg-emerald-600/90 text-white ring-emerald-300/60' : 'bg-black/75 text-white ring-white/40'} ${className}`}
      title={on ? 'Ton der Videos ausschalten' : 'Ton der Videos einschalten'}
    >
      {on ? '🔊 Ton an' : '🔇 Ton aus'}
    </button>
  );
}
