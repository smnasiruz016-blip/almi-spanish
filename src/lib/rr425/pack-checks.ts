/**
 * RR-425 G4 · the pack gate: a unit's TASK view holds no model heading, no model performance, no note and no recording script; every
 * block of every pack is in some unit (nothing lost); every pack has its 15 writing tasks and 5 speaking sets; every B2 Tarea 1 has
 * its recording, every C1/C2 Tarea 1 names a practice conference. Pure; returns the problems (empty = PASS).
 */
import { isSkript, packUnits, PACK_EXAMS, tokenize, type Block, type PackUnit } from "./packs";
import { CONTENT } from "./content";

/** a performance line: never in a task view. A note ("**Notas:**") is the model's comment when it stands on its own after the
 *  model; inside the task's quote it is the learner's INPUT (DELE C2 Tarea 2: "redactar el acta a partir de sus notas"). */
const MODEL_IN_TASK = /^\*\*(Candidat[oa]|Examinador[a]?|Entrevistador[a]?)\s*:\*\*/m;
const MODEL_NOTE = /^\*\*Notas\s*:\*\*/;

function leaks(bs: Block[], scripts: string[], inQuote = false): string[] {
  const out: string[] = [];
  for (const b of bs) {
    if (b.t === "h" && /^Modelo/i.test(b.text)) out.push(`model heading "${b.text}"`);
    if (b.t === "p" && MODEL_IN_TASK.test(b.text)) out.push(`model text "${b.text.slice(0, 50)}"`);
    if (b.t === "p" && !inQuote && MODEL_NOTE.test(b.text)) out.push(`the model's note "${b.text.slice(0, 50)}"`);
    if (isSkript(b)) out.push("a recording script (SKRIPT)");
    if (b.t === "p" && scripts.some((s) => s && b.text.includes(s))) out.push("a recording's line");
    if (b.t === "quote") out.push(...leaks(b.blocks, scripts, true));
  }
  return out;
}

export function packProblems(units: (name: string) => PackUnit[] = (n) => packUnits(n)): { units: number; problems: string[] } {
  const problems: string[] = [];
  let count = 0;
  for (const name of PACK_EXAMS()) {
    const md = CONTENT.exams.find((e) => e.name === name)!.pack_markdown!;
    const us = units(name);
    count += us.length;
    // the first 60 characters of every recording line: none may be in a task view
    const scripts = tokenize(md).filter(isSkript).flatMap((b) => (b.t === "p" ? b.text.split("\n").slice(1) : [])).map((l) => l.slice(0, 60));
    for (const u of us) {
      problems.push(...leaks(u.task, scripts).map((l) => `${u.id}: task shows ${l}`));
      if (u.model.length < 2) problems.push(`${u.id}: no model view`);
      if (u.kind === "write" && !u.model.some((b) => b.t === "h" && /^Modelo/i.test(b.text))) problems.push(`${u.id}: a writing task with no "Modelo"`);
      if (u.kind === "speak" && !u.task.some((b) => b.t === "p" && /^\*\*Tarea \d+ — /.test(b.text))) problems.push(`${u.id}: a speaking set with no tarea in its task view`);
      if (name === "DELE B2" && /^Tarea 1 /.test(u.title) && !u.recording) problems.push(`${u.id}: a B2 Tarea 1 without its recording`);
      if ((name === "DELE C1" || name === "DELE C2") && /^Tarea 1 /.test(u.title) && !u.conference) problems.push(`${u.id}: names no practice conference`);
    }
    const write = us.filter((u) => u.kind === "write").length, speak = us.filter((u) => u.kind === "speak").length;
    if (write !== 15 || speak !== 5) problems.push(`${name}: ${write} writing tasks and ${speak} speaking sets (expected 15 and 5)`);
    const ids = us.map((u) => u.id);
    for (const d of ids.filter((x, i) => ids.indexOf(x) !== i)) problems.push(`${name}: duplicate unit id ${d}`);
    const all = tokenize(md);
    const start = all.findIndex((b) => b.t === "h" && b.level === 1);
    const shown = new Set(us.flatMap((u) => [...u.model, ...u.task]).map((b) => JSON.stringify(b)));
    for (const b of all.slice(start)) {
      if (b.t === "hr" || b.t === "h") continue;
      if (!shown.has(JSON.stringify(b))) problems.push(`${name}: a pack block is in no unit: ${JSON.stringify(b).slice(0, 90)}`);
    }
  }
  return { units: count, problems };
}
