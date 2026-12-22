// Geräte-Sync (iPhone ↔ iPad ↔ Laptop) über Supabase Storage
// - Der komplette Admin-Stand (Einstellungen, Spieler inkl. Kontaktdaten, Serien, Event-Status)
//   wird VERSCHLÜSSELT (AES-GCM, Schlüssel aus dem Sync-Passwort) im Bucket „live“ abgelegt.
//   Ohne Passwort ist die Datei unlesbar – der Dateiname wird ebenfalls aus dem Passwort abgeleitet.
// - Abgleich pro Datensatz: jede Änderung bekommt einen Zeitstempel, die neuere gewinnt;
//   Löschungen werden als „Grabstein“ mitgeführt. So können beide Geräte gleichzeitig erfassen.
// - Medien (Logos/Videos) werden einzeln hochgeladen (sind ohnehin öffentlich auf dem TV zu sehen).
// - Testlauf-Daten, Undo-Verlauf und TV-Steuerung bleiben pro Gerät.
import { get, set } from 'idb-keyval';
import { getState, getMeta, mutate, subscribe, createBackup } from './store';
import { getMediaBlob, putMediaBlob, notifyMediaArrived } from './media';

const POLL_MS = 15000;
const CHANGE_DELAY_MS = 2500;
const MAX_MEDIA_BYTES = 50 * 1024 * 1024; // Supabase Free: max. 50 MB pro Datei

// ---------- Zugangsdaten (pro Gerät + Turnier, nur lokal) ----------
const credKey = (t) => `sjb:devsync:${t}`;
export function getSyncCred(tenant = getMeta().activeTenant) {
  try { return JSON.parse(localStorage.getItem(credKey(tenant))) || null; } catch { return null; }
}
function setSyncCred(c, tenant = getMeta().activeTenant) {
  if (c) localStorage.setItem(credKey(tenant), JSON.stringify(c));
  else localStorage.removeItem(credKey(tenant));
}

/** Liest Projekt-URL + Key aus der bestehenden Live-Sync-Einrichtung (falls vorhanden) */
export function supabaseFromConfig(config) {
  const u = config?.sync?.publishUrl || '';
  const m = u.match(/^(https:\/\/[^/]+\.supabase\.co)\/storage\/v1\//);
  if (!m) return null;
  let key = '';
  try { key = JSON.parse(config.sync.publishHeaders || '{}').apikey || ''; } catch { /* */ }
  return key ? { base: m[1], key } : null;
}

function randomPass() {
  const abc = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
  const r = crypto.getRandomValues(new Uint8Array(20));
  return Array.from(r, (x) => abc[x % abc.length]).join('');
}

// Kopplungscode: SJB1-… (Base64 von {u,k,p})
export function pairCode(cred = getSyncCred()) {
  if (!cred) return '';
  const json = JSON.stringify({ u: cred.base, k: cred.key, p: cred.pass });
  return 'SJB1-' + btoa(json).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
export function parsePairCode(code) {
  const s = (code || '').trim().replace(/\s+/g, '');
  const m = s.match(/SJB1-([A-Za-z0-9_-]+)/);
  if (!m) throw new Error('Das ist kein gültiger Kopplungscode (beginnt mit SJB1-)');
  let b = m[1].replace(/-/g, '+').replace(/_/g, '/');
  while (b.length % 4) b += '=';
  const o = JSON.parse(atob(b));
  if (!/^https:\/\/.+\.supabase\.co$/.test(o.u) || !o.k || !o.p) throw new Error('Kopplungscode unvollständig');
  return { base: o.u, key: o.k, pass: o.p };
}

// ---------- Status ----------
let status = { enabled: false, running: false, lastSyncAt: null, error: null, media: {}, lastChange: null };
const statusListeners = new Set();
export const getDeviceSyncStatus = () => status;
export function subscribeDeviceSync(l) { statusListeners.add(l); return () => statusListeners.delete(l); }
function setStatus(p) { status = { ...status, ...p }; statusListeners.forEach((l) => l()); }

// ---------- Krypto ----------
const enc = new TextEncoder();
const dec = new TextDecoder();
const b64 = (buf) => { let s = ''; const a = new Uint8Array(buf); for (let i = 0; i < a.length; i += 0x8000) s += String.fromCharCode(...a.subarray(i, i + 0x8000)); return btoa(s); };
const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const keyCache = new Map();
async function cryptoFor(pass) {
  if (keyCache.has(pass)) return keyCache.get(pass);
  const raw = await crypto.subtle.importKey('raw', enc.encode(pass), 'PBKDF2', false, ['deriveKey']);
  const key = await crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt: enc.encode('sjoelbak-devsync-v1'), iterations: 150000, hash: 'SHA-256' },
    raw, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  const h = await crypto.subtle.digest('SHA-256', enc.encode('sjoelbak-path:' + pass));
  const folder = Array.from(new Uint8Array(h).slice(0, 16), (x) => x.toString(16).padStart(2, '0')).join('');
  const out = { key, folder };
  keyCache.set(pass, out);
  return out;
}
async function encryptJson(obj, key) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(JSON.stringify(obj)));
  return { v: 1, iv: b64(iv), ct: b64(ct) };
}
async function decryptJson(box, key) {
  const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(box.iv) }, key, unb64(box.ct));
  return JSON.parse(dec.decode(pt));
}

