// RR-425 G5 · writes scripts/rr425/_work/jobs.json for render_audio.py and the transcription (one entry per distinct clip file).
//   npx tsx scripts/rr425/write-jobs.mts
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { audioJobs, WORK } from "./jobs";

const jobs = audioJobs();
const seen = new Set<string>();
const out: { key: string; file: string; lines: { text: string; voice: string; pitch: string | null }[] }[] = [];
for (const j of jobs) {
  if (seen.has(j.clip.id)) continue;
  seen.add(j.clip.id);
  out.push({ key: j.clip.id, file: j.file, lines: j.clip.lines.map((l) => ({ text: l.text, voice: l.voice, pitch: null })) });
}
mkdirSync(WORK, { recursive: true });
writeFileSync(join(WORK, "jobs.json"), JSON.stringify(out, null, 1));
const by = (s: string) => jobs.filter((j) => j.source === s).length;
const chars = out.reduce((n, j) => n + j.lines.reduce((m, l) => m + l.text.length, 0), 0);
console.log(`clips needed: ${jobs.length} (${by("test")} test, ${by("pack")} pack, ${by("live")} live) · distinct files ${out.length} · lines ${out.reduce((n, j) => n + j.lines.length, 0)} · characters ${chars}`);
const sp = jobs.flatMap((j) => j.clip.speakers.map((s) => ({ ...s, key: j.key })));
const g: Record<string, number> = {};
for (const s of sp) g[s.genderBy] = (g[s.genderBy] ?? 0) + 1;
console.log(`speakers ${sp.length}; gender by ${JSON.stringify(g)}`);
const v: Record<string, number> = {};
for (const j of jobs) for (const s of j.clip.speakers) v[s.voice] = (v[s.voice] ?? 0) + 1;
console.log(`voices (speaker slots): ${JSON.stringify(v)}`);
const rule: Record<string, number> = {};
for (const s of sp.filter((s) => s.genderBy === "rule")) rule[s.label] = (rule[s.label] ?? 0) + 1;
console.log(`labels whose gender came from the rule: ${JSON.stringify(rule)}`);
const script: Record<string, number> = {};
for (const s of sp.filter((s) => s.genderBy === "script")) script[`${s.label}=${s.gender}`] = (script[`${s.label}=${s.gender}`] ?? 0) + 1;
console.log(`labels whose gender came from the script: ${JSON.stringify(script)}`);
const roles: Record<string, number> = {};
for (const s of sp.filter((s) => s.genderBy === "role")) roles[`${s.label}=${s.gender}`] = (roles[`${s.label}=${s.gender}`] ?? 0) + 1;
console.log(`labels whose gender came from the role word: ${JSON.stringify(roles)}`);
