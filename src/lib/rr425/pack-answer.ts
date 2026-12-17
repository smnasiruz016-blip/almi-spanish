// RR-450 · a pack task shows its model answer only after the learner has written an answer (French RR-450, same rule).
// Before, the answer box was optional and "Submit and see the model answer" on an empty box simply revealed it.
export const MIN_PACK_WORDS = 5;

/** the pack's own word rule: every whitespace-separated token containing a letter or digit counts as one word */
export const packWords = (s: string): number => s.split(/\s+/).filter((t) => /[\p{L}\p{N}]/u.test(t)).length;
