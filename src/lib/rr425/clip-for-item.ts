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
// RR-481: its own clips (mock recordings, CCSE read-aloud) have their own manifest, written by scripts/rr481/listen-check.mts
import manifest481 from "@/content/rr481-audio/manifest.json";
import { ccseClip, ccseShownOptions, mockClip, type SpeakerLine } from "@/lib/rr481/audio";

import { MOCK_TASK_FORMAT as MOCK_TASK_FORMAT_ID } from "@/lib/rr481/topics";

export type ManifestEntry = { file: string; sha256: string; bytes: number; durationSec: number; textSha256: string; voices: string[]; listen: { ok: boolean; recall: number } };
export const MANIFEST = { ...(manifest as unknown as Record<string, ManifestEntry>), ...(manifest481 as unknown as Record<string, ManifestEntry>) };

type ItemLike = { level: string; title: string; payload: unknown };

/** the clip an item plays (for a whole test: tarea `teil`, recording `text`), or null when it has no such script */
export function clipFor(item: ItemLike, teil?: number, text?: number): Clip | null {
  const p = item.payload;
  if (isEsTest(p)) {
    if (!teil || text === undefined || !Number.isInteger(teil) || !Number.isInteger(text)) return null;
    const t = p.teile[teil - 1];
    const x = t?.texts[text];
    if (!t || !t.audio || !x) return null;
    // RR-481: a recording of the 2026-12 mocks carries its own lines, each with the pack's voice for that speaker
    if (x.lines && x.lines.length) return mockClip(x.lines);
    return clipForScript(x.body, testTextContext(t, x), testClipKey(p.exam, p.test, teil, text));
  }
  // RR-481: the recording of a mock writing tarea (DELE B2 Tarea 1)
  const mt = p as { format?: unknown; audio?: { lines?: SpeakerLine[] } };
  if (mt?.format === MOCK_TASK_FORMAT_ID) return mt.audio?.lines?.length ? mockClip(mt.audio.lines) : null;
  const q = p as { audioScript?: unknown; speakers?: { role: string; voice: string }[] };
  if (typeof q?.audioScript !== "string" || !q.audioScript.trim()) return null;
  return clipForLive(q.audioScript, q.speakers ?? [], liveKey(item.level, item.title));
}

/**
 * RR-481 gap 6 · the read-aloud of a CCSE question: a bank row (its one question), or one item of a whole CCSE test (`teil`, item id).
 * Worked out from the question's own stem and the options the learner sees; null when the row is not a CCSE question.
 */
export function ccseClipFor(item: ItemLike & { examFamily?: string | null }, teil?: number, itemId?: string): Clip | null {
  if (item.examFamily !== "CCSE") return null;
  const p = item.payload;
  if (isEsTest(p)) {
    const it = teil && Number.isInteger(teil) ? p.teile[teil - 1]?.items.find((i) => i.id === itemId) : undefined;
    return it ? ccseClip(it.stem, it.options ?? []) : null;
  }
  const q = (p as { questions?: { stem?: unknown; options?: { id: string; text: string }[] }[] })?.questions?.[0];
  return q && typeof q.stem === "string" ? ccseClip(q.stem, ccseShownOptions(q)) : null;
}

/** a DELE B2 writing-pack recording (its script, as the pack gives it) */
export const packClip = (n: number, script: string): Clip => clipForScript(script, script, packClipKey("dele-b2", n));

/** the URL of a CHECKED clip, or null (no clip, or its listen check failed) */
export function servedUrl(clip: Clip | null, m: Record<string, ManifestEntry> = MANIFEST): string | null {
  if (!clip) return null;
  const e = m[clip.id];
  return e && e.listen.ok ? clipUrl(clip.id) : null;
}
