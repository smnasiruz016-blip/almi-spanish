"use client";

// RR-481 gap 3 · a FULL timed mock: the four pruebas in the exam's order (Comprensión de lectura, Comprensión auditiva, Expresión e
// interacción escritas, Expresión e interacción orales), each with its official time and item count. Each section keeps its
// deadline in this browser (reload-proof, Resume / Start new, ends at zero, ask-first when the time ran out while away). The
// verdict converts raw → /25 and applies the Grupo 1 / Grupo 2 ≥ 30 rule; writing and speaking count only once the existing AI
// feedback has scored them. Everything is labelled an AlmiSpanish estimate.

import { useEffect, useState } from "react";
import type { ClientTest } from "@/lib/rr425/test";
import { mockVerdict, to25, type MockScores } from "@/lib/rr481/verdict";
import { TestRunner } from "./TestRunner";
import { AiFeedback, ReviewView, submitTask, TaskCard, WordCount, type TaskRow } from "./MockTask";
import type { MockTaskReview } from "@/lib/rr481/task-view";
import { SpeakingSim } from "./SpeakingSim";
import { fmtClock, useDeadline } from "./useDeadline";

type Paper = { id: string; minutes: number; payload: ClientTest; items: number };
type Section = "CL" | "CA" | "EIE" | "EIO";
type State = { v: 1; section: Section; CL?: { points: number; max: number }; CA?: { points: number; max: number }; EIE?: Record<string, number>; EIO?: Record<string, number> };
const ORDER: Section[] = ["CL", "CA", "EIE", "EIO"];
const NAME: Record<Section, string> = { CL: "Comprensión de lectura", CA: "Comprensión auditiva", EIE: "Expresión e interacción escritas", EIO: "Expresión e interacción orales" };

const avg = (o?: Record<string, number>, n?: number) => { const v = Object.values(o ?? {}); return v.length && v.length === n ? v.reduce((a, b) => a + b, 0) / v.length : null; };

