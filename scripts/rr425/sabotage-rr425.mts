// RR-425 · SABOTAGE: every RR-425 gate must turn RED on a planted fault and GREEN again after the restore. Each fault is planted in
// the REAL file production consumes; the build's own gate (scripts/rr425/rr425-gate.mts, the `gate:rr425` step of the build) runs as
// a hidden child process; the file is then restored from its byte backup (sha256 checked) and the gate must be GREEN again.
// Run it only when nothing else is using these files (no render, no transcription, no commit).
//   npx tsx scripts/rr425/sabotage-rr425.mts
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { judgeClip } from "../../src/lib/rr425/listen-check";
import { spokenText } from "../../src/lib/rr425/audio";
import { audioJobs } from "./jobs";

const ROOT = process.cwd();
const sha = (b: Buffer) => createHash("sha256").update(b).digest("hex");
const P = (...p: string[]) => join(ROOT, ...p);
function gate(): { code: number; out: string } {
  const r = spawnSync(process.execPath, [P("node_modules", "tsx", "dist", "cli.mjs"), P("scripts", "rr425", "rr425-gate.mts")], { cwd: ROOT, windowsHide: true, encoding: "utf8", shell: false });
  return { code: r.status ?? 1, out: `${r.stdout}\n${r.stderr}` };
}
let ok = 0, bad = 0, n = 0;
const lines: string[] = [];
const log = (l: string) => { console.log(l); lines.push(l); };
function plant(name: string, file: string, change: (s: Buffer) => Buffer, expect: RegExp) {
  n++;
  const before = readFileSync(file);
  const h = sha(before);
  let red = false, msg = "";
  try {
    const after = change(before);
    if (sha(after) === h) throw new Error(`the fault did not change ${file}`);
    writeFileSync(file, after);
    const g = gate();
    red = g.code !== 0 && expect.test(g.out);
    msg = (g.out.split("\n").find((l) => expect.test(l)) ?? g.out.split("\n").find((l) => /FAIL/.test(l)) ?? "").trim();
  } finally {
    writeFileSync(file, before);
  }
  const restored = sha(readFileSync(file)) === h;
  const green = restored && gate().code === 0;
  const pass = red && green;
  pass ? ok++ : bad++;
  log(`  ${pass ? "PASS" : "FAIL"}  #${n} ${name}: planted → ${red ? "RED" : "still GREEN (blind!)"}; restored (sha256 ${restored ? "same" : "DIFFERENT"}) → ${green ? "GREEN" : "still RED"} · ${msg.slice(0, 170)}`);
}
const swap = (from: string, to: string) => (b: Buffer) => { const s = b.toString("utf8"); if (!s.includes(from)) throw new Error(`not found: ${from.slice(0, 60)}`); return Buffer.from(s.replace(from, to)); };
type C = { exams: { name: string; tests: { modules: Record<string, { teile: { items: { answer: string; why: string }[] }[] }> }[] }[] };
const json = (f: (c: C) => void) => (b: Buffer) => { const c = JSON.parse(b.toString("utf8")) as C; f(c); return Buffer.from(JSON.stringify(c)); };
const exam = (c: C, name: string) => c.exams.find((e) => e.name === name)!;
const CONTENT_FILE = P("src", "content", "rr425", "almispanish_content_v1.json");
const page = (...p: string[]) => P("src", "app", "(app)", "practice", ...p);

const base = gate();
log(`baseline gate: exit ${base.code}`);
if (base.code !== 0) { console.log(base.out); process.exit(1); }

