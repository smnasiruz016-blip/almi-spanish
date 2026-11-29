/**
 * RR-425 G5 · which pre-rendered clip an item (or one recording of a whole test, or a writing-pack recording) plays. The clip is worked
 * out from the item's OWN script exactly as it was rendered, so a script that changed after rendering finds no clip and is never
 * served an old one. A clip is served only when the manifest holds it AND its listen check passed; otherwise the learner sees "Audio
 * unavailable". Nothing here calls any service.
 */
import { clipForLive, clipForScript, clipUrl, liveKey, packClipKey, testClipKey, type Clip } from "./audio";
import { isEsTest } from "./format";
import { testTextContext } from "./context";
import manifest from "@/content/rr425-audio/manifest.json";

export type ManifestEntry = { file: string; sha256: string; bytes: number; durationSec: number; textSha256: string; voices: string[]; listen: { ok: boolean; recall: number } };
export const MANIFEST = manifest as unknown as Record<string, ManifestEntry>;

type ItemLike = { level: string; title: string; payload: unknown };

/** the clip an item plays (for a whole test: tarea `teil`, recording `text`), or null when it has no such script */
export function clipFor(item: ItemLike, teil?: number, text?: number): Clip | null {
  const p = item.payload;
  if (isEsTest(p)) {
    if (!teil || text === undefined || !Number.isInteger(teil) || !Number.isInteger(text)) return null;
    const t = p.teile[teil - 1];
    const x = t?.texts[text];
    if (!t || !t.audio || !x) return null;
    return clipForScript(x.body, testTextContext(t, x), testClipKey(p.exam, p.test, teil, text));
  }
  const q = p as { audioScript?: unknown; speakers?: { role: string; voice: string }[] };
  if (typeof q?.audioScript !== "string" || !q.audioScript.trim()) return null;
  return clipForLive(q.audioScript, q.speakers ?? [], liveKey(item.level, item.title));
}

/** a DELE B2 writing-pack recording (its script, as the pack gives it) */
export const packClip = (n: number, script: string): Clip => clipForScript(script, script, packClipKey("dele-b2", n));

/** the URL of a CHECKED clip, or null (no clip, or its listen check failed) */
export function servedUrl(clip: Clip | null, m: Record<string, ManifestEntry> = MANIFEST): string | null {
  if (!clip) return null;
  const e = m[clip.id];
  return e && e.listen.ok ? clipUrl(clip.id) : null;
}
