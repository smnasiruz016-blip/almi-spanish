import type { Metadata } from "next";
import Link from "next/link";
import { SITE_URL } from "@/lib/site";

export const metadata: Metadata = {
  title: "Which Spanish test do you need? DELE vs SIELE vs CCSE",
  description:
    "An honest guide to choosing the right Spanish exam for your goal — Spanish nationality (DELE A2 + CCSE), study in Spain or Latin America, a level certificate valid 5 years (SIELE), or a lifetime diploma (DELE). Mapped to CEFR.",
  alternates: { canonical: `${SITE_URL}/which-spanish-test` },
};

type Row = { goal: string; exam: string; fact: string; source?: { label: string; url: string; checked: string } };

const ROWS: Row[] = [
  {
    goal: "Spanish nationality",
    exam: "DELE A2 + CCSE",
    fact: "For applicants who are not from a Spanish-speaking country, the standard route is DELE A2 (language, lifetime valid) plus CCSE (civics, 15/25). Nationals of these countries and territories do not have to take DELE: Argentina, Bolivia, Chile, Colombia, Costa Rica, Cuba, the Dominican Republic, Ecuador, El Salvador, Equatorial Guinea, Guatemala, Honduras, Mexico, Nicaragua, Panama, Paraguay, Peru, Puerto Rico, Uruguay and Venezuela. Andorra, Brazil, the Philippines and Portugal are not on this list. This exemption is for DELE only, not for CCSE.",
    source: { label: "Orden JUS/1625/2016, article 10 (BOE)", url: "https://www.boe.es/buscar/act.php?id=BOE-A-2016-9314", checked: "25 December 2026" },
  },
  {
    goal: "A lifetime credential",
    exam: "DELE A1–C2",
    fact: "DELE diplomas never expire. Scored APTO/NO APTO — at A1–C1 you need at least 30 points in each of the two groups (60% of each group); at C2, at least 20 points in each of its three papers.",
  },
  {
    goal: "A level certificate valid 5 years",
    exam: "SIELE Global",
    fact: "SIELE Global has 4 papers: a score for each paper and a global score from 0 to 1000. Results within 3 weeks; the certificate is valid 5 years. AlmiSpanish has no SIELE practice tests.",
  },
  {
    goal: "Study in Spain",
    exam: "DELE B1/B2/C1",
    fact: "The test and the level a university asks for vary. Confirm the exact requirement with the university.",
  },
  {
    goal: "Study or work in Latin America",
    exam: "DELE or SIELE",
    fact: "Requirements vary by country, university and employer. Confirm which certificate they accept before you book.",
  },
  {
    goal: "Prove only one or two skills",
    exam: "SIELE modalities",
    fact: "Besides SIELE Global, SIELE has 5 independent modalities that test one or two skills; each gives an Informe SIELE. Choose by which skills your goal requires.",
  },
];

const CONFIRM =
  "Admission, registration or naturalisation is not a visa — confirm current rules with the Spanish consulate, registro civil, the university, or Instituto Cervantes.";

export default function WhichSpanishTestPage() {
  const itemListLd = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: "Which Spanish test do you need?",
    itemListElement: ROWS.map((r, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: `${r.goal} → ${r.exam}`,
    })),
  };

  return (
    <main className="px-6 py-14">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(itemListLd) }} />
      <div className="mx-auto max-w-4xl">
        <p className="text-xs font-semibold uppercase tracking-widest text-almi-coral-text">ALMISPANISH GUIDE</p>
        <h1 className="mt-3 font-display text-4xl font-bold text-almi-ink">
          Which Spanish test do you need?
        </h1>
        <p className="mt-4 max-w-2xl text-lg text-almi-text">
          Spanish isn&apos;t one exam. The right test depends entirely on your goal — nationality,
          study, work, or a lifetime credential — and each is scored on a different scale. Here is the
          honest version, mapped to CEFR.
        </p>

        <div className="mt-10 space-y-4">
          {ROWS.map((r) => (
            <div key={r.goal} className="rounded-2xl border border-almi-bg-peach bg-almi-paper p-6">
              <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between sm:gap-4">
                <h2 className="font-display text-lg font-semibold text-almi-ink">{r.goal}</h2>
                <span className="text-sm font-semibold text-almi-coral-text">{r.exam}</span>
              </div>
              <p className="mt-2 text-sm text-almi-text">{r.fact}</p>
              {r.source ? (
                <p className="mt-2 text-xs text-almi-text-muted">
                  Source:{" "}
                  <a href={r.source.url} target="_blank" rel="noopener noreferrer" className="font-semibold text-almi-coral-text underline">{r.source.label}</a>
                  . Checked on {r.source.checked}.
                </p>
              ) : null}
              <p className="mt-2 text-xs text-almi-text-muted">{CONFIRM}</p>
            </div>
          ))}
        </div>

        <div className="mt-10 rounded-2xl border border-almi-bg-peach bg-almi-bg-peach/40 p-6 text-sm text-almi-text">
          <p className="font-semibold text-almi-ink">How the scoring differs</p>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            <li><strong>DELE</strong> — A1–C1: two groups (reading + writing, and listening + speaking); APTO needs at least 30 points in each group (60% of each group). C2: no groups — three papers, at least 20 points in each. Lifetime diploma.</li>
            <li><strong>SIELE</strong> — SIELE Global: a score for each of its 4 papers and a global score from 0 to 1000. Certificate valid 5 years; results within 3 weeks. AlmiSpanish has no SIELE practice.</li>
            <li><strong>CCSE</strong> — 25 civic-knowledge questions from the official question bank, 45 minutes; pass 15/25. Not a CEFR test — paired with DELE A2 for nationality.</li>
          </ul>
        </div>

        <div className="mt-10 text-center">
          <Link
            href="/signup"
            className="inline-flex min-h-[48px] items-center justify-center rounded-full bg-almi-coral px-7 py-3 text-base font-semibold text-almi-ink hover:bg-almi-coral-deep"
          >
            Practise free for your exam
          </Link>
        </div>
      </div>
    </main>
  );
}
