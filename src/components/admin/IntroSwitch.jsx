import { setActiveIntro, activeIntroSlot } from '../../lib/show';

/** Umschalter: welches Intro auf Taste 1 und im Show-Ablauf läuft */
export function IntroSwitch({ c, compact = false }) {
  const has2 = (c.slots.intro2 || []).length > 0;
  const cur = activeIntroSlot(c) === 'intro2' ? 2 : 1;
  return (
    <div className={`flex flex-wrap items-center gap-3 rounded-xl border border-[#e8c46a]/40 bg-[#0b1730]/70 ${compact ? 'px-3 py-2' : 'p-3'}`}>
      <span className="font-display text-base font-bold uppercase text-[#f0cd6e]">▶ Aktives Intro</span>
      <div className="flex gap-1 rounded-lg border border-slate-600/60 bg-[#050b1a]/70 p-1">
        {[1, 2].map((n) => (
          <button key={n} onClick={() => setActiveIntro(n)} disabled={n === 2 && !has2}
            className={`bc-tab px-4 py-1 text-sm disabled:opacity-40 ${cur === n ? 'bc-tab-on' : '!border-transparent !bg-transparent'}`}>Intro {n}</button>
        ))}
      </div>
      {!compact && <span className="text-sm text-slate-400">{has2 ? 'Läuft auf der Intro-Taste, im Warm-up-Loop und bei den Intervall-Einblendungen.' : 'Für Intro 2 zuerst unten ein Video hochladen.'}</span>}
    </div>
  );
}
