"use client";

// RR-425 · one WHOLE test (DELE Comprensión de lectura or auditiva, DELE C2 Prueba 1, or the CCSE), every tarea in order, in its
// official shape, timed with the official time (the test submits itself when the time is up). The server sends a SANITIZED copy:
// no key, no "why", no listening script. Each recording has its own pre-rendered clip (free Edge voices), played as often as the
// official exam plays it. After submit the server returns the review: the learner's answer, the right answer and the why.

import { useCallback, useEffect, useRef, useState } from "react";
import type { ClientItem, ClientTeil, ClientTest } from "@/lib/rr425/test";

type Review = { teile: { n: number; head: string; rows: { id: string; stem: string; your: string; correct: string; ok: boolean; why: string }[] }[]; correct: number; total: number };
type Estimate = { points: number; max: number; percent: number; label: string };

function Player({ itemId, teil, text, plays }: { itemId: string; teil: number; text: number; plays: number }) {
  const [left, setLeft] = useState(plays);
  const [state, setState] = useState<"idle" | "loading" | "playing" | "error">("idle");
  const urlRef = useRef<string | null>(null);
  useEffect(() => () => { if (urlRef.current) URL.revokeObjectURL(urlRef.current); }, []);
  async function play() {
    if (left <= 0 || state === "playing" || state === "loading") return;
    setState("loading");
    try {
      if (!urlRef.current) {
        const res = await fetch(`/api/spanish/audio/${itemId}?teil=${teil}&text=${text}`);
        if (!res.ok) throw new Error("audio");
        urlRef.current = URL.createObjectURL(await res.blob());
      }
      const a = new Audio(urlRef.current);
      a.onended = () => setState("idle");
      a.onerror = () => setState("error");
      await a.play();
      setLeft((n) => n - 1);
      setState("playing");
    } catch {
      setState("error");
    }
  }
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-xl border border-almi-bg-peach bg-almi-bg px-3 py-2">
      <button type="button" onClick={play} disabled={left <= 0 || state === "playing" || state === "loading"} data-testid={`play-${teil}-${text}`}
        className="inline-flex min-h-[40px] items-center rounded-full bg-almi-coral px-4 text-sm font-semibold text-almi-ink disabled:opacity-50">
        {state === "loading" ? "Loading…" : state === "playing" ? "Playing…" : "▶ Escuchar"}
      </button>
      <span className="text-xs text-almi-text-muted">
        {left > 0 ? `${left} of ${plays} play${plays > 1 ? "s" : ""} left` : "No plays left"} · in the exam you hear this {plays === 1 ? "once" : "twice"}
      </span>
      {state === "error" && <span className="text-xs text-almi-coral-text">Audio unavailable.</span>}
    </div>
  );
}

function Field({ item, letters, value, onChange }: { item: ClientItem; letters: string[]; value: string; onChange: (v: string) => void }) {
  return (
    <div className="rounded-xl border border-almi-bg-peach bg-almi-paper px-3 py-3" data-item={item.id}>
      <p className="text-sm font-medium text-almi-ink" lang="es">{item.stem}</p>
      {item.kind === "MC" ? (
        <div className="mt-2 flex flex-col gap-1.5">
          {(item.options ?? []).map((o) => (
            <label key={o.id} className="flex items-start gap-2 text-sm text-almi-text">
              <input type="radio" name={item.id} value={o.id} checked={value === o.id} onChange={() => onChange(o.id)} className="mt-1" />
              <span lang="es"><span className="font-semibold">{o.id})</span> {o.text}</span>
            </label>
          ))}
        </div>
      ) : (
        <select value={value} onChange={(e) => onChange(e.target.value)} aria-label={`Respuesta: ${item.stem}`} className="mt-2 min-h-[40px] rounded-lg border border-almi-bg-peach bg-almi-paper px-3 text-sm">
          <option value="">Elija una letra</option>
          {letters.map((l) => <option key={l} value={l}>{l}</option>)}
        </select>
      )}
    </div>
  );
}

function Part({ t, itemId, answers, set }: { t: ClientTeil; itemId: string; answers: Record<string, string>; set: (id: string, v: string) => void }) {
  const listFirst = t.ads.length > 0;
  const itemsFor = (i: number) => (listFirst ? [] : t.items.filter((it) => it.text === i));
  const loose = listFirst ? t.items : t.items.filter((it) => it.text < 0 || it.text >= t.texts.length);
  const fields = (list: ClientItem[]) => list.map((it) => <Field key={it.id} item={it} letters={t.letters} value={answers[it.id] ?? ""} onChange={(v) => set(it.id, v)} />);
  return (
    <section className="rounded-2xl border border-almi-bg-peach bg-almi-paper p-4 sm:p-5" data-teil={t.n}>
      <h2 className="font-display text-base font-semibold text-almi-ink" lang="es">{t.head}</h2>
      {t.anweisung && <p className="mt-2 text-sm italic text-almi-text" lang="es">{t.anweisung}</p>}
      <div className="mt-4 space-y-4">
        {t.texts.map((x, i) => (
          <div key={i} className="space-y-3">
            <div className="rounded-xl border border-almi-bg-peach bg-almi-bg px-3 py-3">
              <p className="text-sm font-semibold text-almi-ink" lang="es">{x.title}</p>
              {t.audio ? <div className="mt-2"><Player itemId={itemId} teil={t.n} text={i} plays={t.plays} /></div> : <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-almi-ink" lang="es">{x.body}</p>}
            </div>
            {fields(itemsFor(i))}
          </div>
        ))}
        {t.ads.length > 0 && <ul className="space-y-2">{t.ads.map((a) => <li key={a.id} className="whitespace-pre-line rounded-xl border border-almi-bg-peach bg-almi-bg px-3 py-2 text-sm text-almi-ink" lang="es"><span className="font-semibold">{a.id})</span> {a.text}</li>)}</ul>}
        {fields(loose)}
      </div>
    </section>
  );
}

