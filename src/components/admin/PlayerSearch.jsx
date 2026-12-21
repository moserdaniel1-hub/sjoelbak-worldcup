import { useMemo, useState } from 'react';
import { displayName, norm } from '../../lib/utils';
import { catColor } from '../../lib/defaults';
import { Btn } from '../ui';

const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');

export function filterPlayers(players, q, letter) {
  const t = q.trim();
  let list = players;
  if (t) {
    const num = t.replace(/^#/, '');
    if (/^\d+$/.test(num)) list = list.filter((p) => String(p.nr).startsWith(num));
    else {
      const n = norm(t);
      list = list.filter((p) => (norm(p.first) + norm(p.last)).includes(n) || (norm(p.last) + norm(p.first)).includes(n) || norm(p.city).includes(n));
    }
  }
  if (letter) list = list.filter((p) => norm(p.last).toUpperCase().startsWith(letter));
  return [...list].sort((a, b) => (/^#?\d+$/.test(t) ? a.nr - b.nr : a.last.localeCompare(b.last, 'de') || a.first.localeCompare(b.first, 'de')));
}

export default function PlayerSearch({ players, categories, selectedId, onSelect, onNew, listHeight = 'h-72', autoFocus }) {
  const [q, setQ] = useState('');
  const [letter, setLetter] = useState('');
  const list = useMemo(() => filterPlayers(players, q, letter), [players, q, letter]);
  const present = useMemo(() => new Set(players.map((p) => norm(p.last)[0]?.toUpperCase())), [players]);

  return (
    <div className="flex flex-col gap-3">
      <div className="flex gap-2">
        <div className="relative flex-1">
          <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-500">🔍</span>
          <input className="input pl-9" placeholder="Spieler suchen: #Nr, Name …" value={q} autoFocus={autoFocus}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && list[0]) { e.preventDefault(); onSelect(list[0].id); setQ(''); e.currentTarget.blur(); } }} />
          {q && <button onClick={() => setQ('')} className="absolute right-2 top-1/2 -translate-y-1/2 rounded px-2 text-slate-400">✕</button>}
        </div>
        {onNew && <Btn variant="blue" onClick={onNew} title="Neuer Spieler">＋ Neu</Btn>}
      </div>
      <div className="flex flex-wrap gap-1">
        <button onClick={() => setLetter('')} className={`h-8 min-w-8 rounded-md border px-2 text-sm font-semibold ${!letter ? 'border-amber-500 bg-amber-500/20 text-amber-300' : 'border-slate-700 bg-slate-900 text-slate-400'}`}>Alle</button>
        {LETTERS.map((l) => (
          <button key={l} disabled={!present.has(l)} onClick={() => setLetter(letter === l ? '' : l)}
            className={`h-8 w-8 rounded-md border text-sm font-semibold disabled:opacity-25 ${letter === l ? 'border-amber-500 bg-amber-500/20 text-amber-300' : 'border-slate-700 bg-slate-900 text-slate-300'}`}>{l}</button>
        ))}
      </div>
      <div className={`${listHeight} overflow-y-auto rounded-xl border border-slate-700 bg-slate-900/60`}>
        {list.map((p) => {
          const cat = categories.find((c) => c.id === p.category);
          return (
            <button key={p.id} onClick={() => onSelect(p.id)}
              className={`flex w-full items-center gap-3 border-b border-slate-800 px-3 py-2.5 text-left transition ${p.id === selectedId ? 'bg-amber-500/15 text-amber-200' : 'hover:bg-slate-800'}`}>
              <span className="w-12 font-mono text-sm text-slate-400">#{p.nr}</span>
              <span className="flex-1 truncate font-semibold uppercase">{displayName(p)}</span>
              <span className={`h-2.5 w-2.5 rounded-full ${catColor(cat).dot}`} title={cat?.name} />
            </button>
          );
        })}
        {!list.length && <div className="p-4 text-center text-slate-500">Keine Treffer. {onNew && <button onClick={onNew} className="text-blue-400 underline">Neuen Spieler anlegen</button>}</div>}
      </div>
    </div>
  );
}
