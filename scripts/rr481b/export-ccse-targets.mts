// RR-481b · READ-ONLY. Prints the live rows behind the 40 CCSE corrections and the date-sensitive items (stem, options, key, why),
// and the SIELE-family census. Writes nothing to the database.
//   node run-apply.mjs almi-spanish <clean worktree> scripts/rr481b/export-ccse-targets.mts [out.json]
import { writeFileSync, readFileSync } from "node:fs";
import { prisma443 } from "../rr425/db-443";

const ups = JSON.parse(readFileSync("src/content/rr481/ccse-2027-live-updates.json", "utf8")) as { id: string }[];
const extra = ["cmr2l8kf80006qoasovxi3jkr#q1", "cmr2l8w0v000jqoasnlybwmxn#q1", "cmr2l8rn8000eqoas3000kp7x#q1", "cmr2l8gxn0002qoasf0xk1cp4#q1",
  "cmr2lfchk007mqoasfuhlzg2d#q1", "cmr2lfdd8007nqoasq8bw2fwv#q1", "cmr2lfe8m007oqoasxhyy9b8j#q1", "cmr2lff3v007pqoastkczt33z#q1",
  "cmr2lg3wk008hqoasehidecgj#q1", "rr425-ccse-t3-ccse#t5-5", "rr425-ccse-t4-ccse#t1-9"];
const db = prisma443();
const ids = [...new Set([...ups.map((u) => u.id), ...extra].map((x) => x.split("#")[0]))];
const rows = await db.spanishItem.findMany({ where: { id: { in: ids } }, select: { id: true, active: true, title: true, topicTag: true, payload: true } as never });
const out: Record<string, unknown> = {};
for (const r of rows as unknown as { id: string; active: boolean; title: string; topicTag: string; payload: any }[]) out[r.id] = r;
const fam = await db.spanishItem.groupBy({ by: ["examFamily", "skill", "active"], _count: true } as never);
if (process.argv[2]) writeFileSync(process.argv[2], JSON.stringify({ rows: out, families: fam }, null, 1));
console.log(`rows ${rows.length} of ${ids.length}`);
console.log(JSON.stringify(fam));
await db.$disconnect();
