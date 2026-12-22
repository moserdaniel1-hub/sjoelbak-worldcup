import { useEffect, useState } from 'react';
import { DeviceSyncBadge, useDeviceSync } from '../components/admin/DeviceSyncCard';
import { SoundToggle } from '../components/SoundToggle';
import { useSoundOn } from '../lib/sound';
import { Link } from 'react-router-dom';
import { useStore, dataOf, mutate, getBackupInfo } from '../lib/store';
import { Crest, VenueLogo, StadiumBg } from '../components/tv/Brand';
import TvScreen from '../components/tv/TvScreen';
import PlayerSearch from '../components/admin/PlayerSearch';
import ScoreEntry from '../components/admin/ScoreEntry';
import TvControl from '../components/admin/TvControl';
import { PlayerCard, NewPlayerPanel } from '../components/admin/PlayerParts';
import { Btn, Modal, useNow, Toggle } from '../components/ui';
import { fmtDate, pad } from '../lib/utils';

function openTvWindow() {
  const url = `${location.origin}${location.pathname}#/tv`;
  const w = window.open(url, 'sjoelbak-tv', 'popup,width=1280,height=720');
  if (!w) alert('Popup blockiert – bitte Popups erlauben oder /tv in einem neuen Tab öffnen.');
}

function HelpModal({ open, onClose }) {
  return (
    <Modal open={open} onClose={onClose} title="Anleitung (Hilfe)" wide>
      <ol className="space-y-3 text-slate-200">
        <li><b className="text-amber-400">① Schnell-Tabs:</b> Wechsel zwischen Resultat-Eingabe, Neuanmeldung, Spielerliste und TV-Steuerung.</li>
        <li><b className="text-amber-400">② Punkte:</b> Spieler wählen (Suche mit „#42“, Name oder A–Z), Brett 1–3 eintippen. Ziffern springen automatisch weiter. <kbd>Enter</kbd> speichert. Bretter-Auswahl pro Feld verhindert doppelte Bretter.</li>
        <li><b className="text-amber-400">③ TV-Schnellwahl:</b> Clips, Werbung, Info, Pause sofort aufs TV. Danach kehrt die Show automatisch zur Rangliste zurück; der Intervall-Timer startet neu.</li>
        <li><b className="text-amber-400">④ TV-Vorschau:</b> Links sehen Sie exakt, was die Gäste am grossen Bildschirm sehen.</li>
        <li><b className="text-amber-400">Externer Monitor:</b> „TV-Fenster öffnen“ → Fenster auf den TV/Beamer ziehen → Doppelklick = Vollbild. Am iPad mit USB-C/HDMI: Stage Manager (erweiterter Bildschirm) verwenden, Safari-Fenster mit /tv auf den externen Screen schieben. Bei reiner Spiegelung (AirPlay-Mirroring) zeigt der TV das ganze iPad → dann besser „Nur Admin“ + zweites Gerät für /tv.</li>
        <li><b className="text-amber-400">Undo:</b> „Letzte Eingabe rückgängig“ macht Speichern, Bearbeiten und Löschen rückgängig (bis zu 30 Schritte).</li>
      </ol>
    </Modal>
  );
}

export default function Admin() {
  const state = useStore();
  const now = useNow(500);
  const soundOn = useSoundOn();
  const data = dataOf(state);
  const { config } = state;
  const [modeSaved, setMode] = useState(() => localStorage.getItem('sjb:adminMode') || 'split');
  // Auf dem Handy (schmaler Bildschirm) passt der Split-Modus nicht → immer kompakte Admin-Ansicht
  const [narrow, setNarrow] = useState(() => window.matchMedia('(max-width: 899px)').matches);
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 899px)');
    const h = () => setNarrow(mq.matches);
    mq.addEventListener?.('change', h);
    return () => mq.removeEventListener?.('change', h);
  }, []);
  const mode = narrow ? 'admin' : modeSaved;
  const [tab, setTab] = useState('entry');
  const [selectedId, setSelectedId] = useState(null);
  const [help, setHelp] = useState(false);
  const [newOpen, setNewOpen] = useState(false);
  useEffect(() => localStorage.setItem('sjb:adminMode', mode), [mode]);
  const player = data.players.find((p) => p.id === selectedId) || null;
  const ev = config.events.find((e) => e.id === config.activeEventId);
  const d = new Date(now);

  const onNewDone = (p) => { setSelectedId(p.id); setNewOpen(false); setTab('entry'); };

  const bk = getBackupInfo();
  const syncLabel = { offline: 'Offline-Modus', lan: 'LAN-Sync aktiv', live: 'Live-Sync aktiv' }[config.sync?.mode] || 'Offline-Modus';
  const header = (
    <header className="bc-glass relative z-10 flex flex-wrap items-center gap-3 !rounded-none !border-x-0 !border-t-0 px-4 py-2">
      <Link to="/" className="flex h-10 w-10 items-center justify-center rounded-lg border border-[#e8c46a]/50 bg-[#0b1730] text-[#f0cd6e]" title="Start">⌂</Link>
      <div className="hidden h-12 items-center lg:flex"><VenueLogo config={config} scale={0.38} /></div>
      <Crest config={config} size={46} />
      <div className="min-w-0">
        <div className="flex items-center gap-2 font-display text-xl font-bold uppercase leading-tight">
          <span className="bc-gold-text">{mode === 'split' ? 'Split-Modus: TV & Resultate' : 'Admin: Resultate & Live-Steuerung'}</span>
        </div>
        <button onClick={() => setHelp(true)} className="mt-0.5 rounded-md border border-[#e8c46a]/50 bg-[#e8c46a]/10 px-2 py-0.5 text-[11px] font-semibold uppercase text-[#f0cd6e]">ⓘ Anleitung (Hilfe)</button>
      </div>
      {state.testMode && <span className="rounded-lg bg-fuchsia-600 px-3 py-1 text-sm font-bold uppercase shadow-[0_0_14px_rgba(192,38,211,.5)]">Testlauf aktiv</span>}
      <div className="ml-auto flex flex-wrap items-center justify-end gap-2">
        <span className="bc-status text-sm">
          <span className={`h-2.5 w-2.5 rounded-full ${config.sync?.mode === 'offline' ? 'bg-amber-400' : 'live-dot bg-emerald-400'}`} />{syncLabel}
          <span className="sep">|</span>{ev?.name} • {fmtDate(ev?.date)}
          <span className="sep">|</span><span className="tabular-nums">{pad(d.getHours())}:{pad(d.getMinutes())} Uhr</span>
          <DeviceSyncSep />{bk.idbOk === false ? <span className="text-amber-300">Backup: lokal</span> : 'Offline-Backup: OK'}
        </span>
        <div className="rounded-lg border border-slate-600/60 bg-[#0b1730]/80 px-3 py-1.5">
          <Toggle checked={config.show.autoEnabled} onChange={(v) => mutate((dr) => { dr.config.show.autoEnabled = v; dr.tv.anchor = Date.now(); })} label={`Show-Automatik ${config.show.autoEnabled ? '(Aktiv)' : '(Pause)'}`} />
        </div>
        <Btn variant="green" size="sm" onClick={openTvWindow}>🖥 TV-Fenster</Btn>
        <div className={`${narrow ? 'hidden' : 'flex'} gap-1 rounded-lg border border-slate-600/60 bg-[#0b1730]/80 p-1`}>
          {[['split', 'Split-Modus'], ['admin', 'Nur Admin']].map(([k, l]) => (
            <button key={k} onClick={() => setMode(k)} className={`bc-tab px-3 py-1 text-sm ${mode === k ? 'bc-tab-on' : '!border-transparent !bg-transparent'}`}>{l}</button>
          ))}
        </div>
      </div>
    </header>
  );
  const pageBg = (<><StadiumBg config={config} fixed /><div className="fixed inset-0 bg-[#040914]/80" /></>);

  if (mode === 'split') {
    const tabs = [['entry', '☰ Resultate'], ['new', '＋ Neuer Spieler'], ['players', '📁 Spieler'], ['tv', '📺 TV & Medien']];
    return (
      <div className="relative flex h-dvh flex-col">
        {pageBg}
        {header}
        <div className="relative flex min-h-0 flex-1 gap-3 p-3">
          <div className="bc-glass flex min-w-0 flex-[1.75] flex-col overflow-hidden rounded-2xl">
            <div className="bc-panel-head !rounded-none flex items-center justify-center gap-2 !py-1.5 !text-base text-[#f3cf6d]">
              🖥 Live auf TV (externe Anzeige) • HDMI/AirPlay sendet dieses Bild
            </div>
            <div className="relative flex min-h-0 flex-1 flex-col"><TvScreen state={state} now={now} muted={!soundOn} className="min-h-0 flex-1" /><SoundToggle className="absolute right-2 top-2 z-10" /></div>
          </div>
          <div className="bc-glass flex w-[430px] shrink-0 flex-col overflow-hidden rounded-2xl xl:w-[480px]">
            {tab === 'new' ? (
              <NewPlayerPanel state={state} onDone={onNewDone} onCancel={() => setTab('entry')} />
            ) : (
              <>
                <div className="grid grid-cols-4 gap-1.5 border-b border-[#e8c46a]/25 p-2">
                  {tabs.map(([k, l]) => (
                    <button key={k} onClick={() => setTab(k)} className={`bc-tab px-1 py-2 text-[13px] leading-tight ${tab === k ? 'bc-tab-on' : k === 'new' ? '!border-blue-400/60 !text-blue-200' : ''}`}>{l}</button>
                  ))}
                </div>
                <div className="flex-1 overflow-y-auto p-3">
                  {tab === 'entry' && (
                    <div className="space-y-3">
                      <CompactPicker state={state} selectedId={selectedId} onSelect={setSelectedId} onNew={() => setTab('new')} />
                      <ScoreEntry state={state} player={player} compact />
                      <div className="border-t border-[#e8c46a]/25 pt-3">
                        <div className="bc-gold-text mb-2 font-display text-lg font-bold uppercase">TV-Steuerung & Werbung</div>
                        <TvControl state={state} compact />
                      </div>
                    </div>
                  )}
                  {tab === 'players' && (
                    <div className="space-y-3">
                      <PlayerSearch players={data.players} categories={config.categories} selectedId={selectedId} onSelect={(id) => { setSelectedId(id); setTab('entry'); }} onNew={() => setTab('new')} listHeight="h-[50vh]" />
                      <Link to="/players" className="block text-center text-sm text-blue-300 underline">Vollständige Spieler-Verwaltung öffnen</Link>
                    </div>
                  )}
                  {tab === 'tv' && <TvControl state={state} />}
                </div>
              </>
            )}
          </div>
        </div>
        <HelpModal open={help} onClose={() => setHelp(false)} />
      </div>
    );
  }

  return (
    <div className="relative min-h-dvh">
      {pageBg}
      {header}
      <div className="relative mx-auto grid max-w-[1800px] items-start gap-4 p-4 lg:grid-cols-[minmax(280px,1fr)_minmax(400px,1.3fr)_minmax(290px,1fr)]">
        <section className="bc-glass bc-panel">
          <h2 className="bc-panel-head">Spieler-Auswahl & Schnellsuche</h2>
          <div className="space-y-4 p-4">
          <PlayerSearch players={data.players} categories={config.categories} selectedId={selectedId} onSelect={setSelectedId} onNew={() => setNewOpen(true)} />
          <PlayerCard state={state} player={player} />
          </div>
        </section>
        <section className="bc-glass bc-panel">
          <h2 className="bc-panel-head">Aktuelle Serie eintragen <span className="text-[#e8c46a]/70">(kein Brett doppelt!)</span></h2>
          <div className="p-4"><ScoreEntry state={state} player={player} /></div>
        </section>
        <section className="bc-glass bc-panel">
          <h2 className="bc-panel-head">TV-Steuerung & Werbung</h2>
          <div className="space-y-3 p-4">
            <div className="text-sm text-slate-300">Was läuft auf dem grossen Bildschirm?</div>
            <div className="relative aspect-video overflow-hidden rounded-xl border border-[#e8c46a]/50 shadow-[0_0_18px_rgba(232,196,106,.2)]"><TvScreen state={state} now={now} muted={!soundOn} className="h-full w-full" /><SoundToggle className="absolute right-2 top-2 z-10" /></div>
            <TvControl state={state} />
          </div>
        </section>
      </div>
      {newOpen && (
        <div className="fixed inset-0 z-40 flex justify-end bg-black/50" onClick={() => setNewOpen(false)}>
          <div className="h-full w-full max-w-md border-l border-slate-700 bg-slate-900" onClick={(e) => e.stopPropagation()}>
            <NewPlayerPanel state={state} onDone={onNewDone} onCancel={() => setNewOpen(false)} />
          </div>
        </div>
      )}
      <HelpModal open={help} onClose={() => setHelp(false)} />
    </div>
  );
}

