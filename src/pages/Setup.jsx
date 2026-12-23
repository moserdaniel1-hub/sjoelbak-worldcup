import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useStore, useMeta, mutate, dataOf, getBackupInfo, listBackups, createBackup, restoreBackup, replaceState,
  createTenant, switchTenant, deleteTenant, renameTenant, startTestMode, endTestMode, publishNow, getSyncStatus } from '../lib/store';
import { storeMediaFile, deleteMediaFile, useMediaUrl } from '../lib/media';
import { exportJson, parseJsonBackup, exportResultsPdf, publicSnapshot } from '../lib/exporters';
import { generateDemo } from '../lib/demo';
import { BLOCK_TYPES, CATEGORY_COLORS, catColor } from '../lib/defaults';
import { activePlaylist, blockDuration, slotMediaIds, activeIntroSlot, showSlot, showExtra } from '../lib/show';
import { IntroSwitch } from '../components/admin/IntroSwitch';
import { DeviceSyncCard } from '../components/admin/DeviceSyncCard';
import { liveUrl, qrIsLocalOnly } from '../lib/links';
import { uid, fmtTime, fmtDate, copyText } from '../lib/utils';
import { Btn, Card, Field, Modal, NavTabs, PageHeader, Toggle, toast, Stage, useNow } from '../components/ui';
import { BlockScreen } from '../components/tv/Screens';
import { BackgroundMusic, musicActive } from '../components/tv/BackgroundMusic';
import { LiveQr, useBgUrl } from '../components/tv/Brand';

const TABS = [
  { id: 'branding', label: 'Branding & Termine' },
  { id: 'rules', label: 'Regeln & Kategorien' },
  { id: 'media', label: 'Videos & Werbung' },
  { id: 'show', label: 'Show-Ablauf & Intervall' },
  { id: 'backup', label: 'Backup, PDF & Sync' },
  { id: 'tenants', label: 'Turniere & Testlauf' },
];

const cfg = (fn) => mutate((d) => fn(d.config));

export default function Setup() {
  const state = useStore();
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') || 'branding';
  const bk = getBackupInfo();
  return (
    <div className="min-h-dvh bg-slate-950 pb-20">
      <PageHeader title="Setup: Event-Einstellungen & Medien" subtitle={state.config.title} icon="⚙️"
        right={<span className="rounded-lg border border-emerald-500/50 bg-emerald-500/10 px-3 py-1.5 text-sm text-emerald-300">● System bereit {state.testMode && '• TESTLAUF'} • {state.config.sync.mode === 'live' ? 'Online-Sync' : 'Offline'}</span>} />
      <div className="mx-auto max-w-[1600px] px-4 sm:px-6">
        <NavTabs tabs={TABS} value={tab} onChange={(t) => setParams({ tab: t })} />
        <div className="py-6">
          {tab === 'branding' && <Branding state={state} />}
          {tab === 'rules' && <Rules state={state} />}
          {tab === 'media' && <MediaTab state={state} />}
          {tab === 'show' && <ShowTab state={state} />}
          {tab === 'backup' && <BackupTab state={state} />}
          {tab === 'tenants' && <TenantsTab state={state} />}
        </div>
      </div>
      <footer className="fixed inset-x-0 bottom-0 z-20 border-t-2 border-amber-500/60 bg-slate-950/95 py-3 pl-36 pr-6 text-sm text-slate-400 backdrop-blur">
        ✓ Änderungen werden automatisch gespeichert und sofort auf Admin & TV übernommen
        {bk.lastSavedAt ? ` • Gespeichert ${fmtTime(bk.lastSavedAt)}` : ''} • Backup in {bk.idbOk ? 'IndexedDB' : 'localStorage'} aktiv{bk.lastBackupAt ? ` (letztes ${fmtTime(bk.lastBackupAt)})` : ''}
      </footer>
    </div>
  );
}

// ---------------------------------------------------------------- Branding
/** Hintergrund für TV & Handy: Stadion-Motiv, eigenes Bild oder schlichter Verlauf + Abdunklung */
function BackgroundSetting({ c }) {
  const url = useBgUrl(c);
  return (
    <div className="space-y-3 rounded-xl border-2 border-dashed border-slate-600 bg-slate-900/50 p-3">
      <div className="flex items-center gap-4">
        <div className="relative h-20 w-36 shrink-0 overflow-hidden rounded-lg bg-[#071029]">
          {url && <img src={url} className="h-full w-full object-cover object-top" />}
          <div className="absolute inset-0" style={{ background: `rgba(4,10,26,${(c.bgDim ?? 45) / 100})` }} />
        </div>
        <div className="flex-1">
          <div className="font-semibold">Hintergrund TV & Handy</div>
          <div className="text-sm text-slate-400">{c.bgMode === 'css' ? 'Schlichter Verlauf (ohne Bild)' : c.bgImageId ? '✓ Eigenes Bild' : 'Stadion-/Sjoelbak-Motiv (Standard)'}</div>
        </div>
        <select className="input !w-auto" value={c.bgMode || 'image'} onChange={(e) => cfg((x) => { x.bgMode = e.target.value; })}>
          <option value="image">Bild</option><option value="css">Ohne Bild</option>
        </select>
      </div>
      {c.bgMode !== 'css' && <ImageUpload label="Eigenes Hintergrundbild (optional, Querformat)" mediaId={c.bgImageId} hint="Leer = Stadion-Motiv" onChange={(id) => cfg((x) => { x.bgImageId = id; })} />}
      <ImageUpload label="Foto hinter dem Countdown (Querformat)" mediaId={c.countdownBgId} hint="Leer = mitgeliefertes Sjoelbak-Wurf-Foto" onChange={(id) => cfg((x) => { x.countdownBgId = id; })} />
      <label className="flex items-center gap-3 text-sm text-slate-300">Abdunklung
        <input type="range" min="0" max="85" step="5" value={c.bgDim ?? 45} onChange={(e) => cfg((x) => { x.bgDim = Number(e.target.value); })} className="flex-1 accent-amber-500" />
        <span className="w-10 text-right font-mono">{c.bgDim ?? 45}%</span>
      </label>
    </div>
  );
}

function ImageUpload({ label, mediaId, onChange, hint }) {
  const url = useMediaUrl(mediaId);
  const ref = useRef();
  const upload = async (file) => {
    if (!file) return;
    const m = await storeMediaFile(file);
    cfg((c) => { c.media.push(m); });
    onChange(m.id);
    toast('Bild hochgeladen');
  };
  return (
    <div className="flex items-center gap-4 rounded-xl border-2 border-dashed border-slate-600 bg-slate-900/50 p-3">
      <div className="flex h-20 w-20 items-center justify-center overflow-hidden rounded-lg bg-slate-800">{url ? <img src={url} className="max-h-full max-w-full object-contain" /> : <span className="text-xs text-slate-500">Fallback</span>}</div>
      <div className="flex-1">
        <div className="font-semibold">{label}</div>
        <div className="text-sm text-slate-400">{url ? '✓ Datei hochgeladen • wird auf TV & PDF angezeigt' : hint}</div>
      </div>
      <input ref={ref} type="file" accept="image/*" hidden onChange={(e) => upload(e.target.files[0])} />
      <Btn size="sm" variant="goldOutline" onClick={() => ref.current.click()}>{url ? 'Ersetzen' : 'Hochladen'}</Btn>
      {url && <Btn size="sm" variant="redOutline" onClick={() => onChange(null)}>Entfernen</Btn>}
    </div>
  );
}

