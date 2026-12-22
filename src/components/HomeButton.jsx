import { Link, useLocation } from 'react-router-dom';

/** Immer erreichbarer Knopf zurück zum Hauptmenü – unten, gut mit dem Daumen erreichbar */
export function HomeButton() {
  const { pathname } = useLocation();
  if (['/', '/tv', '/live', '/qr'].includes(pathname)) return null;
  // Platzhalter am Seitenende, damit der Knopf beim Ganz-nach-unten-Scrollen nichts verdeckt
  // (nicht im Split-Modus auf grossen Bildschirmen, der füllt genau den Bildschirm)
  const spacer = pathname !== '/admin' || window.matchMedia('(max-width: 899px)').matches;
  return (
    <>
    {spacer && <div className="h-24 print:hidden" aria-hidden />}
    <Link
      to="/"
      aria-label="Zurück zum Hauptmenü"
      className="fixed z-50 flex items-center gap-2 rounded-full border-2 border-[#f0cd6e] bg-[#0b1730]/95 px-4 py-3 font-display text-lg font-bold uppercase text-[#f0cd6e] shadow-[0_6px_24px_rgba(0,0,0,.6),0_0_16px_rgba(232,196,106,.35)] backdrop-blur active:scale-95 print:hidden"
      style={{ left: 'max(12px, env(safe-area-inset-left))', bottom: 'calc(max(12px, env(safe-area-inset-bottom)) + var(--home-btn-lift, 0px))' }}
    >
      <span className="text-2xl leading-none">⌂</span> Menü
    </Link>
    </>
  );
}
