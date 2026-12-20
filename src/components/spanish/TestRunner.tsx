"use client";

// RR-425 · one WHOLE test (DELE Comprensión de lectura or auditiva, DELE C2 Prueba 1, or the CCSE), every tarea in order, in its
// official shape, timed with the official time (the test submits itself when the time is up). The server sends a SANITIZED copy:
// no key, no "why", no listening script. Each recording has its own pre-rendered clip (free Edge voices), played as often as the
// official exam plays it. After submit the server returns the review: the learner's answer, the right answer and the why.
//
// RR-481 · the countdown standard: the DEADLINE (not a counter) is kept in this browser with the answers and the plays used, so a
// reload or a closed tab keeps the clock; coming back offers Resume or Start new; the section ends (and is submitted) at zero; and
// when the time ran out while the learner was away, an ask-first screen offers to submit the saved answers or start again (nothing
// is submitted without asking). Listening transcripts appear in the review after submit only. A CCSE question can be read aloud.
// Picture options (DELE A2 listening tarea 1) show original drawings.

import { useCallback, useEffect, useRef, useState } from "react";
import type { ClientItem, ClientTeil, ClientTest } from "@/lib/rr425/test";

type Review = { teile: { n: number; head: string; rows: { id: string; stem: string; your: string; correct: string; ok: boolean; why: string }[]; transcripts?: { title: string; body: string }[] }[]; correct: number; total: number };
type Estimate = { points: number; max: number; percent: number; label: string };
type Saved = { v: 1; deadline: number; answers: Record<string, string>; plays: Record<string, number>; startedAt: number };
export type TestDone = { points: number; max: number; itemId: string };

const storeKey = (itemId: string) => `almispanish:test:${itemId}`;
function readSaved(itemId: string): Saved | null {
  try {
    const s = JSON.parse(localStorage.getItem(storeKey(itemId)) ?? "null") as Saved | null;
    return s && s.v === 1 && typeof s.deadline === "number" ? s : null;
  } catch {
    return null;
  }
}
const writeSaved = (itemId: string, s: Saved) => { try { localStorage.setItem(storeKey(itemId), JSON.stringify(s)); } catch { /* private mode: the clock still runs on this page */ } };
const clearSaved = (itemId: string) => { try { localStorage.removeItem(storeKey(itemId)); } catch { /* ignore */ } };

function Player({ src, plays, used, onPlay, label }: { src: string; plays: number; used: number; onPlay: () => void; label?: string }) {
  const left = Math.max(0, plays - used);
  const [state, setState] = useState<"idle" | "loading" | "playing" | "error">("idle");
  const urlRef = useRef<string | null>(null);
  useEffect(() => () => { if (urlRef.current) URL.revokeObjectURL(urlRef.current); }, []);
  async function play() {
    if (left <= 0 || state === "playing" || state === "loading") return;
    setState("loading");
    try {
      if (!urlRef.current) {
        const res = await fetch(src);
        if (!res.ok) throw new Error("audio");
        urlRef.current = URL.createObjectURL(await res.blob());
      }
      const a = new Audio(urlRef.current);
      a.onended = () => setState("idle");
      a.onerror = () => setState("error");
      await a.play();
      onPlay();
      setState("playing");
    } catch {
      setState("error");
    }
  }
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-xl border border-almi-bg-peach bg-almi-bg px-3 py-2">
      <button type="button" onClick={play} disabled={left <= 0 || state === "playing" || state === "loading"} data-testid={`play-${src}`}
        className="inline-flex min-h-[40px] items-center rounded-full bg-almi-coral px-4 text-sm font-semibold text-almi-ink disabled:opacity-50">
        {state === "loading" ? "Loading…" : state === "playing" ? "Playing…" : label ?? "▶ Escuchar"}
      </button>
      {plays < 99 && (
        <span className="text-xs text-almi-text-muted">
          {left > 0 ? `${left} of ${plays} play${plays > 1 ? "s" : ""} left` : "No plays left"} · in the exam you hear this {plays === 1 ? "once" : "twice"}
        </span>
      )}
      {state === "error" && <span className="text-xs text-almi-coral-text">Audio unavailable.</span>}
    </div>
  );
}

