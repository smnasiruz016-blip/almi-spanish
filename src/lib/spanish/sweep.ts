// RR-450 · THE LEARNER'S SWEEP (same functions as AlmiFrench RR-450).
// Before: every learner, on every visit, got the same single oldest item of each exam × level × skill, so one item per
// cell was ever served and the rest of the bank was unreachable. Now every learner has their own order of the cell (a
// seeded shuffle keyed by learner + family + level + skill: varied between learners, stable for one). The run page serves
// the first item of that order not yet answered in the learner's current round; "Next item" moves on from the item on
// screen. A round ends when the learner has answered every item of the cell, then a new round starts. Every item of
// every cell, and so every task type, is reached. Pure functions, so the gate proves the code that ships.

/** FNV-1a 32-bit. */
export function hashSeed(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** The learner's own order of a pool: sorted ids, then a seeded Fisher–Yates shuffle (mulberry32). */
export function learnerOrder(ids: readonly string[], seedKey: string): string[] {
  const out = [...ids].sort();
  let a = hashSeed(seedKey);
  const rnd = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** The pool ids answered in the learner's CURRENT round, from their earlier attempts (oldest first). A round ends when
 *  every pool id has been answered; ids no longer in the pool are ignored. */
export function seenThisRound(pool: readonly string[], history: readonly string[]): Set<string> {
  const inPool = new Set(pool);
  let seen = new Set<string>();
  for (const id of history) {
    if (!inPool.has(id)) continue;
    seen.add(id);
    if (seen.size === inPool.size) seen = new Set();
  }
  return seen;
}

/** The item to serve: with no `after`, the first in the learner's order not answered this round; with `after` (the item
 *  on screen when the learner pressed "Next item"), the first unanswered item FOLLOWING it in the order, wrapping round,
 *  so pressing "Next item" again and again walks the whole order. Falls back to the next item at all when every other
 *  item is answered. null only for an empty pool. */
export function nextAfter(order: readonly string[], seenRound: ReadonlySet<string>, after?: string | null): string | null {
  if (order.length === 0) return null;
  const i = after ? order.indexOf(after) : -1;
  const ring = i < 0 ? [...order] : [...order.slice(i + 1), ...order.slice(0, i + 1)];
  const notAfter = (id: string) => id !== after || order.length === 1;
  return ring.find((id) => !seenRound.has(id) && notAfter(id)) ?? ring.find(notAfter) ?? null;
}

export const sweepKey = (userId: string, fam: string, level: string, skill: string) => `${userId}|${fam}|${level}|${skill}`;
