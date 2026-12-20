// RR-481 · every row the owner's write would create, from the md5-pinned pack (src/content/rr481) plus the CCSE corrections of the
// 2027-manual check (src/content/rr481/ccse-2027-fixes.json, original wording). Pure apart from reading those two repo files.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { loadPack } from "../../src/lib/rr481/pack";
import { ccseRow, mockRows, type Row } from "../../src/lib/rr481/build";

export const FIXES_FILE = join(process.cwd(), "src", "content", "rr481", "ccse-2027-fixes.json");
export type CcseFix = { id: string; stem?: string; options?: Record<string, string>; key?: string; explanation_en?: string; area?: string; why: string };

export function ccseFixes(file = FIXES_FILE): Record<string, CcseFix> {
  if (!existsSync(file)) return {};
  const list = JSON.parse(readFileSync(file, "utf8")) as CcseFix[];
  return Object.fromEntries(list.map((f) => [f.id, f]));
}

export function targetRows(): Row[] {
  const pack = loadPack();
  const fixes = ccseFixes();
  return [...mockRows(pack), ...pack.ccse.items.map((c) => ccseRow(c, fixes[c.id]))];
}
