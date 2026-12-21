import { useEffect, useMemo, useRef, useState } from 'react';
import { useMediaUrl } from '../../lib/media';
import { slotMediaIds } from '../../lib/show';
import { eventRanking, nextEvent, newsflash, tickerItems, records, worldcupStandings, wcCell, isEventEnded } from '../../lib/ranking';
import { catColor } from '../../lib/defaults';
import { displayName, fmtDate, fmtDuration, fmtMoney, parseDate } from '../../lib/utils';
import { Crest, VenueLogo, LiveQr, StadiumBg } from './Brand';
import { Ticker } from './LiveBoard';

/** Einzelnes Medium (Video oder Bild) im Vollbild */
function MediaItem({ media, muted, fit = 'cover' }) {
  const url = useMediaUrl(media?.id);
  const ref = useRef(null);
  useEffect(() => {
    const v = ref.current;
    if (!v || !url) return;
    v.muted = muted;
    const p = v.play();
    if (p?.catch) p.catch(() => { v.muted = true; v.play().catch(() => {}); }); // Autoplay-Sperre → stumm weiter
  }, [url, muted]);
  if (!url) return <div className="absolute inset-0 bg-black" />;
  if (media.kind === 'video')
    return <video ref={ref} src={url} className="absolute inset-0 h-full w-full bg-black" style={{ objectFit: fit === 'cover' ? 'cover' : 'contain' }} autoPlay playsInline loop muted={muted} />;
  return (
    <div className="absolute inset-0 bg-black">
      <img src={url} alt="" className="absolute inset-0 h-full w-full scale-110 object-cover opacity-40 blur-2xl" />
      <img src={url} alt="" className="anim-kenburns absolute inset-0 h-full w-full object-contain" />
    </div>
  );
}

/** Slideshow aus mehreren Medien, gleichmässig auf die Blockdauer verteilt */
function Slideshow({ items, duration, startedAt, now, muted }) {
  const per = Math.max(3, duration / items.length);
  const idx = Math.floor(Math.max(0, now - startedAt) / 1000 / per) % items.length;
  return <MediaItem key={items[idx].id + idx} media={items[idx]} muted={muted} />;
}

function SponsorGrid({ items, config }) {
  return (
    <div className="relative h-full w-full overflow-hidden text-white">
      <StadiumBg />
      <div className="relative flex h-full flex-col items-center justify-center gap-10 p-20">
        <h2 className="font-display text-[80px] font-extrabold uppercase tracking-wide text-amber-400">Danke an unsere Sponsoren</h2>
        <div className="grid w-full grid-cols-4 gap-8">
          {items.map((m) => <SponsorTile key={m.id} media={m} />)}
        </div>
        <div className="font-display text-[34px] uppercase text-slate-300">{config.title}</div>
      </div>
    </div>
  );
}
function SponsorTile({ media }) {
  const url = useMediaUrl(media.id);
  return <div className="flex h-[200px] items-center justify-center rounded-2xl bg-white p-6 shadow-2xl">{url && <img src={url} alt={media.name} className="max-h-full max-w-full object-contain" />}</div>;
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

function SponsorFallback({ config }) {
  return (
    <div className="relative h-full w-full overflow-hidden text-white">
      <StadiumBg />
      <div className="relative flex h-full flex-col items-center justify-center gap-12">
        <h2 className="font-display text-[86px] font-extrabold uppercase text-amber-400">Sponsoren & Partner</h2>
        <div className="grid grid-cols-4 gap-8">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="flex h-[150px] w-[340px] items-center justify-center rounded-2xl border-2 border-dashed border-amber-500/50 bg-slate-950/60 font-display text-[34px] uppercase text-slate-400">Ihr Logo hier</div>
          ))}
        </div>
        <div className="font-display text-[38px] uppercase text-slate-200">Sponsor werden? Fragen Sie beim {config.venueName}-Team!</div>
      </div>
    </div>
  );
}

