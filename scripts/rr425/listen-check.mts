// RR-425 G5 · after render_audio.py and the transcription: judge every clip (src/lib/rr425/listen-check.ts) and write
//   scripts/rr425/listen-check.json            { ears, minRecall, maxGap, passed, failed, clips: { clipId: { key, ok, recall, longestGap, ear } } }
//   src/content/rr425-audio/manifest.json      { clipId: { file, sha256, bytes, durationSec, textSha256, voices, listen } }
// Ears: scripts/rr425/transcripts.json (faster-whisper small, every clip) and, for the clips the first ear did not pass,
// scripts/rr425/transcripts2.json (faster-whisper medium, no previous-text conditioning). A clip passes when either ear hears at
// least the minimum recall with no long run of missing words. The app serves a clip ONLY when the manifest says listen.ok.
//   npx tsx scripts/rr425/listen-check.mts [--first-ear-failures]   (the flag prints the ids the second ear must hear, and stops)
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";
import { audioJobs, ROOT, WORK } from "./jobs";
import { spokenText } from "../../src/lib/rr425/audio";
import { judgeClip, LISTEN_MAX_GAP, LISTEN_MIN_RECALL } from "../../src/lib/rr425/listen-check";

const sha = (b: Buffer | string) => createHash("sha256").update(b).digest("hex");
const read = (f: string) => (existsSync(f) ? (JSON.parse(readFileSync(f, "utf8")) as { model: string; clips: Record<string, string> }) : { model: "", clips: {} as Record<string, string> });
const ear1 = read(join(ROOT, "scripts", "rr425", "transcripts.json"));
const ear2 = read(join(ROOT, "scripts", "rr425", "transcripts2.json"));
// RR-425: a third ear (large-v3) for a clip neither smaller ear passed; the same pass rule
const ear3 = read(join(ROOT, "scripts", "rr425", "transcripts3.json"));
const rendered = JSON.parse(readFileSync(join(WORK, "rendered.json"), "utf8")) as Record<string, { durationSec: number; bytes: number }>;
const jobs = audioJobs();

if (process.argv.includes("--first-ear-failures")) {
  const ids = jobs.filter((j) => { const h = ear1.clips[j.clip.id]; return h === undefined || !judgeClip(spokenText(j.clip.lines), h).ok; }).map((j) => j.clip.id);
  console.log(ids.join(" "));
  process.exit(0);
}

type Res = { key: string; ok: boolean; recall: number; longestGap: number; ear: string; reason?: string };
const clips: Record<string, Res> = {};
const manifest: Record<string, unknown> = {};
for (const j of jobs) {
  const id = j.clip.id;
  const text = spokenText(j.clip.lines);
  let r: Res;
  if (!existsSync(j.file)) r = { key: j.key, ok: false, recall: 0, longestGap: 0, ear: "-", reason: "no file" };
  else {
    const a = ear1.clips[id] !== undefined ? judgeClip(text, ear1.clips[id]) : null;
    const b = ear2.clips[id] !== undefined ? judgeClip(text, ear2.clips[id]) : null;
    const c = ear3.clips[id] !== undefined ? judgeClip(text, ear3.clips[id]) : null;
    if (a?.ok) r = { key: j.key, ...a, ear: "small" };
    else if (b?.ok) r = { key: j.key, ...b, ear: "medium" };
    else if (c?.ok) r = { key: j.key, ...c, ear: "large-v3" };
    else if (a || b) r = { key: j.key, ...(b ?? a)!, ok: false, ear: b ? "small+medium" : "small" };
    else r = { key: j.key, ok: false, recall: 0, longestGap: 0, ear: "-", reason: "not transcribed" };
  }
  clips[id] = r;
  if (!existsSync(j.file)) continue;
  const buf = readFileSync(j.file);
  manifest[id] = {
    file: relative(join(ROOT, "public"), j.file).split("\\").join("/"),
    sha256: sha(buf),
    bytes: statSync(j.file).size,
    durationSec: Math.max(1, Math.round(rendered[id]?.durationSec ?? 0)),
    textSha256: sha(text),
    voices: [...new Set(j.clip.lines.map((l) => l.voice))],
    listen: { ok: r.ok, recall: r.recall },
  };
}
const sorted = <T,>(o: Record<string, T>) => Object.fromEntries(Object.keys(o).sort().map((k) => [k, o[k]]));
const failed = Object.entries(clips).filter(([, v]) => !v.ok);
writeFileSync(join(ROOT, "scripts", "rr425", "listen-check.json"), JSON.stringify({ ears: [ear1.model, ear2.model, ear3.model].filter(Boolean), minRecall: LISTEN_MIN_RECALL, maxGap: LISTEN_MAX_GAP, passed: jobs.length - failed.length, failed: failed.length, clips: sorted(clips) }, null, 1) + "\n");
mkdirSync(join(ROOT, "src", "content", "rr425-audio"), { recursive: true });
writeFileSync(join(ROOT, "src", "content", "rr425-audio", "manifest.json"), JSON.stringify(sorted(manifest), null, 1) + "\n");
const byEar = (e: string) => Object.values(clips).filter((c) => c.ok && c.ear === e).length;
console.log(`listen check (min recall ${LISTEN_MIN_RECALL}, max gap ${LISTEN_MAX_GAP} words): ${jobs.length - failed.length}/${jobs.length} pass (first ear ${byEar("small")}, second ear ${byEar("medium")}, third ear ${byEar("large-v3")})`);
for (const [k, v] of failed) console.log(`  FAIL ${k} ${v.key}: recall ${v.recall}, gap ${v.longestGap}${v.reason ? ` (${v.reason})` : ""}`);