function Writing({ mockId, minutes, tasks, onFractions, onNext }: { mockId: string; minutes: number; tasks: TaskRow[]; onFractions: (f: Record<string, number>) => void; onNext: () => void }) {
  const d = useDeadline<{ text: Record<string, string>; option: Record<string, string> }>(`mock:${mockId}:EIE`, minutes * 60, { text: {}, option: {} });
  const [reviews, setReviews] = useState<Record<string, MockTaskReview>>({});
  const [fr, setFr] = useState<Record<string, number>>({});
  const [busy, setBusy] = useState(false);
  const submitted = Object.keys(reviews).length === tasks.length;
  async function submitAll(data = d.data) {
    setBusy(true);
    const out: Record<string, MockTaskReview> = {};
    for (const t of tasks) { const r = await submitTask(t.id, data.text[t.id] ?? "", data.option[t.id] ?? t.payload.options?.[0]?.option ?? "", false); if (r) out[t.id] = r; }
    setReviews(out);
    setBusy(false);
    d.finish();
  }
  useEffect(() => { if (d.phase === "running" && d.left === 0 && !busy && !submitted) void submitAll(); });
  if (d.phase === "ask-resume" && d.saved) return (
    <section className="space-y-3 rounded-2xl border border-almi-bg-peach bg-almi-paper p-5" data-testid="ask-resume">
      <p className="text-sm text-almi-text">Writing in progress: {fmtClock(Math.ceil((d.saved.deadline - Date.now()) / 1000))} left.</p>
      <div className="flex gap-3"><button type="button" onClick={() => d.start(false)} className="inline-flex min-h-[44px] items-center rounded-full bg-almi-coral px-6 text-sm font-semibold text-almi-ink">Resume</button><button type="button" onClick={() => d.start(true)} className="inline-flex min-h-[44px] items-center rounded-full border border-almi-ink/15 px-6 text-sm font-semibold text-almi-ink">Start new</button></div>
    </section>
  );
  if (d.phase === "ask-expired" && d.saved) return (
    <section className="space-y-3 rounded-2xl border border-almi-coral/40 bg-almi-paper p-5" data-testid="ask-expired">
      <h2 className="font-display text-lg font-semibold text-almi-ink">The writing time ran out while you were away</h2>
      <p className="text-sm text-almi-text">Nothing has been submitted yet.</p>
      <div className="flex gap-3"><button type="button" onClick={() => void submitAll(d.saved!.data)} className="inline-flex min-h-[44px] items-center rounded-full bg-almi-coral px-6 text-sm font-semibold text-almi-ink">Submit my saved texts</button><button type="button" onClick={() => d.start(true)} className="inline-flex min-h-[44px] items-center rounded-full border border-almi-ink/15 px-6 text-sm font-semibold text-almi-ink">Start again ({minutes} min)</button></div>
    </section>
  );
  return (
    <div className="space-y-4">
      {!submitted && <div className="sticky top-20 z-10 flex items-center gap-3 rounded-2xl border border-almi-bg-peach bg-almi-paper/95 p-3 backdrop-blur"><span className="text-sm text-almi-text">{minutes} min (official time)</span><span className="font-display text-2xl font-bold text-almi-ink" data-testid="timer">{fmtClock(d.left)}</span></div>}
      {tasks.map((t) => {
        const opt = d.data.option[t.id] ?? t.payload.options?.[0]?.option ?? "";
        const text = d.data.text[t.id] ?? "";
        const o = t.payload.options?.find((x) => x.option === opt);
        return (
          <section key={t.id} className="space-y-3 rounded-2xl border border-almi-bg-peach bg-almi-paper p-4 sm:p-5">
            <h3 className="font-display text-base font-semibold text-almi-ink" lang="es">Tarea {t.payload.tarea}</h3>
            <TaskCard t={t} option={opt} setOption={submitted ? undefined : (v) => d.setData((x) => ({ ...x, option: { ...x.option, [t.id]: v } }))} />
            {!reviews[t.id] ? (
              <>
                <textarea value={text} onChange={(e) => { const v = e.target.value; d.setData((x) => ({ ...x, text: { ...x.text, [t.id]: v } })); }} rows={10} placeholder="Tu respuesta en español…" className="w-full rounded-xl border border-almi-bg-peach bg-almi-paper p-3 text-sm" />
                <WordCount text={text} min={o?.wordMin ?? t.payload.wordMin} max={o?.wordMax ?? t.payload.wordMax} />
              </>
            ) : (
              <>
                <p className="whitespace-pre-line rounded-xl bg-almi-bg px-3 py-2 text-sm text-almi-ink" lang="es">{text || "—"}</p>
                <ReviewView r={reviews[t.id]} />
                <AiFeedback t={t} text={text} option={opt} speaking={false} onFraction={(f) => setFr((x) => { const n = { ...x, [t.id]: f }; onFractions(n); return n; })} />
              </>
            )}
          </section>
        );
      })}
      {!submitted ? (
        <button type="button" disabled={busy} onClick={() => void submitAll()} data-testid="submit-writing" className="inline-flex min-h-[44px] items-center rounded-full bg-almi-coral px-6 text-sm font-semibold text-almi-ink disabled:opacity-60">{busy ? "Saving…" : "Submit writing"}</button>
      ) : (
        <button type="button" onClick={onNext} className="inline-flex min-h-[44px] items-center rounded-full bg-almi-coral px-6 text-sm font-semibold text-almi-ink">Go to Expresión e interacción orales →</button>
      )}
      {Object.keys(fr).length > 0 && <p className="text-xs text-almi-text-muted">AI feedback received for {Object.keys(fr).length} of {tasks.length} tareas.</p>}
    </div>
  );
}

