import { useMemo, useState } from 'react';
import { dataOf } from '../../lib/store';
import { addPlayer, nextNr, dupMarkFor } from '../../lib/actions';
import { eventRanking, dayBoardHighscores } from '../../lib/ranking';
import { catColor } from '../../lib/defaults';
import { displayName, findDuplicates, splitName, fullName } from '../../lib/utils';
import { Btn, Toggle, toast } from '../ui';

/** Detailkarte im Admin */
export function PlayerCard({ state, player, compact }) {
  const { config } = state;
  const data = dataOf(state);
  const info = useMemo(() => {
    if (!player) return null;
    const rk = eventRanking(data.players, data.series, config.activeEventId, config.categories)[player.category] || [];
    const row = rk.find((r) => r.player.id === player.id);
    const hs = dayBoardHighscores(data.players, data.series, config.activeEventId)[player.category];
    return { row, hs: hs?.player.id === player.id ? hs : null };
  }, [player, data, config]);
  if (!player) return <div className="rounded-2xl border border-dashed border-slate-700 p-6 text-center text-slate-500">Kein Spieler gewählt – Suche nutzen oder „+ Neu“.</div>;
  const cat = config.categories.find((c) => c.id === player.category);
  const col = catColor(cat);
  const r = info.row;
  return (
    <div className="rounded-2xl border-2 border-[#e8c46a] bg-gradient-to-br from-[#4a3812]/70 via-[#1a1608]/80 to-[#0b1730]/90 p-4 shadow-[inset_0_1px_0_rgba(255,240,200,.3),0_0_26px_rgba(232,196,106,.25)]">
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="font-display text-2xl font-bold uppercase">#{player.nr} • {fullName(player)}</div>
          <div className="text-sm text-slate-400">
            <span className={`mr-2 rounded border px-1.5 py-0.5 text-xs font-bold uppercase ${col.chip}`}>{cat?.name || player.category}</span>
            Status: {r ? `${r.count}. Serie heute • Rang ${r.rank}` : 'noch keine Serie heute'}
          </div>
        </div>
        {player.consent === false && <span className="rounded bg-slate-700 px-2 py-1 text-xs">anonym auf TV</span>}
      </div>
      {r && (
        <div className={`mt-3 border-t border-slate-700 pt-3 ${compact ? 'flex items-center gap-4' : ''}`}>
          <div className="font-display text-2xl font-bold uppercase">Bestes Total: <span className="bc-gold-text">{r.best.total} Pkt.</span></div>
          <div className="text-sm text-slate-300">B1: {r.best.b1} | B2: {r.best.b2} | B3: {r.best.b3} • Re-Buys: <b>{r.rebuys}</b></div>
        </div>
      )}
      {info.hs && <div className="mt-2 inline-block rounded-md border border-[#f6dd96] bg-gradient-to-b from-[#f3d27a]/30 to-[#b98021]/30 px-2 py-1 text-xs font-semibold text-[#fde9b0] shadow-[0_0_12px_rgba(232,196,106,.3)]">+{config.bonusHighscore} Bonuspunkt (Tages-Highscore Brett {info.hs.board}: {info.hs.value})</div>}
      {!compact && (player.email || player.phone || player.street || player.city) && (
        <div className="mt-3 border-t border-slate-700 pt-2 text-xs text-slate-400">
          {[player.email, player.phone, [player.street, player.city].filter(Boolean).join(', '), player.club].filter(Boolean).join(' | ')}
        </div>
      )}
      {player.note && <div className="mt-1 text-xs text-amber-200/80">★ {player.note}</div>}
    </div>
  );
}

/** Duplikat-Vorschau mit Kontaktdaten */
export function DuplicateList({ dups, categories, onTake }) {
  if (!dups.length) return null;
  const exact = dups.some((d) => d.kind === 'exact');
  return (
    <div className={`rounded-xl border-2 p-3 ${exact ? 'border-red-500/70 bg-red-500/10' : 'border-amber-500/60 bg-amber-500/10'}`}>
      <div className={`mb-2 text-sm font-bold uppercase ${exact ? 'text-red-300' : 'text-amber-300'}`}>
        {exact ? '⚠ Namensgleicher Spieler bereits erfasst' : '⚠ Ähnliche Namen gefunden'}
      </div>
      <div className="space-y-2">
        {dups.slice(0, 4).map(({ player: p, kind }) => (
          <div key={p.id} className="rounded-lg border border-slate-700 bg-slate-900/80 p-2 text-sm">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold">#{p.nr} {displayName(p)} <span className="text-xs text-slate-400">({categories.find((c) => c.id === p.category)?.name}) {kind === 'exact' ? '• identisch' : '• ähnlich'}</span></span>
              {onTake && <Btn size="sm" variant="blueOutline" onClick={() => onTake(p)}>Übernehmen</Btn>}
            </div>
            <div className="mt-1 text-xs text-slate-400">
              {[p.street, p.city].filter(Boolean).join(', ') || 'keine Adresse'} • {p.email || 'keine E-Mail'} • {p.phone || 'kein Telefon'}{p.club ? ` • ${p.club}` : ''}
            </div>
            {p.note && <div className="text-xs text-amber-200/80">Vermerk: {p.note}</div>}
          </div>
        ))}
      </div>
    </div>
  );
}

