import { Link } from 'react-router-dom';
import { useStore, useMeta, dataOf, getBackupInfo, startTestMode, endTestMode, switchTenant } from '../lib/store';
import { eventStats } from '../lib/ranking';
import { resolveTv } from '../lib/show';
import { generateDemo } from '../lib/demo';
import { fmtDate, fmtMoney, fmtTime } from '../lib/utils';
import { Btn, Badge, toast, useNow } from '../components/ui';
import { Crest } from '../components/tv/Brand';
import { useDeviceSync } from '../components/admin/DeviceSyncCard';
import { forceUpdate } from '../lib/update';

const TILES = [
  { to: '/admin', icon: '🎯', title: 'Resultate eingeben & TV steuern', sub: 'Schnelleingabe, Split-Modus, Kurzwahltasten', cls: 'from-emerald-500/25 border-emerald-500/60' },
  { to: '/tv', icon: '🖥', title: 'TV-Bildschirm öffnen', sub: 'Vollbild für Beamer / externen Monitor', cls: 'from-amber-500/25 border-amber-500/60', newWindow: true },
  { to: '/players', icon: '👥', title: 'Spieler-Verwaltung & Stammdaten', sub: 'Erfassen, Duplikate, Excel/CSV-Export', cls: 'from-blue-500/25 border-blue-500/60' },
  { to: '/setup', icon: '⚙️', title: 'Setup, Medien & Show-Ablauf', sub: 'Branding, Regeln, Videos, Playlist, Backup', cls: 'from-violet-500/25 border-violet-500/60' },
];

