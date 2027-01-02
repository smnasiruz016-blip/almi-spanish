/**
 * RR-481 gaps 8 + 9 · the official links the site may show, and the exam calendar, from SPANISH_official_specs_2026-12.md only (read
 * 18 Dec 2026). examenes.cervantes.es is the OLD Instituto Cervantes exam site (it now redirects to cervantes.org): no page may link
 * to it. Every official link the site shows is in OFFICIAL_LINKS and was answered 200 by its server on LINKS_CHECKED_ON (gate
 * rr481 L1–L3). Pure.
 */
export const LINKS_CHECKED_ON = "2026-12-20";
export const CALENDAR_CHECKED_ON = "2027-01-02";

export const OFFICIAL_LINKS = {
  dele: "https://cervantes.org/es/examenes/dele",
  ccse: "https://cervantes.org/es/examenes/ccse",
  exams: "https://cervantes.org/es/examenes",
  siele: "https://siele.org",
} as const;

/** the retired exam site: never linked */
export const RETIRED_HOSTS = ["examenes.cervantes.es"] as const;

export type DeleSession = { written: string; closes: string; levels: string; note?: string };
/** DELE 2027 (OFFICIAL, cervantes.org, read 18 Dec 2026). Registration opened 18 Nov 2026. Centres may not run every session or level. */
export const DELE_2027: DeleSession[] = [
  { written: "2027-03-05", closes: "2027-01-20", levels: "A2" },
  { written: "2027-04-02", closes: "2027-02-10", levels: "A1–C1" },
  { written: "2027-05-22", closes: "2027-04-07", levels: "A1–C2", note: "school exams (escolares) Fri 21 May" },
  { written: "2027-07-09", closes: "2027-05-12", levels: "A2, B1, B2, C1" },
  { written: "2027-09-10", closes: "2027-07-14", levels: "A2" },
  { written: "2027-10-15", closes: "2027-09-01", levels: "A2, B1, B2" },
  { written: "2027-11-13", closes: "2027-09-29", levels: "A1–C2", note: "school exams (escolares) Fri 12 Nov" },
];

/**
 * CCSE 2027: 10 sessions, none in August or December, with the day registration closes. Source: Instituto Cervantes, the table
 * "Convocatorias CCSE 2027" on cervantes.org/es/examenes/ccse, read on 2 January 2027. (March is the 18th: an exam centre list
 * that we used before had the last Thursday, the 25th.) Registration opened on 23 Nov 2026.
 */
export const CCSE_2027: { date: string; closes: string }[] = [
  { date: "2027-01-28", closes: "2027-01-07" },
  { date: "2027-02-25", closes: "2027-02-04" },
  { date: "2027-03-18", closes: "2027-02-25" },
  { date: "2027-04-29", closes: "2027-04-08" },
  { date: "2027-05-27", closes: "2027-05-06" },
  { date: "2027-06-24", closes: "2027-06-03" },
  { date: "2027-07-29", closes: "2027-07-08" },
  { date: "2027-09-30", closes: "2027-09-09" },
  { date: "2027-10-28", closes: "2027-10-07" },
  { date: "2027-11-25", closes: "2027-11-04" },
];

/** whole days from `today` (YYYY-MM-DD) to `date`; negative = past */
export function daysUntil(date: string, today: string): number {
  return Math.round((Date.parse(`${date}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86_400_000);
}

export const fmtDate = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
