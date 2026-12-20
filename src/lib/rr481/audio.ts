/**
 * RR-481 · the pre-rendered clips of the 2026-12 pack and of the CCSE read-aloud. Pure: no network, no file access.
 *
 * - A mock recording: the pack's own speaker lines, each spoken by the free Edge voice the pack tags for that speaker (es-ES or
 *   es-MX). The text of a line is exactly the pack's line; nothing is reworded. The clip id is the sha256 of (voice, text) pairs, the
 *   RR-425 rule, so changed text can never play an old clip.
 * - A CCSE read-aloud (gap 6): ONE European-Spanish voice reads the question, then each option with its letter ("A. …"). It is
 *   worked out from the item's own stem and options, so every CCSE item (live bank, live whole tests, new pack items) has its clip
 *   without any change to a live row.
 */
import { clipIdOf, type Clip, type Line } from "../rr425/audio";

export const CCSE_VOICE = "es-ES-ElviraNeural" as const;
/** the free Edge voices this pack may use (the pack tags each speaker es-ES or es-MX) */
export const PACK_VOICES = ["es-ES-ElviraNeural", "es-ES-XimenaNeural", "es-ES-AlvaroNeural", "es-MX-DaliaNeural", "es-MX-JorgeNeural"] as const;

export type SpeakerLine = { speaker: string; voice: string; text: string };

export function mockClip(lines: SpeakerLine[]): Clip {
  const ls: Line[] = lines.map((l) => ({ voice: l.voice, text: l.text.trim() }));
  if (!ls.length || ls.some((l) => !l.text || !l.voice)) throw new Error("a mock recording with an empty line or no voice");
  const speakers = [...new Map(lines.map((l) => [l.speaker, l.voice])).entries()].map(([label, voice]) => ({ label, gender: (/Alvaro|Jorge/.test(voice) ? "M" : "F") as "M" | "F", genderBy: "live-voice" as const, voice }));
  return { id: clipIdOf(ls), lines: ls, speakers };
}

const LETTER = ["A", "B", "C", "D", "E", "F"];
/** the read-aloud of one CCSE question: the stem, then "A. option", "B. option" … in the order shown */
export function ccseClip(stem: string, options: { text: string }[]): Clip {
  const ls: Line[] = [{ voice: CCSE_VOICE, text: stem.trim() }, ...options.map((o, i) => ({ voice: CCSE_VOICE, text: `${LETTER[i]}. ${o.text.trim()}` }))];
  if (ls.some((l) => !l.text)) throw new Error("a CCSE read-aloud with an empty line");
  return { id: clipIdOf(ls), lines: ls, speakers: [{ label: "VOZ", gender: "F", genderBy: "rule", voice: CCSE_VOICE }] };
}

/** the options a CCSE bank row shows (a true/false row without options shows Verdadero / Falso, as the mock page does) */
export function ccseShownOptions(q: { options?: { id: string; text: string }[] }): { id: string; text: string }[] {
  return q.options && q.options.length ? q.options : [{ id: "true", text: "Verdadero" }, { id: "false", text: "Falso" }];
}
