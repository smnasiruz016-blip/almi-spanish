"use client";

// RR-425 G4 · the learner's side of a pack task: write, then submit (RR-450: an answer is required before the model answer). Only the server action's answer holds
// the model answer, so it is not in the page before.

import { useActionState, useState } from "react";
import { revealPack, type PackResult } from "@/app/(app)/practice/packs/actions";
import { PackMarkdown } from "@/components/spanish/PackMarkdown";

import { MIN_PACK_WORDS, packWords as words } from "@/lib/rr425/pack-answer";

export function PackTaskForm({ unitId, modelLabel, writing }: { unitId: string; modelLabel: string; writing: boolean }) {
  const [state, action, pending] = useActionState<PackResult | null, FormData>(revealPack.bind(null, unitId), null);
  const [count, setCount] = useState(0);
  const done = state?.ok ? state : null;
  return (
    <div className="space-y-5">
      <form action={action} className="space-y-3" data-testid="pack-form">
        <label className="block text-sm text-almi-text">
          {writing ? `Your text (at least ${MIN_PACK_WORDS} words before the model answer)` : `Your notes (at least ${MIN_PACK_WORDS} words before the model answer)`}
          <textarea name="answer" required rows={writing ? 10 : 5} lang="es" disabled={!!done} onInput={(e) => setCount(words(e.currentTarget.value))}
            className="mt-1 w-full rounded-lg border border-almi-bg-peach bg-almi-paper px-3 py-2 text-sm text-almi-ink" />
          <span className="text-xs text-almi-text-muted">{count} words</span>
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
