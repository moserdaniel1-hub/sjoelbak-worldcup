import { useCallback, useEffect, useMemo, useState } from 'react';
import { saveSeries, updateSeries, deleteSeries, validateBoards } from '../../lib/actions';
import { dataOf, undo } from '../../lib/store';
import { displayName, fmtMoney, fmtTime } from '../../lib/utils';
import { Btn, toast } from '../ui';

const EMPTY = ['', '', ''];

export default function ScoreEntry({ state, player, compact = false, onSaved }) {
  const { config } = state;
  const max = config.maxPerBoard || 152;
  const data = dataOf(state);
  const [vals, setVals] = useState(EMPTY);
  const [boards, setBoards] = useState([1, 2, 3]);
  const [active, setActive] = useState(0);
  const [editId, setEditId] = useState(null);
  const [errors, setErrors] = useState([]);

  const reset = useCallback(() => { setVals(EMPTY); setBoards([1, 2, 3]); setActive(0); setEditId(null); setErrors([]); }, []);
  useEffect(() => { reset(); }, [player?.id, reset]);

  const total = vals.reduce((a, v) => a + (Number(v) || 0), 0);
  const ended = data.eventState?.[config.activeEventId]?.ended;

  const typeDigit = useCallback((d) => {
    const cur = vals[active];
    const nv = cur === '0' ? String(d) : cur + d;
    if (nv.length > 3 || Number(nv) > max) return; // ungültig → ignorieren
    const next = [...vals]; next[active] = nv;
    setVals(next);
    if (nv.length === 3 || Number(nv) * 10 > max) setActive(Math.min(2, active + 1)); // automatisch weiter
    setErrors([]);
  }, [vals, active, max]);
  const backspace = useCallback(() => {
    if (vals[active] === '' && active > 0) { setActive(active - 1); return; }
    const next = [...vals]; next[active] = vals[active].slice(0, -1); setVals(next);
  }, [vals, active]);
  const nextField = useCallback(() => setActive((a) => (a + 1) % 3), []);
  const quick = (fn) => setVals((vs) => { const n = [...vs]; n[active] = String(Math.max(0, Math.min(max, fn(Number(vs[active]) || 0)))); return n; });

  const submit = useCallback(() => {
    if (!player) { toast('Bitte zuerst einen Spieler wählen', 'warn'); return; }
    if (ended) { toast('Event ist beendet – bitte zuerst wieder öffnen', 'warn'); return; }
    const errs = validateBoards(vals, boards, max);
    setErrors(errs);
    if (errs.length) return;
    if (editId) { updateSeries(editId, vals, boards); toast(`Serie aktualisiert: ${total} Pkt.`); }
    else { saveSeries(player.id, vals, boards); toast(`✓ #${player.nr} ${displayName(player)} – ${total} Pkt. gespeichert`); }
    reset();
    onSaved?.();
  }, [player, vals, boards, max, editId, total, reset, onSaved, ended]);

  // Tastatur-Unterstützung (externe Tastatur / Desktop)
  useEffect(() => {
    const h = (e) => {
      const tag = e.target.tagName;
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(tag) || e.target.isContentEditable) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (/^\d$/.test(e.key)) { e.preventDefault(); typeDigit(e.key); }
      else if (e.key === 'Backspace') { e.preventDefault(); backspace(); }
      else if (e.key === 'Tab' || e.key === 'ArrowRight') { e.preventDefault(); nextField(); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); setActive((a) => (a + 2) % 3); }
      else if (e.key === 'Enter') { e.preventDefault(); submit(); }
      else if (e.key === 'Escape') reset();
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [typeDigit, backspace, nextField, submit, reset]);

  const setBoard = (i, b) => {
    setBoards((bs) => {
      const n = [...bs]; const j = n.indexOf(b);
      if (j >= 0 && j !== i) n[j] = bs[i]; // tauschen statt doppelt
      n[i] = b; return n;
    });
  };

  const playerSeries = useMemo(() => player ? data.series.filter((s) => s.playerId === player.id && s.eventId === config.activeEventId).sort((a, b) => b.ts - a.ts) : [], [data.series, player, config.activeEventId]);
  const evSeries = data.series.filter((s) => s.eventId === config.activeEventId).length;

  const startEdit = (s) => {
    setEditId(s.id); setVals([String(s.b1), String(s.b2), String(s.b3)]); setBoards([1, 2, 3]); setActive(0); setErrors([]);
  };
  const doDelete = (s) => { if (confirm(`Serie ${s.b1}/${s.b2}/${s.b3} = ${s.total} Pkt. löschen?`)) { deleteSeries(s.id); if (editId === s.id) reset(); toast('Serie gelöscht', 'warn'); } };
  const doUndo = () => { const l = undo(); toast(l ? `↶ Rückgängig: ${l}` : 'Nichts rückgängig zu machen', l ? 'ok' : 'warn'); reset(); };

  const keyCls = `rounded-xl border border-slate-600 bg-gradient-to-b from-slate-700 to-slate-800 font-display font-bold text-white shadow active:scale-95 active:bg-slate-600 ${compact ? 'h-12 text-2xl' : 'h-16 text-3xl'}`;

  return (
    <div className="flex flex-col gap-3">
      {editId && (
        <div className="flex items-center justify-between rounded-lg border border-blue-500/60 bg-blue-500/10 px-3 py-2 text-sm text-blue-200">
          ✎ Bearbeite bestehende Serie <button onClick={reset} className="rounded bg-slate-800 px-2 py-1">Abbrechen</button>
        </div>
      )}
      {ended && <div className="rounded-lg border border-red-500/60 bg-red-500/10 px-3 py-2 text-sm text-red-200">Event ist beendet. Eingabe gesperrt (TV-Steuerung → „Event wieder öffnen“).</div>}
      <div className="grid grid-cols-3 gap-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className="flex flex-col gap-1">
            <select value={boards[i]} onChange={(e) => setBoard(i, Number(e.target.value))}
              className="rounded-md border border-slate-700 bg-slate-900 px-2 py-1 text-sm font-semibold text-slate-300">
              {[1, 2, 3].map((b) => <option key={b} value={b}>Brett {b}</option>)}
            </select>
            <button onClick={() => setActive(i)}
              className={`flex items-center justify-center rounded-xl border-2 font-display font-extrabold tabular-nums transition ${compact ? 'h-16 text-4xl' : 'h-24 text-6xl'} ${active === i ? 'border-amber-400 bg-slate-950 text-amber-300 shadow-[0_0_24px_rgba(245,158,11,.35)]' : 'border-slate-700 bg-slate-950/70 text-white'}`}>
              {vals[i] === '' ? <span className="text-slate-600">–</span> : vals[i]}
            </button>
            <span className="text-center text-xs text-slate-500">max. {max} Pkt.</span>
          </div>
        ))}
      </div>
      <div className={`flex items-center justify-center rounded-xl border border-amber-500/50 bg-amber-500/10 font-display font-bold uppercase ${compact ? 'py-2 text-2xl' : 'py-3 text-3xl'}`}>
        Total diese Serie:&nbsp;<span className="text-amber-400">{total} Pkt.</span>
      </div>
      {errors.length > 0 && <ul className="rounded-lg border border-red-500/60 bg-red-500/10 px-3 py-2 text-sm text-red-200">{errors.map((e) => <li key={e}>⚠ {e}</li>)}</ul>}
      <div className="grid grid-cols-4 gap-2">
        <div className="col-span-3 grid grid-cols-3 gap-2">
          {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => <button key={n} className={keyCls} onClick={() => typeDigit(String(n))}>{n}</button>)}
          <button className={`${keyCls} !text-base`} onClick={backspace}>⌫ Löschen</button>
          <button className={keyCls} onClick={() => typeDigit('0')}>0</button>
          <button className={`${keyCls} !text-base`} onClick={nextField}>Brett ⇥</button>
        </div>
        <div className="grid gap-2">
          <button className={`${keyCls} !text-lg`} onClick={() => quick((v) => v + 5)}>+5</button>
          <button className={`${keyCls} !text-lg`} onClick={() => quick((v) => v + 10)}>+10</button>
          <button className={`${keyCls} !text-lg !text-amber-300`} onClick={() => quick(() => max)}>Max {max}</button>
          <button className={`${keyCls} !text-base`} onClick={() => setVals((vs) => { const n = [...vs]; n[active] = ''; return n; })}>Feld ✕</button>
        </div>
      </div>
      <Btn variant="green" size={compact ? 'lg' : 'xl'} onClick={submit} disabled={!player || ended} className="w-full flex-col !gap-0 uppercase">
        <span>✓ {editId ? 'Änderung speichern' : 'Resultat speichern'} (Enter)</span>
        {!compact && player && <span className="text-sm font-normal normal-case opacity-90">Speichert die Serie für #{player.nr} {displayName(player)} • aktualisiert TV-Rangliste sofort</span>}
      </Btn>
      <div className="grid grid-cols-2 gap-2">
        <Btn variant="dark" size="sm" onClick={doUndo} disabled={!data.undo.length}>↶ Letzte Eingabe rückgängig</Btn>
        <Btn variant="dark" size="sm" onClick={reset}>⟲ Neue Serie starten ({fmtMoney(config.entryFee, config.currency)})</Btn>
      </div>
      {player && (
        <div className="rounded-xl border border-slate-700 bg-slate-900/60">
          <div className="border-b border-slate-700 px-3 py-2 text-sm font-semibold uppercase text-slate-400">Serien heute von {displayName(player)} ({playerSeries.length})</div>
          <div className="max-h-48 overflow-y-auto">
            {playerSeries.map((s, i) => (
              <div key={s.id} className={`flex items-center gap-2 border-b border-slate-800 px-3 py-1.5 text-sm ${editId === s.id ? 'bg-blue-500/10' : ''}`}>
                <span className="w-12 text-slate-500">{fmtTime(s.ts)}</span>
                <span className="flex-1 font-mono">{s.b1} / {s.b2} / {s.b3}</span>
                <span className="w-14 text-right font-bold text-amber-400">{s.total}</span>
                {i === 0 && playerSeries.length > 1 && <span className="text-xs text-slate-500">neueste</span>}
                <button onClick={() => startEdit(s)} className="rounded px-2 py-1 text-blue-300 hover:bg-slate-800">✎</button>
                <button onClick={() => doDelete(s)} className="rounded px-2 py-1 text-red-400 hover:bg-slate-800">🗑</button>
              </div>
            ))}
            {!playerSeries.length && <div className="px-3 py-2 text-sm text-slate-500">Noch keine Serie heute.</div>}
          </div>
        </div>
      )}
      <div className="flex items-center justify-between rounded-xl border border-emerald-600/40 bg-emerald-500/5 px-4 py-2 text-sm">
        <span className="text-slate-300">💰 Kasse Event: <b>{evSeries}</b> Serien × {fmtMoney(config.entryFee, config.currency)}</span>
        <span className="font-display text-xl font-bold text-emerald-300">{fmtMoney(evSeries * config.entryFee, config.currency)}</span>
      </div>
    </div>
  );
}
