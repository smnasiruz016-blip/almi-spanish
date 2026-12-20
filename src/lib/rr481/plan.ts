/**
 * RR-481 · the create-only plan, decided by pure functions (tested without a database).
 *  - a target row whose id is live and equal → "already" (a second run writes nothing);
 *  - a target row whose id is live but differs → "blocked" (never overwrite a live item; a correction needs the owner's GREEN);
 *  - a twin under another id (same level, skill and title) → "blocked";
 *  - a CCSE practice item that asks the same thing as a live CCSE item (near-duplicate stem and the same right answer) → "skip",
 *    listed in the report;
 *  - otherwise → "create".
 * Nothing is updated, deactivated or deleted.
 */
import { sameJson } from "../rr425/plan";
import type { Row } from "./build";

export type LiveRow = { id: string; level: string; skill: string; taskType: string; examFamily: string | null; title: string; prompt: string; payload: unknown; topicTag: string; timeLimitSeconds: number; active: boolean };
export type Decision =
  | { kind: "create"; row: Row }
  | { kind: "already"; row: Row }
  | { kind: "blocked"; row: Row; reason: string }
  | { kind: "skip"; row: Row; reason: string; like: string };

const deaccent = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "");
const STOP = new Set("el la los las un una unos unas de del al a en y o que se su sus es por para con como cual cuál qué que quien quién segun según lo le les esta este estas estos son ha han hay".split(" "));
export const words = (s: string) => deaccent(s.toLowerCase()).replace(/[^a-z0-9ñ\s]/g, " ").split(/\s+/).filter((w) => w && !STOP.has(w));
export function jaccard(a: string, b: string): number {
  const A = new Set(words(a)), B = new Set(words(b));
  if (!A.size || !B.size) return 0;
  let i = 0;
  for (const w of A) if (B.has(w)) i++;
  return i / (A.size + B.size - i);
}

/** every live CCSE question as {where, stem, answer text} (bank rows and the whole CCSE tests) */
export function liveCcseQuestions(live: LiveRow[]): { where: string; stem: string; answer: string }[] {
  const out: { where: string; stem: string; answer: string }[] = [];
  for (const r of live) {
    if (r.examFamily !== "CCSE") continue;
    const p = r.payload as { questions?: { id: string; stem: string; answer: string; options?: { id: string; text: string }[] }[]; teile?: { items: { id: string; stem: string; answer: string; options?: { id: string; text: string }[] }[] }[] };
    const qs = p?.teile ? p.teile.flatMap((t) => t.items.map((i) => ({ ...i, where: `${r.id}#${i.id}` }))) : (p?.questions ?? []).map((q) => ({ ...q, where: `${r.id}#${q.id}` }));
    for (const q of qs) out.push({ where: q.where, stem: q.stem, answer: q.options?.find((o) => o.id === q.answer)?.text ?? q.answer });
  }
  return out;
}

/** near-duplicate: stems share ≥ NEAR_STEM of their content words AND the right answers share ≥ NEAR_ANSWER (or both are true/false) */
export const NEAR_STEM = 0.5;
export const NEAR_ANSWER = 0.5;
/** stems this close ask the same question, whatever the answer's wording ("Doce" / "12") */
export const SAME_STEM = 0.65;
/**
 * Read by hand on 20 Dec 2026 (the closest live stem of every remaining CCSE item, scripts/rr481/offline-plan.mts --near): these ask
 * for the same fact as a live item in other words, so they are skipped as near-duplicates too.
 */
export const REVIEWED_NEAR_DUPLICATES: Record<string, string> = {
  "CCSE-N08": "who proposes the candidate for President of the Government (the King): a live item asks the same",
  "CCSE-N49": "Galician is co-official in Galicia: a live item asks the same fact the other way round",
  "CCSE-N51": "the single emergency number 112: a live item asks the same",
};
/**
 * RR-481b: the 31 pack items the production write of 20 Dec 2026 SKIPPED as near-duplicates (scripts/rr481/apply-rr481.ts: create
 * 73, skip 31). The same day the owner's GREEN re-worded 40 live CCSE questions, so the stem rule alone would now let 7 of them
 * through on a re-run (some of them were too close to the official manual). The decision taken at the write stands.
 */
