/**
 * RR-425 G5 · the listening material of the writing packs, as the pack itself gives it:
 *   - DELE B2, Tarea 1: every unit has its own recording, a "SKRIPT:" line followed by the script's "LABEL: text" lines;
 *   - DELE C1 Tarea 1 and DELE C2 Tarea 1: the unit names the conference of a practice test ("DELE C1 · Prueba de práctica 2 ·
 *     Comprensión auditiva, Tarea 1"; "DELE C2 · Prueba de práctica 3 · Tarea 4"), which is played from that test's own clip.
 * Pure: reads the content file only.
 */
import { CONTENT } from "./content";
import { packScriptLines } from "./audio";

/** every "SKRIPT:" block of an exam's pack, in order: the line index where it starts and its script (the lines as written) */
export function packScripts(examName: string): { at: number; script: string }[] {
  const md = (CONTENT.exams.find((e) => e.name === examName)?.pack_markdown ?? "").replace(/\r\n/g, "\n");
  const lines = md.split("\n");
  const out: { at: number; script: string }[] = [];
  lines.forEach((l, i) => {
    if (l.trim() === "SKRIPT:") out.push({ at: i, script: packScriptLines(md, i).join("\n") });
  });
  return out;
}

/** the practice test whose conference a C1/C2 Tarea 1 unit names: { test, tarea }, or null */
export function referencedConference(examName: string, text: string): { test: number; tarea: number } | null {
  const m = new RegExp(`${examName.replace(/ /g, "\\s")}\\s·\\sPrueba de práctica (\\d)(?:\\s·\\sComprensión auditiva,)?\\s·?\\s?Tarea (\\d)`).exec(text);
  return m ? { test: Number(m[1]), tarea: Number(m[2]) } : null;
}
