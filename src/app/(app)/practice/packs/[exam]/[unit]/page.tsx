// RR-425 G4 · one Expresión e interacción task. Before submit / reveal: the task only (DELE B2 Tarea 1: its recording is PLAYED,
// never shown; DELE C1/C2 Tarea 1: the named practice conference is played from that test's clip). After: the pack's whole unit
// (model answer and notes), labelled as an AlmiSpanish example.
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { examSlug, packUnits, PACK_EXAMS } from "@/lib/rr425/packs";
import { packScripts } from "@/lib/rr425/pack-audio";
import { packClip, servedUrl } from "@/lib/rr425/clip-for-item";
import { clipForScript, testClipKey } from "@/lib/rr425/audio";
import { testTextContext } from "@/lib/rr425/context";
import { buildTest, EXAMS, rawExam } from "@/lib/rr425/content";
import { MODEL_LABEL, TRADEMARKS } from "@/lib/rr425/labels";
import { PackMarkdown } from "@/components/spanish/PackMarkdown";
import { PackTaskForm } from "@/components/spanish/PackTaskForm";

export const metadata = { title: "Expresión e interacción task" };

/** the served clip of a practice test's recording (tarea, first recording), worked out from the content exactly as rendered */
function conferenceUrl(examName: string, test: number, tarea: number): string | null {
  const exam = EXAMS.find((e) => e.name === examName);
  const t = rawExam(examName)?.tests.find((x) => x.n === test);
  if (!exam || !t) return null;
  for (const m of exam.modules) {
    const part = buildTest(exam, m, t).teile.find((p) => p.n === tarea && p.audio);
    if (part && part.texts[0]) return servedUrl(clipForScript(part.texts[0].body, testTextContext(part, part.texts[0]), testClipKey(exam.key, test, tarea, 0)));
  }
  return null;
}

export default async function PackUnitPage({ params }: { params: Promise<{ exam: string; unit: string }> }) {
  await requireUser();
  const { exam, unit } = await params;
  const name = PACK_EXAMS().find((n) => examSlug(n) === exam);
  if (!name) notFound();
  const u = packUnits(name).find((x) => x.id === unit);
  if (!u) notFound();
  const audio = u.recording
    ? servedUrl(packClip(u.recording, packScripts(name)[u.recording - 1]?.script ?? ""))
    : u.conference
      ? conferenceUrl(name, u.conference.test, u.conference.tarea)
      : null;
  return (
    <div className="mx-auto max-w-3xl space-y-6 px-6 py-10">
      <p className="text-xs font-semibold uppercase tracking-wide text-almi-text-muted">{name} · {u.part === "escrita" ? "Expresión e interacción escritas" : "Expresión e interacción orales"}</p>
      <h1 className="font-display text-2xl font-bold text-almi-ink" lang="es">{u.title}</h1>
      <p className="text-sm text-almi-text-muted" lang="es">{u.section}</p>
      <section className="rounded-2xl border border-almi-bg-peach bg-almi-paper p-5" data-testid="pack-task">
        <h2 className="text-xs font-bold uppercase tracking-wider text-almi-text-muted">Task</h2>
        {(u.recording || u.conference) && (
          <div className="mt-3" data-testid="pack-recording">
            {audio ? <audio controls preload="none" src={audio} className="w-full">Your browser does not support audio playback.</audio> : <p className="text-sm text-almi-coral-text">Audio unavailable.</p>}
            <p className="mt-1 text-xs text-almi-text-muted">
              {u.recording ? "Listen and take notes. Its script is shown after you submit." : "The conference of the practice test named below. In the exam you hear it twice."}
            </p>
          </div>
        )}
        <div className="mt-3"><PackMarkdown blocks={u.task} /></div>
      </section>
      <PackTaskForm unitId={u.id} modelLabel={MODEL_LABEL} writing={u.part === "escrita"} />
      <Link href={`/practice/packs/${exam}`} className="inline-block text-sm font-semibold text-almi-coral-text underline">← All {name} tasks</Link>
      <p className="text-xs text-almi-text-muted" data-testid="trademark">{TRADEMARKS}</p>
    </div>
  );
}
