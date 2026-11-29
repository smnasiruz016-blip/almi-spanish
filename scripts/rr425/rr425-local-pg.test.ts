// RR-425 · the owner's run, for real, against a LOCAL Postgres (never production), with the owner's EXACT client (prisma443(): Prisma +
// @prisma/adapter-neon + the Neon serverless driver over a WebSocket, IPv4 only; here the WebSocket goes to a local proxy).
// The database is built with this repo's own migrations, then filled:
//   - from a production export (C:\Projects\_handoffs\factory\AlmiSpanish\DB_SPANISH_EXPORT.json, made by the owner's read-only
//     RR425_export_block.ps1) when it exists;
//   - otherwise from the seed sources production was filled from: the build-free seed bank (scripts/seed/append.ts) and the three
//     content waves (batch1–3), plus a learner, a session and an attempt.
// Proved: a seed run inserts nothing of RR-425 and deactivates nothing; fresh dry run; "no YES → nothing written"; the write (ONE
// REPEATABLE READ transaction, md5 of every untouched table the same before and after); readback; a second dry run finds nothing;
// a seed run AFTER the write leaves the 60 rows active; the practice pools and the CCSE mock never draw a whole test; drift → BLOCKED.
// Run it in a CLEAN copy of the repo (no .env* file there): every process gets DATABASE_URL set explicitly to the local server.
// Every process is hidden and none is detached.   npx tsx scripts/rr425/rr425-local-pg.test.ts
import { spawnSync, spawn } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import assert from "node:assert/strict";
import { PrismaClient, type Prisma } from "@prisma/client";
import { neonConfig } from "@neondatabase/serverless";
import { prisma443 } from "./db-443";
import { run } from "./apply-rr425";
import { startWsTcpProxy } from "./ws-tcp-proxy";

if (readdirSync(process.cwd()).some((n) => /^\.env/.test(n))) { console.log("STOP: run this test in a clean copy of the repo (this folder has a .env* file; RR-425 never touches it)"); process.exit(1); }
const PG_BIN = process.env.PG_BIN ?? "C:\\Program Files\\PostgreSQL\\18\\bin";
const EXPORT = process.env.RR425_EXPORT ?? "C:\\Projects\\_handoffs\\factory\\AlmiSpanish\\DB_SPANISH_EXPORT.json";
const exe = (n: string) => join(PG_BIN, process.platform === "win32" ? `${n}.exe` : n);
if (!existsSync(exe("initdb"))) { console.log(`SKIPPED — no PostgreSQL binaries at ${PG_BIN}`); process.exit(0); }

const PORT = 56500 + Math.floor(Math.random() * 300);
const DIR = mkdtempSync(join(tmpdir(), "rr425pg-"));
const local = (db: string) => `postgresql://postgres@127.0.0.1:${PORT}/${db}`;
const envFor = (db: string) => ({ ...process.env, DATABASE_URL: local(db), DATABASE_URL_UNPOOLED: local(db), PGCLIENTENCODING: "UTF8" });
const sh = (cmd: string, args: string[], env: NodeJS.ProcessEnv = process.env) => {
  const r = spawnSync(cmd, args, { windowsHide: true, encoding: "utf8", env, shell: false });
  if (r.status !== 0) throw new Error(`${cmd} ${args.join(" ")}: ${(r.stderr || r.stdout).slice(-1500)}`);
  return r.stdout;
};
const tsx = (file: string, db: string, args: string[] = []) => spawnSync(process.execPath, [join("node_modules", "tsx", "dist", "cli.mjs"), file, ...args], { windowsHide: true, encoding: "utf8", env: envFor(db) });
const psql = (db: string, sql: string) => sh(exe("psql"), ["-h", "127.0.0.1", "-p", String(PORT), "-U", "postgres", "-d", db, "-v", "ON_ERROR_STOP=1", "-qAt", "-c", sql], envFor(db)).trim();
async function capture(f: () => Promise<number>): Promise<{ code: number; out: string }> {
  const lines: string[] = [], log = console.log;
  console.log = (...a: unknown[]) => { lines.push(a.map(String).join(" ")); };
  try { return { code: await f(), out: lines.join("\n") }; } finally { console.log = log; }
}

