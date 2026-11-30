// RR-425 G4 · every Expresión e interacción task of one DELE level's pack, grouped by the pack's own parts.
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { examSlug, packIntro, packUnits, PACK_EXAMS } from "@/lib/rr425/packs";
import { MODEL_LABEL, ORIGINAL, PACK_NOT_STORED, TRADEMARKS } from "@/lib/rr425/labels";
import { PackMarkdown } from "@/components/spanish/PackMarkdown";

export const metadata = { title: "Expresión e interacción tasks" };

export default async function PackListPage({ params }: { params: Promise<{ exam: string }> }) {
  await requireUser();
  const { exam } = await params;
  const name = PACK_EXAMS().find((n) => examSlug(n) === exam);
  if (!name) notFound();
  const units = packUnits(name);
  const sections = [...new Set(units.map((u) => u.section))];
  return (
    <div className="mx-auto max-w-3xl space-y-6 px-6 py-12">
      <h1 className="font-display text-3xl font-bold text-almi-ink">{name}: {units.length} tasks with model answers</h1>
      <p className="text-sm text-almi-text">{PACK_NOT_STORED}</p>
      <p className="text-xs text-almi-text-muted">Model answers: {MODEL_LABEL}.</p>
      {sections.map((s) => (
        <section key={s} className="space-y-2">
          <h2 className="font-display text-base font-semibold text-almi-ink" lang="es">{s}</h2>
          <ul className="grid gap-2 sm:grid-cols-2">
            {units.filter((u) => u.section === s).map((u) => (
              <li key={u.id}>
                <Link href={`/practice/packs/${exam}/${u.id}`} className="block rounded-xl border border-almi-bg-peach bg-almi-paper px-4 py-3 text-sm text-almi-ink hover:border-almi-accent" lang="es">{u.title}</Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
      <details className="rounded-xl border border-almi-bg-peach bg-almi-bg px-4 py-3">
        <summary className="cursor-pointer text-sm font-semibold text-almi-ink">About this pack</summary>
        <div className="mt-3"><PackMarkdown blocks={packIntro(name)} /></div>
      </details>
      <p className="text-xs text-almi-text-muted" data-testid="trademark">{ORIGINAL} {TRADEMARKS}</p>
    </div>
  );
}
