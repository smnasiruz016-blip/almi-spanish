import type { Metadata } from "next";
import Link from "next/link";
import { SITE_URL } from "@/lib/site";
import { HeroAuth } from "@/components/HeroAuth";
import { SignupLink } from "@/components/SignupLink";
import { SignedOutOnly, TrialText } from "@/components/TrialText";
import { liveCounts } from "@/lib/rr481/counts";
import { COURSE_ABOUT, COURSE_IN, COURSE_LINE, COURSE_TITLE, ONLY_A1 } from "@/lib/teach/inside";
import { CourseLink } from "@/components/CourseLink";

export const metadata: Metadata = {
  // Homepage self-brands; absolute opts out of the layout's "%s · AlmiSpanish" template.
  title: { absolute: "Spanish Exam Practice — DELE and CCSE | AlmiSpanish" },
  description:
    "DELE and CCSE practice on their own real scales, never mixed. DELE A2 + CCSE for Spanish nationality. Honest per-skill readiness, not a fake score.",
  alternates: { canonical: SITE_URL },
};

const EXAM_FAMILIES = [
  { tag: "DELE", line: "DELE A1–C2 — APTO/NO APTO · lifetime diplomas (Instituto Cervantes / Salamanca)" },
  { tag: "CCSE", line: "CCSE — 25 civic questions, pass 15/25 · with DELE A2 for Spanish nationality" },
];

const SKILLS = [
  {
    es: "Comprensión auditiva",
    en: "Listening",
    tier: "Auto-marked · Free",
    blurb: "Listen to original recordings and answer real comprehension tasks. The audio is computer-generated speech, recorded once: mostly Spain and Mexico voices, with a few other varieties in older tasks.",
  },
  {
    es: "Comprensión de lectura",
    en: "Reading",
    tier: "Auto-marked · Free",
    blurb: "Read complex Spanish texts and build fast, accurate comprehension across real document types.",
  },
  {
    es: "Expresión escrita",
    en: "Writing",
    tier: "AI feedback · Pro",
    blurb: "Write essays, letters, or open responses. Honest feedback on grammar, cohesion, and vocabulary range against your exam's criteria.",
  },
  {
    es: "Expresión oral",
    en: "Speaking",
    tier: "AI feedback · Pro",
    blurb: "Record spoken responses to real prompts. Graded on the official criteria for structure and fluency — never your accent.",
  },
];

const LEVELS = [
  "A1 — Acceso",
  "A2 — Plataforma",
  "B1 — Umbral",
  "B2 — Avanzado",
  "C1 — Dominio operativo eficaz",
  "C2 — Maestría",
];

const VALUE_PROPS = [
  {
    title: "Built around the real formats",
    body: "Practise the same task types as DELE and CCSE — built to mirror the real exams, written from scratch, never copied from the test-makers.",
  },
  {
    title: "Honest scores on the real scale",
    body: "Each exam is scored differently, so we estimate on its own scale and map it to CEFR. DELE shows APTO/NO APTO with its group floors; CCSE shows your 25-question result. Ranges, not an invented precise overall.",
  },
  {
    title: "The right test for your goal",
    body: "Use the \"which Spanish test do you need?\" guide: DELE for a lifetime diploma and Spanish university admission, SIELE for a level certificate valid 5 years, CCSE (with DELE A2) for Spanish nationality.",
  },
  {
    title: "Giving back with every attempt",
    body: "25% of all AlmiWorld income supports the Shamool Foundation's free school in Lahore — free education and a daily meal for children who'd otherwise go without.",
  },
];

