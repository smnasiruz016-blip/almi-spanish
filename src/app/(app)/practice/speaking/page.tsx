// RR-481 gap 5 · the speaking exam simulator, every DELE level: the level's preparation time, then each tarea with its own clock.
import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { ORAL_PREP_MIN } from "@/lib/rr481/build";

export const metadata = { title: "Speaking exam simulator" };

export default async function SpeakingIndex() {
  await requireUser();
  return (
    <div className="mx-auto max-w-3xl space-y-6 px-6 py-12">
      <h1 className="font-display text-3xl font-bold text-almi-ink">Speaking exam simulator</h1>
      <p className="text-sm text-almi-text">
        The Expresión e interacción orales as on the day: a preparation time for your level (the clock keeps running if you reload), then each
        tarea with its own speaking clock. Record yourself to listen back (the recording stays on your device), type what you said, and get
        the model and, if you want, the AI feedback (Pro, or your free-trial use).
      </p>
      <ul className="grid gap-3 sm:grid-cols-3">
        {Object.entries(ORAL_PREP_MIN).map(([level, min]) => (
          <li key={level}>
            <Link href={`/practice/speaking/${level.toLowerCase()}`} data-testid={`sim-${level}`} className="block rounded-2xl border border-almi-coral/40 bg-almi-paper p-4 hover:border-almi-coral">
              <span className="block font-display text-lg font-semibold text-almi-ink">DELE {level}</span>
              <span className="text-xs text-almi-text-muted">{min} min preparation</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
