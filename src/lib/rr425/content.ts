/**
 * RR-425 · AlmiSpanish content v1 (beta-g, 29–30 Nov 2026): 5 whole tests each for the CCSE and DELE A1–C2 (Comprensión de lectura +
 * Comprensión auditiva; DELE C2 Prueba 1 is ONE paper with both): 1,865 objective items, plus one Expresión e interacción pack per
 * DELE level. src/content/rr425/almispanish_content_v1.json is the factory's file, copied byte for byte (md5 pinned in
 * scripts/rr425/inputs.ts). This module only READS it and reshapes it; it never changes a word of the content. Pure: no database,
 * no network.
 */
import raw from "@/content/rr425/almispanish_content_v1.json";
import { TEST_FORMAT, TEST_TOPIC, isEsTest } from "./format";
import { testCorrection } from "@/lib/rr481b/corrections";
export { TEST_FORMAT, TEST_TOPIC, isEsTest };

/** the content file's module keys */
export type RawModuleKey = "ce" | "co" | "ccse";
export type RawItem = { kind: "Q" | "S"; stem: string; answer: string; why: string; text: number; options?: string[] };
export type RawText = { id?: string; title: string; body: string };
export type RawTeil = { head: string; texts: RawText[]; items: RawItem[]; ads: { id: string; text: string }[]; opinions: { n: number; who: string; text: string }[]; anweisung?: string };
export type RawModule = { module: RawModuleKey; teile: RawTeil[] };
export type RawTest = { n: number; modules: Partial<Record<RawModuleKey, RawModule>> };
export type RawExam = { exam: string; level: string; name: string; tests: RawTest[]; pack_markdown: string | null };
export type RawContent = { product: string; version: string; date: string; scoring_note: string; source_files: Record<string, string>; exams: RawExam[] };

export const CONTENT = raw as unknown as RawContent;

/**
 * A row's module: "ce" (Comprensión de lectura), "co" (Comprensión auditiva), "ccse" (the CCSE's one paper) or "p1" (DELE C2
 * Prueba 1: tareas 1–3 from the file's ce + tareas 4–7 from its co, ONE paper of 105 minutes, played as one session).
 */
export type ModuleKey = "ce" | "co" | "ccse" | "p1";
export type ExamKey = "ccse" | "dele-a1" | "dele-a2" | "dele-b1" | "dele-b2" | "dele-c1" | "dele-c2";
export type ExamDef = {
  key: ExamKey;
  name: string; // the content file's exam name
  examId: string; // src/lib/spanish/exams.ts id (the attempt's exam)
  family: "DELE" | "CCSE";
  /** the SpanishItem row's level (the CCSE has none: its live rows carry A2, the level it pairs with for nationality) */
  level: "A1" | "A2" | "B1" | "B2" | "C1" | "C2";
  modules: ModuleKey[];
  /** official items per part (Source of Truth, AlmiSpanish_SoT_draft_2026-11-29.md) */
  shape: Partial<Record<ModuleKey, number[]>>;
  /** official time in minutes (Source of Truth; CCSE 45 from the CCSE specifications, read 30 Nov) */
  minutes: Partial<Record<ModuleKey, number>>;
};

export const EXAMS: ExamDef[] = [
  { key: "ccse", name: "CCSE", examId: "ccse", family: "CCSE", level: "A2", modules: ["ccse"], shape: { ccse: [10, 3, 2, 3, 7] }, minutes: { ccse: 45 } },
  { key: "dele-a1", name: "DELE A1", examId: "dele-a1", family: "DELE", level: "A1", modules: ["ce", "co"], shape: { ce: [5, 6, 6, 8], co: [5, 5, 8, 7] }, minutes: { ce: 45, co: 25 } },
  { key: "dele-a2", name: "DELE A2", examId: "dele-a2", family: "DELE", level: "A2", modules: ["ce", "co"], shape: { ce: [5, 8, 6, 6], co: [6, 6, 6, 7] }, minutes: { ce: 60, co: 40 } },
  { key: "dele-b1", name: "DELE B1", examId: "dele-b1", family: "DELE", level: "B1", modules: ["ce", "co"], shape: { ce: [6, 6, 6, 6, 6], co: [6, 6, 6, 6, 6] }, minutes: { ce: 70, co: 40 } },
  { key: "dele-b2", name: "DELE B2", examId: "dele-b2", family: "DELE", level: "B2", modules: ["ce", "co"], shape: { ce: [6, 10, 6, 14], co: [6, 6, 6, 6, 6] }, minutes: { ce: 70, co: 40 } },
  { key: "dele-c1", name: "DELE C1", examId: "dele-c1", family: "DELE", level: "C1", modules: ["ce", "co"], shape: { ce: [6, 6, 6, 8, 14], co: [6, 8, 6, 10] }, minutes: { ce: 90, co: 50 } },
  { key: "dele-c2", name: "DELE C2", examId: "dele-c2", family: "DELE", level: "C2", modules: ["p1"], shape: { p1: [12, 6, 8, 5, 7, 6, 8] }, minutes: { p1: 105 } },
];
export const examDef = (key: string) => EXAMS.find((e) => e.key === key);
export const rawExam = (name: string) => CONTENT.exams.find((e) => e.name === name);

/** the variety of the recorded voices: European Spanish first (es-ES); other varieties for extra speakers (src/lib/rr425/audio.ts) */
export const ACCENT = "es-ES" as const;

// ───────────────────────── the test payload (what a SpanishItem row holds) ─────────────────────────

