// RR-425 G2/G3 · one whole test. The page sends the SANITIZED copy only (no key, no why, no listening script) and the official time.
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { isEsTest, TEST_TOPIC } from "@/lib/rr425/format";
import { EXAMS, MODULE_NAME } from "@/lib/rr425/content";
import { sanitizeTest } from "@/lib/rr425/test";
import { C2_PAPER, NOT_APTO, SCORE_LABEL, TRADEMARKS } from "@/lib/rr425/labels";
import { TestRunner } from "@/components/spanish/TestRunner";
import { servedItem } from "@/lib/spanish/degame";

export const metadata = { title: "Practice test" };
export const dynamic = "force-dynamic";

export default async function TestPage({ params }: { params: Promise<{ itemId: string }> }) {
  await requireUser();
  const { itemId } = await params;
  // RR-495b: shown in the SERVED option order (the test submit marks in the same order)
  const item = servedItem(await prisma.spanishItem.findFirst({ where: { id: itemId, active: true, topicTag: TEST_TOPIC } }));
  if (!item || !isEsTest(item.payload)) notFound();
  const exam = EXAMS.find((e) => e.key === (item.payload as { exam: string }).exam);
  if (!exam) notFound();
  const p = item.payload;
  return (
    <div className="mx-auto max-w-3xl space-y-6 px-6 py-10">
      <p className="text-xs font-semibold uppercase tracking-wide text-almi-text-muted">{exam.name} · Test {p.test} · {MODULE_NAME[p.module]}</p>
      <h1 className="font-display text-2xl font-bold text-almi-ink" lang="es">{item.title}</h1>
      {p.module === "p1" && <p className="text-sm text-almi-text">{C2_PAPER}</p>}
      <TestRunner itemId={item.id} payload={sanitizeTest(p)} minutes={exam.minutes[p.module]!} scoreLabel={SCORE_LABEL} />
      <p className="text-xs text-almi-text-muted" data-testid="trademark">{NOT_APTO} {TRADEMARKS}</p>
      <Link href="/practice/tests" className="inline-block text-sm font-semibold text-almi-coral-text underline">← All practice tests</Link>
    </div>
  );
}
