// LESSON IMPORTER. Reads the teacher part of the verified pack and writes the ONE served lesson bundle, src/data/teach/bundle.json.
//   npx tsx scripts/teach/import-lessons.mts [--pack=<dir>] [--out=<dir>] [--dry-run]      default: C:/Projects/_handoffs/factory/AlmiSpanish/pack2026/teach
// The pack is never changed. What it writes differently from the engine is turned into the engine's form here, in toLesson() and
// readPolicy(), and nowhere else. The whole pack is refused on any error (src/teach/engine/validate.ts and words.ts).
// MORE LESSONS: add them to a1.json (and new names or extra words to declared.json), raise packVersion, run the steps. No code change;
// clips that exist are kept. --out is for tests: everything is read and written there.
// The clip ids are the pack's own (audio_list_full.json, beside the teach folder): one id for one place, never moved to another. A place without
// its id, a text or a voice that differs from the list, or an id without its place stops the import. Steps:
//   1. run this → scripts/teach/audio/jobs.json (nothing is served yet: lessons need their clips)
//   2. python scripts/audio/render-edge.py
//   3. python scripts/audio/ear-check.py --keep          then, for what it could not confirm: python scripts/audio/short-clips.py
//   4. run this again → the bundle is written, only when EVERY clip passed
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { TEACH, TEACH_VOICES, WORD_RATE, namedUnits, talkVoice } from "../../src/lib/teach/product";
import { validateTeach } from "../../src/teach/engine/validate";
import { UI_LANGS, type Explain, type Lesson, type PlacementItem, type PlacementPolicy, type Target, type TeachBundle, type Word } from "../../src/teach/engine/types";
import { checkDeclared, checkEnglish, checkTested, checkWords, declaredWords, givenForms, type DeclaredFile } from "./words";

const PACK = process.argv.find((a) => a.startsWith("--pack="))?.slice(7) ?? "C:/Projects/_handoffs/factory/AlmiSpanish/pack2026/teach", DRY = process.argv.includes("--dry-run"), OUT = process.argv.find((a) => a.startsWith("--out="))?.slice(6) ?? ".";
const die = (m: string): never => { console.error(`IMPORT REFUSED: ${m}`); process.exit(1); };
const j = <T,>(p: string): T => { try { return JSON.parse(readFileSync(p, "utf8")) as T; } catch (e) { return die(`${p}: ${(e as Error).message}`); } };
const opt = <T,>(p: string): T | null => (existsSync(p) ? j<T>(p) : null);

// ── the pack as it is written ──
type RawWord = Word & { forms?: { text: string }[] };
type RawLesson = Omit<Lesson, "words" | "exercises"> & { words: RawWord[]; exercises: (Omit<Lesson["exercises"][number], "back"> & { /** the one lesson that taught it */ back?: string })[]; cast?: unknown };
type RawItem = PlacementItem & { audioPlays?: number };
type RawPolicy = { levels: string[]; itemsPerLevel: number; passRule: string; lesson0Rule?: string; messages: Record<string, Explain> };
type Clip = { id: string; text: string; voice: string; edgeVoice: string; kind: string; where: string };

if (!existsSync(join(PACK, "manifest.json"))) die(`no manifest.json in ${PACK}`);
const man = j<{ packVersion: string; lessons: string[]; placement: string; placementPolicy?: string; declared?: string; examLevels?: TeachBundle["examLevels"] }>(join(PACK, "manifest.json"));
if (!/^\d{4}-\d{2}-\d{2}[.-][\w-]+$/.test(man.packVersion ?? "")) die('manifest.packVersion must look like "2026-12-28.1"');
/** The pack closes some Spanish questions inside Arabic with the Arabic mark: ¿Cuánto es؟ A Spanish question has its own two marks. */
let marks = 0;
const own = <T,>(o: T): T => (typeof o === "string" ? (o.replace(/(¿[^¿?؟]*)؟/gu, (_, q) => { marks++; return `${q}?`; }) as T) : Array.isArray(o) ? (o.map(own) as T) : o && typeof o === "object" ? (Object.fromEntries(Object.entries(o).map(([k, v]) => [k, own(v)])) as T) : o);
const raw = own(man.lessons.flatMap((f) => j<RawLesson[]>(join(PACK, f)))), declared = j<DeclaredFile>(join(PACK, man.declared ?? "declared.json"));

