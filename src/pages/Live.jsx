import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useStore } from '../lib/store';
import { publicSnapshot, exportResultsPdf } from '../lib/exporters';
import { eventRanking, worldcupStandings, records, dayBoardHighscores, eventStats, nextEvent, isEventEnded, worldcupRevealed, seasonComplete } from '../lib/ranking';
import { useNow } from '../components/ui';
import { catColor } from '../lib/defaults';
import { displayName, fmtDate, fmtTime, parseDate, copyText } from '../lib/utils';
import { Crest, StadiumBg, FlipCountdown, CountdownPhoto } from '../components/tv/Brand';
import { getMediaUrl } from '../lib/media';
import { publicMediaIds, siblingUrl } from '../lib/publicassets';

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
  return <LiveView pub={pub} src={src} local={src ? null : local.config} wantPdf={params.get('pdf') === '1'} updated={src ? pub.generatedAt : Date.now()} />;
}

const TAB_STYLE = {
  gold: { on: 'bg-gradient-to-b from-[#f3d27a] to-[#b98021] text-[#2a1a02] border-[#f6dd96] shadow-[0_0_16px_rgba(232,196,106,.5)]', off: 'text-[#f0cd6e] border-[#e8c46a]/50 bg-[#2a2210]/60' },
  red: { on: 'bg-gradient-to-b from-[#e0364c] to-[#8a0d1f] text-white border-[#ff8a98] shadow-[0_0_16px_rgba(224,54,76,.5)]', off: 'text-[#ff6b7d] border-[#e0364c]/50 bg-[#2a0d12]/60' },
  cyan: { on: 'bg-gradient-to-b from-[#2bb8dd] to-[#0a5679] text-white border-[#8fe3f7] shadow-[0_0_16px_rgba(43,184,221,.5)]', off: 'text-[#5fd3f0] border-[#2bb8dd]/50 bg-[#0a2230]/60' },
  green: { on: 'bg-gradient-to-b from-[#22c55e] to-[#0c6b3a] text-white border-[#86efac]', off: 'text-[#4ade80] border-[#22c55e]/50 bg-[#0a2416]/60' },
  violet: { on: 'bg-gradient-to-b from-[#8b5cf6] to-[#4a1d96] text-white border-[#c4b5fd]', off: 'text-[#a78bfa] border-[#8b5cf6]/50 bg-[#1a1030]/60' },
};

