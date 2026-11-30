/**
 * RR-425 G4 · the six Expresión e interacción packs (DELE A1–C2: 15 writing tasks with model answers + 5 speaking sets per level),
 * read from the content file's pack_markdown. The owner's rule: CC never rewrites content. This module only cuts each pack into
 * units (one per "## " heading under a "# Parte" heading) and decides, per unit, which blocks are the TASK (shown before the learner
 * submits or reveals) and which are the MODEL (the whole unit, shown only after). Every block is the pack's own text.
 *
 *   - Writing ("## Tarea N · …"): the task is every block before "### Modelo", except a recording's script ("SKRIPT:" — DELE B2
 *     Tarea 1), which is PLAYED as audio before submit and shown as text only after.
 *   - Speaking ("## Serie N"): the task is each tarea's own heading paragraph ("**Tarea 2 — Foto: …**", with its proposals, results
 *     or headlines); every performance (Candidata / Examinador) and every note is on the model side.
 *
 * The markdown tokenizer is the one RR-420 proved on almi-goethe and RR-423 used on almi-french (copied, unchanged). Pure.
 */
import { CONTENT } from "./content";
import { referencedConference } from "./pack-audio";

export type Block =
  | { t: "h"; level: number; text: string }
  | { t: "p"; text: string }
  | { t: "quote"; blocks: Block[] }
  | { t: "list"; items: { depth: number; ordered: boolean; text: string }[] }
  | { t: "table"; head: string[]; rows: string[][] }
  | { t: "hr" };

const LIST = /^(\s*)([-*]|\d+\.)\s+(.*)$/;
const cells = (l: string) => l.trim().replace(/^\|/, "").replace(/\|$/, "").split("|").map((c) => c.trim());

