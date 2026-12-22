// Medien (Logos, Videos, Werbespots) als Blobs in IndexedDB – funktioniert offline
import { get, set, del } from 'idb-keyval';
import { useEffect, useState } from 'react';
import { uid } from './utils';

const urlCache = new Map();
const pending = new Map();

export async function storeMediaFile(file) {
  const id = uid();
  const kind = file.type.startsWith('video') ? 'video' : file.type.startsWith('audio') || /\.(mp3|m4a|aac|wav|ogg)$/i.test(file.name) ? 'audio' : 'image';
  // Als eigenständige Kopie speichern (iOS verliert sonst gelegentlich den Datei-Verweis)
  let blob = file;
  // Dateityp ergänzen, falls das Gerät keinen liefert (sonst spielt Safari Musik/Videos u. U. nicht ab)
  const ext = (file.name.split('.').pop() || '').toLowerCase();
  const mime = file.type || { mp3: 'audio/mpeg', m4a: 'audio/mp4', aac: 'audio/aac', wav: 'audio/wav', ogg: 'audio/ogg', mp4: 'video/mp4', mov: 'video/quicktime', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png' }[ext] || '';
  try { blob = new Blob([await file.arrayBuffer()], { type: mime }); } catch { /* Original verwenden */ }
  await set(`m:${id}`, blob);
  let duration = null;
  if (kind === 'video') duration = await probeVideoDuration(file).catch(() => null);
  return { id, name: file.name, kind, size: file.size, mime: file.type, duration, addedAt: Date.now() };
}

function probeVideoDuration(file) {
  return new Promise((resolve, reject) => {
    const v = document.createElement('video');
    v.preload = 'metadata';
    v.onloadedmetadata = () => { const d = v.duration; URL.revokeObjectURL(v.src); resolve(Number.isFinite(d) ? Math.round(d) : null); };
    v.onerror = reject;
    v.src = URL.createObjectURL(file);
  });
}

export async function deleteMediaFile(id) {
  await del(`m:${id}`);
  const u = urlCache.get(id);
  if (u) { URL.revokeObjectURL(u); urlCache.delete(id); }
}

export async function getMediaUrl(id) {
  if (!id) return null;
  if (urlCache.has(id)) return urlCache.get(id);
  if (pending.has(id)) return pending.get(id);
  const p = get(`m:${id}`).then((blob) => {
    pending.delete(id);
    if (!blob) return null;
    const u = URL.createObjectURL(blob);
    urlCache.set(id, u);
    return u;
  }).catch(() => null);
  pending.set(id, p);
  return p;
}
export const getMediaBlob = (id) => get(`m:${id}`);
export const putMediaBlob = (id, blob) => set(`m:${id}`, blob);

// Benachrichtigung, wenn ein Medium nachträglich ankommt (z. B. per Geräte-Sync)
const arrivedListeners = new Set();
const mediaChan = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('sjoelbak-media') : null;
mediaChan?.addEventListener('message', (e) => { if (e.data?.type === 'arrived') arrivedListeners.forEach((l) => l(e.data.id)); });
export function notifyMediaArrived(id) {
  arrivedListeners.forEach((l) => l(id));
  mediaChan?.postMessage({ type: 'arrived', id }); // auch TV-Fenster auf diesem Gerät aktualisieren
}

export function useMediaUrl(id) {
  const [url, setUrl] = useState(() => (id ? urlCache.get(id) || null : null));
  const [ver, setVer] = useState(0);
  useEffect(() => {
    if (!id) return undefined;
    const l = (x) => { if (x === id) setVer((v) => v + 1); };
    arrivedListeners.add(l);
    return () => arrivedListeners.delete(l);
  }, [id]);
  useEffect(() => {
    let alive = true;
    if (!id) { setUrl(null); return; }
    getMediaUrl(id).then((u) => alive && setUrl(u));
    return () => { alive = false; };
  }, [id, ver]);
  return url;
}

export async function blobToDataUrl(blob) {
  return new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(blob); });
}
export async function dataUrlToBlob(dataUrl) { return (await fetch(dataUrl)).blob(); }
