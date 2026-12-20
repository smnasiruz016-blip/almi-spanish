"use client";

// RR-481 · one Expresión e interacción tarea of a full mock: the task (never its model), the learner's text or the transcript of
// what they said, then — after submit only — the two model answers (or the model performance / dialogue), the notes and a
// recording's transcript. The AI feedback is the EXISTING step (/api/spanish/submit, Pro or the free-trial use), asked for
// separately; its estimate (a fraction) is what the mock verdict uses for this prueba.

import { useState } from "react";
import type { ClientMockTask, MockTaskReview } from "@/lib/rr481/task-view";
import { packWords } from "@/lib/rr425/pack-answer";
import { Result, type Feedback, type SkillEstimate } from "./Result";

export type TaskRow = { id: string; title: string; examId: string; payload: ClientMockTask };

export function TaskCard({ t, option, setOption }: { t: TaskRow; option: string; setOption?: (o: string) => void }) {
  const p = t.payload;
  return (
    <div className="space-y-3">
      <p className="text-sm italic text-almi-text" lang="es">{p.instructions}</p>
      {p.situation && p.situation !== p.instructions && <p className="whitespace-pre-line text-sm text-almi-ink" lang="es">{p.situation}</p>}
      {p.input && p.input !== p.situation && <div className="whitespace-pre-line rounded-xl border border-almi-bg-peach bg-almi-bg px-3 py-3 text-sm text-almi-ink" lang="es">{p.input}</div>}
      {p.audio && <AudioOnce itemId={t.id} plays={p.audio.plays} />}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {p.image && <img src={p.image} alt={p.imageAlt ?? "Dibujo original"} className="w-full max-w-xl rounded-xl border border-almi-bg-peach bg-white" />}
      {p.points && p.points.length > 0 && <ul className="list-disc pl-5 text-sm text-almi-text" lang="es">{p.points.map((x) => <li key={x}>{x}</li>)}</ul>}
      {p.options && p.options.length > 0 && (
        <div className="grid gap-3 sm:grid-cols-2">
          {p.options.map((o) => (
            <label key={o.option} className={`block cursor-pointer space-y-2 rounded-xl border p-3 ${option === o.option ? "border-almi-coral ring-2 ring-almi-coral/30" : "border-almi-bg-peach"}`}>
              <span className="flex items-center gap-2 text-sm font-semibold text-almi-ink">
                {setOption && <input type="radio" name={`opt-${t.id}`} checked={option === o.option} onChange={() => setOption(o.option)} />}
                Opción {o.option}
              </span>
              {o.prompt && <span className="block whitespace-pre-line text-sm text-almi-ink" lang="es">{o.prompt}</span>}
              {o.input && <span className="block whitespace-pre-line rounded-lg bg-almi-bg px-2 py-2 text-sm text-almi-ink" lang="es">{o.input}</span>}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {o.chart && <img src={o.chart} alt="Gráfico con datos ficticios para la práctica" className="w-full rounded-lg border border-almi-bg-peach bg-white" />}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {o.image && <img src={o.image} alt="Dibujo original de la escena (no es una persona real)" className="w-full rounded-lg border border-almi-bg-peach bg-white" />}
              {o.points && <ul className="list-disc pl-5 text-sm text-almi-text" lang="es">{o.points.map((x) => <li key={x}>{x}</li>)}</ul>}
            </label>
          ))}
        </div>
      )}
      {p.questions && p.questions.length > 0 && (
        <div className="text-sm text-almi-text" lang="es"><span className="font-semibold">Preguntas del entrevistador:</span> {p.questions.join(" ")}</div>
      )}
    </div>
  );
}

function AudioOnce({ itemId, plays }: { itemId: string; plays: number }) {
  const [used, setUsed] = useState(0);
  const [err, setErr] = useState(false);
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-xl border border-almi-bg-peach bg-almi-bg px-3 py-2">
      <button type="button" disabled={used >= plays} onClick={async () => { try { const a = new Audio(`/api/spanish/audio/${itemId}`); await a.play(); setUsed((n) => n + 1); } catch { setErr(true); } }} className="inline-flex min-h-[40px] items-center rounded-full bg-almi-coral px-4 text-sm font-semibold text-almi-ink disabled:opacity-50">▶ Escuchar</button>
      <span className="text-xs text-almi-text-muted">{Math.max(0, plays - used)} of {plays} plays left</span>
      {err && <span className="text-xs text-almi-coral-text">Audio unavailable.</span>}
    </div>
  );
}

