import { useEffect, useState } from 'react';
import { useStore } from '../lib/store';
import TvScreen from '../components/tv/TvScreen';
import { useNow } from '../components/ui';

/** /tv – Kiosk-Vollbild für Beamer/TV (keine Kontaktdaten) */
export default function Tv() {
  const state = useStore();
  const now = useNow(500);
  const [idle, setIdle] = useState(false);
  const [muted, setMuted] = useState(true);

  useEffect(() => {
    let t;
    const move = () => { setIdle(false); clearTimeout(t); t = setTimeout(() => setIdle(true), 2500); };
    move();
    window.addEventListener('pointermove', move);
    return () => { window.removeEventListener('pointermove', move); clearTimeout(t); };
  }, []);
  // Bildschirm wach halten
  useEffect(() => {
    let lock;
    const req = async () => { try { lock = await navigator.wakeLock?.request('screen'); } catch { /* */ } };
    req();
    const vis = () => document.visibilityState === 'visible' && req();
    document.addEventListener('visibilitychange', vis);
    return () => { document.removeEventListener('visibilitychange', vis); lock?.release?.(); };
  }, []);
  useEffect(() => { document.title = 'TV – ' + state.config.title; }, [state.config.title]);

  const fullscreen = () => {
    setMuted(false);
    if (!document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => {});
    else document.exitFullscreen?.();
  };

  return (
    <div className={`fixed inset-0 bg-black ${idle ? 'cursor-none' : ''}`} onDoubleClick={fullscreen}>
      <TvScreen state={state} now={now} muted={muted} className="h-full w-full" />
      <div className={`absolute right-4 top-4 flex gap-2 transition-opacity ${idle ? 'opacity-0' : 'opacity-100'}`}>
        <button onClick={() => setMuted((m) => !m)} className="rounded-lg bg-slate-900/80 px-4 py-2 text-white">{muted ? '🔇 Ton an' : '🔊 Ton aus'}</button>
        <button onClick={fullscreen} className="rounded-lg bg-amber-500 px-4 py-2 font-bold text-slate-900">⛶ Vollbild</button>
      </div>
    </div>
  );
}