function Branding({ state }) {
  const c = state.config;
  const inp = (k, props = {}) => <input className="input" value={c[k] ?? ''} onChange={(e) => cfg((x) => { x[k] = e.target.value; })} {...props} />;
  return (
    <div className="grid gap-6 xl:grid-cols-2">
      <Card title="Turnier-Details & Branding" accent>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Turniertitel" className="sm:col-span-2">{inp('title')}</Field>
          <Field label="Saison / Jahr">{inp('season')}</Field>
          <Field label="Webseite">{inp('website', { placeholder: 'kaeptnholger.ch' })}</Field>
          <Field label="Gastgeber / Lokal">{inp('venueName')}</Field>
          <Field label="Art (z. B. Café - Bar)">{inp('venueType')}</Field>
          <Field label="Adresse" className="sm:col-span-2">{inp('address')}</Field>
          <Field label="Ort (Kurzform für TV)" className="sm:col-span-2">{inp('locationShort')}</Field>
          <div className="space-y-3 sm:col-span-2">
            <ImageUpload label="Turnier-Logo / Wappen (PNG/JPG/SVG)" mediaId={c.logoId} hint="Optional – sonst generiertes Wappen" onChange={(id) => cfg((x) => { x.logoId = id; })} />
            <ImageUpload label="Logo Gastgeber (z. B. Käpt'n Holger)" mediaId={c.venueLogoId} hint="Optional – sonst Text-Logo" onChange={(id) => cfg((x) => { x.venueLogoId = id; })} />
            <BackgroundSetting c={c} />
          </div>
          <Field label="Zusätzliche Ticker-Meldungen (eine pro Zeile)" className="sm:col-span-2">
            <textarea className="input min-h-24" value={c.tickerExtra} onChange={(e) => cfg((x) => { x.tickerExtra = e.target.value; })} placeholder={'Happy Hour bis 17 Uhr\nDanke an Sponsor XY'} />
          </Field>
        </div>
      </Card>
      <Card title={`Event-Termine (${c.events.length} Events)`} accent right={<Btn size="sm" variant="goldOutline" onClick={() => cfg((x) => { x.events.push({ id: uid(), name: `Event ${x.events.length + 1}`, date: '', start: '14:00', end: '18:00' }); })}>＋ Event</Btn>}>
        <div className="space-y-3">
          {c.events.map((e, i) => (
            <div key={e.id} className={`grid grid-cols-[1fr_1.3fr_.8fr_.8fr_auto] items-end gap-2 rounded-xl border p-3 ${e.id === c.activeEventId ? 'border-emerald-500/70 bg-emerald-500/5' : 'border-slate-700'}`}>
              <Field label="Name"><input className="input" value={e.name} onChange={(ev) => cfg((x) => { x.events[i].name = ev.target.value; })} /></Field>
              <Field label="Datum"><input className="input" type="date" value={e.date} onChange={(ev) => cfg((x) => { x.events[i].date = ev.target.value; })} /></Field>
              <Field label="Von"><input className="input" type="time" value={e.start} onChange={(ev) => cfg((x) => { x.events[i].start = ev.target.value; })} /></Field>
              <Field label="Bis"><input className="input" type="time" value={e.end} onChange={(ev) => cfg((x) => { x.events[i].end = ev.target.value; })} /></Field>
              <div className="flex gap-1 pb-1">
                {e.id === c.activeEventId
                  ? <span className="rounded-md bg-emerald-600 px-2 py-2 text-xs font-bold uppercase">Aktiv</span>
                  : <Btn size="sm" variant="green" onClick={() => mutate((d) => { d.config.activeEventId = e.id; d.tv = { ...d.tv, override: null, anchor: Date.now(), warmupManual: false, liveReleased: false }; })}>Aktivieren</Btn>}
                <Btn size="sm" variant="redOutline" disabled={c.events.length <= 1 || e.id === c.activeEventId}
                  onClick={() => { const n = dataOf(state).series.filter((s) => s.eventId === e.id).length; if (confirm(`${e.name} entfernen?${n ? ` ${n} Serien bleiben gespeichert, zählen aber nicht mehr.` : ''}`)) cfg((x) => { x.events.splice(i, 1); }); }}>🗑</Btn>
              </div>
            </div>
          ))}
          <p className="text-sm text-slate-400">Event-Trennung: Serien, Kasse & Tagesrekorde werden strikt pro Event gespeichert. Spieler-Stammdaten werden in alle Events übernommen. Beim Event-Wechsel startet das TV wieder im Warm-up.</p>
        </div>
      </Card>
    </div>
  );
}