plant("a test with one item missing (DELE B1 Test 1, Comprensión de lectura, Tarea 1)", CONTENT_FILE, json((c) => { exam(c, "DELE B1").tests[0].modules.ce.teile[0].items.pop(); }), /dele-b1 T1 ce: shape 5\/6\/6\/6\/6 differs from the official 6\/6\/6\/6\/6/);
plant("an MC item with two keys (DELE B2 Test 2 listening, Tarea 1 item 4: 'a,b')", CONTENT_FILE, json((c) => { exam(c, "DELE B2").tests[1].modules.co.teile[0].items[3].answer = "a,b"; }), /dele-b2 T2 co part 1 t1-4: MC key "a,b" is not exactly one of the options/);
plant("a matching answer outside its letters (DELE A1 Test 3 reading, Tarea 2 item 2: 'z')", CONTENT_FILE, json((c) => { exam(c, "DELE A1").tests[2].modules.ce.teile[1].items[1].answer = "z"; }), /dele-a1 T3 ce part 2 t2-2: matching key "z" is not in the part's letters a–i/);
plant("a missing why (DELE C1 Test 4 reading, item 1)", CONTENT_FILE, json((c) => { exam(c, "DELE C1").tests[3].modules.ce.teile[0].items[0].why = ""; }), /dele-c1 T4 ce part 1 t1-1: no why/);
plant("a CCSE key that is not an option (CCSE Test 5, Tarea 2 V/F item 1: 'c')", CONTENT_FILE, json((c) => { exam(c, "CCSE").tests[4].modules.ccse.teile[1].items[0].answer = "c"; }), /ccse T5 ccse part 2 t2-1: MC key "c" is not exactly one of the options a,b/);
plant("a wrong timer (DELE A1 reading 45 → 40 min in the app's exam list)", P("src", "lib", "rr425", "content.ts"), swap("minutes: { ce: 45, co: 25 }", "minutes: { ce: 40, co: 25 }"), /dele-a1 ce: timer 40 min, the official time is 45 min/);
plant("a key leaked into the client payload (sanitizeTest keeps `answer`)", P("src", "lib", "rr425", "test.ts"),
  swap("if (i.options) ci.options = i.options;", "if (i.options) ci.options = i.options;\n          (ci as Record<string, unknown>).answer = i.answer;"), /a key \("answer"\) is in the client payload/);
plant("a listening script sent to the client (sanitizeTest keeps the body of an audio part)", P("src", "lib", "rr425", "test.ts"),
  swap("          if (t.audio) o.audio = true;\n          else o.body = x.body;", "          if (t.audio) o.audio = true;\n          o.body = x.body;"), /a listening script is in the client payload/);
plant("an input md5 changed (one byte added to the pack .md copy)", P("src", "content", "rr425", "AlmiSpanish_Pack_v1.md"), (b) => Buffer.concat([b, Buffer.from("\n")]), /AlmiSpanish_Pack_v1\.md: md5 [0-9a-f]{32}, pinned ebf7ebdcde35f8b607fa3c24ef4a5ced/);
// RR-425b: the French word the corrected content removed, planted back into each consumed file (the md5 gate turns RED too; the
// expected reason is the French-word gate's own line, so a blind French gate fails this fault)
plant('"Barème" back in a score line (the JSON, first "Puntuación AlmiSpanish")', CONTENT_FILE, swap("Puntuación AlmiSpanish", "Barème AlmiSpanish"), /almispanish_content_v1\.json: French word "Barème" ×1/);
plant('"Barème" back in a score line (the pack .md the pack pages read)', P("src", "content", "rr425", "AlmiSpanish_Pack_v1.md"), swap("Puntuación AlmiSpanish", "Barème AlmiSpanish"), /AlmiSpanish_Pack_v1\.md: French word "Barème" ×1/);
{
  const jobs = audioJobs();
  const a = jobs.find((j) => j.key === "dele-a2-t1-tarea1-text1")!, b = jobs.find((j) => j.key === "dele-a2-t1-tarea1-text2")!;
  plant(`a clip rendered from a different script (${a.key} replaced by the clip of ${b.key})`, a.file, () => readFileSync(b.file), /dele-a2-t1-tarea1-text1: the clip file is not the one that was listen-checked/);
  const tr = JSON.parse(readFileSync(P("scripts", "rr425", "transcripts.json"), "utf8")).clips as Record<string, string>;
  const j = judgeClip(spokenText(a.clip.lines), tr[b.clip.id]), own = judgeClip(spokenText(a.clip.lines), tr[a.clip.id]);
  const pass = !j.ok && own.ok;
  n++; pass ? ok++ : bad++;
  log(`  ${pass ? "PASS" : "FAIL"}  #${n} listen check on a clip of a different script: the transcript of ${b.key} against the script of ${a.key} → recall ${j.recall}, gap ${j.longestGap} (${j.ok ? "passes: blind!" : "RED"}); its own clip → recall ${own.recall} (${own.ok ? "GREEN" : "RED"})`);
}
plant("a paid TTS call on the learner path (the audio route calls OpenAI /v1/audio/speech)", P("src", "app", "api", "spanish", "audio", "[itemId]", "route.ts"),
  swap("const q = new URL(req.url).searchParams;", 'void fetch("https://api.openai.com/v1/audio/speech", { method: "POST" });\n  const q = new URL(req.url).searchParams;'), /calls the paid OpenAI speech \(TTS\) endpoint/);
plant('"official DELE score" on a page (the whole-tests page)', page("tests", "page.tsx"),
  swap('<h1 className="font-display text-3xl font-bold text-almi-ink">Whole practice tests</h1>', '<h1 className="font-display text-3xl font-bold text-almi-ink">Whole practice tests</h1>\n        <p>Your official DELE score, live.</p>'), /practice\/tests\/page\.tsx: "official DELE score"/);
plant('"resultado oficial" on a page (the test runner)', P("src", "components", "spanish", "TestRunner.tsx"),
  swap("Answer review · {review.correct}/{review.total} correct", "Answer review · su resultado oficial · {review.correct}/{review.total} correct"), /TestRunner\.tsx: "resultado oficial"/);
plant("the trademark line changed (CCSE part removed from labels.ts)", P("src", "lib", "rr425", "labels.ts"), swap(" CCSE is a test of the Instituto Cervantes.", ""), /labels\.ts lost the trademark line/);
plant("the trademark line removed from a page (the pack list page)", page("packs", "[exam]", "page.tsx"), swap("{ORIGINAL} {TRADEMARKS}", "{ORIGINAL}"), /practice\/packs\/\[exam\]\/page\.tsx: no trademark line/);
plant("a model answer on a pack page before submit (the page renders u.model)", page("packs", "[exam]", "[unit]", "page.tsx"), swap("<PackMarkdown blocks={u.task} />", "<PackMarkdown blocks={u.model} />"), /the pack page shows more than the task before submit/);
plant('the false DELE rule back on a page ("≥25% in every single skill" on /which-spanish-test)', P("src", "app", "which-spanish-test", "page.tsx"),
  swap("at A1–C1 you need at least 30 points in each of the two groups", "you need ≥25% in every single skill and at least 30 points in each of the two groups"), /the false DELE "25% per skill" rule/);
plant('the CCSE "300-pool" back in exams.ts', P("src", "lib", "spanish", "exams.ts"), swap("25 questions from the official question bank, 45 minutes", "25 questions from the official 300-pool, 45 minutes"), /CCSE line \(official question bank, 45 minutes, 15\/25\) is missing|the CCSE "300" pool/);
plant("a SIELE practice door (SIELE added back to the practice families)", P("src", "lib", "spanish", "exams.ts"), swap('export const PRACTICE_FAMILIES: ExamFamily[] = ["DELE", "CCSE"];', 'export const PRACTICE_FAMILIES: ExamFamily[] = ["DELE", "SIELE", "CCSE"];'), /the practice families include SIELE/);
plant("the practice pool draws whole tests (pickItems loses its topicTag filter)", P("src", "lib", "spanish", "session.ts"), swap("      topicTag: { not: TEST_TOPIC },\n      OR:", "      OR:"), /the practice pools \/ the CCSE mock do not exclude the whole tests/);
plant("the build gains a database write (npm run seed:append after next build)", P("package.json"), swap("prisma generate && next build", "prisma generate && next build && npm run seed:append"), /the build script writes to the database/);

const after = gate();
log(`after all restores: gate exit ${after.code}`);
log(`sabotage: ${ok} PASS, ${bad} FAIL`);
writeFileSync(P("scripts", "rr425", "sabotage-result.txt"), lines.join("\n") + "\n");
process.exit(bad || after.code ? 1 : 0);
