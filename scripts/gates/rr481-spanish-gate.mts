// RR-481 gate (AlmiSpanish, 20 Dec 2026): what this round made true, kept true, on the source production consumes.
//
//   N1 COUNTS    the rows the owner's write would create (scripts/rr481/target.ts, from the md5-pinned pack): 6 mocks × (CL + CA
//                whole-test rows, 2 EIE tareas, 3–4 EIO tareas) + 60 CCSE practice items; every CL/CA paper has the official
//                item count of its level (A2 25/25, B1 30/30, B2 36/30); MOCKS (the site's list) has the pack's times
//   K1 KEYS      every item's key is one of its options (or letters), with its evidence (the reason) present; CCSE: key among the
//                options, an explanation, the "practice, not official" marking, the 2027 manual reference; every 2027 fix
//                applies to a real pack item and keeps a key among its options
//   M1 MODELS    every EIE tarea has two model answers (both levels) for each option; every EIO tarea has a model (or a model
//                dialogue); the learner's copy (sanitizeMockTask / sanitizeTest) carries no model, key, reason or script
//   A1 AUDIO     every clip the new rows need (mock recordings, CCSE read-aloud of the new items; at least 95% of the live CCSE
//                questions) is in a manifest with listen.ok and its file exists; the DELE recordings play twice; CCSE read-aloud
//                is es-ES; no runtime TTS route
//   I1 IMAGES    every picture the rows point at exists, is an SVG drawn in code (no raster, no photo), the speaking scenes say
//                "no es una foto ni una persona real", every chart says "datos ficticios"
//   S1 SIELE     no page, title, description, README head or package description offers SIELE practice; the SIELE exam has
//                practice: false
//   L1 LINKS     no link to the retired examenes.cervantes.es; every official link the site shows is one of OFFICIAL_LINKS
//   U1 LABEL     "Updated for the 2027 manual" appears only if src/content/rr481/CCSE_2027_check.md exists and records no open
//                WRONG / OUTDATED item
//   V1 VERDICT   raw → /25 (correct × 25 ÷ items) and APTO only with ≥ 30 in BOTH groups (G1 lectura + escritas, G2 auditiva +
//                orales), labelled an estimate; the oral prep times are A1 10, A2 12, B1 15, B2 20, C1 20, C2 30 minutes
//   T1 TIMER     every timed runner keeps a DEADLINE in the browser, offers Resume / Start new, ends at zero, asks first when
//                the time ran out while away
//   H1 HEADER    nothing says "Log in" before /api/me answers (navFor(null) and the home hero)
//
//   npx tsx scripts/gates/rr481-spanish-gate.mts              → GREEN or RED with the rule that failed
//   npx tsx scripts/gates/rr481-spanish-gate.mts --red=all    → each injected fault must turn the gate RED by its own rule
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { targetRows } from "../rr481/target";
import { ccseFixes } from "../rr481/target";
import { liveCcseNeeds } from "../rr481/write-jobs.mjs";
import { neededClips, neededImages, type Need } from "../rr481/needs";
import { loadPack } from "../../src/lib/rr481/pack";
import type { Row, MockTaskPayload } from "../../src/lib/rr481/build";
import { ORAL_PREP_MIN } from "../../src/lib/rr481/build";
import { MOCKS } from "../../src/lib/rr481/mocks";
import { mockVerdict, to25 } from "../../src/lib/rr481/verdict";
import { sanitizeMockTask } from "../../src/lib/rr481/task-view";
import { sanitizeTest } from "../../src/lib/rr425/test";
import { OFFICIAL_LINKS } from "../../src/lib/rr481/official";
import { EXAMS as SP_EXAMS } from "../../src/lib/spanish/exams";
import { navFor } from "../../src/components/header-nav";
import type { TestPayload } from "../../src/lib/rr425/content";

