/**
 * RR-481 · what the 2026-12 pack becomes in the AlmiSpanish item bank. Pure: reshapes the pack, never rewrites a word of it.
 *
 *  - 12 whole-test rows (DELE A2/B1/B2 × 2 mocks × Comprensión de lectura / auditiva), in the RR-425 whole-test format, so the
 *    existing test page, scoring, audio route and review play them. id rr481-dele-<lvl>-m<n>-<ce|co>, topicTag rr425-test.
 *  - 12 Expresión e interacción escritas rows and 20 Expresión e interacción orales rows (one per tarea), topicTag rr481-mock,
 *    kept out of the random practice pools: they are played inside a full mock or the speaking simulator. The writing models, the
 *    oral model performances and the listening transcripts stay on the server until the learner submits.
 *  - 60 CCSE practice rows (CCSE-N01..N60), the shape of the live CCSE bank (one question per row, payload.tarea 1–5), so the CCSE
 *    simulacro draws them. Practice items, never "official".
 */
import { TEST_FORMAT, TEST_TOPIC } from "../rr425/format";
import type { ExamKey, TestItem, TestPayload, TestTeil, TestText } from "../rr425/content";
import { mockClip, type SpeakerLine } from "./audio";
import type { Pack, PAudio, PCcse, PMock, PModel, PTarea } from "./pack";

import { CCSE_TOPIC_PREFIX, MOCK_TASK_FORMAT, MOCK_TOPIC } from "./topics";
export { CCSE_TOPIC_PREFIX, MOCK_TASK_FORMAT, MOCK_TOPIC };

export const LEVEL_EXAM: Record<PMock["level"], ExamKey> = { A2: "dele-a2", B1: "dele-b1", B2: "dele-b2" };
export const mockNumber = (id: string) => Number(id.slice(-2)); // "DB1-M02" → 2
export const mockSlug = (id: string) => id.toLowerCase(); // "db1-m02"
export const testRowId = (m: PMock, module: "ce" | "co") => `rr481-${LEVEL_EXAM[m.level]}-m${mockNumber(m.id)}-${module}`;
export const taskRowId = (m: PMock, prueba: "eie" | "eio", tarea: number) => `rr481-${LEVEL_EXAM[m.level]}-m${mockNumber(m.id)}-${prueba}-t${tarea}`;
export const ccseRowId = (c: PCcse) => `rr481-${c.id.toLowerCase()}`; // rr481-ccse-n01

/** official time (minutes) per prueba, from the pack (= SPANISH_official_specs_2026-12.md §2) */
export const MODULE_OF = { CL: "ce", CA: "co" } as const;

/** a mock recording: the pack's lines with the pack's voice per speaker */
export function audioLines(a: PAudio): SpeakerLine[] {
  return a.script.map((s) => {
    const sp = a.speakers[s.speaker];
    if (!sp) throw new Error(`${a.id}: speaker "${s.speaker}" has no voice`);
    return { speaker: s.speaker, voice: sp.edge_voice, text: s.text };
  });
}
export const scriptBody = (lines: SpeakerLine[]) => lines.map((l) => `${l.speaker}: ${l.text}`).join("\n");

/** the picture an image option shows (public/images/rr481/…svg), by mock, item number and option letter */
export const optionImage = (mockId: string, n: number, letter: string) => `/images/rr481/${mockSlug(mockId)}-ca1-${n}${letter}.svg`;
/** a speaking photo (public/images/rr481/…svg) */
export const photoImage = (mockId: string, tarea: number, option?: string | number) => `/images/rr481/${mockSlug(mockId)}-eio-t${tarea}${option !== undefined ? `-${String(option).toLowerCase()}` : ""}.svg`;
/** an invented-data chart (B2 writing graph, B2 oral survey) */
export const chartImage = (mockId: string, prueba: "eie" | "eio", tarea: number, option: string | number) => `/images/rr481/${mockSlug(mockId)}-${prueba}-t${tarea}-${String(option).toLowerCase()}-chart.svg`;

const TEXT_LABEL: Record<string, string> = { CL: "Texto", CA: "Audio" };