/** Kompakte Spielerwahl im Split-Modus: Suchfeld mit Trefferliste + Detail */
function CompactPicker({ state, selectedId, onSelect, onNew }) {
  const data = dataOf(state);
  const [open, setOpen] = useState(!selectedId);
  const player = data.players.find((p) => p.id === selectedId);
  useEffect(() => { if (!selectedId) setOpen(true); }, [selectedId]);
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <span className="font-display text-lg font-bold uppercase">1. Spieler-Auswahl</span>
        {player && <button onClick={() => setOpen(!open)} className="text-sm text-blue-300">{open ? 'Suche schliessen' : 'Spieler wechseln'}</button>}
      </div>
      {open ? (
        <PlayerSearch players={data.players} categories={state.config.categories} selectedId={selectedId} onSelect={(id) => { onSelect(id); setOpen(false); }} onNew={onNew} listHeight="h-52" />
      ) : <PlayerCard state={state} player={player} compact />}
      <div className="pt-1 font-display text-lg font-bold uppercase">2. Bretter & Punkte</div>
    </div>
  );
}

function DeviceSyncSep() {
  const st = useDeviceSync();
  if (!st.enabled) return <span className="sep">|</span>;
  return <><span className="sep">|</span><DeviceSyncBadge /><span className="sep">|</span></>;
}
