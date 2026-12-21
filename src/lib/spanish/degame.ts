// RR-495b · AlmiSpanish answer-position de-game, done as an item is SERVED (owner GREEN, 21 Dec 2026).
//
// WHAT WAS WRONG. Measured over the 876 active live rows (read-only export, RR-495 audit):
//   CCSE                    key "a" 275 of 335 (82%)
//   Comprensión auditiva    key "a" 214 of 320 (67%)
//   Comprensión lectora     key "a" 111 of 220 (50%)
// A learner who always picked "a" passed a CCSE simulacro (pass mark 15 of 25) without reading a word. Every key is right; the
// estimate was gameable.
//
// WHAT THIS DOES. For every multiple-choice question of a bank row (payload.questions[]) and every multiple-choice item of a whole
// test (payload.teile[].items[] with options), the options are put in a new order, RENAMED to the position letters the item already
// used ("a, b, c" or "A, B, C"), and the key is renamed with them. The payload that comes out is self-consistent: what the learner
// sees as "b)" is the option whose id is "b", and the key says "b" when that option is right. So every reader downstream (the
// screens, the marking, the review after submit, the CCSE read-aloud) works unchanged, as long as it reads the SERVED payload.
//
// The authored rows in the database are not touched (no UPDATE): the transform runs on read, in servedItem(), at every place the app
// shows or marks an objective item (see scripts/rr495b/degame.test.ts, which lists them and fails when one is missing).
//
// NOT RANDOM. No Math.random: the order is a pure function of the item id and the question id, so a reload, the marking request
// and the read-aloud all see the same order, and a build is reproducible.
//
// WHAT IT LEAVES ALONE.
// - True/false questions (ids "true"/"false"): Verdadero / Falso keep their conventional order.
// - Matching parts that answer with a letter list (teile with `letters`, items without options): every letter is the key of some
//   item already, so the position is not a cue.
// - All-numeric option sets ("1978", "50 %", "18 años") are SORTED ascending instead of shuffled, the AlmiItalian lesson: a scale
//   printed out of order is a difficulty that measures nothing. Their key position follows the value.
// - An item whose key is not one of its own option ids is handed back untouched (the bank gates fail on it, not this file).

import { isEsTest } from "@/lib/rr425/format";

