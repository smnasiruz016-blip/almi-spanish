// THE WORD CHECK. Every Spanish text of a lesson may use only what the learner has met by then:
//   1. a word taught in this lesson or an earlier one, a form of it that the pack gives, or a regular verb form, but only after the
//      grammar point that teaches it (REGULAR below),
//   2. a form that a grammar point of this lesson or an earlier one shows (tengo, voy, me gusta …),
//   3. a declared name, a declared extra word (from its lesson on), or a word the pack allows inside a fixed phrase of that lesson.
// So a new lesson cannot use a word before it is taught. Used by the importer and, for the served bundle, by the gate.
// Placement questions are not checked: they must hold words above the learner's level.
import type { Lesson, TeachBundle } from "../../src/teach/engine/types";

export type DeclaredFile = { declaredNames?: { word: string; type: string }[]; declaredWords?: { lesson: string; word: string; reason: string }[]; chunkWords?: { lesson: string; word: string; reason: string }[] };

/** Problems in the declared lists themselves. */
export function checkDeclared(d: DeclaredFile, lessons: Pick<Lesson, "id">[]): string[] {
  const errs: string[] = [], ids = new Set(lessons.map((l) => l.id));
  for (const x of d.declaredNames ?? []) if (!x.word?.trim() || !x.type?.trim()) errs.push(`declaredNames: "${x.word}" needs word and type`);
  for (const [k, list] of Object.entries({ declaredWords: d.declaredWords ?? [], chunkWords: d.chunkWords ?? [] })) for (const x of list) if (!x.word?.trim() || !x.reason?.trim() || !ids.has(x.lesson)) errs.push(`${k}: "${x.word}" needs its lesson and a reason`);
  return errs;
}
/** Kept in the bundle: "word" = everywhere, "lesson:word" = from that lesson on, "lesson=word" = only in that lesson. */
export const declaredWords = (d: DeclaredFile) => [...new Set([...(d.declaredNames ?? []).map((x) => x.word), ...(d.declaredWords ?? []).map((x) => `${x.lesson}:${x.word}`), ...(d.chunkWords ?? []).map((x) => `${x.lesson}=${x.word}`)])].sort();

/** The forms the pack gives for a word (soy, eres, es; español, españoles …) are met with the word, from its lesson on. */
export const givenForms = (lessons: { id: string; words: { forms?: { text: string }[] }[] }[]) => lessons.flatMap((l) => l.words.flatMap((x) => (x.forms ?? []).map((f) => `${l.id}:${f.text}`)));

/** Regular verb forms, each allowed from the lesson that teaches the pattern. Irregular forms must stand in the pack. */
const REGULAR: [string, RegExp, string[]][] = [
  ["g2-ar-no", /(o|as|a|amos|áis|an)$/, ["ar"]], ["g3-er-ir", /(o|es|e|emos|éis|imos|ís|en)$/, ["er", "ir"]],
  ["g13-estar-gerundio", /ando$/, ["ar"]], ["g13-estar-gerundio", /iendo$/, ["er", "ir"]], ["g14-perfecto", /ado$/, ["ar"]], ["g14-perfecto", /ido$/, ["er", "ir"]],
];
/** The verbs (hablar, lavarse) this word can be a regular form of, with what has been taught so far. */
export const verbs = (t: string, taught: Set<string>) => REGULAR.flatMap(([g, end, inf]) => (taught.has(g) && end.test(t) ? inf.flatMap((i) => [t.replace(end, i), `${t.replace(end, i)}se`]) : []));

/** A name spelled aloud (R-A-Z-A) is letters, not words. */
export const tokens = (s: string) => s.normalize("NFC").replace(/(?<!\p{L})\p{Lu}(?:-\p{Lu})+(?!\p{L})/gu, " ").toLowerCase().match(/[a-záéíóúüñ]+/g) ?? [];