export function ReviewView({ r }: { r: MockTaskReview }) {
  return (
    <div className="space-y-3 rounded-xl border border-almi-teal/30 bg-almi-paper p-4" data-testid="task-models">
      <p className="text-xs font-semibold uppercase tracking-wide text-almi-text-muted">AlmiSpanish model answers (examples), not official ratings</p>
      {r.transcript && (
        <details className="rounded-lg bg-almi-bg px-3 py-2"><summary className="cursor-pointer text-sm font-semibold text-almi-ink">Transcripción del audio</summary><p className="mt-2 whitespace-pre-line text-sm text-almi-ink" lang="es">{r.transcript}</p></details>
      )}
      {r.models.map((m, i) => (
        <div key={i} className="rounded-lg bg-almi-bg px-3 py-2">
          <p className="text-xs font-semibold text-almi-text-muted">{m.option ? `Opción ${m.option} · ` : ""}{m.level === "apto_alto" ? "Model: solid pass (band 3)" : m.level === "apto_justo" ? "Model: borderline pass (band 2)" : "Model"}</p>
          <p className="mt-1 whitespace-pre-line text-sm text-almi-ink" lang="es">{m.text}</p>
          {m.notes && <p className="mt-1 text-xs italic text-almi-text" lang="es">{m.notes}</p>}
        </div>
      ))}
      {r.modelDialogue && (
        <div className="rounded-lg bg-almi-bg px-3 py-2">
          <p className="text-xs font-semibold text-almi-text-muted">Model dialogue</p>
          {r.modelDialogue.map((l, i) => <p key={i} className="text-sm text-almi-ink" lang="es"><span className="font-semibold">{l.speaker}:</span> {l.text}</p>)}
        </div>
      )}
      {r.notes && <p className="text-xs italic text-almi-text" lang="es">{r.notes}</p>}
    </div>
  );
}

/** the separate, existing AI feedback step; reports the estimate fraction to the mock */
export function AiFeedback({ t, text, option, speaking, onFraction }: { t: TaskRow; text: string; option: string; speaking: boolean; onFraction?: (f: number) => void }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [res, setRes] = useState<{ estimate: SkillEstimate; feedback: Feedback } | null>(null);
  if (res) return <Result estimate={res.estimate} feedback={res.feedback} />;
  return (
    <div className="flex flex-wrap items-center gap-3">
      <button type="button" disabled={busy || !text.trim()} data-testid={`ai-${t.id}`} onClick={async () => {
        setBusy(true); setErr(null);
        try {
          const r = await fetch("/api/spanish/submit", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ itemId: t.id, examId: t.examId, response: speaking ? { transcript: text, option } : { text, option } }) });
          const d = await r.json();
          if (!r.ok) setErr(d.error ?? "AI feedback is not available."); else { setRes({ estimate: d.estimate, feedback: d.feedback ?? null }); onFraction?.(d.estimate.fraction); }
        } catch { setErr("Network error. Try again."); } finally { setBusy(false); }
      }} className="inline-flex min-h-[44px] items-center rounded-full border border-almi-coral/60 px-5 text-sm font-semibold text-almi-ink hover:bg-almi-coral/10 disabled:opacity-50">
        {busy ? "Scoring…" : "Get AI feedback (Pro, or your free-trial use)"}
      </button>
      {err && <span className="text-sm text-almi-coral-text">{err}</span>}
    </div>
  );
}

/** submit without AI: stores the attempt and returns the models (shown after submit only) */
export async function submitTask(itemId: string, text: string, option: string, speaking: boolean): Promise<MockTaskReview | null> {
  const r = await fetch("/api/spanish/mock/task", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ itemId, response: { ...(speaking ? { transcript: text } : { text }), ...(option ? { option } : {}) } }) });
  if (!r.ok) return null;
  return (await r.json()).review as MockTaskReview;
}

export function WordCount({ text, min, max }: { text: string; min?: number; max?: number }) {
  const n = packWords(text);
  return <p className="mt-1 text-xs text-almi-text-muted">{n} words{min ? ` · target ${min}–${max ?? min} words` : ""}</p>;
}
