// RR-450 gate (AlmiSpanish, 17 Dec 2026): the 17 Dec inventory findings, kept fixed.
//
//   M1 MODELS   model answers never show before the learner answers: a pack task's model answer comes only from the
//               server action, and only for an answer of at least MIN_PACK_WORDS words (no empty "reveal"); the answer
//               box is required; the practice item never carries answer keys or the listening script
//   P1 PICKER   every DELE door × level × skill cell of the seed bank, for several learners, run by the REAL pure picker
//               (learnerOrder, seenThisRound, nextAfter): answering item after item, no repeat until the whole pool is
//               answered and every item and every task type is reached; pressing "Next item" without answering also walks
//               the whole pool; different learners get different orders. The run page uses it (not the same oldest item
//               for everyone) and offers "Next item"; the CCSE door offers no level/skill cells that are not CCSE
//   H1 HEADER   the header follows sign-in: navFor(useSignedIn()) on desktop and mobile, Account when signed in, no
//               start button for a signed-in learner, /api/me says only loggedIn
//   W1 COUNTER  the writing counter and its target are both words; every writing task has a plausible word target
//   C1 CLAIMS   true/false options in Spanish (not French "Vrai / Faux"); no "recorded voices" (the clips are TTS); no
//               "full-length practice across all four skills"; no "My Progress" link to a page without progress; no
//               "full-length mock"; "timed" whole tests and simulacro really count down and auto-submit
//
//   npx tsx scripts/gates/rr450-spanish-gate.mts              → GREEN or RED with the rule that failed
//   npx tsx scripts/gates/rr450-spanish-gate.mts --red=all    → each injected fault must turn the gate RED by its own rule
import { readFileSync, readdirSync, statSync, existsSync } from "node:fs";
import { join } from "node:path";

const ROOT = join(import.meta.dirname, "..", "..");
const rd = (p: string) => (existsSync(join(ROOT, p)) ? readFileSync(join(ROOT, p), "utf8").replace(/\r\n/g, "\n") : "");

type Seed = { level: string; skill: string; taskType: string; examFamily?: string | null; active?: boolean; topicTag?: string | null; title: string; payload: Record<string, unknown> };
const seed: Seed[] = [];
for (const f of ["a1", "a2", "b1", "b2", "c1", "c2", "ccse", "batch1", "batch2", "batch3"]) seed.push(...((await import(`../seed/${f}.ts`)).ITEMS as Seed[]));
const sweepPath = join(ROOT, "src", "lib", "spanish", "sweep.ts");
const sweep = (existsSync(sweepPath) ? await import("../../src/lib/spanish/sweep") : {}) as unknown as Record<string, unknown>;
const { LEVELS } = (await import("../../src/lib/spanish/types")) as { LEVELS: string[] };

const F = {
  runPage: "src/app/(app)/practice/run/page.tsx",
  practicePage: "src/app/(app)/practice/page.tsx",
  session: "src/lib/spanish/session.ts",
  composer: "src/components/spanish/Composer.tsx",
  packAction: "src/app/(app)/practice/packs/actions.ts",
  packForm: "src/components/spanish/PackTaskForm.tsx",
  header: "src/components/GlobalHeader.tsx",
  desk: "src/components/HeaderAuthNav.tsx",
  mob: "src/components/HeaderMobileMenu.tsx",
  nav: "src/components/header-nav.ts",
  me: "src/app/api/me/route.ts",
  sidebar: "src/components/Sidebar.tsx",
  testRunner: "src/components/spanish/TestRunner.tsx",
  ccseMock: "src/components/spanish/CcseMock.tsx",
};
function walk(dir: string, out: string[] = []): string[] {
  for (const n of readdirSync(join(ROOT, dir))) {
    const p = `${dir}/${n}`;
    if (statSync(join(ROOT, p)).isDirectory()) { if (!/^src\/(data|content|generated)$/.test(p)) walk(p, out); } else if (/\.(tsx?|mts)$/.test(n)) out.push(p);
  }
  return out;
}
type Pick = { order: (ids: string[], k: string) => string[]; seen: (p: string[], h: string[]) => Set<string>; next: (o: string[], s: Set<string>, after: string | null) => string | null; key: (u: string, f: string, l: string, s: string) => string };
interface World { files: Map<string, string>; items: Seed[]; pick: Pick | null }
function load(): World {
  const files = new Map<string, string>();
  for (const p of [...walk("src"), ...Object.values(F)]) files.set(p, rd(p));
  const ok = ["learnerOrder", "seenThisRound", "nextAfter", "sweepKey"].every((k) => typeof sweep[k] === "function");
  const pick = ok ? { order: sweep.learnerOrder, seen: sweep.seenThisRound, next: sweep.nextAfter, key: sweep.sweepKey } as Pick : null;
  return { files, items: seed.map((s) => ({ ...s, payload: { ...s.payload } })), pick };
}
const sub = (w: World, f: string, a: string | RegExp, b: string) => {
  const s = w.files.get(f) ?? "";
  const t = s.replace(a, b);
  if (t === s) throw new Error(`fault did not change ${f}`);
  w.files.set(f, t);
};
const OBJECTIVE = new Set(["COMPRENSION_LECTORA", "COMPRENSION_AUDITIVA"]);

