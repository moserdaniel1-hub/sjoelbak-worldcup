// Fachliche Aktionen (alle über mutate → automatisch gespeichert, synchronisiert, Undo-fähig)
import { mutate, draftData, dataOf, getState, createBackup } from './store';
import { uid, norm } from './utils';

export function validateBoards(values, boards, max) {
  const errs = [];
  if (values.some((v) => v === '' || v == null)) errs.push('Bitte alle 3 Bretter ausfüllen.');
  values.forEach((v, i) => { if (v !== '' && (isNaN(v) || v < 0 || v > max)) errs.push(`Feld ${i + 1}: 0–${max} Pkt. erlaubt.`); });
  if (new Set(boards).size !== boards.length) errs.push('Jedes Brett darf nur einmal vorkommen (kein Brett doppelt).');
  const total = values.reduce((a, v) => a + (Number(v) || 0), 0);
  if (total > max * 3) errs.push(`Total max. ${max * 3} Pkt.`);
  return errs;
}

/** values[i] gehört zu Brett boards[i] (1–3) */
export function toSeries(values, boards) {
  const s = {};
  boards.forEach((b, i) => (s[`b${b}`] = Number(values[i])));
  s.total = s.b1 + s.b2 + s.b3;
  return s;
}

export function saveSeries(playerId, values, boards) {
  const st = getState();
  const s = { id: uid(), eventId: st.config.activeEventId, playerId, ...toSeries(values, boards), ts: Date.now() };
  mutate((d) => { draftData(d).series.push(s); }, { undo: 'Serie gespeichert' });
  return s;
}
export function updateSeries(id, values, boards) {
  mutate((d) => {
    const s = draftData(d).series.find((x) => x.id === id);
    if (s) Object.assign(s, toSeries(values, boards), { editedAt: Date.now() });
  }, { undo: 'Serie bearbeitet' });
}
export function deleteSeries(id) {
  mutate((d) => { const dd = draftData(d); dd.series = dd.series.filter((x) => x.id !== id); }, { undo: 'Serie gelöscht' });
}

export const nextNr = (players) => players.reduce((m, p) => Math.max(m, p.nr || 0), 0) + 1;

/** Markierung für Namensgleiche: (2), (3) … */
export function dupMarkFor(players, first, last) {
  const k = norm(first) + norm(last);
  const n = players.filter((p) => norm(p.first) + norm(p.last) === k).length;
  return n ? `(${n + 1})` : '';
}

export function addPlayer(p) {
  const st = getState();
  const players = dataOf(st).players;
  const player = { id: uid(), nr: p.nr && !players.some((x) => x.nr === Number(p.nr)) ? Number(p.nr) : nextNr(players),
    first: '', last: '', category: st.config.categories[0]?.id, email: '', phone: '', street: '', city: '', club: '', note: '',
    dupMark: '', consent: true, createdAt: Date.now(), ...p };
  player.nr = Number(player.nr);
  mutate((d) => { draftData(d).players.push(player); }, { undo: `Spieler #${player.nr} angelegt` });
  return player;
}
export function updatePlayer(id, patch) {
  mutate((d) => {
    const p = draftData(d).players.find((x) => x.id === id);
    if (p) Object.assign(p, patch, { updatedAt: Date.now() });
  }, { undo: 'Spieler bearbeitet' });
}
export function deletePlayer(id) {
  mutate((d) => {
    const dd = draftData(d);
    dd.players = dd.players.filter((x) => x.id !== id);
    dd.series = dd.series.filter((s) => s.playerId !== id);
  }, { undo: 'Spieler gelöscht' });
}

export async function endEvent() {
  const ev = getState().config.activeEventId;
  mutate((d) => {
    draftData(d).eventState[ev] = { ended: true, endedAt: Date.now() };
    d.tv.override = null;
  });
  if (!getState().testMode) await createBackup('Event-Ende');
}
export function reopenEvent() {
  const ev = getState().config.activeEventId;
  mutate((d) => { draftData(d).eventState[ev] = { ended: false }; d.tv.anchor = Date.now(); });
}

export function setConfig(recipe) { mutate((d) => recipe(d.config)); }
