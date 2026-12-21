import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useStore } from '../lib/store';
import { publicSnapshot, exportResultsPdf } from '../lib/exporters';
import { eventRanking, worldcupStandings, records, dayBoardHighscores, eventStats, nextEvent, isEventEnded } from '../lib/ranking';
import { useNow } from '../components/ui';
import { catColor } from '../lib/defaults';
import { displayName, fmtDate, fmtTime, fmtDuration, parseDate } from '../lib/utils';

/** /live – Smartphone-Ansicht (nur öffentliche Daten) */
export default function Live() {
  const [params] = useSearchParams();
  const src = params.get('src');
  const local = useStore();
  const [remote, setRemote] = useState(null);
  const [err, setErr] = useState(null);

  useEffect(() => {
    if (!src) return;
    let alive = true;
    const load = () => fetch(`${src}${src.includes('?') ? '&' : '?'}t=${Date.now()}`, { cache: 'no-store' }).then((r) => r.json()).then((d) => { if (alive) { setRemote(d); setErr(null); } }).catch((e) => alive && setErr(String(e.message || e)));
    load();
    const t = setInterval(load, 15000);
    return () => { alive = false; clearInterval(t); };
  }, [src]);

  const pub = useMemo(() => (src ? remote : publicSnapshot(local)), [src, remote, local]);
  if (!pub) return <div className="flex h-dvh items-center justify-center p-6 text-center text-slate-300">{err ? `Keine Verbindung: ${err}` : 'Lade Live-Rangliste …'}</div>;
  return <LiveView pub={pub} wantPdf={params.get('pdf') === '1'} updated={src ? pub.generatedAt : Date.now()} />;
}

function LiveView({ pub, wantPdf, updated }) {
  const c = pub.config;
  const [eventId, setEventId] = useState(c.activeEventId);
  const [tab, setTab] = useState(c.categories[0]?.id);
  const rk = useMemo(() => eventRanking(pub.players, pub.series, eventId, c.categories), [pub, eventId, c.categories]);
  const ev = c.events.find((e) => e.id === eventId);
  const st = eventStats(c, pub.players, pub.series, eventId);
  const tabs = [...c.categories.map((x) => ({ id: x.id, label: x.name })), { id: 'hs', label: 'Highscores' }, { id: 'wc', label: 'Worldcup' }];

  return (
    <div className="min-h-dvh bg-[radial-gradient(ellipse_at_top,#1e3a8a_0%,#020617_60%)] pb-10 text-white">
      <header className="px-4 pb-3 pt-5">
        <div className="font-display text-sm font-semibold uppercase tracking-widest text-amber-400">{c.venueName} • {c.locationShort}</div>
        <h1 className="font-display text-3xl font-extrabold uppercase leading-tight">{c.title}</h1>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <span className="flex items-center gap-1.5 rounded-md bg-red-600 px-2 py-0.5 text-xs font-bold uppercase"><span className="live-dot h-2 w-2 rounded-full bg-white" />Live</span>
          <select value={eventId} onChange={(e) => setEventId(e.target.value)} className="rounded-md border border-slate-600 bg-slate-900 px-2 py-1 text-sm">
            {c.events.map((e) => <option key={e.id} value={e.id}>{e.name} – {fmtDate(e.date)}</option>)}
          </select>
          <span className="text-xs text-slate-400">Stand {fmtTime(updated)}</span>
        </div>
        <div className="mt-2 text-xs text-slate-300">{st.seriesCount} Serien • {st.participants} Teilnehmer • Ø {st.avg} Pkt.</div>
        <Countdown config={c} ended={pub.eventState?.[c.activeEventId]?.ended} />
        <button onClick={() => exportResultsPdf(pub, eventId)} className={`mt-3 w-full rounded-xl border-2 px-4 py-3 font-display text-lg font-bold uppercase ${wantPdf ? 'border-amber-400 bg-amber-500 text-slate-900' : 'border-slate-600 bg-slate-900/70 text-slate-200'}`}>📄 Rangliste als PDF herunterladen</button>
      </header>
      <nav className="no-scrollbar sticky top-0 z-10 flex gap-1 overflow-x-auto border-y border-slate-800 bg-slate-950/95 px-2 py-2 backdrop-blur">
        {tabs.map((t) => (
          <button key={t.id} onClick={() => setTab(t.id)} className={`whitespace-nowrap rounded-lg px-3 py-2 text-sm font-bold uppercase ${tab === t.id ? 'bg-amber-500 text-slate-900' : 'text-slate-300'}`}>{t.label}</button>
        ))}
      </nav>
      <main className="px-3 pt-3">
        {c.categories.some((x) => x.id === tab) && <CategoryList cat={c.categories.find((x) => x.id === tab)} rows={rk[tab] || []} />}
        {tab === 'hs' && <Highscores pub={pub} eventId={eventId} />}
        {tab === 'wc' && <Worldcup pub={pub} />}
      </main>
      <footer className="mt-8 text-center text-xs text-slate-500">{ev?.name} • {fmtDate(ev?.date, true)} • {c.website}</footer>
    </div>
  );
}

