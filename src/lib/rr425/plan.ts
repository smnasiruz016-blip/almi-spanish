/**
 * RR-425 · what the owner's write does, decided by pure functions (tested without a database).
 *   - 60 new SpanishItem rows, one per whole test paper (stable ids rr425-<exam>-t<n>-<ce|co|ccse|p1>), topicTag "rr425-test";
 *     a test with a recording whose clip did not pass the listen check is written INACTIVE and listed.
 *   - nothing else is touched: no update of any other row, no delete, no table change, no live item deactivated.
 * A row already there and equal is left alone (a second run does nothing). A row that differs, or a twin under another id (same
 * level, skill and title: append.ts's own key), is BLOCKED.
 */
import { allTests, buildTest, MODULE_SKILL, TEST_TOPIC, testId, testTitle } from "./content";
import { clipForScript, testClipKey } from "./audio";
import { testTextContext } from "./context";

export type TargetRow = {
  id: string;
  level: string;
  skill: "COMPRENSION_LECTORA" | "COMPRENSION_AUDITIVA";
  taskType: "MCQ";
  examFamily: "DELE" | "CCSE";
  title: string;
  prompt: string;
  payload: unknown;
  difficulty: "CORE";
  guidanceNote: null;
  timeLimitSeconds: number;
  topicTag: string;
  active: boolean;
  failedClips: string[];
};

export function targetRows(clipOk: (clipId: string) => boolean): TargetRow[] {
  return allTests().map(({ exam, module, test }) => {
    const payload = buildTest(exam, module, test);
    const failed: string[] = [];
    for (const t of payload.teile)
      if (t.audio)
        t.texts.forEach((x, xi) => {
          const c = clipForScript(x.body, testTextContext(t, x), testClipKey(exam.key, test.n, t.n, xi));
          if (!clipOk(c.id)) failed.push(c.id);
        });
    const items = payload.teile.reduce((n, t) => n + t.items.length, 0);
    const minutes = exam.minutes[module]!;
    return {
      id: testId(exam.key, module, test.n),
      level: exam.level,
      skill: MODULE_SKILL[module],
      taskType: "MCQ",
      examFamily: exam.family,
      title: testTitle(exam, module, test.n),
      prompt: `Whole practice test: ${payload.teile.length} tareas, ${items} items, ${minutes} minutes. One point per item.`,
      payload,
      difficulty: "CORE",
      guidanceNote: null,
      timeLimitSeconds: minutes * 60,
      topicTag: TEST_TOPIC,
      active: failed.length === 0,
      failedClips: failed,
    };
  });
}

export type LiveRow = { id: string; level: string; skill: string; taskType: string; examFamily: string | null; title: string; prompt: string; payload: unknown; topicTag: string; timeLimitSeconds: number; active: boolean };

function canonical(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(canonical);
  if (v && typeof v === "object") return Object.fromEntries(Object.keys(v as object).sort().map((k) => [k, canonical((v as Record<string, unknown>)[k])]));
  return v;
}
/** jsonb reorders keys: compare payloads by CONTENT */
export const sameJson = (a: unknown, b: unknown) => JSON.stringify(canonical(a)) === JSON.stringify(canonical(b));

export type Decision = { kind: "create"; row: TargetRow } | { kind: "already"; row: TargetRow } | { kind: "blocked"; row: TargetRow; reason: string };
const k3 = (level: string, skill: string, title: string) => `${level}|${skill}|${title}`;

export function decide(target: TargetRow[], live: LiveRow[]): Decision[] {
  const byId = new Map(live.map((l) => [l.id, l]));
  const byKey = new Map(live.map((l) => [k3(l.level, l.skill, l.title), l]));
  return target.map((r): Decision => {
    const l = byId.get(r.id);
    if (l) {
      const eq = l.level === r.level && l.skill === r.skill && l.taskType === r.taskType && l.examFamily === r.examFamily && l.title === r.title && l.prompt === r.prompt && l.topicTag === r.topicTag && l.timeLimitSeconds === r.timeLimitSeconds && l.active === r.active && sameJson(l.payload, r.payload);
      return eq ? { kind: "already", row: r } : { kind: "blocked", row: r, reason: "a row with this id is live but differs from the content (a corrected pack needs the owner's word)" };
    }
    const twin = byKey.get(k3(r.level, r.skill, r.title));
    return twin ? { kind: "blocked", row: r, reason: `"${r.title}" is already live as ${twin.id}` } : { kind: "create", row: r };
  });
}

/** active rows per level × skill, before → after the plan */
export function counts(live: LiveRow[], d: Decision[]) {
  const key = (r: { level: string; skill: string }) => `${r.level} ${r.skill}`;
  const before: Record<string, number> = {};
  for (const l of live) if (l.active) before[key(l)] = (before[key(l)] ?? 0) + 1;
  const after = { ...before };
  for (const x of d) if (x.kind === "create" && x.row.active) after[key(x.row)] = (after[key(x.row)] ?? 0) + 1;
  return { before, after };
}
