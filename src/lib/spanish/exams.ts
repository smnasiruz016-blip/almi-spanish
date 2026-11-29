// The AlmiSpanish exam map — every Spanish exam the product covers, grouped by
// family, each routed to its scoring engine. Doors are exam-named (DELE / SIELE /
// CCSE) and goal-named (Spanish nationality, study in Spain); honest key fact per
// exam. People search the exam or the goal, not "Spanish course".

import type { ExamFamily, EngineId } from "./engines";
import { ENGINE_FOR_FAMILY } from "./engines";

export type Exam = {
  id: string;
  name: string;
  body: string;
  family: ExamFamily;
  engine: EngineId;
  purpose: string;
  keyHonestFact: string;
  /** RR-425: false = information only, no practice door (SIELE in v1) */
  practice: boolean;
};

function mk(
  id: string,
  name: string,
  body: string,
  family: ExamFamily,
  purpose: string,
  keyHonestFact: string,
  practice = true,
): Exam {
  return { id, name, body, family, engine: ENGINE_FOR_FAMILY[family], purpose, keyHonestFact, practice };
}

export const EXAMS: Exam[] = [
  // DELE family — Instituto Cervantes (lifetime diplomas). RR-425 G6: the pass rules below are the ones of the Instituto Cervantes
  // guides (DELE A1 v2020, A2 v2020, B1 and B2 2014, C1 2024, C2 2024; AlmiSpanish Source of Truth, 30 Nov 2026). There is NO
  // "≥25% in each skill" rule and NO "≥60% overall" rule in them; DELE C2 has no groups at all.
  mk("dele-a1", "DELE A1", "Instituto Cervantes / Universidad de Salamanca", "DELE",
    "Beginner lifetime diploma",
    "APTO/NO APTO. Two groups: reading + writing, and listening + speaking. APTO needs at least 30 points in each of the two groups (60% of each group). Lifetime valid."),
  mk("dele-a2", "DELE A2", "Instituto Cervantes / Universidad de Salamanca", "DELE",
    "Elementary diploma; A2 is the language requirement for Spanish nationality",
    "APTO/NO APTO. The papers form two groups; APTO needs at least 30 points in each of the two groups (60% of each group). Lifetime valid. DELE A2 (with CCSE) is the standard route to Spanish nationality for non-native applicants."),
  mk("dele-b1", "DELE B1", "Instituto Cervantes / Universidad de Salamanca", "DELE",
    "Intermediate diploma; common for study/work",
    "APTO/NO APTO. The papers form two groups; APTO needs at least 30 points in each of the two groups (60% of each group). Lifetime valid."),
  mk("dele-b2", "DELE B2", "Instituto Cervantes / Universidad de Salamanca", "DELE",
    "Upper-intermediate; widely required for university admission in Spain",
    "APTO/NO APTO. The papers form two groups; APTO needs at least 30 points in each of the two groups (60% of each group). Lifetime valid. Confirm the exact level your programme needs with the university."),
  mk("dele-c1", "DELE C1", "Instituto Cervantes / Universidad de Salamanca", "DELE",
    "Advanced; degree study and professional use",
    "APTO/NO APTO. The papers form two groups; APTO needs at least 30 points in each of the two groups (60% of each group). Lifetime valid."),
  mk("dele-c2", "DELE C2", "Instituto Cervantes / Universidad de Salamanca", "DELE",
    "Mastery lifetime diploma",
    "APTO/NO APTO. No groups: three papers (33.33 / 33.33 / 33.34 points); APTO needs at least 20 points in EACH paper. Lifetime valid."),

  // SIELE — RR-425 G6(d): AlmiSpanish has NO SIELE practice in v1 (the official SIELE task guide is not verified yet). This entry is
  // information only (practice: false): no practice door, no SIELE scoring. Facts verified on siele.org, 30 Nov 2026.
  mk("siele-global", "SIELE", "Instituto Cervantes (con UNAM, Salamanca y Buenos Aires)", "SIELE",
    "Information only: AlmiSpanish has no SIELE practice tests",
    "SIELE has 6 exam types: SIELE Global (4 papers) and 5 independent modalities. SIELE Global gives a score for each paper and a global score from 0 to 1000. The certificate is valid 5 years; results arrive within 3 weeks.",
    false),

  // CCSE — Instituto Cervantes (civic test for nationality)
  mk("ccse", "CCSE", "Instituto Cervantes (Ministerio de Justicia)", "CCSE",
    "Civic-knowledge test for Spanish nationality",
    "25 questions from the official question bank, 45 minutes, pass 15/25. A knowledge test (constitution + society), not a CEFR language test — paired with DELE A2 for nationality."),
];

export const EXAM_FAMILIES: ExamFamily[] = ["DELE", "SIELE", "CCSE"];

export function examsByFamily(family: ExamFamily): Exam[] {
  return EXAMS.filter((e) => e.family === family);
}

export function findExam(id: string): Exam | undefined {
  return EXAMS.find((e) => e.id === id);
}

/** the exams with a practice door (RR-425: not SIELE) */
export const PRACTICE_FAMILIES: ExamFamily[] = ["DELE", "CCSE"];
export function practiceExam(id: string): Exam | undefined {
  const e = findExam(id);
  return e && e.practice ? e : undefined;
}

// Out-of-core scope — a different audience, noted so it's never silently built
// into the core product.
export const OUT_OF_SCOPE_NOTE =
  "DELE para escolares (children) is a separate audience, not part of the core AlmiSpanish build.";
