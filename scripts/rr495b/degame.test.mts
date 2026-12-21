// RR-495b · offline proof of the serve-time option shuffle (src/lib/spanish/degame.ts). No database, no network.
//   npx tsx scripts/rr495b/degame.test.mts
//
// D1  one question: the served key is still the RIGHT TEXT, the ids are the item's own position letters, the order is the same on
//     every call and for a copy whose key was stripped; true/false keeps its order; an all-numeric set is sorted; a key that is not
//     one of the options is left alone.
// D2  the live CCSE mock pool (scripts/rr495b/ccse-mock-pool.json, the authored rows): AS AUTHORED, a learner who always picks the
//     same letter passes a CCSE simulacro (15 of 25) — the defect; AS SERVED, no letter passes even 1 in 200 simulacros, and every
//     row's served key is the authored key's text.
// D3  every place that shows or marks an objective item reads it through servedItem() — the page and the marking must agree, or a
//     right answer is marked wrong.
// D5  /programs shows no imported name with a repeated little word ("Grado en en …"); the slugs (URLs) are unchanged.
// D6  a part answered from a letter list sends no message index to the client (some imported indexes name the wrong message).
// D7  the listen check hears an on-the-hour time as Spanish says it ("las 14:00" = "las dos"), and still fails a wrong hour.
// D4  the CCSE read-aloud plan (needs.ts, snapshot-ccse.mts) reads the options in the served order, and the committed snapshot is
//     in that order.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { degamePayload, permuteQuestion } from "../../src/lib/spanish/degame";
import { CCSE_MOCK_COMPOSITION, CCSE_PASS, CCSE_QUESTIONS } from "../../src/lib/spanish/engines/ccse";
import { PROGRAMMES, cleanProgrammeName } from "../../src/lib/seo/programmes";
import { sanitizeTest } from "../../src/lib/rr425/test";
import { judgeClip } from "../../src/lib/rr425/listen-check";
import type { TestPayload } from "../../src/lib/rr425/content";
import rawProgrammes from "../../src/data/spanish-programmes.json";

let failed = 0;
let passed = 0;
function t(name: string, fn: () => void) {
  try { fn(); passed++; console.log(`  PASS  ${name}`); } catch (e) { failed++; console.log(`  FAIL  ${name}\n        ${(e as Error).message.split("\n")[0]}`); }
}
const read = (f: string) => readFileSync(f, "utf8").replace(/\r\n/g, "\n");

type Opt = { id: string; text: string };
const textOf = (opts: Opt[], id: string | undefined) => opts.find((o) => o.id === id)?.text;

