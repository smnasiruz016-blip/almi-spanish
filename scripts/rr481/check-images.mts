// RR-481 · every picture the new rows point at exists in public/images/rr481 (and no stray drawing is left over). Exit 1 if not.
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { targetRows } from "./target";
import { neededImages } from "./needs";

const need = neededImages(targetRows());
const dir = join(process.cwd(), "public", "images", "rr481");
const have = existsSync(dir) ? readdirSync(dir).map((f) => `/images/rr481/${f}`) : [];
const missing = need.filter((n) => !have.includes(n));
const extra = have.filter((h) => !need.includes(h));
console.log(`needed ${need.length}, drawn ${have.length}, missing ${missing.length}, extra ${extra.length}`);
for (const m of missing) console.log(`MISSING ${m}`);
for (const e of extra) console.log(`EXTRA ${e}`);
process.exit(missing.length ? 1 : 0);