export function InfoSlide({ config, now }) {
  const nx = nextEvent(config, now);
  const target = nx ? parseDate(nx.date, nx.start).getTime() : null;
  return (
    <div className="relative h-full w-full overflow-hidden text-white">
      <StadiumBg />
      <div className="relative grid h-full grid-cols-2 gap-14 p-20">
        <div className="flex flex-col justify-center">
          <Crest config={config} size={200} />
          <div className="mt-8 font-display text-[40px] font-bold uppercase tracking-wide text-amber-400">Nächster Event</div>
          {nx ? (
            <>
              <div className="font-display text-[110px] font-extrabold uppercase leading-none">{nx.name}</div>
              <div className="mt-3 font-display text-[56px] font-bold uppercase">{fmtDate(nx.date, true)} • {nx.start}–{nx.end} Uhr</div>
              <div className="mt-6 inline-block w-fit rounded-xl border-2 border-amber-500 bg-slate-950/70 px-6 py-3 font-display text-[52px] font-bold tabular-nums text-amber-300">noch {fmtDuration(target - now)}</div>
            </>
          ) : <div className="font-display text-[70px] font-bold uppercase">Saison-Finale!</div>}
          <div className="mt-8 font-display text-[36px] uppercase text-slate-300">{config.venueName} • {config.address}</div>
        </div>
        <div className="flex flex-col justify-center gap-6">
          <div className="rounded-3xl border-2 border-amber-500/70 bg-slate-950/70 p-10">
            <div className="font-display text-[52px] font-bold uppercase text-amber-400">So funktioniert's</div>
            <ul className="mt-4 space-y-3 font-display text-[36px] text-slate-100">
              <li>🎯 3 Bretter pro Serie – max. {config.maxPerBoard} Pkt. pro Brett</li>
              <li>💰 1 Serie = {fmtMoney(config.entryFee, config.currency)} – beliebig viele Re-Buys</li>
              <li>🏆 Beste Serie des Tages zählt</li>
              <li>🌍 Worldcup-Punkte: {config.points.join(', ')}, danach {config.pointsRest}</li>
              <li>⭐ +{config.bonusHighscore} Bonus für Tages-Highscore (1 Brett)</li>
              <li>✂️ {config.dropResults} Streichresultat aus {config.events.length} Events</li>
            </ul>
          </div>
          <div className="flex items-center gap-6 rounded-3xl border-2 border-cyan-500/60 bg-slate-950/70 p-6">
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
      <StadiumBg />
      <div className="relative flex h-full flex-col items-center justify-center gap-10 px-24 pb-20 text-center">
        <Crest config={config} size={220} />
        <div className="font-display text-[130px] font-extrabold uppercase leading-none text-amber-400 drop-shadow-[0_0_30px_rgba(245,158,11,.5)]">Pause</div>
        <div className="font-display text-[58px] font-bold uppercase">{config.show.pauseText}</div>
        <div className="w-full rounded-2xl border-2 border-amber-500/70 bg-gradient-to-r from-red-950/95 via-red-900/80 to-red-950/95 p-8 text-left">
          <div className="font-display text-[36px] font-bold uppercase text-amber-400">KI-Newsflash</div>
          {news.map((n, i) => <div key={i} className="mt-2 font-display text-[40px] font-semibold">{n}</div>)}
        </div>
      </div>
      <Ticker items={tickerItems(config, data.players, data.series, config.activeEventId, true)} label="NEWS" />
    </div>
  );
}

