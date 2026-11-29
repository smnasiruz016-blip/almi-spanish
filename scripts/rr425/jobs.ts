// RR-425 G5 · every Comprensión-auditiva clip the product needs: the recordings of the new tests (DELE A1–C1 listening, DELE C2
// Prueba 1 tareas 4–7), the 7 recordings of the DELE B2 writing pack (Tarea 1), and the live listening items of the seed files
// (paid on-demand OpenAI TTS until RR-425). Pure: builds the list; writes nothing.
import { join } from "node:path";
import { allTests, buildTest } from "../../src/lib/rr425/content";
import { testTextContext } from "../../src/lib/rr425/context";
import { packScripts } from "../../src/lib/rr425/pack-audio";
import { clipForLive, clipForScript, liveKey, packClipKey, testClipKey, type Clip } from "../../src/lib/rr425/audio";
import { liveListening } from "./live-bank";

export const ROOT = process.cwd();
export const AUDIO_DIR = join(ROOT, "public", "audio", "spanish");
export const WORK = join(ROOT, "scripts", "rr425", "_work");

export type Job = { key: string; source: "test" | "pack" | "live"; clip: Clip; file: string };

export function audioJobs(): Job[] {
  const jobs: Job[] = [];
  for (const r of allTests()) {
    const p = buildTest(r.exam, r.module, r.test);
    for (const t of p.teile) {
      if (!t.audio) continue;
      t.texts.forEach((x, xi) => {
        const key = testClipKey(r.exam.key, r.test.n, t.n, xi);
        const clip = clipForScript(x.body, testTextContext(t, x), key);
        jobs.push({ key, source: "test", clip, file: join(AUDIO_DIR, `${clip.id}.mp3`) });
      });
    }
  }
  packScripts("DELE B2").forEach((s, i) => {
    const key = packClipKey("dele-b2", i + 1);
    const clip = clipForScript(s.script, s.script, key);
    jobs.push({ key, source: "pack", clip, file: join(AUDIO_DIR, `${clip.id}.mp3`) });
  });
  for (const it of liveListening()) {
    const p = it.payload as { audioScript: string; speakers?: { role: string; voice: string }[] };
    const key = liveKey(String(it.level), it.title);
    const clip = clipForLive(p.audioScript, p.speakers ?? [], key);
    jobs.push({ key, source: "live", clip, file: join(AUDIO_DIR, `${clip.id}.mp3`) });
  }
  return jobs;
}
