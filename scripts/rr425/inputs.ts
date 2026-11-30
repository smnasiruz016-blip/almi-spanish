// RR-425 · the shipped inputs, copied byte for byte from C:\Projects\_handoffs\factory\AlmiSpanish, and their pinned md5 (the JSON and
// the pack .md from the RR-425 command; the Source of Truth as measured on 30 Nov 2026). Anything that differs is a STOP, never a fix.
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

export const INPUT_DIR = join(process.cwd(), "src", "content", "rr425");
export const PINNED: Record<string, string> = {
  // RR-425b (30 Nov 2026): the corrected content ("Barème" → "Puntuación" in the 65 score lines; nothing else changed). The Word pack
  // AlmiSpanish_Pack_v1.docx (9abf9f3148fc0c2f0c9105ec1526f17d) is not consumed by the app, so it is not shipped; its md5 is recorded
  // in GATE_REPORT_RR425.md.
  "almispanish_content_v1.json": "f20cfb18bfaf767864cc2bc1d81c76fe",
  "AlmiSpanish_Pack_v1.md": "ebf7ebdcde35f8b607fa3c24ef4a5ced",
  "AlmiSpanish_SoT_draft_2026-11-29.md": "4c7fa01acf36cecf05ef2a98e3eb0f4d",
};
export const md5 = (b: Buffer | string) => createHash("md5").update(b).digest("hex");

export function md5Problems(dir = INPUT_DIR): string[] {
  const out: string[] = [];
  for (const [name, pin] of Object.entries(PINNED)) {
    const f = join(dir, name);
    if (!existsSync(f)) { out.push(`${name}: missing`); continue; }
    const got = md5(readFileSync(f));
    if (got !== pin) out.push(`${name}: md5 ${got}, pinned ${pin}`);
  }
  return out;
}