export function TestRunner({ itemId, payload, minutes, scoreLabel }: { itemId: string; payload: ClientTest; minutes: number; scoreLabel: string }) {
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ review: Review; estimate: Estimate } | null>(null);
  const [left, setLeft] = useState(minutes * 60);
  const startedAt = useState(() => Date.now())[0];
  const answersRef = useRef(answers);
  answersRef.current = answers;
  const total = payload.teile.reduce((n, t) => n + t.items.length, 0);
  const done = Object.values(answers).filter(Boolean).length;
  const set = (id: string, v: string) => setAnswers((a) => ({ ...a, [id]: v }));

  const submit = useCallback(async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/spanish/test/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ itemId, response: { answers: Object.fromEntries(Object.entries(answersRef.current).filter(([, v]) => v)) }, timeSpentSeconds: Math.round((Date.now() - startedAt) / 1000) }),
      });
      const data = await res.json();
      if (!res.ok) { setError(data.error ?? "Something went wrong. Try again."); setBusy(false); return; }
      setResult({ review: data.review, estimate: data.estimate });
      window.scrollTo({ top: 0 });
    } catch {
      setError("Network error. Try again.");
      setBusy(false);
    }
  }, [itemId, startedAt]);

  useEffect(() => {
    if (result) return;
    const id = setInterval(() => setLeft((s) => s - 1), 1000);
    return () => clearInterval(id);
  }, [result]);
  useEffect(() => { if (left <= 0 && !result && !busy) void submit(); }, [left, result, busy, submit]);

  if (result) {
    const { review, estimate } = result;
    return (
      <div className="space-y-5" data-testid="test-review">
        <section className="rounded-2xl border border-almi-bg-peach bg-almi-paper p-5">
          <p className="text-xs font-semibold uppercase tracking-wide text-almi-text-muted" data-testid="score-label">{scoreLabel}</p>
          <p className="mt-2 font-display text-3xl font-bold text-almi-ink" data-testid="test-score">{estimate.points} / {estimate.max} <span className="text-lg font-semibold text-almi-text-muted">({estimate.percent}%)</span></p>
          <p className="mt-1 text-sm text-almi-text-muted">One point per item. This is not the official scoring of the exam, not an APTO / NO APTO result and not a CEFR level.</p>
        </section>
        <h2 className="font-display text-lg font-semibold text-almi-ink">Answer review · {review.correct}/{review.total} correct</h2>
        {review.teile.map((t) => (
          <div key={t.n}>
            <h3 className="text-sm font-semibold text-almi-ink" lang="es">{t.head} · {t.rows.filter((r) => r.ok).length}/{t.rows.length}</h3>
            <ul className="mt-2 space-y-2">
              {t.rows.map((r) => (
                <li key={r.id} className="rounded-xl border border-almi-bg-peach bg-almi-paper px-4 py-3">
                  <p className="text-sm font-medium text-almi-ink" lang="es"><span aria-hidden className={r.ok ? "text-almi-teal" : "text-almi-coral-deep"}>{r.ok ? "✓ " : "✗ "}</span>{r.stem}</p>
                  <p className="mt-1 text-sm text-almi-text">Your answer: <span lang="es" className={r.ok ? "text-almi-teal-text" : "text-almi-coral-text"}>{r.your}</span></p>
                  <p className="text-sm text-almi-text">Right answer: <span lang="es" className="font-medium text-almi-ink">{r.correct}</span></p>
                  <p className="mt-1 text-sm text-almi-text-muted" lang="es"><span className="font-semibold">Por qué:</span> {r.why}</p>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    );
  }

  const mm = Math.max(0, Math.floor(left / 60)), ss = Math.max(0, left % 60);
  return (
    <div className="space-y-5" data-testid="test-runner">
      <p className="text-sm text-almi-text">
        {payload.teile.length} tareas · {total} items · {minutes} minutes (the official time). One point per item; your answers are checked when you submit or when
        the time is up.
      </p>
      {payload.teile.map((t) => <Part key={t.n} t={t} itemId={itemId} answers={answers} set={set} />)}
      <div className="sticky bottom-0 flex flex-wrap items-center gap-3 rounded-2xl border border-almi-bg-peach bg-almi-paper/95 p-4 backdrop-blur">
        <button type="button" onClick={() => void submit()} disabled={busy} data-testid="submit-test" className="inline-flex min-h-[44px] items-center justify-center rounded-full bg-almi-coral px-6 py-3 text-sm font-semibold text-almi-ink hover:bg-almi-coral-deep disabled:opacity-60">
          {busy ? "Checking…" : "Submit answers"}
        </button>
        <span className="text-sm text-almi-text-muted">{done} of {total} answered · <span data-testid="timer">{mm}:{String(ss).padStart(2, "0")}</span> left</span>
        {error && <span className="text-sm text-almi-coral-text">{error}</span>}
      </div>
    </div>
  );
}