function teilOf(m: PMock, prueba: "CL" | "CA", t: PTarea, n: number): TestTeil {
  const audio = prueba === "CA";
  const texts: TestText[] = [];
  if (audio) {
    for (const [i, a] of (t.audios ?? []).entries()) {
      const lines = audioLines(a);
      mockClip(lines); // throws on an empty line or a missing voice
      texts.push({ id: a.id, title: `${TEXT_LABEL.CA} ${i + 1}`, body: scriptBody(lines), lines });
    }
  } else if (t.persons) {
    for (const p of t.persons) texts.push({ id: p.id, title: `Persona ${p.id}`, body: p.text });
  } else {
    for (const [i, x] of (t.texts ?? []).entries()) texts.push({ id: x.id, title: /^[A-Z]$/.test(x.id) ? `Texto ${x.id}` : (t.texts!.length > 1 ? `Texto ${i + 1}` : x.type ? x.type.charAt(0).toUpperCase() + x.type.slice(1) : "Texto"), body: x.text });
  }
  // the letter list of a matching tarea: anuncios / fragmentos / enunciados (shown as a list), or the texts' own letters A–D
  let ads: { id: string; text: string }[] = [];
  if (t.ads) ads = t.ads.map((a) => ({ id: a.id, text: a.text }));
  else if (t.fragments) ads = Object.entries(t.fragments).map(([id, text]) => ({ id, text }));
  else if (t.statements) ads = Object.entries(t.statements).map(([id, text]) => ({ id, text }));
  const textLetters = (t.texts ?? []).every((x) => /^[A-Z]$/.test(x.id)) && (t.texts ?? []).length > 1 ? (t.texts ?? []).map((x) => x.id) : [];
  const abcOptions = t.type === "hombre_mujer_ninguno" ? Object.entries(t.options as Record<string, string>).map(([id, text]) => ({ id, text })) : null;
  const items: TestItem[] = (t.items ?? []).map((it, ii) => {
    const isMatch = !it.options && !abcOptions;
    const sourceCount = audio ? (t.audios ?? []).length : (t.texts ?? []).length;
    const textIndex = ads.length || textLetters.length || abcOptions ? -1 : sourceCount === 1 ? 0 : sourceCount === (t.items ?? []).length ? ii : -1;
    const out: TestItem = {
      id: `t${n}-${ii + 1}`,
      kind: isMatch ? "MATCH" : "MC",
      stem: it.stem ?? `(${it.n})`,
      text: textIndex,
      answer: it.key,
      why: it.reason_es,
    };
    if (it.options) {
      out.options = Object.entries(it.options).map(([id, text]) => {
        const pic = /^\[imagen\]\s*/.test(text);
        return pic ? { id, text: text.replace(/^\[imagen\]\s*/, ""), image: optionImage(m.id, it.n, id) } : { id, text };
      });
    } else if (abcOptions) out.options = abcOptions;
    return out;
  });
  const letters = ads.length ? ads.map((a) => a.id) : textLetters;
  const teil: TestTeil = { n, head: `Tarea ${t.tarea}`, audio, plays: audio ? Math.max(...(t.audios ?? []).map((a) => a.plays)) : 0, texts, ads, letters, items };
  teil.anweisung = t.theme ? `${t.instructions} Tema: «${t.theme}».` : t.instructions;
  return teil;
}

export function buildMockTest(m: PMock, prueba: "CL" | "CA"): TestPayload {
  const p = m.pruebas.find((x) => x.prueba === prueba);
  if (!p) throw new Error(`${m.id}: no ${prueba}`);
  return { format: TEST_FORMAT, exam: LEVEL_EXAM[m.level], module: MODULE_OF[prueba], test: mockNumber(m.id), mock: m.id, teile: p.tareas.map((t, i) => teilOf(m, prueba, t, i + 1)) };
}

export type Row = {
  id: string;
  level: string;
  skill: "COMPRENSION_LECTORA" | "COMPRENSION_AUDITIVA" | "EXPRESION_ESCRITA" | "EXPRESION_ORAL";
  taskType: "MCQ" | "WRITING_TASK" | "SPEAKING_TASK";
  examFamily: "DELE" | "CCSE";
  title: string;
  prompt: string;
  payload: unknown;
  difficulty: "CORE";
  guidanceNote: string | null;
  timeLimitSeconds: number;
  topicTag: string;
  active: boolean;
  /** pack id, for the report */
  source: string;
};

