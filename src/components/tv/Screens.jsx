import { useEffect, useMemo, useRef, useState } from 'react';
import { useMediaUrl } from '../../lib/media';
import { getSharedVideo, unlockSound, useUnlocked } from '../../lib/sound';
import { slotMediaIds, sponsorWallIds } from '../../lib/show';
import { eventRanking, nextEvent, newsflash, tickerItems, records, worldcupStandings, wcCell, isEventEnded, worldcupRevealed } from '../../lib/ranking';
import { catColor } from '../../lib/defaults';
import { displayName, fmtDate, fmtMoney, parseDate } from '../../lib/utils';
import { Crest, VenueLogo, LiveQr, StadiumBg, FlipCountdown, CountdownPhoto } from './Brand';
import { Ticker } from './LiveBoard';

/** Einzelnes Medium (Video oder Bild) im Vollbild */
function MediaItem({ media, muted, fit = 'cover' }) {
  const url = useMediaUrl(media?.id);
  if (!url) return <div className="absolute inset-0 bg-black" />;
  if (media.kind === 'video') return muted ? <MutedVideo url={url} fit={fit} /> : <SoundVideo url={url} fit={fit} />;
  return (
    <div className="absolute inset-0 bg-black">
      <img src={url} alt="" className="absolute inset-0 h-full w-full scale-110 object-cover opacity-40 blur-2xl" />
      <img src={url} alt="" className="anim-kenburns absolute inset-0 h-full w-full object-contain" />
    </div>
  );
}

function MutedVideo({ url, fit }) {
  const ref = useRef(null);
  useEffect(() => { const v = ref.current; if (v) { v.muted = true; v.play().catch(() => {}); } }, [url]);
  return <video ref={ref} src={url} className="absolute inset-0 h-full w-full bg-black" style={{ objectFit: fit === 'cover' ? 'cover' : 'contain' }} autoPlay playsInline loop muted />;
}

/** Video mit Ton: benutzt den gemeinsamen (einmal freigeschalteten) Player */
function SoundVideo({ url, fit }) {
  const holder = useRef(null);
  const [blocked, setBlocked] = useState(false);
  const unlocked = useUnlocked();
  // Nach dem Freischalten (Antippen irgendwo) läuft der Player mit Ton weiter → Hinweis ausblenden
  useEffect(() => { if (unlocked && !getSharedVideo().muted) setBlocked(false); }, [unlocked]);
  useEffect(() => {
    const v = getSharedVideo();
    const box = holder.current;
    if (!box) return undefined;
    box.appendChild(v);
    v.style.objectFit = fit === 'cover' ? 'cover' : 'contain';
    if (v.getAttribute('src') !== url) v.src = url;
    v.currentTime = 0;
    v.muted = false;
    setBlocked(false);
    v.play().catch((e) => {
      if (e?.name !== 'NotAllowedError') return; // z. B. kurz unterbrochen – kein Grund für stumm
      v.muted = true; setBlocked(true); v.play().catch(() => {}); // Gerät blockiert Ton → stumm weiter
    });
    return () => { v.pause(); if (v.parentNode === box) box.removeChild(v); };
  }, [url, fit]);
  const unblock = (e) => {
    e.stopPropagation();
    unlockSound();
    setBlocked(false);
  };
  return (
    <div ref={holder} className="absolute inset-0 bg-black">
      {blocked && <button onClick={unblock} className="absolute bottom-[6%] left-1/2 z-10 -translate-x-1/2 rounded-full bg-black/75 px-[3%] py-[1.2%] text-[clamp(12px,2.2vw,28px)] font-bold text-white ring-2 ring-white/60">🔊 Tippen für Ton</button>}
    </div>
  );
}

