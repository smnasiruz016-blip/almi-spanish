/**
 * RR-481 gap 3 · the full-mock verdict, per SPANISH_official_specs_2026-12.md §1 (DELE A1–B2): each prueba is worth 25 points;
 * comprehension raw score → points = correct × 25 ÷ items (1 point per item, no penalty); Grupo 1 = Comprensión de lectura +
 * Expresión e interacción escritas, Grupo 2 = Comprensión auditiva + Expresión e interacción orales; APTO only if EACH group has
 * at least 30 of its 50 points. Writing and speaking points come from the existing AI feedback (a fraction of the band scale) and
 * are an estimate; without them a group is "not scored yet", never guessed. Always labelled an AlmiSpanish estimate. Pure.
 */
export const VERDICT_LABEL = "AlmiSpanish estimate — not an official DELE result. Only the Instituto Cervantes gives APTO / NO APTO.";
export const GROUP_FLOOR = 30;

export type Raw = { points: number; max: number };
export type MockScores = { CL?: Raw | null; CA?: Raw | null; EIE?: number | null; EIO?: number | null };

/** raw → /25, one decimal (the official conversion: correct × 25 ÷ items) */
export const to25 = (r: Raw) => (r.max > 0 ? Math.round(((r.points * 25) / r.max) * 10) / 10 : 0);
/** an AI fraction (0–1) → /25, one decimal */
export const frac25 = (f: number) => Math.round(Math.max(0, Math.min(1, f)) * 250) / 10;

export type GroupVerdict = { name: string; parts: string; points: number | null; floor: number; meets: boolean | null };
export type MockVerdict = {
  pruebas: { CL: number | null; CA: number | null; EIE: number | null; EIO: number | null };
  groups: [GroupVerdict, GroupVerdict];
  total: number | null;
  verdict: "APTO (estimate)" | "NO APTO (estimate)" | "Not complete";
  reason: string;
  label: string;
};

export function mockVerdict(s: MockScores): MockVerdict {
  const p = { CL: s.CL ? to25(s.CL) : null, CA: s.CA ? to25(s.CA) : null, EIE: s.EIE == null ? null : frac25(s.EIE), EIO: s.EIO == null ? null : frac25(s.EIO) };
  const sum = (a: number | null, b: number | null) => (a == null || b == null ? null : Math.round((a + b) * 10) / 10);
  const g1 = sum(p.CL, p.EIE), g2 = sum(p.CA, p.EIO);
  const groups: [GroupVerdict, GroupVerdict] = [
    { name: "Grupo 1", parts: "Comprensión de lectura + Expresión e interacción escritas", points: g1, floor: GROUP_FLOOR, meets: g1 == null ? null : g1 >= GROUP_FLOOR },
    { name: "Grupo 2", parts: "Comprensión auditiva + Expresión e interacción orales", points: g2, floor: GROUP_FLOOR, meets: g2 == null ? null : g2 >= GROUP_FLOOR },
  ];
  const missing = (["CL", "CA", "EIE", "EIO"] as const).filter((k) => p[k] == null);
  if (missing.length) {
    // a group already below 30 even with full marks in its missing part cannot pass: say so honestly
    return { pruebas: p, groups, total: null, verdict: "Not complete", reason: `Not scored yet: ${missing.join(", ")}. The verdict needs all four pruebas.`, label: VERDICT_LABEL };
  }
  const ok = groups.every((g) => g.meets);
  const low = groups.filter((g) => !g.meets).map((g) => `${g.name} ${g.points}/50`);
  return {
    pruebas: p,
    groups,
    total: Math.round((g1! + g2!) * 10) / 10,
    verdict: ok ? "APTO (estimate)" : "NO APTO (estimate)",
    reason: ok ? "Both groups reach 30 of 50." : `Below 30 of 50: ${low.join(", ")}. A high total does not save a weak group.`,
    label: VERDICT_LABEL,
  };
}