const ROOT = join(import.meta.dirname, "..", "..");
const rd = (p: string) => (existsSync(join(ROOT, p)) ? readFileSync(join(ROOT, p), "utf8").replace(/\r\n/g, "\n") : "");
const F = {
  testRunner: "src/components/spanish/TestRunner.tsx",
  deadline: "src/components/spanish/useDeadline.ts",
  mockRunner: "src/components/spanish/MockRunner.tsx",
  speaking: "src/components/spanish/SpeakingSim.tsx",
  hero: "src/components/HeroAuth.tsx",
  home: "src/app/page.tsx",
  layout: "src/app/layout.tsx",
  pkg: "package.json",
  readme: "README.md",
  check: "src/content/rr481/CCSE_2027_check.md",
};
type Manifest = Record<string, { file: string; listen: { ok: boolean }; voices: string[] }>;
interface World {
  rows: Row[];
  files: Map<string, string>;
  manifest: Manifest;
  audioFiles: Set<string>;
  images: Map<string, string>;
  needs: Need[];
  prep: Record<string, number>;
  mocks: typeof MOCKS;
  verdict: typeof mockVerdict;
  nav: typeof navFor;
  sieleOffered: boolean;
}
function walk(dir: string, out: string[] = []): string[] {
  if (!existsSync(join(ROOT, dir))) return out;
  for (const n of readdirSync(join(ROOT, dir))) {
    const p = `${dir}/${n}`;
    if (statSync(join(ROOT, p)).isDirectory()) { if (!/^src\/(data|content|generated)$/.test(p)) walk(p, out); } else if (/\.(tsx?|mts|json|md)$/.test(n)) out.push(p);
  }
  return out;
}
const clone = <T,>(x: T): T => JSON.parse(JSON.stringify(x));
function load(): World {
  const files = new Map<string, string>();
  for (const p of [...walk("src/app"), ...walk("src/components"), ...walk("src/lib"), ...Object.values(F)]) files.set(p, rd(p));
  const m425 = JSON.parse(rd("src/content/rr425-audio/manifest.json") || "{}") as Manifest;
  const m481 = JSON.parse(rd("src/content/rr481-audio/manifest.json") || "{}") as Manifest;
  const dir = join(ROOT, "public", "audio", "spanish");
  const audioFiles = new Set(existsSync(dir) ? readdirSync(dir) : []);
  const idir = join(ROOT, "public", "images", "rr481");
  const images = new Map<string, string>();
  if (existsSync(idir)) for (const f of readdirSync(idir)) images.set(`/images/rr481/${f}`, readFileSync(join(idir, f), "utf8"));
  const rows = clone(targetRows());
  return {
    rows,
    files,
    manifest: { ...m425, ...m481 },
    audioFiles,
    images,
    needs: [...neededClips(rows), ...liveCcseNeeds()],
    prep: { ...ORAL_PREP_MIN },
    mocks: clone(MOCKS),
    verdict: mockVerdict,
    nav: navFor,
    sieleOffered: SP_EXAMS.some((e) => e.family === "SIELE" && e.practice),
  };
}
const sub = (w: World, f: string, a: string | RegExp, b: string) => {
  const s = w.files.get(f) ?? "";
  const t = s.replace(a, b);
  if (t === s) throw new Error(`fault did not change ${f}`);
  w.files.set(f, t);
};

const PAPER_ITEMS: Record<string, { ce: number; co: number }> = { "dele-a2": { ce: 25, co: 25 }, "dele-b1": { ce: 30, co: 30 }, "dele-b2": { ce: 36, co: 30 } };
const PREP_WANT: Record<string, number> = { A1: 10, A2: 12, B1: 15, B2: 20, C1: 20, C2: 30 };