const MODULE_NAME = { CL: "Comprensión de lectura", CA: "Comprensión auditiva" } as const;
const examName = (m: PMock) => `DELE ${m.level}`;
export const mockTitle = (m: PMock) => `${examName(m)} · Examen de práctica ${mockNumber(m.id)}`;

/** the official prep time per DELE level for the oral prueba (minutes), command RR-481 §7 (= the guides; C2 30) */
export const ORAL_PREP_MIN: Record<string, number> = { A1: 10, A2: 12, B1: 15, B2: 20, C1: 20, C2: 30 };
/** the official oral prueba time per level (minutes) */
export const ORAL_MIN: Record<string, number> = { A1: 10, A2: 12, B1: 15, B2: 20, C1: 20, C2: 20 };

/** "2-3" → the upper bound in seconds (the speaking clock of one tarea) */
export const tareaSeconds = (d: string | undefined) => {
  const m = /(\d+)\s*-\s*(\d+)/.exec(d ?? "");
  return m ? Number(m[2]) * 60 : Number(d) > 0 ? Number(d) * 60 : 180;
};

export type MockTaskPayload = {
  format: typeof MOCK_TASK_FORMAT;
  mock: string;
  exam: ExamKey;
  prueba: "EIE" | "EIO";
  tarea: number;
  type: string;
  instructions: string;
  /** the learner's view (no model) */
  situation: string;
  instruction: string;
  wordMin?: number;
  wordMax?: number;
  input?: string;
  /** EIE T1 of B2: a recording (played twice), as speaker lines with the pack's voices (server-only) */
  audio?: { id: string; plays: number; title: string; lines: SpeakerLine[] };
  points?: string[];
  options?: { option: string; prompt: string; input?: string; image?: string; chart?: string; points?: string[]; wordMin?: number; wordMax?: number }[];
  // speaking
  prepared?: boolean;
  durationMin?: string;
  speakSeconds?: number;
  prepSeconds?: number;
  questions?: string[];
  image?: string;
  imageAlt?: string;
  /** server-only, shown after submit */
  models?: { option?: string; level: string; text: string; notes?: string }[];
  modelDialogue?: { speaker: string; text: string }[];
  notes?: string;
};

function wr(r: PTarea["word_range"]): { wordMin?: number; wordMax?: number } {
  return Array.isArray(r) && r.length === 2 ? { wordMin: r[0], wordMax: r[1] } : {};
}
const model = (x: PModel, option?: string) => ({ ...(option ? { option } : {}), level: x.level, text: x.text, ...(x.notes_es ? { notes: x.notes_es } : {}) });

function writingPayload(m: PMock, t: PTarea): MockTaskPayload {
  const base = { format: MOCK_TASK_FORMAT, mock: m.id, exam: LEVEL_EXAM[m.level], prueba: "EIE" as const, tarea: t.tarea, type: t.type, instructions: t.instructions };
  if (Array.isArray(t.options)) {
    const opts = (t.options as { option: string; prompt: string; input?: string; input_type?: string; points?: string[]; models?: PModel[]; word_range?: number[] }[]).map((o) => ({
      option: String(o.option),
      prompt: o.prompt,
      ...(o.input ? { input: o.input } : {}),
      ...(o.input_type && /gr[aá]fico|encuesta/i.test(o.input_type) ? { chart: chartImage(m.id, "eie", t.tarea, o.option) } : {}),
      ...(o.points ? { points: o.points } : {}),
      ...wr(o.word_range ?? t.word_range),
    }));
    const models = (t.options as { option: string; models?: PModel[] }[]).flatMap((o) => (o.models ?? []).map((x) => model(x, String(o.option))));
    return { ...base, situation: "Elija una de las dos opciones.", instruction: t.instructions, ...wr(t.word_range), options: opts, models };
  }
  const audio = t.audio ? { id: t.audio.id, plays: t.audio.plays, title: "Audio", lines: audioLines(t.audio) } : undefined;
  return {
    ...base,
    situation: t.input?.text ?? t.prompt ?? "",
    instruction: [t.instructions, t.prompt && t.input ? t.prompt : ""].filter(Boolean).join("\n"),
    ...wr(t.word_range),
    ...(t.input ? { input: t.input.text } : {}),
    ...(audio ? { audio } : {}),
    ...(t.points ? { points: t.points } : {}),
    models: (t.models ?? []).map((x) => model(x)),
  };
}