/** Only what a learner or the engine uses is served. The forms of a word go into the word check (declared), its notes stay in the pack. */
const target = ({ text, gloss }: Target): Target => ({ text, ...(gloss ? { gloss } : {}) });
const line = <T extends Target & { voice: string }>({ audio: _a, ...t }: T) => t;
function toLesson(l: RawLesson): Lesson {
  return {
    id: l.id, level: l.level, order: l.order, ...(l.kind ? { kind: l.kind } : {}), title: l.title, goal: l.goal,
    words: l.words.map((w) => ({ id: w.id, text: w.text, gloss: w.gloss })),
    grammar: l.grammar.map((g) => ({ id: g.id, title: g.title, explain: g.explain, examples: g.examples.map(target) })),
    dialogues: l.dialogues.map((d) => ({ title: d.title, lines: d.lines.map(line) as Lesson["dialogues"][number]["lines"] })), notes: l.notes,
    exercises: l.exercises.map(({ back: _back, ...e }) => ({ ...e, ...(e.hear ? { hear: e.hear.map(line) } : {}) }) as Lesson["exercises"][number]),
    speaking: l.speaking.map(target), talk: { scene: l.talk.scene, role: l.talk.role, opening: target(l.talk.opening), aims: l.talk.aims },
    provenance: { author: l.provenance.author, verifiedBy: l.provenance.verifiedBy, verifiedOn: l.provenance.verifiedOn, native_speaker_review: "pending" },
  };
}
/** Only what the engine uses goes into the bundle; the pack's notes for its checkers stay in the pack. */
const toItem = (i: RawItem): PlacementItem => ({ id: i.id, level: i.level, prompt: i.prompt, ...(i.show ? { show: i.show } : {}), ...(i.hear ? { hear: i.hear.map(({ text, voice }) => ({ text, voice })), plays: i.audioPlays } : {}), options: i.options, correct: i.correct, provenance: i.provenance });
/** The pack's policy file → what the engine needs. Every message is used exactly as written; a missing one stops the import. */
function readPolicy(p: RawPolicy): PlacementPolicy {
  const rule = /at least (\d+) of its (\d+)/.exec(p.passRule ?? ""), m = p.messages ?? {}, first = /If item (\S+) .*lesson0Offer.*offerLesson0 \(lesson ([a-z0-9-]+)\)/.exec(p.lesson0Rule ?? "");
  if (!rule || Number(rule[2]) !== p.itemsPerLevel) die(`placement policy: the pass rule "${p.passRule}" does not match itemsPerLevel ${p.itemsPerLevel}`);
  if (!first) die("placement policy: lesson0Rule does not name its question and its lesson");
  const keys = ["level1", "level2", "level3", "level3OrAbove"]; // 0, 1, 2 and 3 levels passed
  for (const k of [...keys, "offerLevel1Review", "lesson0Offer", "offerLesson0"]) if (!m[k]) die(`placement policy: message "${k}" is missing`);
  const promise = Object.entries(m).filter(([, e]) => /\b20\d\d\b|\bnotif|\be-?mail|let you know|tell you when|\b(january|february|march|april|june|july|august|september|october|november|december|week|month|tomorrow)\b/i.test(`${e.en} ${e["ur-Latn"]}`)).map(([k]) => k);
  if (promise.length) die(`placement policy: ${promise.join(", ")} promises a date or a notification`);
  return { levels: p.levels, perLevel: p.itemsPerLevel, passRight: Number(rule![1]), results: keys.map((k) => m[k]), offerReview: m.offerLevel1Review, starter: { item: first![1], lesson: first![2], message: m.lesson0Offer, offer: m.offerLesson0 } };
}
const lessons = raw.map(toLesson), placement = own(j<RawItem[]>(join(PACK, man.placement))).map(toItem), policy = readPolicy(j(join(PACK, man.placementPolicy ?? "placement-policy.json")));

