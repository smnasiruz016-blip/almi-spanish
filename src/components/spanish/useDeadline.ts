"use client";

// RR-481 · the countdown standard, for a timed section that is not a whole test (writing, speaking prep): a DEADLINE kept in this
// browser (a reload keeps the clock), "Resume / Start new" when a saved section is found, the ask-first state when the time ran out
// while the learner was away, and a tick that reaches zero exactly once.
import { useCallback, useEffect, useState } from "react";

export type DeadlineState<T> = {
  phase: "loading" | "ask-resume" | "ask-expired" | "running" | "over";
  left: number;
  data: T;
  setData: (f: (d: T) => T) => void;
  start: (fresh: boolean) => void;
  finish: () => void;
  saved: { deadline: number; data: T } | null;
};

export function useDeadline<T>(key: string, seconds: number, empty: T, opts?: { autostart?: boolean }): DeadlineState<T> {
  const k = `almispanish:section:${key}`;
  const [phase, setPhase] = useState<DeadlineState<T>["phase"]>("loading");
  const [deadline, setDeadline] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  const [data, setDataState] = useState<T>(empty);
  const [saved, setSaved] = useState<{ deadline: number; data: T } | null>(null);

  const read = useCallback((): { deadline: number; data: T } | null => {
    try { const s = JSON.parse(localStorage.getItem(k) ?? "null"); return s && typeof s.deadline === "number" ? s : null; } catch { return null; }
  }, [k]);
  const write = useCallback((d: number, v: T) => { try { localStorage.setItem(k, JSON.stringify({ deadline: d, data: v })); } catch { /* ignore */ } }, [k]);

  const start = useCallback((fresh: boolean) => {
    const s = read();
    if (!fresh && s) { setDeadline(s.deadline); setDataState(s.data); }
    else { const d = Date.now() + seconds * 1000; setDeadline(d); setDataState(empty); write(d, empty); }
    setNow(Date.now());
    setPhase("running");
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [read, write, seconds]);

  useEffect(() => {
    const s = read();
    if (!s) { if (opts?.autostart !== false) start(true); else setPhase("ask-resume"); return; }
    setSaved(s);
    setPhase(s.deadline <= Date.now() ? "ask-expired" : "ask-resume");
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [k]);

  useEffect(() => {
    if (phase !== "running") return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [phase]);

  const setData = useCallback((f: (d: T) => T) => setDataState((d) => { const v = f(d); write(deadline, v); return v; }), [write, deadline]);
  const finish = useCallback(() => { try { localStorage.removeItem(k); } catch { /* ignore */ } setPhase("over"); }, [k]);
  const left = phase === "running" ? Math.max(0, Math.ceil((deadline - now) / 1000)) : 0;
  return { phase, left, data, setData, start, finish, saved };
}

export const fmtClock = (s: number) => `${Math.max(0, Math.floor(s / 60))}:${String(Math.max(0, s % 60)).padStart(2, "0")}`;