function speakingPayload(m: PMock, t: PTarea): MockTaskPayload {
  const level = m.level;
  const o = Array.isArray(t.options) ? (t.options as Record<string, unknown>[]) : [];
  const options = o.map((x) => {
    const option = String(x.option);
    const prompt = [x.topic, x.problem, x.situation, x.survey].filter((v): v is string => typeof v === "string").join("\n") || "";
    const points = (["points", "guide", "proposals"] as const).map((k) => x[k]).find((v): v is string[] => Array.isArray(v));
    return {
      option,
      prompt,
      ...(points ? { points } : {}),
      ...(typeof x.photo_brief === "string" ? { image: photoImage(m.id, t.tarea, option) } : {}),
      ...(typeof x.survey === "string" ? { chart: chartImage(m.id, "eio", t.tarea, option) } : {}),
    };
  });
  for (const po of t.photo_options ?? []) options.push({ option: po.option, prompt: "Describa la fotografía.", image: photoImage(m.id, t.tarea, po.option) });
  const models = [
    ...(t.model ? [model(t.model)] : []),
    // B2 T1: each option's sample intervention is a model too (server-only until submit)
    ...o.flatMap((x) => (typeof x.sample_intervention === "string" ? [{ option: String(x.option), level: "muestra", text: x.sample_intervention }] : x.sample_intervention && typeof x.sample_intervention === "object" ? [model(x.sample_intervention as PModel, String(x.option))] : [])),
  ];
  return {
    format: MOCK_TASK_FORMAT,
    mock: m.id,
    exam: LEVEL_EXAM[m.level],
    prueba: "EIO",
    tarea: t.tarea,
    type: t.type,
    instructions: t.instructions,
    situation: t.situation ?? "",
    instruction: t.instructions,
    prepared: !!t.prepared,
    durationMin: t.duration_min,
    speakSeconds: tareaSeconds(t.duration_min),
    prepSeconds: ORAL_PREP_MIN[level] * 60,
    ...(options.length ? { options } : {}),
    ...(t.points || t.candidate_points ? { points: t.points ?? t.candidate_points } : {}),
    ...(t.interviewer_questions || t.follow_up_questions ? { questions: t.interviewer_questions ?? t.follow_up_questions } : {}),
    ...(t.photo_brief ? { image: photoImage(m.id, t.tarea), imageAlt: "Dibujo original de la escena (no es una persona real)." } : {}),
    models,
    ...(t.model_dialogue ? { modelDialogue: t.model_dialogue } : {}),
    ...(t.notes_es ? { notes: t.notes_es } : {}),
  };
}

export function mockRows(pack: Pack): Row[] {
  const rows: Row[] = [];
  for (const m of pack.mocks) {
    for (const prueba of ["CL", "CA"] as const) {
      const p = m.pruebas.find((x) => x.prueba === prueba)!;
      const payload = buildMockTest(m, prueba);
      const items = payload.teile.reduce((n, t) => n + t.items.length, 0);
      rows.push({
        id: testRowId(m, MODULE_OF[prueba]),
        level: m.level,
        skill: prueba === "CL" ? "COMPRENSION_LECTORA" : "COMPRENSION_AUDITIVA",
        taskType: "MCQ",
        examFamily: "DELE",
        title: `${mockTitle(m)} · ${MODULE_NAME[prueba]}`,
        prompt: `Full mock paper: ${payload.teile.length} tareas, ${items} items, ${p.time_min} minutes. One point per item.`,
        payload,
        difficulty: "CORE",
        guidanceNote: null,
        timeLimitSeconds: p.time_min * 60,
        topicTag: TEST_TOPIC,
        active: true,
        source: `${m.id} ${prueba}`,
      });
    }
    const eie = m.pruebas.find((x) => x.prueba === "EIE")!;
    for (const t of eie.tareas)
      rows.push({
        id: taskRowId(m, "eie", t.tarea),
        level: m.level,
        skill: "EXPRESION_ESCRITA",
        taskType: "WRITING_TASK",
        examFamily: "DELE",
        title: `${mockTitle(m)} · Expresión e interacción escritas · Tarea ${t.tarea}`,
        prompt: t.instructions,
        payload: writingPayload(m, t),
        difficulty: "CORE",
        guidanceNote: null,
        timeLimitSeconds: eie.time_min * 60,
        topicTag: MOCK_TOPIC,
        active: true,
        source: `${m.id} EIE T${t.tarea}`,
      });
    const eio = m.pruebas.find((x) => x.prueba === "EIO")!;
    for (const t of eio.tareas)
      rows.push({
        id: taskRowId(m, "eio", t.tarea),
        level: m.level,
        skill: "EXPRESION_ORAL",
        taskType: "SPEAKING_TASK",
        examFamily: "DELE",
        title: `${mockTitle(m)} · Expresión e interacción orales · Tarea ${t.tarea}`,
        prompt: t.instructions,
        payload: speakingPayload(m, t),
        difficulty: "CORE",
        guidanceNote: null,
        timeLimitSeconds: tareaSeconds(t.duration_min),
        topicTag: MOCK_TOPIC,
        active: true,
        source: `${m.id} EIO T${t.tarea}`,
      });
  }
  return rows;
}

