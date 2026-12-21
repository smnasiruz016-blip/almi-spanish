// RR-481 · from a READ-ONLY export of the live bank (scripts/rr481/inventory.ts), writes src/content/rr481/live-ccse-snapshot.json:
// every ACTIVE live CCSE question (bank rows and the 5 whole CCSE tests) with the stem and the options the learner sees, so the
// read-aloud clips can be rendered and the gate can prove that every live CCSE item has its clip. No answer key is copied.
//   npx tsx scripts/rr481/snapshot-ccse.mts <live-export.json>
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { ccseShownOptions } from "../../src/lib/rr481/audio";
// RR-495b: the options in the SERVED order (src/lib/spanish/degame.ts), the order the read-aloud must read
import { degamePayload } from "../../src/lib/spanish/degame";

type Q = { id: string; stem: string; options?: { id: string; text: string }[] };
type Live = { id: string; examFamily: string | null; active: boolean; topicTag: string; payload: { questions?: Q[]; teile?: { n: number; items: Q[] }[] } };
const live = JSON.parse(readFileSync(process.argv[2], "utf8")) as Live[];
const out: { where: string; stem: string; options: { id: string; text: string }[] }[] = [];
for (const r of live) {
  if (r.examFamily !== "CCSE" || !r.active || r.id.startsWith("rr481-")) continue;
  r.payload = degamePayload(r.id, r.payload) as Live["payload"];
  if (r.payload.teile) for (const t of r.payload.teile) for (const it of t.items) out.push({ where: `${r.id}#${t.n}#${it.id}`, stem: it.stem, options: it.options ?? [] });
  else { const q = r.payload.questions?.[0]; if (q) out.push({ where: r.id, stem: q.stem, options: ccseShownOptions(q) }); }
}
out.sort((a, b) => a.where.localeCompare(b.where));
writeFileSync(join(process.cwd(), "src", "content", "rr481", "live-ccse-snapshot.json"), JSON.stringify({ takenOn: process.env.SNAPSHOT_DATE ?? "2026-12-20", note: "read-only export of the live CCSE questions (active rows), options in the SERVED order (RR-495b degame), for the read-aloud clips; no answer keys", questions: out }, null, 1) + "\n");
console.log(`live CCSE questions: ${out.length}`);
