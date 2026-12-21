// Testlauf-Sandbox: realistische Schweizer Demo-Spieler und Serien
import { uid, parseDate } from './utils';
import { emptyData } from './defaults';

function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

const MEN = ['Marcel', 'Andreas', 'Thomas', 'Hans', 'Peter', 'Daniel', 'Beat', 'Stefan', 'Markus', 'Christian', 'Urs', 'Res', 'Fritz', 'Ueli', 'Martin', 'Bruno', 'Roland', 'Simon', 'Reto', 'Walter', 'Kurt', 'Adrian', 'Patrick', 'Hansueli'];
const WOMEN = ['Sandra', 'Sarah', 'Karin', 'Rita', 'Marianne', 'Rebecca', 'Anna', 'Nicole', 'Chantal', 'Elena', 'Ursula', 'Monika', 'Barbara', 'Regula'];
const YOUTH = ['Tim', 'Lea', 'Nico', 'Elia', 'Sophie', 'Jan', 'Lino', 'Jonas', 'Noah', 'Mia', 'Lena', 'Luca'];
const LAST = ['Ranzo', 'Schmid', 'Gerber', 'Liechti', 'Steiner', 'Moser', 'Wüthrich', 'Keller', 'Blaser', 'Marti', 'Wenger', 'Flückiger', 'Baumgartner', 'Hofer', 'Stucki', 'Lehmann', 'Meier', 'Schwarz', 'Zürcher', 'Rüegsegger', 'Kunz', 'Leuenberger', 'Schwab', 'Bigler', 'Zaugg', 'Fankhauser', 'Habegger', 'Aebi', 'Lüthi', 'Stalder', 'Gfeller', 'Krähenbühl', 'Bärtschi', 'Hirschi'];
const TOWNS = ['3550 Langnau i.E.', '3400 Burgdorf', '3532 Zäziwil', '3537 Eggiwil', '3543 Emmenmatt', '3555 Trubschachen', '3453 Heimisbach', '3436 Zollbrück', '3438 Lauperswil', '3510 Konolfingen'];
const STREETS = ['Dorfstrasse', 'Bahnhofstrasse', 'Schlossstrasse', 'Emmentalstrasse', 'Gerbestrasse', 'Höheweg', 'Kirchbühl', 'Mühlegasse'];
const CLUBS = ['', '', 'Sjoel-Club Emmental', 'Sjoel-Club Langnau', 'SC Burgdorf', 'Stammtisch Käpt\'n'];
const ascii = (s) => s.toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/[^a-z]/g, '');

export function generateDemo(config, seed = 2027) {
  const r = rng(seed);
  const pick = (a) => a[Math.floor(r() * a.length)];
  const d = emptyData();
  const cats = config.categories.map((c) => c.id);
  const mk = (first, last, cat) => {
    const town = pick(TOWNS);
    const p = { id: uid(), nr: d.players.length + 1, first, last, category: cat,
      email: `${ascii(first)}.${ascii(last)}@${pick(['bluewin.ch', 'gmx.ch', 'sunrise.ch', 'example.ch'])}`,
      phone: `+41 7${pick(['6', '8', '9'])} ${Math.floor(100 + r() * 899)} ${Math.floor(10 + r() * 89)} ${Math.floor(10 + r() * 89)}`,
      street: `${pick(STREETS)} ${Math.floor(1 + r() * 60)}`, city: town, club: pick(CLUBS),
      note: '', dupMark: '', consent: true, createdAt: Date.now(), demo: true };
    d.players.push(p); return p;
  };
  const used = new Set();
  const uniq = (pool, cat) => { let f, l, k = 0; do { f = pick(pool); l = pick(LAST); k++; } while (used.has(f + l) && k < 50); used.add(f + l); return mk(f, l, cat); };
  mk('Marcel', 'Ranzo', cats[0]);
  for (let i = 0; i < 23; i++) uniq(MEN, cats[0]);
  for (let i = 0; i < 14; i++) uniq(WOMEN, cats[1] || cats[0]);
  for (let i = 0; i < 9; i++) uniq(YOUTH, cats[2] || cats[0]);
  // Bewusst ein Namensgleicher zum Testen des Duplikat-Abgleichs
  const twin = d.players.find((p) => p.category === cats[0] && p.last !== 'Ranzo');
  const dup = mk(twin.first, twin.last, cats[0]);
  dup.dupMark = '(2)'; dup.note = `Namensgleich mit #${twin.nr} – anderer Wohnort`;

  // Zwei Spieler ohne Einwilligung → erscheinen öffentlich als „Spieler #Nr“
  d.players[17].consent = false; d.players[40].consent = false;

  // Serien: alle Events vor dem aktiven + der aktive Event
  const evIdx = Math.max(0, config.events.findIndex((e) => e.id === config.activeEventId));
  const evs = config.events.slice(0, evIdx + 1);
  const max = config.maxPerBoard || 152;
  evs.forEach((ev, ei) => {
    const start = parseDate(ev.date, ev.start).getTime();
    const isActive = ei === evs.length - 1;
    d.players.forEach((p, pi) => {
      if (r() < (isActive ? 0.12 : 0.25)) return; // nicht jeder spielt jeden Event
      const skill = p.category === cats[2] ? 95 : p.category === cats[1] ? 110 : 116;
      const pskill = skill + ((pi * 7) % 17) - 8;
      const n = 1 + Math.floor(r() * (isActive ? 4 : 5));
      for (let k = 0; k < n; k++) {
        const b = () => Math.max(40, Math.min(max, Math.round(pskill + (r() - 0.45) * 36)));
        const s = { id: uid(), eventId: ev.id, playerId: p.id, b1: b(), b2: b(), b3: b(), ts: start + Math.floor(r() * 3.4 * 3600 * 1000) };
        s.total = s.b1 + s.b2 + s.b3;
        d.series.push(s);
      }
    });
  });
  // Marcel Ranzo: Tagesrekord wie im Mockup
  const ranzo = d.players[0];
  const act = config.events[evIdx];
  d.series.push({ id: uid(), eventId: act.id, playerId: ranzo.id, b1: Math.min(148, max), b2: Math.min(142, max), b3: Math.min(142, max), total: Math.min(148, max) + 2 * Math.min(142, max), ts: parseDate(act.date, act.start).getTime() + 3.5 * 3600 * 1000 });
  d.series.sort((a, b) => a.ts - b.ts);
  // Frühere Events gelten als abgeschlossen (zählen für den Worldcup)
  d.eventState = { ...(d.eventState || {}) };
  evs.slice(0, -1).forEach((ev) => { d.eventState[ev.id] = { ended: true, endedAt: parseDate(ev.date, ev.end).getTime() }; });
  return d;
}