// ---------------------------------------------------------------- Regeln
function Rules({ state }) {
  const c = state.config;
  const players = dataOf(state).players;
  const num = (k) => <input className="input" type="number" value={c[k]} onChange={(e) => cfg((x) => { x[k] = Number(e.target.value); })} />;
  const [pts, setPts] = useState(c.points.join(', '));
  useEffect(() => setPts(c.points.join(', ')), [c.points]);
  return (
    <div className="grid gap-6 xl:grid-cols-2">
      <Card title="Kategorien" accent right={<Btn size="sm" variant="goldOutline" onClick={() => cfg((x) => { x.categories.push({ id: uid(), name: 'Neue Kategorie', color: 'green' }); })}>＋ Kategorie</Btn>}>
        <div className="space-y-2">
          {c.categories.map((cat, i) => {
            const used = players.filter((p) => p.category === cat.id).length;
            return (
              <div key={cat.id} className="flex items-center gap-2">
                <span className={`h-8 w-3 rounded ${catColor(cat).dot}`} />
                <input className="input" value={cat.name} onChange={(e) => cfg((x) => { x.categories[i].name = e.target.value; })} />
                <select className="input !w-36" value={cat.color} onChange={(e) => cfg((x) => { x.categories[i].color = e.target.value; })}>
                  {Object.keys(CATEGORY_COLORS).map((k) => <option key={k} value={k}>{{ gold: 'Gold', red: 'Rot', cyan: 'Cyan', green: 'Grün', violet: 'Violett' }[k]}</option>)}
                </select>
                <Btn size="sm" variant="ghost" disabled={i === 0} onClick={() => cfg((x) => { const [m] = x.categories.splice(i, 1); x.categories.splice(i - 1, 0, m); })}>↑</Btn>
                <Btn size="sm" variant="redOutline" disabled={used > 0 || c.categories.length <= 1} title={used ? `${used} Spieler zugeordnet` : ''} onClick={() => cfg((x) => { x.categories.splice(i, 1); })}>🗑</Btn>
              </div>
            );
          })}
          <p className="pt-2 text-sm text-slate-400">Die Reihenfolge bestimmt die Spalten auf dem TV. Kategorien mit Spielern können nicht gelöscht werden.</p>
        </div>
      </Card>
      <Card title="Startgeld & Bretter" accent>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Startgeld pro Serie">{num('entryFee')}</Field>
          <Field label="Währung"><input className="input" value={c.currency} onChange={(e) => cfg((x) => { x.currency = e.target.value; })} /></Field>
          <Field label="Max. Punkte pro Brett">{num('maxPerBoard')}</Field>
          <Field label="Anzahl Ränge auf TV (Top N)">{num('topN')}</Field>
        </div>
      </Card>
      <Card title="Worldcup-Wertung – Variante A" accent className="xl:col-span-2">
        <div className="grid gap-4 md:grid-cols-4">
          <Field label="Punkte Rang 1, 2, 3 … (Komma-getrennt)" className="md:col-span-2">
            <input className="input" value={pts} onChange={(e) => setPts(e.target.value)}
              onBlur={() => { const arr = pts.split(/[,; ]+/).map(Number).filter((n) => !isNaN(n) && n >= 0); if (arr.length) cfg((x) => { x.points = arr; }); }} />
          </Field>
          <Field label={`Punkte ab Rang ${c.points.length + 1}`}>{num('pointsRest')}</Field>
          <Field label="Bonus Tages-Einzelbrett-Highscore">{num('bonusHighscore')}</Field>
          <Field label={`Streichresultate (von ${c.events.length} Events)`}>{num('dropResults')}</Field>
        </div>
        <div className="mt-4">
          <Toggle checked={c.worldcupSecret !== false} onChange={(v) => cfg((x) => { x.worldcupSecret = v; })}
            label="Worldcup-Stand am Finaltag geheim halten (Spannung)"
            hint="Nach Event 1, 2, 3 … ist der Zwischenstand auf TV und Gäste-Handys sichtbar (laufend zusammengezählt, ohne Streichresultat). Sobald der letzte Event aktiv ist, bleibt er geheim – nach dem Finale erscheint die Schlussrangliste mit Streichresultat. Du selbst siehst ihn jederzeit unter „Backup, PDF & Sync“ → „🔒 Interner Worldcup-Zwischenstand“." />
        </div>
        <p className="mt-4 text-sm text-slate-400">
          Pro Event zählt die beste Serie jedes Spielers (beliebig oft nachkaufen erlaubt). Tie-Breaker: 1) höchstes Einzelbrett, 2) früheres Brett (Höchstwert auf B1 vor B2 vor B3), 3) zweithöchstes Einzelbrett, 4) früher gespielt.
          Der Bonus geht pro Kategorie an den Spieler mit dem höchsten Einzelbrett des Tages (bei Gleichstand: wer ihn zuerst erzielt hat).
        </p>
      </Card>
    </div>
  );
}

// ---------------------------------------------------------------- Medien
function MediaThumb({ media }) {
  const url = useMediaUrl(media.id);
  const [open, setOpen] = useState(false);
  if (!url) return <div className="h-full w-full bg-slate-800" />;
  return (
    <>
      <button type="button" className="block h-full w-full" onClick={() => setOpen(true)} title="Ansehen (mit Ton)">
        {media.kind === 'video' ? <video src={`${url}#t=0.5`} muted playsInline className="pointer-events-none h-full w-full object-cover" preload="metadata" /> : <img src={url} className="h-full w-full object-cover" />}
      </button>
      <Modal open={open} onClose={() => setOpen(false)} title={media.name} wide>
        {open && (media.kind === 'video'
          ? <video src={url} controls autoPlay playsInline className="max-h-[70vh] w-full rounded-lg bg-black" />
          : <img src={url} className="mx-auto max-h-[70vh] rounded-lg bg-white object-contain" />)}
        <div className="mt-3 flex justify-end"><Btn variant="dark" onClick={() => setOpen(false)}>Schliessen</Btn></div>
      </Modal>
    </>
  );
}

function SlotEditor({ state, title, slotKey, multiple, hint, keyNr, extraIdx }) {
  const c = state.config;
  const ids = extraIdx != null ? c.extraKeys[extraIdx].mediaIds : c.slots[slotKey];
  const items = ids.map((id) => c.media.find((m) => m.id === id)).filter(Boolean);
  const ref = useRef();
  const [busy, setBusy] = useState(0);
  const setIds = (fn) => cfg((x) => { if (extraIdx != null) x.extraKeys[extraIdx].mediaIds = fn(x.extraKeys[extraIdx].mediaIds); else x.slots[slotKey] = fn(x.slots[slotKey]); });
  const upload = async (files) => {
    const list = [...files];
    setBusy(list.length);
    const metas = [];
    for (const f of list) { metas.push(await storeMediaFile(f)); setBusy((b) => b - 1); }
    cfg((x) => { x.media.push(...metas); });
    setIds((cur) => (multiple ? [...cur, ...metas.map((m) => m.id)] : [metas[0].id]));
    toast(`${metas.length} Datei(en) gespeichert – bereit für TV`);
  };
  const remove = async (id) => {
    setIds((cur) => cur.filter((x) => x !== id));
    const stillUsed = Object.values(c.slots).some((a) => a.includes(id) && a !== ids) || c.extraKeys.some((k) => k.mediaIds.includes(id) && k.mediaIds !== ids);
    if (!stillUsed) { cfg((x) => { x.media = x.media.filter((m) => m.id !== id); }); await deleteMediaFile(id); }
  };
  const [preview, setPreview] = useState(false);
  const block = { kind: extraIdx != null ? 'extra' : slotKey === 'intro' ? 'intro1' : slotKey, ref: extraIdx != null ? c.extraKeys[extraIdx].id : undefined, duration: c.show.playlist.find((b) => b.kind === slotKey)?.duration || c.show.playlist.find((b) => b.kind === 'intro' && slotKey === 'intro2')?.duration || 15 };
  return (
    <div className="rounded-2xl border border-slate-700 bg-slate-900/60 p-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex-1 font-display text-xl font-bold uppercase">{title}</div>
        {keyNr && <span className="rounded-md border border-amber-500/60 bg-amber-500/10 px-2 py-0.5 text-xs font-bold uppercase text-amber-300">Mapped to Taste {keyNr}</span>}
      </div>
      <div className="mt-1 text-sm text-slate-400">{hint}</div>
      <div className="mt-3 flex flex-wrap gap-3">
        {items.map((m) => (
          <div key={m.id} className="w-56 overflow-hidden rounded-xl border border-slate-700 bg-slate-950">
            <div className="relative aspect-video"><MediaThumb media={m} />{m.kind === 'video' && <span className="pointer-events-none absolute inset-0 flex items-center justify-center text-4xl text-white/80">▶</span>}</div>
            <div className="p-2 text-xs">
              <div className="truncate font-semibold text-slate-200" title={m.name}>{m.name}</div>
              <div className="text-slate-400">{m.kind === 'video' ? `Video${m.duration ? ` • ${m.duration} Sek.` : ''}` : 'Bild'} • {(m.size / 1048576).toFixed(1)} MB</div>
              <div className="mt-1 h-1.5 rounded bg-emerald-500" />
              <div className="mt-1 flex items-center justify-between"><span className="text-emerald-400">✓ Bereit für TV</span><button onClick={() => remove(m.id)} className="text-red-400">🗑</button></div>
            </div>
          </div>
        ))}
        {!items.length && <div className="flex h-28 w-56 items-center justify-center rounded-xl border border-dashed border-slate-600 text-center text-xs text-slate-500">Noch keine Datei –<br />Fallback-Screen wird gezeigt</div>}
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <input ref={ref} type="file" accept="video/*,image/*" multiple={multiple} hidden onChange={(e) => { upload(e.target.files); e.target.value = ''; }} />
        <Btn size="sm" variant="goldOutline" onClick={() => ref.current.click()} disabled={busy > 0}>{busy > 0 ? `Speichere … (${busy})` : items.length && !multiple ? '⟳ Ersetzen' : '⬆ Datei(en) hochladen'}</Btn>
        <Btn size="sm" variant="blueOutline" onClick={() => setPreview(true)}>👁 Vorschau</Btn>
        <Btn size="sm" variant="dark" onClick={() => { if (extraIdx != null) showExtra(c, c.extraKeys[extraIdx]); else showSlot(c, slotKey === 'intro' ? 'intro1' : slotKey); toast('Läuft jetzt auf dem TV'); }}>📺 Jetzt auf TV zeigen</Btn>
        <span className="text-xs text-slate-500">Effektive Dauer im Ablauf: {blockDuration(c, block)} Sek.</span>
      </div>
      <Modal open={preview} onClose={() => setPreview(false)} title={`Vorschau: ${title}`} wide>
        {preview && <BlockPreview config={c} block={block} />}
        <div className="mt-3 flex justify-end"><Btn variant="dark" onClick={() => setPreview(false)}>Schliessen</Btn></div>
      </Modal>
    </div>
  );
}

