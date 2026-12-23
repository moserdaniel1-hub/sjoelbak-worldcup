// Show-Engine: berechnet den TV-Zustand deterministisch aus Zeit + Zustand.
// Dadurch zeigen Split-Vorschau und separates TV-Fenster exakt dasselbe,
// ohne dass ein „Master-Timer“ laufen muss.
import { dataOf, mutate } from './store';
import { worldcupRevealed } from './ranking';
import { BLOCK_TYPES } from './defaults';
import { uid } from './utils';

const imagesOf = (config, ids) => (ids || []).filter((id) => config.media.find((m) => m.id === id)?.kind === 'image');
/** Logos für die Sponsoren-Wand: eigene Logos, sonst die Bilder aus „Werbung 2“ */
export function sponsorWallIds(config) {
  const own = imagesOf(config, config.slots?.sponsors);
  return own.length ? own : imagesOf(config, config.slots?.ad2);
}
/** Blöcke ohne Inhalt nicht abspielen (keine leeren Sponsoren-Wände; nur EINE Wand mit Logos) */
function hasContent(config, b) {
  if (b.kind === 'sponsors') return sponsorWallIds(config).length > 0;
  if (b.kind === 'ad2') {
    const ids = (config.slots?.ad2 || []).filter((id) => config.media.some((m) => m.id === id));
    if (!ids.length) return false;
    // Nur Logos in „Werbung 2“ und keine eigenen Wand-Logos → die Wand zeigt sie schon, Slideshow nicht doppelt zeigen
    const onlyImages = ids.every((id) => config.media.find((m) => m.id === id)?.kind === 'image');
    return !(onlyImages && !imagesOf(config, config.slots?.sponsors).length && config.show.playlist?.some((x) => x.kind === 'sponsors' && x.enabled !== false));
  }
  if (b.kind === 'extra') return (config.extraKeys.find((k) => k.id === b.ref)?.mediaIds || []).some((id) => config.media.some((m) => m.id === id));
  return true; // Intro, Werbung 1, Info: eigene gebrandete Ersatz-Screens
}
export const activePlaylist = (config) => (config.show.playlist || []).filter((b) => b.enabled !== false && b.duration > 0 && hasContent(config, b));

/** Welches Intro gerade aktiv ist (2 nur, wenn dafür auch ein Medium hochgeladen ist) */
export function activeIntroSlot(config) {
  return config.show?.activeIntro === 2 && config.slots?.intro2?.length ? 'intro2' : 'intro';
}

export function slotMediaIds(config, block) {
  if (!block) return [];
  if (block.kind === 'extra') return config.extraKeys.find((k) => k.id === block.ref)?.mediaIds || [];
  if (block.kind === 'intro') return config.slots[activeIntroSlot(config)] || [];
  if (block.kind === 'intro1') return config.slots.intro || [];
  return config.slots[block.kind] || [];
}

/** Aktives Intro umschalten (1 ↔ 2) */
export function setActiveIntro(n) {
  mutate((d) => { d.config.show.activeIntro = n; });
}

/** Dauer eines Blocks: bei genau einem Video → Videolänge, sonst konfigurierte Dauer */
export function blockDuration(config, block) {
  const ids = slotMediaIds(config, block);
  if (ids.length === 1) {
    const m = config.media.find((x) => x.id === ids[0]);
    if (m?.kind === 'video' && m.duration) return m.duration;
  }
  return block.duration || BLOCK_TYPES[block.kind]?.duration || 15;
}

/** Anzeigedauer je Bild (Tagessieger / Worldcup) nach Event-Ende */
export const ENDED_SLIDE_SEC = 20;

