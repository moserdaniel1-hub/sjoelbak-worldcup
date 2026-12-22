// Zentraler Offline-First-Store
// - Zustand im Speicher, persistiert in IndexedDB (Fallback: localStorage)
// - Sync zwischen Fenstern/Tabs (Admin ↔ TV-Fenster) via BroadcastChannel
// - Mandanten (mehrere Turniere), Undo-Stack, Auto-Backups, Testlauf-Sandbox
import { get, set, del } from 'idb-keyval';
import { produce } from 'immer';
import { useSyncExternalStore } from 'react';
import { freshState, migrate, defaultConfig, emptyData } from './defaults';
import { uid } from './utils';
import { publishTarget } from './links';

const META_KEY = 'sjoelbak.meta.v1';
const WINDOW_ID = uid();
const chan = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('sjoelbak-sync') : null;

let meta = { tenants: [{ id: 'default', name: 'Emmentaler Sjoelbak Worldcup 2027' }], activeTenant: 'default' };
let state = null;
let idbOk = true;
const listeners = new Set();
let saveTimer = null;
let lastBackupAt = 0;
let lastSavedAt = 0;
let syncStatus = { lastPublishAt: null, error: null };

const stateKey = (t) => `t:${t}`;
const backupKey = (t) => `bk:${t}`;

async function idbGet(k) {
  if (idbOk) { try { return await get(k); } catch { idbOk = false; } }
  const raw = localStorage.getItem('sjb:' + k);
  return raw ? JSON.parse(raw) : undefined;
}
async function idbSet(k, v) {
  if (idbOk) { try { await set(k, v); return; } catch { idbOk = false; } }
  try { localStorage.setItem('sjb:' + k, JSON.stringify(v)); } catch { /* voll */ }
}
async function idbDel(k) {
  if (idbOk) { try { await del(k); } catch { /* */ } }
  localStorage.removeItem('sjb:' + k);
}

function emit() { listeners.forEach((l) => l()); }
function saveMeta() { localStorage.setItem(META_KEY, JSON.stringify(meta)); }

export async function initStore() {
  try { const m = JSON.parse(localStorage.getItem(META_KEY)); if (m?.tenants?.length) meta = m; } catch { /* */ }
  const s = await idbGet(stateKey(meta.activeTenant));
  state = s ? migrate(s) : freshState();
  lastBackupAt = Number(localStorage.getItem('sjb:lastBackup:' + meta.activeTenant) || 0);
  if (!s) await idbSet(stateKey(meta.activeTenant), state);
  // Schneller Spiegel in localStorage (Notfall-Wiederherstellung)
  chan?.addEventListener('message', (e) => {
    const msg = e.data;
    if (!msg || msg.from === WINDOW_ID) return;
    if (msg.type === 'state' && msg.tenant === meta.activeTenant) { state = migrate(msg.state); emit(); }
    if (msg.type === 'tenant') { loadTenant(msg.tenant, false); }
  });
  window.addEventListener('storage', (e) => {
    if (e.key === META_KEY) { try { const m = JSON.parse(e.newValue); if (m.activeTenant !== meta.activeTenant) loadTenant(m.activeTenant, false); } catch { /* */ } }
  });
}

export const getState = () => state;
export const getMeta = () => meta;
export const subscribe = (l) => { listeners.add(l); return () => listeners.delete(l); };
export function useStore() { return useSyncExternalStore(subscribe, getState); }
export function useMeta() { return useSyncExternalStore(subscribe, getMeta); }

function scheduleSave() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(persist, 120);
}
async function persist() {
  const s = state; const t = meta.activeTenant;
  await idbSet(stateKey(t), s);
  lastSavedAt = Date.now();
  // automatisches Hintergrund-Backup (höchstens alle 3 Minuten)
  if (Date.now() - lastBackupAt > 3 * 60 * 1000) await createBackup('Auto-Backup');
  maybePublish();
  emit();
}

/** Zustand ändern. opts.undo = Bezeichnung → Snapshot auf den Undo-Stack */
export function mutate(recipe, opts = {}) {
  const before = dataOf(state); // unveränderter (eingefrorener) Stand für Undo
  state = produce(state, (draft) => {
    if (opts.undo) {
      const d = draft.testMode && draft.test ? draft.test : draft.real;
      d.undo.push({ label: opts.undo, ts: Date.now(), players: before.players, series: before.series });
      if (d.undo.length > 30) d.undo.shift();
    }
    recipe(draft);
    draft.updatedAt = Date.now();
  });
  chan?.postMessage({ type: 'state', tenant: meta.activeTenant, state, from: WINDOW_ID });
  emit();
  scheduleSave();
}

/** Aktiver Datensatz (echt oder Testlauf) */
export const dataOf = (s) => (s.testMode && s.test ? s.test : s.real);
export const draftData = (d) => (d.testMode && d.test ? d.test : d.real);

