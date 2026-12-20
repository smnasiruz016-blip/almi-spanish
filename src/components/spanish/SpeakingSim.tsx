"use client";

// RR-481 gap 5 · the speaking exam simulator. One PREP timer for the level (A1 10, A2 12, B1 15, B2 20, C1 20, C2 30 minutes; the
// clock survives a reload), with the task cards of the prepared tareas and a notes box; then each tarea with its own SPEAKING clock.
// The learner can record each answer in the browser to listen back (the recording stays on this device: nothing is uploaded),
// writes down what they said, and submits: the models appear (after submit only) and the transcript can go to the EXISTING AI
// feedback (Pro, or the free-trial use). No new AI service is called by this page.

import { useEffect, useRef, useState } from "react";
import { AiFeedback, ReviewView, submitTask, TaskCard, type TaskRow } from "./MockTask";
import type { MockTaskReview } from "@/lib/rr481/task-view";
import { fmtClock, useDeadline } from "./useDeadline";

function Recorder() {
  const [state, setState] = useState<"idle" | "rec" | "done" | "denied" | "none">("idle");
  const [url, setUrl] = useState<string | null>(null);
  const rec = useRef<MediaRecorder | null>(null);
  const chunks = useRef<Blob[]>([]);
  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);
  async function startRec() {
    if (typeof MediaRecorder === "undefined" || !navigator.mediaDevices?.getUserMedia) { setState("none"); return; }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const r = new MediaRecorder(stream);
      chunks.current = [];
      r.ondataavailable = (e) => chunks.current.push(e.data);
      r.onstop = () => { stream.getTracks().forEach((t) => t.stop()); setUrl(URL.createObjectURL(new Blob(chunks.current, { type: r.mimeType }))); setState("done"); };
      rec.current = r;
      r.start();
      setState("rec");
    } catch { setState("denied"); }
  }
  return (
    <div className="flex flex-wrap items-center gap-3">
      {state !== "rec" ? (
        <button type="button" onClick={startRec} className="inline-flex min-h-[40px] items-center rounded-full border border-almi-ink/20 px-4 text-sm font-semibold text-almi-ink">● {state === "done" ? "Record again" : "Record (stays on this device)"}</button>
      ) : (
        <button type="button" onClick={() => rec.current?.stop()} className="inline-flex min-h-[40px] items-center rounded-full bg-almi-coral px-4 text-sm font-semibold text-almi-ink">■ Stop</button>
      )}
      {url && <audio controls src={url} className="h-10" />}
      {state === "denied" && <span className="text-xs text-almi-coral-text">Microphone not allowed. You can still speak aloud and type what you said.</span>}
      {state === "none" && <span className="text-xs text-almi-text-muted">This browser cannot record. Speak aloud and type what you said.</span>}
    </div>
  );
}

function SpeakTarea({ t, onFraction, onDone }: { t: TaskRow; onFraction?: (f: number) => void; onDone?: () => void }) {
  const p = t.payload;
  const secs = p.speakSeconds ?? 180;
  const [left, setLeft] = useState(secs);
  const [running, setRunning] = useState(false);
  const [text, setText] = useState("");
  const [option, setOption] = useState(p.options?.[0]?.option ?? "");
  const [review, setReview] = useState<MockTaskReview | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => setLeft((s) => { if (s <= 1) { setRunning(false); return 0; } return s - 1; }), 1000);
    return () => clearInterval(id);
  }, [running]);
  return (
    <section className="space-y-3 rounded-2xl border border-almi-bg-peach bg-almi-paper p-4 sm:p-5" data-testid={`speak-${t.id}`}>
      <h3 className="font-display text-base font-semibold text-almi-ink" lang="es">Tarea {p.tarea}{p.durationMin ? ` · ${p.durationMin} min` : ""}{p.prepared === false ? " · sin preparación" : ""}</h3>
      <TaskCard t={t} option={option} setOption={review ? undefined : setOption} />
      <div className="flex flex-wrap items-center gap-3 rounded-xl bg-almi-bg px-3 py-2">
        <span className="font-display text-2xl font-bold text-almi-ink" data-testid="speak-clock">{fmtClock(left)}</span>
        {!running && left === secs && <button type="button" onClick={() => setRunning(true)} className="inline-flex min-h-[40px] items-center rounded-full bg-almi-coral px-4 text-sm font-semibold text-almi-ink">Start speaking clock</button>}
        {running && <button type="button" onClick={() => setRunning(false)} className="text-sm font-semibold text-almi-ink underline">Pause</button>}
        {!running && left > 0 && left < secs && <button type="button" onClick={() => setRunning(true)} className="text-sm font-semibold text-almi-ink underline">Continue</button>}
        {left === 0 && <span className="text-sm font-semibold text-almi-coral-text">Time for this tarea is up.</span>}
      </div>
      <Recorder />
      {!review ? (
        <>
          <textarea value={text} onChange={(e) => setText(e.target.value)} rows={5} placeholder="Escriba lo que ha dicho (transcripción)…" className="w-full rounded-xl border border-almi-bg-peach bg-almi-paper p-3 text-sm" />
          <button type="button" disabled={busy} onClick={async () => { setBusy(true); const r = await submitTask(t.id, text, option, true); setBusy(false); if (r) { setReview(r); onDone?.(); } }} data-testid={`submit-${t.id}`} className="inline-flex min-h-[44px] items-center rounded-full bg-almi-coral px-6 text-sm font-semibold text-almi-ink disabled:opacity-60">
            {busy ? "Saving…" : "Submit and see the model"}
          </button>
        </>
      ) : (
        <>
          <ReviewView r={review} />
          <AiFeedback t={t} text={text} option={option} speaking onFraction={onFraction} />
        </>
      )}
    </section>
  );
}