function LiveView({ pub, src, local, wantPdf, updated }) {
  const c = pub.config;
  const assets = useGuestAssets(pub, src, local);
  const [eventId, setEventId] = useState(c.activeEventId);
  const [tab, setTab] = useState(c.categories[0]?.id);
  const rk = useMemo(() => eventRanking(pub.players, pub.series, eventId, c.categories), [pub, eventId, c.categories]);
  const highs = useMemo(() => dayBoardHighscores(pub.players, pub.series, eventId), [pub, eventId]);
  const ev = c.events.find((e) => e.id === eventId);
  const st = eventStats(c, pub.players, pub.series, eventId);
  const ended = !!pub.eventState?.[c.activeEventId]?.ended;
  const tabs = [
    ...c.categories.map((x) => ({ id: x.id, label: x.name, color: x.color || 'gold' })),
    { id: 'hs', label: 'Highscores', icon: '★', color: 'gold' },
    { id: 'wc', label: 'Worldcup', icon: '🏆', color: 'gold' },
  ];

  return (
    <div className="relative min-h-dvh pb-24 text-white">
      <StadiumBg config={c} fixed mobile />
      <div className="relative mx-auto max-w-xl">
        <header className="px-4 pb-3 pt-4 text-center">
          {/* Seil mit Logo */}
          <div className="relative flex items-center justify-center">
            <div className="bc-rope absolute inset-x-[-16px] top-1/2 -translate-y-1/2" />
            <div className="relative rounded-full bg-[#071029] p-1 shadow-[0_0_30px_rgba(232,196,106,.35)]"><Crest config={c} size={104} url={assets.logo} /></div>
          </div>
          <h1 className="bc-gold-text mt-3 font-display text-[34px] font-extrabold uppercase leading-[1.02]">{c.title}</h1>
          <div className="mt-1 font-display text-sm font-semibold uppercase tracking-widest text-slate-300">{c.venueName} • {c.locationShort}</div>
          <div className="mt-3 flex flex-wrap items-center justify-center gap-2 text-sm">
            <span className={`flex items-center gap-1.5 rounded-full px-3 py-1 font-display font-bold uppercase ${ended ? 'border border-slate-500 bg-slate-800/80 text-slate-200' : 'bc-live !rounded-full !px-3 !py-1'}`}>
              <span className={`h-2 w-2 rounded-full ${ended ? 'bg-slate-400' : 'live-dot bg-white'}`} />{ended ? 'Beendet' : 'Live-Event'}
            </span>
            <label className="relative">
              <select value={eventId} onChange={(e) => setEventId(e.target.value)} className="bc-glass-soft appearance-none rounded-full py-1 pl-3 pr-7 font-display font-bold uppercase text-white">
                {c.events.map((e) => <option key={e.id} value={e.id}>{e.name} • {fmtDate(e.date)}</option>)}
              </select>
              <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-slate-300">⇅</span>
            </label>
            <span className="bc-glass-soft rounded-full px-3 py-1 text-slate-200">🕒 Stand {fmtTime(updated)}</span>
          </div>
          <div className="bc-glass-soft mx-auto mt-2 inline-block rounded-full px-4 py-1 text-sm text-slate-200">{st.seriesCount} Serien • {st.participants} Teilnehmer • Ø {st.avg} Pkt.</div>
          <Countdown config={c} ended={ended} />
          <SponsorCarousel logos={assets.sponsors} />
          <button onClick={() => exportResultsPdf(pub, eventId, { assets: { logo: assets.logo, sponsors: assets.sponsors } })} className={`bc-btn ${wantPdf ? 'bc-gold' : 'bc-slate'} mt-4 w-full py-3.5 text-lg`}>
            <span className="bc-ico">📄</span> Rangliste als PDF herunterladen
          </button>
        </header>
        <nav className="sticky top-0 z-10 border-y border-[#e8c46a]/25 bg-[#050b1a]/90 px-3 py-2.5 backdrop-blur">
          <div className="flex flex-wrap justify-center gap-2">
            {tabs.map((t) => {
              const ts = TAB_STYLE[t.color] || TAB_STYLE.gold;
              return (
                <button key={t.id} onClick={() => setTab(t.id)}
                  className={`min-w-[30%] flex-1 whitespace-nowrap rounded-lg border px-2 py-2 font-display text-[15px] font-bold uppercase transition ${tab === t.id ? ts.on : ts.off}`}>
                  {t.icon ? `${t.icon} ${t.label}` : `[ ${t.label} ]`}
                </button>
              );
            })}
          </div>
        </nav>
        <main className="px-3 pt-4">
          {c.categories.some((x) => x.id === tab) && <CategoryList cat={c.categories.find((x) => x.id === tab)} rows={rk[tab] || []} high={highs[tab]} ev={ev} avg={st.byCat?.[tab]?.avg} />}
          {tab === 'hs' && <Highscores pub={pub} eventId={eventId} />}
          {tab === 'wc' && <Worldcup pub={pub} />}
        </main>
        {assets.sponsors.length > 0 && <SponsorGridLive logos={assets.sponsors} />}
        <footer className="mt-8 text-center font-display text-sm uppercase tracking-wide text-[#e8c46a]/80">{ev?.name} • {fmtDate(ev?.date, true)} • {c.website}</footer>
      </div>
      {c.music?.enabled && <MusicButton tracks={assets.music} volume={c.music.volume} />}
    </div>
  );
}

const DEFAULT_MUSIC = `${import.meta.env.BASE_URL}music/ambient.mp3`;

/** Logos & Musik: lokal direkt aus dem Speicher, auf Gäste-Handys aus der hochgeladenen Nachbar-Datei */
function useGuestAssets(pub, src, localConfig) {
  const [a, setA] = useState({ logo: null, sponsors: [], music: [] });
  // Gäste-Handy: Version aus dem Snapshot; fehlt sie (älterer Stand), trotzdem versuchen, alle 2 Min. neu
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (!src || pub.assetsV) return undefined;
    const t = setInterval(() => setTick((x) => x + 1), 120000);
    return () => clearInterval(t);
  }, [src, pub.assetsV]);
  const v = src ? pub.assetsV || `t${tick}` : localConfig && JSON.stringify(publicMediaIds(localConfig));
  useEffect(() => {
    if (!v) return undefined;
    let alive = true;
    (async () => {
      if (src) {
        const r = await fetch(`${siblingUrl(src, '-assets.json')}${src.includes('?') ? '&' : '?'}v=${v}`);
        if (!r.ok) return;
        const d = await r.json();
        if (alive) setA({ logo: d.logo || null, sponsors: d.sponsors || [], music: (d.music || []).map((x) => siblingUrl(src, x)) });
      } else {
        const ids = publicMediaIds(localConfig);
        const [logo, sponsors, music] = await Promise.all([
          ids.logo ? getMediaUrl(ids.logo) : null,
          Promise.all(ids.sponsors.map(getMediaUrl)), Promise.all(ids.music.map(getMediaUrl)),
        ]);
        if (alive) setA({ logo, sponsors: sponsors.filter(Boolean), music: music.filter(Boolean) });
      }
    })().catch(() => {});
    return () => { alive = false; };
  }, [v, src]); // eslint-disable-line react-hooks/exhaustive-deps
  return a;
}