export function undo() {
  const d = dataOf(state);
  if (!d.undo.length) return null;
  const last = d.undo[d.undo.length - 1];
  mutate((dr) => {
    const dd = draftData(dr);
    const u = dd.undo.pop();
    dd.players = u.players; dd.series = u.series;
  });
  return last.label;
}

// ---------- Backups ----------
export async function listBackups() { return (await idbGet(backupKey(meta.activeTenant))) || []; }
export async function createBackup(label = 'Manuell') {
  const list = await listBackups();
  const real = { ...state.real, undo: [] };
  list.unshift({ id: uid(), ts: Date.now(), label, state: { ...state, real, test: null, testMode: false } });
  while (list.length > 25) list.pop();
  await idbSet(backupKey(meta.activeTenant), list);
  lastBackupAt = Date.now();
  localStorage.setItem('sjb:lastBackup:' + meta.activeTenant, String(lastBackupAt));
  emit();
}
export async function restoreBackup(id) {
  const list = await listBackups();
  const b = list.find((x) => x.id === id);
  if (!b) return false;
  await createBackup('Vor Wiederherstellung');
  replaceState(b.state);
  return true;
}
export function replaceState(newState) {
  state = migrate(newState);
  chan?.postMessage({ type: 'state', tenant: meta.activeTenant, state, from: WINDOW_ID });
  emit(); scheduleSave();
}
export const getBackupInfo = () => ({ lastBackupAt, lastSavedAt, idbOk });

// ---------- Mandanten / Turniere ----------
async function loadTenant(id, broadcast = true) {
  await idbSet(stateKey(meta.activeTenant), state);
  meta = { ...meta, activeTenant: id };
  saveMeta();
  const s = await idbGet(stateKey(id));
  state = s ? migrate(s) : freshState();
  lastBackupAt = Number(localStorage.getItem('sjb:lastBackup:' + id) || 0);
  if (broadcast) chan?.postMessage({ type: 'tenant', tenant: id, from: WINDOW_ID });
  emit();
}
export const switchTenant = (id) => loadTenant(id, true);
export async function createTenant(name, copyBranding = true) {
  const id = uid();
  const cfg = copyBranding
    ? { ...structuredClone(state.config), title: name, activeEventId: state.config.events[0]?.id }
    : { ...defaultConfig(), title: name };
  await idbSet(stateKey(id), freshState(cfg));
  meta = { ...meta, tenants: [...meta.tenants, { id, name }] };
  saveMeta();
  await loadTenant(id, true);
}
export async function renameTenant(id, name) {
  meta = { ...meta, tenants: meta.tenants.map((t) => (t.id === id ? { ...t, name } : t)) };
  saveMeta(); emit();
}
export async function deleteTenant(id) {
  if (meta.tenants.length <= 1 || id === meta.activeTenant) return false;
  meta = { ...meta, tenants: meta.tenants.filter((t) => t.id !== id) };
  saveMeta();
  await idbDel(stateKey(id)); await idbDel(backupKey(id));
  emit();
  return true;
}

// ---------- Testlauf ----------
export function startTestMode(testData) {
  mutate((d) => {
    d.test = testData; d.testMode = true;
    d.tv = { override: null, anchor: Date.now(), warmupManual: false, liveReleased: false, cursor: 0 };
  });
}
export function endTestMode() {
  mutate((d) => {
    d.test = null; d.testMode = false;
    d.tv = { override: null, anchor: Date.now(), warmupManual: false, liveReleased: false, cursor: 0 };
  });
}
export { emptyData };

// ---------- Live-Online-Sync (optional) ----------
let publishTimer = null;
let publicSnapshotFn = null;
export function setPublicSnapshotFn(fn) {
  publicSnapshotFn = fn;
  // Beim Start einmal veröffentlichen – so kommen Logos & Musik auch ohne neue Änderung auf die Gäste-Seite
  if (!location.hash.startsWith('#/live') && !location.hash.startsWith('#/qr')) setTimeout(() => maybePublish(), 2000);
}
export const getSyncStatus = () => syncStatus;
function maybePublish() {
  if (!state || !publishTarget(state.config) || !publicSnapshotFn) return;
  clearTimeout(publishTimer);
  publishTimer = setTimeout(publishNow, 3000);
}
export async function publishNow() {
  const target = publishTarget(state.config);
  if (!target || !publicSnapshotFn) return false;
  try {
    let headers = { 'Content-Type': 'application/json' };
    if (target.headers?.trim()) headers = { ...headers, ...JSON.parse(target.headers) };
    const snap = publicSnapshotFn(state);
    // Logos & Musik für die Gäste-Seite (nur bei Änderungen hochgeladen)
    try {
      const { publishAssets } = await import('./publicassets');
      snap.assetsV = await publishAssets(state.config, target, headers);
    } catch (e) { console.warn('Gäste-Medien', e); }
    const res = await fetch(target.url, {
      method: target.method,
      headers,
      body: JSON.stringify(snap),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    syncStatus = { lastPublishAt: Date.now(), error: null };
  } catch (e) {
    syncStatus = { ...syncStatus, error: String(e.message || e) };
  }
  emit();
  return !syncStatus.error;
}
