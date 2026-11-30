// ENGINE A — DELE (Diploma de Español como Lengua Extranjera), Instituto Cervantes. Levels A1–C2. The diploma is LIFETIME valid.
//
// RR-425 G6 · the rules, as the Instituto Cervantes guides give them (DELE A1 v2020, A2 v2020, B1 and B2 2014, C1 2024, C2 2024;
// AlmiSpanish Source of Truth, 30 Nov 2026):
//   • A1–C1: 100 points in TWO groups; APTO needs at least 30 points in EACH group (60% of each group). There is NO per-skill
//     minimum and NO separate overall pass mark (the guides have neither; RR-425 removed the "≥25% per skill" and "≥60 overall"
//     rules this file used to apply).
//   • The groups: Grupo 1 = Comprensión de lectura + Expresión e interacción escritas; Grupo 2 = Comprensión auditiva + Expresión e
//     interacción orales (read in the A1, B1 and C1 guides; A2 and B2 follow the same pairing in the Source of Truth — re-check
//     noted there). The old file paired B1–C1 as comprehension vs expression: that was wrong.
//   • C2: NO groups. Three papers (33.33 / 33.33 / 33.34 points); APTO needs at least 20 points in EACH paper.

import type { Skill, CefrLevel } from "../cefr";
import { SKILLS, CONFIRM_LINE } from "../cefr";

export const DELE_VERIFIED = true;
export const DELE_TOTAL_MAX = 100;
export const DELE_GROUP_MAX = 50; // each of the two groups
export const DELE_SKILL_MAX = 25;
export const DELE_GROUP_FLOOR = 30; // 60% of 50 — required in EACH group
/** DELE C2: three papers, at least 20 points in each (no groups) */
export const DELE_C2_PAPER_FLOOR = 20;

export type DeleGroup = "I" | "II";

// The group pairing (A1–C1; DELE C2 has no groups): Grupo 1 = reading + writing, Grupo 2 = listening + speaking.
export function deleGroupOf(_level: CefrLevel, skill: Skill): DeleGroup {
  return skill === "reading" || skill === "writing" ? "I" : "II";
}

function groupLabels(_level: CefrLevel): Record<DeleGroup, string> {
  return {
    I: "Grupo 1 — Comprensión de lectura + Expresión e interacción escritas",
    II: "Grupo 2 — Comprensión auditiva + Expresión e interacción orales",
  };
}

export type DeleSkillScores = Record<Skill, number>; // each 0–25

export type DeleGroupResult = {
  group: DeleGroup;
  label: string;
  skills: Skill[];
  points: number; // /50
  floor: number; // 30
  meetsFloor: boolean;
};

export type DeleResult = {
  exam: "DELE";
  level: CefrLevel;
  perSkill: Record<Skill, number>; // /25
  groups: Record<DeleGroup, DeleGroupResult>;
  total: number; // /100
  passed: boolean; // APTO
  apto: "APTO" | "NO APTO";
  failedGroups: DeleGroup[]; // groups below the 60% floor
  floorFail: boolean; // a group breached its floor
  message: string;
  c2Note: string | null;
  confirm: string;
};

function clamp(n: number, max: number): number {
  if (Number.isNaN(n)) return 0;
  return Math.max(0, Math.min(max, n));
}

export function scoreDele(scores: DeleSkillScores, level: CefrLevel): DeleResult {
  const perSkill = {} as Record<Skill, number>;
  for (const s of SKILLS) perSkill[s] = clamp(scores[s], DELE_SKILL_MAX);

  const labels = groupLabels(level);
  const groups = {} as Record<DeleGroup, DeleGroupResult>;
  for (const g of ["I", "II"] as DeleGroup[]) {
    const skills = SKILLS.filter((s) => deleGroupOf(level, s) === g);
    const points = skills.reduce((sum, s) => sum + perSkill[s], 0); // /50
    groups[g] = {
      group: g,
      label: labels[g],
      skills,
      points,
      floor: DELE_GROUP_FLOOR,
      meetsFloor: points >= DELE_GROUP_FLOOR,
    };
  }

  const total = SKILLS.reduce((sum, s) => sum + perSkill[s], 0); // /100
  const failedGroups = (["I", "II"] as DeleGroup[]).filter((g) => !groups[g].meetsFloor);
  const floorFail = failedGroups.length > 0;
  const passed = !floorFail;

  let message: string;
  if (failedGroups.length > 0) {
    const names = failedGroups.map((g) => groups[g].label.split(" — ")[0]).join(" and ");
    message = `Estimated ${total}/100, but ${names} is below 30 points: DELE needs at least 30 points in each of the two groups.`;
  } else {
    message = `Estimated APTO: ${total}/100, both groups at 30 points or more.`;
  }

  return {
    exam: "DELE",
    level,
    perSkill,
    groups,
    total,
    passed,
    apto: passed ? "APTO" : "NO APTO",
    failedGroups,
    floorFail,
    message,
    c2Note:
      level === "C2"
        ? "DELE C2 has no groups: three papers (33.33 / 33.33 / 33.34 points), and APTO needs at least 20 points in each paper. The group breakdown above does not apply to C2."
        : null,
    confirm: CONFIRM_LINE,
  };
}
