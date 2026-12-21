import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Link } from 'react-router-dom';

const VARIANTS = {
  green: 'bg-gradient-to-b from-emerald-500 to-emerald-700 text-white border-emerald-400/60 hover:from-emerald-400 shadow-[0_0_24px_rgba(16,185,129,.25)]',
  gold: 'bg-gradient-to-b from-amber-400 to-amber-600 text-slate-900 border-amber-300/70 hover:from-amber-300',
  goldOutline: 'bg-amber-500/10 text-amber-300 border-amber-500/60 hover:bg-amber-500/20',
  blue: 'bg-gradient-to-b from-blue-500 to-blue-700 text-white border-blue-400/60 hover:from-blue-400',
  blueOutline: 'bg-blue-500/10 text-blue-300 border-blue-500/60 hover:bg-blue-500/20',
  red: 'bg-gradient-to-b from-red-600 to-red-800 text-white border-red-400/60 hover:from-red-500',
  redOutline: 'bg-red-500/10 text-red-300 border-red-500/60 hover:bg-red-500/20',
  cyan: 'bg-cyan-500/10 text-cyan-300 border-cyan-500/60 hover:bg-cyan-500/20',
  violet: 'bg-violet-500/15 text-violet-200 border-violet-500/60 hover:bg-violet-500/25',
  orange: 'bg-orange-500/15 text-orange-200 border-orange-500/60 hover:bg-orange-500/25',
  ghost: 'bg-slate-800/70 text-slate-200 border-slate-700 hover:bg-slate-700',
  dark: 'bg-slate-900 text-slate-300 border-slate-700 hover:bg-slate-800',
};

export function Btn({ variant = 'ghost', size = 'md', className = '', children, ...p }) {
  const sz = { sm: 'px-2.5 py-1.5 text-sm rounded-md', md: 'px-4 py-2.5 rounded-lg', lg: 'px-5 py-3.5 text-lg rounded-xl', xl: 'px-6 py-5 text-xl rounded-xl' }[size];
  return (
    <button {...p} className={`inline-flex select-none items-center justify-center gap-2 border font-semibold transition active:scale-[.98] disabled:opacity-40 ${VARIANTS[variant]} ${sz} ${className}`}>
      {children}
    </button>
  );
}

export function Card({ title, right, children, className = '', bodyClass = 'p-4', accent }) {
  return (
    <section className={`overflow-hidden rounded-2xl border border-slate-700/70 bg-slate-800/60 shadow-xl shadow-black/20 backdrop-blur ${accent ? 'border-t-4 border-t-amber-500' : ''} ${className}`}>
      {title && (
        <header className="flex items-center justify-between gap-3 border-b border-slate-700/70 bg-slate-900/40 px-4 py-3">
          <h2 className="font-display text-lg font-bold uppercase tracking-wide text-slate-100">{title}</h2>
          {right}
        </header>
      )}
      <div className={bodyClass}>{children}</div>
    </section>
  );
}

export function Toggle({ checked, onChange, label, hint, disabled }) {
  return (
    <label className={`flex cursor-pointer items-start gap-3 ${disabled ? 'opacity-50' : ''}`}>
      <button type="button" disabled={disabled} onClick={() => onChange(!checked)}
        className={`relative mt-0.5 h-7 w-12 shrink-0 rounded-full border transition ${checked ? 'border-emerald-400 bg-emerald-500' : 'border-slate-600 bg-slate-700'}`}>
        <span className={`absolute top-0.5 h-5.5 w-5.5 rounded-full bg-white shadow transition-all ${checked ? 'left-5.5' : 'left-0.5'}`} />
      </button>
      {(label || hint) && (
        <span>
          {label && <span className="block font-medium text-slate-200">{label}</span>}
          {hint && <span className="block text-sm text-slate-400">{hint}</span>}
        </span>
      )}
    </label>
  );
}

export function Field({ label, children, className = '' }) {
  return (
    <label className={`block ${className}`}>
      <span className="label">{label}</span>
      {children}
    </label>
  );
}

