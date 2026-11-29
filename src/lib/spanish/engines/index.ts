// The three honest Spanish scoring engines, and the routing from an exam to its
// engine. Spanish is NOT one exam with one pass mark — each scores differently, so
// each routes to its own engine. We NEVER reuse one exam's scale on another.

export * from "./dele";
export * from "./siele";
export * from "./ccse";

export type EngineId = "A" | "B" | "C"; // A=DELE, B=SIELE, C=CCSE
export type ExamFamily = "DELE" | "SIELE" | "CCSE";

export const ENGINE_FOR_FAMILY: Record<ExamFamily, EngineId> = {
  DELE: "A",
  SIELE: "B",
  CCSE: "C",
};

export const ENGINE_SUMMARY: Record<EngineId, string> = {
  // RR-425 G6: the rules of the Instituto Cervantes guides and siele.org (AlmiSpanish Source of Truth, 30 Nov 2026)
  A: "DELE — A1–C1: two groups, APTO needs at least 30 points in each (60% of each group). C2: three papers, at least 20 points in each. Lifetime diploma.",
  B: "SIELE — 6 exam types; SIELE Global gives a score per paper and a global 0–1000. Certificate valid 5 years. (AlmiSpanish has no SIELE practice in v1.)",
  C: "CCSE — civic-knowledge test: 25 questions from the official question bank, 45 minutes, pass 15/25. Not a CEFR test; paired with DELE A2 for nationality.",
};
