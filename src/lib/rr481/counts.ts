/**
 * RR-481 · the live counts the site shows, read from the database (never typed in): active practice items of the DELE and the CCSE
 * (the shared reading/listening bank included; SIELE-only rows have no practice door and are not counted), CCSE questions, whole tests and full mocks. If the database cannot be read
 * the caller shows no number at all.
 */
import { prisma } from "@/lib/prisma";
import { TEST_TOPIC } from "@/lib/rr425/format";
import { allRowIds, MOCKS } from "./mocks";
import { MOCK_TOPIC } from "./topics";

export type LiveCounts = { practiceItems: number; ccseQuestions: number; wholeTests: number; fullMocks: number };

export async function liveCounts(): Promise<LiveCounts | null> {
  try {
    const [bank, tests, ccseRows, mockRows] = await Promise.all([
      // shared reading/listening rows have examFamily null; SIELE-only rows are left out
      prisma.spanishItem.count({ where: { active: true, OR: [{ examFamily: null }, { examFamily: { in: ["DELE", "CCSE"] } }], topicTag: { notIn: [TEST_TOPIC, MOCK_TOPIC] } } }),
      prisma.spanishItem.findMany({ where: { active: true, topicTag: TEST_TOPIC }, select: { id: true } }),
      prisma.spanishItem.findMany({ where: { active: true, examFamily: "CCSE", topicTag: { not: TEST_TOPIC } }, select: { payload: true } }),
      prisma.spanishItem.findMany({ where: { active: true, id: { in: MOCKS.flatMap(allRowIds) } }, select: { id: true } }),
    ]);
    const ccseQuestions = ccseRows.reduce((n, r) => n + (Array.isArray((r.payload as { questions?: unknown[] })?.questions) ? (r.payload as { questions: unknown[] }).questions.length : 0), 0);
    const live = new Set(mockRows.map((r) => r.id));
    const fullMocks = MOCKS.filter((m) => allRowIds(m).every((id) => live.has(id))).length;
    const wholeTests = tests.filter((t) => !t.id.startsWith("rr481-")).length;
    return { practiceItems: bank, ccseQuestions, wholeTests, fullMocks };
  } catch {
    return null;
  }
}