/** Inline-Schnellerfassung (Overlay rechts im Admin, TV bleibt unberührt) */
export function NewPlayerPanel({ state, onDone, onCancel, initialName = '' }) {
  const { config } = state;
  const players = dataOf(state).players;
  const [name, setName] = useState(initialName);
  const [cat, setCat] = useState('');
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ email: '', phone: '', street: '', city: '', club: '' });
  const [consent, setConsent] = useState(true);
  const [dupChoice, setDupChoice] = useState(null); // null | 'new'
  const [markStyle, setMarkStyle] = useState('num');
  const { first, last } = splitName(name);
  const dups = useMemo(() => findDuplicates(players, first, last), [players, first, last]);
  const exact = dups.some((d) => d.kind === 'exact');
  const nr = nextNr(players);
  const canSave = last.trim() && cat && (!exact || dupChoice === 'new');

  const take = (p) => { toast(`Bestehender Spieler #${p.nr} übernommen`); onDone(p); };
  const save = () => {
    if (!canSave) return;
    let dupMark = '', note = '';
    if (exact && dupChoice === 'new') {
      const twin = dups.find((d) => d.kind === 'exact').player;
      dupMark = markStyle === 'star' ? '★' : dupMarkFor(players, first, last);
      note = `Namensgleich mit #${twin.nr}${f.city ? ` – wohnt in ${f.city}` : ''}`;
    }
    const p = addPlayer({ first, last, category: cat, ...f, consent, dupMark, note });
    toast(`Spieler #${p.nr} ${displayName(p)} angelegt`);
    onDone(p);
  };

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between border-b border-amber-500/40 bg-gradient-to-r from-amber-500/20 to-transparent px-4 py-3">
        <div className="font-display text-xl font-bold uppercase">＋ Neuer Spieler <span className="block text-sm font-normal text-slate-400">(Schnellerfassung)</span></div>
        <span className="rounded-lg border border-amber-500/60 bg-slate-900 px-3 py-1 text-sm">Start-Nr. #{nr} (Auto)</span>
      </div>
      <div className="flex-1 space-y-4 overflow-y-auto p-4">
        <label className="block">
          <span className="label">Vor- & Nachname (erforderlich)</span>
          <input className="input !border-amber-500/70 text-lg" autoFocus value={name} onChange={(e) => { setName(e.target.value); setDupChoice(null); }} placeholder="z. B. Lukas Gerber" />
          {last && <span className="mt-1 block text-xs text-slate-400">Anzeige auf TV: <b className="uppercase text-slate-200">{displayName({ first, last })}</b></span>}
        </label>
        <DuplicateList dups={dups} categories={config.categories} onTake={take} />
        {exact && (
          <div className="space-y-2 rounded-xl border border-slate-700 bg-slate-900/70 p-3">
            <div className="text-sm text-slate-300">Ist das eine <b>andere Person</b> mit gleichem Namen?</div>
            <div className="flex flex-wrap gap-2">
              <Btn size="sm" variant={dupChoice === 'new' ? 'gold' : 'ghost'} onClick={() => setDupChoice('new')}>Als neue Person speichern</Btn>
              <select className="rounded-md border border-slate-700 bg-slate-900 px-2 text-sm" value={markStyle} onChange={(e) => setMarkStyle(e.target.value)}>
                <option value="num">Markierung {dupMarkFor(players, first, last) || '(2)'}</option>
                <option value="star">Markierung ★</option>
              </select>
            </div>
          </div>
        )}
        <div>
          <span className="label">Kategorie (erforderlich)</span>
          <div className="grid grid-cols-3 gap-2">
            {config.categories.map((c) => (
              <button key={c.id} onClick={() => setCat(c.id)}
                className={`rounded-lg border-2 px-2 py-3 font-display text-lg font-bold uppercase ${cat === c.id ? 'border-amber-400 bg-amber-500/20 text-amber-300' : 'border-slate-700 bg-slate-900 text-slate-300'}`}>
                {cat === c.id && '✓ '}{c.name}
              </button>
            ))}
          </div>
        </div>
        <button onClick={() => setOpen(!open)} className="flex items-center gap-2 font-semibold text-amber-400">
          {open ? '▼' : '▶'} Kontakt & Adresse <span className="font-normal text-slate-400">(optional / später nachpflegen)</span>
        </button>
        {open && (
          <div className="grid gap-3">
            <input className="input" placeholder="E-Mail" type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} />
            <input className="input" placeholder="Telefon" type="tel" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} />
            <input className="input" placeholder="Strasse" value={f.street} onChange={(e) => setF({ ...f, street: e.target.value })} />
            <input className="input" placeholder="PLZ / Ort" value={f.city} onChange={(e) => setF({ ...f, city: e.target.value })} />
            <input className="input" placeholder="Verein (optional)" value={f.club} onChange={(e) => setF({ ...f, club: e.target.value })} />
          </div>
        )}
        <Toggle checked={consent} onChange={setConsent} label="Datenschutz: Name & Resultat dürfen öffentlich angezeigt werden"
          hint="Kontaktdaten bleiben immer intern. Ohne Einwilligung erscheint auf TV/Handy nur „Spieler #Nr“." />
      </div>
      <div className="flex gap-2 border-t border-slate-700 p-4">
        <Btn variant="ghost" onClick={onCancel}>Abbrechen</Btn>
        <Btn variant="green" className="flex-1 flex-col !gap-0" disabled={!canSave} onClick={save}>
          <span>✓ Speichern & direkt Punkte eintragen</span>
          <span className="text-xs font-normal opacity-90">Legt #{nr} {name || '…'} an & öffnet Serie</span>
        </Btn>
      </div>
    </div>
  );
}