/** Countdown zum nächsten Event bzw. Hinweis „läuft jetzt“ */
function Countdown({ config, ended }) {
  const now = useNow(1000);
  const active = config.events.find((e) => e.id === config.activeEventId);
  const aStart = active ? parseDate(active.date, active.start).getTime() : 0;
  const aEnd = active ? parseDate(active.date, active.end).getTime() : 0;
  let ev, label, running = false;
  if (active && !ended && now < aEnd) { ev = active; running = now >= aStart; label = running ? 'Läuft jetzt' : 'Nächster Event'; }
  else { ev = nextEvent(config, now); label = 'Nächster Event'; }
  if (!ev) return <div className="mt-3 rounded-xl border border-slate-700 bg-slate-900/70 p-3 text-center text-sm text-slate-300">Saisonende – bis zum nächsten Worldcup!</div>;
  const target = parseDate(ev.date, ev.start).getTime();
  return (
    <div className="mt-3 rounded-xl border-2 border-amber-500/70 bg-slate-950/70 p-3 text-center">
      <div className="font-display text-sm font-bold uppercase tracking-wider text-amber-400">{label}: {ev.name}</div>
      <div className="text-sm text-slate-200">{fmtDate(ev.date, true)} • {ev.start}–{ev.end} Uhr</div>
      {running
        ? <div className="mt-1 flex items-center justify-center gap-2 font-display text-2xl font-bold uppercase text-red-400"><span className="live-dot h-3 w-3 rounded-full bg-red-500" />Live – Resultate laufen ein</div>
        : <div className="mt-1 font-display text-3xl font-extrabold tabular-nums">{fmtDuration(target - now)}</div>}
    </div>
  );
}

function CategoryList({ cat, rows }) {
  const col = catColor(cat);
  return (
    <div className={`overflow-hidden rounded-2xl border-2 bg-slate-950/70 ${col.frame}`}>
      <div className={`px-4 py-2 font-display text-xl font-bold uppercase ${col.head}`}>{cat.name}</div>
      <div className="grid grid-cols-[34px_1fr_34px_34px_34px_46px] gap-1 bg-slate-900 px-3 py-1.5 text-[11px] font-semibold uppercase text-slate-400">
        <span>#</span><span>Name</span><span className="text-center">B1</span><span className="text-center">B2</span><span className="text-center">B3</span><span className="text-right">Total</span>
      </div>
      {rows.map((r, i) => (
        <div key={r.player.id} className={`grid grid-cols-[34px_1fr_34px_34px_34px_46px] items-center gap-1 border-b border-white/5 px-3 py-2 text-sm ${i === 0 ? col.leader : ''}`}>
          <span className="font-bold text-slate-300">{i === 0 ? '★' : r.rank}</span>
          <span className="min-w-0"><span className="block truncate font-semibold uppercase">{displayName(r.player, true)}</span>{r.rebuys > 0 && <span className="block text-[10px] text-slate-400">{r.count} Serien</span>}</span>
          <span className="text-center text-slate-300">{r.best.b1}</span><span className="text-center text-slate-300">{r.best.b2}</span><span className="text-center text-slate-300">{r.best.b3}</span>
          <span className="text-right font-bold text-amber-400">{r.best.total}</span>
        </div>
      ))}
      {!rows.length && <div className="p-4 text-center text-sm text-slate-400">Noch keine Resultate.</div>}
    </div>
  );
}

