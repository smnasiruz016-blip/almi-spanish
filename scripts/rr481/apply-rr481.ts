// RR-481 · the create-only write of the 2026-12 pack (DELE A2/B1/B2 full mocks + CCSE practice items). DRY RUN by default.
//   node run-apply.mjs almi-spanish <clean worktree> scripts/rr481/apply-rr481.ts                       dry run: writes nothing
//   node run-apply.mjs almi-spanish <clean worktree> scripts/rr481/apply-rr481.ts --write --yes-insert  the write (after "merged")
// Reaches the database only through prisma443() (Neon, port 443). Stops before anything if the pack's md5 differs, if a needed
// clip has not passed its listen check, or if a picture is missing. INSERTs only: nothing is updated, deactivated or deleted. Inside
// ONE transaction (REPEATABLE READ) it takes an md5 of every other SpanishItem row, of every SpanishAttempt and SpanishSession, of the
// users' subscription / payment / trial / comp columns, of ProcessedWebhook and FreeAiUse — before and after its own INSERTs — and
// rolls back if any of them changed. Then it reads every new row back and compares it with the plan.
import { existsSync } from "node:fs";
import { join } from "node:path";
import { Prisma, type PrismaClient } from "@prisma/client";
import { prisma443, TX_LIMITS } from "../rr425/db-443";
import { clipChecker, fingerprint } from "../rr425/apply-rr425";
import { counts, decide, type Decision, type LiveRow } from "../../src/lib/rr481/plan";
import { sameJson } from "../../src/lib/rr425/plan";
import type { Row } from "../../src/lib/rr481/build";
import { neededClips, neededImages } from "./needs";
import { targetRows } from "./target";

const ROOT = process.cwd();
type Db = Pick<PrismaClient, "spanishItem" | "$queryRaw">;
const SELECT = { id: true, level: true, skill: true, taskType: true, examFamily: true, title: true, prompt: true, payload: true, topicTag: true, timeLimitSeconds: true, active: true } as const;

/** what must be true before any write: every clip listen-checked, every picture present */
export function preflight(rows: Row[]): string[] {
  // a clip passes if EITHER manifest (RR-425 or RR-481) has it listen-checked with the file on disk and its sha256 unchanged
  const ok425 = clipChecker();
  const ok481 = clipChecker(join(ROOT, "src", "content", "rr481-audio", "manifest.json"));
  const ok = (id: string) => ok481(id) || ok425(id);
  const bad: string[] = [];
  for (const c of neededClips(rows)) if (!ok(c.id)) bad.push(`clip ${c.id} (${c.key}) not rendered or not listen-checked`);
  for (const f of neededImages(rows)) if (!existsSync(join(ROOT, "public", ...f.split("/").filter(Boolean)))) bad.push(`picture ${f} missing`);
  return bad;
}

export async function plan(db: Db) {
  const target = targetRows();
  const live = (await db.spanishItem.findMany({ select: SELECT })) as unknown as LiveRow[];
  const d = decide(target, live);
  return { target, live, d, ...counts(live, d) };
}

export function report(r: Awaited<ReturnType<typeof plan>>) {
  const n = (k: Decision["kind"]) => r.d.filter((x) => x.kind === k).length;
  console.log("RR-481 plan (a dry run writes nothing)");
  console.log("migration: none (no table, no enum value)");
  console.log(`live SpanishItem rows: ${r.live.length} (active ${r.live.filter((l) => l.active).length})`);
  console.log(`pack rows: ${r.target.length} · create ${n("create")} · skip (near-duplicate) ${n("skip")} · blocked ${n("blocked")} · already there ${n("already")}`);
  const by: Record<string, number> = {};
  for (const x of r.d) if (x.kind === "create") { const k = `${x.row.examFamily} ${x.row.level} ${x.row.skill} ${x.row.topicTag.startsWith("ccse-rr481-") ? "ccse-rr481-*" : x.row.topicTag}`; by[k] = (by[k] ?? 0) + 1; }
  for (const k of Object.keys(by).sort()) console.log(`  create ${k}: ${by[k]}`);
  for (const x of r.d) if (x.kind === "skip") console.log(`  SKIP ${x.row.source}: ${x.reason}`);
  for (const x of r.d) if (x.kind === "blocked") console.log(`  BLOCKED ${x.row.id}: ${x.reason}`);
  console.log("live rows that change: 0 (RR-481 updates, deactivates and deletes nothing)");
  console.log("active rows per family × level × skill, before → after:");
  for (const k of [...new Set([...Object.keys(r.before), ...Object.keys(r.after)])].sort()) if ((r.before[k] ?? 0) !== (r.after[k] ?? 0)) console.log(`  ${k}: ${r.before[k] ?? 0} → ${r.after[k] ?? 0}`);
  const tot = (o: Record<string, number>) => Object.values(o).reduce((a, b) => a + b, 0);
  console.log(`  total active: ${tot(r.before)} → ${tot(r.after)}`);
}

const chunks = <T,>(xs: T[], n = 10) => Array.from({ length: Math.ceil(xs.length / n) }, (_, i) => xs.slice(i * n, i * n + n));