export function SpeakingSim({ simKey, level, prepMinutes, tasks, onFractions }: { simKey: string; level: string; prepMinutes: number; tasks: TaskRow[]; onFractions?: (f: Record<string, number>) => void }) {
  const prep = useDeadline<{ notes: string; started: boolean }>(`speak:${simKey}:prep`, prepMinutes * 60, { notes: "", started: false }, { autostart: false });
  const [speaking, setSpeaking] = useState(false);
  const [fr, setFr] = useState<Record<string, number>>({});
  const prepared = tasks.filter((t) => t.payload.prepared !== false);
  const goSpeak = () => { prep.finish(); setSpeaking(true); };
  useEffect(() => { if (prep.phase === "running" && prep.left === 0) goSpeak(); });

  if (speaking) {
    return (
      <div className="space-y-4" data-testid="speak-phase">
        <p className="text-sm text-almi-text">Speak each tarea aloud within its clock (in the exam the interviewer keeps the time). Your notes: you may look at them, not read them out.</p>
        {prep.data.notes && <p className="whitespace-pre-line rounded-xl border border-almi-bg-peach bg-almi-bg px-3 py-2 text-sm text-almi-ink">{prep.data.notes}</p>}
        {tasks.map((t) => <SpeakTarea key={t.id} t={t} onFraction={(f) => setFr((o) => { const n = { ...o, [t.id]: f }; onFractions?.(n); return n; })} />)}
        {Object.keys(fr).length > 0 && <p className="text-xs text-almi-text-muted">AI feedback received for {Object.keys(fr).length} of {tasks.length} tareas.</p>}
      </div>
    );
  }
  if (prep.phase === "ask-expired") {
    return (
      <section className="space-y-3 rounded-2xl border border-almi-coral/40 bg-almi-paper p-5" data-testid="ask-expired">
        <h2 className="font-display text-lg font-semibold text-almi-ink">Your preparation time ran out while you were away</h2>
        <div className="flex flex-wrap gap-3">
          <button type="button" onClick={() => { prep.start(false); goSpeak(); }} className="inline-flex min-h-[44px] items-center rounded-full bg-almi-coral px-6 text-sm font-semibold text-almi-ink">Go to the speaking part</button>
          <button type="button" onClick={() => prep.start(true)} className="inline-flex min-h-[44px] items-center rounded-full border border-almi-ink/15 px-6 text-sm font-semibold text-almi-ink">Start the preparation again ({prepMinutes} min)</button>
        </div>
      </section>
    );
  }
  if (prep.phase !== "running") {
    const resume = prep.saved && prep.saved.deadline > Date.now();
    return (
      <section className="space-y-3 rounded-2xl border border-almi-bg-peach bg-almi-paper p-5" data-testid="prep-start">
        <h2 className="font-display text-lg font-semibold text-almi-ink">Expresión e interacción orales · DELE {level}</h2>
        <p className="text-sm text-almi-text">Preparation: <strong data-testid="prep-minutes">{prepMinutes} minutes</strong> for the prepared tareas ({prepared.map((t) => t.payload.tarea).join(", ") || "none"}), then {tasks.length} tareas, each with its own speaking clock.</p>
        <div className="flex flex-wrap gap-3">
          {resume && <button type="button" onClick={() => prep.start(false)} className="inline-flex min-h-[44px] items-center rounded-full bg-almi-coral px-6 text-sm font-semibold text-almi-ink">Resume preparation</button>}
          <button type="button" onClick={() => prep.start(true)} data-testid="start-prep" className={`inline-flex min-h-[44px] items-center rounded-full px-6 text-sm font-semibold text-almi-ink ${resume ? "border border-almi-ink/15" : "bg-almi-coral"}`}>{resume ? "Start new" : "Start the preparation"}</button>
        </div>
      </section>
    );
  }
  return (
    <div className="space-y-4" data-testid="prep-phase">
      <div className="sticky top-20 z-10 flex flex-wrap items-center gap-3 rounded-2xl border border-almi-bg-peach bg-almi-paper/95 p-3 backdrop-blur">
        <span className="text-sm text-almi-text">Preparation</span>
        <span className="font-display text-2xl font-bold text-almi-ink" data-testid="prep-clock">{fmtClock(prep.left)}</span>
        <button type="button" onClick={goSpeak} className="ml-auto inline-flex min-h-[40px] items-center rounded-full bg-almi-coral px-4 text-sm font-semibold text-almi-ink">I am ready: start speaking</button>
      </div>
      {prepared.map((t) => (
        <section key={t.id} className="rounded-2xl border border-almi-bg-peach bg-almi-paper p-4"><h3 className="mb-2 font-display text-base font-semibold text-almi-ink" lang="es">Tarea {t.payload.tarea}</h3><TaskCard t={t} option="" /></section>
      ))}
      <label className="block text-sm font-semibold text-almi-ink">Your notes (a plan, key words)
        <textarea value={prep.data.notes} onChange={(e) => { const v = e.target.value; prep.setData((d) => ({ ...d, notes: v })); }} rows={6} className="mt-1 w-full rounded-xl border border-almi-bg-peach bg-almi-paper p-3 text-sm font-normal" />
      </label>
    </div>
  );
}