export const SKIPPED_AT_WRITE = new Set(
  ["N01", "N03", "N04", "N06", "N08", "N09", "N10", "N11", "N12", "N14", "N15", "N16", "N17", "N19", "N20", "N21", "N22", "N25", "N27", "N32", "N33", "N37", "N38", "N39", "N40", "N44", "N45", "N48", "N49", "N51", "N56"].map((x) => `CCSE-${x}`),
);
export function nearDuplicate(stem: string, answer: string, live: { where: string; stem: string; answer: string }[]): { where: string; stem: number; answer: number } | null {
  let best: { where: string; stem: number; answer: number } | null = null;
  for (const l of live) {
    const s = jaccard(stem, l.stem);
    if (s >= SAME_STEM) {
      if (!best || s + 1 > best.stem + best.answer) best = { where: l.where, stem: Math.round(s * 100) / 100, answer: 1 };
      continue;
    }
    if (s < NEAR_STEM) continue;
    const a = /^(verdadero|falso)\.?$/i.test(answer.trim()) && /^(verdadero|falso)\.?$/i.test(l.answer.trim()) ? (deaccent(answer.toLowerCase()).startsWith(deaccent(l.answer.toLowerCase()).slice(0, 4)) ? 1 : 0) : jaccard(answer, l.answer);
    if (a < NEAR_ANSWER) continue;
    if (!best || s + a > best.stem + best.answer) best = { where: l.where, stem: Math.round(s * 100) / 100, answer: Math.round(a * 100) / 100 };
  }
  return best;
}

const k3 = (level: string, skill: string, title: string) => `${level}|${skill}|${title}`;

export function decide(target: Row[], live: LiveRow[]): Decision[] {
  const byId = new Map(live.map((l) => [l.id, l]));
  const byKey = new Map(live.map((l) => [k3(l.level, l.skill, l.title), l]));
  const ccse = liveCcseQuestions(live);
  return target.map((r): Decision => {
    const l = byId.get(r.id);
    if (l) {
      const eq = l.level === r.level && l.skill === r.skill && l.taskType === r.taskType && l.examFamily === r.examFamily && l.title === r.title && l.prompt === r.prompt && l.topicTag === r.topicTag && l.timeLimitSeconds === r.timeLimitSeconds && l.active === r.active && sameJson(l.payload, r.payload);
      return eq ? { kind: "already", row: r } : { kind: "blocked", row: r, reason: "a live row has this id but differs (never overwritten; a correction needs the owner's GREEN)" };
    }
    const twin = byKey.get(k3(r.level, r.skill, r.title));
    if (twin) return { kind: "blocked", row: r, reason: `"${r.title}" is already live as ${twin.id}` };
    if (r.examFamily === "CCSE") {
      const q = (r.payload as { questions: { stem: string; answer: string; options: { id: string; text: string }[] }[] }).questions[0];
      const ans = q.options.find((o) => o.id === q.answer)?.text ?? q.answer;
      const d = nearDuplicate(q.stem, ans, ccse);
      if (d) return { kind: "skip", row: r, reason: `near-duplicate of live ${d.where} (stem ${d.stem}, answer ${d.answer})`, like: d.where };
      if (SKIPPED_AT_WRITE.has(r.source)) return { kind: "skip", row: r, reason: "skipped at the 20 Dec 2026 write as a near-duplicate (the live question it repeated was re-worded afterwards)", like: "" };
      const why = REVIEWED_NEAR_DUPLICATES[r.source];
      if (why) {
        const like = ccse.reduce((b, c) => { const s = jaccard(q.stem, c.stem); return s > b.s ? { s, where: c.where } : b; }, { s: -1, where: "" });
        return { kind: "skip", row: r, reason: `near-duplicate (read by hand) of live ${like.where}: ${why}`, like: like.where };
      }
    }
    return { kind: "create", row: r };
  });
}

export function counts(live: LiveRow[], d: Decision[]) {
  const key = (r: { examFamily: string | null; level: string; skill: string }) => `${r.examFamily ?? "shared"} ${r.level} ${r.skill}`;
  const before: Record<string, number> = {};
  for (const l of live) if (l.active) before[key(l)] = (before[key(l)] ?? 0) + 1;
  const after = { ...before };
  for (const x of d) if (x.kind === "create" && x.row.active) after[key(x.row)] = (after[key(x.row)] ?? 0) + 1;
  return { before, after };
}