/** So sieht der Block auf dem TV aus (mit Ton) */
function BlockPreview({ config, block }) {
  const [startedAt] = useState(() => Date.now());
  const now = useNow(500);
  return (
    <Stage className="aspect-video w-full rounded-lg bg-black">
      <BlockScreen config={config} block={block} startedAt={startedAt} duration={blockDuration(config, block)} now={now} muted={false} />
      <BackgroundMusic config={config} active={musicActive(config, { screen: 'block', block })} muted={false} />
    </Stage>
  );
}

/** Ruhige Hintergrundmusik für Werbung, Sponsoren-Wand, Countdown & Pause */
function MusicCard({ state }) {
  const c = state.config;
  const m = c.music || {};
  const ref = useRef();
  const [busy, setBusy] = useState(false);
  const setMusic = (fn) => cfg((x) => { x.music = { ...(x.music || {}) }; fn(x.music); });
  const tracks = (m.mediaIds || []).map((id) => c.media.find((x) => x.id === id)).filter(Boolean);
  const upload = async (files) => {
    setBusy(true);
    const metas = [];
    for (const f of [...files]) metas.push(await storeMediaFile(f));
    cfg((x) => { x.media.push(...metas); x.music = { ...(x.music || {}), mediaIds: [...(x.music?.mediaIds || []), ...metas.map((y) => y.id)] }; });
    setBusy(false);
    toast(`${metas.length} Musik-Datei(en) gespeichert`);
  };
  const remove = async (id) => {
    cfg((x) => { x.music.mediaIds = x.music.mediaIds.filter((y) => y !== id); x.media = x.media.filter((y) => y.id !== id); });
    await deleteMediaFile(id);
  };
  return (
    <Card title="🎵 Hintergrundmusik" accent>
      <div className="space-y-4">
        <p className="text-sm text-slate-400">Ruhige Musik, damit es nie still ist: läuft die ganze Zeit (Rangliste, Werbung, Sponsoren-Wand, Countdown, Pause). Nur wenn ein hochgeladenes Video mit eigenem Ton läuft (z. B. Intro 2), pausiert sie kurz und läuft danach an derselben Stelle weiter. Beim mitgelieferten Animations-Intro läuft sie weiter. Ohne eigene Musik spielt eine mitgelieferte, lizenzfreie Ambient-Melodie.</p>
        <Toggle checked={m.enabled !== false} onChange={(v) => setMusic((x) => { x.enabled = v; })} label="Hintergrundmusik einschalten" />
        <label className="block text-sm">
          <span className="text-slate-300">Lautstärke: {m.volume ?? 35} %</span>
          <input type="range" min="5" max="100" step="5" value={m.volume ?? 35} onChange={(e) => setMusic((x) => { x.volume = Number(e.target.value); })} className="mt-1 w-full accent-amber-500" />
        </label>
        <div className="rounded-xl border border-slate-700">
          <div className="border-b border-slate-700 px-3 py-2 text-xs font-semibold uppercase text-slate-400">Eigene Musik ({tracks.length}) – läuft der Reihe nach</div>
          {tracks.map((t) => (
            <div key={t.id} className="flex flex-wrap items-center gap-3 border-b border-slate-800 px-3 py-2 text-sm last:border-0">
              <span>🎵</span><span className="min-w-0 flex-1 truncate">{t.name}</span>
              <MusicPreview id={t.id} />
              <button onClick={() => remove(t.id)} className="text-red-400">🗑</button>
            </div>
          ))}
          {!tracks.length && (
            <div className="flex flex-wrap items-center gap-3 px-3 py-2 text-sm text-slate-400">
              <span className="flex-1">Mitgelieferte Ambient-Melodie (64 Sek., Endlosschleife)</span>
              <audio src={`${import.meta.env.BASE_URL}music/ambient.mp3`} controls preload="none" className="h-9 max-w-full" />
            </div>
          )}
        </div>
        <input ref={ref} type="file" accept="audio/*,.mp3,.m4a" multiple hidden onChange={(e) => { upload(e.target.files); e.target.value = ''; }} />
        <Btn size="sm" variant="goldOutline" disabled={busy} onClick={() => ref.current.click()}>{busy ? 'Speichere …' : '⬆ Eigene Musik hochladen (MP3)'}</Btn>
        <p className="text-xs text-slate-500">Tipp: Nur Musik verwenden, die ihr öffentlich abspielen dürft (z. B. lizenzfreie Musik). Auf dem iPad startet der Ton nach dem Öffnen der App mit dem ersten Antippen.</p>
      </div>
    </Card>
  );
}
function MusicPreview({ id }) {
  const url = useMediaUrl(id);
  return url ? <audio src={url} controls preload="none" className="h-9 max-w-full" /> : null;
}

