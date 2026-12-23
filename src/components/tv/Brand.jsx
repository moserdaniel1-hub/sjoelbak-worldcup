import { QRCodeSVG } from 'qrcode.react';
import { useMediaUrl } from '../../lib/media';
import { liveUrl } from '../../lib/links';

/** Logo des Gastgebers (Upload oder Text-Fallback im Seil-Rahmen) */
export function VenueLogo({ config, scale = 1 }) {
  const url = useMediaUrl(config.venueLogoId);
  if (url) return <img src={url} alt={config.venueName} style={{ maxHeight: 150 * scale, maxWidth: 320 * scale }} className="object-contain" />;
  return (
    <div className="flex flex-col items-center font-display text-amber-400" style={{ fontSize: 22 * scale }}>
      <div className="font-semibold uppercase tracking-[.2em]" style={{ fontSize: 18 * scale }}>{config.venueType}</div>
      <div className="mt-1 rounded border-amber-500/80 bg-slate-950/40 font-bold uppercase tracking-wider"
        style={{ borderWidth: 3 * scale, borderStyle: 'double', padding: `${6 * scale}px ${18 * scale}px`, fontSize: 34 * scale, boxShadow: 'inset 0 0 0 2px rgba(245,158,11,.25)' }}>
        {config.venueName}
      </div>
    </div>
  );
}

/** Turnier-Wappen (Upload oder generiertes Wappen mit Bergen + Sjoelbak) */
/** Offizielles Worldcup-Logo (mitgeliefert) – gilt, solange kein eigenes Turnier-Logo hochgeladen ist */
export const DEFAULT_LOGO = `${import.meta.env.BASE_URL}logo-worldcup.webp`;

export function Crest({ config, size = 170, url: urlOverride }) {
  const local = useMediaUrl(urlOverride ? null : config.logoId);
  const url = urlOverride || local || DEFAULT_LOGO;
  if (url) return <img src={url} alt="Logo" style={{ width: size, height: size }} className="rounded-full object-contain" />;
  const words = (config.title || '').toUpperCase();
  return (
    <svg data-crest-svg="1" width={size} height={size} viewBox="0 0 200 200" className="drop-shadow-[0_0_20px_rgba(245,158,11,.35)]">
      <defs>
        <path id="arcTop" d="M 30 100 A 70 70 0 0 1 170 100" />
        <path id="arcBot" d="M 26 104 A 74 74 0 0 0 174 104" />
        <radialGradient id="cg" cx="50%" cy="40%"><stop offset="0" stopColor="#ef4444" /><stop offset="1" stopColor="#991b1b" /></radialGradient>
      </defs>
      <circle cx="100" cy="100" r="96" fill="#0b1120" stroke="#f59e0b" strokeWidth="5" />
      <circle cx="100" cy="100" r="66" fill="url(#cg)" stroke="#fff" strokeWidth="3" />
      <path d="M48 120 L80 72 L96 94 L114 62 L152 120 Z" fill="#fff" />
      <path d="M80 72 L88 84 L74 88 Z M114 62 L124 78 L106 80 Z" fill="#cbd5e1" />
      <g transform="rotate(-18 100 128)"><rect x="66" y="116" width="72" height="26" rx="4" fill="#b45309" stroke="#fde68a" strokeWidth="2" />
        {[0, 1, 2, 3].map((i) => <rect key={i} x={74 + i * 15} y="121" width="10" height="16" rx="2" fill="#78350f" />)}</g>
      <text fill="#f8fafc" fontSize="17" fontWeight="800" fontFamily="Barlow Condensed, sans-serif" letterSpacing="2"><textPath href="#arcTop" startOffset="50%" textAnchor="middle">WORLDCUP</textPath></text>
      <text fill="#fbbf24" fontSize="13" fontWeight="700" fontFamily="Barlow Condensed, sans-serif" letterSpacing="1.5" dominantBaseline="hanging"><textPath href="#arcBot" startOffset="50%" textAnchor="middle">{words.includes('SJOELBAK') ? 'EMMENTALER SJOELBAK' : words.slice(0, 22)}</textPath></text>
    </svg>
  );
}

export function LiveQr({ config, size = 120, params, light = true }) {
  return (
    <div className={`rounded-lg ${light ? 'bg-white p-2' : ''}`}>
      <QRCodeSVG value={liveUrl(config, params)} size={size} level="M" bgColor={light ? '#ffffff' : 'transparent'} fgColor="#0f172a" />
    </div>
  );
}

export const DEFAULT_BG = `${import.meta.env.BASE_URL}bg/stadium.jpg`;
/** Foto hinter dem Countdown (mitgeliefert, in Setup austauschbar) */
export const DEFAULT_COUNTDOWN_BG = `${import.meta.env.BASE_URL}countdown-bg.jpg`;

