// The gates of the Spanish teacher (/learn), in the Vercel build and locally, each GREEN run followed by its planted-fault (--red) proof where it has one.
// A gate whose --red run does not catch every planted fault fails the build like a RED gate: a gate that cannot refuse is not a
// gate. Pure node + tsx; no network, no database, no secrets. Run: node scripts/gates/teach-all.mjs
import { spawn } from "node:child_process";
import { join } from "node:path";

const tsx = join(process.cwd(), "node_modules", ".bin", process.platform === "win32" ? "tsx.cmd" : "tsx");
const GATES = [
  ["Spanish teacher", [tsx, "scripts/gates/teach-gate.mts"]],
  ...[1, 2, 3].map((k) => [`Spanish teacher --red ${k}/3`, [tsx, "scripts/gates/teach-gate.mts", "--red", `--part=${k}/3`]]),
  ["one answer to every ORDER question", [tsx, "scripts/teach/order-check.mts"]],
  ["one answer to every ORDER question --red", [tsx, "scripts/teach/order-check.mts", "--red"]],
  ["Arabic speaks to everyone", ["node", "scripts/gates/arabic-address.mjs"]],
  ["Arabic speaks to everyone --red", ["node", "scripts/gates/arabic-address.mjs", "--red"]],
  ["Spanish keeps its order inside Arabic", [tsx, "scripts/gates/rtl-runs.mts"]],
  ["Spanish keeps its order inside Arabic --red", [tsx, "scripts/gates/rtl-runs.mts", "--red"]],
  ["shared engine", ["node", "scripts/gates/engine-fingerprint.mjs"]],
  ["shared engine --red", ["node", "scripts/gates/engine-fingerprint.mjs", "--red"]],
  ["a language with spaces", [tsx, "scripts/teach/word-languages.test.mts"]],
  ["a language with spaces --red", [tsx, "scripts/teach/word-languages.test.mts", "--red"]],
];

// The gates do not depend on each other, so four run at the same time; the list is printed in its own order.
const results = new Array(GATES.length);
let next = 0;
const one = ([, [cmd, ...args]]) => new Promise((done) => {
  const p = spawn(cmd, args, { windowsHide: true, shell: process.platform === "win32" && cmd.endsWith(".cmd") });
  let out = "";
  p.stdout.on("data", (d) => (out += d)); p.stderr.on("data", (d) => (out += d));
  p.on("error", (e) => done({ status: 1, out: String(e) })); p.on("close", (status) => done({ status, out }));
});
await Promise.all(Array.from({ length: 4 }, async () => { while (next < GATES.length) { const k = next++; results[k] = await one(GATES[k]); } }));

let failed = 0;
GATES.forEach(([name], k) => {
  const { status, out: text } = results[k], out = text.trim().split(/\r?\n/), pass = status === 0;
  if (!pass) failed++;
  console.log(`[${pass ? "PASS" : "FAIL"}] ${name} — ${out[out.length - 1] ?? ""}`);
  if (!pass) for (const l of out.filter((x) => /FAIL|BLIND|Error|error/.test(x)).slice(0, 15)) console.log(`        ${l}`);
});
console.log(failed ? `\nTEACHER GATES FAIL (${failed} of ${GATES.length})` : `\nTEACHER GATES PASS (${GATES.length} of ${GATES.length})`);
process.exit(failed ? 1 : 0);