function MediaTab({ state }) {
  const c = state.config;
  const total = c.media.reduce((a, m) => a + (m.size || 0), 0);
  return (
    <div className="space-y-6">
      <Card title="Medien-Mapping auf TV-Schnellwahl-Tasten" accent right={<span className="text-sm text-slate-400">{c.media.length} Dateien • {(total / 1048576).toFixed(1)} MB lokal gespeichert</span>}>
        <p className="mb-4 text-sm text-slate-400">Alles optional und jederzeit austauschbar. Fehlt eine Datei, zeigt das TV automatisch einen gebrandeten Platzhalter-Screen. Videos werden in der IndexedDB dieses Geräts gespeichert (offline verfügbar). Empfehlung: MP4 (H.264), 1080p, max. ~100 MB pro Clip.</p>
        <div className="grid gap-4 xl:grid-cols-2">
          <div className="space-y-3 xl:col-span-2">
            <IntroSwitch c={c} />
            <div className="grid gap-4 xl:grid-cols-2">
              <SlotEditor state={state} title="Intro-Video 1" slotKey="intro" keyNr={activeIntroSlot(c) === 'intro2' ? null : 1} hint="z. B. champions_intro.mp4 – eigener Champions-League-Style-Clip" />
              <SlotEditor state={state} title="Intro-Video 2" slotKey="intro2" keyNr={activeIntroSlot(c) === 'intro2' ? 1 : null} hint="Alternatives Intro – im Admin oder hier mit „Aktives Intro“ umschalten" />
            </div>
          </div>
          <SlotEditor state={state} title={`Werbung 1: ${c.venueName}`} slotKey="ad1" keyNr={2} hint="Spot oder Flyer des Gastgebers" />
          <SlotEditor state={state} title="Werbung 2: Sponsoren-Slideshow" slotKey="ad2" keyNr={3} multiple hint="Bilder/Clips laufen nacheinander im Vollbild. Diese Logos erscheinen auch auf der Logo-Wand, solange dort nichts hochgeladen ist." />
          <SlotEditor state={state} title="Sponsoren-Logo-Wand (alle Logos gleichzeitig)" slotKey="sponsors" keyNr={4} multiple hint="Ein Logo pro Sponsor (mehrere auf einmal auswählbar). Die Wand hat mindestens 8 Felder, Lücken werden abwechselnd aufgefüllt. Leer = Logos aus „Werbung 2“." />
        </div>
      </Card>
      <Card title="Weitere Videos / Werbung (Schnelltasten 5–7)" accent right={c.extraKeys.length < 3 && <Btn size="sm" variant="goldOutline" onClick={() => cfg((x) => { x.extraKeys.push({ id: uid(), label: `Clip ${x.extraKeys.length + 1}`, mediaIds: [], duration: 15 }); })}>＋ Weiteres Video / Werbung</Btn>}>
        <div className="grid gap-4 xl:grid-cols-2">
          {c.extraKeys.map((k, i) => (
            <div key={k.id} className="space-y-2">
              <div className="flex gap-2">
                <input className="input" value={k.label} onChange={(e) => cfg((x) => { x.extraKeys[i].label = e.target.value; })} />
                <input className="input !w-28" type="number" value={k.duration} title="Dauer (Sek.) bei Bildern" onChange={(e) => cfg((x) => { x.extraKeys[i].duration = Number(e.target.value); })} />
                <Btn size="sm" variant="redOutline" onClick={() => cfg((x) => { x.extraKeys.splice(i, 1); x.show.playlist = x.show.playlist.filter((b) => b.ref !== k.id); })}>🗑</Btn>
              </div>
              <SlotEditor state={state} title={k.label} extraIdx={i} keyNr={5 + i} multiple hint="Erscheint als eigene Taste im Admin & als Playlist-Block" />
            </div>
          ))}
          {!c.extraKeys.length && <p className="text-sm text-slate-500">Noch keine Zusatz-Tasten. Beliebige Medien lassen sich hier auf Schnelltasten 5–7 legen.</p>}
        </div>
      </Card>
      <MusicCard state={state} />
    </div>
  );
}

// ---------------------------------------------------------------- Show-Ablauf
const PROMPTS = [
  { title: 'Intro (Champions-Style, 15–20 Sek.)', text: `Cinematic sports tournament intro, 16:9, 1080p, 18 seconds. Night stadium atmosphere with sweeping spotlights and golden particles, a rotating ring of golden stars, dramatic orchestral choir music. Camera flies through light beams towards a glowing crest showing Swiss alpine mountains and a wooden Dutch shuffleboard (sjoelbak). Bold condensed title text appears: "EMMENTALER SJOELBAK WORLDCUP 2027", subtitle "Käpt'n Holger • Langnau im Emmental". Colors: deep navy blue, gold, Swiss red accents. Ends on the crest with a flash. No real brand logos.` },
  { title: 'Werbespot Gastgeber (15 Sek.)', text: `15-second warm promotional clip for a cosy Swiss café-bar "Käpt'n Holger" in Langnau im Emmental (Dorfstrasse 29). Wooden interior, friendly bar, beer and coffee being served, people laughing around a wooden sjoelbak (Dutch shuffleboard) table. Text overlays in German: "Hunger? Durst?", "Käpt'n Holger – Café & Bar", "Dorfstrasse 29, 3550 Langnau". 16:9, 1080p, upbeat acoustic music.` },
  { title: 'Info-Slide / Pausen-Loop (10 Sek.)', text: `Loopable 10-second motion background, 16:9, deep navy to gold gradient, subtle animated light rays and floating golden dust, small Swiss cross pattern, space in the center for text overlay. No text, no logos, seamless loop.` },
  { title: 'Sprecher-Text (Stadionsprecher, Deutsch)', text: `Meine Damen und Herren, willkommen beim Emmentaler Sjoelbak Worldcup 2027 im Käpt'n Holger in Langnau! Drei Bretter, ein Ziel: die perfekte Serie. Jede Serie kostet nur einen Franken – und die Live-Rangliste gibt's per QR-Code direkt aufs Handy. Viel Glück und guet Schuss!` },
];