export function resolveTv(state, now) {
  const { config, tv } = state;
  const data = dataOf(state);
  const evId = config.activeEventId;
  const hasResults = data.series.some((s) => s.eventId === evId);
  const ended = data.eventState?.[evId]?.ended;
  const show = config.show;

  // 1) Manuelle Kurzwahl hat Vorrang
  const o = tv.override;
  if (o && (o.duration == null || now < o.startedAt + o.duration * 1000)) {
    return { screen: o.kind, block: o.block || null, key: o.id, override: o,
      remaining: o.duration == null ? null : Math.max(0, o.startedAt + o.duration * 1000 - now) };
  }
  if (ended) {
    // Nach Event-Ende wechseln Tagessieger und Worldcup-Stand alle 20 Sekunden
    const since = Math.max(0, now - (data.eventState[evId].endedAt || tv.anchor || now));
    const n = Math.floor(since / (ENDED_SLIDE_SEC * 1000));
    const screen = n % 2 === 1 && worldcupRevealed(config, data.eventState) ? 'worldcup' : 'ended';
    return { screen, key: `${screen}-${n}`, remaining: ENDED_SLIDE_SEC * 1000 - (since % (ENDED_SLIDE_SEC * 1000)) };
  }

  const blocks = activePlaylist(config);
  const durations = blocks.map((b) => blockDuration(config, b));
  const t = Math.max(0, (now - (tv.anchor || now)) / 1000);

  // 2) Warm-up / Intro-Loop
  const warm = tv.warmupManual || (show.warmupWhenEmpty && (!hasResults || (!show.autoSwitchOnFirstResult && !tv.liveReleased)));
  if (warm) {
    if (!blocks.length) return { screen: 'warmup-empty', key: 'warm-empty', warmup: true };
    const total = durations.reduce((a, b) => a + b, 0);
    const round = Math.floor(t / total);
    let pos = t - round * total;
    let i = 0;
    while (pos >= durations[i]) { pos -= durations[i]; i++; }
    return { screen: 'block', block: blocks[i], warmup: true, key: `w-${round}-${i}`,
      remaining: (durations[i] - pos) * 1000, index: i, count: blocks.length };
  }

  // 3) Live-Rangliste mit Intervall-Einblendungen
  const res = { screen: 'live', key: 'live' };
  if (show.autoEnabled && blocks.length && show.intervalMin > 0) {
    const cycle = show.intervalMin * 60;
    const n = Math.floor(t / cycle);
    const within = t - n * cycle;
    res.nextAt = (tv.anchor || now) + (n + 1) * cycle * 1000;
    if (n >= 1) {
      if (show.intervalMode === 'all') {
        let pos = within; let i = 0;
        while (i < blocks.length && pos >= durations[i]) { pos -= durations[i]; i++; }
        if (i < blocks.length) return { screen: 'block', block: blocks[i], interval: true, key: `i-${n}-${i}`, remaining: (durations[i] - pos) * 1000, nextAt: res.nextAt };
      } else {
        const i = (n - 1) % blocks.length;
        if (within < durations[i]) return { screen: 'block', block: blocks[i], interval: true, key: `i-${n}`, remaining: (durations[i] - within) * 1000, nextAt: res.nextAt };
      }
    }
  }
  return res;
}

// ---------- Aktionen für die Kurzwahltasten ----------
/** Unterbricht den Timer sauber: nach Ablauf läuft das Intervall ab diesem Zeitpunkt neu */
export function triggerOverride(kind, { block = null, duration = 15 } = {}) {
  const now = Date.now();
  mutate((d) => {
    d.tv.override = { id: uid(), kind, block, startedAt: now, duration };
    if (duration != null) d.tv.anchor = now + duration * 1000;
  });
}
export function playBlock(config, block) {
  triggerOverride('block', { block, duration: blockDuration(config, block) });
}
export function showSlot(config, kind) {
  playBlock(config, { id: kind, kind, duration: (config.show.playlist.find((b) => b.kind === kind)?.duration) || BLOCK_TYPES[kind]?.duration || 15 });
}
export function showExtra(config, key) {
  playBlock(config, { id: key.id, kind: 'extra', ref: key.id, duration: key.duration || 15 });
}
export function showLive() {
  mutate((d) => { d.tv.override = null; d.tv.warmupManual = false; d.tv.liveReleased = true; d.tv.anchor = Date.now(); });
}
export function showPause() { triggerOverride('pause', { duration: null }); }
export function showInfo(duration = 15) { triggerOverride('info', { block: { kind: 'info' }, duration }); }
export function toggleWarmup(on) {
  mutate((d) => { d.tv.override = null; d.tv.warmupManual = on; d.tv.anchor = Date.now(); if (!on) d.tv.liveReleased = true; });
}
export function nextPlaylistBlock(state) {
  const blocks = activePlaylist(state.config);
  if (!blocks.length) return;
  const cursor = (state.tv.cursor || 0) % blocks.length;
  const block = blocks[cursor];
  const duration = blockDuration(state.config, block);
  const now = Date.now();
  mutate((d) => {
    d.tv.cursor = cursor + 1;
    d.tv.override = { id: uid(), kind: 'block', block, startedAt: now, duration };
    d.tv.anchor = now + duration * 1000;
  });
}
export function cancelOverride() {
  mutate((d) => { d.tv.override = null; d.tv.anchor = Date.now(); });
}