let pg: ReturnType<typeof spawn> | null = null;
let pass = 0, fail = 0;
const transcript: string[] = [];
(async () => {
  const t = async (name: string, f: () => Promise<void>) => { try { await f(); pass++; console.log(`  PASS  ${name}`); } catch (e) { fail++; console.log(`  FAIL  ${name}\n        ${String((e as Error).message).split("\n").slice(0, 14).join("\n        ")}`); } };
  try {
    sh(exe("initdb"), ["-D", DIR + "/data", "-U", "postgres", "-A", "trust", "-E", "UTF8"]);
    pg = spawn(exe("postgres"), ["-D", DIR + "/data", "-p", String(PORT), "-c", "listen_addresses=127.0.0.1"], { windowsHide: true, stdio: "ignore" });
    for (let i = 0; i < 60; i++) { if (spawnSync(exe("pg_isready"), ["-h", "127.0.0.1", "-p", String(PORT)], { windowsHide: true }).status === 0) break; await new Promise((r) => setTimeout(r, 500)); }
    psql("postgres", "CREATE DATABASE rr425a");
    sh(process.execPath, [join("node_modules", "prisma", "build", "index.js"), "migrate", "deploy"], envFor("rr425a"));
    let source = "";
    if (existsSync(EXPORT)) {
      const ex = JSON.parse(readFileSync(EXPORT, "utf8")) as { items: Record<string, unknown>[] };
      const c = new PrismaClient({ datasources: { db: { url: local("rr425a") } } });
      await c.spanishItem.createMany({ data: ex.items.map((r) => ({ ...r, payload: r.payload as Prisma.InputJsonValue, createdAt: new Date(String(r.createdAt)) })) as never });
      await c.$disconnect();
      source = `the production export (${ex.items.length} SpanishItem rows)`;
    } else {
      for (const f of ["append", "batch1", "batch2", "batch3"]) {
        const seed = tsx(join("scripts", "seed", `${f}.ts`), "rr425a");
        if (seed.status !== 0) throw new Error(`seeding ${f} failed: ${seed.stdout}${seed.stderr}`);
        transcript.push(`seed ${f}: ${seed.stdout.trim().split("\n").pop()}`);
      }
      source = "NO production export on this computer: the seed sources (append.ts bank + batch1–3)";
    }
    psql("rr425a", `INSERT INTO "User" (id, email, "passwordHash", "referralCode", "trialEndsAt", "stripeCustomerId", "updatedAt") VALUES ('u1', 'learner@example.test', 'x', 'r1', now() + interval '2 days', 'cus_test_1', now())`);
    psql("rr425a", `INSERT INTO "SpanishSession" (id, "userId", mode, "examId", level, skill, "targetCount", "updatedAt") VALUES ('s1', 'u1', 'PRACTICE_SET', 'dele-b1', 'B1', 'COMPRENSION_LECTORA', 8, now())`);
    psql("rr425a", `INSERT INTO "SpanishAttempt" (id, "userId", "itemId", level, skill, "taskType", "examId", status, "pointsEarned", "pointsMax", "updatedAt") SELECT 'a1', 'u1', id, level, skill, "taskType", 'dele-b1', 'SCORED', 1, 2, now() FROM "SpanishItem" WHERE skill = 'COMPRENSION_LECTORA' AND active LIMIT 1`);
    psql("rr425a", `INSERT INTO "ProcessedWebhook" (id, "eventType") VALUES ('evt_test_1', 'invoice.paid')`);
    transcript.push(`### filled from: ${source}`, `SpanishItem rows: ${psql("rr425a", `SELECT count(*) FROM "SpanishItem"`)} (active ${psql("rr425a", `SELECT count(*) FROM "SpanishItem" WHERE active`)})`);
    psql("postgres", "CREATE DATABASE rr425c TEMPLATE rr425a");
    {
      const d = new PrismaClient({ datasources: { db: { url: local("rr425c") } } });
      await d.spanishItem.create({ data: { id: "rr425-dele-a1-t1-ce", level: "A1", skill: "COMPRENSION_LECTORA", taskType: "MCQ", examFamily: "DELE", title: "DELE A1 · Test 1 · Comprensión de lectura", prompt: "edited", payload: { format: "almispanish-test-v1", teile: [] }, difficulty: "CORE", timeLimitSeconds: 0, topicTag: "rr425-test", active: true } });
      await d.$disconnect();
    }

    await t("a seed run before the write (append.ts) inserts no RR-425 row and changes no row", async () => {
      const before = psql("rr425a", `SELECT md5(string_agg(id || active::text, ',' ORDER BY id)) FROM "SpanishItem"`);
      const r = tsx(join("scripts", "seed", "append.ts"), "rr425a");
      transcript.push("### seed run BEFORE the write (append.ts)", r.stdout.trim());
      assert.equal(r.status, 0, r.stdout + r.stderr);
      assert.match(r.stdout, /seed:append — 0 created/);
      assert.equal(psql("rr425a", `SELECT count(*) FROM "SpanishItem" WHERE id LIKE 'rr425-%'`), "0");
      assert.equal(psql("rr425a", `SELECT md5(string_agg(id || active::text, ',' ORDER BY id)) FROM "SpanishItem"`), before);
    });

    const proxy = await startWsTcpProxy(PORT);
    const owners = (db: string) => { const c = prisma443(`postgresql://postgres@ep-local-rr425.neon.tech/${db}`); neonConfig.useSecureWebSocket = false; neonConfig.wsProxy = () => `127.0.0.1:${proxy.port}/v2`; return c; };
    const a = owners("rr425a");
    await t("A · fresh dry run: 60 to create, 0 blocked, nothing written", async () => {
      const before = psql("rr425a", `SELECT count(*) FROM "SpanishItem"`);
      const r = await capture(() => run(a, { apply: false, yes: false, expectFresh: true }));
      transcript.push("### A · dry run (--expect-fresh)", r.out);
      assert.equal(r.code, 0, r.out);
      assert.match(r.out, /whole-test rows: 60 in the content · 60 to create \(60 active, 0 inactive\) · 0 already there · 0 blocked/);
      assert.equal(psql("rr425a", `SELECT count(*) FROM "SpanishItem"`), before);
    });
    await t("A · --apply without RR425_CONFIRM=YES writes nothing", async () => {
      const before = psql("rr425a", `SELECT count(*) FROM "SpanishItem"`);
      const r = await capture(() => run(a, { apply: true, yes: false }));
      assert.equal(r.code, 1); assert.match(r.out, /NOT WRITTEN/);
      assert.equal(psql("rr425a", `SELECT count(*) FROM "SpanishItem"`), before);
    });
    await t("A · the write: one REPEATABLE READ transaction; untouched data md5 SAME; readback blocked 0, left to do 0; +60 rows", async () => {
      const n0 = Number(psql("rr425a", `SELECT count(*) FROM "SpanishItem"`));
      const r = await capture(() => run(a, { apply: true, yes: true }));
      transcript.push("### A · the write (RR425_CONFIRM=YES, --apply)", r.out);
      assert.equal(r.code, 0, r.out);
      assert.match(r.out, /blocked 0, left to do 0/);
      assert.ok(!/CHANGED/.test(r.out), "an untouched table changed");
      assert.equal((r.out.match(/: SAME ·/g) ?? []).length, 6);
      assert.equal(Number(psql("rr425a", `SELECT count(*) FROM "SpanishItem"`)), n0 + 60);
      assert.equal(psql("rr425a", `SELECT count(*) FROM "SpanishItem" WHERE id LIKE 'rr425-%' AND active AND "topicTag" = 'rr425-test'`), "60");
      assert.equal(psql("rr425a", `SELECT count(*) FROM "SpanishItem" WHERE id LIKE 'rr425-%' AND "examFamily" = 'CCSE' AND level = 'A2'`), "5");
    });
    await t("A · a second dry run finds nothing to do", async () => {
      const r = await capture(() => run(a, { apply: false, yes: false }));
      transcript.push("### A · second dry run", r.out);
      assert.match(r.out, /0 to create .* 60 already there · 0 blocked/);
    });
    await a.$disconnect();
    await t("a seed run AFTER the write (append.ts) inserts nothing and leaves the 60 rows active (no reconcile in this repo)", async () => {
      const r = tsx(join("scripts", "seed", "append.ts"), "rr425a");
      transcript.push("### seed run AFTER the write (append.ts)", r.stdout.trim());
      assert.equal(r.status, 0, r.stdout + r.stderr);
      assert.match(r.stdout, /seed:append — 0 created/);
      assert.equal(psql("rr425a", `SELECT count(*) FROM "SpanishItem" WHERE id LIKE 'rr425-%' AND active`), "60");
    });
    await t("the practice pools and the CCSE mock never draw a whole test (the app's own pickItems / pickCcseMock queries)", async () => {
      const c = new PrismaClient({ datasources: { db: { url: local("rr425a") } } });
      try {
        // the same where-clauses as src/lib/spanish/session.ts (copied by the gate "seed path", which checks the source has them)
        for (const level of ["A1", "A2", "B1", "B2", "C1", "C2"] as const)
          for (const skill of ["COMPRENSION_LECTORA", "COMPRENSION_AUDITIVA"] as const) {
            const xs = await c.spanishItem.findMany({ where: { level, skill, active: true, topicTag: { not: "rr425-test" }, OR: [{ examFamily: null }, { examFamily: "DELE" }] }, select: { id: true } });
            assert.ok(!xs.some((x) => x.id.startsWith("rr425-")), `${level} ${skill}`);
          }
        const mock = await c.spanishItem.findMany({ where: { examFamily: "CCSE", active: true, skill: "COMPRENSION_LECTORA", topicTag: { not: "rr425-test" } }, select: { id: true } });
        assert.ok(!mock.some((x) => x.id.startsWith("rr425-")));
      } finally { await c.$disconnect(); }
    });
    const c = owners("rr425c");
    await t("C · drift: --expect-fresh stops (exit 2); the write leaves the drifted row as it is (BLOCKED) and writes the other 59", async () => {
      const r1 = await capture(() => run(c, { apply: false, yes: false, expectFresh: true }));
      assert.equal(r1.code, 2, r1.out); assert.match(r1.out, /BLOCKED rr425-dele-a1-t1-ce/);
      const r2 = await capture(() => run(c, { apply: true, yes: true }));
      assert.equal(r2.code, 1, r2.out);
      assert.equal(psql("rr425c", `SELECT prompt FROM "SpanishItem" WHERE id = 'rr425-dele-a1-t1-ce'`), "edited");
      assert.equal(psql("rr425c", `SELECT count(*) FROM "SpanishItem" WHERE id LIKE 'rr425-%'`), "60");
    });
    await c.$disconnect();
    proxy.server.close();
  } catch (e) {
    fail++; console.log(`  FAIL  setup: ${String((e as Error).message).slice(0, 1500)}`);
  } finally {
    if (pg?.pid) {
      spawnSync(exe("pg_ctl"), ["stop", "-D", DIR + "/data", "-m", "fast", "-w"], { windowsHide: true });
      if (pg.exitCode === null) pg.kill();
      await new Promise((r) => setTimeout(r, 1000));
    }
    try { rmSync(DIR, { recursive: true, force: true }); } catch { /* the OS cleans a locked temp file */ }
    if (transcript.length) writeFileSync(join("scripts", "rr425", "local-pg-run.txt"), transcript.join("\n") + "\n");
    console.log(`RR-425 local-pg: ${pass} pass, ${fail} fail`);
    process.exit(fail ? 1 : 0);
  }
})();
