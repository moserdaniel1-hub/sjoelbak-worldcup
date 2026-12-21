// URLs für QR-Codes (Offline-LAN vs. Live-Online-Sync)
export function appBase(config) {
  const sync = config?.sync;
  if (sync?.mode === 'live' && sync.publicAppUrl) return sync.publicAppUrl.replace(/#.*$/, '');
  return `${location.origin}${location.pathname}`;
}
export function liveUrl(config, params = {}) {
  const q = new URLSearchParams(params);
  const sync = config?.sync;
  if (sync?.mode === 'live' && sync.readUrl) q.set('src', sync.readUrl);
  if (sync?.mode === 'lan') q.set('src', 'api/live.json');
  const qs = q.toString();
  return `${appBase(config)}#/live${qs ? `?${qs}` : ''}`;
}
/** true, wenn der QR-Code nur im lokalen Netz funktionieren kann */
/** Effektives Ziel für das automatische Veröffentlichen des Live-Snapshots */
export function publishTarget(config) {
  const sync = config?.sync;
  if (sync?.mode === 'lan') return { url: new URL('api/live.json', location.href.split('#')[0]).href, method: 'PUT', headers: '' };
  if (sync?.mode === 'live' && sync.publishUrl) return { url: sync.publishUrl, method: sync.publishMethod || 'PUT', headers: sync.publishHeaders };
  return null;
}
export function qrIsLocalOnly(config) {
  if (config?.sync?.mode === 'lan') return true;
  if (config?.sync?.mode === 'live' && config.sync.publicAppUrl) return false;
  return /^(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)|\.local$/.test(location.hostname) || location.protocol === 'file:';
}
