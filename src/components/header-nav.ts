// RR-450 · the header's own links, by sign-in state (shared by HeaderAuthNav and HeaderMobileMenu). Same fix as
// AlmiNorwegian RR-443: before it the header always said "Log in", also to a signed-in learner.
export const SIGNED_OUT_NAV = [
  { label: "Practice", href: "/practice" },
  { label: "Log in", href: "/login" },
] as const;

export const SIGNED_IN_NAV = [
  { label: "Practice", href: "/practice" },
  { label: "Tests", href: "/practice/tests" },
  { label: "Account", href: "/account" },
] as const;

/** RR-481: null = sign-in state not known yet → only the links both states share (never "Log in") */
export const UNKNOWN_NAV = [{ label: "Practice", href: "/practice" }] as const;
export const navFor = (signedIn: boolean | null) => (signedIn === null ? UNKNOWN_NAV : signedIn ? SIGNED_IN_NAV : SIGNED_OUT_NAV);

// Primary CTA (signed out only) → create an account and start practising.
export const GET_STARTED_HREF = "/signup";
export const GET_STARTED_LABEL = "Try free for 48 hours";