// ---------- Supabase Storage ----------
function authHeaders(cred) {
  return cred.key.startsWith('sb_') ? { apikey: cred.key } : { apikey: cred.key, Authorization: `Bearer ${cred.key}` };
}
const objUrl = (cred, path) => `${cred.base}/storage/v1/object/live/${path}`;
const pubUrl = (cred, path) => `${cred.base}/storage/v1/object/public/live/${path}?t=${Date.now()}`;

async function download(cred, path, asBlob = false) {
  const res = await fetch(pubUrl(cred, path), { cache: 'no-store' });
  if (res.status === 400 || res.status === 404) {
    const txt = await res.text().catch(() => '');
    if (res.status === 404 || /not.?found/i.test(txt)) return null;
    throw new Error(`Lesen fehlgeschlagen (HTTP ${res.status}) ${txt.slice(0, 120)}`);
  }
  if (!res.ok) throw new Error(`Lesen fehlgeschlagen (HTTP ${res.status})`);
  return asBlob ? res.blob() : res.json();
}
/** Prüft, ob eine Datei auf dem Server liegt (true/false; null = unbekannt) */
async function exists(cred, path) {
  try {
    const res = await fetch(pubUrl(cred, path), { method: 'HEAD', cache: 'no-store' });
    if (res.ok) return true;
    if (res.status === 400 || res.status === 404) return false;
    return null;
  } catch { return null; }
}
async function upload(cred, path, body, contentType) {
  const res = await fetch(objUrl(cred, path), {
    method: 'POST',
    headers: { ...authHeaders(cred), 'x-upsert': 'true', 'cache-control': 'max-age=0', 'Content-Type': contentType },
    body,
  });
  if (!res.ok) {
    const txt = await res.text().catch(() => '');
    if (/row-level security|policy|Unauthorized|403/i.test(txt) || res.status === 403) {
      throw new Error('Supabase erlaubt das Speichern im Ordner „sync/“ nicht – Bucket-Richtlinie prüfen (siehe Hinweis unten).');
    }
    if (res.status === 413 || /too large|exceeded/i.test(txt)) throw new Error('Datei zu gross für Supabase');
    throw new Error(`Speichern fehlgeschlagen (HTTP ${res.status}) ${txt.slice(0, 120)}`);
  }
}

// ---------- Datensätze flach machen ----------
// Schlüssel: p:<Spieler-ID>, s:<Serien-ID>, e:<Event-ID> (Event-Status), c:<Einstellung>, u:<Medien-ID> (hochgeladen)
function flatten(s) {
  const out = {};
  for (const p of s.real.players) out['p:' + p.id] = p;
  for (const x of s.real.series) out['s:' + x.id] = x;
  for (const [k, v] of Object.entries(s.real.eventState || {})) out['e:' + k] = v;
  for (const [k, v] of Object.entries(s.config)) out['c:' + k] = v;
  return out;
}
function stable(v) {
  if (v === null || typeof v !== 'object') return JSON.stringify(v) ?? 'null';
  if (Array.isArray(v)) return '[' + v.map(stable).join(',') + ']';
  return '{' + Object.keys(v).sort().filter((k) => v[k] !== undefined).map((k) => JSON.stringify(k) + ':' + stable(v[k])).join(',') + '}';
}
function hash(v) {
  const s = stable(v); let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return (h >>> 0).toString(36) + ':' + s.length;
}

