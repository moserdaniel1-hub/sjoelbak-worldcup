import { useEffect, useRef } from 'react';
import { getSharedAudio, setMusicWanted, isMusicWanted, useSoundOn, useUnlocked, setMusicLevel, getMusicLevel } from '../../lib/sound';
import { getMediaUrl, getMediaBlob } from '../../lib/media';
import { slotMediaIds } from '../../lib/show';

export const DEFAULT_MUSIC = `${import.meta.env.BASE_URL}music/ambient.mp3`;

/** Soll gerade Musik laufen? (nicht während Videos mit eigenem Ton) */
export function musicActive(config, r) {
  const m = config.music;
  if (!m?.enabled || !r) return false;
  if (['info', 'pause'].includes(r.screen)) return true;
  if (r.screen === 'warmup-empty') return false; // Intro-Ersatz: keine Musik
  if (['live', 'ended', 'worldcup'].includes(r.screen)) return !!m.duringLive;
  if (r.screen === 'block' && r.block) {
    if (['intro', 'intro1', 'intro2'].includes(r.block.kind)) return false; // Intro hat eigenen Sound
    if (r.block.kind === 'info' || r.block.kind === 'sponsors') return true;
    const ids = slotMediaIds(config, r.block);
    const hasVideo = ids.some((id) => config.media.find((x) => x.id === id)?.kind === 'video');
    return !hasVideo; // Bilder/Logos oder Ersatz-Screen → Musik; Videos haben eigenen Ton
  }
  return false;
}

const typedUrls = new Map();
/** URL eines eigenen Lieds; fehlt der Dateityp (ältere Uploads), wird er ergänzt – sonst spielt Safari es evtl. nicht */
async function trackUrl(config, id) {
  const blob = await getMediaBlob(id);
  if (blob && !blob.type) {
    if (!typedUrls.has(id)) {
      const name = config.media.find((m) => m.id === id)?.name || '';
      const ext = (name.split('.').pop() || '').toLowerCase();
      const type = { m4a: 'audio/mp4', aac: 'audio/aac', wav: 'audio/wav', ogg: 'audio/ogg' }[ext] || 'audio/mpeg';
      typedUrls.set(id, URL.createObjectURL(new Blob([blob], { type })));
    }
    return typedUrls.get(id);
  }
  return getMediaUrl(id);
}

/** Spielt die Hintergrundmusik (eigene MP3s der Reihe nach, sonst die mitgelieferte) mit sanftem Ein-/Ausblenden */
export function BackgroundMusic({ config, active, muted }) {
  const soundOn = useSoundOn();
  const unlocked = useUnlocked();
  const want = active && !muted && soundOn;
  const tracks = (config.music?.mediaIds || []).filter((id) => config.media.find((m) => m.id === id));
  const trackKey = tracks.join(',');
  const idx = useRef(0);
  const fade = useRef(null);
  const target = Math.max(0, Math.min(1, (config.music?.volume ?? 35) / 100));

  // Quelle setzen
  useEffect(() => {
    const a = getSharedAudio();
    let alive = true;
    const load = async () => {
      let src = DEFAULT_MUSIC;
      if (tracks.length) src = (await trackUrl(config, tracks[idx.current % tracks.length])) || DEFAULT_MUSIC;
      if (!alive) return;
      a.loop = tracks.length <= 1;
      if (a.dataset.src !== src) {
        a.dataset.src = src;
        a.src = src;
        // Quelle kommt oft erst nach dem Start (eigene Lieder aus dem Speicher) → dann jetzt abspielen
        if (isMusicWanted()) a.play().catch(() => {});
      }
    };
    load();
    const next = () => { idx.current += 1; load().then(() => { if (isMusicWanted()) a.play().catch(() => {}); }); };
    a.addEventListener('ended', next);
    return () => { alive = false; a.removeEventListener('ended', next); };
  }, [trackKey]); // eslint-disable-line react-hooks/exhaustive-deps

  // Ein-/Ausblenden
  useEffect(() => {
    setMusicWanted(want);
    const a = getSharedAudio();
    clearInterval(fade.current);
    if (want) {
      if (a.paused) { setMusicLevel(0); a.play().catch(() => {}); }
      fade.current = setInterval(() => {
        setMusicLevel(Math.min(target, getMusicLevel() + 0.03));
        if (getMusicLevel() >= target) clearInterval(fade.current);
      }, 80);
    } else {
      fade.current = setInterval(() => {
        setMusicLevel(Math.max(0, getMusicLevel() - 0.05));
        if (getMusicLevel() <= 0) { clearInterval(fade.current); a.pause(); }
      }, 60);
    }
    return () => clearInterval(fade.current);
  }, [want, unlocked, target]);

  // Beim Verlassen der TV-Ansicht stoppen
  useEffect(() => () => { setMusicWanted(false); getSharedAudio().pause(); }, []);
  return null;
}
