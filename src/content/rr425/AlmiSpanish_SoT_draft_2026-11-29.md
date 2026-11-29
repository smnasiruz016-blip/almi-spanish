# AlmiSpanish — Source of Truth DRAFT 2 (30 Nov 2026 00:30 PKT, beta-g) — counts and shapes only, no official text copied

Every line says how it was read. "Browser" = read by beta-g in live Chrome. "Archived official" = the Instituto Cervantes file itself, served by web.archive.org because examenes.cervantes.es is offline for maintenance (it redirects every page to cervantes.org/es/examenes/dele).

## DELE (pass rules)
| Level | Guide used | How read | Papers and items | Pass rule |
|---|---|---|---|---|
| A1 | DELE A1 v2020 guide (© 2019) | WebFetch summary of agenda.cervantes.es copy (text is hex-encoded; browser extraction failed) | Lectura 45 min, 25 items (5/6/6/8), MC3 + matching · Auditiva 25 min, 25 items (5/5/8/7), heard twice · Escrita 25 min: form 15–25 words + text 30–40 words · Oral 10 min + 10 prep, 3 tareas | 100 points; Group 1 Lectura+Escrita, Group 2 Auditiva+Oral; ≥30 in each group; no per-skill minimum |
| A2 | DELE A2 v2020 guide (© 2022, agenda.cervantes.es) | WebFetch summary | Lectura 60 min, 25 items (5 MC3 / 8 MC3 / 6 matching / 6 MC3) · Auditiva 40 min, 25 items (6 MC3 images / 6 MC3 / 6 matching man-woman-neither / 7 matching 7 of 10) · Escrita 45 min: T1 60–70 words, T2 70–80 words (choice A/B) · Oral 12 min + 12 prep: 2–3, 2–3, 3–4 min | ≥30 in each group; no per-skill minimum |
| B1 | DELE B1 guide (© 2014, as hosted Nov 2024) | Browser, archived official PDF | Lectura 70 min, 5 tareas × 6 = 30 items · Auditiva 40 min, 5 × 6 = 30 · Escrita 60 min, 2 tareas · Oral 15 min + 15 prep, 4 tareas | Group 1 Lectura+Escrita, Group 2 Auditiva+Oral; ≥30 in each group (read in browser) |
| B2 | DELE B2 guide (© 2014, agenda copy) | Browser, archived official PDF | Lectura 70 min, 36 items (6/10/6/14) · Auditiva 40 min, 30 items (5 × 6) · Escrita 80 min, 2 tareas · Oral 20 min + 20 prep, 3 tareas | as B1 (group text truncated — re-check) |
| C1 | DELE C1 guide 2024 | Browser, archived official PDF | Lectura y uso de la lengua 90 min, 40 items (6/6/6/8/14) · Auditiva y uso 50 min, 30 items (6/8/6/10) · Mediación escrita 80 min, 2 tareas · Oral 20 min + 20 prep, 3 tareas | Group 1 (reading + writing) ≥30,00; Group 2 (listening + speaking) ≥30,00 (read in browser) |
| C2 | DELE C2 guide 2024 | Browser, archived official PDF | Prueba 1 (uso de la lengua + lectura + auditiva) 105 min, 7 tareas, 52 items (12/6/8/5/7/6/8) · Prueba 2 escrita 150 min, 3 tareas · Prueba 3 oral 20 min + 30 prep, 3 tareas | THREE papers, 33,33/33,33/33,34; ≥20 in EVERY paper; no groups (read in browser) |

## CCSE (browser, archived official pages of Oct and Aug 2026 + official 2026 manual on cervantes.org)
- 25 questions, 5 tareas: T1 10 MC3 · T2 3 Verdadero/Falso · T3 2 MC3 (map support possible) · T4 3 MC3 · T5 7 MC3.
- 1 point each, no penalty; pass = 15 of 25 (60%). Certificate valid 4 years; one free re-sit after NO APTO / NO PRESENTADO.
- Official 2026 manual: highest item ids 1099 · 2036 · 3024 · 4036 · 5084 → about 279 bank items (approximate).
- Exam time: not yet read.

## 🔴 Customer-facing errors in the LIVE product (src/lib/spanish/exams.ts) — strict area
1. Every DELE level says "≥25% in each skill". Not in the A1, A2, B1 or C1 guides (and the C2 rule is different). FALSE as written.
2. DELE C2 says "≥60% per group (30/50)". C2 has no groups: three papers, ≥20 in each. FALSE.
3. CCSE says "official 300-pool". The 2026 manual holds about 279. Likely out of date; say "the official question bank" without a number.
(Fix goes into the AlmiSpanish CC command, with the guide named as source.)

## SIELE (browser, siele.org/examen, 30 Nov 2026)
- 6 exam types: SIELE Global (4 papers) + 5 independent modalities (CL+CA, CL+EIE, CA+EIO, EIO alone, EIE+EIO).
- Global: certificate with a score per paper and a global 0–1000 (sum of the four papers), each linked to CEFR. Modalities give an "Informe SIELE". Valid 5 years. 15-min break in Global between listening and writing. Results within 3 weeks.
- Still to read: the SIELE exam guide PDF (tasks, items, times, score bands).

## Still to read
- CCSE time limit.
- B2 group line; A1/A2 re-check in browser if the hex text can be decoded.