function ShowTab({ state }) {
  const c = state.config; const s = c.show;
  const [promptOpen, setPromptOpen] = useState(false);
  const [newKind, setNewKind] = useState('intro');
  const drag = useRef(null);
  const setShow = (fn) => mutate((d) => { fn(d.config.show); });
  const move = (from, to) => setShow((x) => { if (to < 0 || to >= x.playlist.length) return; const [m] = x.playlist.splice(from, 1); x.playlist.splice(to, 0, m); });
  const total = activePlaylist(c).reduce((a, b) => a + blockDuration(c, b), 0);
  const blockLabel = (b) => (b.kind === 'extra' ? `★ ${c.extraKeys.find((k) => k.id === b.ref)?.label || 'Zusatz'}` : `${BLOCK_TYPES[b.kind]?.icon} ${BLOCK_TYPES[b.kind]?.label}`);
  return (
    <div className="grid gap-6 xl:grid-cols-[1fr_1.3fr]">
      <div className="space-y-6">
        <Card title="Warm-up / Leere Rangliste" accent>
          <div className="space-y-4">
            <IntroSwitch c={c} />
            <Toggle checked={s.warmupWhenEmpty} onChange={(v) => setShow((x) => { x.warmupWhenEmpty = v; })} label="Intro-Loop, solange 0 Resultate vorliegen" hint="Auf /tv läuft automatisch die Playlist in Schleife mit Hinweis „Gleich starten die ersten Resultate“." />
            <Toggle checked={s.autoSwitchOnFirstResult} onChange={(v) => setShow((x) => { x.autoSwitchOnFirstResult = v; })} label="Automatisch auf Live-Rangliste wechseln beim 1. gespeicherten Resultat" hint="Aus: Loop läuft weiter, bis im Admin „Live-Rangliste“ gedrückt wird." />
            <Toggle checked={state.tv.warmupManual} onChange={(v) => mutate((d) => { d.tv.warmupManual = v; d.tv.override = null; d.tv.anchor = Date.now(); })} label="Warm-up jetzt manuell erzwingen" />
          </div>
        </Card>
        <Card title="Intervall-Timer" accent>
          <div className="space-y-4">
            <Toggle checked={s.autoEnabled} onChange={(v) => mutate((d) => { d.config.show.autoEnabled = v; d.tv.anchor = Date.now(); })} label="Show-Automatik aktiv" hint="Blendet während des Turniers regelmässig Blöcke aus dem Ablauf ein." />
            <div className="grid grid-cols-2 gap-3">
              <Field label="Intervall (Minuten)"><input className="input" type="number" min="1" value={s.intervalMin} onChange={(e) => mutate((d) => { d.config.show.intervalMin = Math.max(1, Number(e.target.value)); d.tv.anchor = Date.now(); })} /></Field>
              <Field label="Pro Intervall zeigen">
                <select className="input" value={s.intervalMode} onChange={(e) => setShow((x) => { x.intervalMode = e.target.value; })}>
                  <option value="single">nächsten Block (rotierend)</option>
                  <option value="all">ganzen Ablauf</option>
                </select>
              </Field>
            </div>
            <p className="text-sm text-slate-400">Manueller Override: Jede Kurzwahltaste im Admin unterbricht den Timer sauber. Nach Ablauf kehrt das TV zur Rangliste zurück und das Intervall beginnt neu.</p>
          </div>
        </Card>
        <Card title="Texte" accent>
          <Field label="Pausen-Text"><input className="input" value={s.pauseText} onChange={(e) => setShow((x) => { x.pauseText = e.target.value; })} /></Field>
          <div className="mt-3"><Btn variant="violet" onClick={() => setPromptOpen(true)}>✨ Prompt-Helfer für externe Video-Tools</Btn></div>
        </Card>
      </div>
      <Card title="Ablaufliste (Playlist)" accent right={<span className="text-sm text-slate-400">Loop-Dauer: {total} Sek.</span>}>
        <div className="space-y-2">
          {s.playlist.map((b, i) => (
            <div key={b.id} draggable onDragStart={() => (drag.current = i)} onDragOver={(e) => e.preventDefault()} onDrop={() => { move(drag.current, i); drag.current = null; }}
              className={`flex items-center gap-2 rounded-xl border p-2 ${b.enabled === false ? 'border-slate-800 opacity-50' : 'border-slate-700 bg-slate-900/70'}`}>
              <span className="cursor-grab px-2 text-xl text-slate-500" title="Ziehen zum Sortieren">⋮⋮</span>
              <span className="w-6 text-center text-sm text-slate-500">{i + 1}</span>
              <span className="flex-1 font-semibold">{blockLabel(b)}</span>
              {b.kind === 'info' || !(slotMediaIds(c, b).length === 1 && c.media.find((m) => m.id === slotMediaIds(c, b)[0])?.kind === 'video')
                ? <input className="input !w-20 !py-1.5" type="number" min="3" value={b.duration} onChange={(e) => setShow((x) => { x.playlist[i].duration = Math.max(3, Number(e.target.value)); })} />
                : <span className="w-20 text-center text-xs text-slate-400">Video-<br />länge</span>}
              <span className="text-xs text-slate-500">Sek.</span>
              <Btn size="sm" variant="dark" onClick={() => move(i, i - 1)} disabled={i === 0}>↑</Btn>
              <Btn size="sm" variant="dark" onClick={() => move(i, i + 1)} disabled={i === s.playlist.length - 1}>↓</Btn>
              <Toggle checked={b.enabled !== false} onChange={(v) => setShow((x) => { x.playlist[i].enabled = v; })} />
              <Btn size="sm" variant="redOutline" onClick={() => setShow((x) => { x.playlist.splice(i, 1); })}>🗑</Btn>
            </div>
          ))}
          {!s.playlist.length && <p className="text-slate-500">Leerer Ablauf – Warm-up zeigt das Standard-Intro.</p>}
        </div>
        <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-700 pt-4">
          <select className="input !w-auto flex-1" value={newKind} onChange={(e) => setNewKind(e.target.value)}>
            {Object.entries(BLOCK_TYPES).filter(([k]) => k !== 'extra').map(([k, v]) => <option key={k} value={k}>{v.icon} {v.label}</option>)}
            {c.extraKeys.map((k) => <option key={k.id} value={`extra:${k.id}`}>★ {k.label}</option>)}
          </select>
          <Btn variant="goldOutline" onClick={() => setShow((x) => {
            const [kind, ref] = newKind.split(':');
            x.playlist.push({ id: uid(), kind, ref, duration: BLOCK_TYPES[kind]?.duration || 15, enabled: true });
          })}>＋ Block hinzufügen</Btn>
        </div>
      </Card>
      <Modal open={promptOpen} onClose={() => setPromptOpen(false)} title="Prompt-Helfer (Textvorlagen)" wide>
        <p className="mb-4 text-sm text-slate-400">Fertige Vorlagen zum Kopieren in externe Video-/Bild-/Sprach-Tools. Die App generiert selbst keine Videos – fertige Clips einfach unter „Videos & Werbung“ hochladen.</p>
        <div className="space-y-4">
          {PROMPTS.map((p) => (
            <div key={p.title} className="rounded-xl border border-slate-700 bg-slate-950 p-3">
              <div className="mb-2 flex items-center justify-between"><b>{p.title}</b><Btn size="sm" variant="goldOutline" onClick={async () => { await copyText(p.text); toast('Kopiert'); }}>⧉ Kopieren</Btn></div>
              <p className="whitespace-pre-wrap text-sm text-slate-300">{p.text}</p>
            </div>
          ))}
        </div>
      </Modal>
    </div>
  );
}

