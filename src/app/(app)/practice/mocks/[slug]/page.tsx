// RR-481 gap 3 · one full mock. The page sends the SANITIZED copy only: no key, no explanation, no listening script, no model answer,
// no model dialogue (those come after submit, from the server). Times are the official ones; the oral prueba gets its prep time.
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { isEsTest } from "@/lib/rr425/format";
import { sanitizeTest } from "@/lib/rr425/test";
import { TRADEMARKS } from "@/lib/rr425/labels";
import { isMockTask } from "@/lib/rr481/topics";
import { sanitizeMockTask } from "@/lib/rr481/task-view";
import { allRowIds, mockBySlug, paperId, prepMinutes, taskIds } from "@/lib/rr481/mocks";
import { MockRunner } from "@/components/spanish/MockRunner";
import { servedItem } from "@/lib/spanish/degame";

export const metadata = { title: "Full mock exam" };
export const dynamic = "force-dynamic";

export default async function MockPage({ params }: { params: Promise<{ slug: string }> }) {
  await requireUser();
  const { slug } = await params;
  const m = mockBySlug(slug);
  if (!m) notFound();
  // RR-495b: the papers are shown in the SERVED option order (the test submit marks in the same order)
  const rows = (await prisma.spanishItem.findMany({ where: { id: { in: allRowIds(m) }, active: true } })).map((r) => servedItem(r));
  const byId = new Map(rows.map((r) => [r.id, r]));
  if (!allRowIds(m).every((id) => byId.has(id))) notFound();
  const paper = (module: "ce" | "co", minutes: number) => {
    const r = byId.get(paperId(m, module))!;
    if (!isEsTest(r.payload)) notFound();
    const payload = sanitizeTest(r.payload);
    return { id: r.id, minutes, payload, items: payload.teile.reduce((n, t) => n + t.items.length, 0) };
  };
  const tasks = (prueba: "eie" | "eio") =>
    taskIds(m, prueba).map((id) => {
      const r = byId.get(id)!;
      if (!isMockTask(r.payload)) notFound();
      return { id: r.id, title: r.title, examId: m.exam, payload: sanitizeMockTask(r.payload) };
    });
  const title = `DELE ${m.level} · Examen de práctica ${m.n}`;
  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-10 sm:px-6">
      <p className="text-xs font-semibold uppercase tracking-wide text-almi-text-muted">Full mock exam · original AlmiSpanish material</p>
      <h1 className="font-display text-2xl font-bold text-almi-ink" lang="es">{title}</h1>
      <MockRunner
        mockId={m.id}
        level={m.level}
        title={title}
        papers={{ CL: paper("ce", m.minutes.CL), CA: paper("co", m.minutes.CA) }}
        writing={tasks("eie")}
        speaking={tasks("eio")}
        eieMinutes={m.minutes.EIE}
        prepMinutes={prepMinutes(m)}
      />
      <p className="text-xs text-almi-text-muted">{TRADEMARKS}</p>
      <Link href="/practice/mocks" className="inline-block text-sm font-semibold text-almi-coral-text underline">← All mock exams</Link>
    </div>
  );
}
