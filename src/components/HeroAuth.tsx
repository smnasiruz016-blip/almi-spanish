"use client";

// RR-481 · the home hero's account line follows sign-in (/api/me, the header's own probe): signed out → "Log in", signed in → a way
// back to practice, not known yet → nothing. A signed-in learner never sees "Log in" here.
import Link from "next/link";
import { useSignedIn } from "./useSignedIn";

export function HeroAuth() {
  const signedIn = useSignedIn();
  if (signedIn === null) return <span className="min-h-[20px] text-sm" aria-hidden />;
  return signedIn ? (
    <span className="text-sm text-almi-text-muted" data-testid="hero-auth">
      <Link href="/practice" className="font-semibold text-almi-ink hover:underline">Continue practising →</Link>
    </span>
  ) : (
    <span className="text-sm text-almi-text-muted" data-testid="hero-auth">
      Already have an account?{" "}
      <Link href="/login" className="font-semibold text-almi-ink hover:underline">Log in →</Link>
    </span>
  );
}
