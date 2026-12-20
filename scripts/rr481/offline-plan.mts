// RR-481 · the plan against a saved read-only export of the live bank (no database): which rows would be created, skipped as
// near-duplicates or blocked. Used to review the near-duplicate list before the production dry run.
//   npx tsx scripts/rr481/offline-plan.mts <live-export.json>
import { readFileSync } from "node:fs";
import { decide, jaccard, liveCcseQuestions, type LiveRow } from "../../src/lib/rr481/plan";
import { targetRows } from "./target";

const live = JSON.parse(readFileSync(process.argv[2], "utf8")) as LiveRow[];
const d = decide(targetRows(), live);
const n = (k: string) => d.filter((x) => x.kind === k).length;
console.log(`target ${d.length}: create ${n("create")}, skip ${n("skip")}, blocked ${n("blocked")}, already ${n("already")}`);
const ccse = liveCcseQuestions(live);
for (const x of d) if (x.kind === "skip" || x.kind === "blocked") {
  console.log(`${x.kind.toUpperCase()} ${x.row.id}: ${x.reason}`);
  if (x.kind === "skip") {
    const q = (x.row.payload as { questions: { stem: string }[] }).questions[0];
    console.log(`   new : ${q.stem}`);
    console.log(`   live: ${ccse.find((c) => c.where === x.like)?.stem}`);
  }
}
if (process.argv.includes("--near")) {
  // the closest live stem for every CCSE create, to see what was just under the line
  for (const x of d) if (x.kind === "create" && x.row.examFamily === "CCSE") {
    const q = (x.row.payload as { questions: { stem: string }[] }).questions[0];
    let best = { s: 0, stem: "" };
    for (const c of ccse) { const s = jaccard(q.stem, c.stem); if (s > best.s) best = { s, stem: c.stem }; }
    if (best.s >= 0.35) console.log(`near ${x.row.id} ${best.s.toFixed(2)}\n   new : ${q.stem}\n   live: ${best.stem}`);
  }
}
