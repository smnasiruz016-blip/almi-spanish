"use client";

// RR-481 gap 9 · the study-plan countdown: pick your exam session, see the days left (and the days left to register), and a simple
// plan for the weeks you have. The choice stays in this browser. The plan is a suggestion, not an official requirement.
import Link from "next/link";
import { useEffect, useState } from "react";
import { daysUntil, fmtDate } from "@/lib/rr481/official";

type S = { id: string; label: string; date: string; closes?: string };
const KEY = "almispanish:exam-date";
const today = () => new Date().toISOString().slice(0, 10);

export function planFor(weeks: number): string[] {
  if (weeks <= 0) return ["Your exam date has passed: choose your next session."];
  if (weeks <= 2) return ["Take one full timed mock now, then work only on your weakest prueba.", "Last days: one timed section a day, rest the day before."];
  const mocks = Math.max(1, Math.min(4, Math.floor(weeks / 3)));
  return [
    `Weeks 1–${Math.max(1, weeks - 3)}: one reading and one listening test a week, and two writing or speaking tasks with model answers.`,
    `From week ${Math.max(2, weeks - 2)}: ${mocks} full timed mock${mocks > 1 ? "s" : ""}, one a week, and the speaking simulator with its real preparation time.`,
    "Final week: review the answers you got wrong; no new material the day before.",
  ];
}

export function StudyCountdown({ sessions }: { sessions: S[] }) {
  const [id, setId] = useState<string>("");
  const [now, setNow] = useState<string | null>(null);
  useEffect(() => {
    setNow(today());
    try { const v = localStorage.getItem(KEY); if (v && sessions.some((s) => s.id === v)) setId(v); } catch { /* ignore */ }
  }, [sessions]);
  const s = sessions.find((x) => x.id === id);
  const left = s && now ? daysUntil(s.date, now) : null;
  const reg = s?.closes && now ? daysUntil(s.closes, now) : null;
  return (
    <section className="rounded-2xl border border-almi-coral/40 bg-almi-coral/5 p-5" data-testid="study-countdown">
      <h2 className="font-display text-xl font-semibold text-almi-ink">Your study plan countdown</h2>
      <label className="mt-3 block text-sm font-semibold text-almi-ink">
        My exam
        <select value={id} onChange={(e) => { setId(e.target.value); try { localStorage.setItem(KEY, e.target.value); } catch { /* ignore */ } }} className="mt-1 block w-full rounded-xl border border-almi-bg-peach bg-almi-paper p-2 text-sm font-normal">
          <option value="">Choose a session…</option>
          {sessions.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}
        </select>
      </label>
      {s && left !== null && (
        <div className="mt-4 space-y-2">
          <p className="font-display text-3xl font-bold text-almi-ink" data-testid="days-left">{left >= 0 ? `${left} days to go` : "This date has passed"}</p>
          {reg !== null && <p className={`text-sm ${reg < 0 ? "text-almi-coral-text" : "text-almi-text"}`}>{reg >= 0 ? `Registration closes in ${reg} days (${fmtDate(s.closes!)}).` : `Registration closed on ${fmtDate(s.closes!)}.`}</p>}
          <ol className="list-decimal space-y-1 pl-5 text-sm text-almi-text">{planFor(Math.floor(left / 7)).map((p) => <li key={p}>{p}</li>)}</ol>
          <p className="text-sm"><Link href="/practice/mocks" className="font-semibold text-almi-coral-text underline">Full mock exams</Link> · <Link href="/practice/speaking" className="font-semibold text-almi-coral-text underline">Speaking simulator</Link> · <Link href="/practice/tests" className="font-semibold text-almi-coral-text underline">Practice tests</Link></p>
        </div>
      )}
    </section>
  );
}
