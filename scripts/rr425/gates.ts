// RR-425 · the gates. Each returns its problems (empty = PASS); `npm run gate:rr425` runs them all and fails the build on any problem;
// scripts/rr425/sabotage-rr425.mts breaks each one on purpose and proves it turns RED, then GREEN after the restore. Every gate reads
// the source production consumes: the shipped content file, the built payloads, the app's own files, the clips.
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { allProblems } from "../../src/lib/rr425/validate";
import { allTests, buildTest, EXAMS } from "../../src/lib/rr425/content";
import { sanitizeTest } from "../../src/lib/rr425/test";
import { spokenText } from "../../src/lib/rr425/audio";
import { packProblems } from "../../src/lib/rr425/pack-checks";
import { md5Problems } from "./inputs";
import { audioJobs } from "./jobs";

const ROOT = process.cwd();
const sha = (b: Buffer | string) => createHash("sha256").update(b).digest("hex");
const walk = (dir: string, re: RegExp): string[] =>
  !existsSync(dir) ? [] : readdirSync(dir).flatMap((n) => { const p = join(dir, n); return statSync(p).isDirectory() ? walk(p, re) : re.test(n) ? [p] : []; });
const rel = (f: string) => relative(ROOT, f).split("\\").join("/");
const read = (...p: string[]) => readFileSync(join(ROOT, ...p), "utf8");

export const EXPECT = { rows: 60, items: 1865, testClips: 445, packClips: 7, liveClips: 110 };

export const gateMd5 = () => md5Problems();

/** G2: every shipped test in its official shape; every item has one valid key and a why; matching answers inside their letters */
export function gateShapes(): string[] {
  const r = allProblems();
  const out = [...r.problems];
  if (r.checked !== EXPECT.rows) out.push(`expected ${EXPECT.rows} test papers, the content has ${r.checked}`);
  if (r.items !== EXPECT.items) out.push(`expected ${EXPECT.items} items, the content has ${r.items}`);
  return out;
}

/** G2: every paper timed with the official time. The table is the RR-425 command's, kept HERE on its own (not read from content.ts),
 *  so a wrong minute in the app's exam list is caught. */
export const OFFICIAL_MINUTES: Record<string, Record<string, number>> = {
  ccse: { ccse: 45 },
  "dele-a1": { ce: 45, co: 25 },
  "dele-a2": { ce: 60, co: 40 },
  "dele-b1": { ce: 70, co: 40 },
  "dele-b2": { ce: 70, co: 40 },
  "dele-c1": { ce: 90, co: 50 },
  "dele-c2": { p1: 105 },
};
export function gateTimes(): string[] {
  const out: string[] = [];
  for (const e of EXAMS) {
    const want = OFFICIAL_MINUTES[e.key];
    if (!want) { out.push(`${e.key}: no official time`); continue; }
    for (const m of e.modules) if (e.minutes[m] !== want[m]) out.push(`${e.key} ${m}: timer ${e.minutes[m]} min, the official time is ${want[m]} min`);
  }
  for (const r of allTests()) {
    const row = `${r.exam.key} ${r.module}`;
    if (!OFFICIAL_MINUTES[r.exam.key]?.[r.module]) out.push(`${row}: a paper with no official time`);
  }
  const page = read("src", "app", "(app)", "practice", "tests", "[itemId]", "page.tsx");
  if (!/minutes=\{exam\.minutes\[p\.module\]!\}/.test(page)) out.push("the test page does not time the paper with its official minutes");
  return out;
}

