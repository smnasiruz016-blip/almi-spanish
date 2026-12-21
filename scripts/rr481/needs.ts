// RR-481 · which clips and pictures the new rows need (pure; reads nothing). Every clip id is worked out exactly as the audio route
// works it out (src/lib/rr425/clip-for-item.ts), so a clip that is in the manifest is the clip the learner hears.
import type { Clip } from "../../src/lib/rr425/audio";
import { ccseClip, ccseShownOptions, mockClip } from "../../src/lib/rr481/audio";
import type { MockTaskPayload, Row } from "../../src/lib/rr481/build";
import type { TestPayload } from "../../src/lib/rr425/content";
// RR-495b: a CCSE read-aloud reads the options in the order the learner is SERVED them
import { degamePayload } from "../../src/lib/spanish/degame";

export type Need = { key: string; id: string; clip: Clip };

export function neededClips(rows: Row[]): Need[] {
  const out: Need[] = [];
  for (const r of rows) {
    const p = r.payload as Partial<TestPayload> & Partial<MockTaskPayload> & { questions?: { stem: string; options?: { id: string; text: string }[] }[] };
    if (Array.isArray(p.teile)) {
      for (const t of p.teile) t.texts.forEach((x, i) => { if (t.audio && x.lines) { const c = mockClip(x.lines); out.push({ key: `${r.id} tarea ${t.n} audio ${i + 1}`, id: c.id, clip: c }); } });
      if (r.examFamily === "CCSE") for (const t of (degamePayload(r.id, p) as typeof p).teile!) for (const it of t.items) { const c = ccseClip(it.stem, it.options ?? []); out.push({ key: `${r.id} ${it.id} read-aloud`, id: c.id, clip: c }); }
    } else if (p.format === "almispanish-mock-task-v1" && p.audio) {
      const c = mockClip(p.audio.lines);
      out.push({ key: `${r.id} audio`, id: c.id, clip: c });
    } else if (r.examFamily === "CCSE" && p.questions?.[0]) {
      const q = (degamePayload(r.id, p) as typeof p).questions![0];
      const c = ccseClip(q.stem, ccseShownOptions(q));
      out.push({ key: `${r.id} read-aloud`, id: c.id, clip: c });
    }
  }
  return out;
}

export function neededImages(rows: Row[]): string[] {
  const out = new Set<string>();
  for (const r of rows) {
    const p = r.payload as Partial<TestPayload> & Partial<MockTaskPayload>;
    if (Array.isArray(p.teile)) for (const t of p.teile) for (const i of t.items) for (const o of i.options ?? []) if (o.image) out.add(o.image);
    if (p.image) out.add(p.image);
    for (const o of p.options ?? []) { if (o.image) out.add(o.image); if (o.chart) out.add(o.chart); }
  }
  return [...out].sort();
}
