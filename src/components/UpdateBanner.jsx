import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { forceUpdate, useNewerVersion } from '../lib/update';

/** Hinweis „Neue Version“ – auf TV und Gäste-Seite wird automatisch aktualisiert */
export function UpdateBanner() {
  const newer = useNewerVersion();
  const { pathname } = useLocation();
  const auto = ['/tv', '/live'].includes(pathname);
  useEffect(() => { if (newer && auto) forceUpdate(); }, [newer, auto]);
  if (!newer || auto) return null;
  return (
    <button onClick={forceUpdate}
      className="fixed left-1/2 top-[max(10px,env(safe-area-inset-top))] z-[80] -translate-x-1/2 rounded-full border-2 border-amber-300 bg-amber-500 px-5 py-2.5 font-display text-base font-bold uppercase text-slate-900 shadow-2xl">
      🔄 Neue Version da – jetzt aktualisieren
    </button>
  );
}
