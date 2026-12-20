// RR-481b gate · the live CCSE corrections (owner GREEN, 20 Dec 2026) stay corrected everywhere the text comes from:
//   C1 CORRECTED  every live item round 1 flagged WRONG / OUTDATED / COPY-RISK (src/content/rr481/ccse-2027-live-updates.json) has a
//                 correction in src/content/rr481b/ccse-live-corrections.json; each correction's key is one of its options; every
//                 WRONG / OUTDATED / DATE-SENSITIVE correction names its official source with a URL and a date
//   C2 SOURCES    a reseed or a rebuild gives the corrected text: each bank correction's stem, options and key are in its seed files
//                 (scripts/seed/raw3 + batch3.ts, or ccse.ts) and each whole-test correction comes out of the RR-425 test builder
//   C3 READ-ALOUD the CCSE read-aloud snapshot (src/content/rr481/live-ccse-snapshot.json) holds the corrected stem of every corrected
//                 ACTIVE question, so its clip speaks the new text
//   U2 LABEL      "Updated for the 2027 manual" appears only if the check file records OPEN WRONG/OUTDATED: 0 AND OPEN COPY-RISK: 0
//                 and C1 holds
//   npx tsx scripts/gates/rr481b-ccse-corrections.mts             → GREEN or RED with the rule that failed
//   npx tsx scripts/gates/rr481b-ccse-corrections.mts --red=all   → each injected fault must turn the gate RED by its own rule
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { CCSE_CORRECTIONS, type CcseCorrection } from "../../src/lib/rr481b/corrections";
import { allTests, buildTest, testId, type TestPayload } from "../../src/lib/rr425/content";

const ROOT = join(import.meta.dirname, "..", "..");
const rd = (p: string) => (existsSync(join(ROOT, p)) ? readFileSync(join(ROOT, p), "utf8").replace(/\r\n/g, "\n") : "");
const S = (s: string) => JSON.stringify(s);

type Snap = { where: string; stem: string }[];
interface World {
  corrections: CcseCorrection[];
  flagged: { id: string; verdict: string }[];
  seeds: { raw3: string; batch3: string; ccse: string };
  built: Map<string, { stem: string; answer: string; options?: { id: string; text: string }[] }>;
  snapshot: Snap;
  inactive: Set<string>;
  check: string;
  ui: Map<string, string>;
}
function walk(dir: string, out: string[] = []): string[] {
  for (const f of readdirSync(join(ROOT, dir))) { const p = `${dir}/${f}`; if (statSync(join(ROOT, p)).isDirectory()) walk(p, out); else if (/\.(tsx?|mdx?)$/.test(f)) out.push(p); }
  return out;
}
function load(): World {
  const built = new Map<string, { stem: string; answer: string; options?: { id: string; text: string }[] }>();
  for (const t of allTests()) {
    if (t.exam.key !== "ccse") continue;
    const p: TestPayload = buildTest(t.exam, t.module, t.test);
    for (const teil of p.teile) for (const it of teil.items) built.set(`${testId(t.exam.key, t.module, t.test.n)}#${it.id}`, { stem: it.stem, answer: it.answer, options: it.options });
  }
  return {
    corrections: JSON.parse(JSON.stringify(CCSE_CORRECTIONS)),
    flagged: JSON.parse(rd("src/content/rr481/ccse-2027-live-updates.json")),
    seeds: { raw3: readdirSync(join(ROOT, "scripts/seed/raw3")).map((f) => rd(`scripts/seed/raw3/${f}`)).join("\n"), batch3: rd("scripts/seed/batch3.ts"), ccse: rd("scripts/seed/ccse.ts") },
    built,
    snapshot: (JSON.parse(rd("src/content/rr481/live-ccse-snapshot.json")) as { questions: Snap }).questions,
    // the 3 first CCSE rows (scripts/seed/ccse.ts) are inactive: they are not in the snapshot
    inactive: new Set(["cmr17n23w001iqoww1hfmsp0m", "cmr17n2zk001jqowwrt3luay5", "cmr17n3vg001kqowwwa57mjzr"]),
    check: rd("src/content/rr481/CCSE_2027_check.md"),
    ui: new Map([...walk("src/app"), ...walk("src/components")].map((p) => [p, rd(p)])),
  };
}
/** the text of one bank correction as a seed file writes it (quoted keys, either spacing, or a TS literal) */
const inSeed = (txt: string, key: string, v: string) => txt.includes(`"${key}": ${S(v)}`) || txt.includes(`"${key}":${S(v)}`) || txt.includes(`${key}: ${S(v)}`);

