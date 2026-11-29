/**
 * RR-425 G2 · the shape gate. Every shipped test is a complete paper in its official shape (items per tarea, from EXAMS), every part
 * in order, and every item has exactly one valid key and a "why". MC items have 3 options (a–c), the CCSE's Tarea 2 is Verdadero /
 * Falso (2). A matching answer is a letter of its own part's list. A "choose N of the statements in the order they appear" part
 * (DELE C1 listening Tarea 1, DELE C2 Tarea 4) gives each position a DIFFERENT statement. A listening part says how often it is
 * played. Pure: returns the problems (empty = PASS).
 */
import { allTests, buildTest, EXAMS, type TestPayload } from "./content";

/** a part where each item is one position of N different statements, in the order they are heard */
export const inOrderPart = (anweisung: string | undefined) => /en el orden en que aparecen/i.test(anweisung ?? "");

export function problemsOf(p: TestPayload): string[] {
  const out: string[] = [];
  const exam = EXAMS.find((e) => e.key === p.exam);
  const where = `${p.exam} T${p.test} ${p.module}`;
  if (!exam) return [`${where}: unknown exam`];
  const want = exam.shape[p.module] ?? [];
  const got = p.teile.map((t) => t.items.length);
  if (got.join("/") !== want.join("/")) out.push(`${where}: shape ${got.join("/")} differs from the official ${want.join("/")}`);
  p.teile.forEach((t, i) => {
    if (t.n !== i + 1) out.push(`${where}: part ${t.n} is out of order (position ${i + 1})`);
    const heads = /^Tarea (\d+)/.exec(t.head);
    if (!heads || Number(heads[1]) !== t.n) out.push(`${where}: part ${t.n} is headed "${t.head}" (expected "Tarea ${t.n} …")`);
    if (t.audio && t.plays < 1) out.push(`${where} part ${t.n}: a listening part that does not say how often it is played`);
    const ids = new Set<string>();
    for (const it of t.items) {
      const w = `${where} part ${t.n} ${it.id}`;
      if (ids.has(it.id)) out.push(`${w}: duplicate item id`);
      ids.add(it.id);
      if (!it.stem.trim()) out.push(`${w}: empty stem`);
      if (typeof it.why !== "string" || !it.why.trim()) out.push(`${w}: no why`);
      if (typeof it.answer !== "string" || !it.answer.trim()) { out.push(`${w}: no key`); continue; }
      if (it.text < -1 || it.text >= Math.max(1, t.texts.length)) out.push(`${w}: points at text ${it.text}, the part has ${t.texts.length}`);
      if (it.kind === "MC") {
        const opts = it.options ?? [];
        const oids = opts.map((o) => o.id);
        const need = p.exam === "ccse" && t.n === 2 ? 2 : 3;
        if (opts.length !== need) out.push(`${w}: ${opts.length} options (this part needs ${need})`);
        if (oids.join("") !== "abc".slice(0, oids.length)) out.push(`${w}: option ids ${oids.join(",")} are not a, b, c`);
        if (opts.some((o) => !o.text.trim())) out.push(`${w}: an empty option`);
        if (!oids.includes(it.answer)) out.push(`${w}: MC key "${it.answer}" is not exactly one of the options ${oids.join(",")}`);
      } else {
        if (!t.letters.length) out.push(`${w}: matching item, but the part has no letter list`);
        else if (!t.letters.includes(it.answer)) out.push(`${w}: matching key "${it.answer}" is not in the part's letters ${t.letters[0]}–${t.letters[t.letters.length - 1]}`);
        if (t.ads.some((a) => !a.text.trim())) out.push(`${w}: a lettered option with no text`);
      }
    }
    if (inOrderPart(t.anweisung)) {
      const keys = t.items.map((x) => x.answer);
      if (new Set(keys).size !== keys.length) out.push(`${where} part ${t.n}: an "in the order they appear" part repeats a statement (${keys.join(",")})`);
    }
    if (t.audio) for (const [xi, x] of t.texts.entries()) if (!x.body.trim()) out.push(`${where} part ${t.n} text ${xi}: empty script`);
    if (t.audio && !t.texts.length) out.push(`${where} part ${t.n}: a listening part with no recording`);
  });
  return out;
}

export function allProblems(): { checked: number; items: number; problems: string[] } {
  const problems: string[] = [];
  let checked = 0, items = 0;
  for (const r of allTests()) {
    const p = buildTest(r.exam, r.module, r.test);
    checked++;
    items += p.teile.reduce((n, t) => n + t.items.length, 0);
    problems.push(...problemsOf(p));
  }
  return { checked, items, problems };
}