function check(w: World): [string, string][] {
  const bad: [string, string][] = [];
  const fl = (p: string) => w.files.get(p) ?? "";
  const tests = w.rows.filter((r) => (r.payload as { format?: string }).format === "almispanish-test-v1");
  const tasks = w.rows.filter((r) => (r.payload as { format?: string }).format === "almispanish-mock-task-v1");
  const ccse = w.rows.filter((r) => r.examFamily === "CCSE");

  // ── N1 ─────────────────────────────────────────────────────────────────────────────────────────────────────────
  if (tests.length !== 12) bad.push(["N1", `${tests.length} whole-test rows, not 12 (6 mocks × CL + CA)`]);
  if (tasks.filter((t) => (t.payload as MockTaskPayload).prueba === "EIE").length !== 12) bad.push(["N1", "not 12 EIE tareas (6 mocks × 2)"]);
  if (tasks.filter((t) => (t.payload as MockTaskPayload).prueba === "EIO").length !== 20) bad.push(["N1", "not 20 EIO tareas (A2 3 + B1 4 + B2 3, × 2)"]);
  if (ccse.length !== 60) bad.push(["N1", `${ccse.length} CCSE rows, not the pack's 60`]);
  if (new Set(w.rows.map((r) => r.id)).size !== w.rows.length) bad.push(["N1", "two target rows share an id"]);
  for (const r of w.rows) if (!/^rr481-/.test(r.id)) bad.push(["N1", `${r.id}: a new row id must start rr481- (the apply script's fingerprint excludes those)`]);
  for (const t of tests) {
    const p = t.payload as TestPayload;
    const n = p.teile.reduce((a, x) => a + x.items.length, 0);
    const want = PAPER_ITEMS[p.exam]?.[p.module as "ce" | "co"];
    if (n !== want) bad.push(["N1", `${t.id}: ${n} items, the official ${p.exam} ${p.module} paper has ${want}`]);
  }
  const pack = loadPack();
  for (const m of w.mocks) {
    const pm = pack.mocks.find((x) => x.id === m.id);
    if (!pm) { bad.push(["N1", `${m.id}: not in the pack`]); continue; }
    for (const k of ["CL", "CA", "EIE", "EIO"] as const) {
      const t = pm.pruebas.find((x) => x.prueba === k)?.time_min;
      if (t !== m.minutes[k]) bad.push(["N1", `${m.id} ${k}: the site says ${m.minutes[k]} min, the pack (official) ${t}`]);
    }
  }

  // ── K1 ─────────────────────────────────────────────────────────────────────────────────────────────────────────
  for (const t of tests) {
    for (const teil of (t.payload as TestPayload).teile) for (const it of teil.items) {
      const ids = it.options?.map((o) => o.id) ?? teil.letters ?? [];
      if (!ids.includes(it.answer)) bad.push(["K1", `${t.id} ${it.id}: key "${it.answer}" is not one of ${ids.join("/")}`]);
      if (!it.why || it.why.trim().length < 10) bad.push(["K1", `${t.id} ${it.id}: no evidence (reason) for the key`]);
    }
  }
  for (const c of ccse) {
    const p = c.payload as { questions: { answer: string; explanation?: string; options: { id: string }[] }[]; practiceOnly?: boolean; referenceYear?: number };
    const q = p.questions?.[0];
    if (!q || !q.options.some((o) => o.id === q.answer)) bad.push(["K1", `${c.id}: the key is not one of its options`]);
    if (!q?.explanation || q.explanation.trim().length < 10) bad.push(["K1", `${c.id}: no explanation`]);
    if (p.practiceOnly !== true || !/no son preguntas oficiales|not official/i.test(c.prompt)) bad.push(["K1", `${c.id}: not marked practice (never "official")`]);
    if (p.referenceYear !== 2027) bad.push(["K1", `${c.id}: not checked against the 2027 manual (referenceYear)`]);
  }
  const fixes = ccseFixes();
  for (const f of Object.values(fixes)) {
    const it = pack.ccse.items.find((x) => x.id === f.id);
    if (!it) bad.push(["K1", `2027 fix ${f.id}: no such pack item`]);
    if (f.stem && (!f.options || !f.key || !(f.key in f.options) || !f.explanation_en)) bad.push(["K1", `2027 fix ${f.id}: a new stem needs options, a key among them and an explanation`]);
    if (!f.why) bad.push(["K1", `2027 fix ${f.id}: no reason recorded`]);
  }

  // ── M1 ─────────────────────────────────────────────────────────────────────────────────────────────────────────
  for (const t of tasks) {
    const p = t.payload as MockTaskPayload;
    const models = p.models ?? [];
    if (p.prueba === "EIE") {
      const opts = p.options?.map((o) => o.option) ?? [undefined];
      for (const o of opts) {
        const mine = models.filter((m) => !o || m.option === o);
        if (mine.length < 2 || new Set(mine.map((m) => m.level)).size < 2) bad.push(["M1", `${t.id}${o ? ` option ${o}` : ""}: not two model answers of two levels`]);
      }
    } else if (!models.length && !p.modelDialogue?.length) bad.push(["M1", `${t.id}: no model and no model dialogue`]);
    const view = JSON.stringify(sanitizeMockTask(p));
    for (const m of models) if (m.text.length > 40 && view.includes(m.text.slice(0, 40))) bad.push(["M1", `${t.id}: a model answer reaches the learner before submit`]);
    if (/"models"|"modelDialogue"|"notes"|"lines"/.test(view)) bad.push(["M1", `${t.id}: the learner's copy carries models / dialogue / notes / a script`]);
  }
  for (const t of tests) {
    const view = JSON.stringify(sanitizeTest(t.payload as TestPayload));
    if (/"answer"|"why"|"lines"/.test(view)) bad.push(["M1", `${t.id}: the learner's copy carries a key, a reason or a script`]);
    for (const teil of (t.payload as TestPayload).teile) if (teil.audio) for (const x of teil.texts) if (x.body.length > 40 && view.includes(x.body.slice(0, 40))) bad.push(["M1", `${t.id}: a listening script reaches the learner`]);
  }

  // ── A1 ─────────────────────────────────────────────────────────────────────────────────────────────────────────
  // every clip a NEW row needs must pass; the read-aloud of a LIVE question that no ear heard fully is simply not served (the
  // button says "Audio no disponible"), but at least 95% of them must be served
  const fails = (n: Need) => !w.manifest[n.id]?.listen.ok || !w.audioFiles.has(`${n.id}.mp3`);
  const missing = w.needs.filter((n) => !/^live /.test(n.key) && fails(n));
  if (missing.length) bad.push(["A1", `${missing.length} clips of the new rows missing or not listen-checked, e.g. ${missing[0].key} (${missing[0].id})`]);
  const liveNeeds = w.needs.filter((n) => /^live /.test(n.key));
  const liveMissing = liveNeeds.filter(fails).length;
  if (liveMissing > liveNeeds.length * 0.05) bad.push(["A1", `${liveMissing} of ${liveNeeds.length} live CCSE read-alouds not served (more than 5%)`]);
  for (const n of w.needs) if (/read-aloud/.test(n.key) && n.clip.lines.some((l) => !/^es-ES-/.test(l.voice))) { bad.push(["A1", `${n.key}: CCSE read-aloud not in an es-ES voice`]); break; }
  for (const t of tests) for (const teil of (t.payload as TestPayload).teile) if (teil.audio && teil.plays !== 2) bad.push(["A1", `${t.id} ${teil.head}: the recording plays ${teil.plays} time(s), the DELE plays it twice`]);
  for (const t of tasks) { const a = (t.payload as MockTaskPayload).audio; if (a && a.plays !== 2) bad.push(["A1", `${t.id}: the recording plays ${a.plays} time(s), not twice`]); }
  for (const [p, s] of w.files) if (/^src\/(app|lib|components)\//.test(p) && /audio\.speech\.create|speechSynthesis|"tts-1"\s*,\s*input/.test(s)) bad.push(["A1", `${p}: runtime text-to-speech`]);

  // ── I1 ─────────────────────────────────────────────────────────────────────────────────────────────────────────
  for (const img of neededImages(w.rows)) {
    const s = w.images.get(img);
    if (s === undefined) { bad.push(["I1", `${img}: missing`]); continue; }
    if (!/^<svg /.test(s) || /<image\b|data:image|\.jpe?g|\.png/i.test(s)) bad.push(["I1", `${img}: not a pure code drawing (raster or photo inside)`]);
    if (/-chart\.svg$/.test(img) && !/[Dd]atos ficticios/.test(s)) bad.push(["I1", `${img}: a chart without "datos ficticios"`]);
    if (/-eio-t\d(-[a-z0-9])?\.svg$/.test(img) && !/no es una foto ni una persona real/.test(s)) bad.push(["I1", `${img}: a scene without "no es una foto ni una persona real"`]);
  }

  // ── S1 ─────────────────────────────────────────────────────────────────────────────────────────────────────────
  if (w.sieleOffered) bad.push(["S1", "the SIELE exam has a practice door (practice: true)"]);
  const pkgDesc = (() => { try { return String(JSON.parse(fl(F.pkg)).description ?? ""); } catch { return ""; } })();
  const heads: [string, string][] = [["package.json description", pkgDesc], ["README head", fl(F.readme).split("\n").slice(0, 6).join(" ")]];
  for (const [p, s] of w.files) if (/^src\/(app|components)\//.test(p)) heads.push([p, s]);
  const OFFER = [/DELE\s*(?:,|·)\s*SIELE\s*(?:,|·|and|y)\s*CCSE/i, /(?<!no )SIELE (?:practice|mock|tests?|simulator|preparation|prep)\b/i, /practi[cs]e (?:for )?(?:the )?SIELE/i];
  for (const [p, s] of heads) for (const re of OFFER) { const m = s.match(re); if (m) bad.push(["S1", `${p}: "${m[0]}" offers SIELE`]); }

  // ── L1 ─────────────────────────────────────────────────────────────────────────────────────────────────────────
  const allowed = new Set<string>(Object.values(OFFICIAL_LINKS));
  for (const [p, s] of w.files) {
    if (!/^src\/(app|components|lib)\//.test(p)) continue;
    if (/examenes\.cervantes\.es/.test(s.replace(/^\s*(\/\/|\*).*$/gm, "").replace(/RETIRED_HOSTS = \[[^\]]*\]/, ""))) bad.push(["L1", `${p}: links the retired examenes.cervantes.es`]);
    for (const m of s.matchAll(/https?:\/\/(?:[a-z0-9-]+\.)*(?:cervantes\.(?:es|org)|siele\.org|dele\.org)[^\s"'`)<>]*/gi)) if (!allowed.has(m[0])) bad.push(["L1", `${p}: official link ${m[0]} is not one of the checked OFFICIAL_LINKS`]);
  }

  // ── U1 ─────────────────────────────────────────────────────────────────────────────────────────────────────────
  const check = fl(F.check);
  const labelled = [...w.files].filter(([p, s]) => /^src\/(app|components)\//.test(p) && /Updated for the 2027 manual|Actualizado (?:para|según) el manual (?:de )?2027/i.test(s)).map(([p]) => p);
  if (labelled.length && (!check || !/^OPEN WRONG\/OUTDATED: 0$/m.test(check))) bad.push(["U1", `${labelled[0]}: "Updated for the 2027 manual" without a passed check file (${F.check})`]);

  // ── V1 ─────────────────────────────────────────────────────────────────────────────────────────────────────────
  for (const [l, v] of Object.entries(PREP_WANT)) if (w.prep[l] !== v) bad.push(["V1", `oral prep ${l}: ${w.prep[l]} min, the command says ${v}`]);
  if (to25({ points: 18, max: 25 }) !== 18 || to25({ points: 18, max: 36 }) !== 12.5) bad.push(["V1", "raw → /25 is not correct × 25 ÷ items"]);
  const V = w.verdict;
  const pass = V({ CL: { points: 20, max: 25 }, CA: { points: 15, max: 25 }, EIE: 0.4, EIO: 0.6 }); // G1 20+10=30, G2 15+15=30
  const fail = V({ CL: { points: 25, max: 25 }, CA: { points: 14, max: 25 }, EIE: 1, EIO: 0.6 }); // G1 50, G2 14+15=29
  const part = V({ CL: { points: 25, max: 25 }, CA: { points: 25, max: 25 }, EIE: null, EIO: null });
  if (!/^APTO/.test(pass.verdict)) bad.push(["V1", `30 + 30 is not APTO (${pass.verdict})`]);
  if (!/^NO APTO/.test(fail.verdict)) bad.push(["V1", `Grupo 2 at 29 is not NO APTO (${fail.verdict}): one group cannot carry the other`]);
  if (/APTO/.test(part.verdict)) bad.push(["V1", "a verdict without writing and speaking scores"]);
  if (pass.groups[0].parts.indexOf("lectura") < 0 || pass.groups[0].parts.indexOf("escrit") < 0 || pass.groups[1].parts.indexOf("auditiva") < 0 || pass.groups[1].parts.indexOf("oral") < 0) bad.push(["V1", "the groups are not G1 lectura + escritas, G2 auditiva + orales"]);
  if (!/estimate/i.test(pass.verdict) || !/not an official/i.test(pass.label)) bad.push(["V1", "the verdict is not labelled an estimate"]);
  const homeGroups = fl(F.home);
  if (/name: "Grupo 1",\s*channel: "Comprensión"/.test(homeGroups)) bad.push(["V1", "the home sample card still groups the two comprehension papers together"]);

  // ── T1 ─────────────────────────────────────────────────────────────────────────────────────────────────────────
  const tr = fl(F.testRunner), dl = fl(F.deadline);
  if (!/deadline/.test(tr) || !/localStorage/.test(tr) || !/Resume/.test(tr) || !/Start new/.test(tr) || !/ran out while you were away/.test(tr)) bad.push(["T1", "the whole-test runner lost the countdown standard (deadline in the browser, Resume / Start new, ask-first)"]);
  if (!/left <= 0/.test(tr)) bad.push(["T1", "the whole-test runner does not end the section at zero"]);
  if (!/deadline/.test(dl) || !/localStorage/.test(dl) || !/"ask-expired"/.test(dl) || !/"ask-resume"/.test(dl)) bad.push(["T1", "useDeadline lost the deadline / ask-first states"]);
  if (!/ran out while you were away/.test(fl(F.mockRunner)) || !/d\.left === 0/.test(fl(F.mockRunner))) bad.push(["T1", "the mock writing section has no ask-first screen or does not end at zero"]);
  if (!/ran out while you were away/.test(fl(F.speaking)) || !/prep\.left === 0/.test(fl(F.speaking))) bad.push(["T1", "the speaking prep has no ask-first screen or does not end at zero"]);

  // ── H1 ─────────────────────────────────────────────────────────────────────────────────────────────────────────
  if (w.nav(null).some((x) => /log ?in/i.test(x.label))) bad.push(["H1", "the header shows Log in before /api/me answers"]);
  if (w.nav(true).some((x) => /log ?in/i.test(x.label))) bad.push(["H1", "the header shows Log in to a signed-in learner"]);
  const hero = fl(F.hero);
  if (!/signedIn === null\) return/.test(hero) || !/signedIn \? \(/.test(hero)) bad.push(["H1", "the home hero does not wait for /api/me before showing Log in"]);
  if (/href="\/login"/.test(fl(F.home))) bad.push(["H1", "the home page links Log in to everyone"]);
  return bad;
}

const FAULTS: Record<string, [string, (w: World) => void]> = {
  "drop-ccse": ["N1", (w) => { w.rows = w.rows.filter((r) => r.id !== "rr481-ccse-n60"); }],
  "short-paper": ["N1", (w) => { const t = w.rows.find((r) => r.id === "rr481-dele-b1-m1-ce")!; (t.payload as TestPayload).teile[0].items.pop(); }],
  "wrong-time": ["N1", (w) => { w.mocks[0].minutes.EIE = 50; }],
  "bad-key": ["K1", (w) => { const t = w.rows.find((r) => r.id === "rr481-dele-a2-m1-ce")!; (t.payload as TestPayload).teile[0].items[0].answer = "z"; }],
  "no-evidence": ["K1", (w) => { const t = w.rows.find((r) => r.id === "rr481-dele-b2-m2-co")!; (t.payload as TestPayload).teile[1].items[2].why = ""; }],
  "called-official": ["K1", (w) => { const c = w.rows.find((r) => r.examFamily === "CCSE")!; c.prompt = "Pregunta oficial del CCSE."; }],
  "one-model": ["M1", (w) => { const t = w.rows.find((r) => r.id === "rr481-dele-b1-m1-eie-t1")!; const p = t.payload as MockTaskPayload; p.models = p.models!.slice(0, 1); }],
  "no-speaking-model": ["M1", (w) => { const t = w.rows.find((r) => r.id === "rr481-dele-a2-m2-eio-t1")!; const p = t.payload as MockTaskPayload; p.models = []; delete p.modelDialogue; }],
  "clip-unchecked": ["A1", (w) => { const id = w.needs.find((n) => /rr481-ccse/.test(n.key))!.id; w.manifest = { ...w.manifest, [id]: { ...w.manifest[id], listen: { ok: false } } }; }],
  "clip-file-gone": ["A1", (w) => { const id = w.needs.find((n) => /tarea 2 audio/.test(n.key))!.id; w.audioFiles.delete(`${id}.mp3`); }],
  "plays-once": ["A1", (w) => { const t = w.rows.find((r) => r.id === "rr481-dele-b2-m1-co")!; (t.payload as TestPayload).teile[0].plays = 1; }],
  "image-gone": ["I1", (w) => { w.images.delete([...w.images.keys()].find((k) => /ca1-3b/.test(k))!); }],
  "photo-raster": ["I1", (w) => { const k = [...w.images.keys()].find((x) => /db1-m01-eio-t3-a/.test(x))!; w.images.set(k, w.images.get(k)!.replace("</svg>", `<image href="photo.jpg"/></svg>`)); }],
  "chart-unlabelled": ["I1", (w) => { const k = [...w.images.keys()].find((x) => /-chart\.svg$/.test(x))!; w.images.set(k, w.images.get(k)!.replace(/[Dd]atos ficticios/g, "Datos")); }],
  "siele-door": ["S1", (w) => { w.sieleOffered = true; }],
  "siele-claim": ["S1", (w) => sub(w, F.pkg, "DELE (A1–C2, four skills) and CCSE practice", "DELE, SIELE and CCSE practice")],
  "retired-link": ["L1", (w) => sub(w, "src/app/exam-dates/page.tsx", "href={OFFICIAL_LINKS.dele}", `href="https://examenes.cervantes.es/es/dele/fechas"`)],
  "unchecked-link": ["L1", (w) => sub(w, "src/app/exam-dates/page.tsx", "href={OFFICIAL_LINKS.ccse}", `href="https://cervantes.org/es/examenes/ccse-fechas-2027"`)],
  // RR-481b: the label is on now (the check passed); the fault re-opens the check while the label stays
  "early-label": ["U1", (w) => sub(w, F.check, "OPEN WRONG/OUTDATED: 0", "OPEN WRONG/OUTDATED: 5")],
  "prep-wrong": ["V1", (w) => { w.prep.C2 = 20; }],
  "one-group-carries": ["V1", (w) => { const real = w.verdict; w.verdict = (s) => { const v = real(s); const total = (v.groups[0].points ?? 0) + (v.groups[1].points ?? 0); return v.verdict === "Not complete" ? v : { ...v, verdict: total >= 60 ? "APTO (estimate)" : "NO APTO (estimate)" }; }; }],
  "old-home-groups": ["V1", (w) => sub(w, F.home, `channel: "Lectura + escritas"`, `channel: "Comprensión"`)],
  "no-resume": ["T1", (w) => sub(w, F.testRunner, /Start new/g, "Restart")],
  "no-ask-first": ["T1", (w) => sub(w, F.speaking, "ran out while you were away", "is over")],
  "login-early": ["H1", (w) => { w.nav = (s) => (s ? navFor(true) : navFor(false)); }],
  "hero-static": ["H1", (w) => sub(w, F.home, "<HeroAuth />", `<Link href="/login">Log in →</Link>`)],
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
    if (hit.length) { ok++; console.log(`RED   --red=${n.padEnd(18)} → ${rule}  ${hit[0][1].slice(0, 110)}`); } else console.log(`✗ --red=${n} did NOT turn ${rule} red`);
  }
  if (ok !== names.length) process.exit(1);
  console.log(`✓ all ${ok} injected fault(s) turned the gate RED by their own rule`);
} else {
  const w = load();
  console.log(`=== RR-481 Spanish gate — ${w.rows.length} new rows · ${w.needs.length} clips · ${w.images.size} drawings · ${w.files.size} source files ===`);
  const bad = check(w);
  if (bad.length) { for (const [r, m] of bad.slice(0, 30)) console.error(`✗ ${r}  ${m}`); console.error(`RED — ${bad.length} problem(s)`); process.exit(1); }
  console.log("✓ N1 counts · K1 keys + evidence · M1 models after submit only · A1 audio checked, twice, es-ES read-aloud · I1 original drawings · S1 no SIELE offered · L1 no retired or unchecked official link · U1 no early 2027 label · V1 verdict rule + prep times · T1 countdown standard · H1 no Log in before /api/me");
}
