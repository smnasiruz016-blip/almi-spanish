// RR-481b · puts the corrected CCSE text into the seed sources, so a reseed cannot bring the old text back:
//   scripts/seed/raw3/*.json (the drafters' files), scripts/seed/batch3.ts (built from them) and scripts/seed/ccse.ts (the 3 first rows).
// The whole-test rows (rr425-ccse-*) are not in a seed: src/lib/rr425/content.ts lays the corrections over the pinned factory file.
// Each item is found by its OLD stem (taken from the read-only export of the live rows, which must occur exactly once per file set),
// and only the values of that item change (stem, options' text, key, and title / passage / timeSensitive when the correction gives
// them): the files keep their own layout.
//   npx tsx scripts/rr481b/fix-seeds.mts <live-export.json>
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { CCSE_CORRECTIONS } from "../../src/lib/rr481b/corrections";

type Q = { id: string; stem: string; answer: string; options: { id: string; text: string }[] };
const live = (JSON.parse(readFileSync(process.argv[2], "utf8")) as { rows: Record<string, { title: string; topicTag: string; payload: { questions?: Q[]; passages?: { body: string }[]; timeSensitive?: boolean } }> }).rows;
const S = (s: string) => JSON.stringify(s);
const files = [...readdirSync(join("scripts", "seed", "raw3")).map((f) => join("scripts", "seed", "raw3", f)), join("scripts", "seed", "batch3.ts"), join("scripts", "seed", "ccse.ts")];
const text: Record<string, string> = Object.fromEntries(files.map((f) => [f, readFileSync(f, "utf8")]));
const groups = [files.filter((f) => f.includes("raw3")), [join("scripts", "seed", "batch3.ts")], [join("scripts", "seed", "ccse.ts")]];

/** replace the first `key: "old"` (key quoted or not) at or after `from` and before `to`; returns the new text and where it ended */
function swap(s: string, key: string, oldV: string, newV: string, from: number, to: number): [string, number] {
  for (const k of [`"${key}": `, `"${key}":`, `${key}: `]) {
    const pat = k + oldV;
    const i = s.indexOf(pat, from);
    if (i >= 0 && i < to) return [s.slice(0, i) + k + newV + s.slice(i + pat.length), i + k.length + newV.length];
  }
  throw new Error(`not found: ${key} ${oldV.slice(0, 60)}`);
}

let changed = 0;
for (const c of CCSE_CORRECTIONS) {
  const [rowId, qid] = c.where.split("#");
  if (rowId.startsWith("rr425-")) continue;
  const row = live[rowId];
  const q = row.payload.questions!.find((x) => x.id === qid)!;
  let found = 0;
  for (const g of groups) {
    // the item: from the last "level" before the stem to the next "level" after it. The same stem can sit in ANOTHER row's item (the
    // seeds repeat a few questions), so an occurrence counts only if its item carries this row's topicTag.
    const lv = (s: string, i: number, dir: 1 | -1) => (dir < 0 ? Math.max(s.lastIndexOf(`"level"`, i), s.lastIndexOf(`level:`, i), 0) : Math.min(...[s.indexOf(`"level"`, i + 1), s.indexOf(`level:`, i + 1)].map((x) => (x < 0 ? s.length : x))));
    const hits: { f: string; at: number }[] = [];
    for (const f of g) {
      let i = -1;
      while ((i = text[f].indexOf(`: ${S(q.stem)}`, i + 1)) >= 0) {
        const w = text[f].slice(lv(text[f], i, -1), lv(text[f], i, 1));
        if (w.includes(`"topicTag": ${S(row.topicTag)}`) || w.includes(`topicTag: ${S(row.topicTag)}`)) hits.push({ f, at: i });
      }
    }
    if (!hits.length) continue;
    if (hits.length > 1) throw new Error(`${c.where}: the old stem is in ${hits.length} items with topicTag ${row.topicTag}`);
    const f = hits[0].f;
    let s = text[f];
    const at = hits[0].at;
    const start = lv(s, at, -1);
    let end = lv(s, at, 1);
    const len0 = s.length;
    let pos: number;
    [s, pos] = swap(s, "stem", S(q.stem), S(c.stem), start, end); end += s.length - len0;
    for (let k = 0; k < q.options.length; k++) { const l = s.length; [s, pos] = swap(s, "text", S(q.options[k].text), S(c.options[k].text), pos, end); end += s.length - l; }
    { const l = s.length; [s, pos] = swap(s, "answer", S(q.answer), S(c.answer), pos, end); end += s.length - l; }
    if (c.title !== undefined) {
      // the seed's own title (a seeded duplicate may carry a " (2)" the seed does not have)
      const m = /"?title"?: ("(?:[^"\\]|\\.)*")/.exec(s.slice(start, end));
      if (!m) throw new Error(`${c.where}: no title in the item`);
      const l = s.length; [s] = swap(s, "title", m[1], S(c.title), start, end); end += s.length - l;
    }
    if (c.passage !== undefined) { const l = s.length; [s] = swap(s, "body", S(row.payload.passages![0].body), S(c.passage), start, end); end += s.length - l; }
    if (c.timeSensitive !== undefined && row.payload.timeSensitive !== c.timeSensitive) { [s] = swap(s, "timeSensitive", String(row.payload.timeSensitive), String(c.timeSensitive), start, end); }
    text[f] = s;
    found++;
  }
  if (!found) throw new Error(`${c.where}: the old stem is in no seed file`);
  console.log(`${c.where}: fixed in ${found} file set(s)`);
  changed++;
}
for (const f of files) if (text[f] !== readFileSync(f, "utf8")) { writeFileSync(f, text[f]); console.log(`wrote ${f}`); }
console.log(`${changed} bank questions corrected in the seeds`);
