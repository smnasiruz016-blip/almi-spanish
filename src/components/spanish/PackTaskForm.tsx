"use client";

// RR-425 G4 · the learner's side of a pack task: write (optional) and submit, or just reveal. Only the server action's answer holds
// the model answer, so it is not in the page before.

import { useActionState, useState } from "react";
import { revealPack, type PackResult } from "@/app/(app)/practice/packs/actions";
import { PackMarkdown } from "@/components/spanish/PackMarkdown";

/** the pack's own word rule: every whitespace-separated token containing a letter or digit counts as one word */
const words = (s: string) => s.split(/\s+/).filter((t) => /[\p{L}\p{N}]/u.test(t)).length;

export function PackTaskForm({ unitId, modelLabel, writing }: { unitId: string; modelLabel: string; writing: boolean }) {
  const [state, action, pending] = useActionState<PackResult | null, FormData>(revealPack.bind(null, unitId), null);
  const [count, setCount] = useState(0);
  const done = state?.ok ? state : null;
  return (
    <div className="space-y-5">
      <form action={action} className="space-y-3" data-testid="pack-form">
        <label className="block text-sm text-almi-text">
          {writing ? "Your text (optional)" : "Your notes (optional)"}
          <textarea name="answer" rows={writing ? 10 : 5} lang="es" disabled={!!done} onInput={(e) => setCount(words(e.currentTarget.value))}
            className="mt-1 w-full rounded-lg border border-almi-bg-peach bg-almi-paper px-3 py-2 text-sm text-almi-ink" />
          {writing && <span className="text-xs text-almi-text-muted">{count} palabras</span>}
        </label>
        {!done && (
          <button type="submit" disabled={pending} data-testid="reveal-pack" className="inline-flex min-h-[44px] items-center justify-center rounded-full bg-almi-coral px-6 py-3 text-sm font-semibold text-almi-ink hover:bg-almi-coral-deep disabled:opacity-60">
            {pending ? "…" : "Submit and see the model answer"}
          </button>
        )}
        {state && !state.ok && <p className="text-sm text-almi-coral-text">{state.error}</p>}
      </form>
      {done && (
        <section className="space-y-4 rounded-2xl border border-almi-bg-peach bg-almi-paper p-5" data-testid="pack-model">
          <p className="rounded-lg bg-almi-accent/10 px-3 py-2 text-xs font-semibold text-almi-ink">{modelLabel}</p>
          <PackMarkdown blocks={done.model} />
        </section>
      )}
    </div>
  );
}
