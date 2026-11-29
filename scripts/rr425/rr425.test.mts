// RR-425 · unit tests (no database, no network): `npm run gate:rr425:proof`.
//   shapes · every answer kind · scoring (known-right, known-wrong, boundary, malformed) · keys server-side · review · packs ·
//   listen-check judge (Spanish numbers) · voices (es-ES default, one per speaker, the live items' own varieties) · the fixed DELE
//   estimate (no 25% floor, SoT groups, C2) · the owner write's plan (fresh, equal, drifted, twin, failed clip) · every gate PASSES.
import assert from "node:assert/strict";
import { allTests, buildTest, EXAMS, rawExam, type ExamKey, type ModuleKey } from "../../src/lib/rr425/content";
import { problemsOf } from "../../src/lib/rr425/validate";
import { reviewTest, sanitizeTest, scoreTest, SCORE_LABEL } from "../../src/lib/rr425/test";
import { allPackUnits } from "../../src/lib/rr425/packs";
import { esNumber, judgeClip, listenWords } from "../../src/lib/rr425/listen-check";
import { clipForLive, clipForScript, ES_VOICES } from "../../src/lib/rr425/audio";
import { decide, targetRows, type LiveRow } from "../../src/lib/rr425/plan";
import { TRADEMARKS } from "../../src/lib/rr425/labels";
import { estimateSkill } from "../../src/lib/spanish/scoring";
import { scoreDele } from "../../src/lib/spanish/engines/dele";
import { findExam, practiceExam, EXAMS as LIVE_EXAMS } from "../../src/lib/spanish/exams";
import { GATES } from "./gates";

let pass = 0, fail = 0;
const t = (name: string, f: () => void | Promise<void>) => Promise.resolve().then(f).then(() => { pass++; console.log(`  PASS  ${name}`); }, (e) => { fail++; console.log(`  FAIL  ${name}\n        ${String((e as Error).message).split("\n").slice(0, 6).join("\n        ")}`); });
const ex = (k: ExamKey) => EXAMS.find((e) => e.key === k)!;
const mt = (k: ExamKey, m: ModuleKey, n = 1) => buildTest(ex(k), m, rawExam(ex(k).name)!.tests[n - 1]);
const key = (p: ReturnType<typeof mt>) => Object.fromEntries(p.teile.flatMap((x) => x.items.map((i) => [i.id, i.answer])));
const wrong = (p: ReturnType<typeof mt>) => Object.fromEntries(p.teile.flatMap((x) => x.items.map((i) => [i.id, i.kind === "MC" ? i.options!.find((o) => o.id !== i.answer)!.id : x.letters.find((l) => l !== i.answer)!])));
const clone = <T,>(x: T): T => JSON.parse(JSON.stringify(x));

