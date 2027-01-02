// RR-425 G2 · whole practice tests: 5 each for the CCSE and DELE A1–C2 (Comprensión de lectura + auditiva; DELE C2: Prueba 1, one
// paper), and the Expresión e interacción packs of every DELE level. A test appears only when its row is in the database and
// active; its last result is the learner's own scored attempt (real data).
import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { TEST_TOPIC } from "@/lib/rr425/format";
import { EXAMS, MODULE_NAME, testId } from "@/lib/rr425/content";
import { examSlug, packUnits } from "@/lib/rr425/packs";
import { NOT_APTO, ORIGINAL, SCORE_LABEL, TRADEMARKS } from "@/lib/rr425/labels";
import { CourseLink } from "@/components/CourseLink";

export const metadata = { title: "Practice tests" };
export const dynamic = "force-dynamic";

export default async function TestsPage() {
  const user = await requireUser();
  const rows = await prisma.spanishItem.findMany({ where: { topicTag: TEST_TOPIC, active: true }, select: { id: true } });
  const live = new Set(rows.map((r) => r.id));
  const last = rows.length
    ? await prisma.spanishAttempt.findMany({ where: { userId: user.id, itemId: { in: [...live] }, status: "SCORED" }, orderBy: { submittedAt: "desc" }, select: { itemId: true, pointsEarned: true, pointsMax: true } })
    : [];
  const lastOf = new Map<string, { pointsEarned: number; pointsMax: number }>();
  for (const a of last) if (!lastOf.has(a.itemId)) lastOf.set(a.itemId, a);
  return (
    <div className="mx-auto max-w-3xl space-y-8 px-6 py-12">
      <header>
        <h1 className="font-display text-3xl font-bold text-almi-ink">Whole practice tests</h1>
        <p className="mt-2 text-sm text-almi-text">
          Five tests per exam. Each test has every tarea, in order, with the item count and the time of the official format. One point per item; after
          you submit you see every right answer and why. Listening audio is computer-generated speech (European Spanish, with other varieties of Spanish for
          some speakers).
        </p>
        <div className="mt-5">
          <CourseLink />
        </div>
        <p className="mt-2 text-xs text-almi-text-muted">{SCORE_LABEL}. {NOT_APTO}</p>
      </header>
      {EXAMS.map((exam) => (
        <section key={exam.key} className="rounded-2xl border border-almi-bg-peach bg-almi-paper p-5" data-exam={exam.key}>
          <h2 className="font-display text-lg font-semibold text-almi-ink">{exam.name}</h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {exam.modules.map((m) => (
              <div key={m} className={exam.modules.length === 1 ? "sm:col-span-2" : ""}>
                <h3 className="text-sm font-semibold text-almi-ink" lang="es">{MODULE_NAME[m]} · {exam.minutes[m]} min</h3>
                <ul className="mt-2 flex flex-wrap gap-2">
                  {[1, 2, 3, 4, 5].map((n) => {
                    const id = testId(exam.key, m, n);
                    const r = lastOf.get(id);
                    return (
                      <li key={n}>
                        {live.has(id) ? (
                          <Link href={`/practice/tests/${id}`} data-testid={`open-${id}`} className="inline-flex min-h-[44px] items-center rounded-full border border-almi-coral/50 bg-almi-coral/10 px-4 text-sm font-semibold text-almi-ink hover:border-almi-coral">
                            Test {n}{r ? ` · ${r.pointsEarned}/${r.pointsMax}` : ""}
                          </Link>
                        ) : (
                          <span className="inline-flex min-h-[44px] items-center rounded-full border border-almi-bg-peach px-4 text-sm text-almi-text-muted">Test {n} · soon</span>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>
          {exam.family === "DELE" && (
            <Link href={`/practice/packs/${examSlug(exam.name)}`} className="mt-4 inline-block text-sm font-semibold text-almi-coral-text underline">
              Expresión e interacción escritas y orales · {packUnits(exam.name).length} tasks with model answers →
            </Link>
          )}
        </section>
      ))}
      <p className="text-xs text-almi-text-muted" data-testid="trademark">{ORIGINAL} {TRADEMARKS}</p>
    </div>
  );
}
