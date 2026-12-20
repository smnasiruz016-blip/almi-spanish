// RR-481 STEP 0 · READ-ONLY live inventory of the SpanishItem bank. Reads every row (no secret column exists on this table) and
// writes them to the file named by the first argument (outside the repo), then prints counts by exam family, level, skill and
// topicTag. No write of any kind: only findMany / count. Reaches the database through prisma443() (Neon, port 443).
//   node run-apply.mjs almi-spanish <worktree> scripts/rr481/inventory.ts <out.json>
import { writeFileSync } from "node:fs";
import { prisma443 } from "../rr425/db-443";

async function main() {
  const out = process.argv[2];
  if (!out) throw new Error("usage: inventory.ts <out.json>");
  const db = prisma443();
  try {
    const rows = await db.spanishItem.findMany({
      select: { id: true, level: true, skill: true, taskType: true, examFamily: true, title: true, prompt: true, payload: true, topicTag: true, timeLimitSeconds: true, active: true, difficulty: true },
      orderBy: { id: "asc" },
    });
    writeFileSync(out, JSON.stringify(rows));
    const c = new Map<string, number>();
    for (const r of rows) {
      const k = `${r.active ? "active" : "INACTIVE"} | ${r.examFamily ?? "-"} | ${r.level} | ${r.skill} | ${r.topicTag}`;
      c.set(k, (c.get(k) ?? 0) + 1);
    }
    console.log(`rows: ${rows.length} (active ${rows.filter((r) => r.active).length})`);
    for (const [k, n] of [...c.entries()].sort()) console.log(`  ${k}: ${n}`);
    const attempts = await db.spanishAttempt.count();
    console.log(`SpanishAttempt rows: ${attempts}`);
  } finally {
    await db.$disconnect();
  }
}
main().catch((e) => { console.error(`STOPPED: ${String((e as Error)?.message ?? e).replace(/postgres(ql)?:\/\/\S+/g, "[url hidden]").slice(0, 500)}`); process.exitCode = 1; });
