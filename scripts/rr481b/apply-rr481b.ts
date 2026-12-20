// RR-481b · the owner's GREEN updates of 20 Dec 2026, one part per run, each in ONE transaction. DRY RUN by default.
//   node run-apply.mjs almi-spanish <clean worktree> scripts/rr481b/apply-rr481b.ts --part=ccse|dates|siele [--before=<file>]
//   … --part=… --write --yes-update --before=<rollback file>          the write
// Parts:
//   ccse   the 40 live CCSE questions of src/content/rr481b/ccse-live-corrections.json (2 WRONG, 3 OUTDATED, 35 COPY-RISK)
//   dates  the 2 DATE-SENSITIVE questions of the same file (made time-proof)
//   siele  every ACTIVE SpanishItem row with examFamily SIELE → active = false (never deleted; no page offers SIELE practice)
// Reaches the database only through prisma443() (Neon, port 443). Before writing it saves a before-image (content only) of every row
// it will change to --before. Inside the transaction it checks that each row still holds the text the plan was made from, takes an
// md5 of every OTHER SpanishItem row and of attempts, sessions, users' billing columns, webhooks and free-AI use, before and after, and
// rolls back if any of them changed. Then it reads every changed row back and compares it (parsed JSON, not strings) with the plan.
import { writeFileSync, mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { Prisma, type PrismaClient } from "@prisma/client";
import { prisma443, TX_LIMITS } from "../rr425/db-443";
import { fingerprint } from "../rr425/apply-rr425";
import { sameJson } from "../../src/lib/rr425/plan";
import { applyCcseCorrection, CCSE_CORRECTIONS, type CcseCorrection } from "../../src/lib/rr481b/corrections";

type Row = { id: string; examFamily: string | null; skill: string; active: boolean; title: string; topicTag: string; payload: unknown };
type Change = { id: string; before: Row; after: { title: string; active: boolean; payload: unknown }; what: string[] };
const SELECT = { id: true, examFamily: true, skill: true, active: true, title: true, topicTag: true, payload: true } as const;
const arg = (k: string) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3);

export async function plan(db: Pick<PrismaClient, "spanishItem">, part: string): Promise<Change[]> {
  if (part === "siele") {
    const rows = (await db.spanishItem.findMany({ where: { examFamily: "SIELE", active: true }, select: SELECT, orderBy: { id: "asc" } })) as unknown as Row[];
    return rows.map((r) => ({ id: r.id, before: r, after: { title: r.title, active: false, payload: r.payload }, what: ["active true → false"] }));
  }
  const wanted: CcseCorrection[] = CCSE_CORRECTIONS.filter((c) => (part === "dates" ? c.verdict === "DATE-SENSITIVE" : c.verdict !== "DATE-SENSITIVE"));
  const ids = [...new Set(wanted.map((c) => c.where.split("#")[0]))];
  const rows = (await db.spanishItem.findMany({ where: { id: { in: ids } }, select: SELECT })) as unknown as Row[];
  const byId = new Map(rows.map((r) => [r.id, r]));
  const out: Change[] = [];
  for (const id of ids) {
    const r = byId.get(id);
    if (!r) throw new Error(`STOP: live row ${id} not found`);
    if (r.examFamily !== "CCSE") throw new Error(`STOP: live row ${id} is not a CCSE row`);
    let payload: unknown = JSON.parse(JSON.stringify(r.payload));
    let title = r.title;
    const what: string[] = [];
    for (const c of wanted.filter((x) => x.where.split("#")[0] === id)) {
      const res = applyCcseCorrection({ id, title, payload }, c);
      payload = res.payload; title = res.title; what.push(...res.what);
    }
    out.push({ id, before: r, after: { title, active: r.active, payload }, what });
  }
  return out;
}

export function report(part: string, ch: Change[], activeBefore: number) {
  console.log(`RR-481b part "${part}" (a dry run writes nothing) · migration: none`);
  console.log(`rows that change: ${ch.length}`);
  for (const c of ch) console.log(`  ${c.id}${c.before.active ? "" : " [inactive row]"}: ${c.what.join(" · ")}`);
  const deact = ch.filter((c) => c.before.active && !c.after.active).length;
  console.log(`active SpanishItem rows: ${activeBefore} → ${activeBefore - deact}`);
}

async function others(tx: PrismaClient, ids: string[]) {
  const f = await fingerprint(tx);
  delete f["SpanishItem (all but RR-425)"];
  const q = (await tx.$queryRaw<{ n: bigint; h: string | null }[]>(Prisma.sql`SELECT count(*) AS n, md5(string_agg(id || '|' || active::text || '|' || title || '|' || md5(payload::text) || '|' || "topicTag" || '|' || level::text || '|' || skill::text, ',' ORDER BY id)) AS h FROM "SpanishItem" WHERE NOT (id = ANY(${ids}::text[]))`))[0];
  f["SpanishItem (every row this part does not change)"] = `${String(q.n)} rows · md5 ${q.h ?? "(empty)"}`;
  return f;
}

