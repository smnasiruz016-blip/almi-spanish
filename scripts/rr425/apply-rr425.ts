// RR-425 · the OWNER's write — run by the owner only, through C:\Projects\_handoffs\RR425_owner_block.ps1. Never by the build.
//   npx tsx scripts/rr425/apply-rr425.ts                                      dry run: writes nothing, prints the whole plan
//   npx tsx scripts/rr425/apply-rr425.ts --expect-fresh                       dry run that STOPS (exit 2) unless no RR-425 row exists yet
//   $env:RR425_CONFIRM='YES'; npx tsx scripts/rr425/apply-rr425.ts --apply    the write: ONE transaction, then the readback
// It reaches the database only through prisma443() (Neon, port 443, IPv4 only inside this process). It stops before anything if an
// input's md5 differs or the audio was not checked. No table changes (no migration, no enum value), nothing deleted, no other row
// touched: inside the transaction (REPEATABLE READ, so other users' activity cannot blur it) it takes an md5 of every other
// SpanishItem row, of every SpanishAttempt and SpanishSession, of the users' subscription / payment / trial / comp columns, of
// ProcessedWebhook and FreeAiUse — before and after its own INSERT — and rolls back if any of them changed.
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { Prisma, type PrismaClient } from "@prisma/client";
import { counts, decide, targetRows, type Decision, type LiveRow } from "../../src/lib/rr425/plan";
import { TEST_TOPIC } from "../../src/lib/rr425/format";
import { md5Problems } from "./inputs";
import { prisma443, confirmed, TX_LIMITS } from "./db-443";

const ROOT = process.cwd();
export const MANIFEST_FILE = join(ROOT, "src", "content", "rr425-audio", "manifest.json");
const sha = (b: Buffer) => createHash("sha256").update(b).digest("hex");
type Db = Pick<PrismaClient, "spanishItem" | "$queryRaw">;

export function clipChecker(file = MANIFEST_FILE): (id: string) => boolean {
  if (!existsSync(file)) throw new Error("STOP: no audio manifest (src/content/rr425-audio/manifest.json). The audio has not been checked.");
  const m = JSON.parse(readFileSync(file, "utf8")) as Record<string, { file: string; sha256: string; listen: { ok: boolean } }>;
  const cache = new Map<string, boolean>();
  return (id) => {
    if (cache.has(id)) return cache.get(id)!;
    const e = m[id];
    const f = e ? join(ROOT, "public", ...e.file.split("/")) : "";
    const ok = !!e && e.listen.ok && existsSync(f) && sha(readFileSync(f)) === e.sha256;
    cache.set(id, ok);
    return ok;
  };
}

/** md5 per table of everything RR-425 must NOT change (no secret, no password or token hash is read) */
export async function fingerprint(db: Pick<PrismaClient, "$queryRaw">): Promise<Record<string, string>> {
  const q = async (s: Prisma.Sql) => (await db.$queryRaw<{ n: bigint; h: string | null }[]>(s))[0];
  const rows = {
    "SpanishItem (all but RR-425)": await q(Prisma.sql`SELECT count(*) AS n, md5(string_agg(id || '|' || active::text || '|' || title || '|' || md5(payload::text) || '|' || "topicTag" || '|' || level::text || '|' || skill::text, ',' ORDER BY id)) AS h FROM "SpanishItem" WHERE id NOT LIKE 'rr425-%'`),
    SpanishAttempt: await q(Prisma.sql`SELECT count(*) AS n, md5(string_agg(id || '|' || status::text || '|' || "itemId" || '|' || "pointsEarned"::text || '|' || "updatedAt"::text, ',' ORDER BY id)) AS h FROM "SpanishAttempt"`),
    SpanishSession: await q(Prisma.sql`SELECT count(*) AS n, md5(string_agg(id || '|' || status::text || '|' || "updatedAt"::text, ',' ORDER BY id)) AS h FROM "SpanishSession"`),
    "User (subscription, payment, trial, comp)": await q(Prisma.sql`SELECT count(*) AS n, md5(string_agg(id || '|' || coalesce("stripeCustomerId", '') || '|' || coalesce("stripeSubscriptionId", '') || '|' || coalesce("subscriptionStatus", '') || '|' || coalesce("subscriptionPlan", '') || '|' || "subscriptionTier"::text || '|' || coalesce("trialEndsAt"::text, '') || '|' || coalesce("compProUntil"::text, '') || '|' || coalesce("subscriptionCurrentPeriodEnd"::text, ''), ',' ORDER BY id)) AS h FROM "User"`),
    ProcessedWebhook: await q(Prisma.sql`SELECT count(*) AS n, md5(string_agg(id, ',' ORDER BY id)) AS h FROM "ProcessedWebhook"`),
    FreeAiUse: await q(Prisma.sql`SELECT count(*) AS n, md5(string_agg(id, ',' ORDER BY id)) AS h FROM "FreeAiUse"`),
  };
  return Object.fromEntries(Object.entries(rows).map(([k, v]) => [k, `${String(v.n)} rows · md5 ${v.h ?? "(empty)"}`]));
}