export async function write(tx: Pick<PrismaClient, "$executeRaw">, d: Decision[]) {
  const creates = d.filter((x): x is Extract<Decision, { kind: "create" }> => x.kind === "create");
  let done = 0;
  for (const part of chunks(creates)) {
    const values = Prisma.join(part.map(({ row: r }) => Prisma.sql`(${r.id}::text, ${r.level}::text::"CefrLevel", ${r.skill}::text::"SpanishSkill", ${r.taskType}::text::"SpanishTaskType", ${r.examFamily}::text::"ExamFamily", ${r.title}::text, ${r.prompt}::text, ${JSON.stringify(r.payload)}::jsonb, ${r.difficulty}::text::"SpanishDifficulty", ${r.guidanceNote}::text, ${r.timeLimitSeconds}::int, ${r.topicTag}::text, ${r.active}::boolean)`));
    const n = await tx.$executeRaw`INSERT INTO "SpanishItem" ("id", "level", "skill", "taskType", "examFamily", "title", "prompt", "payload", "difficulty", "guidanceNote", "timeLimitSeconds", "topicTag", "active") VALUES ${values}`;
    if (n !== part.length) throw new Error(`a batch added ${n} rows, expected ${part.length}: rolled back`);
    done += n;
    console.log(`  written ${done} of ${creates.length}`);
  }
  return creates.length;
}

export async function run(db: PrismaClient, opts: { write: boolean; yes: boolean }): Promise<number> {
  const r = await plan(db);
  report(r);
  const pre = preflight(r.d.filter((x) => x.kind === "create").map((x) => x.row));
  if (pre.length) { console.log(`PREFLIGHT: ${pre.length} problem(s):`); for (const p of pre.slice(0, 30)) console.log(`  ${p}`); }
  else console.log("PREFLIGHT: every clip listen-checked, every picture present");
  if (!opts.write) { console.log("DRY RUN: nothing written."); return pre.length ? 1 : 0; }
  if (!opts.yes) { console.log("NOT WRITTEN: the write needs both --write and --yes-insert."); return 1; }
  if (pre.length) { console.log("NOT WRITTEN: fix the preflight first."); return 1; }
  if (r.d.some((x) => x.kind === "blocked")) { console.log("NOT WRITTEN: a blocked row needs the owner's word."); return 1; }
  let before: Record<string, string> = {}, after: Record<string, string> = {};
  const created = new Set<string>();
  // every row that is not new: the RR-425 fingerprint (its SpanishItem line counts the new rr481- rows too, so it is replaced by
  // one that leaves them out)
  const fp = async (tx: PrismaClient) => {
    const f = await fingerprint(tx);
    delete f["SpanishItem (all but RR-425)"];
    const q = (await tx.$queryRaw<{ n: bigint; h: string | null }[]>(Prisma.sql`SELECT count(*) AS n, md5(string_agg(id || '|' || active::text || '|' || title || '|' || md5(payload::text) || '|' || "topicTag" || '|' || level::text || '|' || skill::text, ',' ORDER BY id)) AS h FROM "SpanishItem" WHERE id NOT LIKE 'rr481-%'`))[0];
    f["SpanishItem (every row but the new rr481- rows)"] = `${String(q.n)} rows · md5 ${q.h ?? "(empty)"}`;
    return f;
  };
  await db.$transaction(async (tx) => {
    before = await fp(tx as unknown as PrismaClient);
    const again = await plan(tx as unknown as Db);
    if (again.d.some((x) => x.kind === "blocked")) throw new Error("a row became blocked inside the transaction: rolled back");
    for (const x of again.d) if (x.kind === "create") created.add(x.row.id);
    await write(tx as unknown as PrismaClient, again.d);
    after = await fp(tx as unknown as PrismaClient);
    const changed = Object.keys(before).filter((k) => before[k] !== after[k]);
    if (changed.length) throw new Error(`STOP: the write would change data it must not touch (${changed.join(", ")}): rolled back`);
  }, { ...TX_LIMITS, timeout: 300_000, isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead });
  console.log("untouched data, md5 before → after the write (same transaction):");
  for (const k of Object.keys(before)) console.log(`  ${k}: ${before[k] === after[k] ? "SAME" : "CHANGED"}`);
  // readback: every created row equals the plan
  const back = (await db.spanishItem.findMany({ where: { id: { in: [...created] } }, select: SELECT })) as unknown as LiveRow[];
  const want = new Map(r.target.map((t) => [t.id, t]));
  let okRows = 0;
  for (const b of back) {
    const t = want.get(b.id)!;
    if (b.level === t.level && b.skill === t.skill && b.title === t.title && b.topicTag === t.topicTag && b.active === t.active && sameJson(b.payload, t.payload)) okRows++;
    else console.log(`  READBACK DIFFERS ${b.id}`);
  }
  console.log(`WROTE ${created.size} rows; read back ${back.length}, equal to the plan ${okRows}.`);
  return okRows === created.size ? 0 : 1;
}

if (process.argv[1] && /apply-rr481\.ts$/.test(process.argv[1])) {
  const db = prisma443();
  run(db, { write: process.argv.includes("--write"), yes: process.argv.includes("--yes-insert") })
    .then((code) => { process.exitCode = code; })
    .catch((e) => { console.error(`STOPPED: ${String((e as Error)?.message ?? e).replace(/postgres(ql)?:\/\/\S+/g, "[url hidden]").slice(0, 800)}`); process.exitCode = 1; })
    .finally(() => db.$disconnect());
}
