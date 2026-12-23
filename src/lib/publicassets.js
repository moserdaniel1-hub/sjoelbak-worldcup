// Öffentliche Medien für die Gäste-Seite (#/live per QR-Code):
// Vereinslogo + Sponsoren-Logos (verkleinert) und Hintergrundmusik werden EINMAL neben den Live-Snapshot
// hochgeladen (nur wenn sich etwas geändert hat) – der Snapshot selbst bleibt klein.
import { getMediaBlob } from './media';
import { sponsorWallIds } from './show';

/** Nachbar-Datei neben einer URL: …/worldcup.json → …/worldcup-assets.json */
export function siblingUrl(url, suffix) {
  const [path, query] = url.split('?');
  const out = path.replace(/([^/]*?)(\.json)?$/, (_, base) => `${base}${suffix}`);
  return query ? `${out}?${query}` : out;
}

async function thumbDataUrl(id, max = 360) {
  const blob = await getMediaBlob(id);
  if (!blob) return null;
  try {
    const bmp = await createImageBitmap(blob);
    const s = Math.min(1, max / Math.max(bmp.width, bmp.height));
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(bmp.width * s)); c.height = Math.max(1, Math.round(bmp.height * s));
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
    const webp = c.toDataURL('image/webp', 0.82);
    return webp.startsWith('data:image/webp') ? webp : c.toDataURL('image/png');
  } catch { return null; }
}

/** Alle Sponsoren-/Werbe-Bilder (Sponsoren-Wand, Werbung 1/2, Zusatz-Tasten) – ohne Videos, ohne Doppelte */
export function guestSponsorIds(config) {
  const isImg = (id) => config.media.some((m) => m.id === id && m.kind === 'image');
  const all = [...sponsorWallIds(config), ...(config.slots?.ad2 || []), ...(config.slots?.ad1 || []),
    ...(config.extraKeys || []).flatMap((k) => k.mediaIds || [])];
  return [...new Set(all)].filter((id) => isImg(id) && id !== config.logoId && id !== config.bgImageId && id !== config.venueLogoId && id !== config.countdownBgId);
}

/** Welche Medien sollen öffentlich sein? */
export function publicMediaIds(config) {
  return {
    logo: config.logoId || null,
    sponsors: guestSponsorIds(config),
    music: config.music?.enabled ? (config.music.mediaIds || []).filter((id) => config.media.some((m) => m.id === id && m.kind === 'audio')) : [],
  };
}
/** Kurzer Fingerabdruck – ändert sich, sobald Logos/Musik geändert werden */
export function assetsVersion(config) {
  const s = JSON.stringify(publicMediaIds(config));
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36);
}

let publishedVersion = null;
/**
 * Lädt Logos (+ eigene Musik, nur Cloud) hoch, falls sich seit dem letzten Mal etwas geändert hat.
 * target = { url, method, headers } des Live-Snapshots. Gibt die Version zurück (oder null bei Fehler).
 */
export async function publishAssets(config, target, headers) {
  const v = assetsVersion(config);
  if (publishedVersion === v) return v;
  const ids = publicMediaIds(config);
  const put = (music) => fetch(siblingUrl(target.url, '-assets.json'), { method: target.method, headers, body: JSON.stringify({ ...body, music }) });
  const body = {
    kind: 'sjoelbak-assets', v,
    logo: ids.logo ? await thumbDataUrl(ids.logo, 300) : null,
    sponsors: (await Promise.all(ids.sponsors.map((id) => thumbDataUrl(id)))).filter(Boolean),
  };
  const res = await put([]);
  if (!res.ok) throw new Error(`Logos: HTTP ${res.status}`);
  // Eigene Musik (nur Cloud) – einzeln, Fehler werden übersprungen
  const music = [];
  if (config.sync?.mode === 'live') {
    for (const id of ids.music) {
      try {
        const blob = await getMediaBlob(id);
        if (!blob) continue;
        const r = await fetch(siblingUrl(target.url, `-music-${id}`), { method: target.method, headers: { ...headers, 'Content-Type': blob.type || 'audio/mpeg' }, body: blob });
        if (r.ok) music.push(`-music-${id}`);
      } catch { /* weiter */ }
    }
    if (music.length) await put(music);
  }
  publishedVersion = v;
  return v;
}
