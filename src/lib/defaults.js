import { uid } from './utils';

export const CATEGORY_COLORS = {
  gold: {
    head: 'bg-gradient-to-r from-amber-300 via-amber-400 to-amber-600 text-slate-900',
    frame: 'border-amber-400/80 shadow-[0_0_40px_rgba(245,158,11,.25)]',
    leader: 'bg-gradient-to-r from-amber-500/50 via-amber-600/30 to-transparent',
    chip: 'bg-amber-500/15 text-amber-300 border-amber-500/50',
    dot: 'bg-amber-400', text: 'text-amber-300',
  },
  red: {
    head: 'bg-gradient-to-r from-red-600 via-red-700 to-red-900 text-white',
    frame: 'border-red-500/80 shadow-[0_0_40px_rgba(220,38,38,.25)]',
    leader: 'bg-gradient-to-r from-red-600/50 via-red-700/30 to-transparent',
    chip: 'bg-red-500/15 text-red-300 border-red-500/50',
    dot: 'bg-red-500', text: 'text-red-300',
  },
  cyan: {
    head: 'bg-gradient-to-r from-cyan-500 via-cyan-600 to-sky-800 text-white',
    frame: 'border-cyan-400/80 shadow-[0_0_40px_rgba(6,182,212,.25)]',
    leader: 'bg-gradient-to-r from-cyan-500/50 via-cyan-600/30 to-transparent',
    chip: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/50',
    dot: 'bg-cyan-400', text: 'text-cyan-300',
  },
  green: {
    head: 'bg-gradient-to-r from-emerald-500 via-emerald-600 to-emerald-800 text-white',
    frame: 'border-emerald-400/80 shadow-[0_0_40px_rgba(16,185,129,.25)]',
    leader: 'bg-gradient-to-r from-emerald-500/50 via-emerald-600/30 to-transparent',
    chip: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/50',
    dot: 'bg-emerald-400', text: 'text-emerald-300',
  },
  violet: {
    head: 'bg-gradient-to-r from-violet-500 via-violet-600 to-violet-800 text-white',
    frame: 'border-violet-400/80 shadow-[0_0_40px_rgba(139,92,246,.25)]',
    leader: 'bg-gradient-to-r from-violet-500/50 via-violet-600/30 to-transparent',
    chip: 'bg-violet-500/15 text-violet-300 border-violet-500/50',
    dot: 'bg-violet-400', text: 'text-violet-300',
  },
};
export const catColor = (cat) => CATEGORY_COLORS[cat?.color] || CATEGORY_COLORS.gold;

export const BLOCK_TYPES = {
  intro: { label: 'Intro-Video', icon: '▶', duration: 18 },
  ad1: { label: 'Werbung 1 (Gastgeber)', icon: '📣', duration: 15 },
  ad2: { label: 'Werbung 2 (Sponsoren-Slideshow)', icon: '🖼', duration: 20 },
  sponsors: { label: 'Sponsoren-Banner', icon: '🤝', duration: 15 },
  info: { label: 'Info-Slide (Nächster Event, Regeln, Startgeld)', icon: 'ℹ', duration: 15 },
  extra: { label: 'Zusatz-Medium', icon: '★', duration: 15 },
};

export const DEFAULT_PLAYLIST = () => [
  { id: uid(), kind: 'intro', duration: 18, enabled: true },
  { id: uid(), kind: 'ad1', duration: 15, enabled: true },
  { id: uid(), kind: 'info', duration: 15, enabled: true },
  { id: uid(), kind: 'ad2', duration: 20, enabled: true },
  { id: uid(), kind: 'sponsors', duration: 12, enabled: true },
];

export const defaultConfig = () => ({
  title: 'Emmentaler Sjoelbak Worldcup 2027',
  season: '2027',
  venueName: "Käpt'n Holger",
  venueType: 'Café - Bar',
  address: 'Dorfstrasse 29, 3550 Langnau im Emmental',
  locationShort: 'Langnau im Emmental',
  website: 'kaeptnholger.ch',
  logoId: null,
  venueLogoId: null,
  events: [
    { id: 'e1', name: 'Event 1', date: '2027-01-31', start: '14:00', end: '18:00' },
    { id: 'e2', name: 'Event 2', date: '2027-05-30', start: '14:00', end: '18:00' },
    { id: 'e3', name: 'Event 3', date: '2027-09-19', start: '14:00', end: '18:00' },
    { id: 'e4', name: 'Event 4', date: '2027-12-19', start: '14:00', end: '18:00' },
  ],
  activeEventId: 'e1',
  categories: [
    { id: 'M', name: 'Männer', color: 'gold' },
    { id: 'F', name: 'Frauen', color: 'red' },
    { id: 'U16', name: 'Jugend U16', color: 'cyan' },
  ],
  entryFee: 1,
  currency: 'CHF',
  maxPerBoard: 152,
  topN: 10,
  // Variante A
  points: [12, 10, 8, 7, 6, 5, 4, 3, 2],
  pointsRest: 1,
  bonusHighscore: 1,
  dropResults: 1,
  media: [], // {id,name,kind:'video'|'image',size,duration,mime,addedAt}
  slots: { intro: [], ad1: [], ad2: [], sponsors: [] },
  extraKeys: [], // {id,label,mediaIds:[],color,duration}
  show: {
    autoEnabled: true,
    warmupWhenEmpty: true,
    autoSwitchOnFirstResult: true,
    intervalMin: 10,
    intervalMode: 'single', // 'single' = 1 Block pro Intervall, 'all' = ganzer Ablauf
    playlist: DEFAULT_PLAYLIST(),
    newsText: '',
    pauseText: 'Kurze Pause – gleich geht es weiter!',
  },
  tickerExtra: '',
  sync: {
    mode: 'offline', // 'offline' (nur dieses Gerät) | 'lan' (LAN-Server im WLAN) | 'live' (Cloud)
    publicAppUrl: '',
    publishUrl: '',
    publishMethod: 'PUT',
    publishHeaders: '',
    readUrl: '',
  },
});

export const emptyData = () => ({
  players: [],
  series: [],
  undo: [],
  eventState: {}, // {[eventId]: {ended:bool, endedAt}}
});

export const freshState = (config) => ({
  version: 1,
  config: config || defaultConfig(),
  real: emptyData(),
  test: null,
  testMode: false,
  tv: { override: null, anchor: Date.now(), warmupManual: false, liveReleased: false, cursor: 0 },
  updatedAt: Date.now(),
});

/** Ergänzt fehlende Felder nach Updates (Migration) */
export function migrate(s) {
  const base = freshState();
  const out = { ...base, ...s };
  out.config = { ...base.config, ...(s.config || {}) };
  out.config.show = { ...base.config.show, ...(s.config?.show || {}) };
  out.config.slots = { ...base.config.slots, ...(s.config?.slots || {}) };
  out.config.sync = { ...base.config.sync, ...(s.config?.sync || {}) };
  out.real = { ...emptyData(), ...(s.real || {}) };
  if (s.test) out.test = { ...emptyData(), ...s.test };
  out.tv = { ...base.tv, ...(s.tv || {}) };
  return out;
}