const SELECT = { id: true, level: true, skill: true, taskType: true, examFamily: true, title: true, prompt: true, payload: true, topicTag: true, timeLimitSeconds: true, active: true } as const;

export async function plan(db: Db) {
  const bad = md5Problems();
  if (bad.length) throw new Error(`STOP: an input differs from its pinned md5 (nothing was read from it):\n  ${bad.join("\n  ")}`);
  const target = targetRows(clipChecker());
  const live = (await db.spanishItem.findMany({ select: SELECT })) as unknown as LiveRow[];
  const d = decide(target, live);
  return { target, live, d, ...counts(live, d) };
}

export function report(r: Awaited<ReturnType<typeof plan>>) {
  const n = (k: Decision["kind"]) => r.d.filter((x) => x.kind === k).length;
  console.log("RR-425 plan (a dry run writes nothing)");
  console.log("migration: none (RR-425 changes no table and no enum)");
  console.log(`whole-test rows: ${r.target.length} in the content · ${n("create")} to create (${r.d.filter((x) => x.kind === "create" && x.row.active).length} active, ${r.d.filter((x) => x.kind === "create" && !x.row.active).length} inactive) · ${n("already")} already there · ${n("blocked")} blocked`);
  for (const x of r.d) if (x.kind === "create" && !x.row.active) console.log(`  INACTIVE ${x.row.id}: clips that failed the listen check: ${x.row.failedClips.join(", ")}`);
  for (const x of r.d) if (x.kind === "blocked") console.log(`  BLOCKED ${x.row.id}: ${x.reason}`);
  console.log("live rows that change: 0 (RR-425 updates, deactivates and deletes nothing)");
  console.log("active SpanishItem rows per level × skill, before → after:");
  for (const k of [...new Set([...Object.keys(r.before), ...Object.keys(r.after)])].sort()) console.log(`  ${k}: ${r.before[k] ?? 0} → ${r.after[k] ?? 0}`);
  const tot = (o: Record<string, number>) => Object.values(o).reduce((a, b) => a + b, 0);
  console.log(`  total active: ${tot(r.before)} → ${tot(r.after)} (rows in the table: ${r.live.length} → ${r.live.length + n("create")})`);
}

export const WRITE_BATCH = 10;
const chunks = <T,>(xs: T[], n = WRITE_BATCH) => Array.from({ length: Math.ceil(xs.length / n) }, (_, i) => xs.slice(i * n, i * n + n));

/** the write in few round trips: batched INSERTs, values always bound (Prisma.sql), never pasted into the SQL */
export async function write(tx: Pick<PrismaClient, "$executeRaw">, d: Decision[], progress: (line: string) => void = console.log) {
  const creates = d.filter((x): x is Extract<Decision, { kind: "create" }> => x.kind === "create");
  let done = 0;
  for (const part of chunks(creates)) {
    const values = Prisma.join(part.map(({ row: r }) => Prisma.sql`(${r.id}::text, ${r.level}::text::"CefrLevel", ${r.skill}::text::"SpanishSkill", ${r.taskType}::text::"SpanishTaskType", ${r.examFamily}::text::"ExamFamily", ${r.title}::text, ${r.prompt}::text, ${JSON.stringify(r.payload)}::jsonb, ${r.difficulty}::text::"SpanishDifficulty", ${r.guidanceNote}::text, ${r.timeLimitSeconds}::int, ${r.topicTag}::text, ${r.active}::boolean)`));
    const n = await tx.$executeRaw`INSERT INTO "SpanishItem" ("id", "level", "skill", "taskType", "examFamily", "title", "prompt", "payload", "difficulty", "guidanceNote", "timeLimitSeconds", "topicTag", "active") VALUES ${values}`;
    if (n !== part.length) throw new Error(`a create batch added ${n} rows, expected ${part.length}: rolled back`);
    done += n;
    progress(`  written ${done} of ${creates.length} (new whole-test rows)`);
  }
  return { total: creates.length, statements: chunks(creates).length };
}

