import { activeIntroSlot, slotMediaIds, resolveTv, showSlot, showExtra, showLive, showPause, showInfo, toggleWarmup, nextPlaylistBlock, cancelOverride } from '../../lib/show';
import { endEvent, reopenEvent } from '../../lib/actions';
import { IntroSwitch } from './IntroSwitch';
import { dataOf, mutate } from '../../lib/store';
import { BLOCK_TYPES } from '../../lib/defaults';
import { fmtDuration, fmtTime } from '../../lib/utils';
import { toast, useNow } from '../ui';
import { exportResultsPdf, publicSnapshot } from '../../lib/exporters';

/** Broadcast-Glanzbutton für die TV-Kurzwahl (Icon links, Titel, Untertitel, Aktiv-Badge) */
function Key({ color, title, sub, onClick, active }) {
  const m = title.match(/^([^\p{L}\d\s]\S*)\s+(.*)$/u);
  const ico = m ? m[1] : null; const text = m ? m[2] : title;
  return (
    <button onClick={onClick} className={`bc-btn bc-${color} ${active ? 'bc-active' : ''} min-h-[58px] !justify-start px-3 py-2 text-left`}>
      {ico && <span className="bc-ico w-7 shrink-0 text-center">{ico}</span>}
      <span className="min-w-0">
        <span className="block text-[17px] leading-tight">{text}</span>
        {sub && <span className="bc-sub truncate">{sub}</span>}
        {active && <span className="mt-1 inline-block rounded bg-white/90 px-1.5 py-0.5 font-sans text-[10px] font-bold text-emerald-700 [text-shadow:none]">● AKTIV AUF TV</span>}
      </span>
    </button>
  );
}

const screenLabel = (r, config) => {
  if (r.screen === 'block' && r.block?.kind === 'intro') return `Intro ${activeIntroSlot(config) === 'intro2' ? 2 : 1}${r.warmup ? ' (Warm-up-Loop)' : r.interval ? ' (Intervall)' : ''}`;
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
  const introNr = activeIntroSlot(config) === 'intro2' ? 2 : 1;
  const introName = config.media.find((m) => m.id === slotMediaIds(config, { kind: 'intro' })[0])?.name;
  const grid = compact ? 'grid-cols-3' : 'grid-cols-1 sm:grid-cols-2';

  return (
    <div className="flex flex-col gap-3">
      <div className="rounded-xl border border-slate-700 bg-slate-900/70 p-3 text-sm">
        <div className="flex items-center justify-between gap-2">
          <span className="text-slate-400">Jetzt auf TV:</span>
          <b className="text-emerald-300">{screenLabel(r, config)}</b>
        </div>
        {r.remaining != null && <div className="mt-1 flex items-center justify-between text-slate-400">Restzeit <span className="font-mono text-slate-200">{fmtDuration(r.remaining)}</span></div>}
        {r.nextAt && r.screen === 'live' && <div className="mt-1 flex items-center justify-between text-slate-400">Nächste Einblendung <span className="font-mono text-slate-200">{fmtTime(r.nextAt)} ({fmtDuration(r.nextAt - now)})</span></div>}
        {r.override && <button onClick={cancelOverride} className="mt-2 w-full rounded-lg border border-slate-600 bg-slate-800 py-1.5 text-xs font-semibold">⏹ Einblendung beenden → Normalzustand</button>}
      </div>
      <IntroSwitch c={config} compact />
      <div className={`grid gap-2 ${grid}`}>
        <Key color="blue" title={`▶ Intro ${introNr}`} sub={compact ? null : (introName || 'Champions-Style Intro')} active={isBlock('intro')} onClick={() => showSlot(config, 'intro')} />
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
