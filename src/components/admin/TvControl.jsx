import { resolveTv, showSlot, showExtra, showLive, showPause, showInfo, toggleWarmup, nextPlaylistBlock, cancelOverride } from '../../lib/show';
import { endEvent, reopenEvent } from '../../lib/actions';
import { dataOf, mutate } from '../../lib/store';
import { BLOCK_TYPES } from '../../lib/defaults';
import { fmtDuration, fmtTime } from '../../lib/utils';
import { toast, useNow } from '../ui';
import { exportResultsPdf, publicSnapshot } from '../../lib/exporters';

function Key({ color, title, sub, onClick, active }) {
  const c = {
    blue: 'border-blue-500/70 bg-blue-600/20 text-blue-100',
    gold: 'border-amber-500/70 bg-amber-600/25 text-amber-100',
    orange: 'border-orange-500/70 bg-orange-600/25 text-orange-100',
    green: 'border-emerald-500/70 bg-emerald-600/20 text-emerald-100',
    red: 'border-red-500/70 bg-red-700/30 text-red-100',
    violet: 'border-violet-500/70 bg-violet-600/25 text-violet-100',
    slate: 'border-slate-600 bg-slate-800 text-slate-100',
    cyan: 'border-cyan-500/70 bg-cyan-600/20 text-cyan-100',
  }[color];
  return (
    <button onClick={onClick} className={`relative rounded-xl border-2 px-3 py-2.5 text-left transition active:scale-[.98] ${c} ${active ? 'ring-4 ring-white/60' : ''}`}>
      <div className="font-display text-lg font-bold uppercase leading-tight">{title}</div>
      {sub && <div className="text-xs opacity-75">{sub}</div>}
      {active && <span className="mt-1 inline-block rounded bg-emerald-500 px-1.5 py-0.5 text-[10px] font-bold uppercase text-white">● Aktiv auf TV</span>}
    </button>
  );
}

const screenLabel = (r) => {
  if (r.screen === 'live') return 'Live-Rangliste';
  if (r.screen === 'block') return `${BLOCK_TYPES[r.block?.kind]?.label || 'Block'}${r.warmup ? ' (Warm-up-Loop)' : r.interval ? ' (Intervall)' : ''}`;
  return { pause: 'Pause / Newsflash', ended: 'Event beendet – Tagessieger', worldcup: 'Event beendet – Worldcup-Stand', info: 'Info-Slide', 'warmup-empty': 'Warm-up' }[r.screen] || r.screen;
};

export default function TvControl({ state, compact }) {
  const now = useNow(1000);
  const { config, tv } = state;
  const r = resolveTv(state, now);
  const ended = dataOf(state).eventState?.[config.activeEventId]?.ended;
  const isBlock = (k) => r.screen === 'block' && r.block?.kind === k;
  const grid = compact ? 'grid-cols-3' : 'grid-cols-1 sm:grid-cols-2';

  return (
    <div className="flex flex-col gap-3">
      <div className="rounded-xl border border-slate-700 bg-slate-900/70 p-3 text-sm">
        <div className="flex items-center justify-between gap-2">
          <span className="text-slate-400">Jetzt auf TV:</span>
          <b className="text-emerald-300">{screenLabel(r)}</b>
        </div>
        {r.remaining != null && <div className="mt-1 flex items-center justify-between text-slate-400">Restzeit <span className="font-mono text-slate-200">{fmtDuration(r.remaining)}</span></div>}
        {r.nextAt && r.screen === 'live' && <div className="mt-1 flex items-center justify-between text-slate-400">Nächste Einblendung <span className="font-mono text-slate-200">{fmtTime(r.nextAt)} ({fmtDuration(r.nextAt - now)})</span></div>}
        {r.override && <button onClick={cancelOverride} className="mt-2 w-full rounded-lg border border-slate-600 bg-slate-800 py-1.5 text-xs font-semibold">⏹ Einblendung beenden → Normalzustand</button>}
      </div>
      <div className={`grid gap-2 ${grid}`}>
        <Key color="blue" title="▶ Intro-Video" sub={compact ? null : 'Champions-Style Intro'} active={isBlock('intro')} onClick={() => showSlot(config, 'intro')} />
        <Key color="gold" title={`📣 Werbung 1`} sub={compact ? null : config.venueName} active={isBlock('ad1')} onClick={() => showSlot(config, 'ad1')} />
        <Key color="gold" title="🖼 Werbung 2" sub={compact ? null : 'Sponsoren-Slideshow'} active={isBlock('ad2')} onClick={() => showSlot(config, 'ad2')} />
        <Key color="cyan" title="🤝 Sponsoren" sub={compact ? null : 'Banner-Wand'} active={isBlock('sponsors')} onClick={() => showSlot(config, 'sponsors')} />
        <Key color="violet" title="ℹ Info nächster Event" sub={compact ? null : 'Termin, Regeln, Startgeld'} active={r.screen === 'info' || isBlock('info')} onClick={() => showInfo(15)} />
        <Key color="orange" title="⏸ Pause / Newsflash" sub={compact ? null : 'bis zur nächsten Taste'} active={r.screen === 'pause'} onClick={showPause} />
        <Key color="green" title="🏆 Live-Rangliste" sub={compact ? null : 'Top 10 & Stats'} active={r.screen === 'live'} onClick={showLive} />
        <Key color="slate" title="⏭ Nächster Block" sub={compact ? null : 'aus dem Show-Ablauf'} onClick={() => nextPlaylistBlock(state)} />
        <Key color="slate" title={tv.warmupManual ? '■ Warm-up stoppen' : '🔁 Warm-up-Loop'} sub={compact ? null : 'Intro/Playlist in Schleife'} active={!!r.warmup} onClick={() => toggleWarmup(!tv.warmupManual)} />
        {config.extraKeys.map((k) => <Key key={k.id} color="violet" title={`★ ${k.label}`} active={r.block?.ref === k.id} onClick={() => showExtra(config, k)} />)}
        {ended && <Key color="gold" title="📄 PDF herunterladen" sub={compact ? null : 'Tagesrangliste + Worldcup'} onClick={() => exportResultsPdf(publicSnapshot(state), config.activeEventId)} />}
        {ended
          ? <Key color="red" title="↺ Event wieder öffnen" sub={compact ? null : 'Eingabe & Rangliste wieder aktiv'} onClick={() => { reopenEvent(); toast('Event wieder geöffnet'); }} />
          : <Key color="red" title="🏁 Event beenden" sub={compact ? null : 'Abschluss-Screen & Countdown'} onClick={async () => { if (confirm('Event wirklich beenden? (Backup wird erstellt, kann wieder geöffnet werden)')) { await endEvent(); toast('Event beendet – Backup erstellt. PDF jetzt herunterladbar'); } }} />}
      </div>
      {!compact && (
        <label className="block">
          <span className="label">Eigener Newsflash-Text (optional, erscheint vor dem Auto-Text)</span>
          <input className="input" value={config.show.newsText} placeholder="z. B. Happy Hour an der Bar bis 17 Uhr!" onChange={(e) => mutate((d) => { d.config.show.newsText = e.target.value; })} />
        </label>
      )}
    </div>
  );
}
