// Allgemeine Hilfsfunktionen
export const uid = () =>
  Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-5);

export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/** Normalisiert Namen für den Duplikat-Abgleich (Umlaute, Akzente, Leerzeichen) */
export function norm(s) {
  return (s || '')
    .toLowerCase()
    .replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z]/g, '');
}

export function levenshtein(a, b) {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    prev = cur;
  }
  return prev[b.length];
}

/** "Lukas Gerber" → {first:'Lukas', last:'Gerber'}; "Gerber, Lukas" wird ebenfalls verstanden */
export function splitName(full) {
  const t = (full || '').trim().replace(/\s+/g, ' ');
  if (!t) return { first: '', last: '' };
  if (t.includes(',')) {
    const [l, ...f] = t.split(',');
    return { first: f.join(',').trim(), last: l.trim() };
  }
  const parts = t.split(' ');
  if (parts.length === 1) return { first: '', last: parts[0] };
  // Namenszusätze (von, de, van …) gehören zum Nachnamen
  const particles = ['von', 'de', 'van', 'der', 'di', 'da', 'du', 'la', 'le'];
  let i = 1;
  for (let k = 1; k < parts.length - 1; k++) {
    if (particles.includes(parts[k].toLowerCase())) { i = k; break; }
    i = k + 1;
  }
  if (i >= parts.length) i = parts.length - 1;
  return { first: parts.slice(0, i).join(' '), last: parts.slice(i).join(' ') };
}

/** Anzeigename. publicView=true → Spieler ohne Einwilligung werden anonymisiert */
export function displayName(p, publicView = false) {
  if (!p) return '–';
  if (publicView && p.consent === false) return `Spieler #${p.nr}`;
  const n = p.first ? `${p.last}, ${p.first}` : p.last;
  return p.dupMark ? `${n} ${p.dupMark}` : n;
}
export function fullName(p) {
  if (!p) return '–';
  return [p.first, p.last].filter(Boolean).join(' ') + (p.dupMark ? ` ${p.dupMark}` : '');
}

/** Sucht namensgleiche/ähnliche Spieler */
export function findDuplicates(players, first, last, excludeId) {
  const key = norm(first) + norm(last);
  if (key.length < 3) return [];
  const out = [];
  for (const p of players) {
    if (p.id === excludeId) continue;
    const pk = norm(p.first) + norm(p.last);
    const pkSwapped = norm(p.last) + norm(p.first);
    if (pk === key || pkSwapped === key) { out.push({ player: p, kind: 'exact' }); continue; }
    const d = levenshtein(pk, key);
    const sameLast = norm(p.last) === norm(last) && norm(last).length > 1;
    const sameInitial = norm(p.first)[0] && norm(p.first)[0] === norm(first)[0];
    if (d <= 2 || (sameLast && sameInitial)) out.push({ player: p, kind: 'similar' });
  }
  return out.sort((a, b) => (a.kind === 'exact' ? -1 : 1) - (b.kind === 'exact' ? -1 : 1));
}

export const pad = (n, l = 2) => String(n).padStart(l, '0');
const WD = ['SO', 'MO', 'DI', 'MI', 'DO', 'FR', 'SA'];

export function parseDate(iso, time = '00:00') {
  if (!iso) return null;
  const [y, m, d] = iso.split('-').map(Number);
  const [hh, mm] = (time || '00:00').split(':').map(Number);
  return new Date(y, m - 1, d, hh || 0, mm || 0);
}
export function fmtDate(iso, withWeekday = false) {
  const d = parseDate(iso);
  if (!d) return '–';
  const s = `${pad(d.getDate())}.${pad(d.getMonth() + 1)}.${d.getFullYear()}`;
  return withWeekday ? `${WD[d.getDay()]} ${s}` : s;
}
export function fmtDateShort(iso) {
  const d = parseDate(iso);
  return d ? `${pad(d.getDate())}.${pad(d.getMonth() + 1)}.` : '–';
}
export function fmtTime(ts) {
  const d = new Date(ts);
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
export function fmtMoney(n, cur = 'CHF') {
  const v = Number(n) || 0;
  return Number.isInteger(v) ? `${cur} ${v.toLocaleString('de-CH')}.–` : `${cur} ${v.toFixed(2)}`;
}
export function fmtDuration(ms) {
  if (ms <= 0) return '00:00:00';
  const s = Math.floor(ms / 1000);
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  return (d > 0 ? `${d} T. ` : '') + `${pad(h)}:${pad(m)}:${pad(sec)}`;
}

/** Download-Helfer */
export function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export const slug = (s) => (s || '').toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'turnier';

/** Dativ-Phrase für Kategorien im Newsflash */
export function catPhrase(cat) {
  if (!cat) return '';
  const n = cat.name;
  if (/^frauen$/i.test(n) || /^damen$/i.test(n)) return `bei den ${n}`;
  if (/^(männer|herren|senioren|junioren)$/i.test(n)) return `bei den ${n}n`;
  return `in der Kategorie ${n}`;
}

export async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; }
  catch {
    const ta = document.createElement('textarea');
    ta.value = text; document.body.appendChild(ta); ta.select();
    const ok = document.execCommand('copy'); ta.remove(); return ok;
  }
}
