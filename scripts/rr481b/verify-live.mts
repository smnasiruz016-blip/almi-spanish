// RR-481b · checks a READ-ONLY export of the live bank (scripts/rr481/inventory.ts) against what this round wrote: every corrected CCSE
// question equals src/content/rr481b/ccse-live-corrections.json (parsed values, not strings), no SIELE row is active, the 73 rr481-
// rows of the create-only write are there, and the counts. Writes nothing.
//   npx tsx scripts/rr481b/verify-live.mts <live-export.json>
import { readFileSync } from "node:fs";
import { CCSE_CORRECTIONS } from "../../src/lib/rr481b/corrections";
import { sameJson } from "../../src/lib/rr425/plan";
import { targetRows } from "../rr481/target";

type Q = { id: string; stem: string; answer: string; options?: { id: string; text: string }[]; why?: string };
type Row = { id: string; examFamily: string | null; skill: string; active: boolean; title: string; topicTag: string; payload: { questions?: Q[]; teile?: { items: Q[] }[]; passages?: { body: string }[]; timeSensitive?: boolean } };
const rows = JSON.parse(readFileSync(process.argv[2], "utf8")) as Row[];
const by = new Map(rows.map((r) => [r.id, r]));
const bad: string[] = [];
for (const c of CCSE_CORRECTIONS) {
  const [id, qid] = c.where.split("#");
  const r = by.get(id);
  if (!r) { bad.push(`${c.where}: row missing`); continue; }
  const q = r.payload.teile ? r.payload.teile.flatMap((t) => t.items).find((i) => i.id === qid) : r.payload.questions?.find((i) => i.id === qid);
  if (!q) { bad.push(`${c.where}: question missing`); continue; }
  if (q.stem !== c.stem || q.answer !== c.answer || !sameJson(q.options, c.options)) bad.push(`${c.where}: stem/options/key differ from the correction`);
  if (c.why !== undefined && q.why !== c.why) bad.push(`${c.where}: why differs`);
  if (c.title !== undefined && r.title !== c.title) bad.push(`${c.where}: title differs`);
  if (c.passage !== undefined && r.payload.passages?.[0]?.body !== c.passage) bad.push(`${c.where}: passage differs`);
  if (c.timeSensitive !== undefined && r.payload.timeSensitive !== c.timeSensitive) bad.push(`${c.where}: timeSensitive differs`);
}
const sieleActive = rows.filter((r) => r.examFamily === "SIELE" && r.active).length;
const siele = rows.filter((r) => r.examFamily === "SIELE").length;
if (sieleActive) bad.push(`${sieleActive} SIELE rows still active`);
const want = targetRows();
let created = 0;
for (const t of want) { const r = by.get(t.id); if (r && r.title === t.title && r.active === t.active && sameJson(r.payload, t.payload)) created++; }
const count = (f: (r: Row) => boolean) => rows.filter(f).length;
console.log(`rows ${rows.length} · active ${count((r) => r.active)} · SIELE ${siele} (active ${sieleActive}) · CCSE active ${count((r) => r.active && r.examFamily === "CCSE")}`);
console.log(`corrections checked ${CCSE_CORRECTIONS.length} · rr481 pack rows present and equal to the plan ${created} (rows of the pack in the live bank: ${want.filter((t) => by.has(t.id)).length})`);
for (const b of bad) console.log(`  DIFFERS ${b}`);
console.log(bad.length ? `LIVE CHECK: ${bad.length} problem(s)` : "LIVE CHECK: every correction is live, no SIELE row is active");
process.exitCode = bad.length ? 1 : 0;
