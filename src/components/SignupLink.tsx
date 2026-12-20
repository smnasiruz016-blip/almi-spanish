"use client";

// RR-496 · a sign-up button on a public (cached) page. It follows /api/me (useSignedIn), like the header:
//   signed out      → the button as written ("Practise free", "Start practising free", …);
//   signed in       → `signedIn` instead (e.g. "Go to practice →"), or nothing when `signedIn` is null;
//   not known yet   → nothing, so a signed-in learner never sees a free-trial button, not even for a moment.
import Link from "next/link";
import type { ReactNode } from "react";
import { useSignedIn } from "./useSignedIn";

export function SignupLink({
  className,
  children,
  signedIn: whenIn,
}: {
  className: string;
  children: ReactNode;
  signedIn: { href: string; label: ReactNode } | null;
}) {
  const signedIn = useSignedIn();
  if (signedIn === null) return null;
  if (signedIn) return whenIn ? <Link href={whenIn.href} className={className}>{whenIn.label}</Link> : null;
  return <Link href="/signup" className={className}>{children}</Link>;
}