export function Modal({ open, onClose, title, children, wide }) {
  useEffect(() => {
    if (!open) return;
    const h = (e) => e.key === 'Escape' && onClose?.();
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm" onClick={onClose}>
      <div className={`max-h-[90vh] w-full overflow-auto rounded-2xl border border-slate-700 bg-slate-900 shadow-2xl ${wide ? 'max-w-4xl' : 'max-w-xl'}`} onClick={(e) => e.stopPropagation()}>
        <div className="sticky top-0 flex items-center justify-between border-b border-slate-700 bg-slate-900 px-5 py-4">
          <h3 className="font-display text-xl font-bold uppercase tracking-wide text-amber-400">{title}</h3>
          <button onClick={onClose} className="rounded-lg px-3 py-1 text-2xl text-slate-400 hover:bg-slate-800">×</button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  );
}

// ---------- Toasts ----------
let toasts = [];
const tl = new Set();
export function toast(msg, type = 'ok') {
  const id = Math.random();
  toasts = [...toasts, { id, msg, type }];
  tl.forEach((l) => l());
  setTimeout(() => { toasts = toasts.filter((t) => t.id !== id); tl.forEach((l) => l()); }, 3200);
}
export function Toasts() {
  const list = useSyncExternalStore((l) => { tl.add(l); return () => tl.delete(l); }, () => toasts);
  return (
    <div className="pointer-events-none fixed bottom-4 left-1/2 z-[60] flex -translate-x-1/2 flex-col items-center gap-2">
      {list.map((t) => (
        <div key={t.id} className={`anim-float rounded-xl border px-5 py-3 font-semibold shadow-2xl ${t.type === 'err' ? 'border-red-400 bg-red-900/95 text-red-50' : t.type === 'warn' ? 'border-amber-400 bg-amber-900/95 text-amber-50' : 'border-emerald-400 bg-emerald-900/95 text-emerald-50'}`}>
          {t.msg}
        </div>
      ))}
    </div>
  );
}

export function useNow(interval = 1000) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), interval); return () => clearInterval(t); }, [interval]);
  return now;
}

/** Skaliert eine feste 1920×1080-Bühne auf jede Containergrösse (TV & Split-Vorschau) */
export function Stage({ children, width = 1920, height = 1080, className = '' }) {
  const ref = useRef(null);
  const [box, setBox] = useState({ w: 0, h: 0 });
  useLayoutEffect(() => {
    const el = ref.current;
    const ro = new ResizeObserver(([e]) => setBox({ w: e.contentRect.width, h: e.contentRect.height }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const scale = box.w ? Math.min(box.w / width, box.h / height) : 0;
  return (
    <div ref={ref} className={`relative overflow-hidden ${className}`}>
      {scale > 0 && (
        <div style={{ width, height, transform: `scale(${scale})`, transformOrigin: 'top left', position: 'absolute',
          left: (box.w - width * scale) / 2, top: (box.h - height * scale) / 2 }}>
          {children}
        </div>
      )}
    </div>
  );
}

export function PageHeader({ title, subtitle, icon, right }) {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-800 bg-slate-950/90 backdrop-blur">
      <div className="mx-auto flex max-w-[1600px] flex-wrap items-center gap-4 px-4 py-3 sm:px-6">
        <Link to="/" className="flex h-11 w-11 items-center justify-center rounded-xl border border-slate-700 bg-slate-800 text-xl text-amber-400 hover:bg-slate-700" title="Zum Start">
          {icon || '⌂'}
        </Link>
        <div className="min-w-0 flex-1">
          <h1 className="truncate font-display text-2xl font-bold uppercase tracking-wide">{title}</h1>
          {subtitle && <p className="truncate text-sm text-slate-400">{subtitle}</p>}
        </div>
        {right}
      </div>
    </header>
  );
}

export function Badge({ children, className = '' }) {
  return <span className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-bold uppercase tracking-wide ${className}`}>{children}</span>;
}

export function NavTabs({ tabs, value, onChange }) {
  return (
    <div className="no-scrollbar flex gap-1 overflow-x-auto border-b border-slate-800">
      {tabs.map((t) => (
        <button key={t.id} onClick={() => onChange(t.id)}
          className={`whitespace-nowrap border-b-2 px-4 py-3 font-display text-lg font-semibold uppercase tracking-wide transition ${value === t.id ? 'border-amber-500 text-amber-400' : 'border-transparent text-slate-400 hover:text-slate-200'}`}>
          {t.label}
        </button>
      ))}
    </div>
  );
}
