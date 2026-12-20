// RR-481 · writes scripts/rr481/_work/jobs.json for scripts/rr425/render_audio.py and the transcription: every clip the new rows
// need (mock listening + B2 writing recordings, CCSE read-aloud of the new items) and the read-aloud of every live CCSE question
// (src/content/rr481/live-ccse-snapshot.json). One entry per distinct clip file. Free Edge voices only; nothing is called here.
//   npx tsx scripts/rr481/write-jobs.mts
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { ccseClip } from "../../src/lib/rr481/audio";
import { neededClips, type Need } from "./needs";
import { targetRows } from "./target";

export const ROOT = process.cwd();
export const AUDIO_DIR = join(ROOT, "public", "audio", "spanish");
export const WORK = join(ROOT, "scripts", "rr481", "_work");
export const SNAPSHOT = join(ROOT, "src", "content", "rr481", "live-ccse-snapshot.json");

export function liveCcseNeeds(): Need[] {
  const s = JSON.parse(readFileSync(SNAPSHOT, "utf8")) as { questions: { where: string; stem: string; options: { text: string }[] }[] };
  return s.questions.map((q) => { const c = ccseClip(q.stem, q.options); return { key: `live ${q.where} read-aloud`, id: c.id, clip: c }; });
}
export const allNeeds = (): Need[] => [...neededClips(targetRows()), ...liveCcseNeeds()];

if (process.argv[1] && /write-jobs\.mts$/.test(process.argv[1])) {
  const needs = allNeeds();
  const seen = new Set<string>();
  const out: { key: string; file: string; lines: { text: string; voice: string; pitch: null }[] }[] = [];
  for (const n of needs) {
    if (seen.has(n.id)) continue;
    seen.add(n.id);
    out.push({ key: n.id, file: join(AUDIO_DIR, `${n.id}.mp3`), lines: n.clip.lines.map((l) => ({ text: l.text, voice: l.voice, pitch: null })) });
  }
  mkdirSync(WORK, { recursive: true });
  writeFileSync(join(WORK, "jobs.json"), JSON.stringify(out, null, 1));
  const v: Record<string, number> = {};
  for (const j of out) for (const l of j.lines) v[l.voice] = (v[l.voice] ?? 0) + 1;
  console.log(`clips needed ${needs.length} · distinct files ${out.length} · lines ${out.reduce((n, j) => n + j.lines.length, 0)} · characters ${out.reduce((n, j) => n + j.lines.reduce((m, l) => m + l.text.length, 0), 0)}`);
  console.log(`voices (lines): ${JSON.stringify(v)}`);
}