// ---------- Lokales Änderungs-Protokoll ----------
// known = { items: {key: {h, m}}, tomb: {key: ts} } – Stand nach letztem Abgleich + lokale Änderungszeiten
let known = null;
let knownTenant = null;
const knownKey = (t) => `devsync:${t}`;
async function loadKnown() {
  const t = getMeta().activeTenant;
  if (known && knownTenant === t) return;
  known = (await get(knownKey(t)).catch(() => null)) || { items: {}, tomb: {}, synced: false };
  knownTenant = t;
}
let saveKnownTimer = null;
function saveKnownSoon() {
  clearTimeout(saveKnownTimer);
  const t = knownTenant; const k = known;
  saveKnownTimer = setTimeout(() => set(knownKey(t), k).catch(() => {}), 300);
}

/** Vergleicht den aktuellen Stand mit dem bekannten und stempelt Änderungen mit der aktuellen Zeit */
function trackLocal() {
  const st = getState();
  if (!st || !known) return {};
  const flat = flatten(st);
  const now = Date.now();
  let changed = false;
  for (const [k, v] of Object.entries(flat)) {
    const h = hash(v);
    const it = known.items[k];
    if (!it || it.h !== h) { known.items[k] = { h, m: now }; delete known.tomb[k]; changed = true; }
  }
  for (const k of Object.keys(known.items)) {
    if (k.startsWith('u:')) continue;
    if (!(k in flat)) { delete known.items[k]; known.tomb[k] = now; changed = true; }
  }
  if (changed) { saveKnownSoon(); setStatus({ lastChange: now }); }
  return flat;
}

// ---------- Ein Abgleich ----------
let running = false;
let again = false;
let mode = 'merge'; // 'adopt' = einmalig den Stand des anderen Geräts übernehmen

