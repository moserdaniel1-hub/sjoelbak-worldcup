import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/inter/400.css';
import '@fontsource/inter/500.css';
import '@fontsource/inter/600.css';
import '@fontsource/inter/700.css';
import '@fontsource/barlow-condensed/500.css';
import '@fontsource/barlow-condensed/600.css';
import '@fontsource/barlow-condensed/700.css';
import '@fontsource/barlow-condensed/800.css';
import './index.css';
import { initStore, setPublicSnapshotFn } from './lib/store';
import { publicSnapshot } from './lib/exporters';
import { startDeviceSync } from './lib/devicesync';
import { registerSW } from 'virtual:pwa-register';
import App from './App';

const root = createRoot(document.getElementById('root'));
root.render(<div className="flex h-full items-center justify-center font-display text-2xl text-amber-400">Lade Turnierdaten …</div>);

initStore().then(() => {
  setPublicSnapshotFn(publicSnapshot);
  root.render(<StrictMode><App /></StrictMode>);
  startDeviceSync();
  // Updates automatisch übernehmen: beim Öffnen/Zurückkehren in die App und stündlich nach neuer Version schauen.
  // Ist eine neue Version da, lädt die App kurz neu (alle Daten sind dann bereits gespeichert).
  registerSW({
    immediate: true,
    onRegisteredSW(_url, reg) {
      if (!reg) return;
      const check = () => { if (navigator.onLine) reg.update().catch(() => {}); };
      setInterval(check, 60 * 60 * 1000);
      document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') check(); });
    },
  });
});