function check(w: World): [string, string][] {
  const bad: [string, string][] = [];
  const fl = (p: string) => w.files.get(p) ?? "";

  // ── M1 ─────────────────────────────────────────────────────────────────────────────────────────────────────────
  const act = fl(F.packAction);
  if (!/packWords\(answer\) < MIN_PACK_WORDS\)\s*return \{ ok: false/.test(act)) bad.push(["M1", "a pack task returns its model answer without an answer of MIN_PACK_WORDS words"]);
  if (!/<textarea name="answer" required/.test(fl(F.packForm))) bad.push(["M1", "the pack answer box is not required"]);
  if (/\(optional\)/.test(fl(F.packForm)) || /just reveal/.test(fl("src/lib/rr425/labels.ts"))) bad.push(["M1", "the pack still invites an empty reveal of the model answer"]);
  if (!/delete clone\.audioScript/.test(fl(F.session)) || !/const \{ answer: _drop, \.\.\.rest \} = q;/.test(fl(F.session))) bad.push(["M1", "stripAnswers no longer drops the answer keys and the listening script"]);

  // ── P1 ─────────────────────────────────────────────────────────────────────────────────────────────────────────
  const run = fl(F.runPage);
  if (!/pickNextItem\(\{ userId: user\.id, level, skill, exam, after: sp\.after/.test(run)) bad.push(["P1", "the run page does not serve the learner's own next item (pickNextItem with userId and after)"]);
  if (/pickItems\(\{ level, skill, exam, limit: 1 \}\)/.test(run)) bad.push(["P1", "the run page still serves the same oldest item to everyone"]);
  if (!/data-testid="next-item"/.test(run) || !/after=\$\{item\.id\}/.test(run)) bad.push(["P1", "the run page offers no \"Next item\" that moves on from the item on screen"]);
  const ses = fl(F.session);
  if (!/learnerOrder\(ids, sweepKey\(args\.userId/.test(ses) || !/nextAfter\(order, seenThisRound\(ids, history/.test(ses)) bad.push(["P1", "session.ts does not pick through learnerOrder / seenThisRound / nextAfter"]);
  if (!/orderBy: \{ submittedAt: "asc" \}/.test(ses)) bad.push(["P1", "the learner's history is not read oldest first"]);
  if (!/exam\.family !== "CCSE" && level &&/.test(fl(F.practicePage)) || !/exam\.family === "CCSE" \|\|/.test(run)) bad.push(["P1", "the CCSE door still offers level × skill cells that serve DELE items or nothing"]);
  if (!w.pick) bad.push(["P1", "no learner sweep (src/lib/spanish/sweep.ts: learnerOrder / seenThisRound / nextAfter / sweepKey)"]);
  else {
    const P = w.pick;
    let cells = 0;
    const active = w.items.filter((i) => i.active !== false && i.topicTag !== "rr425-test");
    for (const level of LEVELS) for (const skill of new Set(active.map((i) => i.skill))) {
      const cell = active.filter((i) => i.level === level && i.skill === skill && (i.examFamily == null || i.examFamily === "DELE"));
      if (cell.length === 0) continue;
      cells++;
      const ids = cell.map((i) => `${level}|${skill}|${i.title}`);
      const type = new Map(cell.map((i, k) => [ids[k], i.taskType]));
      const orders: string[] = [];
      for (const user of ["learner-a", "learner-b", "learner-c"]) {
        const order = P.order(ids, P.key(user, "DELE", level, skill));
        orders.push(order.join(","));
        // (a) answering item after item: no repeat until the pool is answered, then a new round
        const hist: string[] = [];
        let after: string | null = null;
        for (let n = 0; n < ids.length * 2; n++) {
          const id = P.next(order, P.seen(ids, hist), after);
          if (!id) { bad.push(["P1", `${level} ${skill}: nothing served at step ${n + 1}`]); break; }
          if (n < ids.length && hist.includes(id)) { bad.push(["P1", `${level} ${skill} (${user}): "${id.split("|")[2]}" again before the pool of ${ids.length} was answered`]); break; }
          hist.push(id);
          after = id;
        }
        const first = new Set(hist.slice(0, ids.length));
        if (first.size !== ids.length) bad.push(["P1", `${level} ${skill} (${user}): ${ids.length - first.size} of ${ids.length} items never reached in one round`]);
        const types = new Set(cell.map((i) => i.taskType));
        const reachedTypes = new Set([...first].map((id) => type.get(id)));
        if (reachedTypes.size !== types.size) bad.push(["P1", `${level} ${skill}: task type(s) never reached`]);
        // (c) coming back from /practice each time (no `after`): the learner's answered items are remembered, so each
        //     visit serves a new item until the whole pool is answered
        const visits: string[] = [];
        for (let n = 0; n < ids.length; n++) {
          const id = P.next(order, P.seen(ids, visits), null);
          if (!id || visits.includes(id)) { bad.push(["P1", `${level} ${skill} (${user}): a return visit re-serves an answered item before the pool of ${ids.length} is answered`]); break; }
          visits.push(id);
        }
        // (b) only pressing "Next item" (nothing answered) also walks the whole pool
        const walked = new Set<string>();
        let cur: string | null = P.next(order, new Set(), null);
        for (let n = 0; n < ids.length && cur; n++) { walked.add(cur); cur = P.next(order, new Set(), cur); }
        if (walked.size !== ids.length) bad.push(["P1", `${level} ${skill} (${user}): "Next item" without answering reaches only ${walked.size} of ${ids.length}`]);
      }
      if (ids.length >= 4 && new Set(orders).size === 1) bad.push(["P1", `${level} ${skill}: every learner gets the same order`]);
    }
    if (cells === 0) bad.push(["P1", "no practice cell found in the seed bank"]);
  }

  // ── H1 ─────────────────────────────────────────────────────────────────────────────────────────────────────────
  if (!/<HeaderAuthNav \/>/.test(fl(F.header)) || /href="\/login"|PRODUCT_NAV/.test(fl(F.header))) bad.push(["H1", "the header shell has a fixed link list instead of <HeaderAuthNav />"]);
  for (const p of [F.desk, F.mob]) {
    const s = fl(p);
    if (!/useSignedIn\(\)/.test(s) || !/navFor\(signedIn\)/.test(s)) bad.push(["H1", `${p} does not take its links from navFor(useSignedIn())`]);
    if (!/signedIn \? null : \(/.test(s)) bad.push(["H1", `${p} shows the start button to a signed-in learner`]);
  }
  const nav = fl(F.nav);
  if (!/SIGNED_IN_NAV = \[[^\]]*"Account"/.test(nav) || /SIGNED_IN_NAV = \[[^\]]*Log in/.test(nav)) bad.push(["H1", "the signed-in links do not show Account (or still show Log in)"]);
  if (!/GET_STARTED_LABEL = "Try free for 48 hours"/.test(nav)) bad.push(["H1", "the start button lost the owner's words \"Try free for 48 hours\""]);
  if (!/NextResponse\.json\(\{ loggedIn: Boolean\(user\) \}/.test(fl(F.me))) bad.push(["H1", "/api/me must say only loggedIn"]);

  // ── W1 ─────────────────────────────────────────────────────────────────────────────────────────────────────────
  const comp = fl(F.composer);
  if (!/const words = text\.trim\(\) \? text\.trim\(\)\.split\(\/\\s\+\/\)\.length : 0;/.test(comp)) bad.push(["W1", "the writing counter does not count words"]);
  if (!/\{words\} words\{p\.wordMin \? ` · target \$\{p\.wordMin\}–\$\{p\.wordMax \?\? p\.wordMin\} words`/.test(comp)) bad.push(["W1", "the counter and the target are not both labelled words"]);
  for (const i of w.items.filter((x) => x.skill === "EXPRESION_ESCRITA" && x.topicTag !== "rr425-test")) {
    const mn = Number(i.payload.wordMin), mx = Number(i.payload.wordMax ?? i.payload.wordMin);
    if (!(mn >= 10 && mn <= mx && mx <= 600)) bad.push(["W1", `"${i.title}" (${i.level}): word target ${i.payload.wordMin}–${i.payload.wordMax} is not a plausible word count`]);
  }

  // ── C1 ─────────────────────────────────────────────────────────────────────────────────────────────────────────
  if (/"Vrai"|"Faux"/.test(comp) || !/text: "Verdadero"/.test(comp)) bad.push(["C1", "true/false options are not in Spanish (Verdadero / Falso)"]);
  const live = [...w.files].filter(([p]) => /^src\/(app|components)\//.test(p));
  for (const [p, s] of live) {
    for (const re of [/recorded voices/i, /full-length practice across/i, /full-length mock/i, /label: "My Progress"/, /\badaptive\b/i, /cancel before (the|your) trial ends/i]) {
      const m = s.match(re);
      if (m) bad.push(["C1", `${p}: "${m[0]}"`]);
    }
  }
  if (!/setInterval\(/.test(fl(F.testRunner)) || !/left <= 0/.test(fl(F.testRunner))) bad.push(["C1", "the whole tests claim the official time but the runner has no countdown that auto-submits"]);
  if (!/MOCK_SECONDS = 45 \* 60/.test(fl(F.ccseMock)) || !/remaining <= 0/.test(fl(F.ccseMock))) bad.push(["C1", "the simulacro claims 45 minutes but has no countdown that auto-submits"]);
  return bad;
}

const FAULTS: Record<string, [string, (w: World) => void]> = {
  "pack-empty": ["M1", (w) => sub(w, F.packAction, /  if \(packWords\(answer\) < MIN_PACK_WORDS\)[^\n]*\n/, "")],
  "pack-optional": ["M1", (w) => sub(w, F.packForm, "<textarea name=\"answer\" required", "<textarea name=\"answer\"")],
  "keys-served": ["M1", (w) => sub(w, F.session, "delete clone.audioScript", "void clone.audioScript")],
  "oldest-for-all": ["P1", (w) => sub(w, F.runPage, /const item = await pickNextItem\([^\n]*\n/, "const items = await pickItems({ level, skill, exam, limit: 1 });\n")],
  "no-next-item": ["P1", (w) => sub(w, F.runPage, "data-testid=\"next-item\"", "data-testid=\"back\"")],
  "no-memory": ["P1", (w) => { w.pick = { ...w.pick!, seen: () => new Set() }; }],
  "same-order": ["P1", (w) => { const o = w.pick!.order; w.pick = { ...w.pick!, order: (ids) => o(ids, "everyone") }; }],
  "skip-stuck": ["P1", (w) => { const n = w.pick!.next; w.pick = { ...w.pick!, next: (o, s) => n(o, s, null) }; }],
  "ccse-cells": ["P1", (w) => sub(w, F.practicePage, "exam.family !== \"CCSE\" && level &&", "level &&")],
  "static-header": ["H1", (w) => sub(w, F.header, "<HeaderAuthNav />", `<a href="/login">Log in</a>`)],
  "mobile-static": ["H1", (w) => sub(w, F.mob, "navFor(signedIn)", "SIGNED_OUT_NAV")],
  "cta-signed-in": ["H1", (w) => sub(w, F.desk, "signedIn ? null : (", "true ? (")],
  "me-leaks": ["H1", (w) => sub(w, F.me, "{ loggedIn: Boolean(user) }", "{ loggedIn: Boolean(user), email: user?.email }")],
  "count-chars": ["W1", (w) => sub(w, F.composer, "const words = text.trim() ? text.trim().split(/\\s+/).length : 0;", "const words = text.trim().length;")],
  "target-no-unit": ["W1", (w) => sub(w, F.composer, "p.wordMax ?? p.wordMin} words`", "p.wordMax ?? p.wordMin}`")],
  "band-in-chars": ["W1", (w) => { const i = w.items.findIndex((x) => x.skill === "EXPRESION_ESCRITA"); w.items[i] = { ...w.items[i], payload: { ...w.items[i].payload, wordMin: 900, wordMax: 1400 } }; }],
  "vrai-faux": ["C1", (w) => sub(w, F.composer, "text: \"Verdadero\"", "text: \"Vrai\"")],
  "recorded": ["C1", (w) => sub(w, "src/app/(app)/practice/tests/page.tsx", "computer-generated speech", "recorded voices")],
  "my-progress": ["C1", (w) => sub(w, F.sidebar, "{ key: \"account\"", "{ key: \"progress\", href: \"/account\", icon: \"📊\", label: \"My Progress\", match: \"/account\" },\n    { key: \"account\"")],
  "timed-without-clock": ["C1", (w) => sub(w, F.testRunner, "setInterval(", "setTimeout(")],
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
    if (hit.length) { ok++; console.log(`RED   --red=${n.padEnd(20)} → ${rule}  ${hit[0][1].slice(0, 110)}`); } else console.log(`✗ --red=${n} did NOT turn ${rule} red`);
  }
  if (ok !== names.length) process.exit(1);
  console.log(`✓ all ${ok} injected fault(s) turned the gate RED by their own rule`);
} else {
  const w = load();
  console.log(`=== RR-450 Spanish gate — ${w.items.length} seed items · ${w.files.size} source files ===`);
  const bad = check(w);
  if (bad.length) { for (const [r, m] of bad.slice(0, 30)) console.error(`✗ ${r}  ${m}`); console.error(`RED — ${bad.length} problem(s)`); process.exit(1); }
  console.log("✓ M1 models only after an answer · P1 learner sweep, Next item, every item and task type reached · H1 header follows sign-in · W1 counter and target in words · C1 no false claim");
}