/** Ein Sponsoren-Logo nach dem anderen (wechselt alle 4 Sekunden) */
function SponsorCarousel({ logos }) {
  const [i, setI] = useState(0);
  useEffect(() => {
    if (logos.length < 2) return undefined;
    const t = setInterval(() => setI((x) => x + 1), 4000);
    return () => clearInterval(t);
  }, [logos.length]);
  if (!logos.length) return null;
  const url = logos[i % logos.length];
  return (
    <div className="bc-glass mt-3 rounded-2xl px-3 pb-3 pt-2 text-center">
      <div className="font-display text-xs font-bold uppercase tracking-[.25em] text-[#e8c46a]">Mit Unterstützung von</div>
      <div className="relative mt-2 h-28 overflow-hidden rounded-xl bg-white">
        <img key={url} src={url} alt="Sponsor" className="anim-fadeup absolute inset-3 h-[calc(100%-24px)] w-[calc(100%-24px)] object-contain" />
      </div>
    </div>
  );
}

/** Alle Sponsoren unten auf der Seite */
function SponsorGridLive({ logos }) {
  return (
    <section className="mt-8 px-3">
      <h2 className="text-center font-display text-lg font-bold uppercase tracking-widest text-[#e8c46a]">Unsere Sponsoren &amp; Partner</h2>
      <div className="mt-3 grid grid-cols-2 gap-2.5">
        {logos.map((url, i) => (
          <div key={i} className="relative h-24 overflow-hidden rounded-xl bg-white"><img src={url} alt="Sponsor" className="absolute inset-2.5 h-[calc(100%-20px)] w-[calc(100%-20px)] object-contain" /></div>
        ))}
      </div>
    </section>
  );
}

/** Musik-Knopf: Handys erlauben Musik nur nach Antippen – läuft dann leise im Hintergrund */
function MusicButton({ tracks, volume }) {
  const ref = useRef(null);
  const idx = useRef(0);
  const [on, setOn] = useState(false);
  const list = tracks.length ? tracks : [DEFAULT_MUSIC];
  const audio = () => {
    if (!ref.current) {
      ref.current = new Audio();
      ref.current.addEventListener('ended', () => {
        idx.current += 1;
        const l = ref.current.__list;
        ref.current.src = l[idx.current % l.length];
        ref.current.play().catch(() => {});
      });
    }
    const a = ref.current;
    a.__list = list;
    a.loop = list.length <= 1;
    a.volume = Math.min(1, Math.max(0.05, (volume ?? 35) / 100));
    return a;
  };
  useEffect(() => () => ref.current?.pause(), []);
  const toggle = () => {
    const a = audio();
    if (on) { a.pause(); setOn(false); return; }
    if (!a.src) a.src = list[idx.current % list.length];
    a.play().then(() => setOn(true)).catch(() => setOn(false));
  };
  return (
    <button onClick={toggle} aria-label="Musik"
      className={`fixed bottom-[max(16px,env(safe-area-inset-bottom))] right-4 z-30 flex items-center gap-2 rounded-full border-2 px-4 py-2.5 font-display text-base font-bold uppercase shadow-xl backdrop-blur ${on ? 'border-[#e8c46a] bg-[#e8c46a] text-slate-900' : 'border-[#e8c46a]/70 bg-[#050b1a]/85 text-[#e8c46a]'}`}>
      {on ? '🎵 Musik an' : '🔈 Musik abspielen'}
    </button>
  );
}