/** Slideshow aus mehreren Medien, gleichmässig auf die Blockdauer verteilt */
function Slideshow({ items, duration, startedAt, now, muted }) {
  const per = Math.max(3, duration / items.length);
  const idx = Math.floor(Math.max(0, now - startedAt) / 1000 / per) % items.length;
  return <MediaItem key={items[idx].id + idx} media={items[idx]} muted={muted} />;
}

const SPONSOR_SLOTS = 8; // mindestens 4 × 2 Felder

function SponsorGrid({ items, config }) {
  // Lücken auffüllen: Logos abwechselnd wiederholen (1, 2, 1, 2 …), damit die Wand nie leer wirkt
  const count = Math.max(SPONSOR_SLOTS, Math.ceil(items.length / 4) * 4);
  const n = items.length;
  // bei 2 (oder 4) Logos jede Reihe um eins versetzen → Schachbrett statt gleicher Spalten
  const tiles = Array.from({ length: count }, (_, i) => items[(i + (4 % n === 0 && n > 1 ? Math.floor(i / 4) : 0)) % n]);
  return (
    <div className="relative h-full w-full overflow-hidden text-white">
      <StadiumBg config={config} />
      <div className="relative flex h-full flex-col items-center justify-center gap-10 p-20">
        <h2 className="font-display text-[80px] font-extrabold uppercase tracking-wide text-amber-400">Danke an unsere Sponsoren</h2>
        <div className="grid w-full grid-cols-4 gap-8">
          {tiles.map((m, i) => <SponsorTile key={m.id + '-' + i} media={m} delay={i * 0.08} />)}
        </div>
        <div className="font-display text-[34px] uppercase text-slate-300">{config.title}</div>
      </div>
    </div>
  );
}
function SponsorTile({ media, delay = 0 }) {
  const url = useMediaUrl(media.id);
  return <div className="anim-fadeup relative flex h-[200px] items-center justify-center overflow-hidden rounded-2xl bg-white p-6 shadow-2xl" style={{ animationDelay: `${delay}s` }}>{url ? <img src={url} alt={media.name} className="absolute inset-6 h-[calc(100%-48px)] w-[calc(100%-48px)] object-contain" /> : <span className="text-center font-display text-3xl font-bold uppercase text-slate-400">{media.name.replace(/\.[a-z0-9]+$/i, '')}</span>}</div>;
}

// ---------- Fallback-Screens (wenn noch keine Medien hochgeladen sind) ----------
export function IntroFallback({ config, startedAt, now }) {
  const t = (now - startedAt) / 1000;
  return (
    <div className="relative h-full w-full overflow-hidden bg-[#030712] text-white">
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,#1e3a8a_0%,#030712_65%)]" />
      <svg className="anim-spin-slow absolute left-1/2 top-1/2 h-[1500px] w-[1500px] -translate-x-1/2 -translate-y-1/2 opacity-25" viewBox="0 0 100 100">
        {Array.from({ length: 36 }).map((_, i) => (
          <polygon key={i} points="50,6 50.7,8 52.8,8 51.1,9.2 51.7,11.3 50,10.1 48.3,11.3 48.9,9.2 47.2,8 49.3,8" fill={i % 3 ? '#f8fafc' : '#fbbf24'} transform={`rotate(${i * 10} 50 50)`} />
        ))}
        <circle cx="50" cy="50" r="34" fill="none" stroke="#fbbf24" strokeWidth=".25" strokeDasharray="1 1.5" />
        <circle cx="50" cy="50" r="46" fill="none" stroke="#f8fafc" strokeWidth=".15" />
      </svg>
      <div className="absolute inset-0 overflow-hidden"><div className="anim-sweep absolute inset-y-0 w-[30%] bg-gradient-to-r from-transparent via-white/10 to-transparent" /></div>
      <div key={Math.floor(t / 18)} className="relative flex h-full flex-col items-center justify-center">
        <div className="anim-zoom"><Crest config={config} size={300} /></div>
        <h1 className="anim-zoom mt-10 text-center font-display text-[110px] font-extrabold uppercase leading-none text-white drop-shadow-[0_0_40px_rgba(251,191,36,.5)]" style={{ animationDelay: '.4s' }}>{config.title}</h1>
        <div className="anim-float mt-6 font-display text-[44px] font-bold uppercase tracking-[.3em] text-amber-400" style={{ animationDelay: '1.2s' }}>{config.venueName} • {config.locationShort}</div>
      </div>
    </div>
  );
}

