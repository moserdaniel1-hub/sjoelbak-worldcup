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
      <div className="mt-4 h-[150px] w-[2px] shrink-0 bg-gradient-to-b from-transparent via-[#e8c46a] to-transparent shadow-[0_0_10px_rgba(232,196,106,.6)]" />
      <div className="shrink-0"><Crest config={config} size={175} /></div>
      <div className="min-w-0 flex-1 pt-3">
        <h1 className="truncate font-display font-extrabold uppercase leading-none tracking-tight text-white drop-shadow-[0_4px_12px_rgba(0,0,0,.8)]"
          style={{ fontSize: Math.max(40, Math.min(70, 860 / (Math.max(10, config.title.length) * 0.46))) }}>{config.title}</h1>
        <div className="bc-gold-text mt-2 font-display text-[34px] font-bold uppercase tracking-wide">{config.venueName} • {config.locationShort}</div>
        <div className="bc-glass mt-4 inline-flex items-center overflow-hidden rounded-xl font-display text-[30px] font-bold uppercase">
          <span className="relative flex items-center gap-3 bg-gradient-to-b from-[#ef4444] via-[#c81e1e] to-[#7f1010] px-5 py-1.5 text-white shadow-[inset_0_1px_0_rgba(255,255,255,.45),0_0_30px_rgba(220,38,38,.6)] [text-shadow:0_2px_3px_rgba(0,0,0,.5)]">
            <span className="live-dot h-4 w-4 rounded-full bg-white" /> {label} • {ev?.name}
          </span>
          <span className="px-5 py-1.5 text-slate-100">{fmtDate(ev?.date, true)} • {pad(d.getHours())}:{pad(d.getMinutes())} UHR</span>
        </div>
      </div>
      <div className="flex w-[430px] shrink-0 flex-col items-end gap-2">
        <div className="bc-glass flex items-center gap-4 rounded-2xl py-2 pl-5 pr-2">
          <div className="font-display text-[28px] font-bold uppercase leading-tight">
            <div className="bc-gold-text">Live-Rangliste</div>
            <div className="flex items-center gap-2 text-white"><span className="text-[34px]">📱</span> & aufs Handy</div>
          </div>
          <div className="flex flex-col items-center"><LiveQr config={config} size={100} /><span className="mt-0.5 text-[12px] font-semibold text-slate-300">Live scannen</span></div>
        </div>
        <div className="text-right font-display uppercase leading-tight">
          <div className="bc-gold-text text-[26px] font-bold">World-Cup Termine {config.season}:</div>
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
    <div className="absolute inset-x-0 bottom-0 flex h-[56px] items-center overflow-hidden border-t-2 border-[#e8c46a] bg-gradient-to-b from-[#0f1d3d] to-[#050b1a] font-display text-[28px] font-semibold uppercase shadow-[0_-6px_24px_rgba(232,196,106,.25),inset_0_1px_0_rgba(255,240,200,.35)]">
      <div className="z-10 flex h-full shrink-0 items-center gap-3 bg-gradient-to-b from-[#ef4444] via-[#c81e1e] to-[#7f1010] pl-8 pr-6 text-white shadow-[inset_0_1px_0_rgba(255,255,255,.4),6px_0_18px_rgba(0,0,0,.6)] [clip-path:polygon(0_0,100%_0,calc(100%-18px)_100%,0_100%)] [text-shadow:0_2px_3px_rgba(0,0,0,.5)]"><span className="live-dot h-3.5 w-3.5 rounded-full bg-white" />{label}:</div>
      <div className="relative flex-1 overflow-hidden">
        <div className="ticker-track flex w-max whitespace-nowrap text-white" style={{ animationDuration: `${speed}s` }}>
          <span className="pr-16">{text}  •  </span><span className="pr-16">{text}  •  </span>
        </div>
      </div>
    </div>
  );
}

export function StatsBar({ stats, cats = [] }) {
  const Item = ({ k, v }) => <span><span className="text-slate-100">{k}:</span> <span className="text-white">{v}</span></span>;
  return (
    <div className="bc-glass mx-10 flex h-[62px] items-center gap-6 rounded-xl px-6 font-display text-[27px] font-semibold uppercase">
      <span className="flex items-center gap-2"><span className="live-dot h-3 w-3 rounded-full bg-red-500" /><span className="bc-gold-text">Live-Statistik heute:</span></span>
      <Item k="Gespielte Serien" v={stats.seriesCount} /><span className="text-amber-500/60">|</span>
      <Item k="Teilnehmer" v={stats.participants} /><span className="text-amber-500/60">|</span>
      <Item k="Ø-Schnitt" v={cats.length > 1 && stats.byCat ? cats.map((c) => `${c.name} ${stats.byCat[c.id]?.avg || '–'}`).join(' • ') : `${stats.avg} Pkt.`} /><span className="text-amber-500/60">|</span>
      <Item k="Beste Bretter" v={`B1: ${stats.best[0]} • B2: ${stats.best[1]} • B3: ${stats.best[2]}`} />
    </div>
  );
}