// Illustrative sample DELE report shown in the hero. DELE is APTO/NO APTO — there
// is NO overall band. Each skill is /25; the two level-dependent groups each total
// /50 with a 30/50 floor. RR-481: the groups follow the DELE A1–B2 guides — Grupo 1 = Comprensión de lectura + Expresión e
// interacción escritas, Grupo 2 = Comprensión auditiva + Expresión e interacción orales (before RR-481 this card wrongly grouped the
// two comprehension papers together). These numbers are an example only; the card is clearly labelled a sample — never a real
// candidate, never a real DELE score.
const DELE_GROUPS: { name: string; channel: string; total: number; skills: { name: string; score: number }[] }[] = [
  {
    name: "Grupo 1",
    channel: "Lectura + escritas",
    total: 36,
    skills: [
      { name: "Comprensión de lectura", score: 20 },
      { name: "Expresión escrita", score: 16 },
    ],
  },
  {
    name: "Grupo 2",
    channel: "Auditiva + orales",
    total: 35,
    skills: [
      { name: "Comprensión auditiva", score: 18 },
      { name: "Expresión oral", score: 17 },
    ],
  },
];

function DeleCardMockup() {
  return (
    <div className="relative mx-auto w-full max-w-sm">
      <div className="rounded-3xl border border-almi-bg-peach bg-almi-paper p-6 shadow-xl">
        <div className="flex items-center justify-between">
          <p className="text-xs font-bold uppercase tracking-wider text-almi-text-muted">Sample DELE report</p>
          <span className="rounded-full bg-almi-bg-peach px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-almi-ink">Sample</span>
        </div>

        {/* DELE result = APTO/NO APTO, not an overall band */}
        <div className="mt-4 flex items-end justify-between rounded-2xl bg-almi-coral/10 px-5 py-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-almi-text-muted">Result · DELE B2</p>
            <p className="mt-0.5 text-4xl font-bold leading-none text-almi-teal-text">APTO</p>
          </div>
          <span className="rounded-full bg-almi-teal/15 px-3 py-1 text-sm font-bold text-almi-teal-text">71 / 100</span>
        </div>

        <div className="mt-4 space-y-4">
          {DELE_GROUPS.map((g) => (
            <div key={g.name}>
              <div className="flex items-baseline justify-between text-xs">
                <span className="font-bold uppercase tracking-wide text-almi-text-muted">
                  {g.name} · {g.channel}
                </span>
                <span className="font-semibold text-almi-ink">
                  {g.total} / 50 <span className="font-normal text-almi-text-muted">(≥ 30)</span>
                </span>
              </div>
              <ul className="mt-2 space-y-2">
                {g.skills.map((s) => (
                  <li key={s.name}>
                    <div className="flex items-baseline justify-between text-sm">
                      <span className="text-almi-ink">{s.name}</span>
                      <span className="font-semibold text-almi-ink">{s.score} / 25</span>
                    </div>
                    <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-almi-bg-peach">
                      <div className="h-full rounded-full bg-almi-coral" style={{ width: `${(s.score / 25) * 100}%` }} />
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="mt-4 rounded-xl border border-almi-bg-peach bg-almi-bg px-4 py-3">
          <p className="text-xs font-bold uppercase tracking-wider text-almi-teal-text">Honest feedback · Expresión escrita</p>
          <p className="mt-1 text-sm text-almi-text">
            Task covered, but a single weak group can fail the whole exam — push your writing past the 30/50 group floor, not just the total.
          </p>
        </div>
      </div>
      <p className="mt-2 text-center text-xs text-almi-text-muted">Illustrative example — not a real DELE score.</p>
    </div>
  );
}

export const revalidate = 3600; // RR-481: the live counts below are read from the database at most once an hour

export default async function HomePage() {
  const counts = await liveCounts();
  return (
    <main>
      <div className="mx-auto max-w-6xl px-6 pt-4">
        <CourseLink />
      </div>
      {/* Hero */}
      <section className="px-6 pt-16 pb-12">
        <div className="mx-auto grid max-w-6xl items-center gap-12 md:grid-cols-2">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-almi-coral-text">
              ALMISPANISH · DELE · CCSE PRACTICE
            </p>
            <h1 className="mt-4 font-display text-4xl font-bold text-almi-ink sm:text-5xl">
              Practise the Spanish exams with honest AI feedback.
            </h1>
            <p className="mt-5 max-w-2xl text-lg text-almi-text">
              Real task formats for DELE and CCSE — all four skills, every CEFR level
              (A1–C2) — with an honest estimate on each exam&apos;s real scale, mapped to CEFR, so you
              know which test you need and where you stand.
            </p>
            <div className="mt-7 flex flex-col items-start gap-3 sm:flex-row sm:items-center">
              {/* RR-496: signed in (or before /api/me answers) the free-trial button is not drawn; HeroAuth beside it says "Continue practising" */}
              <SignupLink
                className="inline-flex min-h-[48px] items-center justify-center rounded-full bg-almi-coral px-7 py-3 text-base font-semibold text-almi-ink hover:bg-almi-coral-deep"
                signedIn={null}
              >
                Practise free
              </SignupLink>
              <HeroAuth />
            </div>
            <p className="mt-5 text-xs text-almi-text-muted">
              <TrialText>{"Try free for 48 hours, no card. Then $15/month · cancel anytime · Listening & Reading free · Original material, never copied"}</TrialText>
            </p>
            {counts && (
              <p className="mt-2 text-xs text-almi-text-muted" data-testid="live-counts">
                Live now: {counts.practiceItems.toLocaleString("en")} practice items · {counts.ccseQuestions} CCSE questions · {counts.wholeTests} whole tests
                {counts.fullMocks > 0 ? ` · ${counts.fullMocks} full mock exams` : ""}
              </p>
            )}
          </div>

          {/* Illustrative DELE sample card */}
          <DeleCardMockup />
        </div>

        {/* exam family chips */}
        <div className="mx-auto mt-12 grid max-w-4xl gap-3 sm:grid-cols-3">
          {EXAM_FAMILIES.map((f) => (
            <div key={f.tag} className="rounded-2xl border border-almi-bg-peach bg-almi-paper p-5">
              <p className="font-display text-sm font-bold uppercase tracking-wide text-almi-coral-text">{f.tag}</p>
              <p className="mt-2 text-sm text-almi-text">{f.line}</p>
            </div>
          ))}
        </div>
      </section>

      {COURSE_IN && (
        <section className="border-t border-almi-bg-peach px-6 py-12" data-testid="course">
          <div className="mx-auto max-w-3xl rounded-3xl border border-almi-bg-peach bg-almi-paper p-6 sm:p-8">
            <h2 className="font-display text-2xl font-semibold text-almi-ink">{COURSE_TITLE}</h2>
            <p className="mt-3 text-base text-almi-text">{COURSE_ABOUT}</p>
            <h3 className="mt-6 font-display text-lg font-semibold text-almi-ink">New to Spanish? Start from the beginning.</h3>
            <p className="mt-3 text-base text-almi-text">{COURSE_LINE}. A short placement test shows you where to start.</p>
            <p className="mt-2 text-sm text-almi-text-muted">{ONLY_A1}</p>
            <Link href="/learn" className="mt-5 inline-flex min-h-[44px] items-center justify-center rounded-full border border-almi-coral/60 px-6 py-2.5 text-sm font-semibold text-almi-ink hover:bg-almi-coral/10">
              Open the course
            </Link>
          </div>
        </section>
      )}

      {/* Philosophy */}
      <section className="border-t border-almi-bg-peach bg-almi-paper px-6 py-16">
        <div className="mx-auto max-w-3xl">
          <h2 className="text-center font-display text-3xl font-semibold text-almi-ink">
            An honest estimate, and the right test for your goal.
          </h2>
          <p className="mt-5 text-base text-almi-text">
            Spanish isn&apos;t one exam. DELE is a lifetime diploma scored APTO/NO APTO with a
            per-group floor. SIELE gives a global score from 0 to 1000, valid five years (AlmiSpanish has no SIELE practice). CCSE
            is a 25-question civic test (pass 15/25) paired with DELE A2 for Spanish nationality. Each
            is scored differently — so AlmiSpanish gives you an honest estimate on the real scale for
            your exam, mapped to CEFR, and points you to the test your goal actually needs. Then
            confirm with the official body.
          </p>
          <p className="mt-4 text-base text-almi-text">
            One principle runs through it: tell you the truth. Honest feedback, original material, and
            a clear read on what to work on next.
          </p>
          <div className="mt-7 text-center">
            <Link
              href="/which-spanish-test"
              className="inline-flex min-h-[44px] items-center justify-center rounded-full border border-almi-ink/15 px-6 py-2.5 text-sm font-semibold text-almi-ink hover:bg-almi-bg-peach/50"
            >
              Which Spanish test do you need? →
            </Link>
          </div>
        </div>
      </section>

      {/* Modules */}
      <section className="px-6 py-16">
        <div className="mx-auto max-w-5xl">
          <h2 className="text-center font-display text-3xl font-semibold text-almi-ink">The four skills</h2>
          <p className="mx-auto mt-3 max-w-2xl text-center text-base text-almi-text-muted">
            Listening and Reading are auto-marked and free to practise. Writing and Speaking are
            graded with honest AI feedback against the official criteria for your exam and level.
          </p>
          <ul className="mt-10 grid gap-4 sm:grid-cols-2">
            {SKILLS.map((s) => (
              <li key={s.en} className="flex flex-col rounded-2xl border border-almi-bg-peach bg-almi-paper p-6">
                <div className="flex items-baseline justify-between gap-3">
                  <h3 className="text-lg font-semibold text-almi-ink">{s.es}</h3>
                  <span className="text-xs text-almi-text-muted">{s.tier}</span>
                </div>
                <p className="mt-0.5 text-sm text-almi-text-muted">{s.en}</p>
                <p className="mt-2 text-sm text-almi-text">{s.blurb}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Levels */}
      <section className="border-t border-almi-bg-peach bg-almi-bg-peach/40 px-6 py-16">
        <div className="mx-auto max-w-4xl">
          <h2 className="text-center font-display text-3xl font-semibold text-almi-ink">
            Six levels, every exam
          </h2>
          <p className="mx-auto mt-3 max-w-2xl text-center text-base text-almi-text-muted">
            Choose your exam and level, and every module runs at that standard.
          </p>
          <ul className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {LEVELS.map((v) => (
              <li key={v} className="rounded-2xl border border-almi-bg-peach bg-almi-paper p-5">
                <h3 className="text-base font-semibold text-almi-ink">{v}</h3>
              </li>
            ))}
          </ul>
          <p className="mx-auto mt-6 max-w-2xl text-center text-sm text-almi-text-muted">
            DELE covers A1–C2; CCSE is a civic pass/fail test, not a CEFR level.
          </p>
        </div>
      </section>

      {/* Value props */}
      <section className="px-6 py-16">
        <div className="mx-auto max-w-5xl">
          <h2 className="text-center font-display text-3xl font-semibold text-almi-ink">
            Spanish practice mapped to real outcomes.
          </h2>
          <ul className="mt-10 grid gap-4 sm:grid-cols-2">
            {VALUE_PROPS.map((v) => (
              <li key={v.title} className="rounded-2xl border border-almi-bg-peach bg-almi-paper p-6">
                <h3 className="font-display text-lg font-semibold text-almi-ink">{v.title}</h3>
                <p className="mt-2 text-sm text-almi-text">{v.body}</p>
              </li>
            ))}
          </ul>
          <p className="mx-auto mt-8 max-w-2xl text-center text-sm text-almi-text-muted">
            Admission or registration is not a visa — confirm current rules with the Spanish
            consulate, registro civil, or your university.
          </p>
        </div>
      </section>

      {/* Pricing */}
      <section className="border-t border-almi-bg-peach bg-almi-paper px-6 py-16">
        <div className="mx-auto max-w-xl text-center">
          <h2 className="font-display text-3xl font-semibold text-almi-ink">One flat rate. No hidden billing games.</h2>
          <p className="mt-3 text-base text-almi-text">
            <SignedOutOnly>Try free for 48 hours, no card. Then </SignedOutOnly><span className="font-semibold text-almi-ink">$15/month</span>. Cancel anytime.
          </p>
          <ul className="mx-auto mt-6 max-w-md space-y-2 text-left text-sm text-almi-text">
            {[
              "Full access to the Expresión escrita & Expresión oral AI feedback engines",
              "Unlimited auto-marked Comprensión auditiva & Comprensión de lectura, free",
              "Full practice for DELE and CCSE",
              "100% original material across all six CEFR levels; audio in Spain and Mexico voices (a few older tasks use other varieties)",
              "$15/month, one-click cancel from your dashboard",
            ].map((f) => (
              <li key={f} className="flex items-start gap-2">
                <span aria-hidden className="mt-1 inline-block h-1.5 w-1.5 flex-shrink-0 rounded-full bg-almi-teal" />
                <span>{f}</span>
              </li>
            ))}
          </ul>
          <div className="mt-7 flex justify-center gap-3">
            <SignupLink
              className="inline-flex min-h-[48px] items-center justify-center rounded-full bg-almi-coral px-7 py-3 text-base font-semibold text-almi-ink hover:bg-almi-coral-deep"
              signedIn={{ href: "/practice", label: "Go to practice →" }}
            >
              Start practising free
            </SignupLink>
            <Link
              href="/pricing"
              className="inline-flex min-h-[48px] items-center justify-center rounded-full border border-almi-ink/15 px-6 py-3 text-base font-semibold text-almi-ink hover:bg-almi-bg-peach/50"
            >
              See pricing
            </Link>
          </div>
          <p className="mx-auto mt-6 max-w-md text-xs text-almi-text-muted">
            Admission, registration, or a passing test is not a visa or nationality — confirm current
            rules with the Spanish consulate, registro civil, or your university.
          </p>
        </div>
      </section>

      {/* Q&A */}
      <section className="px-6 py-16">
        <div className="mx-auto max-w-3xl">
          <h2 className="font-display text-3xl font-semibold text-almi-ink">Questions, answered</h2>
          <dl className="mt-8 space-y-6">
            {[
              {
                q: "How much does it cost?",
                a: "Try free for 48 hours, no card. Then $15/month. Comprensión auditiva and de lectura practice is free; AI feedback on Expresión escrita and oral is part of Pro.",
              },
              {
                q: "Which Spanish exams do you cover?",
                a: "DELE, across all six CEFR levels, and the CCSE. AlmiSpanish has no SIELE practice.",
              },
              {
                q: "Are the Writing and Speaking scores official?",
                a: "No. They are AI criteria-based estimates to guide your preparation — only the official exam gives a real result.",
              },
              {
                q: "Do I need an account?",
                a: "Yes — create a free account to practise Comprensión auditiva and de lectura. Your first 48 hours are free with no card and include one AI-scored Expresión escrita and one Expresión oral.",
                // RR-495: a signed-in learner may have used the 48 hours or pay; never tell them they start now
                aIn: "Yes — you are signed in, so you can go straight to Practice. Comprensión auditiva and de lectura practice is free.",
              },
              {
                q: "Can I cancel?",
                a: "Yes, anytime, from your account. The free 48 hours need no card, so you pay nothing unless you unlock for $15/month.",
                aIn: "Yes, anytime, from your account.",
              },
            ].map((item: { q: string; a: string; aIn?: string }) => (
              <div key={item.q} className="rounded-2xl border border-almi-bg-peach bg-almi-paper p-6">
                <dt className="font-semibold text-almi-ink">{item.q}</dt>
                <dd className="mt-2 text-sm text-almi-text"><TrialText signedIn={item.aIn}>{item.a}</TrialText></dd>
              </div>
            ))}
          </dl>
          <div className="mt-8 text-center">
            <SignupLink className="inline-flex min-h-[48px] items-center justify-center rounded-full bg-almi-coral px-7 py-3 text-base font-semibold text-almi-ink hover:bg-almi-coral-deep" signedIn={{ href: "/practice", label: "Go to practice →" }}>
              Create your account
            </SignupLink>
          </div>
        </div>
      </section>
    </main>
  );
}
