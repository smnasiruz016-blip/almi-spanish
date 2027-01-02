// RR-481 gap 9 · the 2027 exam calendar: DELE written dates and CCSE sessions with their registration closing dates, all from
// cervantes.org, with the date they were checked and a study-plan countdown. No date is invented.
import type { Metadata } from "next";
import Link from "next/link";
import { CALENDAR_CHECKED_ON, CCSE_2027, DELE_2027, fmtDate, OFFICIAL_LINKS } from "@/lib/rr481/official";
import { StudyCountdown } from "@/components/spanish/StudyCountdown";

export const metadata: Metadata = {
  title: "DELE and CCSE exam dates 2027",
  description: "The 2027 DELE and CCSE exam dates with their registration deadlines, and a countdown study plan to your exam date.",
  alternates: { canonical: "/exam-dates" },
};

export default function ExamDatesPage() {
  const sessions = [
    ...DELE_2027.map((s) => ({ id: `dele-${s.written}`, label: `DELE ${s.levels} · ${fmtDate(s.written)}`, date: s.written, closes: s.closes })),
    ...CCSE_2027.map((s) => ({ id: `ccse-${s.date}`, label: `CCSE · ${fmtDate(s.date)}`, date: s.date, closes: s.closes })),
  ];
  return (
    <main className="mx-auto w-full min-w-0 max-w-3xl space-y-8 px-6 py-12">
      <header>
        <h1 className="font-display text-3xl font-bold text-almi-ink">DELE and CCSE exam dates 2027</h1>
        <p className="mt-2 text-sm text-almi-text">
          Checked on <strong data-testid="checked-on">{fmtDate(CALENDAR_CHECKED_ON)}</strong>. Dates can change and not every exam centre runs every session or
          level: always confirm with your centre and the Instituto Cervantes before you pay.
        </p>
      </header>

      <section className="rounded-2xl border border-almi-bg-peach bg-almi-paper p-5">
        <h2 className="font-display text-xl font-semibold text-almi-ink">DELE 2027</h2>
        <p className="mt-1 text-xs text-almi-text-muted">
          Source: Instituto Cervantes, <a href={OFFICIAL_LINKS.dele} className="underline" rel="noopener" target="_blank">cervantes.org/es/examenes/dele</a>. Registration opened on 18 Nov 2026.
        </p>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[420px] text-left text-sm">
            <thead><tr className="text-xs uppercase tracking-wide text-almi-text-muted"><th className="py-2 pr-3">Written exam</th><th className="py-2 pr-3">Registration closes</th><th className="py-2">Levels</th></tr></thead>
            <tbody>
              {DELE_2027.map((s) => (
                <tr key={s.written} className="border-t border-almi-bg-peach">
                  <td className="py-2 pr-3 font-semibold text-almi-ink">{fmtDate(s.written)}{s.note ? <span className="block text-xs font-normal text-almi-text-muted">{s.note}</span> : null}</td>
                  <td className="py-2 pr-3 text-almi-text">{fmtDate(s.closes)}</td>
                  <td className="py-2 text-almi-text">{s.levels}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="rounded-2xl border border-almi-bg-peach bg-almi-paper p-5">
        <h2 className="font-display text-xl font-semibold text-almi-ink">CCSE 2027</h2>
        <p className="mt-1 text-sm text-almi-text">
          Ten sessions from January to November, none in August or December. The 2027 CCSE manual applies from the January 2027 session.
        </p>
        <p className="mt-1 text-xs text-almi-text-muted">
          Source: Instituto Cervantes, <a href={OFFICIAL_LINKS.ccse} className="underline" rel="noopener" target="_blank">cervantes.org/es/examenes/ccse</a>. Registration opened on 23 Nov 2026.
        </p>
        <ul className="mt-3 grid grid-cols-2 gap-2 text-sm sm:grid-cols-3">
          {CCSE_2027.map((s) => <li key={s.date} className="rounded-lg bg-almi-bg px-2 py-1.5 text-almi-ink">{fmtDate(s.date)}<span className="block text-xs text-almi-text-muted">registration closes {fmtDate(s.closes)}</span></li>)}
        </ul>
      </section>

      <StudyCountdown sessions={sessions} />

      <p className="text-sm text-almi-text">
        Not sure which exam you need? <Link href="/which-spanish-test" className="font-semibold text-almi-coral-text underline">Which Spanish test do you need?</Link>
      </p>
    </main>
  );
}