function Field({ item, letters, value, onChange, readAloud }: { item: ClientItem; letters: string[]; value: string; onChange: (v: string) => void; readAloud?: string }) {
  const pictures = (item.options ?? []).some((o) => o.image);
  return (
    <div className="rounded-xl border border-almi-bg-peach bg-almi-paper px-3 py-3" data-item={item.id}>
      <p className="text-sm font-medium text-almi-ink" lang="es">{item.stem}</p>
      {readAloud && <div className="mt-2"><Player src={readAloud} plays={99} used={0} onPlay={() => {}} label="▶ Leer en voz alta" /></div>}
      {item.kind === "MC" ? (
        <div className={pictures ? "mt-2 grid grid-cols-3 gap-2" : "mt-2 flex flex-col gap-1.5"}>
          {(item.options ?? []).map((o) =>
            o.image ? (
              <label key={o.id} className={`flex cursor-pointer flex-col items-center gap-1 rounded-lg border p-1 ${value === o.id ? "border-almi-coral ring-2 ring-almi-coral/40" : "border-almi-bg-peach"}`}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={o.image} alt={o.text} className="aspect-[4/3] w-full rounded bg-white object-contain" />
                <span className="flex items-center gap-1 text-sm font-semibold text-almi-ink">
                  <input type="radio" name={item.id} value={o.id} checked={value === o.id} onChange={() => onChange(o.id)} aria-label={`${o.id}) ${o.text}`} />
                  {o.id})
                </span>
              </label>
            ) : (
              <label key={o.id} className="flex items-start gap-2 text-sm text-almi-text">
                <input type="radio" name={item.id} value={o.id} checked={value === o.id} onChange={() => onChange(o.id)} className="mt-1" />
                <span lang="es"><span className="font-semibold">{o.id})</span> {o.text}</span>
              </label>
            ),
          )}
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

function Part({ t, itemId, ccse, answers, set, plays, played }: { t: ClientTeil; itemId: string; ccse: boolean; answers: Record<string, string>; set: (id: string, v: string) => void; plays: Record<string, number>; played: (k: string) => void }) {
  const listFirst = t.ads.length > 0;
  const itemsFor = (i: number) => (listFirst ? [] : t.items.filter((it) => it.text === i));
  const loose = listFirst ? t.items : t.items.filter((it) => it.text < 0 || it.text >= t.texts.length);
  const fields = (list: ClientItem[]) => list.map((it) => <Field key={it.id} item={it} letters={t.letters} value={answers[it.id] ?? ""} onChange={(v) => set(it.id, v)} readAloud={ccse ? `/api/spanish/audio/${itemId}?teil=${t.n}&item=${it.id}` : undefined} />);
  return (
    <section className="rounded-2xl border border-almi-bg-peach bg-almi-paper p-4 sm:p-5" data-teil={t.n}>
      <h2 className="font-display text-base font-semibold text-almi-ink" lang="es">{t.head}</h2>
      {t.anweisung && <p className="mt-2 text-sm italic text-almi-text" lang="es">{t.anweisung}</p>}
      <div className="mt-4 space-y-4">
        {t.texts.map((x, i) => {
          const k = `${t.n}-${i}`;
          return (
            <div key={i} className="space-y-3">
              <div className="rounded-xl border border-almi-bg-peach bg-almi-bg px-3 py-3">
                <p className="text-sm font-semibold text-almi-ink" lang="es">{x.title}</p>
                {t.audio ? <div className="mt-2"><Player src={`/api/spanish/audio/${itemId}?teil=${t.n}&text=${i}`} plays={t.plays} used={plays[k] ?? 0} onPlay={() => played(k)} /></div> : <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-almi-ink" lang="es">{x.body}</p>}
              </div>
              {fields(itemsFor(i))}
            </div>
          );
        })}
        {t.ads.length > 0 && <ul className="space-y-2">{t.ads.map((a) => <li key={a.id} className="whitespace-pre-line rounded-xl border border-almi-bg-peach bg-almi-bg px-3 py-2 text-sm text-almi-ink" lang="es"><span className="font-semibold">{a.id})</span> {a.text}</li>)}</ul>}
        {fields(loose)}
      </div>
    </section>
  );
}

const fmt = (s: number) => `${Math.max(0, Math.floor(s / 60))}:${String(Math.max(0, s % 60)).padStart(2, "0")}`;

export function TestRunner({ itemId, payload, minutes, scoreLabel, onDone }: { itemId: string; payload: ClientTest; minutes: number; scoreLabel: string; onDone?: (d: TestDone) => void }) {
  const [phase, setPhase] = useState<"loading" | "ask-resume" | "ask-expired" | "running" | "result">("loading");
  const [saved, setSaved] = useState<Saved | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [plays, setPlays] = useState<Record<string, number>>({});
  const [deadline, setDeadline] = useState(0);
  const [startedAt, setStartedAt] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ review: Review; estimate: Estimate } | null>(null);
  const answersRef = useRef(answers);
  answersRef.current = answers;
  const total = payload.teile.reduce((n, t) => n + t.items.length, 0);
  const done = Object.values(answers).filter(Boolean).length;
  const ccse = payload.exam === "ccse";

  const start = useCallback((fresh: boolean) => {
    const s = readSaved(itemId);
    if (!fresh && s) {
      setAnswers(s.answers); setPlays(s.plays); setDeadline(s.deadline); setStartedAt(s.startedAt);
    } else {
      const t0 = Date.now();
      const n: Saved = { v: 1, deadline: t0 + minutes * 60_000, answers: {}, plays: {}, startedAt: t0 };
      writeSaved(itemId, n);
      setAnswers({}); setPlays({}); setDeadline(n.deadline); setStartedAt(t0);
    }
    setNow(Date.now());
    setPhase("running");
  }, [itemId, minutes]);

  // on load: a saved, unfinished attempt → ask (Resume / Start new), or, when its time ran out while away, the ask-first screen
  useEffect(() => {
    const s = readSaved(itemId);
    if (!s) { start(true); return; }
    setSaved(s);
    setPhase(s.deadline <= Date.now() ? "ask-expired" : "ask-resume");
  }, [itemId, start]);

  // keep the browser copy current
  useEffect(() => {
    if (phase !== "running") return;
    writeSaved(itemId, { v: 1, deadline, answers, plays, startedAt });
  }, [phase, itemId, deadline, answers, plays, startedAt]);

  const submit = useCallback(async (given?: Record<string, string>, spent?: number) => {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/spanish/test/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ itemId, response: { answers: Object.fromEntries(Object.entries(given ?? answersRef.current).filter(([, v]) => v)) }, timeSpentSeconds: spent ?? Math.round((Date.now() - startedAt) / 1000) }),
      });
      const data = await res.json();
      if (!res.ok) { setError(data.error ?? "Something went wrong. Try again."); setBusy(false); return; }
      clearSaved(itemId);
      setResult({ review: data.review, estimate: data.estimate });
      setPhase("result");
      onDone?.({ points: data.estimate.points, max: data.estimate.max, itemId });
      window.scrollTo({ top: 0 });
    } catch {
      setError("Network error. Try again.");
      setBusy(false);
    }
  }, [itemId, startedAt, onDone]);

  useEffect(() => {
    if (phase !== "running") return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [phase]);
  const left = Math.ceil((deadline - now) / 1000);
  // the section ends at zero: what is answered is submitted
  useEffect(() => { if (phase === "running" && left <= 0 && !busy) void submit(); }, [phase, left, busy, submit]);

  if (phase === "loading") return <p className="text-sm text-almi-text-muted">Loading…</p>;

  if (phase === "ask-resume" && saved) {
    return (
      <section className="space-y-3 rounded-2xl border border-almi-bg-peach bg-almi-paper p-5" data-testid="ask-resume">
        <h2 className="font-display text-lg font-semibold text-almi-ink">You have this test in progress</h2>
        <p className="text-sm text-almi-text">{Object.values(saved.answers).filter(Boolean).length} of {total} answered · <span data-testid="resume-left">{fmt(Math.ceil((saved.deadline - Date.now()) / 1000))}</span> left on the clock (it kept running while you were away).</p>
        <div className="flex flex-wrap gap-3">
          <button type="button" onClick={() => start(false)} data-testid="resume" className="inline-flex min-h-[44px] items-center rounded-full bg-almi-coral px-6 text-sm font-semibold text-almi-ink hover:bg-almi-coral-deep">Resume</button>
          <button type="button" onClick={() => start(true)} data-testid="start-new" className="inline-flex min-h-[44px] items-center rounded-full border border-almi-ink/15 px-6 text-sm font-semibold text-almi-ink">Start new (full time, empty answers)</button>
        </div>
      </section>
    );
  }

  if (phase === "ask-expired" && saved) {
    return (
      <section className="space-y-3 rounded-2xl border border-almi-coral/40 bg-almi-paper p-5" data-testid="ask-expired">
        <h2 className="font-display text-lg font-semibold text-almi-ink">The time ran out while you were away</h2>
        <p className="text-sm text-almi-text">Nothing has been submitted. You saved {Object.values(saved.answers).filter(Boolean).length} of {total} answers before the time ended.</p>
        <div className="flex flex-wrap gap-3">
          <button type="button" disabled={busy} onClick={() => { setStartedAt(saved.startedAt); void submit(saved.answers, Math.round((saved.deadline - saved.startedAt) / 1000)); }} data-testid="submit-saved" className="inline-flex min-h-[44px] items-center rounded-full bg-almi-coral px-6 text-sm font-semibold text-almi-ink hover:bg-almi-coral-deep disabled:opacity-60">Submit my saved answers</button>
          <button type="button" onClick={() => start(true)} data-testid="start-new" className="inline-flex min-h-[44px] items-center rounded-full border border-almi-ink/15 px-6 text-sm font-semibold text-almi-ink">Start again (full time)</button>
        </div>
        {error && <p className="text-sm text-almi-coral-text">{error}</p>}
      </section>
    );
  }

  if (phase === "result" && result) {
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
            {t.transcripts && t.transcripts.length > 0 && (
              <details className="mt-2 rounded-xl border border-almi-bg-peach bg-almi-bg px-4 py-3" data-testid={`transcripts-${t.n}`}>
                <summary className="cursor-pointer text-sm font-semibold text-almi-ink">Transcripción de los audios</summary>
                {t.transcripts.map((x, i) => (
                  <div key={i} className="mt-2">
                    <p className="text-xs font-semibold uppercase tracking-wide text-almi-text-muted" lang="es">{x.title}</p>
                    <p className="whitespace-pre-line text-sm text-almi-ink" lang="es">{x.body}</p>
                  </div>
                ))}
              </details>
            )}
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-5" data-testid="test-runner">
      <p className="text-sm text-almi-text">
        {payload.teile.length} tareas · {total} items · {minutes} minutes (the official time). One point per item; your answers are checked when you submit or when
        the time is up. Your answers and the clock are kept in this browser if you reload or leave.
      </p>
      {payload.teile.map((t) => <Part key={t.n} t={t} itemId={itemId} ccse={ccse} answers={answers} set={(id, v) => setAnswers((a) => ({ ...a, [id]: v }))} plays={plays} played={(k) => setPlays((p) => ({ ...p, [k]: (p[k] ?? 0) + 1 }))} />)}
      <div className="sticky bottom-0 flex flex-wrap items-center gap-3 rounded-2xl border border-almi-bg-peach bg-almi-paper/95 p-4 backdrop-blur">
        <button type="button" onClick={() => void submit()} disabled={busy} data-testid="submit-test" className="inline-flex min-h-[44px] items-center justify-center rounded-full bg-almi-coral px-6 py-3 text-sm font-semibold text-almi-ink hover:bg-almi-coral-deep disabled:opacity-60">
          {busy ? "Checking…" : "Submit answers"}
        </button>
        <span className="text-sm text-almi-text-muted">{done} of {total} answered · <span data-testid="timer">{fmt(left)}</span> left</span>
        {error && <span className="text-sm text-almi-coral-text">{error}</span>}
      </div>
    </div>
  );
}