export type TestKind = "MC" | "MATCH";
/** RR-481: an option may be a picture (DELE A2 listening tarea 1); `text` stays its accessible name */
export type TestOption = { id: string; text: string; image?: string };
export type TestItem = { id: string; kind: TestKind; stem: string; options?: TestOption[]; text: number; answer: string; why: string };
/** RR-481: a recording of the 2026-12 mocks carries its own speaker lines with the pack's Edge voice per speaker (server-only) */
export type TestLine = { speaker: string; voice: string; text: string };
export type TestText = { id?: string; title: string; body: string; lines?: TestLine[] };
export type TestTeil = {
  n: number; // the official tarea number (C2 Prueba 1: 1–7 across reading and listening)
  head: string;
  anweisung?: string;
  /** a listening part: its texts are recordings (the script stays on the server, the audio route serves its clip) */
  audio: boolean;
  /** how often the official exam plays each recording of this part (0 for reading) */
  plays: number;
  texts: TestText[];
  ads: { id: string; text: string }[];
  letters: string[];
  items: TestItem[];
};
/** RR-481: `mock` = the pack id of a full mock (e.g. "DB1-M01"); absent for the RR-425 tests */
export type TestPayload = { format: typeof TEST_FORMAT; exam: ExamKey; module: ModuleKey; test: number; teile: TestTeil[]; mock?: string };

const LETTERS = "abcdefghijklmnopqrstuvwxyz".split("");

/** the letter list of a matching part, read from the part itself (never guessed): its ads (texts, adverts, persons, statements a–l) */
export function lettersOf(t: RawTeil): string[] {
  if (!t.items.some((i) => i.kind === "S")) return [];
  return t.ads.map((a) => a.id);
}

/** how often a listening part's recordings are played: the part's own instruction says it ("dos veces" / "una vez") */
export function playsOf(t: RawTeil): number {
  const a = t.anweisung ?? "";
  if (/\bdos veces\b/i.test(a)) return 2;
  if (/\buna (sola )?vez\b/i.test(a)) return 1;
  return 0; // unknown: the shape gate fails on it
}

/** the raw parts of one row's module, each with whether it is a listening part */
export function rawParts(exam: ExamDef, module: ModuleKey, test: RawTest): { t: RawTeil; audio: boolean }[] {
  const mod = (k: RawModuleKey) => test.modules[k]?.teile ?? [];
  if (module === "p1") return [...mod("ce").map((t) => ({ t, audio: false })), ...mod("co").map((t) => ({ t, audio: true }))];
  if (module === "co") return mod("co").map((t) => ({ t, audio: true }));
  return mod(module).map((t) => ({ t, audio: false }));
}

export function buildTest(exam: ExamDef, module: ModuleKey, test: RawTest): TestPayload {
  const teile: TestTeil[] = rawParts(exam, module, test).map(({ t, audio }, ti) => {
    const n = ti + 1;
    const teil: TestTeil = {
      n,
      head: t.head,
      audio,
      plays: audio ? playsOf(t) : 0,
      texts: t.texts.map((x) => (x.id !== undefined ? { id: x.id, title: x.title, body: x.body } : { title: x.title, body: x.body })),
      ads: t.ads,
      letters: lettersOf(t),
      items: t.items.map((i, ii) => {
        const it: TestItem = { id: `t${n}-${ii + 1}`, kind: i.kind === "S" ? "MATCH" : "MC", stem: i.stem, text: i.text, answer: i.answer, why: i.why };
        if (i.options && i.options.length) it.options = i.options.map((text, k) => ({ id: LETTERS[k], text }));
        // RR-481b: a live CCSE question corrected with the owner's GREEN (wrong, outdated or too close to the official manual) is
        // laid over the pinned factory text here, so a rebuild of the whole tests cannot bring the old text back
        const fix = exam.key === "ccse" ? testCorrection(testId(exam.key, module, test.n), it.id) : undefined;
        if (fix) {
          it.stem = fix.stem;
          it.options = fix.options.map((o) => ({ id: o.id, text: o.text }));
          it.answer = fix.answer;
          if (fix.why !== undefined) it.why = fix.why;
        }
        return it;
      }),
    };
    if (t.anweisung !== undefined) teil.anweisung = t.anweisung;
    return teil;
  });
  return { format: TEST_FORMAT, exam: exam.key, module, test: test.n, teile };
}

export const MODULE_SKILL: Record<ModuleKey, "COMPRENSION_LECTORA" | "COMPRENSION_AUDITIVA"> = {
  ce: "COMPRENSION_LECTORA",
  co: "COMPRENSION_AUDITIVA",
  ccse: "COMPRENSION_LECTORA",
  // DELE C2 Prueba 1 holds reading AND listening; SpanishItem.skill is required and RR-425 adds no enum value: it carries the
  // first skill of the paper. The audio route serves its listening parts by the row's topicTag, not by its skill.
  p1: "COMPRENSION_LECTORA",
};
export const MODULE_NAME: Record<ModuleKey, string> = {
  ce: "Comprensión de lectura",
  co: "Comprensión auditiva",
  ccse: "Prueba CCSE",
  p1: "Prueba 1 · Uso de la lengua, comprensión de lectura y auditiva",
};
export const testId = (exam: ExamKey, module: ModuleKey, n: number) => `rr425-${exam}-t${n}-${module}`;
export const testTitle = (exam: ExamDef, module: ModuleKey, n: number) => `${exam.name} · Test ${n} · ${MODULE_NAME[module]}`;

export type TestRef = { exam: ExamDef; module: ModuleKey; test: RawTest };
export function allTests(): TestRef[] {
  const out: TestRef[] = [];
  for (const exam of EXAMS) {
    const r = rawExam(exam.name);
    if (!r) throw new Error(`the content has no exam "${exam.name}"`);
    for (const test of r.tests) for (const module of exam.modules) out.push({ exam, module, test });
  }
  return out;
}
