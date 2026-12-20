// RR-481 gap 1 · writes the repo's record of the CCSE 2027 manual check from the full check (kept OUT of the repo, next to the manual
// PDF): src/content/rr481/CCSE_2027_check.md (counts, the items that are wrong, outdated or too close to a manual question, and
// what was done) and src/content/rr481/ccse-2027-live-updates.json (the corrections of LIVE rows in original wording: UPDATEs, which
// wait for the owner's GREEN and are NOT run by any script of this round). No manual question text is copied into the repo.
//   npx tsx scripts/rr481/write-ccse-check.mts <ccse_2027_flags.json>
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { ccseFixes } from "./target";
import { CCSE_CORRECTIONS } from "../../src/lib/rr481b/corrections";

type Flag = { id: string; source: "LIVE-BANK" | "LIVE-TEST" | "PACK"; verdict: string; evidence: string; replacement: null | { stem: string; options: Record<string, string> | null; key: string; reason_en: string } };
const flags = JSON.parse(readFileSync(process.argv[2], "utf8")) as Flag[];
const TOTAL = { "LIVE-BANK": 321, "LIVE-TEST": 125, PACK: 60 } as const;
const V = ["NOT-IN-MANUAL", "COPY-RISK", "OUTDATED", "WRONG"];
const n = (s: string, v: string) => flags.filter((f) => f.source === s && f.verdict === v).length;
const fixes = ccseFixes();
const SKIPPED = new Set(["N01", "N03", "N04", "N06", "N08", "N09", "N10", "N11", "N12", "N14", "N15", "N16", "N17", "N19", "N20", "N21", "N22", "N25", "N27", "N32", "N33", "N37", "N38", "N39", "N40", "N44", "N45", "N48", "N49", "N51", "N56"].map((x) => `CCSE-${x}`));
const live = flags.filter((f) => f.source !== "PACK" && ["WRONG", "OUTDATED", "COPY-RISK"].includes(f.verdict));
// RR-481b: a live item is no longer open once its correction is in src/content/rr481b/ccse-live-corrections.json (applied to the live
// rows with the owner's GREEN on 20 Dec 2026, read back, and laid into the seeds and the whole-test builder)
const fixed = new Set(CCSE_CORRECTIONS.map((c) => c.where));
const openHard = live.filter((f) => (f.verdict === "WRONG" || f.verdict === "OUTDATED") && !fixed.has(f.id)).length;
const openCopy = live.filter((f) => f.verdict === "COPY-RISK" && !fixed.has(f.id)).length;
const dated = CCSE_CORRECTIONS.filter((c) => c.verdict === "DATE-SENSITIVE");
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
  "## Live rows that needed a correction",
  "",
  "Round 1 proposed corrections in src/content/rr481/ccse-2027-live-updates.json. RR-481b (owner GREEN, 20 Dec 2026) applied corrections to the live rows (one transaction per part, every row read back) and put the same text into the seeds and the whole-test builder. src/content/rr481b/ccse-live-corrections.json is the text that is live now: same fact and same key meaning, re-worded where a round-1 proposal was still close to a manual question or changed the topic of its row. WRONG and OUTDATED facts were confirmed against an official source (BOE; URL and date in that file). Every new text was scored by script against all 300 manual questions: stem similarity at most 0.65 (the old texts reached 1.0), at most one option shared with any manual question, no shared run of more than 4 words.",
  "",
  `Corrected live: ${live.filter((f) => fixed.has(f.id)).length} of ${live.length} (WRONG/OUTDATED ${live.filter((f) => f.verdict !== "COPY-RISK" && fixed.has(f.id)).length}, COPY-RISK ${live.filter((f) => f.verdict === "COPY-RISK" && fixed.has(f.id)).length}).`,
  "",
  "| Item | Verdict | Why |",
  "|---|---|---|",
  ...live.map((f) => `| ${f.id} | ${f.verdict}${fixed.has(f.id) ? " → corrected" : ""} | ${short(f.evidence)} |`),
  "",
  "## Date-sensitive items (reviewed 20 Dec 2026)",
  "",
  "- Princess Leonor as heir (cmr2l8kf80006qoasovxi3jkr#q1): still true. She swore the Constitution as heir to the Crown on 31 Oct 2023 (https://www.congreso.es/es/cem/xvleg-juramento-princesa, found 20 Dec 2026). Not changed.",
  "- Recycling colours (cmr2lfchk007mqoasfuhlzg2d, cmr2lfdd8007nqoasq8bw2fwv, cmr2lfe8m007oqoasxhyy9b8j, cmr2lff3v007pqoastkczt33z, cmr2lg3wk008hqoasehidecgj batteries, rr425-ccse-t3-ccse#t5-5): yellow lid packaging (plastic, cans, cartons), blue paper and card, green glass, brown lid organic, batteries to a punto limpio, as in the Ayuntamiento de Valladolid separation guide (https://www.valladolid.es/en/ayuntamiento/catalogo-publicaciones/guia-separacion-residuos.files/861905-Guia-para-la-separaci%C3%B3n-de-residuos%20Rev.pdf, read 20 Dec 2026). Colours can vary by municipality. Not changed.",
  ...dated.map((c) => `- ${c.where}: made time-proof. ${(c.source ?? "").replace(/\|/g, "/")}`),
  "",
  "## Label",
  "",
  'The site may say "Updated for the 2027 manual" only when no live item is open as WRONG or OUTDATED (gate rr481 U1 reads the line below).',
  "",
  `OPEN WRONG/OUTDATED: ${openHard}`,
  `OPEN COPY-RISK: ${openCopy}`,
  "",
];
writeFileSync(join(process.cwd(), "src", "content", "rr481", "CCSE_2027_check.md"), md.join("\n"));
writeFileSync(
  join(process.cwd(), "src", "content", "rr481", "ccse-2027-live-updates.json"),
  JSON.stringify(live.map((f) => ({ id: f.id, verdict: f.verdict, why: f.evidence, replacement: f.replacement })), null, 1) + "\n",
);
console.log(`live items flagged: ${live.length} · still open: WRONG/OUTDATED ${openHard}, COPY-RISK ${openCopy}`);
