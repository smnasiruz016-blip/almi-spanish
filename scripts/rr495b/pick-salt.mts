// RR-495b · how SALT in src/lib/spanish/degame.ts was chosen (run once; the result is the constant there).
// For each salt 0..4999: serve the live CCSE mock pool (scripts/rr495b/ccse-mock-pool.json) and work out, for a learner who always
// picks the same position (1st, 2nd or last), the expected number right in a simulacro (CCSE_MOCK_COMPOSITION questions per tarea).
// The salt whose BEST fixed position scores lowest wins (ties: the lower salt). A learner guessing at random expects about 9.
//   npx tsx scripts/rr495b/pick-salt.mts
import { readFileSync } from "node:fs";
import { degamePayload } from "../../src/lib/spanish/degame";
import { CCSE_MOCK_COMPOSITION } from "../../src/lib/spanish/engines/ccse";

type Opt = { id: string; text: string };
type Row = { id: string; tarea: number; q: { id: string; options: Opt[] | null; answer: string } };
const pool = (JSON.parse(readFileSync("scripts/rr495b/ccse-mock-pool.json", "utf8")) as { rows: Row[] }).rows;

/** expected right answers in one simulacro for "always position i" (i = 0, 1, 2; a 2-option question takes its last for 2) */
export function fixedScores(salt: number): number[] {
  const hits: Record<number, number[]> = {};
  const size: Record<number, number> = {};
  for (const r of pool) {
    const q = (degamePayload(r.id, { questions: [r.q] }, salt) as { questions: Row["q"][] }).questions[0];
    if (!q.options) continue;
    size[r.tarea] = (size[r.tarea] ?? 0) + 1;
    hits[r.tarea] ??= [0, 0, 0];
    for (const i of [0, 1, 2]) if (q.options[Math.min(i, q.options.length - 1)].id === q.answer) hits[r.tarea][i]++;
  }
  return [0, 1, 2].map((i) => Object.entries(CCSE_MOCK_COMPOSITION).reduce((e, [t, w]) => e + (size[Number(t)] ? (w * hits[Number(t)][i]) / size[Number(t)] : 0), 0));
}

if (process.argv[1] && /pick-salt\.mts$/.test(process.argv[1])) {
  let best = { salt: 0, worst: Infinity, s: [] as number[] };
  for (let salt = 0; salt < 5000; salt++) {
    const s = fixedScores(salt);
    const worst = Math.max(...s);
    if (worst < best.worst) best = { salt, worst, s };
  }
  const f = (s: number[]) => s.map((x) => x.toFixed(2)).join(" / ");
  console.log(`salt 0: expected right for always 1st / 2nd / last = ${f(fixedScores(0))}`);
  console.log(`best salt ${best.salt}: ${f(best.s)} (of 25; pass mark 15)`);
}