/** Abgedunkeltes Foto als Hintergrund für Countdown-Flächen. dir = 'left' → links dunkler (Text links) */
export function CountdownPhoto({ config, dim = 0.6, dir = null, className = '' }) {
  const custom = useMediaUrl(config?.countdownBgId);
  const url = custom || DEFAULT_COUNTDOWN_BG;
  const overlay = dir === 'left'
    ? `linear-gradient(90deg, rgba(4,10,26,${Math.min(0.95, dim + 0.3)}) 0%, rgba(4,10,26,${dim}) 55%, rgba(4,10,26,${Math.max(0, dim - 0.2)}) 100%)`
    : `rgba(4,10,26,${dim})`;
  return (
    <div className={`pointer-events-none absolute inset-0 overflow-hidden ${className}`}>
      <img src={url} alt="" draggable={false} className="absolute inset-0 h-full w-full object-cover" />
      <div className="absolute inset-0" style={{ background: overlay }} />
    </div>
  );
}

/** Hintergrund-Bild-URL gemäss Setup (eigenes Bild → Standard-Stadion → keins) */
export function useBgUrl(config) {
  const custom = useMediaUrl(config?.bgImageId);
  if (config?.bgMode === 'css') return null;
  return custom || DEFAULT_BG;
}

/** Stadion-Hintergrund: abgedunkeltes Stadion-/Sjoelbak-Motiv (austauschbar in /setup) + Licht-Layer */
export function StadiumBg({ config, fixed = false, mobile = false }) {
  const url = useBgUrl(config);
  const dim = Math.min(90, Math.max(0, config?.bgDim ?? 45)) / 100;
  return (
    <div className={`${fixed ? 'fixed' : 'absolute'} inset-0 overflow-hidden bg-[#071029]`}>
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_-10%,#1e3a8a_0%,transparent_60%)]" />
      {url && !mobile && <img src={url} alt="" className="absolute inset-0 h-full w-full object-cover object-top" draggable={false} />}
      {url && mobile && <>
        <img src={url} alt="" draggable={false} className="absolute left-1/2 top-0 w-[175%] max-w-none -translate-x-1/2 sm:w-full"
          style={{ maskImage: 'linear-gradient(to bottom, #000 55%, transparent 100%)', WebkitMaskImage: 'linear-gradient(to bottom, #000 55%, transparent 100%)' }} />
      </>}
      {!url && <>
        <div className="absolute inset-x-0 bottom-0 h-[38%] bg-gradient-to-t from-[#14532d] via-[#14532d]/60 to-transparent opacity-80" />
        <div className="anim-beam absolute -left-20 -top-10 h-[700px] w-[520px] rotate-[25deg] bg-gradient-to-b from-white/25 to-transparent blur-3xl" />
        <div className="anim-beam absolute -right-20 -top-10 h-[700px] w-[520px] -rotate-[25deg] bg-gradient-to-b from-white/20 to-transparent blur-3xl" style={{ animationDelay: '2s' }} />
      </>}
      <div className="absolute inset-0" style={{ background: `rgba(4,10,26,${dim})` }} />
      {url && <div className="anim-beam absolute inset-0 bg-[radial-gradient(ellipse_at_20%_10%,rgba(255,236,180,.10),transparent_45%),radial-gradient(ellipse_at_80%_10%,rgba(255,236,180,.10),transparent_45%)]" />}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_45%,rgba(2,6,23,.85)_100%)]" />
    </div>
  );
}

/** Mechanischer Flip-Countdown (Tage, Stunden, Minuten, Sekunden) – Grösse über font-size steuerbar */
export function FlipCountdown({ ms, className = '', labelClass = '', labelSize = '.22em' }) {
  const t = Math.max(0, Math.floor(ms / 1000));
  const parts = [
    [Math.floor(t / 86400), 'Tage'],
    [Math.floor((t % 86400) / 3600), 'Stunden'],
    [Math.floor((t % 3600) / 60), 'Minuten'],
    [t % 60, 'Sekunden'],
  ];
  return (
    <div className={`flex items-start justify-center gap-[.22em] ${className}`}>
      {parts.map(([v, label]) => {
        const digits = String(v).padStart(2, '0').split('');
        return (
          <div key={label} className="flip-unit">
            <div className="flip-box flip">
              {digits.map((d, i) => <span key={`${i}-${d}`} className="flip-d flip-anim">{d}</span>)}
            </div>
            <div className={`mt-[.12em] font-display uppercase tracking-wider text-slate-300 ${labelClass}`} style={{ fontSize: labelSize }}>{label}</div>
          </div>
        );
      })}
    </div>
  );
}