function CategoryTable({ cat, rows, topN, now, compact, high, avg }) {
  const col = catColor(cat);
  const list = rows.slice(0, topN);
  const rowH = compact ? 40 : 44;
  const cols = 'grid-cols-[64px_minmax(0,1fr)_62px_62px_62px_88px]';
  return (
    <div className={`flex flex-col overflow-hidden rounded-2xl ${col.frame}`}>
      <div className={`flex h-[58px] shrink-0 items-center justify-between px-5 font-display text-[32px] font-bold uppercase ${col.head}`}>
        <span className="flex min-w-0 items-center gap-3"><span className="bc-star text-[30px]">★</span><span className="truncate">Kategorie: {cat.name}</span></span>
        <span className="flex shrink-0 items-center gap-3">{avg > 0 && <span className="rounded-md bg-black/30 px-2 py-0.5 text-[22px] text-white">Ø {avg}</span>}<span className="bc-live text-[20px]"><span className="live-dot">((•))</span> LIVE</span></span>
      </div>
      <div className={`grid ${cols} items-center border-b border-[#e8c46a]/30 bg-gradient-to-b from-[#16264a] to-[#0d1830] px-3 py-1 font-display text-[21px] font-semibold uppercase text-slate-300`}>
        <span className="text-center">Rang</span><span className="pl-2">Name</span><span className="text-center">B1</span><span className="text-center">B2</span><span className="text-center">B3</span><span className="text-center text-[#f3cf6d]">Total</span>
      </div>
      <div className="flex-1">
        {list.map((r, i) => {
          const fresh = now - r.lastTs < 90 * 1000;
          const isHigh = high?.player.id === r.player.id;
          const hiIdx = isHigh ? high.board - 1 : -1;
          return (
            <div key={r.player.id} style={{ height: rowH }}
              className={`bc-row grid ${cols} items-center border-b border-white/[.06] px-3 font-display text-[29px] font-semibold uppercase ${i === 0 ? col.leader : ''} ${fresh ? 'row-flash' : ''}`}>
              <span className="text-center text-slate-300">{i === 0 ? <span className="bc-star text-[34px]">★</span> : r.rank}</span>
              <span className="flex min-w-0 items-center pl-2 text-white">
                <span className="truncate">{displayName(r.player, true)}</span>
                {isHigh && <span className="bc-hs shrink-0" title="Tages-Highscore 1 Brett">★ HS</span>}
              </span>
              {[r.best.b1, r.best.b2, r.best.b3].map((v, k) => (
                <span key={k} className={`text-center ${hiIdx === k && v === high.value ? 'text-[#ffd45a] [text-shadow:0_0_10px_rgba(255,212,90,.8)]' : 'text-slate-100'}`}>{v}</span>
              ))}
              <span className="bc-total h-full text-center font-bold" style={{ lineHeight: `${rowH}px` }}>{r.best.total}</span>
            </div>
          );
        })}
        {!list.length && (
          <div className="flex h-full flex-col items-center justify-center gap-3 p-8 text-center font-display uppercase">
            <span className="text-[72px] drop-shadow-[0_0_20px_rgba(232,196,106,.6)]">🏆</span>
            <span className="bc-gold-text text-[34px] font-bold">Noch keine Resultate</span>
            <span className="text-[26px] text-slate-300">Jetzt Serie spielen!</span>
          </div>
        )}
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
      <StadiumBg config={config} />
      <div className="relative flex h-full flex-col">
        <TvHeader config={config} now={now} />
        <StatsBar stats={b.stats} cats={cats} />
        <div className="mx-10 mt-5 grid min-h-0 flex-1 gap-8" style={{ gridTemplateColumns: `repeat(${cats.length}, minmax(0,1fr))` }}>
          {cats.map((c) => <CategoryTable key={c.id} cat={c} rows={b.ranking[c.id] || []} topN={config.topN || 10} now={now} compact={cats.length > 3} high={b.highs[c.id]} avg={b.stats.byCat?.[c.id]?.avg} />)}
        </div>
        <div className="bc-glass mx-10 mb-[72px] mt-4 flex h-[60px] items-center gap-4 overflow-hidden rounded-xl !bg-gradient-to-r from-[#5c0b14]/95 via-[#8a1422]/85 to-[#5c0b14]/95 px-6 font-display text-[27px] font-semibold">
          <span className="bc-gold-text shrink-0 font-bold uppercase">⚡ KI-Newsflash:</span>
          <span key={Math.floor(now / 9000) % b.news.length} className="anim-float truncate text-white">{b.news[Math.floor(now / 9000) % b.news.length]}</span>
        </div>
      </div>
      <Ticker items={b.ticker} />
    </div>
  );
}