/** Flip-Countdown zum nächsten Event bzw. Hinweis „läuft jetzt“ */
function Countdown({ config, ended }) {
  const now = useNow(1000);
  const active = config.events.find((e) => e.id === config.activeEventId);
  const aStart = active ? parseDate(active.date, active.start).getTime() : 0;
  const aEnd = active ? parseDate(active.date, active.end).getTime() : 0;
  let ev, label, running = false;
  if (active && !ended && now < aEnd) { ev = active; running = now >= aStart; label = running ? 'Läuft jetzt' : 'Nächster Event'; }
  else { ev = nextEvent(config, now, true); label = 'Nächster Event'; }
  if (!ev) return <div className="bc-glass mt-4 rounded-2xl p-4 text-center font-display text-xl font-bold uppercase"><span className="bc-gold-text">Saisonende – bis zum nächsten Worldcup!</span></div>;
  const target = parseDate(ev.date, ev.start).getTime();
  return (
    <div className="bc-glass relative mt-4 overflow-hidden rounded-2xl px-3 pb-3 pt-3 text-center">
      <CountdownPhoto config={config} dim={0.55} />
      <div className="relative font-display text-xl font-bold uppercase"><span className="mr-1">🏅</span><span className="bc-gold-text">{label}: {ev.name}</span></div>
      <div className="relative font-display text-[15px] uppercase tracking-wide text-slate-200">{fmtDate(ev.date, true)} • {ev.start} – {ev.end} Uhr</div>
      {running
        ? <div className="relative mt-2 flex items-center justify-center gap-2 font-display text-2xl font-bold uppercase text-red-400"><span className="live-dot h-3 w-3 rounded-full bg-red-500" />Live – Resultate laufen ein</div>
        : <FlipCountdown ms={target - now} className="relative mt-2 text-[clamp(28px,9.2vw,46px)]" labelSize="11px" />}
    </div>
  );
}

function CategoryList({ cat, rows, high, ev, avg }) {
  const col = catColor(cat);
  const cols = 'grid-cols-[30px_minmax(0,1fr)_34px_34px_34px_48px]';
  const share = async () => {
    const url = location.href.replace(/([?&])pdf=1&?/, '$1').replace(/[?&]$/, '');
    if (navigator.share) { try { await navigator.share({ title: 'Live-Rangliste', url }); return; } catch { /* abgebrochen */ } }
    if (await copyText(url)) alert('Link kopiert – jetzt teilen!');
  };
  return (
    <div className={`overflow-hidden rounded-2xl ${col.frame}`}>
      <div className={`flex items-center gap-2 px-4 py-2.5 font-display text-xl font-bold uppercase ${col.head}`}><span className="bc-star">★</span><span className="flex-1">Kategorie: {cat.name}</span>{avg > 0 && <span className="rounded-md bg-black/30 px-2 py-0.5 text-sm text-white">Ø {avg} Pkt.</span>}</div>
      <div className={`grid ${cols} gap-1 border-b border-[#e8c46a]/25 bg-gradient-to-b from-[#16264a] to-[#0d1830] px-3 py-1.5 font-display text-[13px] font-semibold uppercase text-slate-300`}>
        <span>#</span><span>Name</span><span className="text-center">B1</span><span className="text-center">B2</span><span className="text-center">B3</span><span className="text-right text-[#f3cf6d]">Total</span>
      </div>
      {rows.map((r, i) => (
        <div key={r.player.id} className={`bc-row grid ${cols} items-center gap-1 border-b border-white/[.06] px-3 py-2 text-sm ${i === 0 ? col.leader : ''}`}>
          <span className="font-display text-base font-bold text-slate-300">{i === 0 ? <span className="bc-star text-lg">★</span> : r.rank}</span>
          <span className="min-w-0">
            <span className="flex items-center"><span className="truncate font-display text-[16px] font-semibold uppercase">{displayName(r.player, true)}</span>{high?.player.id === r.player.id && <span className="bc-hs shrink-0">★ HS</span>}</span>
            {r.rebuys > 0 && <span className="block text-[10px] text-slate-400">{r.count} Serien</span>}
          </span>
          <span className="text-center text-slate-200">{r.best.b1}</span><span className="text-center text-slate-200">{r.best.b2}</span><span className="text-center text-slate-200">{r.best.b3}</span>
          <span className="bc-total -my-2 flex items-center justify-end self-stretch pr-1 font-display text-base font-bold">{r.best.total}</span>
        </div>
      ))}
      {!rows.length && (
        <div className="p-4 pb-5">
          <div className="bc-glass-soft rounded-xl px-4 py-6 text-center">
            <div className="text-5xl drop-shadow-[0_0_16px_rgba(232,196,106,.6)]">🏆</div>
            <div className="mt-3 font-semibold text-white">Das Turnier startet bald! Noch keine Resultate erfasst.</div>
            <div className="mt-1 text-sm text-slate-300">Erste Ergebnisse erscheinen live ab Spielbeginn{ev?.start ? ` (${ev.start} Uhr)` : ''}.</div>
          </div>
          <div className="mt-4 flex justify-center">
            <button onClick={share} className="bc-glass-soft rounded-xl px-4 py-2.5 font-semibold text-white">📱 Live-Rangliste scannen & teilen</button>
          </div>
        </div>
      )}
    </div>
  );
}