export function EndedScreen({ data, now }) {
  const { config } = data;
  const ev = config.events.find((e) => e.id === config.activeEventId);
  const rk = useMemo(() => eventRanking(data.players, data.series, config.activeEventId, config.categories), [data, config]);
  const rec = useMemo(() => records(config, data.players, data.series, config.activeEventId), [data, config]);
  const nx = nextEvent(config, now);
  const target = nx ? parseDate(nx.date, nx.start).getTime() : null;
  return (
    <div className="relative h-full w-full overflow-hidden text-white">
      <StadiumBg />
      <div className="relative flex h-full flex-col px-16 pt-12">
        <div className="flex items-center gap-8">
          <Crest config={config} size={150} />
          <div className="flex-1">
            <div className="font-display text-[44px] font-bold uppercase text-amber-400">{ev?.name} beendet – Danke fürs Mitspielen!</div>
            <div className="font-display text-[74px] font-extrabold uppercase leading-none">Die Tagessieger</div>
          </div>
          <div className="flex flex-col items-center rounded-2xl border-2 border-amber-500/70 bg-slate-950/70 p-4">
            <LiveQr config={config} size={150} params={{ pdf: '1' }} />
            <div className="mt-2 font-display text-[24px] font-bold uppercase text-amber-300">Rangliste als PDF</div>
          </div>
        </div>
        <div className="mt-10 grid flex-1 gap-8" style={{ gridTemplateColumns: `repeat(${config.categories.length}, minmax(0,1fr))` }}>
          {config.categories.map((c) => {
            const col = catColor(c); const rows = (rk[c.id] || []).slice(0, 3);
            return (
              <div key={c.id} className={`overflow-hidden rounded-2xl border-2 bg-slate-950/75 ${col.frame}`}>
                <div className={`px-6 py-3 font-display text-[36px] font-bold uppercase ${col.head}`}>{c.name}</div>
                {rows.map((r, i) => (
                  <div key={r.player.id} className={`flex items-center gap-4 border-b border-white/10 px-6 py-4 font-display uppercase ${i === 0 ? col.leader : ''}`}>
                    <span className="w-14 text-[54px]">{['🥇', '🥈', '🥉'][i]}</span>
                    <span className="flex-1 truncate text-[38px] font-bold">{displayName(r.player, true)}</span>
                    <span className="text-[44px] font-extrabold text-amber-400">{r.best.total}</span>
                  </div>
                ))}
                {!rows.length && <div className="p-6 font-display text-[30px] text-slate-400">Keine Resultate</div>}
                {rec[c.id]?.board && <div className="px-6 py-3 font-display text-[26px] uppercase text-slate-300">⭐ Tages-Highscore: {rec[c.id].board.value} Pkt. – {displayName(rec[c.id].board.player, true)}</div>}
              </div>
            );
          })}
        </div>
        <div className="mb-10 mt-8 flex items-center justify-center gap-8 rounded-2xl border-2 border-amber-500/70 bg-slate-950/70 py-6 font-display uppercase">
          {nx ? (<>
            <span className="text-[44px] font-bold text-amber-400">Countdown {nx.name}:</span>
            <span className="text-[72px] font-extrabold tabular-nums">{fmtDuration(target - now)}</span>
            <span className="text-[40px] text-slate-200">{fmtDate(nx.date, true)} • {nx.start} Uhr</span>
          </>) : <span className="text-[52px] font-bold text-amber-400">Saisonende – bis zum nächsten Worldcup!</span>}
        </div>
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
  const topN = config.topN || 10;
  const cols = `40px minmax(0,1fr) repeat(${config.events.length}, 50px) 64px`;
  return (
    <div className="relative h-full w-full overflow-hidden text-white">
      <StadiumBg />
      <div className="relative flex h-full flex-col px-10 pb-8 pt-10">
        <div className="flex items-center gap-8">
          <Crest config={config} size={130} />
          <div className="flex-1">
            <div className="font-display text-[38px] font-bold uppercase text-amber-400">Nach {done} von {config.events.length} Events</div>
            <div className="font-display text-[74px] font-extrabold uppercase leading-none">Worldcup-Stand {config.season}</div>
          </div>
          <div className="flex flex-col items-center rounded-2xl border-2 border-amber-500/70 bg-slate-950/70 p-3">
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
                <div className="grid items-center gap-2 border-b border-white/15 bg-slate-900/80 px-4 py-1 font-display text-[22px] font-semibold uppercase text-slate-400" style={{ gridTemplateColumns: cols }}>
                  <span>#</span><span>Name</span>
                  {config.events.map((e, i) => <span key={e.id} className="text-center">E{i + 1}</span>)}
                  <span className="text-right">Total</span>
                </div>
                {rows.map((r, idx) => (
                  <div key={r.player.id} className={`grid flex-1 items-center gap-2 border-b border-white/10 px-4 font-display uppercase ${idx === 0 ? col.leader : ''}`} style={{ gridTemplateColumns: cols, maxHeight: 76 }}>
                    <span className="text-[32px] font-bold text-slate-300">{idx === 0 ? '👑' : r.rank}</span>
                    <span className="truncate text-[28px] font-bold">{shortName(r.player)}</span>
                    {r.vals.map((v, i) => (
                      <span key={i} className={`text-center text-[24px] tabular-nums ${r.dropped[i] ? 'text-slate-500 line-through' : r.played[i] ? 'text-slate-100' : 'text-slate-600'}`}>
                        {wcCell(r, i).replace('★', '')}{r.details[i]?.bonus ? <span className="text-amber-400">★</span> : null}
                      </span>
                    ))}
                    <span className="text-right text-[36px] font-extrabold tabular-nums text-amber-400">{r.total}</span>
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
  if (block.kind === 'sponsors') {
    const imgs = items.filter((m) => m.kind === 'image');
    if (imgs.length > 1) return <SponsorGrid items={imgs} config={config} />;
  }
  if (items.length) return <div className="relative h-full w-full bg-black"><Slideshow items={items} duration={duration} startedAt={startedAt} now={now} muted={muted} /></div>;
  if (block.kind === 'intro') return <IntroFallback config={config} startedAt={startedAt} now={now} />;
  if (block.kind === 'ad1') return <VenueFallback config={config} />;
  return <SponsorFallback config={config} />;
}

export { Ticker };