await t("every one of the 60 shipped test papers has its official shape (items per tarea); 1,865 items", () => {
  const all = allTests();
  assert.equal(all.length, 60);
  for (const r of all) { const p = buildTest(r.exam, r.module, r.test); assert.deepEqual(p.teile.map((x) => x.items.length), r.exam.shape[r.module], `${r.exam.key} T${r.test.n} ${r.module}`); assert.deepEqual(problemsOf(p), []); }
  assert.equal(all.reduce((n, r) => n + buildTest(r.exam, r.module, r.test).teile.reduce((m, x) => m + x.items.length, 0), 0), 1865);
});
await t("DELE C2 Prueba 1 is ONE paper: tareas 1–7 (reading 1–3, listening 4–7), 52 items, 105 minutes", () => {
  const p = mt("dele-c2", "p1");
  assert.deepEqual(p.teile.map((x) => x.n), [1, 2, 3, 4, 5, 6, 7]);
  assert.deepEqual(p.teile.map((x) => x.audio), [false, false, false, true, true, true, true]);
  assert.equal(p.teile.reduce((n, x) => n + x.items.length, 0), 52);
  assert.equal(ex("dele-c2").minutes.p1, 105);
});
await t("official times: CCSE 45 · A1 45/25 · A2 60/40 · B1 70/40 · B2 70/40 · C1 90/50", () => {
  assert.equal(ex("ccse").minutes.ccse, 45);
  const want: Record<string, [number, number]> = { "dele-a1": [45, 25], "dele-a2": [60, 40], "dele-b1": [70, 40], "dele-b2": [70, 40], "dele-c1": [90, 50] };
  for (const [k, [ce, co]] of Object.entries(want)) assert.deepEqual([ex(k as ExamKey).minutes.ce, ex(k as ExamKey).minutes.co], [ce, co], k);
  assert.ok(targetRows(() => true).every((r) => { const p = r.payload as { exam: ExamKey; module: ModuleKey }; return r.timeLimitSeconds === ex(p.exam).minutes[p.module]! * 60; }));
});
await t("shape: one item missing fails; tareas out of order fail; a listening part without its play count fails", () => {
  const p = clone(mt("dele-b1", "ce")); p.teile[0].items.pop(); assert.match(problemsOf(p).join(), /shape 5\/6\/6\/6\/6 differs from the official 6\/6\/6\/6\/6/);
  const q = clone(mt("dele-a1", "co")); [q.teile[0], q.teile[1]] = [q.teile[1], q.teile[0]]; assert.ok(problemsOf(q).some((x) => /out of order/.test(x)));
  const r = clone(mt("dele-a2", "co")); r.teile[1].plays = 0; assert.ok(problemsOf(r).some((x) => /does not say how often/.test(x)));
});
await t("kinds: MC3 everywhere; the CCSE's Tarea 2 is Verdadero/Falso (2 options); every listening part is played twice", () => {
  assert.ok(mt("ccse", "ccse").teile[1].items.every((i) => i.options!.length === 2));
  assert.ok(mt("ccse", "ccse").teile[0].items.every((i) => i.options!.length === 3));
  for (const r of allTests()) for (const x of buildTest(r.exam, r.module, r.test).teile) if (x.audio) assert.equal(x.plays, 2, `${r.exam.key} ${x.n}`);
});
await t("matching letters come from the part (A1 CE T2 a–i, C1 CO T1 a–l, A2 CO T3 Javier/Clara/ninguno a–c)", () => {
  assert.deepEqual(mt("dele-a1", "ce").teile[1].letters, [..."abcdefghi"]);
  assert.deepEqual(mt("dele-c1", "co").teile[0].letters, [..."abcdefghijkl"]);
  assert.deepEqual(mt("dele-a2", "co").teile[2].letters, ["a", "b", "c"]);
});
await t("key: two keys fail; a matching answer outside its letters fails; a missing why fails; an 'in order' part repeating a statement fails", () => {
  const p = clone(mt("dele-b2", "co")); p.teile[0].items[3].answer = "a,b"; assert.ok(problemsOf(p).some((x) => /not exactly one of the options/.test(x)));
  const q = clone(mt("dele-a1", "ce")); q.teile[1].items[0].answer = "m"; assert.ok(problemsOf(q).some((x) => /not in the part's letters a–i/.test(x)));
  const r = clone(mt("dele-c1", "ce")); r.teile[0].items[0].why = ""; assert.ok(problemsOf(r).some((x) => /no why/.test(x)));
  const s = clone(mt("dele-c1", "co")); s.teile[0].items[1].answer = s.teile[0].items[0].answer; assert.ok(problemsOf(s).some((x) => /repeats a statement/.test(x)));
});
await t("scoring: known-right = max; known-wrong = 0 (every exam, every paper)", () => {
  for (const e of EXAMS) for (const m of e.modules) {
    const p = mt(e.key, m, 2);
    const max = e.shape[m]!.reduce((a, b) => a + b, 0);
    const s = scoreTest(p, { answers: key(p) });
    assert.deepEqual([s.pointsEarned, s.pointsMax], [max, max], `${e.key} ${m}`);
    assert.equal(scoreTest(p, { answers: wrong(p) }).pointsEarned, 0, `${e.key} ${m}`);
  }
});
await t("scoring: boundary — all but one right = max−1; one right = 1; empty = 0; letters are exact", () => {
  const p = mt("dele-b2", "ce");
  const k = key(p), ids = Object.keys(k);
  assert.equal(scoreTest(p, { answers: { ...k, [ids[0]]: "" } }).pointsEarned, 35);
  assert.equal(scoreTest(p, { answers: { [ids[5]]: k[ids[5]] } }).pointsEarned, 1);
  assert.equal(scoreTest(p, { answers: {} }).pointsEarned, 0);
  assert.equal(scoreTest(p, { answers: { [ids[0]]: k[ids[0]].toUpperCase() } }).pointsEarned, 0);
});
await t("scoring: malformed input is refused (nothing scored)", () => {
  const p = mt("dele-a2", "ce");
  for (const bad of [null, "x", { answers: "a" }, { answers: { "t1-1": ["a"] } }, { answers: { "t1-1": 3 } }, { answers: { "t1-1": "a".repeat(40) } }, { answers: {}, extra: 1 }, { answers: { "t9-9": "a" } }]) assert.throws(() => scoreTest(p, bad), JSON.stringify(bad));
});
await t("keys server-side: the client copy has no key, no why, no listening script; reading keeps its texts", () => {
  const co = JSON.stringify(sanitizeTest(mt("dele-b1", "co"))), ce = sanitizeTest(mt("dele-c1", "ce"));
  assert.ok(!/"answer"|"why"|"body"/.test(co));
  assert.ok(!/"answer"|"why"/.test(JSON.stringify(ce)));
  assert.ok(ce.teile[0].texts[0].body!.length > 200);
  const c2 = sanitizeTest(mt("dele-c2", "p1"));
  assert.ok(c2.teile.slice(3).every((x) => x.texts.every((y) => y.body === undefined && y.audio)));
  assert.ok(c2.teile.slice(0, 3).every((x) => x.texts.every((y) => !!y.body)));
});
await t("after submit: the learner's answer, the right answer and the why; the honest label; the trademark line word for word", () => {
  const p = mt("dele-a1", "ce");
  const first = p.teile[0].items[0];
  const r = reviewTest(p, { answers: { [first.id]: first.answer } });
  assert.equal(r.total, 25); assert.equal(r.correct, 1);
  assert.ok(r.teile[0].rows[0].ok); assert.equal(r.teile[0].rows[0].why, first.why);
  assert.equal(r.teile[1].rows[0].your, "—");
  assert.equal(SCORE_LABEL, "AlmiSpanish practice estimate, not an official score");
  assert.equal(TRADEMARKS, "DELE is a diploma of the Instituto Cervantes on behalf of the Spanish Ministry of Education; CCSE is a test of the Instituto Cervantes. AlmiSpanish is not affiliated with them.");
});
await t("packs: 120 units (6 levels × 15 writing + 5 speaking); 7 B2 recordings; 10 C1/C2 conferences; models only on the model side", () => {
  const all = allPackUnits();
  assert.equal(all.length, 120);
  assert.equal(all.filter((u) => u.kind === "write").length, 90);
  assert.equal(all.filter((u) => u.recording).length, 7);
  assert.equal(all.filter((u) => u.conference).length, 10);
  assert.ok(all.every((u) => u.model.length > 1 && !JSON.stringify(u.task).includes("### Modelo")));
});
await t("listen check: Spanish numbers count as words; a different script fails", () => {
  assert.equal(esNumber(21), "veintiuno"); assert.equal(esNumber(45), "cuarenta y cinco"); assert.equal(esNumber(100), "cien"); assert.equal(esNumber(1978), "mil novecientos setenta y ocho"); assert.equal(esNumber(38000), "treinta y ocho mil");
  assert.deepEqual(listenWords("06 22"), ["cero", "seis", "veintidos"]);
  assert.ok(judgeClip("El tren sale a las diez y cuesta treinta y ocho mil euros.", "El tren sale a las 10 y cuesta 38.000 €.").ok);
  assert.ok(!judgeClip("El tren saldrá con veinte minutos de retraso por la vía ocho.", "Hoy hace muy buen tiempo en toda la región del norte.").ok);
});
await t("voices: es-ES by default; every speaker of a clip has its own voice; labels are not spoken; live varieties honoured", () => {
  const two = clipForScript("MUJER: Hola.\nHOMBRE: Buenas tardes.", "", "k");
  assert.ok(two.lines.every((l) => l.voice.startsWith("es-ES-"))); assert.notEqual(two.lines[0].voice, two.lines[1].voice);
  assert.deepEqual(two.lines.map((l) => l.text), ["Hola.", "Buenas tardes."]);
  const men = clipForScript("ANDRÉS: Hola.\nJAVIER: ¿Qué tal?\nPABLO: Bien.", "", "k2");
  assert.equal(new Set(men.lines.map((l) => l.voice)).size, 3); assert.equal(men.lines[0].voice, ES_VOICES.M[0]);
  const live = clipForLive("—Buenos días. —Un café, por favor.", [{ role: "Camarero", voice: "es-ES-male" }, { role: "Cliente", voice: "es-MX-female" }], "x");
  assert.deepEqual(live.lines.map((l) => [l.voice, l.text]), [["es-ES-AlvaroNeural", "Buenos días."], ["es-MX-DaliaNeural", "Un café, por favor."]]);
  assert.notEqual(clipForScript("MUJER: Hola.", "", "k").id, clipForScript("MUJER: Hola!", "", "k").id, "changed text = another clip id");
});
await t("G6: the per-item DELE estimate has no 25% floor; groups are reading+writing / listening+speaking; C2 says three papers", () => {
  const b1 = findExam("dele-b1")!;
  const e = estimateSkill(b1, "listening", 0.1, "B1");
  assert.ok(!/25%|floor/.test(e.note), e.note); assert.equal(e.group, "II");
  assert.equal(estimateSkill(b1, "writing", 0.5, "B1").group, "I");
  assert.match(estimateSkill(findExam("dele-c2")!, "reading", 0.5, "C2").note, /three papers .*20 points in each paper/);
  const r = scoreDele({ reading: 25, writing: 5, listening: 25, speaking: 5 }, "B1");
  assert.equal(r.apto, "APTO", "30 in each group passes; no per-skill or overall rule");
  assert.equal(scoreDele({ reading: 25, writing: 4, listening: 25, speaking: 25 }, "A2").apto, "NO APTO");
});
await t("G6(d): SIELE is information only — no practice door, the submit refuses it", () => {
  assert.equal(practiceExam("siele-global"), undefined);
  assert.ok(findExam("siele-global") && !findExam("siele-global")!.practice);
  assert.ok(LIVE_EXAMS.filter((x) => x.family !== "SIELE").every((x) => x.practice));
});
await t("owner write plan: fresh → 60 creates; equal → already; drifted → BLOCKED; a twin title → BLOCKED; a failed clip → that test inactive", () => {
  const target = targetRows(() => true);
  assert.equal(target.length, 60);
  assert.equal(decide(target, []).filter((d) => d.kind === "create").length, 60);
  const asLive = (r: (typeof target)[number]): LiveRow => ({ id: r.id, level: r.level, skill: r.skill, taskType: r.taskType, examFamily: r.examFamily, title: r.title, prompt: r.prompt, payload: JSON.parse(JSON.stringify(r.payload)), topicTag: r.topicTag, timeLimitSeconds: r.timeLimitSeconds, active: r.active });
  const live = target.map(asLive);
  assert.equal(decide(target, live).filter((d) => d.kind === "already").length, 60);
  const drift = clone(live); (drift[0].payload as { test: number }).test = 9;
  assert.equal(decide(target, drift).filter((d) => d.kind === "blocked").length, 1);
  assert.match(JSON.stringify(decide(target, [{ ...live[3], id: "someone-else" }]).find((d) => d.kind === "blocked")), /already live as someone-else/);
  const bad = targetRows(() => false);
  const withAudio = (r: (typeof bad)[number]) => (r.payload as { teile: { audio: boolean }[] }).teile.some((x) => x.audio);
  assert.ok(bad.filter(withAudio).every((r) => !r.active)); assert.ok(bad.filter((r) => !withAudio(r)).every((r) => r.active));
  assert.equal(bad.filter(withAudio).length, 30, "25 DELE listening papers + 5 DELE C2 Prueba 1");
});
await t("every RR-425 gate PASSES on the shipped state", () => {
  const bad = Object.entries(GATES).map(([n, g]) => [n, g()] as const).filter(([, p]) => p.length);
  assert.deepEqual(bad.map(([n, p]) => `${n}: ${p.slice(0, 3).join(" | ")}`), []);
});

console.log(`RR-425 tests: ${pass} pass, ${fail} fail`);
process.exit(fail ? 1 : 0);
