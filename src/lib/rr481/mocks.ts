/**
 * RR-481 · the six full mocks (DELE A2, B1, B2 × 2) as the site lists them: ids and the official times of each prueba (the pack's
 * timings = the Instituto Cervantes specifications). The rows themselves come from the database: a mock appears only when all its rows
 * are there and active. Pure (no file read at run time).
 */
import { ORAL_PREP_MIN } from "./build";

export type MockDef = { id: string; slug: string; level: "A2" | "B1" | "B2"; n: 1 | 2; exam: "dele-a2" | "dele-b1" | "dele-b2"; minutes: { CL: number; CA: number; EIE: number; EIO: number }; eie: number; eio: number };

const TIMES = { A2: { CL: 60, CA: 40, EIE: 45, EIO: 12 }, B1: { CL: 70, CA: 40, EIE: 60, EIO: 15 }, B2: { CL: 70, CA: 40, EIE: 80, EIO: 20 } } as const;
const TASKS = { A2: { eie: 2, eio: 3 }, B1: { eie: 2, eio: 4 }, B2: { eie: 2, eio: 3 } } as const;

export const MOCKS: MockDef[] = (["A2", "B1", "B2"] as const).flatMap((level) =>
  ([1, 2] as const).map((n) => {
    const exam = `dele-${level.toLowerCase()}` as MockDef["exam"];
    return { id: `D${level}-M0${n}`, slug: `${exam}-m${n}`, level, n, exam, minutes: { ...TIMES[level] }, ...TASKS[level] };
  }),
);

export const mockBySlug = (slug: string) => MOCKS.find((m) => m.slug === slug);
export const paperId = (m: MockDef, module: "ce" | "co") => `rr481-${m.exam}-m${m.n}-${module}`;
export const taskIds = (m: MockDef, prueba: "eie" | "eio") => Array.from({ length: prueba === "eie" ? m.eie : m.eio }, (_, i) => `rr481-${m.exam}-m${m.n}-${prueba}-t${i + 1}`);
export const allRowIds = (m: MockDef) => [paperId(m, "ce"), paperId(m, "co"), ...taskIds(m, "eie"), ...taskIds(m, "eio")];
export const prepMinutes = (m: MockDef) => ORAL_PREP_MIN[m.level];
