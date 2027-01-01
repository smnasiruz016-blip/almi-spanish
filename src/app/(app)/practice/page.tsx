// Practice picker: choose an exam → CEFR level → skill, then run a practice item.
// Reading/Listening are free (auto-marked); Writing/Speaking are Pro (AI feedback), 1 of each in the free 48 hours (RR-397).

import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { isTasteActive } from "@/lib/billing/taste";
import { PRACTICE_FAMILIES, examsByFamily, practiceExam } from "@/lib/spanish/exams";
import { LEVELS, LEVEL_LABEL, SKILL_ORDER, SKILL_LABEL, SKILL_SLUG, isObjective } from "@/lib/spanish/types";
import { CourseLink } from "@/components/CourseLink";

export const metadata = { title: "Practice" };

export default async function PracticePage({
  searchParams,
}: {
  searchParams: Promise<{ exam?: string; level?: string }>;
}) {
  const { exam: examId, level } = await searchParams;
  // RR-425 G6(d): SIELE has no practice door in v1 (information only, on /which-spanish-test)
  const exam = practiceExam(examId ?? "");
  // RR-495: "your free 48 hours" is named only while this learner's free 48 hours are running (never after them, never after a subscription)
  const taste = isTasteActive(await requireUser());

  return (
    <div className="mx-auto max-w-3xl px-6 py-12">
      <h1 className="font-display text-3xl font-bold text-almi-ink">Choose your practice</h1>
      <p className="mt-2 text-sm text-almi-text-muted">
        Pick the exam your goal needs, your level, then a skill. Comprensión auditiva &amp; de lectura
        are free; Expresión escrita &amp; oral get AI feedback ({taste ? "Pro, and one of each in your free 48 hours, no card" : "Pro"}).
        Estimates only — confirm with the
        official body.
      </p>
      <div className="mt-5">
        <CourseLink />
      </div>

      {/* RR-425: whole practice tests in the official shape and time */}
      <section className="mt-8 rounded-2xl border border-almi-coral/40 bg-almi-coral/5 p-5">
        <h2 className="font-display text-lg font-semibold text-almi-ink">Whole practice tests</h2>
        <p className="mt-1 text-sm text-almi-text-muted">
          Five whole tests each for the CCSE and DELE A1–C2 (reading and listening), every tarea in the official shape and time, plus
          writing and speaking tasks with model answers for every DELE level.
        </p>
        <div className="mt-3 flex flex-wrap gap-3">
          <Link href="/practice/tests" className="inline-flex min-h-[44px] items-center justify-center rounded-full bg-almi-coral px-6 py-2.5 text-sm font-semibold text-almi-ink hover:bg-almi-coral-deep">
            Open the practice tests →
          </Link>
          {/* RR-481: full timed mocks (all four pruebas, APTO estimate) and the speaking simulator */}
          <Link href="/practice/mocks" className="inline-flex min-h-[44px] items-center justify-center rounded-full border border-almi-coral/60 px-6 py-2.5 text-sm font-semibold text-almi-ink hover:bg-almi-coral/10">
            Full mock exams
          </Link>
          <Link href="/practice/speaking" className="inline-flex min-h-[44px] items-center justify-center rounded-full border border-almi-coral/60 px-6 py-2.5 text-sm font-semibold text-almi-ink hover:bg-almi-coral/10">
            Speaking simulator
          </Link>
          <Link href="/exam-dates" className="inline-flex min-h-[44px] items-center justify-center rounded-full border border-almi-ink/15 px-6 py-2.5 text-sm font-semibold text-almi-ink">
            2027 exam dates
          </Link>
        </div>
      </section>

      {/* Step 1 — exam */}
      <section className="mt-8">
        <h2 className="font-display text-lg font-semibold text-almi-ink">1. Exam</h2>
        <div className="mt-3 space-y-4">
          {PRACTICE_FAMILIES.map((fam) => (
            <div key={fam}>
              <p className="text-xs font-semibold uppercase tracking-wide text-almi-text-muted">{fam}</p>
              <div className="mt-1.5 flex flex-wrap gap-2">
                {examsByFamily(fam).map((e) => (
                  <Link
                    key={e.id}
                    href={`/practice?exam=${e.id}`}
                    className={`rounded-full border px-3 py-1.5 text-sm ${
                      e.id === examId
                        ? "border-almi-coral bg-almi-coral/10 font-semibold text-almi-ink"
                        : "border-almi-bg-peach text-almi-text hover:border-almi-coral/50"
                    }`}
                  >
                    {e.name}
                  </Link>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>

      {exam?.family === "CCSE" && (
        <section className="mt-8">
          <div className="rounded-2xl border border-almi-coral/40 bg-almi-coral/5 p-5">
            <h2 className="font-display text-lg font-semibold text-almi-ink">Simulacro CCSE — 25 preguntas</h2>
            <p className="mt-1 text-sm text-almi-text-muted">
              A full 25-question civic mock drawn across the five tareas of the 2026 curriculum (~60/40 blend),
              45 minutes, pass 15/25 → APTO / NO APTO. Original questions — not the official exam.
            </p>
            <Link
              href="/practice/ccse-mock"
              className="mt-3 inline-flex min-h-[44px] items-center justify-center rounded-full bg-almi-coral px-6 py-2.5 text-sm font-semibold text-almi-ink hover:bg-almi-coral-deep"
            >
              Empezar simulacro →
            </Link>
          </div>
        </section>
      )}

      {/* RR-450: no level/skill step for the CCSE (no levels, no writing/speaking); it has the simulacro above and whole tests */}
      {exam && exam.family !== "CCSE" && (
        <section className="mt-8">
          <h2 className="font-display text-lg font-semibold text-almi-ink">2. Level</h2>
          <p className="mt-1 text-xs text-almi-text-muted">{exam.keyHonestFact}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {LEVELS.map((l) => (
              <Link
                key={l}
                href={`/practice?exam=${exam.id}&level=${l}`}
                className={`rounded-full border px-3 py-1.5 text-sm ${
                  l === level
                    ? "border-almi-coral bg-almi-coral/10 font-semibold text-almi-ink"
                    : "border-almi-bg-peach text-almi-text hover:border-almi-coral/50"
                }`}
              >
                {LEVEL_LABEL[l]}
              </Link>
            ))}
          </div>
        </section>
      )}

      {exam && exam.family !== "CCSE" && level && (
        <section className="mt-8">
          <h2 className="font-display text-lg font-semibold text-almi-ink">3. Skill</h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {SKILL_ORDER.map((s) => (
              <Link
                key={s}
                href={`/practice/run?exam=${exam.id}&level=${level}&skill=${SKILL_SLUG[s]}`}
                className="flex flex-col rounded-2xl border border-almi-bg-peach bg-almi-paper p-4 hover:border-almi-coral/50"
              >
                <span className="font-display font-semibold text-almi-ink">{SKILL_LABEL[s]}</span>
                <span className="mt-1 text-xs text-almi-text-muted">
                  {isObjective(s) ? "Auto-marked · Free" : taste ? "AI feedback · Pro (1 free in your 48 hours)" : "AI feedback · Pro"}
                </span>
              </Link>
            ))}
          </div>
        </section>
      )}

      <p className="mt-10 text-xs text-almi-text-muted">
        Not sure which exam?{" "}
        <Link href="/which-spanish-test" className="font-semibold text-almi-coral-text hover:underline">
          Which Spanish test do you need? →
        </Link>
      </p>
    </div>
  );
}