export function checkWords(b: Pick<TeachBundle, "lessons">, declared: string[]): string[] {
  const errs: string[] = [], known = new Set<string>(), shown = new Set<string>(), points = new Set<string>(), always = new Set(declared.filter((x) => !/^a\d-\d\d-/.test(x)).flatMap(tokens));
  for (const l of [...b.lessons].sort((x, y) => (x.level < y.level ? -1 : x.level > y.level ? 1 : x.order - y.order))) {
    l.words.forEach((w) => tokens(w.text).forEach((t) => known.add(t)));
    l.grammar.forEach((g) => points.add(g.id));
    l.grammar.forEach((g) => [g.title.en, g.explain.en, ...g.examples.map((e) => e.text)].flatMap(tokens).forEach((t) => shown.add(t)));
    declared.filter((x) => x.startsWith(`${l.id}:`)).forEach((x) => tokens(x.slice(l.id.length + 1)).forEach((t) => known.add(t)));
    const here = new Set(declared.filter((x) => x.startsWith(`${l.id}=`)).flatMap((x) => tokens(x.slice(l.id.length + 1))));
    if (l.order === 0) b.lessons.filter((x) => x.level === l.level && x.order === 1).forEach((x) => x.words.forEach((w) => tokens(w.text).forEach((t) => here.add(t)))); // letters are practised on words of Unit 1 too
    const fine = (t: string) => (l.order === 0 && t.length === 1) || always.has(t) || here.has(t) || shown.has(t) || known.has(t) || verbs(t, points).some((v) => known.has(v));
    const one = (text: string | undefined, w: string) => { for (const t of tokens(text ?? "")) if (!fine(t)) errs.push(`lesson ${l.id} ${w}: "${t}" in "${text}" is not taught by then, not a given form, not shown in the grammar and not declared`); };
    l.dialogues.forEach((d) => d.lines.forEach((t) => one(t.text, "dialogue"))); l.speaking.forEach((t) => one(t.text, "speaking")); one(l.talk.opening.text, "talk");
    // wrong options may hold wrong forms, so of the options only the right one is checked
    l.exercises.forEach((e) => { const w = `exercise ${e.id}`; [e.show, ...(e.hear ?? [])].forEach((t) => one(t?.text, w)); if (e.type === "CHOICE") { const o = e.options[e.correct]; if (o && "text" in o) one(o.text, w); } else if (e.type === "ORDER") (l.order === 0 && e.pieces.every((p) => p.text.length < 4) /* the letters or parts of ONE word */ ? [e.order.map((i) => e.pieces[i].text).join(e.pieces.every((p) => p.text.length === 1) ? " " : "")] : e.pieces.map((p) => p.text)).forEach((x) => one(x, w));else one(e.accepted[0], w); }); // the other accepted answers only forgive a learner who knows more
  }
  return errs;
}

/** Every taught word is the subject of at least one question somewhere in the course. */
export function checkTested(b: Pick<TeachBundle, "lessons">): string[] {
  const asked = new Set(b.lessons.flatMap((l) => l.exercises.flatMap((e) => e.tests)));
  return b.lessons.flatMap((l) => l.words.filter((x) => !asked.has(x.id)).map((x) => `lesson ${l.id}: no question tests "${x.text}" (${x.id})`));
}
/** Roman Urdu that slipped into an English field. Only words that are not English and not Spanish; what stands in quotation marks is a quote. */
// A sentence about Urdu may hold Urdu words: it is taken out before the check.
const URDU = /\b(aap|apna|apni|apne|hai|hain|hoon|mein|nahin|nahi|kya|kyun|kaise|kaisa|yeh|woh|lafz|alfaaz|jumla|sahi|ghalat|likhein|chunein|sunein|karein|tarteeb|aur|lekin|matlab|jaisi|jaisa|wala|wali|shukriya|sawal|jawab|muzakkar|muannas|zameer|sifat|unka|uska|liye|sath|pehle|baad)\b/i;
export function checkEnglish(o: unknown, path = ""): string[] {
  if (Array.isArray(o)) return o.flatMap((x, i) => checkEnglish(x, `${path}[${(x as { id?: string })?.id ?? i}]`));
  if (!o || typeof o !== "object") return [];
  return Object.entries(o).flatMap(([k, v]) => { if (k !== "en" || typeof v !== "string") return checkEnglish(v, `${path}.${k}`); const m = URDU.exec(v.replace(/[^.]*\bUrdu\b[^.]*(?:… hai)?[.]?/g, " ")); return m ? [`${path}: Roman Urdu "${m[0]}" in the English text "${v.slice(0, 80)}"`] : []; });
}
