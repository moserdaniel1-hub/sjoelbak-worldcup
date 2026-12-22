import { useState } from 'react';
import { Link } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import { useStore } from '../lib/store';
import { liveUrl, qrIsLocalOnly } from '../lib/links';
import { Crest, VenueLogo } from '../components/tv/Brand';
import { getMediaBlob } from '../lib/media';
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
            <button onClick={() => downloadQr(c, dates)} className="rounded-lg border border-slate-500 px-4 py-2.5 font-semibold">🖼 Plakat als Bild speichern / senden</button>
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
      {!small && (c.logoId || !c.venueLogoId
        ? <Crest config={c} size={big ? 150 : 80} />
        : <VenueLogo config={c} scale={big ? 1 : 0.55} />)}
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

const loadImg = (src) => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });
const svgImg = (svg) => loadImg(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(svg))}`);

/** Zeilenumbruch für Canvas-Text */
function wrap(g, text, maxW) {
  const lines = []; let line = '';
  for (const w of text.split(' ')) {
    const t = line ? `${line} ${w}` : w;
    if (g.measureText(t).width > maxW && line) { lines.push(line); line = w; } else line = t;
  }
  if (line) lines.push(line);
  return lines;
}

/** Ganzes Plakat (Logo, Titel, QR-Code, Beschreibung, Ort, Termine) als PNG – zum Versenden per WhatsApp & Co. */
async function downloadQr(c, dates) {
  const qrSvg = document.querySelector('svg[data-qr]');
  if (!qrSvg) return;
  await document.fonts?.ready;
  const W = 1080, H = 1800, cx = W / 2;
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const g = cv.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, W, H);
  g.textAlign = 'center'; g.textBaseline = 'alphabetic';
  const display = '"Barlow Condensed", "Arial Narrow", sans-serif';
  const sans = 'Inter, -apple-system, sans-serif';
  let y = 70;
  // Logo: das hochgeladene Turnier-Logo (sonst Gastgeber-Logo, sonst generiertes Wappen) – Seitenverhältnis bleibt erhalten
  try {
    const id = c.logoId || c.venueLogoId;
    const blob = id ? await getMediaBlob(id) : null;
    let img = null;
    if (blob) img = await loadImg(URL.createObjectURL(blob));
    else { const svg = document.querySelector('svg[data-crest-svg]'); if (svg) img = await svgImg(svg); }
    if (img) {
      const box = 260, s = Math.min(box * 1.6 / img.width, box / img.height);
      const w = img.width * s, h = img.height * s;
      g.drawImage(img, cx - w / 2, y + (box - h) / 2, w, h);
    }
  } catch { /* ohne Logo */ }
  y += 330;
  // Titel
  g.fillStyle = '#0f172a'; g.font = `800 88px ${display}`;
  for (const l of wrap(g, (c.title || '').toUpperCase(), W - 120)) { g.fillText(l, cx, y); y += 88; }
  y += 10;
  g.fillStyle = '#d97706'; g.font = `700 62px ${display}`;
  g.fillText('📱 LIVE-RESULTATE AUFS HANDY', cx, y); y += 40;
  // QR-Code mit Rahmen
  const q = 560, qx = cx - q / 2;
  g.strokeStyle = '#0f172a'; g.lineWidth = 12;
  g.beginPath(); g.roundRect(qx - 34, y, q + 68, q + 68, 28); g.stroke();
  g.drawImage(await svgImg(qrSvg), qx, y + 34, q, q);
  y += q + 68 + 70;
  // Beschreibung, Ort, Termine
  g.fillStyle = '#0f172a'; g.font = `600 38px ${sans}`;
  for (const l of wrap(g, 'Code mit der Handy-Kamera scannen – Rangliste, Highscores & Worldcup-Stand live', W - 140)) { g.fillText(l, cx, y); y += 50; }
  y += 14;
  g.fillStyle = '#475569'; g.font = `400 32px ${sans}`;
  for (const l of wrap(g, `${c.venueName} • ${c.address}`, W - 140)) { g.fillText(l, cx, y); y += 44; }
  for (const l of wrap(g, `Termine ${c.season}: ${dates}`, W - 140)) { g.fillText(l, cx, y); y += 44; }
  // Bild auf benötigte Höhe zuschneiden
  const out = document.createElement('canvas'); out.width = W; out.height = Math.min(H, y + 50);
  out.getContext('2d').drawImage(cv, 0, 0);
  const blob = await new Promise((r) => out.toBlob(r, 'image/png'));
  const file = new File([blob], 'Live-Rangliste-QR.png', { type: 'image/png' });
  if (navigator.canShare?.({ files: [file] })) { navigator.share({ files: [file], title: c.title }).catch(() => {}); return; }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = file.name; a.click();
}
