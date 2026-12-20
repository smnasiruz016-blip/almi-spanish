"use client";

// RR-496 · text that carries the 48-hour offer. The home page is cached (ISR), so the sign-in state is never baked into its HTML:
// this asks /api/me in the browser (the header's own probe, useSignedIn) and shows the trial words only once the answer is
// "signed out". Signed in, or before the answer, the same text is shown without the trial clause.
import type { ReactNode } from "react";
import { useSignedIn } from "./useSignedIn";
import { trialTextFor } from "@/lib/billing/trial-text";

export function TrialText({ children, signedIn: whenSignedIn }: { children: string; signedIn?: string }) {
  const signedIn = useSignedIn();
  return <>{trialTextFor(signedIn, children, whenSignedIn)}</>;
}

/** Words that only make sense to a signed-out visitor (e.g. "Try free for 48 hours, no card. Then "): drawn only after /api/me said "signed out". */
export function SignedOutOnly({ children }: { children: ReactNode }) {
  const signedIn = useSignedIn();
  return signedIn === false ? <>{children}</> : null;
}