async function syncOnce() {
  const cred = getSyncCred();
  if (!cred) { setStatus({ enabled: false }); return; }
  if (running) { again = true; return; }
  running = true;
  setStatus({ enabled: true, running: true });
  try {
    await loadKnown();
    const { key, folder } = await cryptoFor(cred.pass);
    const statePath = `sync/${folder}/state.json`;

    // 1) Entfernten Stand holen
    const box = await download(cred, statePath);
    const remote = box ? await decryptJson(box, key).catch(() => { throw new Error('Falsches Sync-Passwort oder beschädigte Daten'); }) : null;
    const rItems = remote?.items || {};
    const rTomb = remote?.tomb || {};

    // 2) Lokale Änderungen erfassen
    let flat;
    if (mode === 'adopt' && remote) {
      await createBackup('Vor Geräte-Sync (Übernahme)');
      known = { items: {}, tomb: {}, synced: false };
      flat = {};
    } else {
      flat = trackLocal();
    }

    // 3) Medien hochladen, die noch nicht (oder nicht mehr) auf dem Server liegen.
    //    Beim ersten Abgleich nach dem App-Start und bei „Medien prüfen“ wird der Server wirklich nachgeschaut.
    const st0 = getState();
    const verify = verifyMedia;
    verifyMedia = false;
    for (const m of st0.config.media || []) {
      const uk = 'u:' + m.id;
      const mpath = `sync/${folder}/m/${m.id}`;
      if (failedMedia.has(m.id)) continue;
      const blob = await getMediaBlob(m.id);
      if (!blob) continue;
      if (blob.size > MAX_MEDIA_BYTES) { failedMedia.add(m.id); setMedia(m.id, 'big'); continue; }
      const marked = rItems[uk] || known.items[uk];
      if (marked && !verify) { if (!mediaState[m.id]) setMedia(m.id, 'ok'); continue; }
      if (marked && (await exists(cred, mpath)) !== false) { setMedia(m.id, 'ok'); continue; }
      setMedia(m.id, 'up');
      try {
        // Inhalt vorab einlesen – so fällt eine unlesbare Datei sofort auf
        const data = new Blob([await blob.arrayBuffer()], { type: blob.type || m.mime || 'application/octet-stream' });
        await upload(cred, mpath, data, data.type);
        known.items[uk] = { h: '1', m: Date.now() };
        delete rItems[uk]; // neuer Zeitstempel → Marker wird neu verteilt
        setMedia(m.id, 'ok');
      } catch (e) {
        if (/zu gross/i.test(e.message)) failedMedia.add(m.id); // andere Fehler: beim nächsten Abgleich erneut versuchen
        setMedia(m.id, 'err', e.message || String(e));
      }
    }

    // 4) Zusammenführen (pro Datensatz gewinnt die neuere Änderung, Löschungen gewinnen über ältere Stände)
    const tomb = { ...rTomb };
    for (const [k, t] of Object.entries(known.tomb)) tomb[k] = Math.max(tomb[k] || 0, t);
    const mergedItems = {};   // key -> {h, m}
    const mergedVals = {};    // key -> value
    const keys = new Set([...Object.keys(known.items), ...Object.keys(flat), ...Object.keys(rItems)]);
    for (const k of keys) {
      const l = known.items[k] && (k in flat || k.startsWith('u:')) ? { m: known.items[k].m, h: known.items[k].h, v: k.startsWith('u:') ? 1 : flat[k] } : null;
      const r = rItems[k] ? { m: rItems[k].m, v: rItems[k].v, h: null } : null;
      let w = !l ? r : !r ? l : (r.m > l.m ? r : l);
      if (!w) continue;
      if (tomb[k] && tomb[k] >= w.m) continue;
      if (w === r) w.h = k.startsWith('u:') ? '1' : hash(r.v);
      mergedItems[k] = { h: w.h, m: w.m };
      mergedVals[k] = w.v;
    }

    // 5) Lokal anwenden, falls sich etwas geändert hat
    const localDiffers = Object.keys(mergedItems).some((k) => !k.startsWith('u:') && (!(k in flat) || mergedItems[k].h !== known.items[k]?.h))
      || Object.keys(flat).some((k) => !(k in mergedItems));
    known = { items: mergedItems, tomb, synced: true };
    if (localDiffers) applyMerged(mergedVals);
    saveKnownSoon();

    // 6) Hochladen, falls der entfernte Stand abweicht
    const remoteDiffers = !remote
      || Object.keys(mergedItems).some((k) => !rItems[k] || rItems[k].m !== mergedItems[k].m)
      || Object.keys(rItems).some((k) => !(k in mergedItems))
      || Object.keys(tomb).length !== Object.keys(rTomb).length;
    if (remoteDiffers) {
      const items = {};
      for (const k of Object.keys(mergedItems)) items[k] = { v: mergedVals[k], m: mergedItems[k].m };
      const payload = { v: 1, at: Date.now(), items, tomb };
      await upload(cred, statePath, JSON.stringify(await encryptJson(payload, key)), 'application/json');
    }

    // 7) Fehlende Medien vom anderen Gerät laden
    for (const m of getState().config.media || []) {
      if (await getMediaBlob(m.id)) { if (!mediaState[m.id]) setMedia(m.id, 'ok'); continue; }
      if (!mergedItems['u:' + m.id]) { setMedia(m.id, 'wait'); continue; }
      setMedia(m.id, 'down');
      try {
        const blob = await download(cred, `sync/${folder}/m/${m.id}`, true);
        if (blob) { await putMediaBlob(m.id, blob); notifyMediaArrived(m.id); setMedia(m.id, 'ok'); }
        else setMedia(m.id, 'missing');
      } catch (e) { setMedia(m.id, 'err', e.message || String(e)); }
    }
    // Einträge für gelöschte Medien entfernen
    const ids = new Set((getState().config.media || []).map((m) => m.id));
    for (const id of Object.keys(mediaState)) if (!ids.has(id)) delete mediaState[id];

    mode = 'merge';
    setStatus({ lastSyncAt: Date.now(), error: null, media: { ...mediaState } });
  } catch (e) {
    setStatus({ error: String(e.message || e) });
  } finally {
    running = false;
    setStatus({ running: false });
    if (again) { again = false; setTimeout(syncOnce, 500); }
  }
}
const failedMedia = new Set();
let verifyMedia = true; // beim ersten Abgleich nach App-Start Server prüfen
let lastVerifyAt = 0;
// Medien-Status pro Datei: ok | up | down | wait | missing | big | err
const mediaState = {};
function setMedia(id, st, msg) {
  mediaState[id] = msg ? { st, msg } : { st };
  setStatus({ media: { ...mediaState } });
}

