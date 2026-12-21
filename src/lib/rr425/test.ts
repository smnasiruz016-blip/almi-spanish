/**
 * RR-425 G3 · a whole-test attempt: what the client may see before submit, the deterministic score (1 point per item), and the
 * review after submit (the learner's answer, the right answer, the why). The keys (`answer`) and the explanations (`why`) never
 * leave the server before submit, and a listening script (`body` of an audio part) never leaves it at all: the audio route serves
 * its clip.
 */
import { z } from "zod";
import type { TestItem, TestKind, TestOption, TestPayload, TestTeil } from "./content";

export const SCORE_LABEL = "AlmiSpanish practice estimate, not an official score";

export type ClientItem = { id: string; kind: TestKind; stem: string; options?: TestOption[]; text: number };
export type ClientText = { id?: string; title: string; body?: string; audio?: true };
export type ClientTeil = Omit<TestTeil, "texts" | "items"> & { texts: ClientText[]; items: ClientItem[] };
export type ClientTest = { format: TestPayload["format"]; exam: string; module: TestPayload["module"]; test: number; teile: ClientTeil[] };

/** the client copy: every key, every why and every listening script removed */
export function sanitizeTest(p: TestPayload): ClientTest {
  return {
    format: p.format,
    exam: p.exam,
    module: p.module,
    test: p.test,
    teile: p.teile.map((t) => {
      const { texts, items, ...rest } = t;
      return {
        ...rest,
        texts: texts.map((x) => {
          const o: ClientText = { title: x.title };
          if (x.id !== undefined) o.id = x.id;
          if (t.audio) o.audio = true;
          else o.body = x.body;
          return o;
        }),
        items: items.map((i) => {
          // RR-495b: in a part answered from a letter list (ads), an item is not tied to one message, and some imported items carry a
          // text index that names the wrong one ("texto 7" on an item about Mensaje 3). The runner lists those items loose and never
          // reads the index; the client copy sends -1 so no screen can ever point at the wrong message. The server copy is unchanged.
          const ci: ClientItem = { id: i.id, kind: i.kind, stem: i.stem, text: t.ads.length > 0 ? -1 : i.text };
          if (i.options) ci.options = i.options;
          return ci;
        }),
      };
    }),
  };
}

/** a submit: one answer (a letter, at most 20 characters) per item id; nothing else is accepted */
export const testResponseSchema = z.object({ answers: z.record(z.string().max(40), z.string().max(20)) }).strict();

const allItems = (p: TestPayload) => p.teile.flatMap((t) => t.items);

/** one point per item, compared exactly with the key (a letter); an unanswered item scores 0. Malformed input throws. An answer for
 *  an item id the test does not have is malformed too. */
export function scoreTest(p: TestPayload, response: unknown) {
  const r = testResponseSchema.parse(response);
  const ids = new Set(allItems(p).map((i) => i.id));
  for (const k of Object.keys(r.answers)) if (!ids.has(k)) throw new Error(`unknown item id ${k}`);
  const detail = allItems(p).map((i) => ({ id: i.id, correct: (r.answers[i.id] ?? "").trim() === i.answer }));
  const correct = detail.filter((d) => d.correct).length;
  const max = detail.length;
  return { pointsEarned: correct, pointsMax: max, fraction: max ? correct / max : 0, detail };
}

function display(t: TestTeil, i: TestItem, v: string): string {
  if (!v) return "—";
  if (i.kind === "MC") return `${v.toUpperCase()}) ${i.options?.find((o) => o.id === v)?.text ?? ""}`.trim();
  const ad = t.ads.find((a) => a.id === v)?.text;
  return ad ? `${v}) ${ad}` : v;
}

export type ReviewTeil = { n: number; head: string; rows: { id: string; stem: string; your: string; correct: string; ok: boolean; why: string }[]; transcripts?: { title: string; body: string }[] };

/** after submit only: per part, the learner's answer, the right answer and the why; RR-481: and, for a listening part, the transcript
 *  of each recording (never before submit) */
export function reviewTest(p: TestPayload, response: unknown): { teile: ReviewTeil[]; correct: number; total: number } {
  const answers = ((response as { answers?: Record<string, unknown> } | null)?.answers ?? {}) as Record<string, unknown>;
  const teile = p.teile.map((t) => ({
    n: t.n,
    head: t.head,
    ...(t.audio ? { transcripts: t.texts.map((x) => ({ title: x.title, body: x.body })) } : {}),
    rows: t.items.map((i) => {
      const v = typeof answers[i.id] === "string" ? String(answers[i.id]).trim() : "";
      return { id: i.id, stem: i.stem, your: display(t, i, v), correct: display(t, i, i.answer), ok: v === i.answer, why: i.why };
    }),
  }));
  const rows = teile.flatMap((t) => t.rows);
  return { teile, correct: rows.filter((r) => r.ok).length, total: rows.length };
}