export function tokenize(md: string): Block[] {
  const lines = md.replace(/\r\n/g, "\n").split("\n");
  const out: Block[] = [];
  let i = 0;
  while (i < lines.length) {
    const l = lines[i];
    if (!l.trim()) { i++; continue; }
    if (/^---\s*$/.test(l)) { out.push({ t: "hr" }); i++; continue; }
    const h = /^(#{1,6})\s+(.*)$/.exec(l);
    if (h) { out.push({ t: "h", level: h[1].length, text: h[2].trim() }); i++; continue; }
    if (/^\s*>/.test(l)) {
      const inner: string[] = [];
      while (i < lines.length && /^\s*>/.test(lines[i])) { inner.push(lines[i].replace(/^\s*>\s?/, "")); i++; }
      out.push({ t: "quote", blocks: tokenize(inner.join("\n")) });
      continue;
    }
    if (/^\s*\|/.test(l)) {
      const rows: string[][] = [];
      while (i < lines.length && /^\s*\|/.test(lines[i])) { rows.push(cells(lines[i])); i++; }
      const body = rows.slice(1).filter((r) => !r.every((c) => /^:?-{2,}:?$/.test(c)));
      out.push({ t: "table", head: rows[0], rows: body });
      continue;
    }
    if (LIST.test(l)) {
      const items: { depth: number; ordered: boolean; text: string }[] = [];
      while (i < lines.length && lines[i].trim()) {
        const m = LIST.exec(lines[i]);
        if (m) items.push({ depth: Math.floor(m[1].replace(/\t/g, "  ").length / 2), ordered: /\d/.test(m[2]), text: m[3] });
        else if (items.length && /^\s+\S/.test(lines[i])) items[items.length - 1].text += " " + lines[i].trim();
        else break;
        i++;
      }
      out.push({ t: "list", items });
      continue;
    }
    const para: string[] = [];
    while (i < lines.length && lines[i].trim() && !/^(#{1,6}\s|\s*>|\s*\||---\s*$)/.test(lines[i]) && !(para.length && LIST.test(lines[i]))) { para.push(lines[i].trim()); i++; }
    out.push({ t: "p", text: para.join("\n") });
  }
  return out;
}

export type PackKind = "write" | "speak";
export type PackUnit = {
  id: string; // stable, e.g. "dele-b2-ee-tarea-1-carta-3", "dele-a1-eo-serie-2"
  exam: string; // the content file's exam name ("DELE B2" …)
  part: "escrita" | "oral";
  kind: PackKind;
  section: string; // the pack's part heading ("Parte A — Expresión e interacción escritas (DELE A1)")
  title: string; // the unit's own heading
  task: Block[]; // shown before submit / reveal
  model: Block[]; // shown only after: the whole unit, every word as written
  /** DELE B2 Tarea 1: the index of this unit's "SKRIPT:" recording among the pack's recordings (1-based) */
  recording?: number;
  /** DELE C1 / C2 Tarea 1: the practice test's conference the unit names (played from that test's clip) */
  conference?: { test: number; tarea: number };
};

const PART_HEAD = /^Parte [A-D] /;
/** a recording's script, as the pack gives it: a paragraph that starts with the line "SKRIPT:" */
export const isSkript = (b: Block) => b.t === "p" && /^SKRIPT:\s*(\n|$)/.test(b.text);
/** a speaking set's tarea heading paragraph (the task the candidate gets) */
const TAREA_HEAD = /^\*\*Tarea \d+ — /;
const slug = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
export const examSlug = slug;

const textOf = (bs: Block[]): string => bs.map((b) => (b.t === "p" || b.t === "h" ? b.text : b.t === "quote" ? textOf(b.blocks) : b.t === "list" ? b.items.map((i) => i.text).join("\n") : "")).join("\n");

export function packUnits(examName: string, md: string = CONTENT.exams.find((e) => e.name === examName)?.pack_markdown ?? ""): PackUnit[] {
  const all = tokenize(md);
  const ex = slug(examName);
  const units: PackUnit[] = [];
  let section = "", part: "escrita" | "oral" = "escrita", rec = 0;
  let intro: Block[] = [];
  let cur: { head: string; blocks: Block[] } | null = null;
  const flush = () => {
    if (!cur || !section) return;
    const { head, blocks } = cur;
    const body = blocks.filter((b) => b.t !== "hr");
    const model: Block[] = [{ t: "h", level: 2, text: head }, ...body];
    const id = `${ex}-${part === "escrita" ? "ee" : "eo"}-${slug(head)}`;
    if (part === "escrita") {
      const cut = body.findIndex((b) => b.t === "h" && /^Modelo/i.test(b.text));
      const before = cut < 0 ? body : body.slice(0, cut);
      const u: PackUnit = { id, exam: examName, part, kind: "write", section, title: head, task: [...intro, ...before.filter((b) => !isSkript(b))], model };
      if (before.some(isSkript)) u.recording = ++rec;
      const conf = referencedConference(examName, textOf(before));
      if (conf) u.conference = conf;
      units.push(u);
    } else {
      const task: Block[] = [...intro, ...body.filter((b) => b.t === "p" && TAREA_HEAD.test(b.text))];
      units.push({ id, exam: examName, part, kind: "speak", section, title: head, task, model });
    }
  };
  for (const b of all) {
    if (b.t === "h" && b.level === 1) {
      flush();
      cur = null;
      if (PART_HEAD.test(b.text)) { section = b.text; part = /orales/i.test(b.text) ? "oral" : "escrita"; intro = []; }
      continue;
    }
    if (b.t === "h" && b.level === 2) { flush(); cur = { head: b.text, blocks: [] }; continue; }
    if (cur) cur.blocks.push(b);
    else if (section && b.t !== "hr") intro.push(b); // the part's introduction (official shape, word-count rule): shown with every task
  }
  flush();
  return units;
}

/** the exams that have a pack (DELE A1–C2; the CCSE has none) */
export const PACK_EXAMS = () => CONTENT.exams.filter((e) => !!e.pack_markdown).map((e) => e.name);
export function allPackUnits(): PackUnit[] {
  return PACK_EXAMS().flatMap((n) => packUnits(n));
}

/** the pack's preamble (the trademark line, originality): the blocks before the first heading */
export function packIntro(examName: string): Block[] {
  const all = tokenize(CONTENT.exams.find((e) => e.name === examName)?.pack_markdown ?? "");
  const at = all.findIndex((b) => b.t === "h" && b.level === 1);
  return (at < 0 ? all : all.slice(0, at)).filter((b) => b.t !== "hr");
}
