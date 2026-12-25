// RR-496 · offline proof: a signed-in learner never sees "Try free for 48 hours" on the home page, in the header or on /pricing
// (owner, 20 Dec 2026: the AlmiCELPIP RR-480c way, gated on /api/me). No database, no network.
//   npx tsx scripts/rr496/rr496.test.mts
// The home page is cached (ISR, revalidate 3600), so the sign-in state must never be baked into its HTML: every trial word is drawn
// by a client component that asks /api/me (useSignedIn), and nothing trial-like is drawn while the answer is unknown (= the server
// HTML). The server-render checks below are exactly that unknown state.
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { trialTextFor, withoutTrial, TRIAL_PHRASE } from "../../src/lib/billing/trial-text";
import { OFFER_LINE } from "../../src/lib/billing/offer";
import { HeaderAuthNav } from "../../src/components/HeaderAuthNav";
import { SignupLink } from "../../src/components/SignupLink";
import { SignedOutOnly, TrialText } from "../../src/components/TrialText";

let passed = 0, failed = 0;
const t = (name: string, fn: () => void) => {
  try { fn(); passed++; console.log(`  PASS  ${name}`); }
  catch (e) { failed++; process.exitCode = 1; console.log(`  FAIL  ${name}\n        ${String((e as Error).message).split("\n")[0]}`); }
};
const read = (f: string) => readFileSync(f, "utf8").replace(/\r\n/g, "\n");

t("signed in: the offer line loses the trial clause and keeps the price", () => {
  assert.equal(trialTextFor(true, OFFER_LINE), "$15/month. Cancel anytime.");
});
t("before /api/me answers: no trial words either (no flash for a signed-in learner)", () => {
  assert.ok(!trialTextFor(null, OFFER_LINE).includes(TRIAL_PHRASE));
});
t("signed out: the owner's offer line is unchanged", () => {
  assert.equal(trialTextFor(false, OFFER_LINE), OFFER_LINE);
});
t("every home-page offer sentence reads cleanly without the trial clause", () => {
  assert.equal(withoutTrial("Try free for 48 hours, no card. Then $15/month · cancel anytime · Listening & Reading free · Original material, never copied"), "$15/month · cancel anytime · Listening & Reading free · Original material, never copied");
  assert.equal(withoutTrial("Try free for 48 hours, no card. Then $15/month. Comprensión auditiva and de lectura practice is free; AI feedback on Expresión escrita and oral is part of Pro."), "$15/month. Comprensión auditiva and de lectura practice is free; AI feedback on Expresión escrita and oral is part of Pro.");
});

