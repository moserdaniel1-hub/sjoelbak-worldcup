import { useState, useSyncExternalStore } from 'react';
import {
  getDeviceSyncStatus, subscribeDeviceSync, getSyncCred, supabaseFromConfig, enableDeviceSync,
  joinDeviceSync, disableDeviceSync, syncNow, pairCode, checkMediaNow,
} from '../../lib/devicesync';
import { copyText, fmtTime } from '../../lib/utils';
import { Btn, Card, toast } from '../ui';

export const useDeviceSync = () => useSyncExternalStore(subscribeDeviceSync, getDeviceSyncStatus);

const POLICY_SQL = `create policy "sjoelbak sync lesen" on storage.objects for select to anon using (bucket_id = 'live');
create policy "sjoelbak sync schreiben" on storage.objects for insert to anon with check (bucket_id = 'live');
create policy "sjoelbak sync ändern" on storage.objects for update to anon using (bucket_id = 'live');`;

function ago(ts) {
  if (!ts) return 'noch nie';
  const s = Math.round((Date.now() - ts) / 1000);
  if (s < 60) return `vor ${s} Sek.`;
  return `um ${fmtTime(ts)}`;
}

/** Kleiner Status-Text für Kopfzeilen */
export function DeviceSyncBadge() {
  const st = useDeviceSync();
  if (!st.enabled) return null;
  const cls = st.error ? 'text-red-300' : 'text-emerald-300';
  return <span className={cls} title={st.error || ''}>⇄ {st.error ? 'Geräte-Sync: Fehler' : st.running ? 'Geräte-Sync …' : 'Geräte-Sync ✓'}</span>;
}

const MEDIA_LABEL = {
  ok: ['✓ synchronisiert', 'text-emerald-300'],
  up: ['⬆ wird hochgeladen …', 'text-cyan-300'],
  down: ['⬇ wird geladen …', 'text-cyan-300'],
  wait: ['… wartet auf das andere Gerät', 'text-amber-300'],
  missing: ['✗ fehlt auf dem Server – auf dem Gerät, das die Datei hat, „Medien prüfen“ antippen', 'text-red-300'],
  big: ['✗ zu gross (max. 50 MB) – auf jedem Gerät separat hochladen', 'text-red-300'],
  err: ['✗ Fehler', 'text-red-300'],
};

