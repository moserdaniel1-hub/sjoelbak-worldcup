import { useMemo, useState } from 'react';
import { useStore, dataOf } from '../lib/store';
import { addPlayer, updatePlayer, deletePlayer, nextNr, dupMarkFor } from '../lib/actions';
import { exportPlayersXlsx, exportPlayersCsv } from '../lib/exporters';
import { catColor } from '../lib/defaults';
import { findDuplicates } from '../lib/utils';
import { filterPlayers } from '../components/admin/PlayerSearch';
import { DuplicateList } from '../components/admin/PlayerParts';
import { Btn, PageHeader, Toggle, toast } from '../components/ui';

const EMPTY = { nr: '', first: '', last: '', category: '', email: '', phone: '', street: '', city: '', club: '', note: '', dupMark: '', consent: true };

export default function Players() {
  const state = useStore();
  const { config } = state;
  const data = dataOf(state);
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('');
  const [form, setForm] = useState(null); // null | {…, id?}
  const [page, setPage] = useState(1);
  const [per, setPer] = useState(10);

  const seriesCount = useMemo(() => { const m = new Map(); data.series.forEach((s) => m.set(s.playerId, (m.get(s.playerId) || 0) + 1)); return m; }, [data.series]);
  const filtered = useMemo(() => {
    const l = filterPlayers(data.players, q, '').filter((p) => !cat || p.category === cat);
    return q.trim() ? l : [...l].sort((a, b) => a.nr - b.nr);
  }, [data.players, q, cat]);
  const pages = Math.max(1, Math.ceil(filtered.length / per));
  const shown = filtered.slice((page - 1) * per, page * per);
  const dups = useMemo(() => (form ? findDuplicates(data.players, form.first, form.last, form.id) : []), [form, data.players]);
  const exact = dups.some((d) => d.kind === 'exact');

  const startNew = () => setForm({ ...EMPTY, category: config.categories[0]?.id, nr: nextNr(data.players) });
  const set = (k) => (e) => setForm({ ...form, [k]: e.target ? e.target.value : e });
  const save = () => {
    if (!form.last.trim()) return toast('Nachname ist erforderlich', 'err');
    if (!form.category) return toast('Kategorie wählen', 'err');
    const nr = Number(form.nr);
    if (nr && data.players.some((p) => p.nr === nr && p.id !== form.id)) return toast(`Start-Nr. #${nr} ist bereits vergeben`, 'err');
    const payload = { ...form, nr: nr || nextNr(data.players) };
    if (exact && !payload.dupMark) {
      payload.dupMark = dupMarkFor(data.players.filter((p) => p.id !== form.id), form.first, form.last);
      if (!payload.note) payload.note = `Namensgleich mit #${dups.find((d) => d.kind === 'exact').player.nr}`;
    }
    if (form.id) { const { id, ...rest } = payload; updatePlayer(id, rest); toast('Spieler gespeichert'); }
    else { const p = addPlayer(payload); toast(`Spieler #${p.nr} angelegt`); }
    setForm(null);
  };
  const remove = (p) => {
    const n = seriesCount.get(p.id) || 0;
    if (confirm(`#${p.nr} ${p.first} ${p.last} löschen?${n ? `\nAchtung: ${n} Serie(n) werden ebenfalls gelöscht (Undo im Admin möglich).` : ''}`)) { deletePlayer(p.id); toast('Spieler gelöscht', 'warn'); }
  };

  const chip = (id, label, count) => (
    <button key={id || 'all'} onClick={() => { setCat(id); setPage(1); }}
      className={`rounded-full border-2 px-4 py-2 font-semibold uppercase ${cat === id ? 'border-blue-400 bg-blue-600 text-white shadow-[0_0_20px_rgba(59,130,246,.4)]' : 'border-slate-700 bg-slate-900 text-slate-300'}`}>
      {label} ({count})
    </button>
  );

  return (
    <div className="min-h-dvh bg-slate-950">
      <PageHeader title="Spieler-Verwaltung & Stammdaten" subtitle={`Turnier-Admin / Spieler-Datenbank${state.testMode ? ' • TESTLAUF' : ''}`} icon="👥" />
      <main className="mx-auto max-w-[1600px] space-y-5 p-4 sm:p-6">
        <div className="flex flex-wrap items-center gap-3">
          <input className="input !w-80" placeholder="🔍 Suchen nach Name, #Nr, Ort …" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} />
          {chip('', 'Alle', data.players.length)}
          {config.categories.map((c) => chip(c.id, c.name, data.players.filter((p) => p.category === c.id).length))}
          <div className="ml-auto flex flex-wrap gap-2">
            <Btn variant="green" onClick={() => exportPlayersXlsx(state)}>📄 Excel (.xlsx)</Btn>
            <Btn variant="dark" onClick={() => exportPlayersCsv(state)}>CSV</Btn>
            <Btn variant="blue" onClick={startNew}>＋ Neuer Spieler</Btn>
          </div>
        </div>

        {form && (
          <section className="rounded-2xl border border-slate-700 border-t-4 border-t-amber-500 bg-slate-800/60">
            <header className="flex items-center gap-3 border-b border-slate-700 px-5 py-3">
              <h2 className="font-display text-xl font-bold uppercase">✎ Spieler {form.id ? 'bearbeiten' : 'erfassen'}</h2>
              <span className="rounded-md border border-slate-600 px-2 py-0.5 text-sm text-slate-300">{form.id ? `#${form.nr}` : `Neu: #${form.nr}`}</span>
            </header>
            <div className="grid gap-4 p-5 md:grid-cols-2 xl:grid-cols-4">
              <label><span className="label">Start-Nr.</span><input className="input" type="number" value={form.nr} onChange={set('nr')} /></label>
              <label><span className="label">Vorname</span><input className="input" value={form.first} onChange={set('first')} autoFocus /></label>
              <label><span className="label">Nachname *</span><input className="input" value={form.last} onChange={set('last')} /></label>
              <label><span className="label">Kategorie *</span>
                <select className="input" value={form.category} onChange={set('category')}>{config.categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
              </label>
              <label><span className="label">E-Mail</span><input className="input" type="email" value={form.email} onChange={set('email')} /></label>
              <label><span className="label">Telefon</span><input className="input" type="tel" value={form.phone} onChange={set('phone')} /></label>
              <label><span className="label">Strasse</span><input className="input" value={form.street} onChange={set('street')} /></label>
              <label><span className="label">PLZ / Ort</span><input className="input" value={form.city} onChange={set('city')} /></label>
              <label><span className="label">Verein (optional)</span><input className="input" value={form.club} onChange={set('club')} /></label>
              <label><span className="label">Markierung (Namensgleiche)</span><input className="input" value={form.dupMark} placeholder="z. B. (2) oder ★" onChange={set('dupMark')} /></label>
              <label className="md:col-span-2"><span className="label">Vermerk</span><input className="input" value={form.note} placeholder="z. B. Namensgleich mit #12 – wohnt in Burgdorf" onChange={set('note')} /></label>
              <div className="md:col-span-2"><Toggle checked={form.consent !== false} onChange={(v) => setForm({ ...form, consent: v })} label="Name & Resultat öffentlich (TV / Handy)" hint="Kontaktdaten werden nie öffentlich angezeigt." /></div>
              <div className="md:col-span-2"><DuplicateList dups={dups} categories={config.categories} onTake={(p) => { setForm({ ...EMPTY, ...p }); toast(`#${p.nr} zum Bearbeiten geöffnet`); }} /></div>
            </div>
            <div className="flex justify-end gap-2 border-t border-slate-700 px-5 py-3">
              <Btn variant="ghost" onClick={() => setForm(null)}>Abbrechen</Btn>
              <Btn variant="gold" onClick={save}>✓ Spieler speichern{exact && !form.id && !form.dupMark ? ' (mit Markierung)' : ''}</Btn>
            </div>
          </section>
        )}

        <section className="overflow-hidden rounded-2xl border border-slate-700 bg-slate-800/50">
          <h2 className="px-5 py-4 text-lg font-semibold">Registrierte Turnierteilnehmer ({filtered.length})</h2>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] text-left">
              <thead className="bg-slate-900/70 text-sm text-slate-400">
                <tr>{['#Nr', 'Name', 'Kategorie', 'E-Mail', 'Telefon', 'Ort', 'Serien', 'Aktionen'].map((h) => <th key={h} className="px-5 py-3 font-medium">{h}</th>)}</tr>
              </thead>
              <tbody>
                {shown.map((p) => {
                  const c = config.categories.find((x) => x.id === p.category);
                  return (
                    <tr key={p.id} className="border-t border-slate-700/70 hover:bg-slate-800/60">
                      <td className="px-5 py-3 font-mono text-slate-300">#{String(p.nr).padStart(2, '0')}</td>
                      <td className="px-5 py-3">{p.last}, {p.first} {p.dupMark && <span className="text-amber-400">{p.dupMark}</span>}
                        {p.note && <div className="text-xs text-amber-200/70">{p.note}</div>}
                        {p.consent === false && <div className="text-xs text-slate-500">anonym öffentlich</div>}</td>
                      <td className="px-5 py-3"><span className={`rounded border px-2 py-0.5 text-xs font-bold uppercase ${catColor(c).chip}`}>{c?.name || p.category}</span></td>
                      <td className="px-5 py-3 text-slate-300">{p.email}</td>
                      <td className="px-5 py-3 text-slate-300">{p.phone}</td>
                      <td className="px-5 py-3 text-slate-300">{p.city}</td>
                      <td className="px-5 py-3 text-slate-300">{seriesCount.get(p.id) || 0}</td>
                      <td className="px-5 py-3">
                        <button onClick={() => setForm({ ...EMPTY, ...p })} className="mr-2 rounded px-2 py-1 text-slate-200 hover:bg-slate-700" title="Bearbeiten">✎</button>
                        <button onClick={() => remove(p)} className="rounded px-2 py-1 text-red-400 hover:bg-slate-700" title="Löschen">🗑</button>
                      </td>
                    </tr>
                  );
                })}
                {!shown.length && <tr><td colSpan={8} className="px-5 py-10 text-center text-slate-500">Keine Spieler gefunden.</td></tr>}
              </tbody>
            </table>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-700 px-5 py-3 text-sm text-slate-400">
            <span>Zeige {filtered.length ? (page - 1) * per + 1 : 0} bis {Math.min(page * per, filtered.length)} von {filtered.length} Einträgen</span>
            <div className="flex items-center gap-1">
              <button disabled={page <= 1} onClick={() => setPage(page - 1)} className="h-9 w-9 rounded border border-slate-700 disabled:opacity-30">‹</button>
              {Array.from({ length: pages }, (_, i) => i + 1).slice(Math.max(0, page - 3), Math.max(0, page - 3) + 5).map((n) => (
                <button key={n} onClick={() => setPage(n)} className={`h-9 w-9 rounded border ${n === page ? 'border-blue-500 bg-blue-600 text-white' : 'border-slate-700'}`}>{n}</button>
              ))}
              <button disabled={page >= pages} onClick={() => setPage(page + 1)} className="h-9 w-9 rounded border border-slate-700 disabled:opacity-30">›</button>
              <span className="ml-3">Einträge pro Seite:</span>
              <select className="rounded border border-slate-700 bg-slate-900 px-2 py-1" value={per} onChange={(e) => { setPer(Number(e.target.value)); setPage(1); }}>{[10, 25, 50, 100].map((n) => <option key={n}>{n}</option>)}</select>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
