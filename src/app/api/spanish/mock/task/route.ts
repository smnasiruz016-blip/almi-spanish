// RR-481 · submit one Expresión e interacción tarea of a full mock (writing text, or the transcript of a spoken answer) WITHOUT AI:
// the attempt is stored as SUBMITTED (no score, no AI call, no cost), and only now does the learner get the model answers, the
// model dialogue, the notes and, for a tarea with a recording, its transcript. The AI feedback stays the existing, separate step
// (/api/spanish/submit), with its own Pro / free-trial gate. Malformed input is refused (400) and nothing is stored.
import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { isMockTask, MOCK_TOPIC } from "@/lib/rr481/topics";
import { TEST_TOPIC } from "@/lib/rr425/format";
import { mockTaskReview } from "@/lib/rr481/task-view";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const body = z.object({ itemId: z.string().max(80), response: z.object({ text: z.string().max(20_000).optional(), transcript: z.string().max(20_000).optional(), option: z.string().max(4).optional() }).strict() }).strict();

export async function POST(req: Request): Promise<NextResponse> {
  const user = await requireUser();
  let b: z.infer<typeof body>;
  try {
    b = body.parse(await req.json());
  } catch {
    return NextResponse.json({ error: "Malformed request" }, { status: 400 });
  }
  // a full-mock tarea, or (speaking simulator) a DELE Expresión oral task of the practice bank
  const item = await prisma.spanishItem.findFirst({ where: { id: b.itemId, active: true, OR: [{ topicTag: MOCK_TOPIC }, { examFamily: "DELE", taskType: "SPEAKING_TASK", topicTag: { notIn: [TEST_TOPIC, MOCK_TOPIC] } }] } });
  if (!item) return NextResponse.json({ error: "Task not found" }, { status: 404 });
  const mock = isMockTask(item.payload);
  if (item.topicTag === MOCK_TOPIC && !mock) return NextResponse.json({ error: "Task not found" }, { status: 404 });
  const examId = mock ? (item.payload as { exam: string }).exam : `dele-${item.level.toLowerCase()}`;
  await prisma.spanishAttempt.create({
    data: {
      userId: user.id,
      itemId: item.id,
      level: item.level,
      skill: item.skill,
      taskType: item.taskType,
      examId,
      status: "SUBMITTED",
      response: b.response as Prisma.InputJsonValue,
      submittedAt: new Date(),
    },
  });
  return NextResponse.json({ review: mock ? mockTaskReview(item.payload, b.response.option) : { models: [] } });
}