// ---------------------------------------------------------------- Backup & Sync
function BackupTab({ state }) {
  const c = state.config;
  const [backups, setBackups] = useState([]);
  const [withMedia, setWithMedia] = useState(false);
  const [pdfEvent, setPdfEvent] = useState(c.activeEventId);
  const fileRef = useRef();
  const reload = () => listBackups().then(setBackups);
  useEffect(() => { reload(); }, []);
  const sync = c.sync; const ss = getSyncStatus();
  const setSync = (k) => (e) => cfg((x) => { x.sync[k] = e.target.value; });
  const doImport = async (file) => {
    if (!file) return;
    try {
      const st = await parseJsonBackup(file);
      if (!confirm('Backup importieren? Der aktuelle Stand wird vorher automatisch gesichert.')) return;
      await createBackup('Vor Import');
      replaceState(st); reload(); toast('Backup importiert');
    } catch (e) { toast(String(e.message || e), 'err'); }
  };
  return (
    <div className="grid gap-6 xl:grid-cols-2">
      <div className="xl:col-span-2"><DeviceSyncCard config={c} /></div>
      <Card title="Speichern & Backup" accent>
        <div className="space-y-4">
          <p className="text-sm text-slate-400">Jede Änderung wird sofort lokal gespeichert. Zusätzlich entsteht automatisch alle paar Minuten und bei Event-Ende ein Backup (die letzten 25 bleiben erhalten).</p>
          <div className="flex flex-wrap gap-2">
            <Btn variant="green" onClick={() => exportJson(state, withMedia)}>⬇ 1-Klick JSON-Export</Btn>
            <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={(e) => { doImport(e.target.files[0]); e.target.value = ''; }} />
            <Btn variant="blueOutline" onClick={() => fileRef.current.click()}>⬆ JSON importieren</Btn>
            <Btn variant="dark" onClick={async () => { await createBackup('Manuell'); reload(); toast('Backup erstellt'); }}>💾 Backup jetzt</Btn>
          </div>
          <Toggle checked={withMedia} onChange={setWithMedia} label="Export inkl. Medien (Logos/Videos)" hint="Datei wird entsprechend gross – ideal für Umzug auf ein anderes Gerät." />
          <div className="max-h-72 overflow-y-auto rounded-xl border border-slate-700">
            {backups.map((b) => (
              <div key={b.id} className="flex items-center gap-3 border-b border-slate-800 px-3 py-2 text-sm">
                <span className="w-36 text-slate-300">{fmtDate(new Date(b.ts).toISOString().slice(0, 10))} {fmtTime(b.ts)}</span>
                <span className="flex-1 text-slate-400">{b.label} • {b.state.real.series.length} Serien • {b.state.real.players.length} Spieler</span>
                <Btn size="sm" variant="dark" onClick={async () => { if (confirm('Diesen Stand wiederherstellen?')) { await restoreBackup(b.id); reload(); toast('Wiederhergestellt'); } }}>Wiederherstellen</Btn>
              </div>
            ))}
            {!backups.length && <div className="p-3 text-sm text-slate-500">Noch keine Backups.</div>}
          </div>
        </div>
      </Card>
      <Card title="PDF-Export (Rangliste & Worldcup)" accent>
        <div className="flex flex-wrap items-end gap-3">
          <Field label="Event" className="flex-1">
            <select className="input" value={pdfEvent} onChange={(e) => setPdfEvent(e.target.value)}>{c.events.map((e) => <option key={e.id} value={e.id}>{e.name} – {fmtDate(e.date)}</option>)}</select>
          </Field>
          <Btn variant="gold" onClick={() => exportResultsPdf(publicSnapshot(state), pdfEvent)}>📄 PDF erstellen</Btn>
          <Btn variant="dark" onClick={() => exportResultsPdf(publicSnapshot(state), pdfEvent, { internal: true })}>🔒 Interner Worldcup-Zwischenstand (nur für dich)</Btn>
        </div>
        <p className="mt-3 text-sm text-slate-400">Enthält Tagesranglisten aller Kategorien und die Rekorde (1 Brett / 3 Bretter). Dazu der Worldcup-Zwischenstand – ausser am Finaltag (geheim bis zur Enthüllung). Den Stand siehst du jederzeit über „🔒 Intern“. Gäste können das PDF über den QR-Code am Event-Ende auf /live selbst erzeugen.</p>
      </Card>
      <Card title="Live-Resultate per QR-Code: Offline vs. Online" accent className="xl:col-span-2">
        <div className="grid gap-6 lg:grid-cols-[1fr_auto]">
          <div className="space-y-4">
            <div className="flex gap-2">
              {[['offline', '⛁ Lokal / Offline'], ['lan', '📶 LAN-Server (WLAN)'], ['live', '☁ Live-Online-Sync']].map(([k, l]) => (
                <button key={k} onClick={() => cfg((x) => { x.sync.mode = k; })} className={`flex-1 rounded-xl border-2 px-4 py-3 font-display text-lg font-bold uppercase ${sync.mode === k ? 'border-amber-400 bg-amber-500/15 text-amber-300' : 'border-slate-700 text-slate-400'}`}>{l}</button>
              ))}
            </div>
            {sync.mode === 'offline' ? (
              <div className="rounded-xl border border-amber-500/50 bg-amber-500/10 p-4 text-sm text-amber-100">
                <b>Hinweis:</b> Im Modus „Lokal/Offline“ liegen alle Daten nur auf <b>diesem Gerät</b>. Der QR-Code funktioniert hier <b>nicht</b> für Handys der Gäste – sie würden eine leere Rangliste sehen. Für Gäste-Handys „LAN-Server“ (ohne Internet) oder „Live-Online-Sync“ wählen.
              </div>
            ) : sync.mode === 'lan' ? (
              <div className="space-y-3 rounded-xl border border-cyan-500/50 bg-cyan-500/10 p-4 text-sm text-cyan-50">
                <div><b>LAN-Betrieb ohne Internet:</b> Ein Laptop im Lokal startet <code>npm run lan</code>. Das iPad öffnet die angezeigte WLAN-Adresse (z. B. <code>http://192.168.1.20:8080</code>). Nach jeder Änderung schickt die App automatisch einen öffentlichen Snapshot an den Laptop; Gäste-Handys im selben WLAN lesen ihn über den QR-Code.</div>
                <div className="flex items-center gap-3">
                  <Btn size="sm" variant="cyan" onClick={async () => toast((await publishNow()) ? 'Snapshot an LAN-Server gesendet' : `Fehler: ${getSyncStatus().error} – läuft „npm run lan“ und ist die App über den Laptop geöffnet?`, getSyncStatus().error ? 'err' : 'ok')}>📶 Jetzt senden</Btn>
                  <span className="text-xs">{ss.error ? <span className="text-red-300">Fehler: {ss.error}</span> : ss.lastPublishAt ? `Zuletzt: ${fmtTime(ss.lastPublishAt)}` : 'Noch nicht gesendet'}</span>
                </div>
              </div>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                <SupabaseWizard />
                <Field label="Öffentliche App-URL (wo die App gehostet ist)" className="sm:col-span-2"><input className="input" value={sync.publicAppUrl} onChange={setSync('publicAppUrl')} placeholder="https://sjoelbak.example.ch/" /></Field>
                <Field label="Publish-URL (PUT/POST des JSON-Snapshots)" className="sm:col-span-2"><input className="input" value={sync.publishUrl} onChange={setSync('publishUrl')} placeholder="https://<projekt>.supabase.co/storage/v1/object/live/worldcup.json" /></Field>
                <Field label="Methode"><select className="input" value={sync.publishMethod} onChange={setSync('publishMethod')}><option>PUT</option><option>POST</option></select></Field>
                <Field label="Öffentliche Lese-URL (für Handys)"><input className="input" value={sync.readUrl} onChange={setSync('readUrl')} placeholder="https://…/object/public/live/worldcup.json" /></Field>
                <Field label='Zusätzliche Header als JSON (z. B. {"Authorization":"Bearer …","x-upsert":"true"})' className="sm:col-span-2"><input className="input font-mono" value={sync.publishHeaders} onChange={setSync('publishHeaders')} /></Field>
                <div className="flex items-center gap-3 sm:col-span-2">
                  <Btn variant="cyan" onClick={async () => toast((await publishNow()) ? 'Snapshot veröffentlicht' : `Fehler: ${getSyncStatus().error}`, getSyncStatus().error ? 'err' : 'ok')}>☁ Jetzt veröffentlichen</Btn>
                  <span className="text-sm text-slate-400">{ss.error ? <span className="text-red-400">Fehler: {ss.error}</span> : ss.lastPublishAt ? `Zuletzt: ${fmtTime(ss.lastPublishAt)}` : 'Noch nicht veröffentlicht'} • automatisch 3 Sek. nach jeder Änderung</span>
                </div>
                <p className="text-xs text-slate-500 sm:col-span-2">Veröffentlicht wird nur ein öffentlicher Snapshot (Namen gemäss Einwilligung + Resultate) – niemals Kontaktdaten. Der Turnierbetrieb funktioniert auch ohne Internet weiter.</p>
              </div>
            )}
          </div>
          <div className="flex flex-col items-center gap-2">
            <LiveQr config={c} size={180} />
            <span className={`text-xs ${c.sync.mode === 'offline' ? 'text-red-400' : qrIsLocalOnly(c) ? 'text-amber-400' : 'text-emerald-400'}`}>{c.sync.mode === 'offline' ? '✗ nur dieses Gerät' : qrIsLocalOnly(c) ? '⚠ nur im lokalen WLAN' : '✓ öffentlich erreichbar'}</span>
            <a href={liveUrl(c)} target="_blank" rel="noreferrer" className="max-w-56 break-all text-center text-xs text-blue-300 underline">{liveUrl(c)}</a>
            <a href="#/qr" className="rounded-lg border-2 border-amber-500 bg-amber-500/20 px-3 py-2 text-sm font-bold text-amber-200">🖨 QR-Code drucken (Plakat / Flyer)</a>
          </div>
        </div>
      </Card>
    </div>
  );
}

/** Füllt alle Sync-Felder aus Projekt-URL + anon-Key (Supabase Storage, Bucket „live“) */
function SupabaseWizard() {
  const [url, setUrl] = useState('');
  const [key, setKey] = useState('');
  const apply = () => {
    const base = url.trim().replace(/\/+$/, '').replace(/\/rest\/v1$/, '');
    if (!/^https:\/\/.+\.supabase\.co$/.test(base)) return toast('Projekt-URL muss so aussehen: https://xxxx.supabase.co', 'err');
    const k0 = key.trim();
    if (k0.length < 20) return toast('Bitte den Publishable Key vollständig einfügen', 'err');
    if (k0.startsWith('sb_secret')) return toast('Das ist der geheime Schlüssel – bitte den Publishable Key (sb_publishable_…) nehmen', 'err');
    const k = key.trim();
    cfg((x) => {
      x.sync.publishUrl = `${base}/storage/v1/object/live/worldcup.json`;
      x.sync.publishMethod = 'POST';
      // Neue Schlüssel (sb_publishable_…) nur im apikey-Header, alte JWT-Schlüssel (eyJ…) zusätzlich als Bearer
      const auth = k.startsWith('sb_') ? {} : { Authorization: `Bearer ${k}` };
      x.sync.publishHeaders = JSON.stringify({ apikey: k, ...auth, 'x-upsert': 'true', 'cache-control': 'max-age=5' });
      x.sync.readUrl = `${base}/storage/v1/object/public/live/worldcup.json`;
      if (!x.sync.publicAppUrl && location.protocol === 'https:') x.sync.publicAppUrl = location.href.split('#')[0];
    });
    toast('Supabase eingerichtet – jetzt „Jetzt veröffentlichen“ antippen');
  };
  return (
    <div className="space-y-2 rounded-xl border-2 border-emerald-500/60 bg-emerald-500/10 p-4 sm:col-span-2">
      <div className="font-display text-lg font-bold uppercase text-emerald-300">Schnell-Einrichtung Supabase</div>
      <input className="input" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="Project URL, z. B. https://abcdefgh.supabase.co" autoCapitalize="off" autoCorrect="off" />
      <input className="input font-mono" value={key} onChange={(e) => setKey(e.target.value)} placeholder="Publishable key (sb_publishable_…)" autoCapitalize="off" autoCorrect="off" />
      <Btn variant="green" onClick={apply}>✓ Übernehmen (füllt alle Felder unten aus)</Btn>
    </div>
  );
}

// ---------------------------------------------------------------- Mandanten & Testlauf
function TenantsTab({ state }) {
  const meta = useMeta();
  const [name, setName] = useState('');
  const [copy, setCopy] = useState(true);
  const toggleTest = () => {
    if (state.testMode) { if (confirm('Testlauf beenden und alle Testdaten löschen?')) { endTestMode(); toast('Testdaten gelöscht'); } }
    else { startTestMode(generateDemo(state.config)); toast('Testlauf gestartet'); }
  };
  return (
    <div className="grid gap-6 xl:grid-cols-2">
      <Card title="Testlauf-Modus (Sandbox)" accent>
        <div className="space-y-4">
          <p className="text-sm text-slate-400">Aktiviert einen isolierten Test-Datensatz mit ~48 Schweizer Demo-Spielern (inkl. Namensgleichem) und realistischen Serien für den aktiven und alle vorherigen Events. Damit lassen sich Split-TV, Show-Timer, Undo, Duplikate, Worldcup-Wertung und Exporte gefahrlos testen. Echte Turnierdaten werden nicht berührt.</p>
          <div className={`rounded-xl border-2 p-4 ${state.testMode ? 'border-fuchsia-500 bg-fuchsia-500/10' : 'border-slate-700'}`}>
            <div className="mb-3 font-semibold">{state.testMode ? `🧪 Testlauf aktiv – ${state.test?.players.length} Spieler, ${state.test?.series.length} Serien` : 'Kein Testlauf aktiv'}</div>
            <div className="flex flex-wrap gap-2">
              <Btn variant={state.testMode ? 'redOutline' : 'violet'} onClick={toggleTest}>{state.testMode ? '■ Testlauf beenden & Testdaten löschen' : '🧪 Testlauf starten'}</Btn>
              {state.testMode && <Btn variant="dark" onClick={() => { startTestMode(generateDemo(state.config, Date.now() % 10000)); toast('Neue Testdaten erzeugt'); }}>⟳ Neue Testdaten</Btn>}
            </div>
          </div>
        </div>
      </Card>
      <Card title="Turniere / Mandanten" accent>
        <div className="space-y-3">
          {meta.tenants.map((t) => (
            <div key={t.id} className={`flex items-center gap-2 rounded-xl border p-2 ${t.id === meta.activeTenant ? 'border-emerald-500/70 bg-emerald-500/5' : 'border-slate-700'}`}>
              <input className="input" value={t.name} onChange={(e) => renameTenant(t.id, e.target.value)} />
              {t.id === meta.activeTenant ? <span className="rounded-md bg-emerald-600 px-3 py-2 text-xs font-bold uppercase">Aktiv</span>
                : <Btn size="sm" variant="green" onClick={() => switchTenant(t.id)}>Öffnen</Btn>}
              <Btn size="sm" variant="redOutline" disabled={t.id === meta.activeTenant} onClick={async () => { if (confirm(`Turnier „${t.name}“ inkl. aller Daten löschen?`)) { await deleteTenant(t.id); toast('Turnier gelöscht', 'warn'); } }}>🗑</Btn>
            </div>
          ))}
          <div className="space-y-2 border-t border-slate-700 pt-3">
            <Field label="Neues Turnier anlegen"><input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="z. B. Emmentaler Sjoelbak Worldcup 2028" /></Field>
            <Toggle checked={copy} onChange={setCopy} label="Branding, Regeln, Medien & Show-Ablauf übernehmen" hint="Spieler und Resultate starten leer." />
            <Btn variant="gold" disabled={!name.trim()} onClick={async () => { await createTenant(name.trim(), copy); setName(''); toast('Neues Turnier angelegt & geöffnet'); }}>＋ Turnier anlegen</Btn>
          </div>
        </div>
      </Card>
    </div>
  );
}