function Highscores({ pub, eventId }) {
  const c = pub.config;
  const day = dayBoardHighscores(pub.players, pub.series, eventId);
  const dayRec = records(c, pub.players, pub.series, eventId);
  const wcRec = records(c, pub.players, pub.series);
  const st = eventStats(c, pub.players, pub.series, eventId);
  const Box = ({ title, children }) => <div className="bc-glass rounded-2xl p-4"><div className="bc-gold-text mb-2 font-display text-lg font-bold uppercase">{title}</div>{children}</div>;
  return (
    <div className="space-y-3">
      <Box title="Beste Bretter heute">
        <div className="grid grid-cols-3 gap-2 text-center">{st.best.map((v, i) => <div key={i} className="bc-glass-soft rounded-lg p-2"><div className="text-xs text-slate-400">Brett {i + 1}</div><div className="font-display text-3xl font-bold text-[#f3cf6d]">{v}</div></div>)}</div>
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
  if (!worldcupRevealed(c, pub.eventState)) {
    const last = c.events[c.events.length - 1];
    return (
      <div className="bc-glass rounded-2xl p-6 text-center">
        <div className="text-6xl">🤫🏆</div>
        <div className="bc-gold-text mt-3 font-display text-3xl font-extrabold uppercase">Worldcup-Gesamtwertung</div>
        <div className="mt-2 font-display text-xl font-bold uppercase">Finaltag – jetzt ist alles offen!</div>
        <p className="mt-3 text-sm text-slate-300">Heute fällt die Entscheidung! Der Zwischenstand bleibt während des Finales geheim. Wer den Worldcup {c.season} gewinnt, wird nach {last ? last.name : 'dem letzten Event'} enthüllt – inklusive Streichresultat.</p>
        <p className="mt-3 text-sm text-[#e8c46a]">Bereits gespielt: {done} von {c.events.length} Events</p>
      </div>
    );
  }
  return (
    <div className="space-y-3">
      <div className="text-xs font-semibold uppercase text-amber-300">{seasonComplete(c, pub.eventState) ? `🏆 Schlussrangliste nach allen ${c.events.length} Events (inkl. Streichresultat)` : `Stand nach ${done} von ${c.events.length} Events – Streichresultat erst am Schluss`}</div>
      <div className="flex gap-1">{c.categories.map((x) => <button key={x.id} onClick={() => setCat(x.id)} className={`flex-1 rounded-lg border px-2 py-2 font-display text-sm font-bold uppercase ${cat === x.id ? (TAB_STYLE[x.color] || TAB_STYLE.gold).on : (TAB_STYLE[x.color] || TAB_STYLE.gold).off}`}>{x.name}</button>)}</div>
      <div className="bc-frame bc-frame-gold overflow-hidden rounded-2xl">
        <div className="grid gap-1 bg-gradient-to-b from-[#16264a] to-[#0d1830] px-3 py-1.5 text-[11px] font-semibold uppercase text-slate-400" style={{ gridTemplateColumns: `28px 1fr repeat(${c.events.length}, 34px) 40px` }}>
          <span>#</span><span>Name</span>{c.events.map((e, i) => <span key={e.id} className="text-center">E{i + 1}</span>)}<span className="text-right">Tot.</span>
        </div>
        {rows.map((r) => (
          <div key={r.player.id} className={`bc-row grid items-center gap-1 border-b border-white/[.06] px-3 py-2 text-sm ${r.rank === 1 ? 'bc-row-lead' : ''}`} style={{ gridTemplateColumns: `28px 1fr repeat(${c.events.length}, 34px) 40px` }}>
            <span className="font-bold text-slate-300">{r.rank}</span>
            <span className="truncate font-semibold uppercase">{displayName(r.player, true)}</span>
            {r.vals.map((v, i) => <span key={i} className={`text-center ${r.dropped[i] ? 'text-slate-600 line-through' : r.played[i] ? 'text-slate-200' : 'text-slate-700'}`}>{r.played[i] ? v : '–'}{r.details[i]?.bonus ? <span className="text-amber-400">★</span> : null}</span>)}
            <span className="text-right font-bold text-[#f3cf6d]">{r.total}</span>
          </div>
        ))}
        {!rows.length && <div className="p-4 text-center text-sm text-slate-400">Noch keine Worldcup-Punkte.</div>}
      </div>
      <p className="text-xs text-slate-500">Punkte: {c.points.join(', ')}, danach {c.pointsRest} • ★ = inkl. +{c.bonusHighscore} Bonus Tages-Highscore (1 Brett) • {c.dropResults} Streichresultat (durchgestrichen).</p>
    </div>
  );
}