// ── D1 ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
const abc: Opt[] = [{ id: "a", text: "La monarquía parlamentaria" }, { id: "b", text: "La república federal" }, { id: "c", text: "La república presidencialista" }];
t("D1 the served key is the right text, under the item's own position letters", () => {
  for (let k = 0; k < 300; k++) {
    const r = permuteQuestion(abc, "a", `unit-${k}`)!;
    assert.deepEqual(r.options.map((o) => o.id), ["a", "b", "c"]);
    assert.equal(textOf(r.options, r.answer), "La monarquía parlamentaria");
    assert.deepEqual(r.options.map((o) => o.text).sort(), abc.map((o) => o.text).sort());
  }
});
t("D1 the order is the same every time and for a copy without its key (the page and the marking agree)", () => {
  for (let k = 0; k < 100; k++) {
    const a = permuteQuestion(abc, "b", `same-${k}`)!, b = permuteQuestion(abc, "b", `same-${k}`)!, c = permuteQuestion(abc, undefined, `same-${k}`)!;
    assert.deepEqual(a, b);
    assert.deepEqual(a.options, c.options);
  }
});
t("D1 the authored first option lands on every position (not left at a)", () => {
  const at = [0, 0, 0];
  for (let k = 0; k < 3000; k++) at[permuteQuestion(abc, "a", `pos-${k}`)!.options.findIndex((o) => o.text === abc[0].text)]++;
  for (const n of at) assert.ok(n > 850 && n < 1150, `positions ${at}`);
});
t("D1 upper-case letters stay upper-case; true/false keeps its ids and key; a numeric set is sorted; a key outside the options is left alone", () => {
  const ABC = abc.map((o, i) => ({ ...o, id: "ABC"[i] }));
  assert.deepEqual(permuteQuestion(ABC, "A", "u")!.options.map((o) => o.id), ["A", "B", "C"]);
  // true/false keeps its ids and its key; only the order on screen is drawn, and Verdadero is first about half the time
  let vFirst = 0;
  for (let k = 0; k < 2000; k++) {
    const tf = permuteQuestion([{ id: "true", text: "Verdadero" }, { id: "false", text: "Falso" }], "true", `tf-${k}`)!;
    assert.deepEqual(tf.options.map((o) => o.id).sort(), ["false", "true"]);
    assert.equal(tf.answer, "true");
    if (tf.options[0].id === "true") vFirst++;
  }
  assert.ok(vFirst > 900 && vFirst < 1100, `Verdadero first ${vFirst} of 2000`);
  const num = permuteQuestion([{ id: "a", text: "1978" }, { id: "b", text: "1812" }, { id: "c", text: "1931" }], "a", "n")!;
  assert.deepEqual(num.options.map((o) => o.text), ["1812", "1931", "1978"]);
  assert.equal(textOf(num.options, num.answer), "1978");
  assert.equal(permuteQuestion(abc, "d", "x"), null);
});
t("D1 a whole test: every multiple-choice item is served in order, the letter-list matching items are untouched, the input is unchanged", () => {
  const test = { format: "rr425-es-test-v1", exam: "dele-b1", module: "ce", test: 1, teile: [
    { n: 1, letters: [], texts: [], items: [{ id: "t1-1", kind: "MC", stem: "?", options: abc, answer: "a", text: 0, why: "" }] },
    { n: 2, letters: ["A", "B", "C"], texts: [], items: [{ id: "t2-1", kind: "MATCH", stem: "?", answer: "B", text: 0, why: "" }] },
  ] };
  const before = JSON.stringify(test);
  const out = degamePayload("row-1", test) as typeof test;
  assert.equal(JSON.stringify(test), before, "the input was changed");
  const mc = out.teile[0].items[0] as { options: Opt[]; answer: string };
  assert.equal(textOf(mc.options, mc.answer), "La monarquía parlamentaria");
  assert.deepEqual(out.teile[1].items[0], test.teile[1].items[0]);
});

// ── D2 ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
type PoolRow = { id: string; tarea: number; q: { id: string; options: Opt[] | null; answer: string } };
const pool = (JSON.parse(read("scripts/rr495b/ccse-mock-pool.json")) as { rows: PoolRow[] }).rows;
const served = pool.map((r) => {
  const p = degamePayload(r.id, { tarea: r.tarea, questions: [r.q] }) as { questions: PoolRow["q"][] };
  return { ...r, q: p.questions[0] };
});
// seeded draw (the app draws with Math.random; the proof needs to be reproducible)
let s = 20261221;
const rnd = () => ((s = (Math.imul(s ^ (s >>> 15), 1 | s) + 0x6d2b79f5) >>> 0) / 4294967296);
function simulacro(rows: PoolRow[]): PoolRow[] {
  const out: PoolRow[] = [];
  for (const [tarea, want] of Object.entries(CCSE_MOCK_COMPOSITION)) {
    const b = rows.filter((r) => r.tarea === Number(tarea));
    for (let i = 0; i < want && b.length; i++) out.push(b.splice(Math.floor(rnd() * b.length), 1)[0]);
  }
  return out.slice(0, CCSE_QUESTIONS);
}
const passRate = (rows: PoolRow[], pick: (r: PoolRow) => string, n = 4000) => {
  let pass = 0;
  for (let k = 0; k < n; k++) if (simulacro(rows).filter((r) => pick(r) === r.q.answer).length >= CCSE_PASS) pass++;
  return pass / n;
};
const letter = (i: number) => (r: PoolRow) => (r.q.options ? r.q.options[Math.min(i, r.q.options.length - 1)].id : "true");
t(`D2 the fixture is the live mock pool: ${pool.length} rows, every tarea present`, () => {
  assert.ok(pool.length >= 300);
  for (const tarea of Object.keys(CCSE_MOCK_COMPOSITION)) assert.ok(pool.some((r) => r.tarea === Number(tarea)), `tarea ${tarea}`);
});
t("D2 AS AUTHORED (the defect): always the first letter passes the CCSE simulacro", () => {
  const r = passRate(pool, letter(0));
  assert.ok(r > 0.9, `always "a" passed ${(r * 100).toFixed(1)}% of simulacros`);
});
// The bar is a learner who GUESSES (a random option on every question), in the same simulacros: a fixed letter must not do better
// than that by more than half a percentage point. As authored, "always a" passed >90%; a guesser passes well under 1%.
t("D2 AS SERVED: always the same letter (first, second or last) does no better than guessing at random", () => {
  const N = 20000;
  const guess = passRate(served, (r) => (r.q.options ? r.q.options[Math.floor(rnd() * r.q.options.length)].id : "true"), N);
  const rates = [0, 1, 2].map((i) => passRate(served, letter(i), N));
  console.log(`        simulacros passed (of ${N}): guessing ${(guess * 100).toFixed(2)}% · always 1st ${(rates[0] * 100).toFixed(2)}% · always 2nd ${(rates[1] * 100).toFixed(2)}% · always last ${(rates[2] * 100).toFixed(2)}%`);
  rates.forEach((r, i) => assert.ok(r <= guess + 0.005 && r < 0.01, `always letter ${i + 1} passed ${(r * 100).toFixed(2)}% against ${(guess * 100).toFixed(2)}% for guessing`));
});
t("D2 AS SERVED: no position holds more than 40% of the keys; every served key is the authored key's text", () => {
  const at: Record<number, number> = {};
  for (const r of served) if (r.q.options) at[r.q.options.findIndex((o) => o.id === r.q.answer)] = (at[r.q.options.findIndex((o) => o.id === r.q.answer)] ?? 0) + 1;
  const total = Object.values(at).reduce((a, b) => a + b, 0);
  for (const n of Object.values(at)) assert.ok(n / total <= 0.4, `key positions ${JSON.stringify(at)}`);
  pool.forEach((r, i) => assert.equal(textOf(served[i].q.options ?? [], served[i].q.answer) ?? served[i].q.answer, textOf(r.q.options ?? [], r.q.answer) ?? r.q.answer, r.id));
});