export const CCSE_TAREA: Record<string, number> = { T1: 1, T2: 2, T3: 3, T4: 4, T5: 5 };

/** one CCSE practice row, the live bank's shape (payload.tarea + one question; the reason in English, shown after submit) */
export const CCSE_AREA_NAME: Record<string, string> = {
  T1: "Gobierno, legislación y participación ciudadana",
  T2: "Derechos y deberes fundamentales",
  T3: "Organización territorial de España. Geografía física y política",
  T4: "Cultura e historia de España",
  T5: "Sociedad española",
};
/** a 2027-manual correction: new original wording (stem/options/key/explanation) and/or the manual's tarea */
export type CcseOverride = { stem?: string; options?: Record<string, string>; key?: string; explanation_en?: string; area?: string };

export function ccseRow(c0: PCcse, override?: CcseOverride): Row {
  const area = override?.area ?? c0.area;
  const c: PCcse = { ...c0, area, area_name: override?.area ? CCSE_AREA_NAME[area] : c0.area_name };
  const src = override?.stem ? { stem: override.stem, options: override.options!, key: override.key!, explanation_en: override.explanation_en! } : c;
  const options = Object.entries(src.options).map(([id, text]) => ({ id, text }));
  return {
    id: ccseRowId(c),
    level: "A2",
    skill: "COMPRENSION_LECTORA",
    taskType: "MCQ",
    examFamily: "CCSE",
    title: `CCSE práctica ${c.id} — ${c.area_name}`,
    prompt: "Conocimientos constitucionales y socioculturales de España (práctica AlmiSpanish, no son preguntas oficiales). Elige la respuesta correcta.",
    payload: {
      tarea: CCSE_TAREA[c.area],
      passages: [{ id: "p1", body: c.area_name }],
      questions: [{ id: "q1", kind: c.format === "verdadero_falso" ? "tf" : "mcq", stem: src.stem, answer: src.key, options, explanation: src.explanation_en }],
      sourceRef: `AlmiSpanish practice item ${c.id} (2026-12 pack), checked against the CCSE 2027 manual topics`,
      referenceYear: 2027,
      timeSensitive: false,
      practiceOnly: true,
    },
    difficulty: "CORE",
    guidanceNote: null,
    timeLimitSeconds: 0,
    topicTag: `${CCSE_TOPIC_PREFIX}${c.id.toLowerCase()}`,
    active: true,
    source: c.id,
  };
}

/** every recording the mocks need (whole-test listening + B2 writing T1), for the render jobs */
export function mockRecordings(pack: Pack): { key: string; lines: SpeakerLine[] }[] {
  const out: { key: string; lines: SpeakerLine[] }[] = [];
  for (const m of pack.mocks)
    for (const p of m.pruebas) {
      if (p.prueba === "CA") for (const t of p.tareas) for (const a of t.audios ?? []) out.push({ key: `${m.id}-CA-T${t.tarea}-${a.id}`, lines: audioLines(a) });
      if (p.prueba === "EIE") for (const t of p.tareas) if (t.audio) out.push({ key: `${m.id}-EIE-T${t.tarea}-${t.audio.id}`, lines: audioLines(t.audio) });
    }
  return out;
}

export { TEST_TOPIC };
export type { TestPayload };
