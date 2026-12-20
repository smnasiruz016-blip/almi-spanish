import { loadPack } from "../../src/lib/rr481/pack";
import { mockRows, ccseRow, mockRecordings } from "../../src/lib/rr481/build";
const p = loadPack();
const rows = mockRows(p);
for (const r of rows) {
  const pl: any = r.payload;
  const items = pl.teile ? pl.teile.reduce((n: number, t: any) => n + t.items.length, 0) : "-";
  console.log(r.id, r.skill, r.timeLimitSeconds, "items", items, pl.teile ? pl.teile.map((t: any) => `${t.n}:${t.items.length}/${t.texts.length}t/${t.letters.length}L/${t.items.filter((i: any) => i.text >= 0).length}linked`).join(" ") : `opts ${(pl.options || []).length} models ${(pl.models || []).length} img ${pl.image || ""} ${(pl.options || []).map((o: any) => o.image || o.chart || "").join(",")}`);
}
console.log("ccse", p.ccse.items.map((c) => ccseRow(c)).length, "recordings", mockRecordings(p).length);
console.log(JSON.stringify(rows.find((r) => r.id === "rr481-dele-b2-m1-eio-t1")!.payload).slice(0, 1500));
