// RR-481 · the listen check of this round's clips, the RR-425 rule (src/lib/rr425/listen-check.ts) and its own files:
//   scripts/rr481/listen-check.json            { ears, minRecall, maxGap, passed, failed, clips }
//   src/content/rr481-audio/manifest.json      { clipId: { file, sha256, bytes, durationSec, textSha256, voices, listen } }
// Ear: scripts/rr481/transcripts.json (offline faster-whisper small); for a clip it did not pass, scripts/rr481/transcripts2.json
// (a second, larger offline model) if present. The audio route serves a clip ONLY when a manifest says listen.ok.
//   npx tsx scripts/rr481/listen-check.mts [--first-ear-failures]
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";
import { spokenText } from "../../src/lib/rr425/audio";
import { judgeClip, LISTEN_MAX_GAP, LISTEN_MIN_RECALL } from "../../src/lib/rr425/listen-check";
import { AUDIO_DIR, allNeeds, ROOT, WORK } from "./write-jobs.mjs";

const sha = (b: Buffer | string) => createHash("sha256").update(b).digest("hex");
const read = (f: string) => (existsSync(f) ? (JSON.parse(readFileSync(f, "utf8")) as { model: string; clips: Record<string, string> }) : { model: "", clips: {} as Record<string, string> });
const ear1 = read(join(ROOT, "scripts", "rr481", "transcripts.json"));
const ear2 = read(join(ROOT, "scripts", "rr481", "transcripts2.json"));
// a third ear (offline faster-whisper medium) for a clip neither of the first two passed; the same pass rule
const ear3 = read(join(ROOT, "scripts", "rr481", "transcripts3.json"));
const ear4 = read(join(ROOT, "scripts", "rr481", "transcripts4.json")); // large-v3, last ear

const rendered = existsSync(join(WORK, "rendered.json")) ? (JSON.parse(readFileSync(join(WORK, "rendered.json"), "utf8")) as Record<string, { durationSec: number }>) : {};
const seen = new Set<string>();
const jobs = allNeeds().filter((n) => (seen.has(n.id) ? false : (seen.add(n.id), true)));

if (process.argv.includes("--first-ear-failures")) {
  console.log(jobs.filter((j) => { const h = ear1.clips[j.id]; return h === undefined || !judgeClip(spokenText(j.clip.lines), h).ok; }).map((j) => j.id).join(" "));
  process.exit(0);
}

type Res = { key: string; ok: boolean; recall: number; longestGap: number; ear: string; reason?: string };
const clips: Record<string, Res> = {};
const manifest: Record<string, unknown> = {};
for (const j of jobs) {
  const file = join(AUDIO_DIR, `${j.id}.mp3`);
  const text = spokenText(j.clip.lines);
  let r: Res;
  if (!existsSync(file)) r = { key: j.key, ok: false, recall: 0, longestGap: 0, ear: "-", reason: "no file" };
  else {
    const a = ear1.clips[j.id] !== undefined ? judgeClip(text, ear1.clips[j.id]) : null;
    const b = ear2.clips[j.id] !== undefined ? judgeClip(text, ear2.clips[j.id]) : null;
    const c = ear3.clips[j.id] !== undefined ? judgeClip(text, ear3.clips[j.id]) : null;
    const d = ear4.clips[j.id] !== undefined ? judgeClip(text, ear4.clips[j.id]) : null;
    if (a?.ok) r = { key: j.key, ...a, ear: "first" };
    else if (b?.ok) r = { key: j.key, ...b, ear: "second" };
    else if (c?.ok) r = { key: j.key, ...c, ear: "third" };
    else if (d?.ok) r = { key: j.key, ...d, ear: "fourth" };
    else if (a || b) r = { key: j.key, ...(b ?? a)!, ok: false, ear: b ? "first+second" : "first" };
    else r = { key: j.key, ok: false, recall: 0, longestGap: 0, ear: "-", reason: "not transcribed" };
  }
  clips[j.id] = r;
  if (!existsSync(file)) continue;
  const buf = readFileSync(file);
  manifest[j.id] = {
    file: relative(join(ROOT, "public"), file).split("\\").join("/"),
    sha256: sha(buf),
    bytes: statSync(file).size,
    durationSec: Math.max(1, Math.round(rendered[j.id]?.durationSec ?? 0)),
    textSha256: sha(text),
    voices: [...new Set(j.clip.lines.map((l) => l.voice))],
    listen: { ok: r.ok, recall: r.recall },
  };
}
const sorted = <T,>(o: Record<string, T>) => Object.fromEntries(Object.keys(o).sort().map((k) => [k, o[k]]));
const failed = Object.entries(clips).filter(([, v]) => !v.ok);
writeFileSync(join(ROOT, "scripts", "rr481", "listen-check.json"), JSON.stringify({ ears: [ear1.model, ear2.model, ear3.model, ear4.model].filter(Boolean), minRecall: LISTEN_MIN_RECALL, maxGap: LISTEN_MAX_GAP, passed: jobs.length - failed.length, failed: failed.length, clips: sorted(clips) }, null, 1) + "\n");
mkdirSync(join(ROOT, "src", "content", "rr481-audio"), { recursive: true });
writeFileSync(join(ROOT, "src", "content", "rr481-audio", "manifest.json"), JSON.stringify(sorted(manifest), null, 1) + "\n");
console.log(`listen check (min recall ${LISTEN_MIN_RECALL}, max gap ${LISTEN_MAX_GAP} words): ${jobs.length - failed.length}/${jobs.length} pass`);
for (const [k, v] of failed) console.log(`  FAIL ${k} ${v.key}: recall ${v.recall}, gap ${v.longestGap}${v.reason ? ` (${v.reason})` : ""}`);