/** G3: no key, no why and no listening script in what the client receives before submit */
export function gateKeysServerSide(sanitize = sanitizeTest): string[] {
  const out: string[] = [];
  for (const r of allTests()) {
    const p = buildTest(r.exam, r.module, r.test);
    const json = JSON.stringify(sanitize(p));
    const where = `${r.exam.key} T${r.test.n} ${r.module}`;
    if (/"answer"\s*:/.test(json)) out.push(`${where}: a key ("answer") is in the client payload`);
    if (/"why"\s*:/.test(json)) out.push(`${where}: a why is in the client payload`);
    for (const t of p.teile) {
      // a why that only repeats the task's own words (texts, lettered options, stems) is not a leak: those words are on the page
      // for everyone. A leak is a why whose text is in the client copy but NOT in the task material.
      const taskText = JSON.stringify({ texts: t.audio ? [] : t.texts, ads: t.ads, anweisung: t.anweisung, stems: t.items.map((x) => [x.stem, x.options]) });
      for (const i of t.items) {
        const w = JSON.stringify(i.why).slice(1, -1);
        if (i.why.length > 25 && json.includes(w) && !taskText.includes(w)) out.push(`${where} ${i.id}: its why is in the client payload`);
      }
      if (t.audio) for (const x of t.texts) if (json.includes(JSON.stringify(x.body.slice(0, 60)).slice(1, -1))) out.push(`${where} tarea ${t.n}: a listening script is in the client payload`);
    }
  }
  const page = read("src", "app", "(app)", "practice", "tests", "[itemId]", "page.tsx");
  if (!/payload=\{sanitizeTest\(p\)\}/.test(page) || /payload=\{(item\.payload|p)\}/.test(page)) out.push("the test page does not send the sanitized copy");
  const route = read("src", "app", "api", "spanish", "test", "submit", "route.ts");
  if (!/scoreTest\(item\.payload, body\.response\)/.test(route) || !/review: reviewTest\(/.test(route)) out.push("the test submit route does not score from the server-side payload");
  return out;
}

/** G5: every clip (test + B2 pack + live) rendered from its own script, the file that was checked, listen check passed */
export function gateAudio(): string[] {
  const out: string[] = [];
  const mf = join(ROOT, "src", "content", "rr425-audio", "manifest.json");
  if (!existsSync(mf)) return ["no audio manifest"];
  const m = JSON.parse(readFileSync(mf, "utf8")) as Record<string, { file: string; sha256: string; textSha256: string; listen: { ok: boolean } }>;
  const jobs = audioJobs();
  const by = (s: string) => jobs.filter((j) => j.source === s).length;
  if (by("test") !== EXPECT.testClips || by("pack") !== EXPECT.packClips || by("live") !== EXPECT.liveClips)
    out.push(`expected ${EXPECT.testClips} test + ${EXPECT.packClips} pack + ${EXPECT.liveClips} live clips, found ${by("test")} + ${by("pack")} + ${by("live")}`);
  for (const j of jobs) {
    const e = m[j.clip.id];
    if (!e) { out.push(`${j.key}: no checked clip ${j.clip.id} (its script changed, or it was never rendered)`); continue; }
    if (e.textSha256 !== sha(spokenText(j.clip.lines))) out.push(`${j.key}: the clip was checked against another text`);
    const f = join(ROOT, "public", ...e.file.split("/"));
    if (!existsSync(f)) out.push(`${j.key}: clip file missing`);
    else if (sha(readFileSync(f)) !== e.sha256) out.push(`${j.key}: the clip file is not the one that was listen-checked (different bytes)`);
    if (!e.listen.ok) out.push(`LISTEN ${j.key}: listen check failed`);
  }
  return out;
}

/** G5: no paid TTS anywhere in the app */
export function gatePaidTts(): string[] {
  const out: string[] = [];
  for (const f of walk(join(ROOT, "src"), /\.(ts|tsx)$/)) {
    const s = readFileSync(f, "utf8");
    if (/api\.openai\.com\/v1\/audio\/speech|\/audio\/speech["'`]/.test(s)) out.push(`${rel(f)}: calls the paid OpenAI speech (TTS) endpoint`);
    if (/\bsynthesize(Speech|Dialogue)\b/.test(s)) out.push(`${rel(f)}: uses the removed paid TTS helper`);
    if (/["']tts-1(-hd)?["']/.test(s) && !/src\/lib\/ai\/models\.ts$/.test(rel(f))) out.push(`${rel(f)}: names the paid tts-1 model`);
    if (/texttospeech|elevenlabs|polly\.|cognitiveservices/i.test(s)) out.push(`${rel(f)}: names a paid speech service`);
  }
  const route = read("src", "app", "api", "spanish", "audio", "[itemId]", "route.ts");
  if (/@\/lib\/ai\//.test(route) || /fetch\(/.test(route)) out.push("the audio route imports an AI helper or makes a network call");
  if (!/"Audio unavailable"/.test(route)) out.push('the audio route does not say "Audio unavailable" for a missing clip');
  return out;
}

/** G7: no page claims official status, an official score or an official result ("not an official …" is fine) */
const CLAIMS: RegExp[] = [
  /(?:resultado|nota|puntuación|calificación|diploma|certificado)s?\s+oficial(?:es)?/gi,
  // RR-425 sabotage #13 found this pattern blind: the space after the exam name was optional only for SIELE ("SIELE\s+")
  /official\s+(?:(?:DELE|CCSE|SIELE)\s+)?(?:score|scores|result|results|rating|grade|certificate|diploma|level)/gi,
  /\b(?:approved|endorsed|certified|accredited|licensed|recognised|recognized)\s+by\s+(?:the\s+)?(?:Instituto Cervantes|Cervantes|Universidad de Salamanca|the Spanish Ministry|Ministerio)/gi,
  /\b(?:avalado|acreditado|reconocido|homologado)\s+por\s+(?:el\s+)?(?:Instituto Cervantes|Ministerio)/gi,
  /\b(?:official|oficial)\s+(?:DELE|CCSE|SIELE)\s+(?:practice test|mock|partner|centre|center|preparation)\b/gi,
  /\b(?:real|actual)\s+(?:DELE|CCSE|SIELE)\s+(?:exam questions|questions|papers)\b/gi,
];
const NEGATION = /\b(not|never|no|isn't|aren't|nor|without|ni|nunca|sin|jamás)\b[^.!?]{0,60}$/i;
export function honestProblems(text: string, where: string, skip = 0): string[] {
  const out: string[] = [];
  for (const re of CLAIMS.slice(skip))
    for (const m of text.matchAll(re)) {
      const before = text.slice(Math.max(0, (m.index ?? 0) - 80), m.index ?? 0);
      if (!NEGATION.test(before)) out.push(`${where}: "${m[0]}" (no negation before it)`);
    }
  return out;
}

/** G6: the false claims RR-425 removed, and every SIELE claim the Source of Truth does not verify, may never come back */
const FALSE_CLAIMS: [RegExp, string][] = [
  [/(?:≥|>=|at least)\s?25\s?%\s+(?:in\s+)?(?:each|every)\s+(?:single\s+)?skill|25\s?%\s+(?:per-skill|skill)\s+floor|below\s+25%/gi, 'the false DELE "25% per skill" rule'],
  [/(?:≥|>=)\s?60\s?%\s+(?:overall|total)|60\/100\s+pass/gi, 'the false DELE "60% overall" rule'],
  [/300[- ](?:pool|question)|pool of 300/gi, 'the CCSE "300" pool'],
  [/S1\s?[–-]\s?S5/g, "SIELE S1–S5 (not in the Source of Truth)"],
  [/SIELE[^.\n]{0,80}(?:A1\s?[–-]\s?C1|0\s?[–-]\s?250)/g, "a SIELE CEFR range or per-skill scale (not in the Source of Truth)"],
  [/(?:practi[cs]e|practise|practice tests? for|full practice for)[^.\n]{0,40}SIELE/gi, "a SIELE practice offer (AlmiSpanish has no SIELE practice in v1)"],
];
/** the SIELE scoring engine and its CEFR bridge: kept as code, but no page reaches them (gate "no SIELE practice": SIELE is
 *  practice:false, the practice page, the run page and the submit route refuse it), so their comments are not customer text */
const UNREACHABLE_SIELE = /^src\/lib\/spanish\/(engines\/siele|cefr)\.ts$/;
/** the files learners see: pages, components and the libraries whose strings reach a page (comments are not exempt) */
export const CUSTOMER_FILES = () => [...walk(join(ROOT, "src", "app"), /\.(ts|tsx)$/), ...walk(join(ROOT, "src", "components"), /\.tsx$/), ...walk(join(ROOT, "src", "lib"), /\.(ts|tsx)$/)].filter((f) => !/src[\\/]lib[\\/]rr425[\\/]/.test(f) && !UNREACHABLE_SIELE.test(rel(f)));
export function falseClaimProblems(text: string, where: string): string[] {
  const out: string[] = [];
  for (const [re, what] of FALSE_CLAIMS)
    for (const m of text.matchAll(re)) {
      const line = text.slice(text.lastIndexOf("\n", m.index ?? 0) + 1, text.indexOf("\n", m.index ?? 0) >>> 0);
      // the RR-425 notes that say a rule was REMOVED / does not exist are not claims
      if (/RR-425|no SIELE practice|has no SIELE|no practice door|NO "|NO per-skill|no per-skill|removed|There is NO|does not exist/i.test(line)) continue;
      out.push(`${where}: ${what}: "${m[0]}"`);
    }
  return out;
}

export function gateHonest(): string[] {
  const out: string[] = [];
  for (const f of walk(join(ROOT, "src"), /\.(ts|tsx|json|md)$/)) {
    // the frozen content's own stories name a "certificado oficial" (a sailing school, a regional grant): task material, not a claim
    // about AlmiSpanish. In the content only the English and the "approved by" patterns apply (the Spanish noun pattern is skipped).
    const content = /^src\/content\/rr425\//.test(rel(f));
    out.push(...honestProblems(readFileSync(f, "utf8"), rel(f), content ? 1 : 0));
  }
  for (const f of CUSTOMER_FILES()) out.push(...falseClaimProblems(readFileSync(f, "utf8"), rel(f)));
  const labels = read("src", "lib", "rr425", "labels.ts");
  const TM = "DELE is a diploma of the Instituto Cervantes on behalf of the Spanish Ministry of Education; CCSE is a test of the Instituto Cervantes. AlmiSpanish is not affiliated with them.";
  if (!labels.includes(`"${TM}"`)) out.push("labels.ts lost the trademark line (G7, word for word)");
  if (!read("src", "lib", "rr425", "test.ts").includes('"AlmiSpanish practice estimate, not an official score"')) out.push("the score label is missing");
  // the trademark line on every test, result and pack page (the result is shown on the test page after submit)
  for (const p of [["tests", "page.tsx"], ["tests", "[itemId]", "page.tsx"], ["packs", "[exam]", "page.tsx"], ["packs", "[exam]", "[unit]", "page.tsx"]]) {
    const s = read("src", "app", "(app)", "practice", ...p);
    if (!/\{TRADEMARKS\}/.test(s)) out.push(`practice/${p.join("/")}: no trademark line`);
  }
  // DELE rules in exams.ts: the right ones, word for word
  const ex = read("src", "lib", "spanish", "exams.ts");
  if ((ex.match(/at least 30 points in each of the two groups \(60% of each group\)/g) ?? []).length < 2) out.push("exams.ts: the DELE A1–C1 rule (30 points in each group) is missing");
  if (!/three papers \(33\.33 \/ 33\.33 \/ 33\.34 points\); APTO needs at least 20 points in EACH paper/.test(ex)) out.push("exams.ts: the DELE C2 rule (20 points in each of three papers) is missing");
  if (!/25 questions from the official question bank, 45 minutes, pass 15\/25/.test(ex)) out.push("exams.ts: the CCSE line (official question bank, 45 minutes, 15/25) is missing");
  if ((ex.match(/Lifetime valid/g) ?? []).length < 6) out.push('exams.ts: "Lifetime valid" is missing on a DELE level');
  return out;
}

/** G6(d): no SIELE practice door anywhere */
export function gateSiele(): string[] {
  const out: string[] = [];
  const ex = read("src", "lib", "spanish", "exams.ts");
  if (!/mk\("siele-global",[\s\S]{0,700}?,\s*false\),/.test(ex)) out.push("exams.ts: the SIELE entry is not information-only (practice: false)");
  if ((ex.match(/mk\("siele/g) ?? []).length !== 1) out.push("exams.ts: more than one SIELE entry");
  if (!/export const PRACTICE_FAMILIES: ExamFamily\[\] = \["DELE", "CCSE"\];/.test(ex)) out.push("exams.ts: the practice families include SIELE");
  const practice = read("src", "app", "(app)", "practice", "page.tsx");
  if (!/PRACTICE_FAMILIES\.map/.test(practice) || /EXAM_FAMILIES\.map/.test(practice) || !/practiceExam\(/.test(practice)) out.push("practice page: SIELE can be chosen as a practice exam");
  if (!/practiceExam\(/.test(read("src", "app", "(app)", "practice", "run", "page.tsx"))) out.push("practice run: a SIELE practice link would run");
  if (!/if \(!exam\.practice\) return NextResponse\.json/.test(read("src", "app", "api", "spanish", "submit", "route.ts"))) out.push("submit route: a SIELE practice answer would be scored");
  return out;
}

/** G4: no model in a task view, nothing of a pack lost, the page shows only the task before submit */
export function gatePacks(): string[] {
  const out = packProblems().problems;
  const unit = read("src", "app", "(app)", "practice", "packs", "[exam]", "[unit]", "page.tsx");
  if (!/<PackMarkdown blocks=\{u\.task\} \/>/.test(unit) || /blocks=\{u\.model\}/.test(unit)) out.push("the pack page shows more than the task before submit");
  const action = read("src", "app", "(app)", "practice", "packs", "actions.ts");
  if (!/return \{ ok: true, model: u\.model \}/.test(action) || !/await requireUser\(\)/.test(action)) out.push("the reveal action does not return the model only after a signed-in submit");
  return out;
}

/** the build never writes an RR-425 row; the seed never deactivates; the pools and the old submit leave the whole tests alone */
export function gateSeedPath(): string[] {
  const out: string[] = [];
  const pkg = JSON.parse(read("package.json")) as { scripts: Record<string, string> };
  if (/seed|migrate|db push|rr425:apply/.test(pkg.scripts.build)) out.push(`the build script writes to the database: ${pkg.scripts.build}`);
  if (!/gate:rr425/.test(pkg.scripts.build)) out.push("the build does not run gate:rr425");
  const a = read("scripts", "seed", "append.ts");
  if (!/const ALL: Prisma\.SpanishItemCreateManyInput\[\] = \[\.\.\.A1, \.\.\.A2, \.\.\.B1, \.\.\.B2, \.\.\.C1, \.\.\.C2, \.\.\.CCSE\];/.test(a)) out.push("append.ts's ALL is no longer the seed bank only");
  if (/almispanish_content|buildTest|rr425|targetRows/.test(a)) out.push("append.ts reads RR-425 content: a seed run could write it");
  if (/updateMany|deleteMany|\.delete\(|\.update\(|active:\s*false/.test(a)) out.push("append.ts can change or deactivate rows (a reconcile would touch the owner's rows)");
  const session = read("src", "lib", "spanish", "session.ts");
  // RR-481: the practice pools exclude the whole tests AND the full-mock tareas (notIn: [TEST_TOPIC, MOCK_TOPIC]); still both places
  if ((session.match(/topicTag: \{ (?:not: TEST_TOPIC|notIn: \[TEST_TOPIC, MOCK_TOPIC\]) \}/g) ?? []).length < 2) out.push("the practice pools / the CCSE mock do not exclude the whole tests");
  if (!/topicTag: \{ not: TEST_TOPIC \}/.test(read("src", "app", "api", "spanish", "ccse-mock", "submit", "route.ts"))) out.push("the CCSE mock submit would mark a whole test");
  if (!/if \(isEsTest\(item\.payload\)\) return NextResponse\.json/.test(read("src", "app", "api", "spanish", "submit", "route.ts"))) out.push("the per-item submit route would score a whole test");
  return out;
}

/** G8 / RR-425b: no French word in the content production consumes (the shipped JSON, the pack .md the pack pages read, and the
 *  payloads the owner block writes). RR-425 found "Barème" in 65 score lines; the corrected content says "Puntuación". Accented
 *  letters alone are NOT a test: the content names Catalan places (Gràcia, Empordà). Whole words only, so Spanish words are safe. */
export const FRENCH_WORDS = ["Barème", "Bareme", "Consigne", "Consignes", "Épreuve", "Epreuve", "Exercice", "Exercices", "Réponse", "Réponses", "Compréhension", "écrite", "orale", "Durée", "Grille", "Niveau", "Vrai", "Faux", "Cochez", "Répondez", "Lisez", "Écoutez", "Ecoutez"];
const FRENCH_RE = new RegExp(`(?<![\\p{L}])(?:${FRENCH_WORDS.join("|")})(?![\\p{L}])`, "giu");
export function frenchProblems(text: string, where: string): string[] {
  const hits = new Map<string, number>();
  for (const m of text.matchAll(FRENCH_RE)) hits.set(m[0], (hits.get(m[0]) ?? 0) + 1);
  return [...hits].map(([w, c]) => `${where}: French word "${w}" ×${c}`);
}
export function gateNoFrench(): string[] {
  const out = [
    ...frenchProblems(read("src", "content", "rr425", "almispanish_content_v1.json"), "almispanish_content_v1.json"),
    ...frenchProblems(read("src", "content", "rr425", "AlmiSpanish_Pack_v1.md"), "AlmiSpanish_Pack_v1.md"),
  ];
  for (const r of allTests()) out.push(...frenchProblems(JSON.stringify(buildTest(r.exam, r.module, r.test)), `payload ${r.exam.key} T${r.test.n} ${r.module}`));
  return out;
}

export const GATES: Record<string, () => string[]> = {
  "inputs md5": gateMd5,
  "shapes and keys": gateShapes,
  "official times": gateTimes,
  "keys server-side": () => gateKeysServerSide(),
  "audio clips": gateAudio,
  "no paid TTS": gatePaidTts,
  "honest pages and fixed claims": gateHonest,
  "no SIELE practice": gateSiele,
  "packs": gatePacks,
  "seed path": gateSeedPath,
  "no French words": gateNoFrench,
};