// ── deterministic PRNG (xmur3 seed + mulberry32 stream), as in AlmiItalian's degame.ts ──
function xmur3(str: string): () => number {
  let h = 1779033703 ^ str.length;
  for (let i = 0; i < str.length; i++) {
    h = Math.imul(h ^ str.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  return () => {
    h = Math.imul(h ^ (h >>> 16), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    h ^= h >>> 16;
    return h >>> 0;
  };
}
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rngFor = (seed: string) => mulberry32(xmur3(seed)());

function shuffled<T>(input: readonly T[], rand: () => number): T[] {
  const a = input.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

type Opt = { id: string; text: string; [k: string]: unknown };

// SALT: a per-item draw is uniform in expectation and lumpy in practice. With salt 0, a learner who always picked the 2nd option
// would expect 11.1 of 25 right in a CCSE simulacro. The salt is the one, of the first 5,000 tried, under which the BEST fixed
// position expects the fewest right on the LIVE mock pool (scripts/rr495b/ccse-mock-pool.json): 8.74 / 8.58 / 8.53 for always
// 1st / 2nd / last, against a pass mark of 15 (scripts/rr495b/pick-salt.mts). It is a constant: changing it reorders every served
// question and would orphan every CCSE read-aloud clip. New rows are drawn with the same salt, uniform in expectation.
export const SALT = 4331;

const NUMBER = /\d+(?:[.,]\d+)?/;
/** the quantity every option states, or null when one of them states none */
function numericValues(opts: readonly Opt[]): number[] | null {
  const v = opts.map((o) => {
    const m = String(o.text ?? "").match(NUMBER);
    return m ? parseFloat(m[0].replace(",", ".")) : null;
  });
  return v.every((x) => x !== null) ? (v as number[]) : null;
}

/**
 * The served order of one question: the options renamed to the item's own position letters, and the key renamed with them.
 * `answer` may be undefined (a copy whose key was already stripped): the order is the same either way, because it depends on the
 * option ids and the seed only.
 */
export function permuteQuestion(opts: readonly Opt[], answer: string | undefined, seed: string, salt: number = SALT): { options: Opt[]; answer: string | undefined } | null {
  if (!Array.isArray(opts) || opts.length < 2) return null;
  const n = opts.length;
  const ids = opts.map((o) => o.id);
  if (ids.some((x) => typeof x !== "string") || new Set(ids).size !== ids.length) return null;
  if (ids.includes("true") || ids.includes("false")) {
    // Verdadero / Falso: the ids are words, not letters, so they keep their ids; only the order on screen is drawn, because 33 of the
    // 38 live true/false CCSE rows are keyed Verdadero and Verdadero always came first.
    if (n !== 2) return null;
    const swap = rngFor(`es-degame-tf|${salt}|${seed}`)() < 0.5;
    return { options: swap ? [opts[1], opts[0]].map((o) => ({ ...o })) : opts.map((o) => ({ ...o })), answer };
  }
  if (answer !== undefined && !ids.includes(answer)) return null;
  let order: number[];
  const values = numericValues(opts);
  if (values) {
    order = opts.map((_, i) => i).sort((x, y) => values[x] - values[y] || x - y);
  } else {
    // The position of the ORIGINAL first option is drawn uniformly; the rest are scrambled around it. Drawing the position of the
    // authored first option (not of the key) keeps the order independent of the key, so a stripped copy sorts exactly like the keyed
    // one, and the authored "a" (which was the key 82% of the time on CCSE) lands on every position equally often.
    const rand = rngFor(`es-degame|${salt}|${seed}`);
    const target = Math.floor(rand() * n);
    const rest = shuffled(opts.map((_, i) => i).slice(1), rand);
    rest.splice(target, 0, 0);
    order = rest;
  }
  const options = order.map((from, pos) => ({ ...opts[from], id: ids[pos] }));
  const newAnswer = answer === undefined ? undefined : ids[order.indexOf(ids.indexOf(answer))];
  return { options, answer: newAnswer };
}

/** the payload as served: every multiple-choice question in its served order (a new object; the input is not changed) */
export function degamePayload(itemId: string, payload: unknown, salt: number = SALT): unknown {
  if (!payload || typeof payload !== "object") return payload;
  if (isEsTest(payload)) {
    const p = payload as unknown as { teile: { n: number; items: { id: string; options?: Opt[]; answer?: string }[] }[] };
    return {
      ...(payload as object),
      teile: p.teile.map((t) => ({
        ...t,
        items: t.items.map((it) => {
          if (!it.options) return it;
          const r = permuteQuestion(it.options, it.answer, `${itemId}|t${t.n}|${it.id}`, salt);
          if (!r) return it;
          const out: typeof it = { ...it, options: r.options };
          if (r.answer !== undefined) out.answer = r.answer;
          return out;
        }),
      })),
    };
  }
  const q = (payload as { questions?: unknown }).questions;
  if (!Array.isArray(q)) return payload;
  return {
    ...(payload as object),
    questions: (q as { id: string; options?: Opt[]; answer?: string }[]).map((x) => {
      if (!x || !Array.isArray(x.options)) return x;
      const r = permuteQuestion(x.options, x.answer, `${itemId}|${x.id}`, salt);
      if (!r) return x;
      const out: typeof x = { ...x, options: r.options };
      if (r.answer !== undefined) out.answer = r.answer;
      return out;
    }),
  };
}

/** an item as the learner is served it and as it is marked: the same object shape, its payload in served order */
export function servedItem<T extends { id: string; payload: unknown }>(item: T): T;
export function servedItem<T extends { id: string; payload: unknown }>(item: T | null): T | null;
export function servedItem<T extends { id: string; payload: unknown }>(item: T | null): T | null {
  if (!item) return item;
  return { ...item, payload: degamePayload(item.id, item.payload) as T["payload"] };
}