// ── a clip for every spoken text ──
type Line = { voice: string; text: string; rate?: string; say?: string };
/** Read with full pauses: with a comma the voice ran the two words together ("el hijo o la hija"). The words must be the same; only the marks differ. */
const SAY: Record<string, string> = {
  c0002: "La be.", c0040: "Eñe. ¡O! Pe. Cu. Erre. Ese. Te.", c0216: "El informático. La informática.", c0274: "El hijo. La hija.", c0592: "Caro. Cara.", c0601: "Este. Esta.", c0602: "Ese. Esa.",
  c0862: "Sé «nadar».", // without it: "senadar"
  c0567: "El pollo con arroz. ¿El pollo es «halal»?", // without it "es halal" is heard as "salal"
};
/** Read by the second model voice: Elvira alone stresses porque like por qué. */
const READER: Record<string, string> = { c0858: "M1" };
const PACE: Record<string, string> = { c0862: "-10%" };
/** Only the voice gets these spellings; the learner sees the real text. By voice ("" = every voice of the course).
 *  The voices of Spain say the z of Raza like English th; the name has a plain s/z sound (measured against Urdu voices, 2 Jan 2027). The Latin American voices say it right. */
const VOICE_NAMES: Record<string, Record<string, string>> = { "es-ES-ElviraNeural": { Raza: "Rasa" }, "es-ES-XimenaNeural": { Raza: "Rasa" } };
/** One clip, one reading: letters by the name the lesson teaches. */
const VOICE_CLIPS: Record<string, string> = {};
const forVoice = (s: string, voice: string) => Object.entries({ ...VOICE_NAMES[""], ...VOICE_NAMES[voice] }).reduce((t, [name, say]) => t.replace(new RegExp(`(?<!\\p{L})${name}(?!\\p{L})`, "gu"), say), s);
const onlyWords = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
const list = new Map(j<{ clips: Clip[] }>(join(PACK, "..", "audio_list_full.json")).clips.map((c) => [c.where, c])), jobs = new Map<string, { id: string; lines: Line[] }>(), wrongClips: string[] = [];
const clip = (t: Target, where: string, role = "F1", word = false) => {
  const c = list.get(where), voice = TEACH_VOICES[role];
  if (!c) { wrongClips.push(`${where}: no clip in the list`); return; }
  if (c.text !== t.text || c.voice !== role || !voice) wrongClips.push(`${where} (${c.id}): the list has ${c.voice} "${c.text}", the lesson ${role} "${t.text}"`);
  if (jobs.has(c.id)) wrongClips.push(`${c.id} stands in the list twice`);
  const say = SAY[c.id]; if (say && onlyWords(say) !== onlyWords(t.text)) wrongClips.push(`${c.id}: is read as "${say}", but the lesson shows "${t.text}"`);
  t.audio = c.id; jobs.set(c.id, { id: c.id, lines: [{ voice: TEACH_VOICES[READER[c.id] ?? role], text: t.text, ...(say ? { say } : {}), ...(word ? { rate: WORD_RATE } : PACE[c.id] ? { rate: PACE[c.id] } : {}) }] });
  const spoken = jobs.get(c.id)!.lines[0], said = VOICE_CLIPS[c.id] ?? forVoice(spoken.say ?? spoken.text, spoken.voice); if (said !== spoken.text) spoken.say = said;
};
for (const l of lessons) {
  l.words.forEach((t) => clip(t, `${l.id}.words.${t.id}`, "F1", true)); l.grammar.forEach((g) => g.examples.forEach((t, i) => clip(t, `${l.id}.grammar.${g.id}.examples[${i}]`)));
  l.dialogues.forEach((d, k) => d.lines.forEach((t, i) => clip(t, `${l.id}.dialogues[${k}].lines[${i}]`, t.voice))); l.exercises.forEach((e) => e.hear?.forEach((t, i) => clip(t, `${e.id}.hear[${i}]`, t.voice, !/\s/.test(t.text.trim()))));
  l.speaking.forEach((t, i) => clip(t, `${l.id}.speaking[${i}]`)); clip(l.talk.opening, `${l.id}.talk.opening`, talkVoice(l.talk.role));
}
placement.forEach((q) => q.hear?.forEach((t, i) => clip(t, `placement.${q.id}.hear[${i}]`, t.voice)));
for (const c of list.values()) if (!jobs.has(c.id)) wrongClips.push(`${c.id} (${c.where}) belongs to no text of the pack`);
if (wrongClips.length) { console.error(wrongClips.slice(0, 40).join("\n")); die(`${wrongClips.length} clip(s) of the audio list do not fit the lessons`); }