export async function run(db: PrismaClient, opts: { apply: boolean; yes: boolean; expectFresh?: boolean; txTimeoutMs?: number }): Promise<number> {
  const r = await plan(db);
  report(r);
  const blocked = r.d.filter((x) => x.kind === "blocked").length;
  if (opts.expectFresh) {
    const already = r.d.filter((x) => x.kind === "already").length;
    if (already || blocked) { console.log(`STOP: production is not as expected: ${already} already written, ${blocked} blocked. Nothing written; send this output to CC.`); return 2; }
    console.log("FRESH: no RR-425 row is in production yet, and nothing is blocked.");
  }
  if (!opts.apply) { console.log("DRY RUN: nothing written."); return 0; }
  if (!opts.yes) { console.log("NOT WRITTEN: the write needs RR425_CONFIRM=YES (capital letters)."); return 1; }
  const started = Date.now();
  const limits = { ...TX_LIMITS, ...(opts.txTimeoutMs ? { timeout: opts.txTimeoutMs } : {}), isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead };
  console.log(`writing in ONE transaction (REPEATABLE READ, limit ${Math.round(limits.timeout / 60000)} min); progress:`);
  let before: Record<string, string> = {}, after: Record<string, string> = {};
  await db.$transaction(async (tx) => {
    before = await fingerprint(tx as unknown as PrismaClient);
    const again = await plan(tx as unknown as Db); // the plan is made again INSIDE the transaction
    const w = await write(tx as unknown as PrismaClient, again.d, (line) => console.log(`${line} · ${Math.round((Date.now() - started) / 1000)} s`));
    after = await fingerprint(tx as unknown as PrismaClient);
    const changed = Object.keys(before).filter((k) => before[k] !== after[k]);
    if (changed.length) throw new Error(`STOP: the write would change data it must not touch (${changed.join(", ")}): rolled back`);
    console.log(`  ${w.total} new rows in ${w.statements} statements; every other row unchanged; committing…`);
  }, limits);
  console.log(`committed after ${Math.round((Date.now() - started) / 1000)} s`);
  console.log("untouched data, md5 before → after the write (same transaction):");
  for (const k of Object.keys(before)) console.log(`  ${k}: ${before[k] === after[k] ? "SAME" : "CHANGED"} · ${after[k]}`);
  const back = await plan(db);
  const left = back.d.filter((x) => x.kind === "create").length;
  const bl = back.d.filter((x) => x.kind === "blocked").length;
  const liveTests = await db.spanishItem.count({ where: { topicTag: TEST_TOPIC } });
  const tot = (o: Record<string, number>) => Object.values(o).reduce((a, b) => a + b, 0);
  console.log(`WROTE in one transaction. Readback: whole-test rows in place ${back.d.filter((x) => x.kind === "already").length} of ${back.target.length} (${liveTests} rows tagged ${TEST_TOPIC}), total active ${tot(back.before)}; blocked ${bl}, left to do ${left}.`);
  return left === 0 && bl === 0 ? 0 : 1;
}

if (process.argv[1] && /apply-rr425\.ts$/.test(process.argv[1])) {
  const db = prisma443();
  run(db, { apply: process.argv.includes("--apply"), yes: confirmed(), expectFresh: process.argv.includes("--expect-fresh") })
    .then((code) => { process.exitCode = code; })
    .catch((e) => { console.error(`STOPPED: ${String((e as Error)?.message ?? e).replace(/postgres(ql)?:\/\/\S+/g, "[url hidden]").slice(0, 800)}`); process.exitCode = 1; })
    .finally(() => db.$disconnect());
}