/** Alle Medien auf dem Server prüfen, fehlende erneut senden bzw. laden */
export function checkMediaNow() {
  failedMedia.clear(); verifyMedia = true;
  for (const id of Object.keys(mediaState)) if (mediaState[id].st !== 'ok') delete mediaState[id];
  verifyMedia = true;
  return syncOnce();
}

/** Zusammengeführten Stand in den Store schreiben (ohne Undo-Eintrag, Testlauf bleibt unberührt) */
function applyMerged(vals) {
  const cur = getState();
  const players = []; const series = []; const eventState = {}; const config = {};
  const order = (arr, pfx) => {
    const seen = new Set();
    const out = [];
    for (const x of arr) { const k = pfx + x.id; if (k in vals) { out.push(vals[k]); seen.add(k); } }
    for (const k of Object.keys(vals)) if (k.startsWith(pfx) && !seen.has(k)) out.push(vals[k]);
    return out;
  };
  players.push(...order(cur.real.players, 'p:'));
  series.push(...order(cur.real.series, 's:'));
  for (const [k, v] of Object.entries(vals)) {
    if (k.startsWith('e:')) eventState[k.slice(2)] = v;
    else if (k.startsWith('c:')) config[k.slice(2)] = v;
  }
  applying = true;
  mutate((d) => {
    d.real.players = players;
    d.real.series = series;
    d.real.eventState = eventState;
    d.config = { ...d.config, ...config };
  });
  applying = false;
  lastSeenUpdatedAt = getState().updatedAt;
}

// ---------- Steuerung ----------
let applying = false;
let lastSeenUpdatedAt = null;
let changeTimer = null;
let pollTimer = null;
let started = false;

const excludedRoute = () => /^#\/(tv|live|qr)/.test(location.hash);

export function startDeviceSync() {
  if (started) return;
  started = true;
  lastSeenUpdatedAt = getState()?.updatedAt;
  subscribe(() => {
    const st = getState();
    if (!st || applying || st.updatedAt === lastSeenUpdatedAt) return;
    lastSeenUpdatedAt = st.updatedAt;
    if (!getSyncCred() || excludedRoute()) return;
    clearTimeout(changeTimer);
    changeTimer = setTimeout(async () => { await loadKnown(); trackLocal(); syncOnce(); }, CHANGE_DELAY_MS);
  });
  const tick = () => {
    if (!getSyncCred() || excludedRoute() || document.visibilityState !== 'visible') return;
    if (Date.now() - lastVerifyAt > 10 * 60 * 1000) { lastVerifyAt = Date.now(); verifyMedia = true; }
    syncOnce();
  };
  pollTimer = setInterval(tick, POLL_MS);
  document.addEventListener('visibilitychange', tick);
  window.addEventListener('online', tick);
  window.addEventListener('hashchange', tick);
  setStatus({ enabled: !!getSyncCred() });
  setTimeout(tick, 1500);
}

/** Erstes Gerät: Sync einschalten (neues Passwort) */
export async function enableDeviceSync({ base, key }) {
  const cred = { base: base.replace(/\/+$/, ''), key: key.trim(), pass: randomPass() };
  setSyncCred(cred);
  failedMedia.clear(); verifyMedia = true;
  known = null; mode = 'merge';
  await syncOnce();
  if (status.error) { setSyncCred(null); setStatus({ enabled: false }); throw new Error(status.error); }
  return pairCode(cred);
}

/** Weiteres Gerät: mit Kopplungscode verbinden und den Stand des anderen Geräts übernehmen */
export async function joinDeviceSync(code, adopt = true) {
  const cred = parsePairCode(code);
  setSyncCred(cred);
  failedMedia.clear(); verifyMedia = true;
  known = null; mode = adopt ? 'adopt' : 'merge';
  await syncOnce();
  if (status.error) { setSyncCred(null); setStatus({ enabled: false }); mode = 'merge'; throw new Error(status.error); }
}

export function disableDeviceSync() {
  setSyncCred(null);
  setStatus({ enabled: false, error: null, lastSyncAt: null, media: {} });
}

export const syncNow = () => syncOnce();
