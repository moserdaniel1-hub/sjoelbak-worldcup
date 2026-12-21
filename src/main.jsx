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
import App from './App';

const root = createRoot(document.getElementById('root'));
root.render(<div className="flex h-full items-center justify-center font-display text-2xl text-amber-400">Lade Turnierdaten …</div>);

initStore().then(() => {
  setPublicSnapshotFn(publicSnapshot);
  root.render(<StrictMode><App /></StrictMode>);
  startDeviceSync();
});
