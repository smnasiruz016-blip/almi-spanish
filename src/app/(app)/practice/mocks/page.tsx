// RR-481 gap 3 · the full timed mocks (DELE A2, B1 and B2, two each): all four pruebas in the official order and time, with an
// estimated APTO / NO APTO from the Grupo 1 / Grupo 2 rule. A mock appears only when every one of its rows is in the database and
// active (no "soon" page pretends otherwise).
import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { allRowIds, MOCKS, prepMinutes } from "@/lib/rr481/mocks";
import { VERDICT_LABEL } from "@/lib/rr481/verdict";
import { TRADEMARKS } from "@/lib/rr425/labels";
import { CourseLink } from "@/components/CourseLink";

export const metadata = { title: "Full mock exams" };
export const dynamic = "force-dynamic";

export default async function MocksPage() {
  await requireUser();
  const rows = await prisma.spanishItem.findMany({ where: { id: { in: MOCKS.flatMap(allRowIds) }, active: true }, select: { id: true } });
  const live = new Set(rows.map((r) => r.id));
  const ready = MOCKS.filter((m) => allRowIds(m).every((id) => live.has(id)));
  return (
    <div className="mx-auto max-w-3xl space-y-6 px-6 py-12">
      <header>
        <h1 className="font-display text-3xl font-bold text-almi-ink">Full mock exams</h1>
        <p className="mt-2 text-sm text-almi-text">
          The four pruebas of the DELE in the exam&apos;s order and official time: Comprensión de lectura, Comprensión auditiva, Expresión e
          interacción escritas, Expresión e interacción orales (with its preparation time). Each prueba is scored out of 25; the verdict
          applies the DELE rule: at least 30 of 50 points in Grupo 1 (lectura + escritas) and in Grupo 2 (auditiva + orales).
        </p>
        <div className="mt-5">
          <CourseLink />
        </div>
        <p className="mt-2 text-xs text-almi-text-muted">{VERDICT_LABEL}</p>
      </header>
      {ready.length === 0 ? (
        <p className="rounded-2xl border border-almi-bg-peach bg-almi-paper p-5 text-sm text-almi-text" data-testid="no-mocks">
          No full mock is available yet. The whole reading and listening tests are on the <Link href="/practice/tests" className="font-semibold underline">practice tests</Link> page.
        </p>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {ready.map((m) => (
            <li key={m.slug}>
              <Link href={`/practice/mocks/${m.slug}`} data-testid={`mock-${m.slug}`} className="block rounded-2xl border border-almi-coral/40 bg-almi-paper p-4 hover:border-almi-coral">
                <span className="block font-display text-lg font-semibold text-almi-ink" lang="es">DELE {m.level} · Examen de práctica {m.n}</span>
                <span className="mt-1 block text-xs text-almi-text-muted">
                  Lectura {m.minutes.CL} min · Auditiva {m.minutes.CA} min · Escritas {m.minutes.EIE} min · Orales {m.minutes.EIO} min (+ {prepMinutes(m)} min preparation)
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <p className="text-sm text-almi-text">
        Practise the speaking part on its own: <Link href="/practice/speaking" className="font-semibold text-almi-coral-text underline">speaking exam simulator</Link>.
      </p>
      <p className="text-xs text-almi-text-muted">Original AlmiSpanish practice material, not past papers. {TRADEMARKS}</p>
    </div>
  );
}
