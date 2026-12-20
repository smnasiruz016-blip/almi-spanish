/**
 * RR-481 · what the learner may see of a mock Expresión e interacción tarea, before and after submit. Before: the task (instructions,
 * input text, options, points, pictures, timers) — never a model answer, a model dialogue, the notes or a recording's script. After
 * submit: the model answers (both levels, for the chosen option), the model dialogue, the notes and the recording's transcript. Pure.
 */
import type { MockTaskPayload } from "./build";

export type ClientMockTask = Omit<MockTaskPayload, "models" | "modelDialogue" | "notes" | "audio"> & { audio?: { plays: number; title: string } };

export function sanitizeMockTask(p: unknown): ClientMockTask {
  const { models: _m, modelDialogue: _d, notes: _n, audio, ...rest } = p as MockTaskPayload;
  void _m; void _d; void _n;
  return { ...rest, ...(audio ? { audio: { plays: audio.plays, title: audio.title } } : {}) };
}

export type MockTaskReview = { models: { option?: string; level: string; text: string; notes?: string }[]; modelDialogue?: { speaker: string; text: string }[]; notes?: string; transcript?: string };

export function mockTaskReview(p: unknown, option?: string): MockTaskReview {
  const t = p as MockTaskPayload;
  const models = (t.models ?? []).filter((m) => !option || !m.option || m.option === option);
  return {
    models,
    ...(t.modelDialogue ? { modelDialogue: t.modelDialogue } : {}),
    ...(t.notes ? { notes: t.notes } : {}),
    ...(t.audio ? { transcript: t.audio.lines.map((l) => `${l.speaker}: ${l.text}`).join("\n") } : {}),
  };
}

/** the task text the existing AI grader receives (the chosen option's prompt and points included) */
export function mockTaskPrompt(p: unknown, option?: string): string {
  const t = p as MockTaskPayload;
  const o = t.options?.find((x) => x.option === option);
  return [t.instructions, t.situation, t.input, t.points?.length ? `Puntos: ${t.points.join("; ")}` : "", o ? `Opción ${o.option}: ${o.prompt}` : "", o?.input ?? "", o?.points?.length ? `Puntos: ${o.points.join("; ")}` : "", t.questions?.length ? `Preguntas: ${t.questions.join(" ")}` : ""]
    .filter((x): x is string => typeof x === "string" && x.trim().length > 0)
    .join("\n");
}