function MediaList({ config, media }) {
  const list = config.media || [];
  if (!list.length) return null;
  return (
    <div className="rounded-xl border border-slate-700">
      <div className="border-b border-slate-700 px-3 py-2 text-xs font-semibold uppercase text-slate-400">Bilder & Videos ({list.length})</div>
      <div className="max-h-56 overflow-y-auto">
        {list.map((m) => {
          const ms = media?.[m.id];
          const [txt, cls] = MEDIA_LABEL[ms?.st] || ['… wird geprüft', 'text-slate-400'];
          return (
            <div key={m.id} className="flex flex-wrap items-center gap-x-3 border-b border-slate-800 px-3 py-1.5 text-sm last:border-0">
              <span>{m.kind === 'video' ? '🎬' : m.kind === 'audio' ? '🎵' : '🖼'}</span>
              <span className="min-w-0 flex-1 truncate text-slate-200">{m.name}</span>
              <span className="text-xs text-slate-500">{m.size ? `${(m.size / 1048576).toFixed(1)} MB` : ''}</span>
              <span className={`text-xs ${cls}`} title={ms?.msg || ''}>{txt}{ms?.msg ? `: ${ms.msg}` : ''}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function DeviceSyncCard({ config }) {
  const st = useDeviceSync();
  const cred = getSyncCred();
  const fromCfg = supabaseFromConfig(config);
  const [base, setBase] = useState('');
  const [key, setKey] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [showCode, setShowCode] = useState(false);

  const enable = async () => {
    const b = (fromCfg?.base || base).trim().replace(/\/+$/, '');
    const k = (fromCfg?.key || key).trim();
    if (!/^https:\/\/.+\.supabase\.co$/.test(b)) return toast('Projekt-URL muss so aussehen: https://xxxx.supabase.co', 'err');
    if (k.length < 20 || k.startsWith('sb_secret')) return toast('Bitte den Publishable Key (sb_publishable_…) einfügen', 'err');
    setBusy(true);
    try { await enableDeviceSync({ base: b, key: k }); setShowCode(true); toast('Geräte-Sync eingeschaltet'); }
    catch (e) { toast(String(e.message || e), 'err'); }
    setBusy(false);
  };
  const join = async () => {
    if (!code.trim()) return toast('Bitte zuerst den Kopplungscode einfügen', 'err');
    if (!confirm('Mit dem anderen Gerät verbinden?\n\nDieses Gerät übernimmt den kompletten Stand des anderen Geräts (Einstellungen, Spieler, Resultate). Der bisherige Stand hier wird vorher automatisch als Backup gesichert.')) return;
    setBusy(true);
    try { await joinDeviceSync(code, true); setCode(''); toast('Verbunden – Stand übernommen'); }
    catch (e) { toast(String(e.message || e), 'err'); }
    setBusy(false);
  };
  const pc = cred ? pairCode(cred) : '';

  return (
    <Card title="⇄ Geräte-Sync (iPhone ↔ iPad)" accent>
      <div className="space-y-4">
        <p className="text-sm text-slate-400">
          Hält alle Admin-Geräte automatisch auf dem gleichen Stand: Einstellungen, Termine, Videos, Spieler und Resultate.
          Beide Geräte können gleichzeitig erfassen. Die Daten werden <b className="text-slate-200">verschlüsselt</b> in deinem Supabase gespeichert –
          ohne Kopplungscode kann sie niemand lesen. Testlauf-Daten bleiben auf dem jeweiligen Gerät.
        </p>

        {cred ? (
          <>
            <div className={`rounded-xl border-2 p-4 ${st.error ? 'border-red-500 bg-red-500/10' : 'border-emerald-500 bg-emerald-500/10'}`}>
              <div className="font-semibold">{st.error ? '⚠ Geräte-Sync: Fehler' : '✓ Geräte-Sync aktiv'}</div>
              <div className="mt-1 text-sm text-slate-300">
                {st.running ? 'Synchronisiere …' : `Zuletzt abgeglichen: ${ago(st.lastSyncAt)}`} • automatisch alle 15 Sek. und nach jeder Änderung
              </div>
              {st.error && <div className="mt-2 text-sm text-red-300">{st.error}</div>}
            </div>
            <MediaList config={config} media={st.media} />
            <div className="flex flex-wrap gap-2">
              <Btn variant="cyan" disabled={st.running} onClick={() => syncNow()}>⟳ Jetzt synchronisieren</Btn>
              <Btn variant="gold" disabled={st.running} onClick={async () => { await checkMediaNow(); toast('Medien geprüft'); }}>🖼 Medien prüfen & erneut senden</Btn>
              <Btn variant="blueOutline" onClick={() => setShowCode((v) => !v)}>{showCode ? 'Code verbergen' : '🔑 Kopplungscode für weiteres Gerät'}</Btn>
              <Btn variant="redOutline" onClick={() => { if (confirm('Geräte-Sync auf diesem Gerät ausschalten? Die Daten bleiben hier erhalten.')) { disableDeviceSync(); toast('Geräte-Sync ausgeschaltet'); } }}>Ausschalten</Btn>
            </div>
            {showCode && (
              <div className="space-y-2 rounded-xl border border-amber-500/60 bg-amber-500/10 p-4">
                <div className="text-sm font-semibold text-amber-200">Kopplungscode – auf dem anderen Gerät unter Setup → „Backup, PDF & Sync“ → „Mit anderem Gerät verbinden“ einfügen:</div>
                <div className="select-all break-all rounded-lg bg-slate-950/70 p-3 font-mono text-xs text-slate-200">{pc}</div>
                <div className="flex flex-wrap gap-2">
                  <Btn size="sm" variant="gold" onClick={async () => { await copyText(pc); toast('Code kopiert'); }}>📋 Code kopieren</Btn>
                  {navigator.share && <Btn size="sm" variant="dark" onClick={() => navigator.share({ text: pc }).catch(() => {})}>↗ Teilen (AirDrop / Nachricht an dich)</Btn>}
                </div>
                <p className="text-xs text-slate-400">Der Code ist wie ein Passwort – nur an deine eigenen Geräte schicken.</p>
              </div>
            )}
          </>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2 rounded-xl border-2 border-emerald-500/60 bg-emerald-500/10 p-4">
              <div className="font-display text-lg font-bold uppercase text-emerald-300">1. Erstes Gerät</div>
              <p className="text-sm text-slate-300">Auf dem Gerät mit dem <b>aktuellen Stand</b> einschalten. Danach erscheint ein Kopplungscode.</p>
              {fromCfg ? (
                <p className="text-xs text-slate-400">Verwendet dein Supabase-Projekt aus dem Live-Online-Sync ({fromCfg.base.replace('https://', '')}).</p>
              ) : (
                <>
                  <input className="input" value={base} onChange={(e) => setBase(e.target.value)} placeholder="Supabase Project URL (https://xxxx.supabase.co)" autoCapitalize="off" autoCorrect="off" />
                  <input className="input font-mono" value={key} onChange={(e) => setKey(e.target.value)} placeholder="Publishable key (sb_publishable_…)" autoCapitalize="off" autoCorrect="off" />
                </>
              )}
              <Btn variant="green" disabled={busy} onClick={enable}>{busy ? '…' : '✓ Geräte-Sync einschalten'}</Btn>
            </div>
            <div className="space-y-2 rounded-xl border-2 border-cyan-500/60 bg-cyan-500/10 p-4">
              <div className="font-display text-lg font-bold uppercase text-cyan-300">2. Mit anderem Gerät verbinden</div>
              <p className="text-sm text-slate-300">Kopplungscode vom ersten Gerät hier einfügen. Dieses Gerät übernimmt dann dessen Stand.</p>
              <textarea className="input min-h-20 font-mono text-xs" value={code} onChange={(e) => setCode(e.target.value)} placeholder="SJB1-…" autoCapitalize="off" autoCorrect="off" spellCheck={false} />
              <Btn variant="cyan" disabled={busy} onClick={join}>{busy ? '…' : '⇄ Verbinden & Stand übernehmen'}</Btn>
            </div>
          </div>
        )}

        {st.error && /Richtlinie|policy/i.test(st.error) && (
          <div className="space-y-2 rounded-xl border border-slate-600 p-3 text-xs text-slate-300">
            <div>In Supabase → <b>SQL Editor</b> einmal ausführen, damit die App im Bucket „live“ speichern darf:</div>
            <pre className="overflow-x-auto whitespace-pre-wrap rounded bg-slate-950/70 p-2 font-mono">{POLICY_SQL}</pre>
            <Btn size="sm" variant="dark" onClick={async () => { await copyText(POLICY_SQL); toast('SQL kopiert'); }}>📋 SQL kopieren</Btn>
          </div>
        )}
      </div>
    </Card>
  );
}
