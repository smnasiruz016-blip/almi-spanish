// Run one practice item for a chosen exam + level + skill. Loads the item
// server-side and strips answer keys before handing it to the client composer.

import Link from "next/link";
import { practiceExam } from "@/lib/spanish/exams";
import { LEVELS, SKILL_SLUG, SKILL_LABEL, isObjective } from "@/lib/spanish/types";
import { requireUser } from "@/lib/auth";
import { FreeTimeBanner } from "@/components/FreeTimeBanner";
import type { CefrLevel, SpanishSkill } from "@prisma/client";
import { pickNextItem, stripAnswers } from "@/lib/spanish/session";
import { Composer, type ComposerItem } from "@/components/spanish/Composer";

export const metadata = { title: "Practice run" };

const SLUG_TO_SKILL = Object.fromEntries(
  Object.entries(SKILL_SLUG).map(([skill, slug]) => [slug, skill as SpanishSkill]),
) as Record<string, SpanishSkill>;

export default async function RunPage({
  searchParams,
}: {
  searchParams: Promise<{ exam?: string; level?: string; skill?: string; after?: string }>;
}) {
  const user = await requireUser();
  const sp = await searchParams;
  // RR-425 G6(d): no SIELE practice in v1
  const exam = practiceExam(sp.exam ?? "");
  const level = sp.level as CefrLevel | undefined;
  const skill = SLUG_TO_SKILL[sp.skill ?? ""];

  // RR-450: the CCSE has no single-item practice (see /practice): its practice is the simulacro and the whole tests
  if (!exam || exam.family === "CCSE" || !level || !LEVELS.includes(level) || !skill) {
    return (
      <div className="mx-auto max-w-2xl px-6 py-16 text-center">
        <p className="text-almi-text">That practice link is incomplete.</p>
        <Link href="/practice" className="mt-4 inline-block font-semibold text-almi-coral-text hover:underline">
          ← Back to practice
        </Link>
      </div>
    );
  }

  // RR-450: the learner's own order through this cell, never the same oldest item for everyone
  const item = await pickNextItem({ userId: user.id, level, skill, exam, after: sp.after ?? null });

  if (!item) {
    return (
      <div className="mx-auto max-w-2xl px-6 py-16 text-center">
        <h1 className="font-display text-2xl font-bold text-almi-ink">
          No {SKILL_LABEL[skill]} items at {level} yet
        </h1>
        <p className="mt-3 text-sm text-almi-text-muted">
          Original Spanish content is being added wave by wave. Try another level or skill.
        </p>
        <Link href="/practice" className="mt-5 inline-block font-semibold text-almi-coral-text hover:underline">
          ← Back to practice
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl px-6 py-10">
      <p className="text-xs font-semibold uppercase tracking-wide text-almi-text-muted">
        {exam.name} · {level} · {SKILL_LABEL[skill]}
      </p>
      {/* RR-397: Writing/Speaking get AI feedback: paid, or 1 of each in the free 48 hours (no card). Reading/Listening stay free. */}
      {!isObjective(skill) && (
        <div className="mt-3">
          <FreeTimeBanner user={user} ai={skill === "EXPRESION_ORAL" ? "SPEAKING" : "WRITING"} />
        </div>
      )}
      <Composer key={item.id} item={stripAnswers(item) as unknown as ComposerItem} examId={exam.id} />
      {/* RR-450: "Next item" moves on through the learner's own order (also before submitting: skipping is allowed) */}
      <div className="mt-6 flex flex-wrap items-center gap-4 border-t border-almi-bg-peach pt-4">
        <Link
          href={`/practice/run?exam=${exam.id}&level=${level}&skill=${SKILL_SLUG[skill]}&after=${item.id}`}
          data-testid="next-item"
          className="inline-flex min-h-[44px] items-center justify-center rounded-full border border-almi-coral px-5 py-2 text-sm font-semibold text-almi-ink hover:bg-almi-coral/10"
        >
          Next item →
        </Link>
        <Link href={`/practice?exam=${exam.id}&level=${level}`} className="text-sm font-semibold text-almi-coral-text hover:underline">
          Choose another skill or level
        </Link>
      </div>
    </div>
  );
}
