import { useState } from 'react';
import { Link } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import { useStore } from '../lib/store';
import { liveUrl, qrIsLocalOnly } from '../lib/links';
import { Crest } from '../components/tv/Brand';
import { fmtDate, copyText } from '../lib/utils';
import { toast } from '../components/ui';

const LAYOUTS = {
  poster: { label: 'A4-Plakat (1 pro Blatt)', count: 1, cols: 1, qr: 110 },
  cards: { label: 'Tischkarten (4 pro Blatt)', count: 4, cols: 2, qr: 62 },
  flyer: { label: 'Flyer zum Verteilen (8 pro Blatt)', count: 8, cols: 2, qr: 40 },
};

/** #/qr – druckbarer QR-Code für die Live-Resultate (A4) */
export default function QrPrint() {
  const state = useStore();
  const c = state.config;
  const [layout, setLayout] = useState('poster');
  const L = LAYOUTS[layout];
  const url = liveUrl(c);
  const offline = c.sync?.mode === 'offline';
  const local = qrIsLocalOnly(c);
  const dates = c.events.map((e) => fmtDate(e.date)).join(' • ');

  return (
    <div className="min-h-dvh bg-slate-800 print:bg-white">
      <style>{'@page { size: A4 portrait; margin: 0; } @media print { html, body { background: #fff !important; } }'}</style>
      <div className="mx-auto max-w-[210mm] space-y-3 p-4 text-white print:hidden">
        <div className="flex flex-wrap items-center gap-2">
          <Link to="/" className="rounded-lg border border-slate-600 px-3 py-2 text-sm">← Menü</Link>
          {Object.entries(LAYOUTS).map(([k, v]) => (
            <button key={k} onClick={() => setLayout(k)} className={`rounded-lg border px-3 py-2 text-sm font-semibold ${layout === k ? 'border-amber-400 bg-amber-500 text-slate-900' : 'border-slate-600'}`}>{v.label}</button>
          ))}
          <button onClick={() => window.print()} className="ml-auto rounded-lg bg-emerald-500 px-4 py-2 font-bold text-slate-900">🖨 Drucken / als PDF speichern</button>
        </div>
        {offline ? (
          <div className="rounded-lg border border-red-500 bg-red-500/15 p-3 text-sm"><b>Achtung:</b> Sync-Modus ist „Lokal/Offline“. Dieser QR-Code funktioniert auf den Handys der Gäste <b>nicht</b>. Zuerst unter Setup → Sync den „Live-Online-Sync“ (Supabase) einrichten.</div>
        ) : local ? (
          <div className="rounded-lg border border-amber-500 bg-amber-500/15 p-3 text-sm"><b>Hinweis:</b> Dieser QR-Code funktioniert nur im WLAN des Lokals. Für gedruckte Flyer, die man auch zu Hause nutzt, besser „Live-Online-Sync“ mit öffentlicher App-URL verwenden.</div>
        ) : (
          <div className="rounded-lg border border-emerald-500 bg-emerald-500/15 p-3 text-sm">✓ Öffentlich erreichbar – funktioniert überall mit Internet.</div>
        )}
        <div className="rounded-xl border-2 border-emerald-500/70 bg-slate-900 p-4">
          <div className="font-display text-lg font-bold uppercase text-emerald-300">📲 Link für Gäste versenden</div>
          <div className="mt-1 break-all rounded bg-slate-950 p-2 font-mono text-xs text-slate-300">{url}</div>
          <div className="mt-3 flex flex-wrap gap-2">
            {navigator.share && (
              <button onClick={() => navigator.share({ title: c.title, text: `${c.title} – Live-Rangliste, Countdown & Sponsoren:`, url }).catch(() => {})}
                className="rounded-lg bg-emerald-500 px-4 py-2.5 font-bold text-slate-900">📤 Link teilen (WhatsApp, SMS, Mail …)</button>
            )}
            <button onClick={async () => { await copyText(url); toast('Link kopiert'); }} className="rounded-lg border border-slate-500 px-4 py-2.5 font-semibold">📋 Link kopieren</button>
            <button onClick={() => downloadQr(c.title)} className="rounded-lg border border-slate-500 px-4 py-2.5 font-semibold">🖼 QR-Code als Bild speichern</button>
          </div>
        </div>
      </div>

      {/* A4-Blatt */}
      <div className="mx-auto bg-white text-slate-900 shadow-2xl print:shadow-none" style={{ width: '210mm', height: '297mm', overflow: 'hidden' }}>
        <div className="grid h-full" style={{ gridTemplateColumns: `repeat(${L.cols}, 1fr)`, gridTemplateRows: `repeat(${L.count / L.cols}, 1fr)` }}>
          {Array.from({ length: L.count }, (_, i) => (
            <Card key={i} c={c} url={url} qr={L.qr} big={layout === 'poster'} small={layout === 'flyer'} dates={dates} dashed={L.count > 1} />
          ))}
        </div>
      </div>
    </div>
  );
}

function Card({ c, url, qr, big, small, dates, dashed }) {
  return (
    <div className={`flex flex-col items-center justify-center text-center ${dashed ? 'border border-dashed border-slate-300' : ''}`} style={{ padding: big ? '14mm' : small ? '3mm' : '6mm', gap: big ? '6mm' : small ? '1.2mm' : '3mm' }}>
      {!small && <Crest config={c} size={big ? 150 : 80} />}
      <div className="font-display font-extrabold uppercase leading-none" style={{ fontSize: big ? '13mm' : small ? '5mm' : '7mm' }}>{c.title}</div>
      <div className="font-display font-bold uppercase text-amber-600" style={{ fontSize: big ? '9mm' : small ? '4mm' : '5.5mm' }}>📱 Live-Resultate aufs Handy</div>
      <div className="rounded-xl border-4 border-slate-900 bg-white" style={{ padding: big ? '4mm' : '1.5mm' }}>
        <QRCodeSVG value={url} level="M" data-qr="1" style={{ width: `${qr}mm`, height: `${qr}mm` }} />
      </div>
      <div className="font-semibold" style={{ fontSize: big ? '5.5mm' : small ? '2.8mm' : '3.6mm' }}>
        Code mit der Handy-Kamera scannen – Rangliste, Highscores &amp; Worldcup-Stand live
      </div>
      {!small && <div className="text-slate-600" style={{ fontSize: big ? '4.5mm' : '3mm' }}>{c.venueName} • {c.address}</div>}
      {big && <div className="text-slate-600" style={{ fontSize: '4mm' }}>Termine {c.season}: {dates}</div>}
    </div>
  );
}

/** QR-Code als PNG-Bild (zum Versenden oder für eigene Flyer) */
async function downloadQr(title) {
  const svg = document.querySelector('svg[data-qr]');
  if (!svg) return;
  const xml = new XMLSerializer().serializeToString(svg);
  const img = new Image();
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(xml)}`;
  await img.decode();
  const c = document.createElement('canvas');
  c.width = 1024; c.height = 1024;
  const g = c.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, 1024, 1024);
  g.drawImage(img, 48, 48, 928, 928);
  const blob = await new Promise((r) => c.toBlob(r, 'image/png'));
  const file = new File([blob], 'QR-Live-Rangliste.png', { type: 'image/png' });
  if (navigator.canShare?.({ files: [file] })) { navigator.share({ files: [file], title }).catch(() => {}); return; }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = file.name; a.click();
}
