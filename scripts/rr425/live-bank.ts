// RR-425 · the live listening bank, read from the seed SOURCES as text (scripts/seed/a1–c2.ts, batch1.ts: the files production was
// seeded from). The seed modules are NOT imported: importing one constructs a PrismaClient, and Prisma reads the checkout's .env on
// construction; this repo's rule is that no RR-425 tool touches .env*. The ITEMS array literal of each file is plain data (no
// TypeScript syntax inside it), so it is cut out of the file and evaluated as a JavaScript expression. Pure: reads repo files only.
import { readFileSync } from "node:fs";
import { join } from "node:path";

export type SeedItem = { level: string; skill: string; taskType: string; examFamily: string | null; title: string; prompt: string; payload: unknown; topicTag?: string };
export const LIVE_SEED_FILES = ["a1", "a2", "b1", "b2", "c1", "c2", "batch1"];

export function seedItems(name: string, root = process.cwd()): SeedItem[] {
  const src = readFileSync(join(root, "scripts", "seed", `${name}.ts`), "utf8");
  const start = src.indexOf("export const ITEMS: Prisma.SpanishItemCreateManyInput[] = [");
  const end = src.indexOf("\n];", start);
  if (start < 0 || end < 0) throw new Error(`scripts/seed/${name}.ts: no ITEMS array`);
  const literal = src.slice(src.indexOf("[", start), end + 2);
  return new Function(`"use strict"; return (${literal});`)() as SeedItem[];
}

/** every Comprensión-auditiva item of the live seed files (they play through the audio route) */
export function liveListening(root = process.cwd()): SeedItem[] {
  return LIVE_SEED_FILES.flatMap((n) => seedItems(n, root)).filter((i) => i.skill === "COMPRENSION_AUDITIVA");
}