export default function Dashboard() {
  const state = useStore();
  const meta = useMeta();
  const now = useNow(5000);
  const { config } = state;
  const data = dataOf(state);
  const ev = config.events.find((e) => e.id === config.activeEventId);
  const st = eventStats(config, data.players, data.series, config.activeEventId);
  const bk = getBackupInfo();
  const tv = resolveTv(state, now);
  const live = config.sync.mode !== 'offline';

  const toggleTest = () => {
    if (state.testMode) {
      if (confirm('Testlauf beenden und ALLE Testdaten löschen? Echte Turnierdaten bleiben unberührt.')) { endTestMode(); toast('Testlauf beendet – Testdaten gelöscht'); }
    } else { startTestMode(generateDemo(config)); toast('Testlauf gestartet – isolierte Demo-Daten aktiv'); }
  };

  return (
    <div className="min-h-dvh bg-[radial-gradient(ellipse_at_top,#1e293b_0%,#020617_70%)]">
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <div className="flex flex-wrap items-center gap-6">
          <Crest config={config} size={110} />
          <div className="min-w-0 flex-1">
            <div className="font-display text-lg font-semibold uppercase tracking-widest text-amber-400">{config.venueType} {config.venueName}</div>
            <h1 className="font-display text-4xl font-extrabold uppercase leading-tight sm:text-5xl">{config.title}</h1>
            <div className="text-slate-400">{config.address}</div>
          </div>
          {meta.tenants.length > 1 && (
            <select className="input !w-auto" value={meta.activeTenant} onChange={(e) => switchTenant(e.target.value)} title="Turnier wechseln">
              {meta.tenants.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
            </select>
          )}
        </div>

        {state.testMode && (
          <div className="mt-6 flex flex-wrap items-center gap-3 rounded-2xl border-2 border-fuchsia-500 bg-fuchsia-600/15 px-5 py-3">
            <span className="text-2xl">🧪</span>
            <div className="flex-1"><b className="uppercase text-fuchsia-200">Testlauf (Sandbox) aktiv</b><div className="text-sm text-fuchsia-100/80">Alle Eingaben landen in einem isolierten Test-Datensatz. Echte Daten sind geschützt.</div></div>
            <Btn variant="redOutline" onClick={toggleTest}>Testlauf beenden & löschen</Btn>
          </div>
        )}

        <div className="mt-6 flex flex-wrap items-center gap-2 rounded-2xl border border-slate-700 bg-slate-900/70 p-3 text-sm">
          <Badge className="border-emerald-500/60 bg-emerald-500/10 text-emerald-300">● {ev?.name} • {fmtDate(ev?.date, true)} {ev?.start}–{ev?.end}</Badge>
          <Badge className="border-slate-600 bg-slate-800 text-slate-200">👥 {data.players.length} Spieler</Badge>
          <Badge className="border-slate-600 bg-slate-800 text-slate-200">🎯 {st.seriesCount} Serien heute</Badge>
          <Badge className="border-emerald-600/60 bg-emerald-600/10 text-emerald-200">💰 Kasse {fmtMoney(st.cash, config.currency)}</Badge>
          <Badge className="border-slate-600 bg-slate-800 text-slate-200">💾 Auto-Backup: {bk.lastBackupAt ? fmtTime(bk.lastBackupAt) : 'noch keins'}{!bk.idbOk && ' (localStorage)'}</Badge>
          <Badge className={live ? 'border-cyan-500/60 bg-cyan-500/10 text-cyan-300' : 'border-slate-500 bg-slate-800 text-slate-300'}>{config.sync.mode === 'live' ? '☁ Live-Online-Sync' : config.sync.mode === 'lan' ? '📶 LAN-Sync (WLAN)' : '⛁ Offline / Lokal'}</Badge>
          <DeviceSyncChip />
          <Badge className={config.show.autoEnabled ? 'border-amber-500/60 bg-amber-500/10 text-amber-300' : 'border-slate-500 bg-slate-800 text-slate-300'}>{config.show.autoEnabled ? `🔁 Auto-Loop aktiv (${config.show.intervalMin} min)` : '✋ Show: Manuell'}</Badge>
          <Badge className="border-slate-600 bg-slate-800 text-slate-300">📺 TV: {tv.screen === 'live' ? 'Rangliste' : tv.warmup ? 'Warm-up' : tv.screen}</Badge>
          <div className="ml-auto">
            <Btn size="sm" variant={state.testMode ? 'redOutline' : 'violet'} onClick={toggleTest}>{state.testMode ? '■ Testlauf beenden' : '🧪 Testlauf starten'}</Btn>
          </div>
        </div>

        <div className="mt-6 grid gap-5 sm:grid-cols-2">
          {TILES.map((t) => {
            const inner = (
              <>
                <span className="text-6xl">{t.icon}</span>
                <span>
                  <span className="block font-display text-3xl font-bold uppercase leading-tight">{t.title}</span>
                  <span className="mt-1 block text-slate-300">{t.sub}</span>
                </span>
              </>
            );
            const cls = `flex min-h-[170px] items-center gap-6 rounded-3xl border-2 bg-gradient-to-br to-slate-900 p-7 shadow-2xl transition hover:-translate-y-0.5 hover:brightness-110 active:scale-[.99] ${t.cls}`;
            return t.newWindow
              ? <a key={t.to} href={`#${t.to}`} target="sjoelbak-tv" className={cls}>{inner}</a>
              : <Link key={t.to} to={t.to} className={cls}>{inner}</Link>;
          })}
        </div>

        <Link to="/qr" className="mt-6 flex items-center gap-4 rounded-2xl border-2 border-emerald-500/70 bg-emerald-500/10 p-5 hover:bg-emerald-500/20">
          <span className="text-4xl">📲</span>
          <span><b className="font-display text-xl uppercase text-emerald-300">QR-Code & Link für Gäste</b><br /><span className="text-sm text-slate-300">Anzeigen, drucken oder per WhatsApp/SMS/Mail versenden</span></span>
        </Link>
        <div className="mt-3 grid gap-3 text-sm text-slate-400 sm:grid-cols-3">
          <Link to="/live" className="rounded-xl border border-slate-700 bg-slate-900/60 p-4 hover:bg-slate-800">📱 <b className="text-slate-200">Handy-Ansicht /live</b><br />Ranglisten, Highscores & Worldcup</Link>
          <Link to="/setup?tab=backup" className="rounded-xl border border-slate-700 bg-slate-900/60 p-4 hover:bg-slate-800">💾 <b className="text-slate-200">Backup & PDF</b><br />JSON-Export/Import, PDF-Rangliste</Link>
          <Link to="/setup?tab=tenants" className="rounded-xl border border-slate-700 bg-slate-900/60 p-4 hover:bg-slate-800">🏟 <b className="text-slate-200">Turniere / Mandanten</b><br />Neues Turnier anlegen oder wechseln</Link>
        </div>
        <div className="mt-8 flex flex-col items-center gap-2 text-center">
          <div className="text-sm text-slate-400">Version <b className="text-slate-200">{__APP_VERSION__}</b> – auf iPhone und iPad muss die gleiche Nummer stehen</div>
          <button onClick={forceUpdate} className="rounded-lg border border-slate-600 px-4 py-2 text-sm font-semibold text-slate-300">🔄 Neueste Version laden (Daten bleiben erhalten)</button>
          <p className="text-xs text-slate-600">Offline-First • {meta.tenants.find((t) => t.id === meta.activeTenant)?.name}</p>
        </div>
      </div>
    </div>
  );
}

function DeviceSyncChip() {
  const st = useDeviceSync();
  const cls = !st.enabled ? 'border-red-500/70 bg-red-500/10 text-red-300'
    : st.error ? 'border-red-500/70 bg-red-500/15 text-red-300' : 'border-emerald-500/60 bg-emerald-500/10 text-emerald-300';
  const txt = !st.enabled ? '⇄ Geräte-Sync: AUS' : st.error ? '⇄ Geräte-Sync: FEHLER' : st.lastSyncAt ? `⇄ Geräte-Sync ✓ ${fmtTime(st.lastSyncAt)}` : '⇄ Geräte-Sync …';
  return <Link to="/setup?tab=backup" title={st.error || ''}><Badge className={cls}>{txt}</Badge></Link>;
}
