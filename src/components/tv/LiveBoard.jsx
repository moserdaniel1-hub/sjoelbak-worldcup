import { useMemo } from 'react';
import { eventRanking, eventStats, newsflash, tickerItems, dayBoardHighscores } from '../../lib/ranking';
import { catColor } from '../../lib/defaults';
import { displayName, fmtDate, fmtDateShort, pad } from '../../lib/utils';
import { VenueLogo, Crest, LiveQr, StadiumBg } from './Brand';

export function useBoardData({ config, players, series }) {
  const ev = config.activeEventId;
  return useMemo(() => ({
    ranking: eventRanking(players, series, ev, config.categories),
    stats: eventStats(config, players, series, ev),
    news: newsflash(config, players, series, ev, true),
    ticker: tickerItems(config, players, series, ev, true),
    highs: dayBoardHighscores(players, series, ev),
  }), [config, players, series, ev]);
}

export function TvHeader({ config, now, label = 'LIVE-RANGLISTE' }) {
  const ev = config.events.find((e) => e.id === config.activeEventId) || config.events[0];
  const d = new Date(now);
  return (
    <div className="relative flex h-[262px] items-start gap-7 px-10 pt-7">
      <div className="flex h-[170px] w-[270px] shrink-0 items-center justify-center"><VenueLogo config={config} /></div>
      <div className="mt-4 h-[150px] w-px shrink-0 bg-gradient-to-b from-transparent via-amber-500/70 to-transparent" />
      <div className="shrink-0"><Crest config={config} size={175} /></div>
      <div className="min-w-0 flex-1 pt-3">
        <h1 className="truncate font-display font-extrabold uppercase leading-none tracking-tight text-white drop-shadow-[0_4px_12px_rgba(0,0,0,.6)]"
          style={{ fontSize: Math.max(40, Math.min(70, 860 / (Math.max(10, config.title.length) * 0.46))) }}>{config.title}</h1>
        <div className="mt-2 font-display text-[34px] font-bold uppercase tracking-wide text-amber-400">{config.venueName} • {config.locationShort}</div>
        <div className="mt-4 inline-flex items-center overflow-hidden rounded-xl border-2 border-amber-500/70 bg-slate-950/60 font-display text-[30px] font-bold uppercase">
          <span className="flex items-center gap-3 bg-gradient-to-r from-red-600 to-red-800 px-5 py-1.5 text-white shadow-[0_0_30px_rgba(220,38,38,.6)]">
            <span className="live-dot h-4 w-4 rounded-full bg-white" /> {label} • {ev?.name}
          </span>
          <span className="px-5 py-1.5 text-slate-100">{fmtDate(ev?.date, true)} • {pad(d.getHours())}:{pad(d.getMinutes())} UHR</span>
        </div>
      </div>
      <div className="flex w-[430px] shrink-0 flex-col items-end gap-2">
        <div className="flex items-center gap-4 rounded-2xl border-2 border-amber-500/70 bg-slate-950/70 py-2 pl-5 pr-2">
          <div className="font-display text-[28px] font-bold uppercase leading-tight">
            <div className="text-amber-400">Live-Rangliste</div>
            <div className="flex items-center gap-2 text-white"><span className="text-[34px]">📱</span> & aufs Handy</div>
          </div>
          <div className="flex flex-col items-center"><LiveQr config={config} size={100} /><span className="mt-0.5 text-[12px] font-semibold text-slate-300">Live scannen</span></div>
        </div>
        <div className="text-right font-display uppercase leading-tight">
          <div className="text-[26px] font-bold text-amber-400">World-Cup Termine {config.season}:</div>
          <div className="whitespace-nowrap text-[23px] text-slate-200">
            {config.events.map((e, i) => (
              <span key={e.id}>{i > 0 && ' | '}<span className={e.id === config.activeEventId ? 'text-amber-300' : ''}>E{i + 1}: {fmtDateShort(e.date)}</span></span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export function Ticker({ items, label = 'BREAKING' }) {
  const text = items.join('  •  ');
  const speed = Math.max(30, text.length * 0.22);
  return (
    <div className="absolute inset-x-0 bottom-0 flex h-[56px] items-center overflow-hidden border-t-2 border-amber-500/80 bg-slate-950/95 font-display text-[28px] font-semibold uppercase">
      <div className="z-10 flex h-full shrink-0 items-center gap-3 bg-slate-950 pl-8 pr-4 text-amber-400"><span className="live-dot h-3.5 w-3.5 rounded-full bg-red-500" />{label}:</div>
      <div className="relative flex-1 overflow-hidden">
        <div className="ticker-track flex w-max whitespace-nowrap text-white" style={{ animationDuration: `${speed}s` }}>
          <span className="pr-16">{text}  •  </span><span className="pr-16">{text}  •  </span>
        </div>
      </div>
    </div>
  );
}

export function StatsBar({ stats }) {
  const Item = ({ k, v }) => <span><span className="text-slate-100">{k}:</span> <span className="text-white">{v}</span></span>;
  return (
    <div className="mx-10 flex h-[62px] items-center gap-6 rounded-xl border-2 border-amber-500/60 bg-slate-950/70 px-6 font-display text-[27px] font-semibold uppercase">
      <span className="flex items-center gap-2 text-amber-400"><span className="live-dot h-3 w-3 rounded-full bg-red-500" />Live-Statistik heute:</span>
      <Item k="Gespielte Serien" v={stats.seriesCount} /><span className="text-amber-500/60">|</span>
      <Item k="Teilnehmer" v={stats.participants} /><span className="text-amber-500/60">|</span>
      <Item k="Ø-Schnitt" v={`${stats.avg} Pkt.`} /><span className="text-amber-500/60">|</span>
      <Item k="Beste Bretter" v={`B1: ${stats.best[0]} • B2: ${stats.best[1]} • B3: ${stats.best[2]}`} /><span className="text-amber-500/60">|</span>
      <Item k="Re-Buys heute" v={stats.rebuys} />
    </div>
  );
}

function CategoryTable({ cat, rows, topN, now, compact }) {
  const col = catColor(cat);
  const list = rows.slice(0, topN);
  const rowH = compact ? 40 : 44;
  return (
    <div className={`flex flex-col overflow-hidden rounded-2xl border-2 bg-slate-950/75 ${col.frame}`}>
      <div className={`flex h-[58px] items-center justify-between px-5 font-display text-[32px] font-bold uppercase ${col.head}`}>
        <span className="truncate">Kategorie: {cat.name}</span>
        <span className="flex items-center gap-1.5 rounded-md bg-red-600 px-2.5 py-0.5 text-[20px] text-white shadow"><span className="live-dot">((•))</span> LIVE</span>
      </div>
      <div className="grid grid-cols-[64px_1fr_62px_62px_62px_84px] items-center border-b border-white/10 bg-slate-900/90 px-3 py-1 font-display text-[21px] font-semibold uppercase text-slate-300">
        <span className="text-center">Rang</span><span className="pl-2">Name</span><span className="text-center">B1</span><span className="text-center">B2</span><span className="text-center">B3</span><span className="text-center">Total</span>
      </div>
      <div className="flex-1">
        {list.map((r, i) => {
          const fresh = now - r.lastTs < 90 * 1000;
          return (
            <div key={r.player.id} style={{ height: rowH }}
              className={`grid grid-cols-[64px_1fr_62px_62px_62px_84px] items-center border-b border-white/5 px-3 font-display text-[29px] font-semibold uppercase ${i === 0 ? col.leader : i % 2 ? 'bg-white/[.03]' : ''} ${fresh ? 'row-flash' : ''}`}>
              <span className="text-center text-slate-300">{i === 0 ? <span className="text-[32px] text-amber-400 drop-shadow-[0_0_8px_rgba(245,158,11,.9)]">★</span> : r.rank}</span>
              <span className="truncate pl-2 text-white">{displayName(r.player, true)}</span>
              <span className="text-center text-slate-100">{r.best.b1}</span>
              <span className="text-center text-slate-100">{r.best.b2}</span>
              <span className="text-center text-slate-100">{r.best.b3}</span>
              <span className="h-full bg-amber-500/10 text-center leading-[inherit] text-amber-400" style={{ lineHeight: `${rowH}px` }}>{r.best.total}</span>
            </div>
          );
        })}
        {!list.length && <div className="flex h-full items-center justify-center p-8 text-center font-display text-[30px] uppercase text-slate-400">Noch keine Resultate –<br />jetzt Serie spielen!</div>}
      </div>
    </div>
  );
}

export default function LiveBoard({ data, now }) {
  const { config } = data;
  const b = useBoardData(data);
  const cats = config.categories;
  return (
    <div className="relative h-full w-full overflow-hidden text-white">
      <StadiumBg />
      <div className="relative flex h-full flex-col">
        <TvHeader config={config} now={now} />
        <StatsBar stats={b.stats} />
        <div className="mx-10 mt-5 grid min-h-0 flex-1 gap-8" style={{ gridTemplateColumns: `repeat(${cats.length}, minmax(0,1fr))` }}>
          {cats.map((c) => <CategoryTable key={c.id} cat={c} rows={b.ranking[c.id] || []} topN={config.topN || 10} now={now} compact={cats.length > 3} />)}
        </div>
        <div className="mx-10 mb-[72px] mt-4 flex h-[60px] items-center gap-4 overflow-hidden rounded-xl border-2 border-amber-500/70 bg-gradient-to-r from-red-950/95 via-red-900/80 to-red-950/95 px-6 font-display text-[27px] font-semibold">
          <span className="shrink-0 font-bold uppercase text-amber-400">KI-Newsflash:</span>
          <span key={Math.floor(now / 9000) % b.news.length} className="anim-float truncate text-white">{b.news[Math.floor(now / 9000) % b.news.length]}</span>
        </div>
      </div>
      <Ticker items={b.ticker} />
    </div>
  );
}
