// RR-496 · a signed-in learner never sees "Try free for 48 hours" (owner, 20 Dec; the AlmiCELPIP RR-480c way). The offer line
// itself stays the owner's own words (OFFER_LINE); for someone signed in, or before /api/me has answered, the trial clause is taken
// out and the price remains:
//   "Try free for 48 hours, no card. Then $15/month. Cancel anytime."  →  "$15/month. Cancel anytime."
export const TRIAL_PHRASE = "Try free for 48 hours";

export function withoutTrial(text: string): string {
  return text
    .replace(/Try free for 48 hours, no card\.\s+Then\s+\$15\/month/g, "$15/month")
    .replace(/Try free for 48 hours, no card[.,]?\s*/g, "")
    .replace(/Try free for 48 hours[.,]?\s*/g, "")
    .replace(/\s{2,}/g, " ")
    .trim();
}

/** What a page shows for this sign-in state (useSignedIn: null = not known yet): the trial words only once /api/me said "signed out". */
/** RR-495: whenSignedIn = what a signed-in learner (or the unknown state) reads instead, for text whose whole point is the free
 *  48 hours ("Your first 48 hours are free"): such text is false for someone who has used them or pays. */
export function trialTextFor(signedIn: boolean | null, text: string, whenSignedIn?: string): string {
  return signedIn === false ? text : whenSignedIn ?? withoutTrial(text);
}
