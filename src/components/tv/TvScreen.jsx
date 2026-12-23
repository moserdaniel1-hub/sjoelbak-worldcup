import { useMemo } from 'react';
import { dataOf } from '../../lib/store';
import { resolveTv, blockDuration } from '../../lib/show';
import LiveBoard from './LiveBoard';
import { BlockScreen, PauseScreen, EndedScreen, WorldcupScreen, InfoSlide, IntroFallback } from './Screens';
import { LiveQr } from './Brand';
import { Stage } from '../ui';
import { BackgroundMusic, musicActive } from './BackgroundMusic';

/** Komplette TV-Ausgabe (1920×1080, skaliert) – identisch in /tv und Split-Vorschau */
export default function TvScreen({ state, now, muted = false, className = '' }) {
  const d = dataOf(state);
  const data = useMemo(() => ({ config: state.config, players: d.players, series: d.series, eventState: d.eventState }), [state.config, d]);
  const r = resolveTv(state, now);
  const { config } = state;

  // Warm-up-Hinweis nicht über Intro, Werbung, Sponsoren oder Zusatz-Clips legen (nur Info-Slide / leerer Warm-up)
  const mediaBlock = r.screen === 'block' && r.block?.kind !== 'info';
  const showWarmupHint = r.warmup && !mediaBlock;
  const infoScreen = r.screen === 'info' || (r.screen === 'block' && r.block?.kind === 'info');

  let content;
  if (r.screen === 'live') content = <LiveBoard data={data} now={now} />;
  else if (r.screen === 'pause') content = <PauseScreen data={data} now={now} />;
  else if (r.screen === 'ended') content = <EndedScreen data={data} now={now} />;
  else if (r.screen === 'worldcup') content = <WorldcupScreen data={data} />;
  else if (r.screen === 'info') content = <InfoSlide config={config} now={now} />;
  else if (r.screen === 'warmup-empty') content = <IntroFallback config={config} startedAt={state.tv.anchor} now={now} />;
  else if (r.screen === 'block' && r.block) {
    const dur = blockDuration(config, r.block);
    const startedAt = r.override ? r.override.startedAt : now - (dur * 1000 - (r.remaining ?? 0));
    content = <BlockScreen key={r.key} config={config} block={r.block} startedAt={startedAt} duration={dur} now={now} muted={muted} />;
  } else content = <LiveBoard data={data} now={now} />;

  return (
    <Stage className={`bg-black ${className}`}>
      <div className="relative h-[1080px] w-[1920px] overflow-hidden">
        {content}
        {showWarmupHint && (infoScreen ? (
          // Info-Slide hat bereits einen QR-Code → schmaler Hinweis ganz unten, ohne zweiten QR-Code
          <div className="absolute bottom-6 left-1/2 flex -translate-x-1/2 items-center gap-5 rounded-2xl border border-white/20 bg-slate-950/80 px-8 py-3 backdrop-blur">
            <span className="live-dot h-4 w-4 rounded-full bg-red-500" />
            <span className="whitespace-nowrap font-display text-[32px] font-semibold uppercase text-white">Gleich starten die ersten Resultate – <span className="text-amber-400">Live-Rangliste per QR-Code</span></span>
          </div>
        ) : (
          <div className="absolute bottom-10 left-1/2 flex -translate-x-1/2 items-center gap-6 rounded-2xl border border-white/20 bg-slate-950/80 py-3 pl-8 pr-3 backdrop-blur">
            <span className="live-dot h-4 w-4 rounded-full bg-red-500" />
            <span className="whitespace-nowrap font-display text-[34px] font-semibold uppercase text-white">Gleich starten die ersten Resultate – <span className="text-amber-400">QR-Code für Live-Ansicht</span></span>
            <LiveQr config={config} size={92} />
          </div>
        ))}
        <BackgroundMusic config={config} active={musicActive(config, r)} muted={muted} />
        {state.testMode && <div className="absolute right-6 top-4 rounded-lg bg-fuchsia-600 px-4 py-1 font-display text-[26px] font-bold uppercase text-white shadow-xl">Testlauf</div>}
      </div>
    </Stage>
  );
}