// ── D3 ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
const READS: [string, RegExp][] = [
  ["src/lib/spanish/session.ts", /return rows\.map\(\(r\) => servedItem\(r\)\);/],
  ["src/lib/spanish/session.ts", /shuffle\(chosen\)\.slice\(0, count\)\.map\(\(r\) => servedItem\(r\)\)/],
  ["src/app/api/spanish/submit/route.ts", /const item = servedItem\(await prisma\.spanishItem\.findUnique\(/],
  ["src/app/api/spanish/ccse-mock/submit/route.ts", /\}\)\)\.map\(\(r\) => servedItem\(r\)\);/],
  ["src/app/(app)/practice/tests/[itemId]/page.tsx", /const item = servedItem\(await prisma\.spanishItem\.findFirst\(/],
  ["src/app/api/spanish/test/submit/route.ts", /const item = servedItem\(await prisma\.spanishItem\.findFirst\(/],
  ["src/app/(app)/practice/mocks/[slug]/page.tsx", /\.map\(\(r\) => servedItem\(r\)\);/],
  ["src/app/api/spanish/audio/[itemId]/route.ts", /const item = servedItem\(await prisma\.spanishItem\.findFirst\(/],
];
t("D3 every page and route that shows or marks an objective item reads it through servedItem()", () => {
  const miss = READS.filter(([f, re]) => !re.test(read(f))).map(([f]) => f);
  assert.deepEqual(miss, []);
});
t("D3 no other bank read serves options: every other spanishItem.find* is for counts, ids or speaking", () => {
  const OTHER = ["src/app/(app)/practice/mocks/page.tsx", "src/app/(app)/practice/tests/page.tsx", "src/app/(app)/practice/speaking/[level]/page.tsx", "src/app/api/spanish/mock/task/route.ts", "src/lib/rr481/counts.ts", "src/app/api/status/route.ts"];
  const files = [...new Set([...READS.map(([f]) => f), ...OTHER])];
  for (const f of OTHER) {
    const src = read(f);
    assert.ok(!/stripAnswers|sanitizeTest|answerKey|scoreTest|markObjective/.test(src), `${f} shows or marks items without servedItem()`);
  }
  assert.equal(files.length, 13);
});

// ── D4 ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
t("D4 the read-aloud plan and the live snapshot use the served order", () => {
  assert.match(read("scripts/rr481/needs.ts"), /degamePayload\(r\.id, p\)/);
  assert.match(read("scripts/rr481/snapshot-ccse.mts"), /r\.payload = degamePayload\(r\.id, r\.payload\)/);
  const snap = (JSON.parse(read("src/content/rr481/live-ccse-snapshot.json")) as { questions: { where: string; options: Opt[] }[] }).questions;
  const byId = new Map(snap.map((q) => [q.where, q]));
  let checked = 0;
  for (const r of served) {
    const q = byId.get(r.id);
    if (!q || !r.q.options) continue;
    assert.deepEqual(q.options.map((o) => o.text), r.q.options.map((o) => o.text), `${r.id}: the snapshot is not in the served order`);
    checked++;
  }
  assert.ok(checked >= 300, `only ${checked} rows matched the snapshot`);
});

// ── D5 ──
t("D5 no programme name repeats a little word, the 21 imported slips are cleaned, and no slug changed", () => {
  const raw = rawProgrammes as { slug: string; name: string }[];
  const doubled = /(^|[\s(])(\p{L}+)\s+\2(?=[\s,.)]|$)/iu;
  assert.deepEqual(PROGRAMMES.filter((p) => doubled.test(p.name)).map((p) => p.name), []);
  assert.equal(raw.filter((p) => cleanProgrammeName(p.name) !== p.name).length, 21);
  assert.deepEqual(PROGRAMMES.map((p) => p.slug), raw.map((p) => p.slug));
  assert.equal(cleanProgrammeName("Grado en en Veterinaria por la Universidad CEU Cardenal Herrera"), "Grado en Veterinaria por la Universidad CEU Cardenal Herrera");
  assert.equal(cleanProgrammeName("Maestria En En Administracion (Mba)"), "Maestria En Administracion (Mba)");
  assert.equal(cleanProgrammeName("Grado en Enfermería"), "Grado en Enfermería");
});

// ── D6 ──
t("D6 a letter-list part sends -1 as every item's message index; a message part keeps its index", () => {
  const p = { format: "rr425-es-test-v1", exam: "dele-b1", module: "co", test: 1, teile: [
    { n: 1, head: "", anweisung: "", letters: ["A", "B"], ads: [{ id: "A", text: "x" }, { id: "B", text: "y" }], audio: true, plays: 2, texts: [{ title: "Mensaje 3", body: "…" }], items: [{ id: "t1-1", kind: "MATCH", stem: "?", answer: "A", text: 7, why: "" }] },
    { n: 2, head: "", anweisung: "", letters: [], ads: [], audio: true, plays: 2, texts: [{ title: "Diálogo", body: "…" }], items: [{ id: "t2-1", kind: "MC", stem: "?", options: abc, answer: "a", text: 0, why: "" }] },
  ] } as unknown as TestPayload;
  const c = sanitizeTest(p);
  assert.equal(c.teile[0].items[0].text, -1);
  assert.equal(c.teile[1].items[0].text, 0);
});

// ── D7 ──
t("D7 the listen check accepts \"las 14:00\" said as \"las dos\", and still fails a wrong hour or a cut line", () => {
  const script = "¿A qué hora se suele almorzar en España, en general? A. Entre las 11:00 y las 12:00. B. Entre las 14:00 y las 15:00. C. Entre las 17:00 y las 18:00.";
  assert.ok(judgeClip(script, "¿A qué hora se suele almorzar en España, en general? A. Entre las 11 y las 12. B. Entre las 2 y las 3. C. Entre las 5 y las 6.").ok);
  assert.ok(judgeClip(script, "¿A qué hora se suele almorzar en España, en general? A. Entre las once y las doce. B. Entre las dos y las tres. C. Entre las cinco y las seis.").ok);
  assert.ok(!judgeClip(script, "¿A qué hora se suele almorzar en España, en general? A. Entre las 11 y las 12. B. Entre las 4 y las 6. C. Entre las 8 y las 9.").ok, "wrong hours passed");
  assert.ok(!judgeClip(script, "¿A qué hora se suele almorzar en España, en general? A. Entre las 11 y las 12.").ok, "a cut clip passed");
});

console.log(`\nRR-495b degame: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