function Highscores({ pub, eventId }) {
  const c = pub.config;
  const day = dayBoardHighscores(pub.players, pub.series, eventId);
  const dayRec = records(c, pub.players, pub.series, eventId);
  const wcRec = records(c, pub.players, pub.series);
  const st = eventStats(c, pub.players, pub.series, eventId);
  const Box = ({ title, children }) => <div className="rounded-2xl border border-slate-700 bg-slate-950/70 p-4"><div className="mb-2 font-display text-lg font-bold uppercase text-amber-400">{title}</div>{children}</div>;
  return (
    <div className="space-y-3">
      <Box title="Beste Bretter heute">
        <div className="grid grid-cols-3 gap-2 text-center">{st.best.map((v, i) => <div key={i} className="rounded-lg bg-slate-900 p-2"><div className="text-xs text-slate-400">Brett {i + 1}</div><div className="font-display text-3xl font-bold">{v}</div></div>)}</div>
      </Box>
      {c.categories.map((cat) => (
        <Box key={cat.id} title={cat.name}>
          <Row k="Tages-Highscore 1 Brett" v={day[cat.id] ? `${day[cat.id].value} – ${displayName(day[cat.id].player, true)} (+${c.bonusHighscore} Bonus)` : '–'} />
          <Row k="Beste Serie heute" v={dayRec[cat.id]?.total ? `${dayRec[cat.id].total.value} – ${displayName(dayRec[cat.id].total.player, true)}` : '–'} />
          <Row k="Worldcup-Rekord 1 Brett" v={wcRec[cat.id]?.board ? `${wcRec[cat.id].board.value} – ${displayName(wcRec[cat.id].board.player, true)}` : '–'} />
          <Row k="Worldcup-Rekord 3 Bretter" v={wcRec[cat.id]?.total ? `${wcRec[cat.id].total.value} – ${displayName(wcRec[cat.id].total.player, true)}` : '–'} />
        </Box>
      ))}
    </div>
  );
}
const Row = ({ k, v }) => <div className="flex justify-between gap-3 border-b border-slate-800 py-1.5 text-sm"><span className="text-slate-400">{k}</span><span className="text-right font-semibold">{v}</span></div>;

function Worldcup({ pub }) {
  const c = pub.config;
  const wc = useMemo(() => worldcupStandings(c, pub.players, pub.series, pub.eventState), [pub, c]);
  const done = c.events.filter((e) => isEventEnded(pub.eventState, e.id)).length;
  const [cat, setCat] = useState(c.categories[0]?.id);
  const rows = wc[cat] || [];
  return (
    <div className="space-y-3">
      <div className="text-xs font-semibold uppercase text-amber-300">Stand nach {done} von {c.events.length} Events (nur abgeschlossene Events zählen)</div>
      <div className="flex gap-1">{c.categories.map((x) => <button key={x.id} onClick={() => setCat(x.id)} className={`flex-1 rounded-lg border px-2 py-2 text-xs font-bold uppercase ${cat === x.id ? 'border-amber-400 bg-amber-500/20 text-amber-300' : 'border-slate-700 text-slate-400'}`}>{x.name}</button>)}</div>
      <div className="overflow-hidden rounded-2xl border border-slate-700 bg-slate-950/70">
        <div className="grid gap-1 bg-slate-900 px-3 py-1.5 text-[11px] font-semibold uppercase text-slate-400" style={{ gridTemplateColumns: `28px 1fr repeat(${c.events.length}, 34px) 40px` }}>
          <span>#</span><span>Name</span>{c.events.map((e, i) => <span key={e.id} className="text-center">E{i + 1}</span>)}<span className="text-right">Tot.</span>
        </div>
        {rows.map((r) => (
          <div key={r.player.id} className="grid items-center gap-1 border-b border-white/5 px-3 py-2 text-sm" style={{ gridTemplateColumns: `28px 1fr repeat(${c.events.length}, 34px) 40px` }}>
            <span className="font-bold text-slate-300">{r.rank}</span>
            <span className="truncate font-semibold uppercase">{displayName(r.player, true)}</span>
            {r.vals.map((v, i) => <span key={i} className={`text-center ${r.dropped[i] ? 'text-slate-600 line-through' : r.played[i] ? 'text-slate-200' : 'text-slate-700'}`}>{r.played[i] ? v : '–'}{r.details[i]?.bonus ? <span className="text-amber-400">★</span> : null}</span>)}
            <span className="text-right font-bold text-amber-400">{r.total}</span>
          </div>
        ))}
        {!rows.length && <div className="p-4 text-center text-sm text-slate-400">Noch keine Worldcup-Punkte.</div>}
      </div>
      <p className="text-xs text-slate-500">Punkte: {c.points.join(', ')}, danach {c.pointsRest} • ★ = inkl. +{c.bonusHighscore} Bonus Tages-Highscore (1 Brett) • {c.dropResults} Streichresultat (durchgestrichen).</p>
    </div>
  );
}
