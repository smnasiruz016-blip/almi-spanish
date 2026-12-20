// RR-481 gap 5 · the speaking simulator for one DELE level. With a full mock in the database (A2, B1, B2) its oral prueba is used
// (?set=1 or 2); otherwise the first tasks (by set) from the level's Expresión oral practice bank. Sanitized: no model is sent.
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import type { CefrLevel } from "@prisma/client";
import { TEST_TOPIC } from "@/lib/rr425/format";
import { ORAL_PREP_MIN } from "@/lib/rr481/build";
import { MOCKS, taskIds } from "@/lib/rr481/mocks";
import { isMockTask, MOCK_TOPIC } from "@/lib/rr481/topics";
import { sanitizeMockTask, type ClientMockTask } from "@/lib/rr481/task-view";
import { SpeakingSim } from "@/components/spanish/SpeakingSim";
import type { TaskRow } from "@/components/spanish/MockTask";

export const metadata = { title: "Speaking exam simulator" };
export const dynamic = "force-dynamic";

/** the number of tareas of the oral prueba per level (Instituto Cervantes guides: A1/A2 v2020 3, B1 4, B2 3, C1/C2 2024 3) */
const TAREAS: Record<string, number> = { A1: 3, A2: 3, B1: 4, B2: 3, C1: 3, C2: 3 };

export default async function SpeakingLevel({ params, searchParams }: { params: Promise<{ level: string }>; searchParams: Promise<{ set?: string }> }) {
  await requireUser();
  const level = (await params).level.toUpperCase();
  const set = Math.max(1, Number((await searchParams).set) || 1);
  if (!(level in ORAL_PREP_MIN)) notFound();
  const examId = `dele-${level.toLowerCase()}`;

  let tasks: TaskRow[] = [];
  let source = "";
  const mock = MOCKS.find((m) => m.level === level && m.n === Math.min(2, set));
  if (mock) {
    const ids = taskIds(mock, "eio");
    const rows = await prisma.spanishItem.findMany({ where: { id: { in: ids }, active: true, topicTag: MOCK_TOPIC } });
    if (rows.length === ids.length && rows.every((r) => isMockTask(r.payload))) {
      const by = new Map(rows.map((r) => [r.id, r]));
      tasks = ids.map((id) => ({ id, title: by.get(id)!.title, examId, payload: sanitizeMockTask(by.get(id)!.payload) }));
      source = `Oral prueba of Examen de práctica ${mock.n}`;
    }
  }
  if (!tasks.length) {
    const bank = await prisma.spanishItem.findMany({
      where: { examFamily: "DELE", level: level as CefrLevel, taskType: "SPEAKING_TASK", active: true, topicTag: { notIn: [TEST_TOPIC, MOCK_TOPIC] } },
      orderBy: { id: "asc" },
      select: { id: true, title: true, payload: true },
    });
    // set N = the N-th group of TAREAS[level] bank tasks (wrapping round the bank)
    const k = TAREAS[level];
    const picked = bank.length ? Array.from({ length: Math.min(k, bank.length) }, (_, i) => bank[((set - 1) * k + i) % bank.length]) : [];
    tasks = picked.map((r, i) => {
      const p = (r.payload ?? {}) as { taskPrompt?: string; situation?: string; instruction?: string; speakSeconds?: number };
      const payload = { format: "almispanish-mock-task-v1", tarea: i + 1, prueba: "EIO", type: r.title, instructions: r.title, situation: [p.situation, p.instruction, p.taskPrompt].filter(Boolean).join("\n"), instruction: "", prepared: true, speakSeconds: p.speakSeconds ?? 180 } as unknown as ClientMockTask;
      return { id: r.id, title: r.title, examId, payload };
    });
    source = "Tasks from the Expresión oral practice bank (not a full official-format oral prueba)";
  }
  if (!tasks.length) notFound();
  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-10 sm:px-6">
      <p className="text-xs font-semibold uppercase tracking-wide text-almi-text-muted">Speaking exam simulator · {source}</p>
      <h1 className="font-display text-2xl font-bold text-almi-ink" lang="es">DELE {level} · Expresión e interacción orales</h1>
      <SpeakingSim key={`${level}-${set}`} simKey={`${level}-${set}`} level={level} prepMinutes={ORAL_PREP_MIN[level]} tasks={tasks} />
      <p className="text-sm"><Link href={`/practice/speaking/${level.toLowerCase()}?set=${set + 1}`} className="font-semibold text-almi-coral-text underline">Another set →</Link> · <Link href="/practice/speaking" className="font-semibold text-almi-coral-text underline">All levels</Link></p>
    </div>
  );
}