// A review question names its units in its text. They become the lessons a learner is sent back to; what it tests must be from them.
const unitOf = new Map(lessons.flatMap((l) => l.grammar.map((g) => [g.id, l] as const))), wrongUnits: string[] = [];
for (const l of lessons) if (l.kind === "review") for (const e of l.exercises) {
  const named = namedUnits(e.prompt?.en ?? ""), units = named.map((n) => lessons.find((x) => x.level === l.level && x.order === n && x.kind !== "review")), other = (e.tests ?? []).filter((id) => unitOf.has(id) && !units.includes(unitOf.get(id)));
  if (!named.length || units.some((u) => !u) || other.length) wrongUnits.push(`${e.id}: names ${named.length ? `unit ${named.join(", ")}` : "no unit"}${other.length ? `, but ${other.join(", ")} is taught in another one` : ""}`);
  else e.back = units.map((u) => u!.id);
  const own = raw.find((x) => x.id === l.id)?.exercises.find((x) => x.id === e.id)?.back; if (own !== e.back?.join()) wrongUnits.push(`${e.id}: its text names ${e.back?.join()}, its field "back" ${own}`);
}
if (wrongUnits.length) die(`review questions must name the units that taught them: ${wrongUnits.join("; ")}`);

const bundle: TeachBundle = { packVersion: man.packVersion, importedAt: new Date().toLocaleDateString("sv") /* the calendar day here */, examLevels: man.examLevels ?? {}, placementPolicy: policy, placement, lessons, declared: [...new Set([...declaredWords(declared), ...givenForms(raw)])].sort(), audio: {} };
const bad = [...validateTeach(bundle, TEACH, { needAudio: false }), ...checkDeclared(declared, lessons), ...checkWords(bundle, bundle.declared!), ...checkTested(bundle), ...checkEnglish({ lessons, placement, policy })];
if (bad.length) { console.error(bad.slice(0, 120).join("\n")); die(`${bad.length} problem(s); nothing was written`); }

const A = join(OUT, "scripts/teach/audio"), renders = opt<Record<string, { file: string; seconds: number }>>(join(A, "renders.json")) ?? {};
const ear = opt<{ clips: Record<string, { pass: boolean; lines: { text: string; pass: boolean }[] }> }>(join(A, "ear-check.json"));
for (const { id, lines } of jobs.values()) {
  const r = renders[id], c = ear?.clips[id];
  if (r && c?.pass && c.lines.length === 1 && c.lines[0].pass && c.lines[0].text === lines[0].text && existsSync(join(OUT, "public/teach/audio", r.file))) bundle.audio[id] = { file: r.file, text: lines[0].text, seconds: r.seconds, earCheck: "PASS" };
}
const ready = Object.keys(bundle.audio).length;
console.log(`pack ${man.packVersion}: ${lessons.length} lessons, ${lessons.reduce((n, l) => n + l.words.length, 0)} words, ${lessons.reduce((n, l) => n + l.exercises.length, 0)} exercises, ${placement.length} placement questions, clips ready ${ready} of ${jobs.size}`);
if (marks) console.log(`${marks} Spanish question(s) inside Arabic closed with ? in place of ؟`);
if (DRY) { console.log("dry run: nothing written"); process.exit(0); }
mkdirSync(A, { recursive: true });
writeFileSync(join(A, "jobs.json"), JSON.stringify({ packVersion: man.packVersion, jobs: [...jobs.values()] }, null, 1) + "\n");
if (ready < jobs.size) { console.log(`jobs written: ${A}/jobs.json. The served bundle is NOT changed until every clip is rendered and ear-checked (steps 2 to 4).`); process.exit(0); }
const out = join(OUT, "src/data/teach/bundle.json");
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, JSON.stringify(bundle, null, 1) + "\n");
const back = j<TeachBundle>(out);
if (back.lessons.length !== lessons.length || validateTeach(back, TEACH, { needAudio: true }).length) die("read-back of the bundle does not match what was written");
console.log(`written and read back: ${out}`);