export function MockRunner({ mockId, level, title, papers, writing, speaking, eieMinutes, prepMinutes }: { mockId: string; level: string; title: string; papers: { CL: Paper; CA: Paper }; writing: TaskRow[]; speaking: TaskRow[]; eieMinutes: number; prepMinutes: number }) {
  const key = `almispanish:mock:${mockId}`;
  const [st, setSt] = useState<State | null>(null);
  const [asked, setAsked] = useState<"none" | "ask" | "go">("none");
  // a comprehension prueba finished (or restarted) in this page view shows its runner; one finished earlier shows its score
  const [justDone, setJustDone] = useState<Set<string>>(new Set());
  useEffect(() => {
    try { const s = JSON.parse(localStorage.getItem(key) ?? "null") as State | null; if (s && s.v === 1) { setSt(s); setAsked("ask"); return; } } catch { /* ignore */ }
    setSt({ v: 1, section: "CL" }); setAsked("go");
  }, [key]);
  const save = (f: (s: State) => State) => setSt((s) => { const n = f(s ?? { v: 1, section: "CL" }); try { localStorage.setItem(key, JSON.stringify(n)); } catch { /* ignore */ } return n; });
  if (!st) return <p className="text-sm text-almi-text-muted">Loading…</p>;

  const scores: MockScores = { CL: st.CL ?? null, CA: st.CA ?? null, EIE: avg(st.EIE, writing.length), EIO: avg(st.EIO, speaking.length) };
  const v = mockVerdict(scores);

  if (asked === "ask") return (
    <section className="space-y-3 rounded-2xl border border-almi-bg-peach bg-almi-paper p-5" data-testid="mock-ask">
      <h2 className="font-display text-lg font-semibold text-almi-ink">You have this mock in progress</h2>
      <p className="text-sm text-almi-text">Current section: {NAME[st.section]}. Done: {ORDER.filter((s) => st[s] !== undefined).map((s) => NAME[s]).join(", ") || "nothing yet"}.</p>
      <div className="flex flex-wrap gap-3">
        <button type="button" onClick={() => setAsked("go")} data-testid="mock-resume" className="inline-flex min-h-[44px] items-center rounded-full bg-almi-coral px-6 text-sm font-semibold text-almi-ink">Resume</button>
        <button type="button" onClick={() => { for (const k of Object.keys(localStorage)) if (k.includes(mockId) || [papers.CL.id, papers.CA.id].some((id) => k.endsWith(id))) localStorage.removeItem(k); const n: State = { v: 1, section: "CL" }; localStorage.setItem(key, JSON.stringify(n)); setSt(n); setAsked("go"); }} data-testid="mock-new" className="inline-flex min-h-[44px] items-center rounded-full border border-almi-ink/15 px-6 text-sm font-semibold text-almi-ink">Start new</button>
      </div>
    </section>
  );

  const idx = ORDER.indexOf(st.section);
  const next = () => save((s) => ({ ...s, section: ORDER[Math.min(ORDER.length - 1, idx + 1)] }));
  return (
    <div className="space-y-6">
      <ol className="grid grid-cols-2 gap-2 sm:grid-cols-4" aria-label="Pruebas">
        {ORDER.map((s, i) => (
          <li key={s}>
            <button type="button" onClick={() => save((x) => ({ ...x, section: s }))} className={`w-full rounded-xl border px-3 py-2 text-left text-xs ${st.section === s ? "border-almi-coral bg-almi-coral/10" : "border-almi-bg-peach bg-almi-paper"}`}>
              <span className="block font-semibold text-almi-ink">{i + 1}. {NAME[s]}</span>
              <span className="text-almi-text-muted">{v.pruebas[s] != null ? `${v.pruebas[s]} / 25` : "not scored"}</span>
            </button>
          </li>
        ))}
      </ol>

      <h2 className="font-display text-xl font-semibold text-almi-ink" lang="es">{NAME[st.section]}</h2>
      {st.section === "CL" && (st.CL && !justDone.has("CL") ? (
        <div className="space-y-3 rounded-2xl border border-almi-bg-peach bg-almi-paper p-5" data-testid="section-done-CL">
          <p className="text-sm text-almi-text">Done: {st.CL.points} / {st.CL.max} correct = {to25(st.CL)} / 25 (estimate).</p>
          <div className="flex flex-wrap gap-3">
            <button type="button" onClick={next} className="inline-flex min-h-[44px] items-center rounded-full bg-almi-coral px-6 text-sm font-semibold text-almi-ink">Go to Comprensión auditiva →</button>
            <button type="button" onClick={() => { setJustDone((j) => new Set([...j, "CL"])); save((x) => ({ ...x, CL: undefined })); }} className="inline-flex min-h-[44px] items-center rounded-full border border-almi-ink/15 px-6 text-sm font-semibold text-almi-ink">Take this prueba again</button>
          </div>
        </div>
      ) : (
        <><TestRunner key={papers.CL.id} itemId={papers.CL.id} payload={papers.CL.payload} minutes={papers.CL.minutes} scoreLabel="AlmiSpanish practice estimate, not an official score" onDone={(d) => { setJustDone((j) => new Set([...j, "CL"])); save((s) => ({ ...s, CL: { points: d.points, max: d.max } })); }} />{st.CL && <button type="button" onClick={next} className="inline-flex min-h-[44px] items-center rounded-full bg-almi-coral px-6 text-sm font-semibold text-almi-ink">Go to Comprensión auditiva →</button>}</>
      ))}
      {st.section === "CA" && (st.CA && !justDone.has("CA") ? (
        <div className="space-y-3 rounded-2xl border border-almi-bg-peach bg-almi-paper p-5" data-testid="section-done-CA">
          <p className="text-sm text-almi-text">Done: {st.CA.points} / {st.CA.max} correct = {to25(st.CA)} / 25 (estimate).</p>
          <div className="flex flex-wrap gap-3">
            <button type="button" onClick={next} className="inline-flex min-h-[44px] items-center rounded-full bg-almi-coral px-6 text-sm font-semibold text-almi-ink">Go to Expresión e interacción escritas →</button>
            <button type="button" onClick={() => { setJustDone((j) => new Set([...j, "CA"])); save((x) => ({ ...x, CA: undefined })); }} className="inline-flex min-h-[44px] items-center rounded-full border border-almi-ink/15 px-6 text-sm font-semibold text-almi-ink">Take this prueba again</button>
          </div>
        </div>
      ) : (
        <><TestRunner key={papers.CA.id} itemId={papers.CA.id} payload={papers.CA.payload} minutes={papers.CA.minutes} scoreLabel="AlmiSpanish practice estimate, not an official score" onDone={(d) => { setJustDone((j) => new Set([...j, "CA"])); save((s) => ({ ...s, CA: { points: d.points, max: d.max } })); }} />{st.CA && <button type="button" onClick={next} className="inline-flex min-h-[44px] items-center rounded-full bg-almi-coral px-6 text-sm font-semibold text-almi-ink">Go to Expresión e interacción escritas →</button>}</>
      ))}
      {st.section === "EIE" && <Writing mockId={mockId} minutes={eieMinutes} tasks={writing} onFractions={(f) => save((s) => ({ ...s, EIE: f }))} onNext={next} />}
      {st.section === "EIO" && <SpeakingSim simKey={`mock-${mockId}`} level={level} prepMinutes={prepMinutes} tasks={speaking} onFractions={(f) => save((s) => ({ ...s, EIO: f }))} />}

      <section className="rounded-2xl border border-almi-bg-peach bg-almi-paper p-5" data-testid="mock-verdict">
        <p className="text-xs font-semibold uppercase tracking-wide text-almi-text-muted">{v.label}</p>
        <p className="mt-2 font-display text-2xl font-bold text-almi-ink" data-testid="verdict">{title}: {v.verdict}</p>
        <p className="mt-1 text-sm text-almi-text">{v.reason}</p>
        <ul className="mt-3 grid gap-2 sm:grid-cols-2">
          {v.groups.map((g) => (
            <li key={g.name} className="rounded-xl bg-almi-bg px-3 py-2 text-sm">
              <span className="font-semibold text-almi-ink">{g.name}</span> · <span className="text-almi-text" lang="es">{g.parts}</span>
              <span className="block font-semibold text-almi-ink">{g.points == null ? "not complete" : `${g.points} / 50`} <span className="font-normal text-almi-text-muted">(needs ≥ {g.floor})</span></span>
            </li>
          ))}
        </ul>
        <p className="mt-2 text-xs text-almi-text-muted">Comprehension: correct × 25 ÷ items. Writing and speaking: the AI feedback estimate on the band scale, averaged over the tareas, × 25 (only when every tarea of the prueba has AI feedback).</p>
      </section>
    </div>
  );
}
