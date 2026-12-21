import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useStore, dataOf, mutate } from '../lib/store';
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
  const data = dataOf(state);
  const { config } = state;
  const [mode, setMode] = useState(() => localStorage.getItem('sjb:adminMode') || 'split');
  const [tab, setTab] = useState('entry');
  const [selectedId, setSelectedId] = useState(null);
  const [help, setHelp] = useState(false);
  const [newOpen, setNewOpen] = useState(false);
  useEffect(() => localStorage.setItem('sjb:adminMode', mode), [mode]);
  const player = data.players.find((p) => p.id === selectedId) || null;
  const ev = config.events.find((e) => e.id === config.activeEventId);
  const d = new Date(now);

  const onNewDone = (p) => { setSelectedId(p.id); setNewOpen(false); setTab('entry'); };

  const header = (
    <header className="flex flex-wrap items-center gap-3 border-b border-slate-800 bg-slate-950 px-4 py-2.5">
      <Link to="/" className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-700 bg-slate-800 text-amber-400" title="Start">⌂</Link>
      <div className="min-w-0">
        <div className="flex items-center gap-2 font-display text-xl font-bold uppercase">
          <span className="h-3 w-3 rounded-full bg-emerald-400" />
          {mode === 'split' ? 'Single-Device Split-Modus' : 'Admin: Resultate & Live-Steuerung'} • {ev?.name} • {fmtDate(ev?.date)}
        </div>
        <button onClick={() => setHelp(true)} className="mt-0.5 rounded-md border border-amber-500/60 bg-amber-500/10 px-2 py-0.5 text-xs font-semibold uppercase text-amber-300">ⓘ Anleitung anzeigen (Hilfe)</button>
      </div>
      {state.testMode && <span className="rounded-lg bg-fuchsia-600 px-3 py-1 text-sm font-bold uppercase">Testlauf aktiv</span>}
      <div className="ml-auto flex flex-wrap items-center gap-2">
        <div className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5">
          <Toggle checked={config.show.autoEnabled} onChange={(v) => mutate((dr) => { dr.config.show.autoEnabled = v; dr.tv.anchor = Date.now(); })} label={`Show-Automatik ${config.show.autoEnabled ? '(Aktiv)' : '(Pause)'}`} />
        </div>
        <Btn variant="green" size="sm" onClick={openTvWindow}>🖥 TV-Output in neuem Fenster</Btn>
        <div className="flex rounded-lg border border-slate-700 bg-slate-900 p-1">
          {[['split', 'Split-Modus'], ['admin', 'Nur Admin']].map(([k, l]) => (
            <button key={k} onClick={() => setMode(k)} className={`rounded-md px-3 py-1.5 text-sm font-semibold uppercase ${mode === k ? 'bg-slate-700 text-white' : 'text-slate-400'}`}>{l}</button>
          ))}
        </div>
        <span className="font-display text-2xl font-bold tabular-nums">{pad(d.getHours())}:{pad(d.getMinutes())} Uhr</span>
      </div>
    </header>
  );

  if (mode === 'split') {
    const tabs = [['entry', '☰ Resultate'], ['new', '＋ Neuer Spieler'], ['players', '📁 Spieler'], ['tv', '📺 TV & Medien']];
    return (
      <div className="flex h-dvh flex-col bg-slate-950">
        {header}
        <div className="flex min-h-0 flex-1 gap-3 p-3">
          <div className="flex min-w-0 flex-[1.75] flex-col overflow-hidden rounded-2xl border-2 border-amber-500/60 bg-slate-900">
            <div className="flex items-center justify-center gap-2 border-b border-amber-500/40 bg-amber-500/10 py-1.5 font-display text-base font-bold uppercase text-amber-300">
              🖥 Live auf TV (externe Anzeige) • HDMI/AirPlay sendet dieses Bild
            </div>
            <TvScreen state={state} now={now} muted className="min-h-0 flex-1" />
          </div>
          <div className="flex w-[430px] shrink-0 flex-col overflow-hidden rounded-2xl border border-slate-700 bg-slate-900 xl:w-[480px]">
            {tab === 'new' ? (
              <NewPlayerPanel state={state} onDone={onNewDone} onCancel={() => setTab('entry')} />
            ) : (
              <>
                <div className="grid grid-cols-4 gap-1 border-b border-slate-700 p-2">
                  {tabs.map(([k, l]) => (
                    <button key={k} onClick={() => setTab(k)} className={`rounded-lg px-1 py-2 text-xs font-bold uppercase ${tab === k ? 'border border-amber-500 bg-amber-500/15 text-amber-300' : k === 'new' ? 'border border-blue-500/60 bg-blue-500/10 text-blue-300' : 'border border-slate-700 text-slate-300'}`}>{l}</button>
                  ))}
                </div>
                <div className="flex-1 overflow-y-auto p-3">
                  {tab === 'entry' && (
                    <div className="space-y-3">
                      <CompactPicker state={state} selectedId={selectedId} onSelect={setSelectedId} onNew={() => setTab('new')} />
                      <ScoreEntry state={state} player={player} compact />
                      <div className="border-t border-slate-700 pt-3">
                        <div className="mb-2 font-display text-lg font-bold uppercase text-slate-300">TV-Schnellwahl</div>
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
    <div className="min-h-dvh bg-slate-950">
      {header}
      <div className="mx-auto grid max-w-[1800px] gap-4 p-4 lg:grid-cols-[minmax(300px,1fr)_minmax(420px,1.3fr)_minmax(300px,1fr)]">
        <section className="space-y-4 rounded-2xl border border-slate-700 bg-slate-900/70 p-4">
          <h2 className="font-display text-lg font-bold uppercase">Spieler-Auswahl & Schnellsuche</h2>
          <PlayerSearch players={data.players} categories={config.categories} selectedId={selectedId} onSelect={setSelectedId} onNew={() => setNewOpen(true)} />
          <PlayerCard state={state} player={player} />
        </section>
        <section className="space-y-3 rounded-2xl border border-slate-700 bg-slate-900/70 p-4">
          <h2 className="font-display text-lg font-bold uppercase">Aktuelle Serie eintragen <span className="text-slate-400">(kein Brett doppelt!)</span></h2>
          <ScoreEntry state={state} player={player} />
        </section>
        <section className="space-y-3 rounded-2xl border border-slate-700 bg-slate-900/70 p-4">
          <h2 className="font-display text-lg font-bold uppercase">TV-Steuerung & Werbung</h2>
          <div className="aspect-video overflow-hidden rounded-xl border border-amber-500/50"><TvScreen state={state} now={now} muted className="h-full w-full" /></div>
          <TvControl state={state} />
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