export async function run(db: PrismaClient, o: { part: string; write: boolean; yes: boolean; before?: string }): Promise<number> {
  if (!["ccse", "dates", "siele"].includes(o.part)) { console.log("--part=ccse|dates|siele"); return 2; }
  const ch = await plan(db, o.part);
  const activeBefore = await db.spanishItem.count({ where: { active: true } });
  report(o.part, ch, activeBefore);
  if (o.part === "siele") {
    const fam = await db.spanishItem.groupBy({ by: ["skill", "active"], where: { examFamily: "SIELE" }, _count: true } as never) as unknown as { skill: string; active: boolean; _count: number }[];
    console.log(`SIELE-family rows by skill/active: ${fam.map((f) => `${f.skill}/${f.active ? "active" : "inactive"} ${f._count}`).join(", ")}`);
    const look = await db.spanishItem.count({ where: { NOT: { examFamily: "SIELE" }, OR: [{ title: { contains: "SIELE", mode: "insensitive" } }, { topicTag: { contains: "siele", mode: "insensitive" } }] } });
    console.log(`rows NOT in the SIELE family whose title or topicTag says SIELE (not touched): ${look}`);
  }
  if (!o.write) { console.log("DRY RUN: nothing written."); return 0; }
  if (!o.yes) { console.log("NOT WRITTEN: the write needs --write and --yes-update."); return 1; }
  if (!o.before) { console.log("NOT WRITTEN: --before=<rollback file> is required."); return 1; }
  mkdirSync(dirname(o.before), { recursive: true });
  writeFileSync(o.before, JSON.stringify({ part: o.part, savedAt: new Date().toISOString(), note: "RR-481b before-image (content only). Undo: set each row's title, active and payload back to these values.", rows: ch.map((c) => c.before) }, null, 1));
  console.log(`before-image of ${ch.length} rows saved: ${o.before}`);
  const ids = ch.map((c) => c.id);
  let before: Record<string, string> = {}, after: Record<string, string> = {};
  await db.$transaction(async (tx) => {
    const t = tx as unknown as PrismaClient;
    before = await others(t, ids);
    // each row must still hold exactly what the plan was made from
    const again = (await t.spanishItem.findMany({ where: { id: { in: ids } }, select: SELECT })) as unknown as Row[];
    const now = new Map(again.map((r) => [r.id, r]));
    for (const c of ch) { const r = now.get(c.id); if (!r || r.active !== c.before.active || r.title !== c.before.title || !sameJson(r.payload, c.before.payload)) throw new Error(`STOP: ${c.id} changed since the plan: rolled back`); }
    let n = 0;
    for (const c of ch) {
      const k = await t.$executeRaw`UPDATE "SpanishItem" SET "title" = ${c.after.title}, "active" = ${c.after.active}, "payload" = ${JSON.stringify(c.after.payload)}::jsonb WHERE "id" = ${c.id}`;
      if (k !== 1) throw new Error(`STOP: ${c.id} updated ${k} rows: rolled back`);
      n++;
    }
    after = await others(t, ids);
    const moved = Object.keys(before).filter((k) => before[k] !== after[k]);
    if (moved.length) throw new Error(`STOP: the write would change data it must not touch (${moved.join(", ")}): rolled back`);
    console.log(`  updated ${n} rows (in the transaction)`);
  }, { ...TX_LIMITS, timeout: 300_000, isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead });
  console.log("untouched data, md5 before → after (same transaction):");
  for (const k of Object.keys(before)) console.log(`  ${k}: ${before[k] === after[k] ? "SAME" : "CHANGED"}`);
  const back = (await db.spanishItem.findMany({ where: { id: { in: ids } }, select: SELECT })) as unknown as Row[];
  const want = new Map(ch.map((c) => [c.id, c.after]));
  let ok = 0;
  for (const b of back) { const w = want.get(b.id)!; if (b.title === w.title && b.active === w.active && sameJson(b.payload, w.payload)) ok++; else console.log(`  READBACK DIFFERS ${b.id}`); }
  const activeAfter = await db.spanishItem.count({ where: { active: true } });
  console.log(`WROTE ${ch.length} rows; read back ${back.length}, equal to the plan ${ok}. Active rows ${activeBefore} → ${activeAfter}.`);
  return ok === ch.length && back.length === ch.length ? 0 : 1;
}

if (process.argv[1] && /apply-rr481b\.ts$/.test(process.argv[1])) {
  const db = prisma443();
  run(db, { part: arg("part") ?? "", write: process.argv.includes("--write"), yes: process.argv.includes("--yes-update"), before: arg("before") })
    .then((code) => { process.exitCode = code; })
    .catch((e) => { console.error(`STOPPED: ${String((e as Error)?.message ?? e).replace(/postgres(ql)?:\/\/\S+/g, "[url hidden]").slice(0, 800)}`); process.exitCode = 1; })
    .finally(() => db.$disconnect());
}