function check(w: World): [string, string][] {
  const bad: [string, string][] = [];
  const by = new Map(w.corrections.map((c) => [c.where, c]));
  // C1
  for (const f of w.flagged) if (!by.has(f.id)) bad.push(["C1", `${f.id} (${f.verdict}) has no correction`]);
  for (const c of w.corrections) {
    if (!c.options.some((o) => o.id === c.answer)) bad.push(["C1", `${c.where}: key ${c.answer} is not one of its options`]);
    if (c.verdict !== "COPY-RISK" && !(/https:\/\/\S+/.test(c.source ?? "") && /20\d\d/.test(c.source ?? ""))) bad.push(["C1", `${c.where} (${c.verdict}): no official source with a URL and a date`]);
  }
  // C2
  for (const c of w.corrections) {
    const [row] = c.where.split("#");
    if (row.startsWith("rr425-")) {
      const b = w.built.get(c.where);
      if (!b || b.stem !== c.stem || b.answer !== c.answer || JSON.stringify(b.options) !== JSON.stringify(c.options)) bad.push(["C2", `${c.where}: the whole-test builder does not give the corrected text`]);
      continue;
    }
    const files: [string, string][] = row.startsWith("cmr17n") ? [["scripts/seed/ccse.ts", w.seeds.ccse]] : [["scripts/seed/raw3", w.seeds.raw3], ["scripts/seed/batch3.ts", w.seeds.batch3]];
    for (const [name, txt] of files) {
      if (!inSeed(txt, "stem", c.stem)) bad.push(["C2", `${c.where}: ${name} does not hold the corrected stem`]);
      else if (c.options.some((o) => !inSeed(txt, "text", o.text))) bad.push(["C2", `${c.where}: ${name} does not hold every corrected option`]);
    }
  }
  // C3
  const snap = new Map(w.snapshot.map((q) => [q.where, q.stem]));
  for (const c of w.corrections) {
    const [row, qid] = c.where.split("#");
    if (w.inactive.has(row)) continue;
    const key = row.startsWith("rr425-") ? [...snap.keys()].find((k) => k.startsWith(`${row}#`) && k.endsWith(`#${qid}`)) : row;
    if (!key || snap.get(key) !== c.stem) bad.push(["C3", `${c.where}: the read-aloud snapshot does not hold the corrected stem`]);
  }
  // U2
  const labelled = [...w.ui].filter(([, s]) => /Updated for the 2027 manual|Actualizado (?:para|según) el manual (?:de )?2027/i.test(s)).map(([p]) => p);
  const passed = /^OPEN WRONG\/OUTDATED: 0$/m.test(w.check) && /^OPEN COPY-RISK: 0$/m.test(w.check) && !bad.some(([r]) => r === "C1");
  if (labelled.length && !passed) bad.push(["U2", `${labelled[0]}: "Updated for the 2027 manual" while the CCSE check is not passed`]);
  return bad;
}

const FAULTS: Record<string, [string, (w: World) => void]> = {
  "drop-wrong-fix": ["C1", (w) => { w.corrections = w.corrections.filter((c) => c.where !== "cmr2lbntl003hqoasjfcvj848#q1"); }],
  "fix-no-source": ["C1", (w) => { w.corrections.find((c) => c.verdict === "OUTDATED")!.source = "the manual says so"; }],
  "fix-bad-key": ["C1", (w) => { w.corrections.find((c) => c.verdict === "COPY-RISK")!.answer = "z"; }],
  "seed-old-text": ["C2", (w) => { const c = w.corrections.find((x) => x.where === "cmr2lbre7003lqoaswecmezn3#q1")!; w.seeds.batch3 = w.seeds.batch3.split(S(c.stem)).join(S("¿En qué ciudad tienen su sede las Cortes de Castilla y León, capital de la comunidad?")); }],
  "seed-old-options": ["C2", (w) => { const c = w.corrections.find((x) => x.where === "cmr17n2zk001jqowwrt3luay5#q2")!; w.seeds.ccse = w.seeds.ccse.split(S(c.options[2].text)).join(S("El Tribunal Supremo")); }],
  "builder-no-overlay": ["C2", (w) => { const k = "rr425-ccse-t4-ccse#t2-2"; w.built.set(k, { ...w.built.get(k)!, stem: "La Constitución prohíbe la pena de muerte, salvo lo que puedan disponer las leyes penales militares en tiempos de guerra." }); }],
  "snapshot-old": ["C3", (w) => { const q = w.snapshot.find((x) => x.where === "cmr2l8rn8000eqoas3000kp7x")!; q.stem = "¿Quién es el presidente del Gobierno de España en la actualidad?"; }],
  "label-copy-open": ["U2", (w) => { w.check = w.check.replace("OPEN COPY-RISK: 0", "OPEN COPY-RISK: 3"); const k = "src/components/spanish/CcseMock.tsx"; if (!/Updated for the 2027 manual/.test(w.ui.get(k)!)) w.ui.set(k, w.ui.get(k)!.replace("Simulacro CCSE</h1>", "Simulacro CCSE · Updated for the 2027 manual</h1>")); }],
};

const red = process.argv.find((a) => a.startsWith("--red="))?.slice(6);
if (red) {
  const names = red === "all" ? Object.keys(FAULTS) : red.split(",");
  let ok = 0;
  for (const n of names) {
    const [rule, inject] = FAULTS[n];
    const w = load();
    inject(w);
    const hit = check(w).filter(([r]) => r === rule);
    if (hit.length) { ok++; console.log(`RED   --red=${n.padEnd(18)} → ${rule}  ${hit[0][1].slice(0, 120)}`); } else console.log(`✗ --red=${n} did NOT turn ${rule} red`);
  }
  if (ok !== names.length) process.exit(1);
  console.log(`✓ all ${ok} injected fault(s) turned the gate RED by their own rule`);
} else {
  const w = load();
  console.log(`=== RR-481b CCSE corrections gate — ${w.corrections.length} corrections · ${w.flagged.length} flagged live items · ${w.built.size} whole-test CCSE questions · ${w.snapshot.length} read-aloud questions ===`);
  const bad = check(w);
  if (bad.length) { for (const [r, m] of bad.slice(0, 30)) console.error(`✗ ${r}  ${m}`); console.error(`RED — ${bad.length} problem(s)`); process.exit(1); }
  console.log("✓ C1 every flagged live item corrected, keys valid, official sources · C2 seeds + test builder give the corrected text · C3 read-aloud of the new text · U2 2027 label only after a passed check");
}