// ── the unknown state, rendered as the server (and the cached HTML) renders it ──────────────────────────────────
t("the header's server HTML (sign-in not known yet) has no \"Try free for 48 hours\" button", () => {
  const html = renderToStaticMarkup(createElement(HeaderAuthNav));
  assert.ok(!html.includes(TRIAL_PHRASE), `header HTML: ${html.slice(0, 160)}`);
});
t("the probe-aware pieces draw no trial words before /api/me answers", () => {
  const html = renderToStaticMarkup(createElement("div", null,
    createElement(SignupLink, { className: "x", signedIn: null, children: "Practise free" }),
    createElement(SignupLink, { className: "x", signedIn: { href: "/practice", label: "Go to practice →" }, children: "Start practising free" }),
    createElement(TrialText, { children: OFFER_LINE }),
    createElement(SignedOutOnly, { children: "Try free for 48 hours, no card. Then " })));
  assert.ok(!html.includes(TRIAL_PHRASE) && !/Practise free|practising free|href="\/signup"/.test(html), html);
});
t("the mobile menu draws the start button only once /api/me said signed out", () => {
  const s = read("src/components/HeaderMobileMenu.tsx");
  assert.ok(/\{signedIn !== false \? null : \(\s*<Link\s+href=\{GET_STARTED_HREF\}/.test(s));
});
t("the desktop header draws the start button only once /api/me said signed out", () => {
  const s = read("src/components/HeaderAuthNav.tsx");
  assert.ok(/\{signedIn !== false \? null : \(\s*<Link\s+href=\{GET_STARTED_HREF\}/.test(s));
});

// ── every public page: the phrase renders only behind the sign-in probe ─────────────────────────────────────────
const walk = (d: string): string[] => readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : /\.tsx$/.test(f) ? [p] : []; });
// (auth) pages redirect a signed-in visitor; (app) pages need a session (their "free 48 hours" lines are the learner's own status).
const files = [...walk("src/app"), ...walk("src/components")].map((f) => f.replace(/\\/g, "/")).filter((f) => !/\/\((auth|app)\)\//.test(f));
const PROBE = ["TrialText", "SignedOutOnly", "SignupLink"];
function bareOffers(file: string): string[] {
  const src = read(file);
  const out: string[] = [];
  let i = -1;
  while ((i = src.indexOf(TRIAL_PHRASE, i + 1)) !== -1) {
    const line = src.slice(src.lastIndexOf("\n", i) + 1, src.indexOf("\n", i));
    const before = src.slice(0, i);
    if (/^\s*(\/\/|\/?\*|\{\/\*)/.test(line)) continue; // a comment
    if (PROBE.some((c) => before.lastIndexOf(`<${c}`) > before.lastIndexOf(`</${c}>`))) continue; // inside a probe-aware piece
    if (/\buser \?/.test(line) || /!isLoggedIn \?/.test(before.slice(-600))) continue; // a server branch for signed-out only
    if (/^\s*a: "/.test(line) && /<TrialText( signedIn=\{item\.aIn\})?>\{item\.a\}<\/TrialText>/.test(src) && !/<dd[^>]*>\{item\.a\}</.test(src)) continue; // FAQ data drawn through TrialText
    out.push(`${file}: ${line.trim().slice(0, 90)}`);
  }
  return out;
}
t("no public page draws \"Try free for 48 hours\" without asking /api/me first", () => {
  const bare = files.flatMap(bareOffers);
  assert.deepEqual(bare, [], `${bare.length} bare: ${bare.join(" | ")}`);
});
t("no home-page sign-up button is a plain link (each waits for /api/me)", () => {
  const plain = read("src/app/page.tsx").match(/<Link[^>]*href="\/signup"/g) ?? [];
  assert.equal(plain.length, 0, `${plain.length} plain /signup link(s) on the home page`);
});

// ── RR-495: signed in, NO text speaks of the free 48 hours as the learner's own offer (they may have used them, or pay) ──────
t("RR-495: a signed-in alternative replaces the whole text; signed out keeps the owner's words", () => {
  assert.equal(trialTextFor(true, "Yes — your free 48 hours start straight away.", "Yes — go to Practice."), "Yes — go to Practice.");
  assert.equal(trialTextFor(null, "Yes — your free 48 hours start straight away.", "Yes — go to Practice."), "Yes — go to Practice.");
  assert.equal(trialTextFor(false, "Yes — your free 48 hours start straight away.", "Yes — go to Practice."), "Yes — your free 48 hours start straight away.");
});
t("RR-495: every home FAQ answer that still names the 48 hours without the trial clause has a signed-in answer without them", () => {
  const src = read("src/app/page.tsx");
  const items = [...src.matchAll(/\{\s*q: "([^"]+)",\s*a: "([^"]+)",(?:\s*\/\/[^\n]*)?(?:\s*aIn: "([^"]*)",)?\s*\}/g)];
  assert.ok(items.length >= 4, `found ${items.length} FAQ items`);
  const bad = items.filter((m) => /48 hours/.test(withoutTrial(m[2])) && (m[3] === undefined || /48 hours/.test(m[3]))).map((m) => m[1]);
  assert.deepEqual(bad, [], `signed in, these answers still speak of the 48 hours: ${bad.join(" | ")}`);
  assert.ok(/<TrialText signedIn=\{item\.aIn\}>\{item\.a\}<\/TrialText>/.test(src), "the FAQ passes aIn to TrialText");
});
t("RR-495: no TrialText without a signed-in text still says \"48 hours\" once the trial clause is taken out", () => {
  const bad: string[] = [];
  for (const f of [...walk("src/app"), ...walk("src/components")].map((x) => x.replace(/\\/g, "/"))) {
    const src = read(f);
    for (const m of src.matchAll(/<TrialText>(?:\{"([^"]*)"\}|([^<{]+))<\/TrialText>/g)) {
      const text = (m[1] ?? m[2]).replace(/\s+/g, " ").trim();
      if (/48 hours/.test(withoutTrial(text))) bad.push(`${f}: "${text.slice(0, 80)}"`);
    }
  }
  assert.deepEqual(bad, [], bad.join(" | "));
});
t("RR-495: /practice and /pricing name the 48 hours only to whom they apply", () => {
  const p = read("src/app/(app)/practice/page.tsx");
  assert.ok(/isTasteActive\(await requireUser\(\)\)/.test(p) && /taste \? "AI feedback · Pro \(1 free in your 48 hours\)" : "AI feedback · Pro"/.test(p), "/practice asks isTasteActive");
  const pr = read("src/app/pricing/page.tsx");
  assert.ok(/\{!user && "No card for the free 48 hours. "\}/.test(pr), "/pricing: the no-card note only for a visitor who is not signed in");
  assert.ok(!/48 hours/.test(pr.slice(pr.indexOf("export const metadata"), pr.indexOf("};", pr.indexOf("export const metadata")))), "/pricing metadata names the 48 hours (static, shown signed in too)");
});

console.log(`\nRR-496 trial text: ${passed} passed, ${failed} failed`);