function VenueFallback({ config }) {
  return (
    <div className="relative h-full w-full overflow-hidden bg-gradient-to-br from-[#1c1208] via-[#3b2410] to-[#0f172a] text-white">
      <div className="absolute inset-0 opacity-30 [background:repeating-linear-gradient(90deg,rgba(0,0,0,.35)_0_6px,transparent_6px_90px)]" />
      <div className="relative flex h-full flex-col items-center justify-center gap-10">
        <div className="anim-float scale-[2.2]"><VenueLogo config={config} /></div>
        <div className="anim-float mt-16 text-center font-display uppercase" style={{ animationDelay: '.5s' }}>
          <div className="text-[64px] font-bold text-amber-300">Hunger? Durst? Wir sind für dich da!</div>
          <div className="mt-4 text-[40px] text-slate-200">{config.address}</div>
          {config.website && <div className="mt-2 text-[36px] text-amber-400">{config.website}</div>}
        </div>
      </div>
    </div>
  );
}

export function InfoSlide({ config, now }) {
  const nx = nextEvent(config, now);
  const target = nx ? parseDate(nx.date, nx.start).getTime() : null;
  return (
    <div className="relative h-full w-full overflow-hidden bg-[#071029] text-white">
      <CountdownPhoto config={config} dim={0.5} dir="left" />
      <div className="relative grid h-full grid-cols-2 gap-14 p-20">
        <div className="flex flex-col justify-center">
          <Crest config={config} size={200} />
          <div className="bc-gold-text mt-8 font-display text-[40px] font-bold uppercase tracking-wide">Nächster Event</div>
          {nx ? (
            <>
              <div className="font-display text-[110px] font-extrabold uppercase leading-none">{nx.name}</div>
              <div className="mt-3 font-display text-[56px] font-bold uppercase">{fmtDate(nx.date, true)} • {nx.start}–{nx.end} Uhr</div>
              <FlipCountdown ms={target - now} className="mt-6 !justify-start text-[96px]" />
            </>
          ) : <div className="font-display text-[70px] font-bold uppercase">Saison-Finale!</div>}
          <div className="mt-8 font-display text-[36px] uppercase text-slate-300">{config.venueName} • {config.address}</div>
        </div>
        <div className="flex flex-col justify-center gap-6">
          <div className="bc-glass rounded-3xl p-10">
            <div className="bc-gold-text font-display text-[52px] font-bold uppercase">So funktioniert's</div>
            <ul className="mt-4 space-y-3 font-display text-[36px] text-slate-100">
              <li>🎯 3 Bretter pro Serie – max. {config.maxPerBoard} Pkt. pro Brett</li>
              <li>💰 1 Serie = {fmtMoney(config.entryFee, config.currency)} – beliebig oft nachkaufen</li>
              <li>🏆 Beste Serie des Tages zählt</li>
              <li>🌍 Worldcup-Punkte: {config.points.join(', ')}, danach {config.pointsRest}</li>
              <li>⭐ +{config.bonusHighscore} Bonus für Tages-Highscore (1 Brett)</li>
              <li>✂️ {config.dropResults} Streichresultat aus {config.events.length} Events</li>
            </ul>
          </div>
          <div className="bc-glass flex items-center gap-6 rounded-3xl p-6">
            <LiveQr config={config} size={150} />
            <div className="font-display text-[40px] font-bold uppercase leading-tight">Live-Rangliste<br /><span className="text-cyan-300">aufs Handy scannen</span></div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function PauseScreen({ data, now }) {
  const { config } = data;
  const news = useMemo(() => newsflash(config, data.players, data.series, config.activeEventId, true), [data, config]);
  return (
    <div className="relative h-full w-full overflow-hidden text-white">
      <StadiumBg config={config} />
      <div className="relative flex h-full flex-col items-center justify-center gap-10 px-24 pb-20 text-center">
        <Crest config={config} size={220} />
        <div className="bc-gold-text font-display text-[130px] font-extrabold uppercase leading-none">Pause</div>
        <div className="font-display text-[58px] font-bold uppercase">{config.show.pauseText}</div>
        <div className="bc-glass w-full rounded-2xl !bg-gradient-to-r from-[#5c0b14]/95 via-[#8a1422]/85 to-[#5c0b14]/95 p-8 text-left">
          <div className="bc-gold-text font-display text-[36px] font-bold uppercase">⚡ KI-Newsflash</div>
          {news.map((n, i) => <div key={i} className="mt-2 font-display text-[40px] font-semibold">{n}</div>)}
        </div>
      </div>
      <Ticker items={tickerItems(config, data.players, data.series, config.activeEventId, true)} label="NEWS" />
    </div>
  );
}

/** Rotes Banner-Band mit Goldkante (Broadcast-Schleife) */
function Ribbon({ children, className = '' }) {
  return (
    <div className={`relative inline-flex items-center justify-center px-16 py-2 font-display font-bold uppercase text-[#fde9b0] ${className}`}>
      <div className="absolute inset-0 border-2 border-[#e8c46a] bg-gradient-to-b from-[#d42a3a] via-[#9b1322] to-[#5e0812] shadow-[inset_0_1px_0_rgba(255,255,255,.45),0_6px_20px_rgba(0,0,0,.6),0_0_24px_rgba(220,38,38,.35)] [clip-path:polygon(28px_0,calc(100%-28px)_0,100%_50%,calc(100%-28px)_100%,28px_100%,0_50%)]" />
      <span className="relative [text-shadow:0_2px_3px_rgba(0,0,0,.6)]">{children}</span>
    </div>
  );
}

export function EndedScreen({ data, now }) {
  const { config } = data;
  const ev = config.events.find((e) => e.id === config.activeEventId);
  const rk = useMemo(() => eventRanking(data.players, data.series, config.activeEventId, config.categories), [data, config]);
  const rec = useMemo(() => records(config, data.players, data.series, config.activeEventId), [data, config]);
  const nx = nextEvent(config, now, true);
  const target = nx ? parseDate(nx.date, nx.start).getTime() : null;
  const later = nx ? config.events.filter((e) => e.date > nx.date) : [];
  return (
    <div className="relative h-full w-full overflow-hidden text-white">
      <StadiumBg config={config} />
      <div className="relative flex h-full flex-col px-12 pt-8">
        {/* Kopf */}
        <div className="flex items-center gap-7">
          <div className="flex h-[150px] w-[250px] shrink-0 items-center justify-center"><VenueLogo config={config} scale={0.85} /></div>
          <div className="h-[130px] w-[2px] shrink-0 bg-gradient-to-b from-transparent via-[#e8c46a] to-transparent" />
          <Crest config={config} size={150} />
          <div className="min-w-0 flex-1">
            <div className="bc-gold-text truncate font-display text-[64px] font-extrabold uppercase leading-none">{config.title}</div>
            <div className="mt-1 font-display text-[30px] font-bold uppercase text-[#e8c46a]">{config.venueName} • {config.locationShort}</div>
            <div className="mt-3 inline-block rounded-lg border-2 border-[#f6dd96] bg-gradient-to-b from-[#f3d27a] via-[#d9a842] to-[#9c6c1c] px-8 py-1 font-display text-[32px] font-extrabold uppercase text-[#2a1a02] shadow-[inset_0_1px_0_rgba(255,255,255,.6),0_0_26px_rgba(232,196,106,.45)] [clip-path:polygon(14px_0,calc(100%-14px)_0,100%_50%,calc(100%-14px)_100%,14px_100%,0_50%)]">
              {ev?.name} beendet • Danke fürs Mitspielen!
            </div>
          </div>
          <div className="bc-glass shrink-0 rounded-2xl px-6 py-3 text-center font-display uppercase">
            <div className="bc-gold-text text-[34px] font-extrabold leading-tight">World-Cup {config.season}</div>
            <div className="text-[24px] text-slate-200">• {ev?.name} abgeschlossen</div>
          </div>
        </div>

        {/* Countdown */}
        <div className="mt-9 flex justify-center">
          <div className="bc-glass relative w-[1240px] rounded-3xl px-10 pb-6 pt-12 text-center">
            <CountdownPhoto config={config} dim={0.62} className="rounded-3xl" />
            <div className="absolute -top-7 left-1/2 -translate-x-1/2 whitespace-nowrap"><Ribbon className="text-[40px]">{nx ? 'Countdown bis zum nächsten Event' : 'Saisonende'}</Ribbon></div>
            {nx ? (<>
              <div className="relative font-display text-[32px] font-bold uppercase text-[#e8c46a]">{nx.name} • {fmtDate(nx.date, true)} • {nx.start} Uhr</div>
              <FlipCountdown ms={target - now} className="relative mt-3 text-[124px]" />
            </>) : (
              <div className="relative py-10 font-display text-[72px] font-extrabold uppercase"><span className="bc-gold-text">Bis zum nächsten Worldcup!</span></div>
            )}
          </div>
        </div>

        {/* Tagessieger + PDF */}
        <div className="mt-auto mb-[78px] flex gap-6">
          <div className="bc-glass relative flex-1 rounded-2xl px-6 pb-5 pt-11">
            <div className="absolute -top-6 left-10"><Ribbon className="text-[34px]">Tagessieger {ev?.name}</Ribbon></div>
            <div className="grid gap-5" style={{ gridTemplateColumns: `repeat(${config.categories.length}, minmax(0,1fr))` }}>
              {config.categories.map((c) => {
                const col = catColor(c); const rows = (rk[c.id] || []).slice(0, 3);
                const w = rows[0];
                return (
                  <div key={c.id} className={`flex min-w-0 items-center gap-4 rounded-xl px-4 py-3 ${col.frame}`}>
                    <span className="text-[62px] drop-shadow-[0_0_14px_rgba(232,196,106,.7)]">🏆</span>
                    <div className="min-w-0 flex-1 font-display uppercase">
                      <div className={`text-[24px] font-bold ${col.text}`}>{c.name}:</div>
                      <div className="truncate text-[34px] font-extrabold leading-tight">{w ? `1. ${displayName(w.player, true)}` : 'Keine Resultate'}</div>
                      {w && <div className="text-[24px] text-[#f3cf6d]">({w.best.total} Pkt.)</div>}
                      {rows.slice(1).map((r, i) => <div key={r.player.id} className="truncate text-[20px] text-slate-300">{i + 2}. {displayName(r.player, true)} – {r.best.total}</div>)}
                      {rec[c.id]?.board && <div className="truncate text-[19px] text-slate-400"><span className="bc-star">★</span> Highscore {rec[c.id].board.value} – {displayName(rec[c.id].board.player, true)}</div>}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
          <div className="bc-glass flex w-[520px] shrink-0 items-center gap-5 rounded-2xl p-5">
            <LiveQr config={config} size={170} params={{ pdf: '1' }} />
            <div className="font-display uppercase">
              <div className="bc-gold-text text-[38px] font-extrabold leading-tight">Ranglisten herunterladen</div>
              <div className="mt-1 font-sans text-[21px] normal-case text-slate-200">Alle Ergebnisse als PDF & Worldcup-Stand scannen</div>
              <div className="mt-2 inline-block rounded-md bg-gradient-to-b from-[#ef4444] to-[#991b1b] px-3 py-0.5 text-[22px] font-bold">📄 PDF</div>
            </div>
          </div>
        </div>
      </div>
      <Ticker label="Nächster Event" items={[
        ...(nx ? [`${fmtDate(nx.date, true)} (${nx.start} – ${nx.end} Uhr)`] : ['Saisonende – danke für eine tolle Saison!']),
        ...later.map((e) => `${e.name}: ${fmtDate(e.date)}`),
        ...(config.website ? [config.website.toUpperCase()] : []),
      ]} />
    </div>
  );
}

/** Platzhalter, solange die Worldcup-Gesamtwertung geheim ist */
function WorldcupSecret({ config }) {
  const last = config.events[config.events.length - 1];
  return (
    <div className="relative flex h-full w-full flex-col items-center justify-center overflow-hidden text-center text-white">
      <StadiumBg config={config} />
      <div className="relative">
        <Crest config={config} size={220} />
        <div className="bc-gold-text mt-8 font-display text-[96px] font-extrabold uppercase leading-none">Worldcup-Sieger {config.season}</div>
        <div className="mt-6 font-display text-[54px] font-bold uppercase">🤫 Finaltag – alles ist offen!</div>
        {last && <div className="mt-4 font-display text-[38px] uppercase text-[#e8c46a]">Enthüllung nach {last.name}</div>}
      </div>
    </div>
  );
}

/** Kompakter Name für enge Tabellen: „Nachname V.“ (anonyme Spieler bleiben „Spieler #Nr“) */
const shortName = (p) => (p.first && p.consent !== false ? `${p.last} ${p.first[0]}.${p.dupMark ? ` ${p.dupMark}` : ''}` : displayName(p, true));

/** Worldcup-Gesamtwertung nach Event-Ende: Top 10 je Kategorie, alle Events einzeln, ★ = inkl. Bonus */
export function WorldcupScreen({ data }) {
  const { config } = data;
  const wc = useMemo(() => worldcupStandings(config, data.players, data.series, data.eventState), [data, config]);
  const done = config.events.filter((e) => isEventEnded(data.eventState, e.id)).length;
  if (!worldcupRevealed(config, data.eventState)) return <WorldcupSecret config={config} />;
  const topN = config.topN || 10;
  const cols = `40px minmax(0,1fr) repeat(${config.events.length}, 50px) 64px`;
  return (
    <div className="relative h-full w-full overflow-hidden text-white">
      <StadiumBg config={config} />
      <div className="relative flex h-full flex-col px-10 pb-8 pt-10">
        <div className="flex items-center gap-8">
          <Crest config={config} size={130} />
          <div className="flex-1">
            <div className="font-display text-[38px] font-bold uppercase text-[#e8c46a]">Nach {done} von {config.events.length} Events</div>
            <div className="bc-gold-text font-display text-[74px] font-extrabold uppercase leading-none">Worldcup-Stand {config.season}</div>
          </div>
          <div className="bc-glass flex flex-col items-center rounded-2xl p-3">
            <LiveQr config={config} size={120} params={{ pdf: '1' }} />
            <div className="mt-1 font-display text-[22px] font-bold uppercase text-amber-300">PDF & Live</div>
          </div>
        </div>
        <div className="mt-6 grid min-h-0 flex-1 gap-6" style={{ gridTemplateColumns: `repeat(${config.categories.length}, minmax(0,1fr))` }}>
          {config.categories.map((c) => {
            const col = catColor(c); const rows = (wc[c.id] || []).slice(0, topN);
            return (
              <div key={c.id} className={`flex flex-col overflow-hidden rounded-2xl border-2 bg-slate-950/75 ${col.frame}`}>
                <div className={`px-5 py-2 font-display text-[34px] font-bold uppercase ${col.head}`}>{c.name}</div>
                <div className="grid items-center gap-2 border-b border-[#e8c46a]/30 bg-gradient-to-b from-[#16264a] to-[#0d1830] px-4 py-1 font-display text-[22px] font-semibold uppercase text-slate-400" style={{ gridTemplateColumns: cols }}>
                  <span>#</span><span>Name</span>
                  {config.events.map((e, i) => <span key={e.id} className="text-center">E{i + 1}</span>)}
                  <span className="text-right">Total</span>
                </div>
                {rows.map((r, idx) => (
                  <div key={r.player.id} className={`bc-row grid flex-1 items-center gap-2 border-b border-white/[.06] px-4 font-display uppercase ${idx === 0 ? col.leader : ''}`} style={{ gridTemplateColumns: cols, maxHeight: 76 }}>
                    <span className="text-[32px] font-bold text-slate-300">{idx === 0 ? <span className="bc-star">★</span> : r.rank}</span>
                    <span className="truncate text-[28px] font-bold">{shortName(r.player)}</span>
                    {r.vals.map((v, i) => (
                      <span key={i} className={`text-center text-[24px] tabular-nums ${r.dropped[i] ? 'text-slate-500 line-through' : r.played[i] ? 'text-slate-100' : 'text-slate-600'}`}>
                        {wcCell(r, i).replace('★', '')}{r.details[i]?.bonus ? <span className="text-amber-400">★</span> : null}
                      </span>
                    ))}
                    <span className="bc-total -my-px self-stretch rounded-sm text-right text-[36px] font-extrabold tabular-nums leading-[1.9] pr-1">{r.total}</span>
                  </div>
                ))}
                {!rows.length && <div className="p-6 font-display text-[30px] text-slate-400">Noch keine Worldcup-Punkte</div>}
              </div>
            );
          })}
        </div>
        <div className="mt-4 text-center font-display text-[24px] uppercase text-slate-300">
          Punkte {config.points.join(' · ')}, danach {config.pointsRest} • <span className="text-amber-400">★ = +{config.bonusHighscore} Bonus Tages-Highscore</span> • durchgestrichen = Streichresultat ({config.dropResults})
        </div>
      </div>
    </div>
  );
}

/** Rendert einen Playlist-Block (Intro, Werbung, Sponsoren, Info, Zusatz) inkl. Fallbacks */
export function BlockScreen({ config, block, startedAt, duration, now, muted }) {
  if (block.kind === 'info') return <InfoSlide config={config} now={now} />;
  const items = slotMediaIds(config, block).map((id) => config.media.find((m) => m.id === id)).filter(Boolean);
  // Sponsoren-Wand (auch wenn „Werbung 2“ leer ist und von Hand gestartet wird: lieber die Wand als leere Platzhalter)
  if (block.kind === 'sponsors' || (block.kind === 'ad2' && !items.length)) {
    const imgs = sponsorWallIds(config).map((id) => config.media.find((m) => m.id === id));
    if (imgs.length >= 1) return <SponsorGrid items={imgs} config={config} />; // auch ein einzelnes Logo als Sponsoren-Wand
  }
  if (items.length) return <div className="relative h-full w-full bg-black"><Slideshow items={items} duration={duration} startedAt={startedAt} now={now} muted={muted} /></div>;
  if (['intro', 'intro1', 'intro2'].includes(block.kind)) return <IntroFallback config={config} startedAt={startedAt} now={now} />;
  if (block.kind === 'ad1') return <VenueFallback config={config} />;
  // Kein Inhalt (z. B. leere Zusatz-Taste): lieber die Sponsoren-Wand mit echten Logos, sonst Countdown/Info –
  // niemals leere Platzhalter-Felder
  const wall = sponsorWallIds(config).map((id) => config.media.find((m) => m.id === id));
  if (wall.length) return <SponsorGrid items={wall} config={config} />;
  return <InfoSlide config={config} now={now} />;
}

export { Ticker };
