/**
 * RR-481b · the corrected text of live CCSE questions (owner GREEN, 20 Dec 2026): src/content/rr481b/ccse-live-corrections.json.
 * One source for three readers: the production update (scripts/rr481b/apply-rr481b.ts), the whole-test builder (src/lib/rr425/content.ts
 * lays them over the pinned factory file, so a rebuild of the RR-425 tests cannot bring the old text back) and the seeds' gate.
 * Pure: no database, no network.
 */
import raw from "@/content/rr481b/ccse-live-corrections.json";

export type CcseCorrection = {
  where: string;
  verdict: "WRONG" | "OUTDATED" | "COPY-RISK" | "DATE-SENSITIVE";
  stem: string;
  options: { id: string; text: string }[];
  answer: string;
  why?: string;
  title?: string;
  passage?: string;
  timeSensitive?: boolean;
  source?: string;
};

export const CCSE_CORRECTIONS = (raw as unknown as { items: CcseCorrection[] }).items;
const BY_WHERE = new Map(CCSE_CORRECTIONS.map((c) => [c.where, c]));

/** the correction of one question of a whole CCSE test row (rr425-ccse-tN-ccse, item id tX-Y), if there is one */
export function testCorrection(rowId: string, itemId: string): CcseCorrection | undefined {
  return BY_WHERE.get(`${rowId}#${itemId}`);
}

type Q = { id: string; stem: string; answer: string; options?: { id: string; text: string }[]; why?: string };
type BankPayload = { questions: Q[]; passages?: { id: string; body: string }[]; timeSensitive?: boolean };
type TestPayload = { teile: { n: number; items: Q[] }[] };

/** applies one correction to a live row (bank row or whole-test row); returns the new title + payload and what changed */
export function applyCcseCorrection(row: { id: string; title: string; payload: unknown }, c: CcseCorrection): { title: string; payload: unknown; what: string[] } {
  const [rowId, qid] = c.where.split("#");
  if (rowId !== row.id) throw new Error(`${c.where} is not a question of ${row.id}`);
  const p = JSON.parse(JSON.stringify(row.payload)) as BankPayload & TestPayload;
  const what: string[] = [];
  let q: Q | undefined;
  if (Array.isArray(p.teile)) for (const t of p.teile) q = q ?? t.items.find((i) => i.id === qid);
  else q = p.questions?.find((i) => i.id === qid);
  if (!q) throw new Error(`${c.where}: question not found in the row`);
  if (!q.options || q.options.length !== c.options.length) throw new Error(`${c.where}: the live question has ${q.options?.length ?? 0} options, the correction ${c.options.length}`);
  const ids = q.options.map((o) => o.id).join(",");
  if (ids !== c.options.map((o) => o.id).join(",")) throw new Error(`${c.where}: option ids differ (live ${ids})`);
  if (!c.options.some((o) => o.id === c.answer)) throw new Error(`${c.where}: the key ${c.answer} is not an option`);
  if (q.stem !== c.stem) what.push("stem");
  if (JSON.stringify(q.options) !== JSON.stringify(c.options)) what.push("options");
  if (q.answer !== c.answer) what.push(`key ${q.answer}→${c.answer}`);
  q.stem = c.stem;
  q.options = c.options.map((o) => ({ id: o.id, text: o.text }));
  q.answer = c.answer;
  if (c.why !== undefined) { if (q.why !== c.why) what.push("why"); q.why = c.why; }
  let title = row.title;
  if (c.title !== undefined && c.title !== title) { title = c.title; what.push("title"); }
  if (c.passage !== undefined) {
    if (!p.passages?.length) throw new Error(`${c.where}: no passage to replace`);
    if (p.passages[0].body !== c.passage) what.push("passage");
    p.passages[0].body = c.passage;
  }
  if (c.timeSensitive !== undefined) { if (p.timeSensitive !== c.timeSensitive) what.push(`timeSensitive→${c.timeSensitive}`); p.timeSensitive = c.timeSensitive; }
  return { title, payload: p, what };
}
