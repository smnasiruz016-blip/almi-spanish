// RR-481 gap 1 · writes the repo's record of the CCSE 2027 manual check from the full check (kept OUT of the repo, next to the manual
// PDF): src/content/rr481/CCSE_2027_check.md (counts, the items that are wrong, outdated or too close to a manual question, and
// what was done) and src/content/rr481/ccse-2027-live-updates.json (the corrections of LIVE rows in original wording: UPDATEs, which
// wait for the owner's GREEN and are NOT run by any script of this round). No manual question text is copied into the repo.
//   npx tsx scripts/rr481/write-ccse-check.mts <ccse_2027_flags.json>
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { ccseFixes } from "./target";

type Flag = { id: string; source: "LIVE-BANK" | "LIVE-TEST" | "PACK"; verdict: string; evidence: string; replacement: null | { stem: string; options: Record<string, string> | null; key: string; reason_en: string } };
const flags = JSON.parse(readFileSync(process.argv[2], "utf8")) as Flag[];
const TOTAL = { "LIVE-BANK": 321, "LIVE-TEST": 125, PACK: 60 } as const;
const V = ["NOT-IN-MANUAL", "COPY-RISK", "OUTDATED", "WRONG"];
const n = (s: string, v: string) => flags.filter((f) => f.source === s && f.verdict === v).length;
const fixes = ccseFixes();
const SKIPPED = new Set(["N01", "N03", "N04", "N06", "N08", "N09", "N10", "N11", "N12", "N14", "N15", "N16", "N17", "N19", "N20", "N21", "N22", "N25", "N27", "N32", "N33", "N37", "N38", "N39", "N40", "N44", "N45", "N48", "N49", "N51", "N56"].map((x) => `CCSE-${x}`));
const live = flags.filter((f) => f.source !== "PACK" && ["WRONG", "OUTDATED", "COPY-RISK"].includes(f.verdict));
const openHard = live.filter((f) => f.verdict === "WRONG" || f.verdict === "OUTDATED").length;
const short = (s: string) => (s.length > 220 ? `${s.slice(0, 217)}…` : s).replace(/\|/g, "/").replace(/\n/g, " ");

const md: string[] = [
  "# CCSE items checked against the CCSE 2027 manual (RR-481)",
  "",
  "- Source: Instituto Cervantes, *Manual de preparación de la prueba CCSE 2027* (© Instituto Cervantes 2027), downloaded from cervantes.org on 20 Dec 2026 and kept OUT of this repository. It applies from the January 2027 session. Its pool: 300 questions (Tarea 1: 120, Tarea 2: 36, Tarea 3: 24, Tarea 4: 36, Tarea 5: 84).",
  "- Checked on: 2026-12-20. Every live CCSE question (321 in the bank rows, 125 in the five whole tests) and the 60 items of the 2026-12 pack, by hand against the manual's sections; copy risk by script (stem similarity + identical options against all 300 manual questions), judged by hand.",
  "- No manual question is reproduced here; ids and short reasons only.",
  "",
  "## Counts",
  "",
  "| Source | Items | OK | " + V.join(" | ") + " |",
  "|---|---|---|" + V.map(() => "---").join("|") + "|",
  ...(["LIVE-BANK", "LIVE-TEST", "PACK"] as const).map((s) => `| ${s} | ${TOTAL[s]} | ${TOTAL[s] - V.reduce((a, v) => a + n(s, v), 0)} | ${V.map((v) => n(s, v)).join(" | ")} |`),
  "",
  "NOT-IN-MANUAL is not an error: the fact is true but the manual does not state it.",
  "",
  "## The 2026-12 pack (this round's new rows)",
  "",
  "- No pack key is wrong or outdated.",
  `- ${flags.filter((f) => f.source === "PACK" && f.verdict === "COPY-RISK").length} pack items were too close to a manual question. Those the near-duplicate rule already skips (they repeat a live question): ${flags.filter((f) => f.source === "PACK" && f.verdict === "COPY-RISK" && SKIPPED.has(f.id)).map((f) => f.id).join(", ")}. Those that would be created were rewritten in original wording before any audio was made (src/content/rr481/ccse-2027-fixes.json): ${Object.values(fixes).filter((f) => f.stem).map((f) => f.id).join(", ")}.`,
  `- Tarea labels corrected to the manual's tareas: ${Object.values(fixes).filter((f) => f.area && !f.stem).map((f) => `${f.id} → ${f.area}`).join(", ")}.`,
  "- Every new CCSE row says it is a practice question, not an official one, and carries referenceYear 2027.",
  "",
  "## Live rows that need a correction (UPDATE → owner GREEN; not changed by this round)",
  "",
  "The proposed corrections, in original wording, are in src/content/rr481/ccse-2027-live-updates.json. No script of this round runs them.",
  "",
  "| Item | Verdict | Why |",
  "|---|---|---|",
  ...live.map((f) => `| ${f.id} | ${f.verdict} | ${short(f.evidence)} |`),
  "",
  "## Label",
  "",
  'The site may say "Updated for the 2027 manual" only when no live item is open as WRONG or OUTDATED (gate rr481 U1 reads the line below).',
  "",
  `OPEN WRONG/OUTDATED: ${openHard}`,
  "",
];
writeFileSync(join(process.cwd(), "src", "content", "rr481", "CCSE_2027_check.md"), md.join("\n"));
writeFileSync(
  join(process.cwd(), "src", "content", "rr481", "ccse-2027-live-updates.json"),
  JSON.stringify(live.map((f) => ({ id: f.id, verdict: f.verdict, why: f.evidence, replacement: f.replacement })), null, 1) + "\n",
);
console.log(`live items needing an UPDATE: ${live.length} (WRONG/OUTDATED ${openHard}, COPY-RISK ${live.length - openHard})`);
